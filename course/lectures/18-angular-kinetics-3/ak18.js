/* ============================================================
   EPHE 341: Angular kinetics 3, moment of inertia and angular momentum
   Interactive figures. Needs deck-core.js and ../../hub/people.js.
   ============================================================ */
(function () {
'use strict';

var D = window.DECK;
var Axes = D.Axes, el = D.el, slider = D.slider, playBtn = D.playBtn,
    readout = D.readout, build = D.build, axisTicks = D.axisTicks;
function C() { return D.colors(); }
var G = 9.81;

/* ---------------- shared UI ---------------- */
function seg(host, items, current, onPick) {
  var s = el('div', 'iseg');
  items.forEach(function (it) {
    var b = el('button', 'iseg-b' + (it[0] === current ? ' on' : ''));
    b.innerHTML = it[1];
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(s.children, function (x) { x.classList.remove('on'); });
      b.classList.add('on'); onPick(it[0]);
    });
    s.appendChild(b);
  });
  host.appendChild(s); return s;
}
function chips(host, items, current, onPick) {
  var row = el('div', 'icalc-chips'), btns = [];
  items.forEach(function (it) {
    var b = el('button', 'icalc-chip' + (it[0] === current ? ' on' : ''));
    b.innerHTML = it[1];
    b.addEventListener('click', function () {
      btns.forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on'); onPick(it[0]);
    });
    btns.push(b); row.appendChild(b);
  });
  host.appendChild(row); return row;
}
function ctlRow(host) { var r = el('div', 'ictl-row'); host.appendChild(r); return r; }
function fmt(v, n) { n = n == null ? 2 : n; return v.toFixed(n); }
function minus(s) { return String(s).replace(/-/g, '−'); }
function num(v, n) { return minus(fmt(v, n)); }
function label(c, s, x, y, o) {
  o = o || {};
  c.save();
  c.font = (o.weight || '700') + ' ' + (o.size || 13) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  if (o.plate) {
    var w = c.measureText(s).width, p = 4;
    var ox = o.align === 'right' ? -w - p : (o.align === 'center' ? -w / 2 - p : -p);
    c.fillStyle = C().PLATE; c.globalAlpha = 0.86;
    c.fillRect(x + ox, y - (o.size || 13) * 0.75, w + p * 2, (o.size || 13) * 1.5);
    c.globalAlpha = 1;
  }
  c.fillStyle = o.color || C().INK;
  c.fillText(s, x, y); c.restore();
}
/* fill the region between a curve and a horizontal line */
function fillTo(ax, pts, base, col) {
  var c = ax.c;
  if (pts.length < 2) return;
  c.save(); c.fillStyle = col; c.beginPath();
  c.moveTo(ax.X(pts[0][0]), ax.Y(base));
  pts.forEach(function (p) { c.lineTo(ax.X(p[0]), ax.Y(p[1])); });
  c.lineTo(ax.X(pts[pts.length - 1][0]), ax.Y(base));
  c.closePath(); c.fill(); c.restore();
}


/* fit.js's prewarm sweep selects `.iseg-b:not([data-unsafe])` — the BUTTONS,
   not the container — and restores only ONE "on" control per figure. Mark the
   buttons themselves, or a second segmented control is left wherever the sweep
   finished and that frame becomes the printed handout page. */
function keepOut(row) {
  Array.prototype.forEach.call(row.querySelectorAll('.iseg-b, .icalc-chip'),
    function (b) { b.setAttribute('data-unsafe', '1'); });
  return row;
}


function light() { return document.documentElement.getAttribute('data-theme') === 'light'; }
function still() { return /print-pdf/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches; }
/* a figure that lays itself out: w × h on a screen, pw × ph on a phone.
   ctl: false for a figure without controls, 'read' for one with a line of text */
function fig(node, w, h, pw, ph, ctl) {
  var u = build(node), port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? pw : w, h: port ? ph : h, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  if (port) u.cv.style.maxWidth = '680px';
  if (ctl === false) u.ctl.parentNode.removeChild(u.ctl);
  return { ax: ax, port: port, ctl: u.ctl, W: ax.W, H: ax.H, cv: u.cv, out: ctl === 'read' ? readout(u.ctl) : null };
}
/* use one part of the canvas for a graph */
function part(ax, x0, y0, x1, y1, a, b, lo, hi) { ax.pl = x0; ax.pt = y0; ax.pr = ax.W - x1; ax.pb = ax.H - y1; ax.setRange(a, b, lo, hi); }
/* a figure that plays by itself and starts over; step(seconds). Standing still
   (on paper, or with reduced motion) it shows step(rest) */
function plays(node, step, rest) {
  var raf = null, t0 = 0, now = rest;
  function loop(ts) { if (!t0) t0 = ts; now = (ts - t0) / 1000; step(now); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { cancelAnimationFrame(raf); now = rest; step(rest); };
  node._draw = function () { step(now); };
  step(rest);
}
/* a slider that is moved by the figure until somebody takes hold of it.
   at(seconds) gives the value, 0 to max */
function selfslide(node, host, name, max, rest, show, set, at) {
  var on = false, raf, t0 = 0, v = rest;
  var s = slider(host, name, 0, max, 1, rest, show, function (x) { if (!on) { v = x; set(v, 9); } });
  function loop(ts) { if (!on) return; if (!t0) t0 = ts; var q = (ts - t0) / 1000; v = at(q); s.quiet(Math.round(v)); set(v, q); raf = requestAnimationFrame(loop); }
  function stop() { on = false; cancelAnimationFrame(raf); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { s.input.addEventListener(e, stop, { passive: true }); });
  node._start = function () { stop(); if (still()) return; on = true; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { stop(); v = rest; s.quiet(rest); set(rest, 0); };
  return s;
}
function arrow(c, x0, y0, x1, y1, o) {
  var L = Math.hypot(x1 - x0, y1 - y0), w = o.width || 3, h = Math.min(L, 5 + w * 2.6), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  if (!(L > 1)) return;
  c.save(); c.strokeStyle = c.fillStyle = o.color; c.lineWidth = w; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - ux * h * .8, y1 - uy * h * .8); c.stroke();
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * h - uy * h * .5, y1 - uy * h + ux * h * .5); c.lineTo(x1 - ux * h + uy * h * .5, y1 - uy * h - ux * h * .5); c.closePath(); c.fill(); c.restore();
}
function line(c, a, col, w, dash) { c.save(); c.strokeStyle = col; c.lineWidth = w || 1.5; if (dash) c.setLineDash(dash); c.beginPath(); a.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke(); c.restore(); }
function ease(q) { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }
function d0(v) { return minus(v.toFixed(0)); }
function wtext(c, s, size) { c.save(); c.font = '700 ' + size + 'px ui-sans-serif,system-ui,sans-serif'; var w = c.measureText(s).width; c.restore(); return w; }
/* text with a small letter under the line: sub(c, ['ΣF', 'x', ' = 0 N'], …) */
function sub(c, parts, x, y, o) { parts.forEach(function (p, i) { var s = i % 2 ? o.size * .75 : o.size; label(c, p, x, i % 2 ? y + o.size * .3 : y, { color: o.color, size: s }); x += wtext(c, p, s) + 1; }); return x; }
function shade(col, k) { var n = parseInt(col.slice(1), 16), f = function (v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); }; return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
/* a ball with light on it */
var BA = '#2f66a8', BB = '#d97a1e';
function sphere(c, x, y, r, col, txt, al) {
  c.save(); if (al != null) c.globalAlpha = al; var g = c.createRadialGradient(x - r * .38, y - r * .42, r * .06, x, y, r * 1.04); g.addColorStop(0, shade(col, .72)); g.addColorStop(.35, shade(col, .16)); g.addColorStop(1, shade(col, -.38));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); if (txt) label(c, txt, x, y + 1, { color: '#fff', size: Math.max(14, r * .72), align: 'center' }); c.restore();
}
function shadow(c, x, y, w) { c.save(); c.globalAlpha = light() ? .16 : .4; c.fillStyle = '#0b1b30'; c.beginPath(); c.ellipse(x, y, w, Math.max(2, w * .16), 0, 0, 7); c.fill(); c.restore(); }

/* ---------------- people: a measured body drawn with simple limbs ----------------
   J(name) gives a joint on the canvas as [x, y, depth]; S is pixels in a metre */



/* text with small letters, at the left, the right or the middle */
function subw(c, parts, size) { var w = 0; parts.forEach(function (p, i) { w += wtext(c, p, i % 2 ? size * .75 : size) + 1; }); return w; }
function subt(c, parts, x, y, o) { var w = subw(c, parts, o.size); x = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x; if (o.plate) { c.save(); c.fillStyle = C().PLATE; c.globalAlpha = .88; c.fillRect(x - 4, y - o.size * .7, w + 8, o.size * 1.5); c.restore(); } return sub(c, parts, x, y, o); }
function dot(c, x, y, r, col) { c.save(); c.fillStyle = '#fff'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); }
function tint(col, a) { var n = parseInt(col.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function flat(col) { return light() ? { g: '#e4e8e2', f: '#dfe9d8' }[col] : { g: '#24364f', f: '#21402f' }[col]; }
/* a measuring line with arrows at both ends */
function span(c, x0, y0, x1, y1, col) { var mx = (x0 + x1) / 2, my = (y0 + y1) / 2; arrow(c, mx, my, x0, y0, { color: col, width: 2.4 }); arrow(c, mx, my, x1, y1, { color: col, width: 2.4 }); }
function ground(c, x0, x1, y, K, kind) { c.save(); c.fillStyle = flat(kind || 'g'); c.fillRect(x0, y, x1 - x0, 12); c.restore(); line(c, [[x0, y], [x1, y]], K.INK, 2.4); }


/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"jump": "kenji", "fast": "amara"};
var PON = false, PALL = /print-pdf/i.test(location.search);
function pnear() { var all = window.Reveal && Reveal.getSlides ? Reveal.getSlides() : [], i = all.indexOf(window.Reveal && Reveal.getCurrentSlide ? Reveal.getCurrentSlide() : null), q = PALL || i < 0 ? all : all.slice(Math.max(0, i - 1), i + 3), o = []; q.forEach(function (s) { Array.prototype.push.apply(o, s.querySelectorAll('.iplot')); }); return o; }
function pdraw() { pnear().forEach(function (n) { if (n._draw) { try { n._draw(); } catch (e) {} } }); }
function pslide() { PON = true; pdraw(); }
if (window.Reveal) { Reveal.on('ready', pslide); Reveal.on('slidechanged', pslide); if (Reveal.isReady && Reveal.isReady()) setTimeout(pslide, 0); } window.addEventListener('load', function () { setTimeout(pslide, 60); });
document.addEventListener('people-ready', function () { setTimeout(pdraw, 30); });
/* the body without 3D */
function plain(c, B, S) {
  var J = B.j, q = function (k) { return [J[k][0] * S, -J[k][1] * S]; }, L = function (a, b, w, col) { a = q(a); b = q(b); c.strokeStyle = col; c.lineWidth = w * S; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, sk = '#a9714b', sh = '#334155', st = '#1f8a8f'; c.save(); c.lineCap = 'round';
  L('shL', 'elL', .085, sk); L('elL', 'wrL', .07, sk); L('wrL', 'tipL', .06, sk); L('hipL', 'kneeL', .14, sh); L('kneeL', 'ankL', .10, sk); L('heelL', 'toeL', .07, '#475569'); L('neck', 'top', .11, sk); var h = q('head'); c.fillStyle = sk; c.beginPath(); c.arc(h[0], h[1], .10 * S, 0, 7); c.fill(); L('neck', 'hips', .26, st); L('hipR', 'kneeR', .15, sh); L('kneeR', 'ankR', .11, sk); L('heelR', 'toeR', .075, '#475569'); L('shR', 'elR', .09, sk); L('elR', 'wrR', .075, sk); L('wrR', 'tipR', .06, sk); c.restore();
}
/* draw a person: u is the part of the cycle or of the clip, x and gy the place of the origin, S pixels per metre.
   o: flip, alpha, who, add (turned joints), az (seen from another side), tl, floor (y of the ground, for a shadow), rot and about (the whole picture turned about a point).
   Gives back a function: name of a joint -> [x, y]; .com is the centre of gravity and .B the whole body */
function guy(c, name, u, x, gy, S, o) {
  o = o || {}; var none = function () { return [x, gy]; }, B, f = o.flip ? -1 : 1, k, x0 = 9, x1 = -9, z0 = 9, z1 = -9, rot = o.rot || 0, ab = o.about || [0, 0]; none.com = [x, gy]; none.B = null; if (!window.P3 || !P3.body) return none; if (o.az != null || o.tl) { var v = viewOf(name, o); o.ri = v[0]; o.up = v[1]; }
  B = P3.body(name, u, o); if (!B) return none; for (k in B.j) { x0 = Math.min(x0, B.j[k][0]); x1 = Math.max(x1, B.j[k][0]); z0 = Math.min(z0, B.j[k][1]); z1 = Math.max(z1, B.j[k][1]); } x0 -= .24; x1 += .24; z0 -= .16; z1 += .18;
  if (o.floor != null) { var q = Math.max(0, Math.min(1, 1 - (o.floor - gy + z0 * S * -1 - S * .1) / S / 3)); c.save(); c.fillStyle = light() ? '#0f172a' : '#000'; c.globalAlpha = (light() ? .10 : .35) * q * (o.alpha || 1); c.beginPath(); c.ellipse(x + f * B.com[0] * S, o.floor + .012 * S, .30 * S * (o.wide || 1), .035 * S, 0, 0, 7); c.fill(); c.restore(); }
  c.save(); c.imageSmoothingQuality = 'high'; if (o.alpha != null) c.globalAlpha *= o.alpha; c.translate(x, gy); c.scale(f, 1); if (rot) { c.translate(ab[0] * S, -ab[1] * S); c.rotate(-rot); c.translate(-ab[0] * S, ab[1] * S); }
  if (PON && !P3.wait && !P3.blit(c, name, u, x0 * S, -z1 * S, (x1 - x0) * S, (z1 - z0) * S, x0, z1, S, o)) plain(c, B, S); c.restore();
  var at = function (p) { var X = p[0] - ab[0], Y = p[1] - ab[1], C_ = Math.cos(rot), S_ = Math.sin(rot); return [x + f * S * (ab[0] + X * C_ - Y * S_), gy - S * (ab[1] + X * S_ + Y * C_)]; }, P = function (n) { return B.j[n] ? at(B.j[n]) : [x, gy]; }; P.com = at(B.com); P.B = B; P.at = at; return P;
}
/* the picture plane of a clip turned by az about the vertical and tilted by tl */
function viewOf(name, o) { var q = P3.clip(name), m = q && (q.m || q.f), r = m ? m.v[0] : [1, 0, 0], a = o.az || 0, t = o.tl || 0, R = [r[0] * Math.cos(a) - r[1] * Math.sin(a), r[0] * Math.sin(a) + r[1] * Math.cos(a), 0], l = Math.hypot(R[0], R[1]) || 1; R = [R[0] / l, R[1] / l, 0]; var E = [R[1], -R[0], 0]; return [R, [-E[0] * Math.sin(t), -E[1] * Math.sin(t), Math.cos(t)]]; }

/* ---------------- small tools of this lecture ---------------------------- */
var DEG = Math.PI / 180, TAU = 2 * Math.PI;
/* a part of a circle, angles counterclockwise in radians; head: a point at the end */
function bow(c, x, y, r, a0, a1, col, w, head) {
  if (Math.abs(a1 - a0) < .004) return; var h = head ? Math.min(Math.abs(a1 - a0) * r * .6, 6 + w * 2.4) / r * (a1 > a0 ? 1 : -1) : 0, e = a1 - h * .8; c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, -a0, -e, a1 > a0); c.stroke();
  if (head) { var b = a1 - h, k = 4 + w * 1.25; c.beginPath(); c.moveTo(x + r * Math.cos(a1), y - r * Math.sin(a1)); c.lineTo(x + (r + k) * Math.cos(b), y - (r + k) * Math.sin(b)); c.lineTo(x + (r - k) * Math.cos(b), y - (r - k) * Math.sin(b)); c.closePath(); c.fill(); } c.restore();
}
function on(x, y, r, a) { return [x + r * Math.cos(a), y - r * Math.sin(a)]; }
function ring(c, x, y, r, col, w, dash) { c.save(); c.strokeStyle = col; c.lineWidth = w || 1.5; if (dash) c.setLineDash(dash); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore(); }
/* a picture turned about one of its own points: px pz in metres of the picture, th counterclockwise */
function turned(c, name, i, px, pz, x, y, S, th, al) {
  var m = PM[name], k = S / m.s; c.save(); c.imageSmoothingQuality = 'high'; if (al != null) c.globalAlpha *= al; c.translate(x, y); c.rotate(-th); pblit(c, name, PCYC[name] ? i / m.n : m.n > 1 ? i / (m.n - 1) : 0, (m.x0 - px) * S, (pz - m.z1) * S, m.w * k, m.h * k); c.restore();
}
/* somebody seen from above who turns about the point x, y with a bat or with a hammer */
var HAND = .42;
function above(c, x, y, S, th, R, bat, o) {
  o = o || {}; var g = on(x, y, HAND * S, th), e = on(x, y, R * S, th); c.save(); c.fillStyle = light() ? 'rgba(15,23,42,.10)' : 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(x + 6, y + 9, .33 * S, .33 * S, 0, 0, 7); c.fill(); c.restore();
  if (bat) { c.save(); c.translate(x, y); c.rotate(-th); var a = (HAND - .06) * S, b = R * S, q = c.createLinearGradient(0, -.035 * S, 0, .035 * S); q.addColorStop(0, '#e2b77c'); q.addColorStop(.5, '#c8924f'); q.addColorStop(1, '#8a5c2c'); c.fillStyle = q; c.beginPath(); c.moveTo(a, -.022 * S); c.lineTo(a + .03 * S, -.012 * S); c.lineTo(a + .30 * S, -.014 * S); c.quadraticCurveTo(a + .5 * S, -.034 * S, b - .05 * S, -.036 * S); c.quadraticCurveTo(b, -.036 * S, b, 0); c.quadraticCurveTo(b, .036 * S, b - .05 * S, .036 * S); c.quadraticCurveTo(a + .5 * S, .034 * S, a + .30 * S, .014 * S); c.lineTo(a + .03 * S, .012 * S); c.lineTo(a, .022 * S); c.closePath(); c.fill(); c.restore(); }
  else if (!o.free) line(c, [g, e], light() ? '#475569' : '#cbd5e1', 2.4); turned(c, 'top', 0, 0, 0, x, y, S, th); if (!bat && !o.free) sphere(c, e[0], e[1], Math.max(8, .062 * S), '#59626f'); return { g: g, e: e };
}
/* the name of the x axis for a graph that is not at the bottom of the canvas */
function xname(ax, s) { label(ax.c, s, (ax.pl + ax.W - ax.pr) / 2, ax.H - ax.pb + 44, { size: 16, align: 'center' }); }
function deg(v) { return d0(Math.round(v) || 0) + '°'; }

/* ============================================================
   THE MUSCLE MODEL: one place for every curve of the lecture
   ============================================================ */
function MC() { var K = C(); return { l: K.BLUE, v: K.ACC, t: K.GRN, a: K.ORG, p: K.VIO, m: light() ? '#a63d33' : '#d9695d' }; }
function curve(ax, f, a, b, o) { var L = [], i; for (i = 0; i <= 120; i++) { var x = a + (b - a) * i / 120; L.push([x, f(x)]); } ax.poly(L, o); }
function txt(c, s, x, y, w, o) { var a = s.split(' '), l = '', n = 0; a.forEach(function (q) { if (l && wtext(c, l + ' ' + q, o.size) > w) { label(c, l, x, y + n * o.size * 1.35, o); l = q; n++; } else l = l ? l + ' ' + q : q; }); label(c, l, x, y + n * o.size * 1.35, o); return n + 1; }

/* ---------------- pictures: a sarcomere, a muscle belly, the arm ---------- */
/* a muscle belly between two points, with tendons. w is the half width at rest, L0 the rest length: it gets thicker when it gets shorter */
function belly(c, a, b, w, o) {
  o = o || {}; var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), t0 = o.t0 == null ? .10 : o.t0, t1 = o.t1 == null ? .22 : o.t1, l = L * (1 - t0 - t1), W = w * Math.sqrt(Math.max(.4, (o.rest || l) / l)), Q = MC(), i; c.save(); if (o.alpha != null) c.globalAlpha = o.alpha; c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); c.strokeStyle = light() ? '#e9e2d2' : '#d8d2c4'; c.lineCap = 'round'; c.lineWidth = o.tw || 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * t0 + 6, 0); c.moveTo(L * (1 - t1) - 6, 0); c.lineTo(L, 0); c.stroke(); c.strokeStyle = 'rgba(90,80,60,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, (o.tw || 7) / 2); c.lineTo(L * t0, (o.tw || 7) / 2); c.moveTo(L * (1 - t1), (o.tw || 7) / 2); c.lineTo(L, (o.tw || 7) / 2); c.stroke();
  var g = c.createLinearGradient(0, -W, 0, W); g.addColorStop(0, shade('#b5483c', .18)); g.addColorStop(.4, '#b5483c'); g.addColorStop(1, shade('#b5483c', -.35)); var x0 = L * t0, x1 = L * (1 - t1), path = function (k) { c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + l * .22, -W * 1.33 * k, x1 - l * .22, -W * 1.33 * k, x1, 0); c.bezierCurveTo(x1 - l * .22, W * 1.33 * k, x0 + l * .22, W * 1.33 * k, x0, 0); }; c.fillStyle = g; path(1); c.fill(); c.strokeStyle = 'rgba(255,235,225,' + (W < 18 ? .22 : .35) + ')'; c.lineWidth = Math.min(1.4, Math.max(.6, W * .04)); for (i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + l * .22, W * 1.33 * i / 5, x1 - l * .22, W * 1.33 * i / 5, x1, 0); c.stroke(); } c.restore();
}
/* the arm: f is the bend of the elbow in degrees (0 straight). Gives the points and the geometry of the muscle, in metres and in pixels */


/* force red, moment arm orange, moment violet, the other force blue, internal (muscles) green */
function QT() { var K = C(); return { f: K.ACC, d: K.ORG, t: K.VIO, l: K.BLUE, m: K.GRN }; }
function ink3() { return light() ? '#5b6675' : '#9fb0c6'; }
function steel(c, x, y, w, h, r) { c.save(); var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, light() ? '#9fb0c2' : '#7f92ab'); g.addColorStop(.35, light() ? '#d5dee8' : '#a9bacf'); g.addColorStop(1, light() ? '#76879a' : '#566a84'); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, r == null ? 5 : r); c.fill(); c.restore(); }
function pinD(c, x, y, r) { var K = C(); c.save(); c.fillStyle = K.INK; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = light() ? '#fff' : '#0f1a2c'; c.beginPath(); c.arc(x, y, r * .42, 0, 7); c.fill(); c.restore(); }
/* a turning arrow about x, y: sg +1 counterclockwise, -1 clockwise; a0 is where its middle is */
function curl2(c, x, y, r, sg, col, w, mid) { mid = mid == null ? Math.PI / 2 : mid; var h = 1.05; bow(c, x, y, r, mid - sg * h, mid + sg * h, col, w, true); }


function cgm(c, x, y, r) { var K = C(), i; c.save(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = '#0f172a'; for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, i * Math.PI, i * Math.PI + Math.PI / 2); c.closePath(); c.fill(); } c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore(); }
function turnable(node, b, V, x0, y0, x1, y1, redraw) {
  var cv = b.cv, a0 = V.az, t0 = V.tl, hold = null, inside = function (e) { var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * b.W, y = (e.clientY - r.top) / r.height * b.H; return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
  cv.style.touchAction = 'pan-y'; cv.setAttribute('data-prevent-swipe', ''); cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A figure in space that turns: drag it, or use the arrow keys');
  cv.addEventListener('pointerdown', function (e) { if (!inside(e)) return; hold = [e.clientX, e.clientY, V.az, V.tl]; V.hand = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.style.cursor = 'grabbing'; e.stopPropagation(); if (e.pointerType === 'mouse') e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) { if (!hold) { cv.style.cursor = inside(e) ? 'grab' : ''; return; } var w = cv.getBoundingClientRect().width / b.W; V.az = hold[2] - (e.clientX - hold[0]) / w * .009; if (e.pointerType === 'mouse') V.tl = Math.max(.05, Math.min(1.45, hold[3] + (e.clientY - hold[1]) / w * .007)); redraw(); e.stopPropagation(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, function () { hold = null; cv.style.cursor = ''; }); });
  cv.addEventListener('keydown', function (e) { var k = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (!k) return; V.hand = true; V.az += k[0]; V.tl = Math.max(.05, Math.min(1.45, V.tl + k[1])); redraw(); e.preventDefault(); e.stopPropagation(); });
  V.home = function () { V.hand = false; V.az = a0; V.tl = t0; };
}
/* ---------------- for the bodies in space ------------------------------- */
/* a value that goes from one to the next: K is [[seconds, value], …], still in between when two values are the same */
function keyE(s, K) { if (s <= K[0][0]) return K[0][1]; for (var i = 1; i < K.length; i++) if (s <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ease((s - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
/* the round floor under somebody who can be turned */
function disc(c, x, y, r, tl) { c.save(); c.fillStyle = flat('g'); c.strokeStyle = C().GRID; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, r, Math.max(4, r * Math.sin(tl)), 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
/* the sign for something that can be turned by hand */
function handSign(c, x, y, r) { var K = C(); c.save(); c.globalAlpha = .75; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r, r * .36, 0, .5, Math.PI * 2 - .9); c.stroke(); var a = Math.PI * 2 - .9, px = x + r * Math.cos(a), py = y + r * .36 * Math.sin(a); c.fillStyle = K.MUT; c.beginPath(); c.moveTo(px + 7, py + 5); c.lineTo(px - 7, py - 3); c.lineTo(px + 4, py - 9); c.fill(); c.restore(); }
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
function mark(c, P, r) { cgm(c, P.com[0], P.com[1], r); }
/* turn the vector v about the axis n (a unit vector) by a */
function rotV(v, n, a) { var c = Math.cos(a), s = Math.sin(a), d = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) * (1 - c); return [v[0] * c + (n[1] * v[2] - n[2] * v[1]) * s + n[0] * d, v[1] * c + (n[2] * v[0] - n[0] * v[2]) * s + n[1] * d, v[2] * c + (n[0] * v[1] - n[1] * v[0]) * s + n[2] * d]; }
/* somebody in the air: the centre of gravity stands at x, y, and the body has turned by a about the axis ax through it */
function guyR(c, name, u, x, y, S, o) { o = o || {}; var v = viewOf(name, { az: o.view || 0, tl: o.tilt || 0 }), n = o.ax || [0, 1, 0], a = -(o.a || 0), q = { who: o.who, add: o.add, alpha: o.alpha, shirt: o.shirt, ri: rotV(v[0], n, a), up: rotV(v[1], n, a) }, B = window.P3 && P3.body ? P3.body(name, u, q) : null; if (!B) return guy(c, name, u, x, y, S, q); return guy(c, name, u, x - B.com[0] * S, y + B.com[1] * S, S, q); }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
function inert(B, M, n, k, p, only) { var I = 0; p = p || B.comv; B.seg.forEach(function (g, i) { if (only && only.indexOf(i) < 0) return; var m = g.m * M, d = [0, 1, 2].map(function (j) { return (g.b[j] - g.a[j]) * k; }), L = Math.hypot(d[0], d[1], d[2]); if (g.k === 'headneck') { d = [0, 0, 1]; L = .27 * k; } if (g.k === 'foot') { d = [1, 0, 0]; L = .16 * k; } var l = Math.hypot(d[0], d[1], d[2]) || 1, c = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / l, kt = SEGK[g.k][0] * L, kl2 = m / (SEGK[g.k][1] * 1000 * Math.PI * L) / 2, r = [0, 1, 2].map(function (j) { return (g.v[j] - p[j]) * k; }), rn = r[0] * n[0] + r[1] * n[1] + r[2] * n[2]; I += m * (kt * kt * (1 - c * c) + kl2 * c * c + r[0] * r[0] + r[1] * r[1] + r[2] * r[2] - rn * rn); }); return I; }
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }

/* ============================================================
   THREE ATHLETES THAT TURN
   ============================================================ */
var AK = window.AK18;
/* somebody who holds a bar: the hands stay at x, y */
function onbar(c, u, x, y, S, who_) { var B = window.P3 && P3.body ? P3.body('giant', 0, { who: who_ }) : null; if (!B) return; var h = [(B.j.tipR[0] * .35 + B.j.wrR[0] * .65), (B.j.tipR[1] * .35 + B.j.wrR[1] * .65)]; return guyR0(c, 'giant', 0, x, y, S, { who: who_, a: u, p: [B.v.wrR[0] * .65 + B.v.tipR[0] * .35, 0, B.v.wrR[2] * .65 + B.v.tipR[2] * .35] }); }
/* like guyR, but about any point p of the body */
function guyR0(c, name, u, x, y, S, o) { var v = viewOf(name, {}), n = [0, 1, 0], q = { who: o.who, ri: rotV(v[0], n, -(o.a || 0)), up: rotV(v[1], n, -(o.a || 0)) }, B = P3.body(name, u, q), a = B.pr(o.p); return guy(c, name, u, x - a[0] * S, y + a[1] * S, S, q); }
D.register('athletes', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, t = still() ? .6 : s, S = p ? 70 : 104; ax.clear(); var x1 = W * .13, x2 = W * .44, x3 = W * .79, y = p ? 180 : 210, gy = y + .97 * S; /* the skater */ disc(c, x1, gy, S * .55, .14); var P = guyR(c, 'skate', .5 - .5 * Math.cos(t * .9), x1, y, S, { who: 'mei', ax: [0, 0, 1], a: t * 3.4 }); line(c, [[x1, y - 1.05 * S], [x1, y - .82 * S]], Q.t, 2.4, [5, 4]); bow(c, x1, y - .92 * S, p ? 16 : 22, .3, 2.9, Q.t, p ? 3 : 4, true);
    P = guyR(c, 'dive', .5 - .5 * Math.cos(t * 1.1 + .5), x2, y - (p ? 0 : 0), S, { who: 'mateo', ax: [0, 1, 0], a: t * 1.9 }); cgm(c, x2, y, p ? 8 : 10); var yb = y - (p ? 14 : 14); onbar(c, 1.6 * t + .7 * Math.sin(1.6 * t), x3, yb, S * .60, 'joseph'); c.save(); c.fillStyle = light() ? '#64748b' : '#cbd5e1'; c.beginPath(); c.arc(x3, yb, p ? 5 : 7, 0, 7); c.fill(); c.restore();
    var yl = H - (p ? 80 : 92); [['skater', 'head to toe', x1], ['diver', 'side to side', x2], ['gymnast', 'around the bar', x3]].forEach(function (r) { label(c, r[0], r[2], yl, { size: sz + 1, align: 'center' }); label(c, r[1], r[2], yl + (p ? 21 : 26), { size: p ? 14 : 15, align: 'center', color: K.MUT }); }); label(c, 'three axes, the same three laws', W / 2, H - (p ? 18 : 22), { size: sz, align: 'center', color: Q.t });
  }, .6);
});
/* a rod on a pin, seen from above: masses at the distances r (metres), turned by a */
function rodP(c, x, y, k, a, L, ms, o) { o = o || {}; c.save(); c.translate(x, y); c.rotate(-a); steel(c, -6, -5, L * k + 12, 10, 4); c.restore(); ms.forEach(function (m) { var q = on(x, y, m[0] * k, a); weight(c, q[0], q[1], m[2], m[3], m[4], o.sz || 14); }); pinD(c, x, y, o.pin || 9); }
D.register('nearfar', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, T = 5.2, t = still() ? 2 : Math.min(3.6, s % T), k = p ? 88 : 108, h = H / 2; ax.clear(); [['the mass is near the axis', .45, Q.l], ['the mass is twice as far', .9, Q.f]].forEach(function (r, i) { var y = h * i + h * .57, x = p ? 130 : 190, a = .5 * 1.05 * t * t * (i ? .25 : 1); if (i) line(c, [[10, h], [W - 10, h]], K.GRID, 1.6); label(c, r[0], 14, h * i + (p ? 18 : 22), { size: sz + 1, color: r[2] }); if (a > .05) { c.save(); c.globalAlpha = .16; c.fillStyle = r[2]; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r[1] * k, 0, -Math.min(a, TAU), true); c.closePath(); c.fill(); c.restore(); } ring(c, x, y, r[1] * k, K.GRID, 1.6, [5, 5]); rodP(c, x, y, k, a, r[1], [[r[1], 0, p ? 13 : 17, r[2], '']], {}); curl2(c, x, y, p ? 26 : 32, 1, Q.t, p ? 4 : 5, -1.2); var X = p ? 292 : 420; label(c, 'the same mass', X, y - (p ? 38 : 44), { size: sz - 1 }); label(c, 'the same torque', X, y - (p ? 14 : 14), { size: sz - 1, color: Q.t }); label(c, d0(Math.round(a / DEG / 5) * 5) + '°', X, y + (p ? 26 : 32), { size: sz + 12, color: r[2] }); label(c, 'turned so far', X, y + (p ? 52 : 64), { size: p ? 14 : 15, color: K.MUT }); });
  }, 2);
});
/* ============================================================
   I = Σ m r²
   ============================================================ */
D.register('sumr', function (node) {
  var b = fig(node, 1180, 400, 430, 500), ax = b.ax, r2 = .75;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, k = p ? 270 : 560, x = p ? 34 : 110, y = p ? 128 : 134, X = function (r) { return x + r * k; }, I1 = .625, I2 = 10 * r2 * r2; ax.clear(); steel(c, X(0), y - 7, 1.3 * k, 14, 5); [[.25, Q.l], [r2, Q.f]].forEach(function (r, i) { var yy = y - (p ? 52 : 62) - (i ? (p ? 34 : 38) : 0); line(c, [[X(r[0]), yy], [X(r[0]), y]], K.MUT, 1.5, [4, 5]); span(c, X(0), yy, X(r[0]), yy, r[1]); label(c, fmt(r[0], 2) + ' m', (X(0) + X(r[0])) / 2, yy - (p ? 0 : 0), { size: sz - 1, align: 'center', color: r[1], plate: true }); weight(c, X(r[0]), y, p ? 21 : 32, r[1], '10 kg', p ? 14 : 17); }); line(c, [[X(0), y - (p ? 98 : 112)], [X(0), y]], K.MUT, 1.5, [4, 5]); pinD(c, X(0), y, p ? 9 : 13); label(c, 'A', X(0) - (p ? 14 : 24), y + (p ? 24 : 30), { size: sz + 4 });
    var y0 = p ? 206 : 218, kb = (p ? 392 : 900) / 16.5, xb = p ? 18 : 110, hb = p ? 26 : 34; [['10 (0.25)²', I1, Q.l], ['10 (' + fmt(r2, 2) + ')²', I2, Q.f]].forEach(function (r, i) { var yy = y0 + i * (p ? 62 : 46); label(c, r[0] + ' = ' + fmt(r[1], 3), p ? xb : xb + Math.max(8, r[1] * kb) + 14, p ? yy - 6 : yy + hb / 2, { size: sz, color: r[2] }); c.fillStyle = r[2]; c.fillRect(xb, p ? yy + 8 : yy, Math.max(3, r[1] * kb), hb); }); var yt = y0 + (p ? 136 : 100); c.fillStyle = Q.l; c.fillRect(xb, p ? yt + 14 : yt, I1 * kb, hb + 4); c.fillStyle = Q.f; c.fillRect(xb + I1 * kb, p ? yt + 14 : yt, I2 * kb, hb + 4); subt(c, ['I', 'A', ' = ' + fmt(I1 + I2, 3) + ' kg·m²'], p ? xb : xb + (I1 + I2) * kb + 14, p ? yt - 2 : yt + hb / 2 + 2, { size: sz + 8, color: K.INK }); label(c, 'the outer mass makes ' + d0(100 * I2 / (I1 + I2)) + ' % of it', p ? xb : xb, p ? yt + 72 : H - 24, { size: sz - 1, color: K.MUT });
  }
  selfslide(node, b.ctl, 'Distance of the second mass', 125, 75, function (v) { return fmt(Math.max(30, v) / 100, 2) + ' m'; }, function (v) { r2 = Math.max(30, Math.round(v)) / 100; draw(); }, function (q) { return keyE(q % 9, [[0, 75], [2, 75], [4, 100], [6.4, 100], [8.4, 75], [9, 75]]); }); node._draw = draw; draw();
});
D.register('square', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 4 : s % 7, f = keyE(t, [[0, 0], [1.2, 0], [2.8, 1], [6, 1], [7, 0]]), h = H / 2, k = p ? 128 : 190; ax.clear(); [['double the mass', Q.l], ['double the distance', Q.f]].forEach(function (r, i) { var y0 = h * i, y = y0 + (p ? 84 : 96), x = p ? 30 : 44, rr = i ? 1 + f : 1, m = i ? 1 : 1 + f, I = m * rr * rr, X = x + rr * k * .92; if (i) line(c, [[10, y0], [W - 10, y0]], K.GRID, 1.6); label(c, r[0], 14, y0 + (p ? 20 : 24), { size: sz + 2, color: r[1] }); steel(c, x, y - 6, 2.12 * k * .92, 12, 4); pinD(c, x, y, p ? 8 : 11); weight(c, X, y, (p ? 15 : 20) * Math.pow(m, .5), r[1], '', 14); var yb = y0 + (p ? 134 : 158), w = (W - 2 * x) / 4.0; c.fillStyle = tint(r[1], .22); c.fillRect(x, yb, w * .985, p ? 34 : 42); [1, 2, 3, 4].forEach(function (n) { c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.4; c.strokeRect(x + (n - 1) * w, yb, w, p ? 34 : 42); c.restore(); }); c.fillStyle = r[1]; c.fillRect(x, yb, w * I, p ? 34 : 42); label(c, 'I × ' + fmt(I, I % 1 > .02 && I % 1 < .98 ? 1 : 0), x, yb + (p ? 60 : 72), { size: sz + 7, color: r[1] }); label(c, i ? 'r counts twice' : 'm counts once', W - x, yb + (p ? 60 : 72), { size: sz - 1, align: 'right', color: K.MUT }); });
  }, 4);
});
/* ============================================================
   THE RADIUS OF GYRATION
   ============================================================ */
D.register('gyration', function (node) {
  var b = fig(node, 1180, 400, 430, 500), ax = b.ax, r2 = .75, cg = false, tm = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, k = p ? 250 : 420, x = p ? 54 : 130, a0 = cg ? (.25 + r2) / 2 : 0, I = 10 * ((.25 - a0) * (.25 - a0) + (r2 - a0) * (r2 - a0)), kk = Math.sqrt(I / 20), th = .16 * Math.sin(tm * 1.5), y1 = p ? 92 : 104, y2 = p ? 282 : 292, X0 = x + a0 * k; ax.clear(); [[y1, [[.25, 10, '10 kg'], [r2, 10, '10 kg']]], [y2, [[a0 + kk, 20, '20 kg']]]].forEach(function (r, i) { var y = r[0], pt = function (d) { return on(X0, y, (d - a0) * k, th); }; c.save(); c.translate(X0, y); c.rotate(-th); steel(c, -a0 * k, -6, 1.12 * k, 12, 5); c.restore(); r[1].forEach(function (m, j) { var q = pt(m[0]); weight(c, q[0], q[1], (i ? 1.35 : 1) * (p ? 19 : 28), i ? Q.t : j ? Q.f : Q.l, m[2], p ? 14 : 17); }); pinD(c, X0, y, p ? 8 : 12); label(c, cg ? 'CofG' : 'A', X0 - (cg ? 0 : (p ? 22 : 30)), y + (cg ? (p ? 34 : 44) : 0), { size: sz + 2, align: 'center' }); });
    var yk = y2 + (p ? 56 : 66); span(c, X0, yk, X0 + kk * k, yk, Q.t); label(c, 'k = ' + fmt(kk, 3) + ' m', X0 + kk * k / 2 + (cg ? kk * k / 2 + 14 : 0), yk + (cg ? 0 : (p ? 20 : 26)), { size: sz + 2, align: cg ? 'left' : 'center', color: Q.t }); if (p) { label(c, 'I = Σ m r² = ' + fmt(I, 2) + ' kg·m²', 14, 176, { size: 17 }); label(c, 'the same I, all the mass at k', 14, 206, { size: 15, color: Q.t }); label(c, 'k = √(I / m) = √(' + fmt(I, 2) + ' / 20)', 14, y2 + 118, { size: 17, color: Q.t }); label(c, '= ' + fmt(kk, 3) + ' m', 14, y2 + 146, { size: 20, color: Q.t }); } else { var tx = 700; label(c, 'I = Σ m r²', tx, 84, { size: 21 }); label(c, '= 10 (' + fmt(Math.abs(.25 - a0), 2) + ')² + 10 (' + fmt(Math.abs(r2 - a0), 2) + ')²', tx, 118, { size: 21 }); label(c, '= ' + fmt(I, 2) + ' kg·m²', tx, 152, { size: 25 }); label(c, 'all 20 kg at one distance k, the same I', tx, 252, { size: 19, color: Q.t }); label(c, 'k = √(I / m) = √(' + fmt(I, 2) + ' / 20)', tx, 288, { size: 21, color: Q.t }); label(c, '= ' + fmt(kk, 3) + ' m', tx, 324, { size: 25, color: Q.t }); }
  }
  slider(b.ctl, 'Distance of the outer mass', 40, 105, 1, 75, function (v) { return fmt(v / 100, 2) + ' m'; }, function (v) { r2 = v / 100; draw(); }); keepOut(seg(ctlRow(b.ctl), [['0', 'Axis at A'], ['1', 'Axis at the centre of gravity']], '0', function (v) { cg = v === '1'; draw(); }));
  var raf, t0; function loop(ts) { if (!t0) t0 = ts; tm = (ts - t0) / 1000; draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); tm = 0; draw(); }; node._draw = draw; draw();
});
D.register('kthigh', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, N = [['about the hip', 0, .540, 'k near'], ['about its own centre of gravity', .433, .323, 'k about CofG'], ['about the knee', 1, .653, 'k far']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, i = still() ? 1 : Math.floor(s / 3) % 3, z = still() ? 1 : ease((s % 3) / .7), n = N[i], L = p ? 250 : 340, x0 = (W - L) / 2 + (p ? 0 : 10), y = p ? 210 : 250, sk = light() ? '#c08a63' : '#b98058', X = x0 + n[1] * L, d = i === 2 ? -1 : 1, th = still() ? 0 : .14 * Math.sin((s % 3) * TAU / 1.5); ax.clear(); c.save(); c.translate(X, y); c.rotate(-th); c.translate(-X, -y); c.fillStyle = sk; c.beginPath(); c.moveTo(x0, y - L * .17); c.bezierCurveTo(x0 + L * .4, y - L * .19, x0 + L * .75, y - L * .11, x0 + L, y - L * .11); c.arc(x0 + L, y, L * .11, -Math.PI / 2, Math.PI / 2); c.bezierCurveTo(x0 + L * .75, y + L * .11, x0 + L * .4, y + L * .17, x0, y + L * .17); c.arc(x0, y, L * .17, Math.PI / 2, -Math.PI / 2); c.fill(); line(c, [[x0, y], [x0 + L, y]], tint('#ffffff', .8), 2, [7, 6]); cgm(c, x0 + .433 * L, y, p ? 11 : 14); c.restore(); pinD(c, X, y, p ? 11 : 14);
    label(c, 'hip', x0 - (p ? 0 : 6), y - L * .17 - (p ? 14 : 18), { size: sz - 1, align: 'center', color: K.MUT }); label(c, 'knee', x0 + L, y - L * .17 - (p ? 14 : 18), { size: sz - 1, align: 'center', color: K.MUT }); label(c, n[0], W / 2, p ? 26 : 34, { size: sz + 4, align: 'center' }); var yk = y + L * .17 + (p ? 34 : 44); line(c, [[X, y], [X, yk + 8]], K.MUT, 1.5, [4, 5]); c.save(); c.globalAlpha = z; span(c, X, yk, X + d * n[2] * L, yk, Q.t); label(c, 'k = ' + fmt(n[2], 3) + ' × length', W / 2, yk + (p ? 36 : 46), { size: sz + 6, align: 'center', color: Q.t }); c.restore(); label(c, i === 1 ? 'the smallest one' : i ? 'the largest one: the heavy end is far away' : '0.540² = 0.323² + 0.433²', W / 2, yk + (p ? 70 : 88), { size: sz - 1, align: 'center', color: K.MUT });
  }, 1);
});

/* ============================================================
   THROWN THINGS TURN ABOUT THEIR CENTRE OF GRAVITY
   ============================================================ */
function bat(c, L) { c.fillStyle = '#c89255'; c.beginPath(); c.moveTo(-L * .66, -L * .017); c.bezierCurveTo(-L * .3, -L * .018, -L * .1, -L * .045, L * .1, -L * .043); c.lineTo(L * .31, -L * .040); c.quadraticCurveTo(L * .36, 0, L * .31, L * .040); c.lineTo(L * .1, L * .043); c.bezierCurveTo(-L * .1, L * .045, -L * .3, L * .018, -L * .66, L * .017); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-L * .05, -L * .03, L * .36, L * .018); c.fillStyle = '#334155'; c.fillRect(-L * .64, -L * .017, L * .20, L * .034); c.beginPath(); c.arc(-L * .655, 0, L * .026, 0, 7); c.fill(); }
function club(c, L) { c.fillStyle = light() ? '#64748b' : '#a9bacf'; c.fillRect(-L * .74, -L * .008, L * .98, L * .016); c.fillStyle = '#334155'; c.fillRect(-L * .75, -L * .013, L * .22, L * .026); c.fillStyle = light() ? '#475569' : '#cbd5e1'; c.beginPath(); c.moveTo(L * .22, -L * .02); c.quadraticCurveTo(L * .33, -L * .035, L * .315, L * .06); c.quadraticCurveTo(L * .29, L * .125, L * .22, L * .11); c.closePath(); c.fill(); }
D.register('thrown', function (node) {
  var b = fig(node, 660, 560, 430, 480, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, T = 3.4, i = still() ? 0 : Math.floor(s / T) % 2, f = still() ? .5 : Math.min(1, (s % T) / 2.8), L = p ? 170 : 230, x0 = p ? 60 : 90, x1 = W - (p ? 60 : 90), yb = H - (p ? 110 : 120), h = p ? 210 : 270, at = function (q) { return [x0 + (x1 - x0) * q, yb - 4 * h * q * (1 - q)]; }, dr = function (q, al) { var a = at(q); c.save(); c.globalAlpha = al; c.translate(a[0], a[1]); c.rotate(q * 7.6 - .7); (i ? club : bat)(c, L); c.restore(); }, tr = [], q; ax.clear(); for (q = 0; q <= 1.001; q += .025) tr.push(at(q)); line(c, tr, Q.m, 2.4, [8, 6]); for (q = 0; q < f; q += .165) dr(q, .22); dr(f, 1); var a = at(f); cgm(c, a[0], a[1], p ? 10 : 13); label(c, i ? 'a golf club' : 'a bat', 14, p ? 22 : 28, { size: sz + 5 }); label(c, 'the centre of gravity goes along a smooth curve,', W / 2, H - (p ? 48 : 54), { size: sz - .5, align: 'center', color: Q.m }); label(c, 'and everything else turns about it', W / 2, H - (p ? 22 : 26), { size: sz - .5, align: 'center' });
  }, 1);
});
D.register('twocg', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 9 : s % 11, k = p ? 370 : 560, x = p ? 40 : 74, y = p ? 128 : 150, X = function (r) { return x + r * k; }, a1 = ease(t - 1), a2 = ease(t - 3.4), a3 = ease(t - 6); ax.clear(); steel(c, X(0), y - 6, .94 * k, 12, 5); label(c, 'A', X(0) - 4, y + (p ? 28 : 34), { size: sz + 3, align: 'center' }); c.save(); c.fillStyle = K.INK; c.beginPath(); c.arc(X(0), y, p ? 5 : 7, 0, 7); c.fill(); c.restore(); [[.25, Q.l, 1], [.75, Q.f, 0]].forEach(function (r) { var yy = y - (p ? 44 : 54) - (r[2] ? 0 : (p ? 32 : 38)); c.save(); c.globalAlpha = 1 - .7 * a2; span(c, X(0), yy, X(r[0]), yy, r[1]); label(c, fmt(r[0], 2) + ' m', (X(0) + X(r[0])) / 2, yy, { size: sz - 1, align: 'center', color: r[1], plate: true }); c.restore(); weight(c, X(r[0]), y, p ? 22 : 30, r[1], '10 kg', p ? 14 : 16); });
    c.save(); c.globalAlpha = a1; cgm(c, X(.5), y, p ? 11 : 14); label(c, 'CofG 0.50 m from A', X(.5), y + (p ? 54 : 66), { size: sz + 1, align: 'center', color: Q.t }); c.restore(); if (a2 > 0) { c.save(); c.globalAlpha = a2; var yy = y + (p ? 86 : 104); span(c, X(.5), yy, X(.25), yy, Q.d); span(c, X(.5), yy, X(.75), yy, Q.d); label(c, '0.25 m', X(.375), yy + (p ? 18 : 22), { size: sz - 1, align: 'center', color: Q.d }); label(c, '0.25 m', X(.625), yy + (p ? 18 : 22), { size: sz - 1, align: 'center', color: Q.d }); c.restore(); }
    var yb = p ? 330 : 372, w = (W - 2 * (p ? 16 : 40)) / 6.4, xb = p ? 16 : 40, hh = p ? 28 : 36; c.save(); c.globalAlpha = Math.max(.1, a2); label(c, 'about A', xb, yb - 14, { size: sz - 1, color: K.MUT }); c.fillStyle = tint(ink3(), .45); c.fillRect(xb, yb, w * 6.25, hh); label(c, '6.25', xb + w * 6.25 - 10, yb + hh / 2, { size: sz, align: 'right' }); label(c, 'about the centre of gravity', xb, yb + hh + (p ? 24 : 28), { size: sz - 1, color: Q.t }); c.fillStyle = Q.t; c.fillRect(xb, yb + hh + (p ? 38 : 44), w * 1.25, hh); label(c, '1.25 kg·m²', xb + w * 1.25 + 10, yb + hh + (p ? 38 : 44) + hh / 2, { size: sz + 2, color: Q.t }); c.restore(); c.save(); c.globalAlpha = Math.max(.1, a3); label(c, 'k = √(1.25 / 20) = 0.25 m', W - xb, yb + hh + (p ? 38 : 44) + hh / 2 + (p ? 38 : 0), { size: sz + 1, align: 'right', color: Q.d }); c.restore();
  }, 9);
});
/* ============================================================
   THE CHEAPEST AXIS
   ============================================================ */
function bodyI(h) { /* a standing body, the axis from side to side at the height h (m) */ var I0 = 11.099, M = 60.74, z = .98; return I0 + M * (h - z) * (h - z); }
D.register('minaxis', function (node) {
  var b = fig(node, 1180, 440, 430, 620), ax = b.ax, v = 0, body = false;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19; ax.clear(); var q = v / 100, d, I, Imin;
    if (!body) { d = q; I = 10 * (d - .25) * (d - .25) + 10 * (d - .75) * (d - .75); var k = p ? 340 : 400, x = p ? 44 : 60, y = p ? 96 : 200, X = function (r) { return x + r * k; }; steel(c, X(0), y - 6, k, 12, 5); weight(c, X(.25), y, p ? 20 : 28, Q.l, '10 kg', p ? 14 : 16); weight(c, X(.75), y, p ? 20 : 28, Q.f, '10 kg', p ? 14 : 16); label(c, 'A', X(0), y + (p ? 50 : 60), { size: sz + 2, align: 'center' }); label(c, 'B', X(1), y + (p ? 50 : 60), { size: sz + 2, align: 'center' }); line(c, [[X(.5), y - (p ? 44 : 60)], [X(.5), y + (p ? 44 : 60)]], Q.m, 2, [6, 5]); label(c, 'CofG', X(.5), y + (p ? 58 : 78), { size: sz, align: 'center', color: Q.m }); line(c, [[X(d), y - (p ? 40 : 54)], [X(d), y + (p ? 30 : 40)]], Q.t, 4); pinD(c, X(d), y, p ? 9 : 12); curl2(c, X(d), y, p ? 38 : 52, 1, Q.t, p ? 4 : 5, Math.PI / 2); }
    else { d = 1.79 * q; I = bodyI(d); var S = p ? 82 : 214, gy = p ? 176 : 414, x = p ? 214 : 240; ground(c, x - (p ? 110 : 170), x + (p ? 110 : 170), gy, K); guy(c, 'poses', 0, x, gy, S, { who: 'kenji' }); line(c, [[x - (p ? 100 : 150), gy - .98 * S], [x + (p ? 100 : 150), gy - .98 * S]], Q.m, 2, [6, 5]); label(c, 'CofG', x + (p ? 106 : 158), gy - .98 * S, { size: sz, color: Q.m }); line(c, [[x - (p ? 84 : 126), gy - d * S], [x + (p ? 84 : 126), gy - d * S]], Q.t, 5); label(c, 'axis', x - (p ? 90 : 134), gy - d * S, { size: sz, align: 'right', color: Q.t }); }
    var R = body ? [0, 1.8, 0, 80] : [0, 1, 0, 8]; part(ax, p ? 50 : 640, p ? 262 : 58, W - 14, H - (p ? 54 : 56), R[0], R[1], R[2], R[3]); ax.frame({ grid: true, xticks: body ? [0, .5, 1, 1.5] : [0, .25, .5, .75, 1], yticks: body ? [0, 20, 40, 60, 80] : [0, 2, 4, 6, 8], xlabel: body ? 'Height of the axis (m)' : 'Axis, distance from A (m)' }); label(c, 'moment of inertia (kg·m²)', p ? 12 : 590, p ? 238 : 28, { size: p ? 14 : 18, color: Q.t }); var f = body ? bodyI : function (r) { return 10 * (r - .25) * (r - .25) + 10 * (r - .75) * (r - .75); }, m = body ? .98 : .5; ax.fn(f, { color: Q.t, width: p ? 4 : 5.5 }); line(c, [[ax.X(m), ax.Y(R[2])], [ax.X(m), ax.Y(R[3])]], Q.m, 2, [6, 5]); dot(c, ax.X(d), ax.Y(f(d)), p ? 8 : 10, Q.t); var rr = d > R[1] * .55; label(c, fmt(I, body ? 1 : 2), ax.X(d) + (rr ? -14 : 14), ax.Y(f(d)) - (p ? 12 : 16) * (rr || d < R[1] * .45 ? -.6 : 1), { size: sz + 5, align: rr ? 'right' : 'left', color: Q.t, plate: true }); label(c, (p ? 'at the CofG: ' : 'smallest at the centre of gravity: ') + (body ? '11.1' : '1.25'), W - 14, p ? 280 : 28, { size: p ? 14 : 17, align: 'right', color: Q.m, plate: p });
  }
  selfslide(node, b.ctl, 'Where the axis is', 100, 0, function (x) { return body ? fmt(1.79 * x / 100, 2) + ' m' : fmt(x / 100, 2) + ' m'; }, function (x) { v = x; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .8); }); keepOut(seg(ctlRow(b.ctl), [['0', 'Two masses'], ['1', 'A standing person']], '0', function (x) { body = x === '1'; draw(); })); node._draw = draw; draw();
});
D.register('parallel', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 4 : s % 8, d = .5 * keyE(t, [[0, 0], [1.2, 0], [3.6, 1], [6.4, 1], [8, 0]]), k = p ? 370 : 520, x = p ? 40 : 80, y = p ? 118 : 140, X = function (r) { return x + r * k; }, w = still() ? .0 : .10 * Math.sin(s * 3), ax_ = .5 - d; ax.clear(); c.save(); c.translate(X(ax_), y); c.rotate(-w); c.translate(-X(ax_), -y); steel(c, X(0), y - 6, k, 12, 5); weight(c, X(.25), y, p ? 20 : 28, Q.l, '10 kg', p ? 14 : 16); weight(c, X(.75), y, p ? 20 : 28, Q.l, '10 kg', p ? 14 : 16); cgm(c, X(.5), y, p ? 10 : 13); c.restore(); pinD(c, X(ax_), y, p ? 10 : 13); label(c, 'axis', X(ax_), y - (p ? 40 : 50), { size: sz, align: 'center', color: Q.t }); var yy = y + (p ? 50 : 62); if (d > .02) span(c, X(ax_), yy, X(.5), yy, Q.d); label(c, 'd = ' + fmt(d, 2) + ' m', X(.5 - d / 2), yy + (p ? 20 : 26), { size: sz + 1, align: 'center', color: Q.d });
    var y0 = p ? 268 : 316, w1 = (W - (p ? 32 : 80)) / 6.4, xb = p ? 16 : 40, hh = p ? 46 : 58, a = 1.25, e = 20 * d * d; c.fillStyle = Q.m; c.fillRect(xb, y0, a * w1, hh); c.fillStyle = Q.d; c.fillRect(xb + a * w1, y0, e * w1, hh); subt(c, ['I', 'CofG'], xb, y0 - (p ? 16 : 20), { size: sz, color: Q.m }); label(c, 'm d²', xb + a * w1 + (p ? 8 : 12), y0 - (p ? 16 : 20), { size: sz, color: Q.d }); var yt = y0 + hh + (p ? 40 : 52); label(c, '1.25 + (20)(' + fmt(d, 2) + ')²', xb, yt, { size: sz + 5 }); label(c, '= 1.25 + ' + fmt(e, 2) + ' = ' + fmt(a + e, 2) + ' kg·m²', xb, yt + (p ? 34 : 42), { size: sz + 5, color: Q.t }); label(c, d > .495 ? 'the same 6.25 as about A' : d < .005 ? 'the smallest value: the axis is at the CofG' : 'moving the axis away only adds', xb, yt + (p ? 68 : 82), { size: sz - 1, color: K.MUT });
  }, 4);
});
/* ============================================================
   A PERSON, THREE AXES, FIVE POSITIONS
   ============================================================ */
var AX3 = [['mediolateral', 'side to side: a somersault', [0, 1, 0], 'ml'], ['anteroposterior', 'front to back: a cartwheel', [1, 0, 0], 'ap'], ['longitudinal', 'head to toe: a twist', [0, 0, 1], 'long']];
D.register('axes3', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, V = { az: -.62, tl: .20 };
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = 5, i = still() ? 0 : Math.floor(s / T) % 3, t = still() ? .5 : s % T, a = keyE(t, [[0, 0], [.9, 0], [4.4, 1], [5, 1]]) * TAU * (i === 1 ? 1 : 1), A = AX3[i], S = p ? 148 : 190, x = W / 2, y = p ? 232 : 270, cols = [Q.f, Q.l, Q.m], v = viewOf('poses', { az: V.az, tl: V.tl }), pr = function (q) { return [x + S * (q[0] * v[0][0] + q[1] * v[0][1] + q[2] * v[0][2]), y - S * (q[0] * v[1][0] + q[1] * v[1][1] + q[2] * v[1][2])]; }, E = [v[0][1], -v[0][0], 0]; if (still()) a = .5; ax.clear(); var ends = AX3.map(function (q, k) { var n = q[2], L = k === 2 ? 1.18 : 1.02; return [[-n[0] * L, -n[1] * L, -n[2] * L], [n[0] * L, n[1] * L, n[2] * L]]; }); var half = function (k, far) { var n = ends[k], d = [n[0], n[1]].map(function (q) { return q[0] * E[0] + q[1] * E[1]; }), f = d[0] > d[1] ? n[0] : n[1], o = f === n[0] ? n[1] : n[0]; line(c, [pr([0, 0, 0]), pr(far ? o : f)], k === i ? cols[k] : tint(cols[k], .5), k === i ? 5 : 2.6, k === i ? null : [6, 6]); }; [0, 1, 2].forEach(function (k) { half(k, true); }); guyR(c, 'poses', 0, x, y, S, { who: 'sofia', view: V.az, tilt: V.tl, ax: A[2], a: a }); [0, 1, 2].forEach(function (k) { if (k < 2) half(k, false); }); cgm(c, x, y, p ? 9 : 11);
    [['left', [0, 1.1, 0]], ['right', [0, -1.1, 0]], ['front', [1.12, 0, 0]], ['back', [-1.12, 0, 0]], ['up', [0, 0, 1.24]], ['down', [0, 0, -1.26]]].forEach(function (q) { var e = pr(q[1]); label(c, q[0], e[0], e[1], { size: p ? 14 : 16, align: 'center', color: K.MUT, plate: true }); }); label(c, A[0], p ? 12 : 16, p ? 20 : 26, { size: sz + 5, color: cols[i] }); label(c, A[1], p ? 12 : 16, p ? 46 : 58, { size: sz - 1 }); handSign(c, W - (p ? 28 : 38), H - (p ? 20 : 26), p ? 18 : 22);
  }, 1);
  turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* the body of the figures below: 70 kg and 1.79 m */
var MB = 70, KB = 1.79 / 1.735;
function armsAdd(a) { return [{ b: 'upperarm_l', ax: [1, 0, 0], a: a }, { b: 'upperarm_r', ax: [1, 0, 0], a: -a }]; }
var PO3 = { arms: ['Arms out', 'poses', function (f) { return [0, armsAdd(1.42 * f)]; }, 2], tuck: ['Tuck', 'dive', function (f) { return [f, null]; }, 0] };
D.register('posable3', function (node) {
  var b = fig(node, 1180, 490, 430, 640), ax = b.ax, V = { az: -.5, tl: .12 }, w = 'arms', f = 1, spin = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 124 : 196, x = p ? W / 2 : 300, y = p ? 190 : 250, q = PO3[w], g = q[2](f), A = AX3[q[3]], cols = [Q.f, Q.l, Q.m]; ax.clear(); var n = A[2], v = viewOf(q[1], { az: V.az, tl: V.tl }), pr = function (u, L) { return [x + S * L * (u[0] * v[0][0] + u[1] * v[0][1] + u[2] * v[0][2]), y - S * L * (u[0] * v[1][0] + u[1] * v[1][1] + u[2] * v[1][2])]; }; line(c, [pr(n, -1.2), pr(n, 1.2)], cols[q[3]], 3, [8, 6]); var P = guyR(c, q[1], g[0], x, y, S, { who: 'marcus', add: g[1], view: V.az, tilt: V.tl, ax: n, a: spin }); cgm(c, x, y, p ? 9 : 12); handSign(c, p ? W - 30 : x + 230, p ? 356 : 464, p ? 18 : 22); if (!P.B) return; var B = P.B, x1 = p ? 14 : 640, wd = p ? W - 28 : 500; label(c, 'moment of inertia (kg·m²)', x1, p ? 400 : 70, { size: sz + (p ? 1 : 4) });
    AX3.forEach(function (a, i) { var I = inert(B, MB, a[2], KB), yy = (p ? 432 : 130) + i * (p ? 66 : 112), mx = 18, hh = p ? 20 : 34, on_ = i === q[3]; label(c, a[0], x1, yy, { size: sz, color: cols[i] }); label(c, fmt(I, 1) , x1 + wd, yy, { size: sz + (on_ ? 7 : 3), align: 'right', color: cols[i] }); c.fillStyle = tint(cols[i], .14); c.fillRect(x1, yy + (p ? 14 : 20), wd, hh); c.fillStyle = cols[i]; c.fillRect(x1, yy + (p ? 14 : 20), wd * I / mx, hh); });
  }
  var sl = selfslide(node, b.ctl, 'From straight to the position', 100, 100, function (v) { return d0(v) + ' %'; }, function (v, q) { f = v / 100; if (q && q !== 9) spin = q * 1.6; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .8); }); keepOut(seg(ctlRow(b.ctl), [['arms', 'Arms to the side'], ['tuck', 'Into a tuck']], 'arms', function (x) { w = x; draw(); })); node._draw = draw; turnable(node, b, V, 0, 0, b.port ? b.W : 610, b.port ? 370 : b.H, draw); draw();
});
var FIVE = [['Anteroposterior', '12.0 to 15.0', 'poses', 0, 0, [1, 0, 0], 1.5708, 12, 15, 11.5, 'kenji'], ['Mediolateral', '10.5 to 13.0', 'poses', 0, 0, [0, 1, 0], 0, 10.5, 13, 11.1, 'nia'], ['Mediolateral', '4.0 to 5.0', 'dive', 1, 0, [0, 1, 0], .4, 4, 5, 4.2, 'samuel'], ['Longitudinal', '1.0 to 1.2', 'poses', 0, 0, [0, 0, 1], 0, 1, 1.2, .89, 'emma'], ['Longitudinal', '2.0 to 2.5', 'poses', 0, 1.42, [0, 0, 1], 0, 2, 2.5, 2.14, 'arjun']];
D.register('five', function (node) {
  var b = fig(node, 1180, 400, 430, 740, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, S = p ? 66 : 122, cols = { 0: Q.l, 1: Q.f, 2: Q.f, 3: Q.m, 4: Q.m }, t = still() ? .35 : s; ax.clear(); FIVE.forEach(function (r, i) { var cw = p ? 0 : W / 5, x = p ? 70 : cw * (i + .5), y = p ? 72 + i * 146 : 128, sl = r[2] === 'dive', w = i < 2 ? .75 : i === 2 ? 2.0 : i === 3 ? 4.6 : 2.0; if (p && i) line(c, [[10, i * 146], [W - 10, i * 146]], K.GRID, 1.4); guyR(c, r[2], r[3], x, y, S, { who: r[10], add: r[4] ? armsAdd(r[4]) : null, view: sl ? -.0 : i === 0 ? 0 : i === 1 ? -.9 : 0, ax: r[5], a: t * w }); if (i > 2) { bow(c, x, y - S * (p ? .92 : 1.02), p ? 12 : 18, .4, 2.8, cols[i], 3, true); } cgm(c, x, y, p ? 6 : 8); var tx = p ? 150 : x, al = p ? 'left' : 'center', y0 = p ? y - 44 : 270; label(c, r[0], tx, y0, { size: sz, align: al, color: cols[i] }); label(c, r[1], tx, y0 + (p ? 27 : 32), { size: sz + (p ? 6 : 8), align: al }); if (!p || i === 0) label(c, p ? 'kg·m²' : 'kg·m²', p ? tx + 128 : tx, p ? y0 + 28 : y0 + 60, { size: p ? 14 : 15, align: al, color: K.MUT }); var bx = p ? 150 : x - cw * .40, bw_ = p ? 262 : cw * .8, by = p ? y0 + 50 : 348, k = bw_ / 15.5; c.fillStyle = tint(cols[i], .13); c.fillRect(bx, by, bw_, p ? 14 : 18); c.fillStyle = tint(cols[i], .5); c.fillRect(bx + r[7] * k, by, Math.max(3, (r[8] - r[7]) * k), p ? 14 : 18); c.fillStyle = K.INK; c.fillRect(bx + r[9] * k - 1.5, by - 4, 3, p ? 22 : 26); label(c, fmt(r[9], r[9] < 1 ? 2 : 1), Math.max(bx + 12, Math.min(bx + bw_ - 14, bx + r[9] * k)), by + (p ? 32 : 40), { size: p ? 14 : 15, align: 'center' }); });
  }, .35);
});
D.register('reach', function (node) {
  var b = fig(node, 660, 440, 430, 420, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 3 : s % 7, f = keyE(t, [[0, 0], [1.2, 0], [2.8, 1], [5.6, 1], [7, 0]]), S = p ? 176 : 206, gy = H - (p ? 60 : 64), x = p ? 150 : 220, P = null; ax.clear(); ground(c, 10, p ? 300 : 420, gy, K); line(c, [[x, 14], [x, gy]], Q.m, 2, [7, 6]); P = guy(c, 'poses', 0, x, gy, S, { who: 'priya', add: [{ b: 'upperarm_l', ax: [1, 0, 0], a: 1.42 * f }] }); if (!P.B) return; mark(c, P, p ? 9 : 11); var I = inert(P.B, MB, [0, 0, 1], KB), hx = P('tipL'), bx = p ? 330 : 480, bw_ = p ? 56 : 80, bh = p ? 250 : 290, by = p ? 40 : 48; c.fillStyle = tint(Q.m, .14); c.fillRect(bx, by, bw_, bh); c.fillStyle = Q.m; c.fillRect(bx, by + bh * (1 - I / 2.4), bw_, bh * I / 2.4); label(c, fmt(I, 2), bx + bw_ / 2, by + bh * (1 - I / 2.4) - (p ? 14 : 16), { size: sz + 5, align: 'center', color: Q.m }); label(c, 'kg·m²', bx + bw_ / 2, by + bh + (p ? 18 : 20), { size: p ? 14 : 16, align: 'center', color: K.MUT }); label(c, 'moment of inertia about the long axis', W / 2, H - (p ? 16 : 18), { size: sz - .5, align: 'center', color: Q.m });
  }, 3);
});

/* ============================================================
   THE SWINGING LEG OF A RUNNER
   ============================================================ */
var LEG = [5, 6, 7], RUNL = null;
function runL() { if (RUNL) return RUNL; if (!window.P3 || !P3.body || !P3.body('fast', 0, {})) return null; var B = [], S = [], K_ = [], i; for (i = 0; i <= 50; i++) { var q = P3.body('fast', i / 50, {}), h = q.v.hipR, k = q.v.kneeR, a = q.v.ankR, I = inert(q, 60, [0, 1, 0], 1, h, LEG), L1 = Math.hypot(k[0] - h[0], k[2] - h[2]), u = [(k[0] - h[0]) / L1, (k[2] - h[2]) / L1], Ls = Math.hypot(a[0] - k[0], a[2] - k[2]), M = 60, th = q.seg[5], st = M * .1 * (Math.pow(.433 * L1, 2) + Math.pow(.323 * L1, 2)) + M * .0465 * (Math.pow(L1 + .433 * Ls, 2) + Math.pow(.302 * Ls, 2)) + M * .0145 * (Math.pow(L1 + Ls + .05, 2) + .005); B.push([i * 2, I]); S.push([i * 2, st]); var c1 = ((h[0] - k[0]) * (a[0] - k[0]) + (h[2] - k[2]) * (a[2] - k[2])) / L1 / Ls; K_.push(180 - Math.acos(Math.max(-1, Math.min(1, c1))) / DEG); } var m = 0; B.forEach(function (v, j) { if (v[1] < B[m][1]) m = j; }); return RUNL = { b: B, s: S, k: K_, m: m }; }
D.register('swingleg', function (node) {
  var b = fig(node, 1180, 480, 430, 700), ax = b.ax, u = .66;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 176 : 238, gy = p ? 340 : 450, x = p ? 180 : 260, R = runL(); ax.clear(); ground(c, 8, p ? W - 8 : 500, gy, K); if (!R) return; var P = guy(c, 'fast', u, x, gy, S, {}), h = P('hipR'), k = P('kneeR'), a = P('ankR'), L1 = Math.hypot(k[0] - h[0], k[1] - h[1]), L2 = Math.hypot(a[0] - k[0], a[1] - k[1]), n = [(k[0] - h[0]) / L1, (k[1] - h[1]) / L1], e = [k[0] + n[0] * L2, k[1] + n[1] * L2]; c.save(); c.lineCap = 'round'; line(c, [h, k, a], Q.f, p ? 6 : 8); line(c, [k, e], ink3(), p ? 5 : 7, [3, 12]); c.restore(); weight(c, a[0], a[1], p ? 8 : 11, Q.f, '', 1); ring(c, e[0], e[1], p ? 8 : 11, ink3(), 3, [4, 4]); pinD(c, h[0], h[1], p ? 8 : 11); pinD(c, k[0], k[1], p ? 6 : 8); var f = u * 50, i0 = Math.min(49, Math.floor(f)), w = f - i0, vb = R.b[i0][1] + (R.b[i0 + 1][1] - R.b[i0][1]) * w, vs = R.s[i0][1] + (R.s[i0 + 1][1] - R.s[i0][1]) * w, kn = R.k[i0] + (R.k[i0 + 1] - R.k[i0]) * w;
    label(c, 'knee bent by ' + deg(kn), p ? 12 : 18, p ? 18 : 24, { size: sz }); var mx = 3.2; part(ax, p ? 46 : 600, p ? 440 : 74, W - 14, H - (p ? 52 : 56), 0, 100, 0, mx); ax.frame({ grid: true, xticks: [0, 20, 40, 60, 80, 100], yticks: [0, 1, 2, 3], xlabel: 'One stride of a run (%)' }); ax.poly(R.s, { color: ink3(), width: p ? 3 : 3.6, dash: [8, 6] }); fillTo(ax, R.b, 0, tint(Q.f, .12)); ax.poly(R.b, { color: Q.f, width: p ? 4.4 : 5.5 }); line(c, [[ax.X(u * 100), ax.Y(0)], [ax.X(u * 100), ax.Y(mx)]], K.MUT, 1.6); dot(c, ax.X(u * 100), ax.Y(vs), p ? 6 : 8, ink3()); dot(c, ax.X(u * 100), ax.Y(vb), p ? 7 : 9, Q.f); var X1 = p ? 12 : 552; label(c, 'moment of inertia of the leg about the hip (kg·m²)', X1, p ? 392 : 18, { size: p ? 14 : 18 }); label(c, 'dashed: the same thigh with a straight knee', X1, p ? 416 : 44, { size: p ? 14 : 16, color: ink3() }); label(c, d0(100 * (1 - vb / vs)) + ' % easier to swing', W - 18, ax.Y(.30), { size: sz + 4, align: 'right', color: Q.f, plate: true });
  }
  selfslide(node, b.ctl, 'The stride', 100, 66, function (v) { return d0(v) + ' %'; }, function (v) { u = Math.min(.999, v / 100); draw(); }, function (q) { return (q * 34) % 100; }); node._draw = draw; draw();
});
/* ============================================================
   ANGULAR MOMENTUM
   ============================================================ */
function bar3(c, x, y, w, h, f, col, name, val, sz) { label(c, name, x, y - sz * .85, { size: sz, color: col }); label(c, val, x + w, y - sz * .85, { size: sz, align: 'right', color: col }); c.fillStyle = tint(col, .14); c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * Math.max(0, Math.min(1, f)), h); }
/* the inertia of the diver between straight (0) and tucked (1), 60 kg; and a table of the turning over a round of T seconds */
var DIV = {}; function diveI(u) { var k = Math.round(u * 40); if (DIV[k] == null) { var B = window.P3 && P3.body ? P3.body('dive', k / 40, { who: 'mateo' }) : null; if (!B) return 10 - 6 * u; DIV[k] = inert(B, 60, [0, 1, 0], 1); } var f = u * 40, i = Math.min(39, Math.floor(f)); if (f === k) return DIV[k]; return diveI(i / 40) + (diveI((i + 1) / 40) - diveI(i / 40)) * (f - i); }
D.register('lbars', function (node) {
  var b = fig(node, 660, 560, 430, 540, false), ax = b.ax, T = 6, tab = null, L0 = 26;
  function U(t) { return keyE(t % T, [[0, 0], [1, 0], [2, 1], [4, 1], [5, 0], [6, 0]]); }
  function A(t) { if (!tab) { tab = [0]; for (var i = 1; i <= T * 50; i++) tab.push(tab[i - 1] + L0 * .30 / diveI(U((i - .5) / 50)) * 1.0 / 50 * 2.4); } var f = (t % T) * 50, i0 = Math.min(T * 50 - 1, Math.floor(f)); return Math.floor(t / T) * tab[T * 50] + tab[i0] + (tab[i0 + 1] - tab[i0]) * (f - i0); }
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 3 : s; if (!window.P3 || !P3.body || !P3.body('dive', 0, {})) { ax.clear(); return; } var u = U(t), I = diveI(u), S = p ? 112 : 140, x = W / 2, y = p ? 150 : 166; ax.clear(); guyR(c, 'dive', u, x, y, S, { who: 'mateo', a: still() ? .5 : A(t) }); cgm(c, x, y, p ? 9 : 11); var x0 = p ? 14 : 60, w = W - 2 * x0, y0 = p ? 338 : 370, dy = p ? 70 : 70, hh = p ? 22 : 26; bar3(c, x0, y0, w, hh, I / 15, Q.l, 'moment of inertia I', '', sz); bar3(c, x0, y0 + dy, w, hh, 26 / I / 8, Q.d, 'angular velocity ω', '', sz); bar3(c, x0, y0 + 2 * dy, w, hh, .72, Q.t, 'angular momentum L = Iω', 'always the same', sz);
  }, 3);
});
D.register('airborne', function (node) {
  var b = fig(node, 1180, 490, 430, 740), ax = b.ax, J = AK.jump, st = .5, n = J.t.length;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 19, i = Math.max(0, Math.min(n - 1, Math.round(st * (n - 1)))), t = J.t[i], S = p ? 132 : 168, gy = p ? 356 : 462, x = p ? W / 2 : 220, u = Math.max(0, Math.min(1, .56 + (t - J.t0) / (J.t1 - J.t0) * .275)), air = t >= J.t0 && t <= J.t1; ax.clear(); ground(c, p ? 60 : 30, p ? W - 60 : 410, gy, K); var P = guy(c, 'jump', u, x, gy, S, { floor: gy }); if (P.B) { mark(c, P, p ? 9 : 12); arrow(c, P.com[0], P.com[1], P.com[0], P.com[1] + (p ? 58 : 76), { color: Q.f, width: p ? 5 : 7 }); } label(c, air ? 'in the air: only gravity, through the CofG' : t < J.t0 ? 'pushing: the ground can make a torque' : 'landing', p ? W / 2 : 16, p ? 16 : 22, { size: sz, align: p ? 'center' : 'left', color: air ? Q.m : K.MUT });
    var R = [['vertical acceleration of the CofG (m/s²)', J.az, -20, 20, [-10, 0, 10], Q.f, -9.81], ['angular momentum about the CofG (kg·m²/s)', J.L, -2, 5, [0, 2, 4], Q.t, null]]; R.forEach(function (r, k) { var y0 = p ? 404 + k * 172 : 48 + k * 228, y1 = p ? y0 + 112 : y0 + 158; part(ax, p ? 44 : 540, y0, W - 14, y1, J.t[0], J.t[n - 1], r[2], r[3]); c.save(); c.fillStyle = tint(Q.m, .12); c.fillRect(ax.X(J.t0), y0, ax.X(J.t1) - ax.X(J.t0), y1 - y0); c.restore(); ax.frame({ grid: true, zero: true, xticks: [], yticks: r[4], yfmt: function (v) { return num(v, 0); } }); if (r[6]) line(c, [[ax.X(J.t[0]), ax.Y(r[6])], [ax.X(J.t[n - 1]), ax.Y(r[6])]], Q.m, 2, [7, 6]); ax.poly(J.t.map(function (v, m) { return [v, Math.max(r[2], Math.min(r[3], r[1][m]))]; }), { color: r[5], width: p ? 3.6 : 4.6 }); line(c, [[ax.X(t), y0], [ax.X(t), y1]], K.MUT, 1.6); dot(c, ax.X(t), ax.Y(Math.max(r[2], Math.min(r[3], r[1][i]))), p ? 6 : 8, r[5]); label(c, r[0], p ? 12 : 500, y0 - (p ? 16 : 22), { size: p ? 14 : 18, color: r[5] }); label(c, 'in the air', (ax.X(J.t0) + ax.X(J.t1)) / 2, y1 + (p ? 14 : 16), { size: p ? 14 : 15, align: 'center', color: Q.m }); });
  }
  selfslide(node, b.ctl, 'The jump', 100, 58, function (v) { return fmt(J.t[Math.round(v / 100 * (n - 1))] - J.t[0], 2) + ' s'; }, function (v) { st = v / 100; draw(); }, function (q) { return Math.min(100, (q % 5.4) * 23); }); node._draw = draw; draw();
});
var SK = { g: ['The example', .36, .04, 12], r: ['A real skater', 3.5, 1.0, 9] };
D.register('skater', function (node) {
  var b = fig(node, 1180, 470, 430, 660), ax = b.ax, f = 0, k = 'g', ang = .4;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, r = SK[k], I = r[1] + (r[2] - r[1]) * f, L = r[1] * r[3], w = L / I, S = p ? 168 : 218, x = p ? W / 2 : 290, gy = p ? 344 : 440, y = gy - .97 * S; ax.clear(); disc(c, x, gy, S * .62, .12); guyR(c, 'skate', f, x, y, S, { who: 'mei', tilt: .06, ax: [0, 0, 1], a: ang }); bow(c, x, y - 1.0 * S, (p ? 24 : 34), .35, 2.8, Q.t, p ? 3 : 5, true); var x0 = p ? 14 : 620, wd = p ? W - 28 : 500, y0 = p ? 404 : 100, dy = p ? 74 : 104, hh = p ? 24 : 34; bar3(c, x0, y0, wd, hh, I / r[1] * .92, Q.l, 'I', fmt(I, 2) + ' kg·m²', sz + 2); bar3(c, x0, y0 + dy, wd, hh, w / (r[1] / r[2] * r[3]) * .92, Q.d, 'ω', d0(w) + ' rad/s  =  ' + fmt(w / TAU, 1) + ' turns per second', sz + (p ? 0 : 2)); bar3(c, x0, y0 + 2 * dy, wd, hh, .6, Q.t, 'L = Iω', fmt(L, L < 10 ? 2 : 1) + ' kg·m²/s, always', sz + 2); var hot = w / TAU > 7; label(c, hot ? 'nobody turns this fast: about 5 is the most' : k === 'r' && f > .9 ? 'this is what the best skaters do' : '', x0, y0 + 3 * dy - (p ? 26 : 34), { size: sz, color: hot ? Q.f : Q.m });
  }
  var raf, t0, on_ = false, sl = slider(b.ctl, 'Arms, from out to in', 0, 100, 1, 0, function (v) { return d0(v) + ' %'; }, function (v) { f = v / 100; draw(); }); function stopA() { on_ = false; } ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { sl.input.addEventListener(e, stopA, { passive: true }); }); keepOut(seg(ctlRow(b.ctl), [['g', 'The example'], ['r', 'A real skater']], 'g', function (v) { k = v; draw(); })); var last = 0; function loop(ts) { if (!t0) { t0 = ts; last = ts; } var q = (ts - t0) / 1000, dt = Math.min(.1, (ts - last) / 1000); last = ts; if (on_) { f = keyE(q % 8, [[0, 0], [1.4, 0], [3, 1], [6, 1], [7.4, 0], [8, 0]]); sl.quiet(Math.round(f * 100)); } var r = SK[k], w = r[1] / (r[1] + (r[2] - r[1]) * f); ang += dt * 2.2 * Math.pow(w, .75); draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; on_ = true; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); on_ = false; f = 0; ang = .4; sl.quiet(0); draw(); }; node._draw = draw; draw();
});
D.register('spin2', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? .3 : s, S = p ? 122 : 172, gy = p ? 276 : 340, y = gy - .97 * S; ax.clear(); [['arms extended', 0, 1.1, '0.36 kg·m²', '12 rad/s', W * .27], ['arms in', 1, 5.4, '0.04 kg·m²', '108 rad/s', W * .77]].forEach(function (r, i) { disc(c, r[5], gy, S * .42, .14); guyR(c, 'skate', r[1], r[5], y, S, { who: 'nia', ax: [0, 0, 1], a: t * r[2] + .2 }); bow(c, r[5], y - 1.0 * S, p ? 18 : 24, .35, 2.8, Q.t, i ? 6 : 3, true); label(c, r[0], r[5], gy + (p ? 38 : 48), { size: sz, align: 'center' }); label(c, 'I = ' + r[3], r[5], gy + (p ? 72 : 88), { size: sz + 2, align: 'center', color: Q.l }); label(c, 'ω = ' + r[4], r[5], gy + (p ? 104 : 126), { size: sz + (i ? 6 : 2), align: 'center', color: Q.d }); }); label(c, 'L = 4.32 kg·m²/s for both', W / 2, H - (p ? 24 : 34), { size: sz + 2, align: 'center', color: Q.t });
  }, .3);
});
D.register('dive2', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? .35 : s, S = p ? 104 : 142, y = p ? 158 : 194; ax.clear(); [['position 1', 0, 1, .5, '15 kg·m²', '4 rad/s', W * .27], ['position 2', 1, 4, .25, '3.75 kg·m²', '16 rad/s', W * .77]].forEach(function (r, i) { var a = t * r[2] * .9; ring(c, r[6], y, r[3] * S, Q.d, 2, [5, 5]); guyR(c, 'dive', r[1], r[6], y, S, { who: 'liam', a: a }); cgm(c, r[6], y, p ? 8 : 11); var q = on(r[6], y, r[3] * S, .5); line(c, [[r[6], y], q], Q.d, p ? 4 : 5); label(c, 'k = ' + fmt(r[3], 2) + ' m', r[6], y + (p ? 148 : 192), { size: sz + 1, align: 'center', color: Q.d }); label(c, 'I = ' + r[4], r[6], y + (p ? 180 : 230), { size: sz + 1, align: 'center', color: Q.l }); label(c, 'ω = ' + r[5], r[6], y + (p ? 214 : 270), { size: sz + 5, align: 'center', color: Q.t }); label(c, r[0], r[6], p ? 18 : 22, { size: sz, align: 'center', color: K.MUT }); }); label(c, 'half the k, a quarter of the I, four times the ω', W / 2, H - (p ? 24 : 26), { size: sz - .5, align: 'center' });
  }, .35);
});
/* ============================================================
   HOW MANY SOMERSAULTS
   ============================================================ */
/* a dive: 1.2 s in the air. tuck 0 to 1 is how tightly the diver holds in the middle; I from 7.45 to 2.475 */
function water(c, x0, x1, y, h) { c.save(); var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, light() ? '#7db9de' : '#2b6a96'); g.addColorStop(1, light() ? '#3f86b5' : '#173f5f'); c.fillStyle = g; c.fillRect(x0, y, x1 - x0, h); c.strokeStyle = light() ? '#e6f3fb' : '#8cc3e6'; c.lineWidth = 2; c.beginPath(); for (var x = x0; x <= x1; x += 6) { var v = y + 2 * Math.sin(x * .09); x === x0 ? c.moveTo(x, v) : c.lineTo(x, v); } c.stroke(); c.restore(); }
function boardD(c, x, y, w) { c.save(); c.fillStyle = light() ? '#94a3b8' : '#64748b'; c.fillRect(x, y, w, 9); c.fillStyle = light() ? '#64748b' : '#475569'; c.fillRect(x + 6, y + 9, 16, 60); c.restore(); }
D.register('divespin', function (node) {
  var b = fig(node, 1180, 490, 430, 660), ax = b.ax, k = 1, T = .62;
  function I_() { return 7.45 + (2.475 - 7.45) * k; } function turns() { return 39 / I_() * 1.2 / TAU; }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 62 : 86, n = turns(), x0 = p ? 86 : 150, x1 = p ? 340 : 600, yw = p ? 402 : 440, y0 = p ? 176 : 210, h1 = p ? 108 : 128, tp = .34, at = function (z) { var x = x0 + (x1 - x0) * z, y; y = z < tp ? y0 - h1 * (1 - Math.pow((tp - z) / tp, 2)) : (y0 - h1) + (yw - (p ? 30 : 40) - (y0 - h1)) * Math.pow((z - tp) / (1 - tp), 2); return [x, y]; }, who_ = 'raven', Uz = function (z) { return k * keyE(z, [[0, 0], [.10, 0], [.26, 1], [.78, 1], [.94, 0], [1, 0]]); }, ph = function (z) { return z * n * TAU + 0; }; ax.clear(); water(c, 8, p ? W - 8 : 680, yw, p ? 44 : 44); boardD(c, 8, y0 + .98 * S, x0 - (p ? 0 : 0) + 10); var tr = [], z; for (z = 0; z <= 1; z += .02) tr.push(at(z)); line(c, tr, Q.m, 2, [7, 6]); [0, .17, .34, .52, .72].forEach(function (q) { if (q < T - .04) { var e = at(q); guyR(c, 'dive', Uz(q), e[0], e[1], S, { who: who_, a: ph(q), alpha: .25 }); } }); var e = at(T); guyR(c, 'dive', Uz(T), e[0], e[1], S, { who: who_, a: ph(T) }); cgm(c, e[0], e[1], p ? 6 : 8);
    var tx = p ? 14 : 730, ty = p ? 486 : 70, wd = p ? W - 28 : W - tx - 20; label(c, 'L = 39 kg·m²/s, 1.2 s in the air', tx, ty, { size: sz, color: K.MUT }); label(c, 'I = ' + fmt(I_(), 2) + ' kg·m²', tx, ty + (p ? 28 : 40), { size: sz + 3, color: Q.l }); label(c, 'ω = ' + fmt(39 / I_(), 1) + ' rad/s', p ? tx + 190 : tx, ty + (p ? 28 : 78), { size: sz + 3, color: Q.d }); var yb = ty + (p ? 60 : 150), u = wd / 3.25; if (!p) label(c, 'somersaults before the water', tx, yb - 22, { size: sz }); c.fillStyle = tint(Q.t, .14); c.fillRect(tx, yb, wd, p ? 28 : 40); c.fillStyle = Q.t; c.fillRect(tx, yb, u * n, p ? 28 : 40); [.5, 1, 1.5, 2, 2.5, 3].forEach(function (v) { line(c, [[tx + v * u, yb - 4], [tx + v * u, yb + (p ? 34 : 48)]], K.INK, v % 1 ? 1 : 2); if (v % 1 === 0) label(c, String(v), tx + v * u, yb + (p ? 46 : 64), { size: p ? 14 : 17, align: 'center' }); }); label(c, fmt(n, 2) + (p ? ' somersaults' : ''), tx, yb + (p ? 78 : 118), { size: p ? 22 : 46, color: Q.t }); if (!p) label(c, k > .97 ? 'three somersaults, in a tuck' : k < .03 ? 'one somersault, stretched' : Math.abs(n % .5 - .25) < .15 ? 'not a landing on the hands or the feet' : '', tx, yb + 160, { size: 17, color: K.MUT });
  }
  slider(b.ctl, 'How tightly the diver tucks', 0, 100, 1, 100, function (v) { return d0(v) + ' %'; }, function (v) { k = v / 100; draw(); }); var raf, t0; function loop(ts) { if (!t0) t0 = ts; T = Math.min(1, ((ts - t0) / 1000 % 4.4) / 3.4); draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); T = .62; draw(); }; node._draw = draw; draw();
});
D.register('gymtable', function (node) {
  var b = fig(node, 1180, 490, 430, 700), ax = b.ax, f = 0, R = AK.gym.rows;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 18, S = p ? 96 : 190, x = p ? 330 : 170, y = p ? 124 : 236, tot = 0; ax.clear(); guyR(c, 'dive', f, x, y, S, { who: 'emma', a: p ? 0 : 0 }); cgm(c, x, y, p ? 8 : 12); var x0 = p ? 14 : 400, xb = p ? 14 : 700, y0 = p ? 262 : 58, dy = p ? 47 : 44, kb = (p ? 402 : 420) / 3.4, h = p ? 16 : 24; if (!p) { label(c, 'm (kg)', 560, 20, { size: 16, align: 'right', color: K.MUT }); label(c, 'r (m)', 660, 20, { size: 16, align: 'right', color: Q.d }); } label(c, p ? 'own part' : 'own part, I about its own CofG', xb, p ? 214 : 20, { size: p ? 14 : 16, color: Q.l }); label(c, 'm r²', p ? 120 : 950, p ? 214 : 20, { size: p ? 14 : 16, color: Q.d }); R.forEach(function (r, i) { var d = r[3] + (r[4] - r[3]) * f, a = r[2], e = r[1] * d * d, yy = y0 + i * dy; tot += a + e; label(c, r[0], x0, p ? yy - 13 : yy + h / 2, { size: sz }); if (p) label(c, r[1] + ' kg at ' + fmt(d, 2) + ' m', 200, yy - 13, { size: 14, color: K.MUT }); else { label(c, fmt(r[1], 1), 560, yy + h / 2, { size: sz, align: 'right', color: K.MUT }); label(c, fmt(d, 2), 660, yy + h / 2, { size: sz, align: 'right', color: Q.d }); } c.fillStyle = Q.l; c.fillRect(xb, yy, Math.max(1.5, a * kb), h); c.fillStyle = Q.d; c.fillRect(xb + Math.max(1.5, a * kb), yy, e * kb, h); if (!p) label(c, fmt(a + e, 2), xb + (a + e) * kb + 12, yy + h / 2, { size: sz - 1 }); });
    label(c, 'the whole body: ' + fmt(tot, 2) + ' kg·m²', p ? 14 : 700, p ? H - 30 : H - 44, { size: p ? 20 : 28, color: Q.t }); label(c, f < .02 ? 'layout' : f > .98 ? 'tuck' : '', p ? 14 : 400, p ? 30 : H - 76, { size: p ? 20 : 24 }); label(c, 'a gymnast of 50 kg', p ? 14 : 400, p ? 60 : H - 44, { size: p ? 14 : 17, color: K.MUT });
  }
  selfslide(node, b.ctl, 'From layout to tuck', 100, 0, function (v) { return d0(v) + ' %'; }, function (v) { f = v / 100; draw(); }, function (q) { return 100 * keyE(q % 8, [[0, 0], [1.5, 0], [3.4, 1], [6, 1], [7.6, 0], [8, 0]]); }); node._draw = draw; draw();
});
/* ============================================================
   THE SECOND LAW
   ============================================================ */
D.register('law2', function (node) {
  var b = fig(node, 660, 560, 430, 540, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, T = 5, t = still() ? 1.7 : Math.min(3.6, s % T), k = p ? 132 : 180, h = H / 2; ax.clear(); [['the force far from the axis', .92], ['the same force, half the distance', .46]].forEach(function (r, i) { var y0 = h * i, x = p ? 60 : 90, y = y0 + h * .72, a = Math.min(.92, .5 * .30 * t * t * (i ? .5 : 1)), e = on(x, y, r[1] * k, a), n = [-Math.sin(a), -Math.cos(a)]; if (i) line(c, [[10, h], [W - 10, h]], K.GRID, 1.6); label(c, r[0], 14, y0 + (p ? 18 : 22), { size: sz + 1 }); c.save(); c.globalAlpha = .20; c.translate(x, y); steel(c, -8, -10, k + 14, 20, 5); c.restore(); c.save(); c.translate(x, y); c.rotate(-a); c.fillStyle = light() ? '#3f6ea8' : '#4f83c4'; c.beginPath(); c.roundRect(-14, -13, k + 26, 26, 6); c.fill(); c.restore(); var A = p ? 52 : 68; arrow(c, e[0] - n[0] * A, e[1] - n[1] * A, e[0] - n[0] * 13, e[1] - n[1] * 13, { color: Q.m, width: p ? 6 : 8 }); label(c, 'F', e[0] - n[0] * A + (p ? 12 : 16), e[1] - n[1] * A + 2, { size: sz + 5, color: Q.m }); line(c, [[x, y], e], Q.d, p ? 4 : 5); pinD(c, x, y, p ? 9 : 12); var X = p ? 262 : 410; subt(c, ['d', '⊥', i ? ' = ½' : ' = 1'], X, y0 + (p ? 60 : 74), { size: sz + 5, color: Q.d }); subt(c, ['M = F·d', '⊥'], X, y0 + (p ? 96 : 116), { size: sz + 1, color: Q.t }); c.fillStyle = Q.t; c.fillRect(X, y0 + (p ? 114 : 138), (p ? 150 : 220) * (i ? .5 : 1), p ? 16 : 20); label(c, 'α = M / I', X, y0 + (p ? 154 : 186), { size: sz + 1, color: Q.l }); c.fillStyle = Q.l; c.fillRect(X, y0 + (p ? 172 : 208), (p ? 150 : 220) * (i ? .5 : 1), p ? 16 : 20); });
  }, 1.7);
});
D.register('angimp', function (node) {
  var b = fig(node, 1180, 470, 430, 660), ax = b.ax, M = 20, T1 = 1.4, z = 1;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = T1 * z, w = M * t / 9, th = .5 * M / 9 * t * t; ax.clear(); part(ax, p ? 46 : 80, p ? 44 : 50, p ? W - 14 : 560, p ? 268 : H - 58, 0, 2, 0, 40); ax.frame({ grid: true, xticks: [0, .5, 1, 1.5, 2], yticks: [0, 10, 20, 30, 40], xlabel: p ? '' : 'Time (s)' }); if (p) xname(ax, 'Time (s)'); label(c, 'torque (N·m)', p ? 12 : 30, p ? 20 : 22, { size: sz - 1, color: Q.t }); c.fillStyle = tint(Q.t, .12); c.fillRect(ax.X(0), ax.Y(M), ax.X(T1) - ax.X(0), ax.Y(0) - ax.Y(M)); c.fillStyle = tint(Q.t, .42); c.fillRect(ax.X(0), ax.Y(M), ax.X(t) - ax.X(0), ax.Y(0) - ax.Y(M)); line(c, [[ax.X(0), ax.Y(0)], [ax.X(0), ax.Y(M)], [ax.X(T1), ax.Y(M)], [ax.X(T1), ax.Y(0)]], Q.t, p ? 4 : 5); label(c, d0(M) + ' × ' + fmt(t, 2) + ' = ' + fmt(M * t, 1) + ' N·m·s', ax.X(0) + 14, ax.Y(M / 2), { size: sz + 2, plate: false }); label(c, 'the area is the angular impulse', ax.X(0) + 14, ax.Y(M) - 16, { size: p ? 14 : 16, color: Q.t });
    var S = p ? 92 : 132, x = p ? 110 : 740, y = p ? 440 : 210; boardD(c, x - (p ? 90 : 120), y + .98 * S, p ? 96 : 136); guyR(c, 'dive', 0, x, y, S, { who: 'samuel', a: Math.min(1.25, th * .5) }); cgm(c, x, y, p ? 8 : 10); if (z < 1) curl2(c, x, y, p ? 34 : 46, -1, Q.t, p ? 4 : 6, Math.PI * .5); var tx = p ? 214 : 870, ty = p ? 370 : 130; label(c, 'I = 9 kg·m²', tx, ty, { size: sz + 1, color: Q.l }); label(c, 'M t = Iω', tx, ty + (p ? 40 : 56), { size: sz + 4, color: Q.t }); label(c, 'ω = ' + fmt(M * t, 1) + ' / 9', tx, ty + (p ? 76 : 104), { size: sz + 4 }); label(c, '= ' + fmt(w, 2) + ' rad/s', tx, ty + (p ? 110 : 148), { size: sz + 8, color: Q.d }); label(c, fmt(w / TAU, 2) + ' turns per second', tx, ty + (p ? 144 : 192), { size: p ? 14 : 17, color: K.MUT });
  }
  slider(b.ctl, 'Torque', 5, 40, 1, 20, function (v) { return d0(v) + ' N·m'; }, function (v) { M = v; draw(); }); slider(b.ctl, 'Time', 2, 20, 1, 14, function (v) { return fmt(v / 10, 1) + ' s'; }, function (v) { T1 = v / 10; draw(); }); var raf, t0; function loop(ts) { if (!t0) t0 = ts; z = Math.min(1, ((ts - t0) / 1000 % 4.6) / 2.2); draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); z = 1; draw(); }; node._draw = draw; draw();
});
D.register('accu', function (node) {
  var b = fig(node, 660, 560, 430, 480, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 3 : s % 4.6, h = H / 2, L = p ? 46 : 60; ax.clear(); [['a large torque, a short time', 30, .8, Q.f], ['a small torque, a long time', 10, 2.4, Q.l]].forEach(function (r, i) { var y0 = h * i + (p ? 46 : 54), y1 = h * (i + 1) - (p ? 26 : 32), x1 = p ? 268 : 420; if (i) line(c, [[10, h], [W - 10, h]], K.GRID, 1.6); label(c, r[0], 14, h * i + (p ? 20 : 24), { size: sz + 1, color: r[3] }); var X = function (v) { return L + (x1 - L) * v / 2.8; }, Y = function (v) { return y1 - (y1 - y0) * v / 34; }, q = Math.min(r[2], t * 1.0); line(c, [[L, y0 - 6], [L, y1], [x1, y1]], K.INK, 2); c.fillStyle = tint(r[3], .14); c.fillRect(X(0), Y(r[1]), X(r[2]) - X(0), y1 - Y(r[1])); c.fillStyle = tint(r[3], .5); c.fillRect(X(0), Y(r[1]), X(q) - X(0), y1 - Y(r[1])); label(c, 'M', L - 10, y0 + 4, { size: sz, align: 'right', color: K.MUT }); label(c, 't', x1, y1 + (p ? 13 : 16), { size: sz, align: 'right', color: K.MUT }); var bx = p ? 318 : 500, bh = y1 - y0; c.fillStyle = tint(Q.t, .14); c.fillRect(bx, y0, p ? 44 : 60, bh); var f = r[1] * q / 24; c.fillStyle = Q.t; c.fillRect(bx, y1 - bh * f * .9, p ? 44 : 60, bh * f * .9); label(c, 'Δ L', bx + (p ? 56 : 76), y1 - bh * f * .9, { size: sz + 3, color: Q.t }); });
  }, 3);
});
/* read off the printed curves: angular momentum 25, moment of inertia from 9.3 to 2.9 and back, over 50 frames */
D.register('divefig', function (node) {
  var b = fig(node, 660, 570, 430, 560, false), ax = b.ax, tab = null;
  function u_(f) { return keyE(f, [[0, 0], [2, 0], [18, 1], [32, 1], [48, 0], [50, 0]]); } function I_(f) { return 9.3 - 6.4 * u_(f); }
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 17, f = still() ? 30 : Math.min(50, (s % 5.6) / 4.6 * 50), i; if (!tab) { tab = [0]; for (i = 1; i <= 100; i++) tab.push(tab[i - 1] + 25 / I_((i - .5) / 2) * .5 / 24); } var A = function (q) { var j = Math.min(99, Math.floor(q * 2)); return tab[j] + (tab[j + 1] - tab[j]) * (q * 2 - j); }, S = p ? 40 : 54, x0 = p ? 50 : 76, x1 = W - (p ? 40 : 60), at = function (q) { var z = q / 50; return [x0 + (x1 - x0) * z, (p ? 128 : 150) - (p ? 84 : 98) * 4 * z * (1 - z)]; }; ax.clear(); var sc = (Math.PI * 2 + 2.9) / tab[100]; [0, 10, 20, 30, 40, 50].forEach(function (q) { var a = at(q), al = q <= f ? .42 : .14; guyR(c, 'dive', u_(q), a[0], a[1], S, { who: 'mateo', a: A(q) * sc + .1, alpha: al }); }); var a = at(f); guyR(c, 'dive', u_(f), a[0], a[1], S, { who: 'mateo', a: A(f) * sc + .1 });
    part(ax, p ? 14 : 20, p ? 218 : 252, W - (p ? 70 : 96), H - (p ? 50 : 54), 0, 50, 0, 1); ax.frame({ grid: true, xticks: [0, 10, 20, 30, 40, 50], yticks: [], xlabel: 'Frame number' }); var N = [[function () { return .92; }, Q.t, 'L', function () { return '25'; }], [function (q) { return I_(q) / 12.6; }, Q.l, 'I', function (q) { return fmt(I_(q), 1); }], [function (q) { return 25 / I_(q) / 12.6; }, Q.d, 'ω', function (q) { return fmt(25 / I_(q), 1); }]]; N.forEach(function (r) { ax.fn(r[0], { color: tint(r[1], .35), width: 3 }); fnlite2(c, r[0], f, ax, r[1], p ? 4.4 : 5.5); dot(c, ax.X(f), ax.Y(r[0](f)), p ? 6 : 8, r[1]); }); var yy = p ? 232 : 270; N.forEach(function (r, j) { var X = W - (p ? 62 : 84); label(c, r[2] + ' ' + r[3](f), X, yy + j * (p ? 70 : 84), { size: sz + 3, color: r[1] }); label(c, ['kg·m²/s', 'kg·m²', 'rad/s'][j], X, yy + j * (p ? 70 : 84) + (p ? 22 : 26), { size: p ? 14 : 14, color: K.MUT }); });
  }, 1);
});
function fnlite2(c, g, t, ax, col, w) { var L = [], i; for (i = 0; i <= 120; i++) { var x = t * i / 120; L.push([ax.X(x), ax.Y(g(x))]); } line(c, L, col, w); }



D.boot();

})();
