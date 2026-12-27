/* ============================================================
   EPHE 341: Angular kinetics 2, centre of gravity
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
window.CAST = {"s16": "mei"};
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
/* a body that sways about its ankles by the angle a (forwards is positive), the feet stay on the ground */
function sway(c, name, x, gy, S, a, o) { o = o || {}; var ad = [{ b: 'pelvis', ax: [0, 1, 0], a: a }, { b: 'foot_l', ax: [0, 1, 0], a: -a }, { b: 'foot_r', ax: [0, 1, 0], a: -a }], A, B; o.add = ad.concat(o.more || []); if (!window.P3 || !P3.body || !(A = P3.body(name, 0, { who: o.who }))) return guy(c, name, 0, x, gy, S, o); B = P3.body(name, 0, o); var k = B.j.ankR, q = A.j.ankR; return guy(c, name, 0, x + (q[0] - k[0]) * S * (o.flip ? -1 : 1), gy + (k[1] - q[1]) * S, S, o); }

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
/* the foot of the perpendicular from p onto the line through a with direction u (a unit vector) */
function footOf(p, a, u) { var t = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; return [a[0] + u[0] * t, a[1] + u[1] * t]; }
function rightA(c, f, p, u, s, col) { var d = [p[0] - f[0], p[1] - f[1]], L = Math.hypot(d[0], d[1]); if (L < s * 1.6) return; d = [d[0] / L * s, d[1] / L * s]; line(c, [[f[0] + d[0], f[1] + d[1]], [f[0] + d[0] + u[0] * s, f[1] + d[1] + u[1] * s], [f[0] + u[0] * s, f[1] + u[1] * s]], col, 1.8); }
/* a turning arrow about x, y: sg +1 counterclockwise, -1 clockwise; a0 is where its middle is */
function curl2(c, x, y, r, sg, col, w, mid) { mid = mid == null ? Math.PI / 2 : mid; var h = 1.05; bow(c, x, y, r, mid - sg * h, mid + sg * h, col, w, true); }


function pills(c, names, i, x0, x1, y, h, sz) { var K = C(), n = names.length, w = (x1 - x0) / n; names.forEach(function (q, k) { c.save(); c.fillStyle = k === i ? K.ACC : tint(ink3(), .16); c.beginPath(); c.roundRect(x0 + k * w + 3, y, w - 6, h, h / 2); c.fill(); c.restore(); label(c, q, x0 + (k + .5) * w, y + h / 2 + 1, { size: sz, align: 'center', color: k === i ? '#fff' : K.INK }); }); }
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
function sole(c, x, y, L, side, a, col, al) { c.save(); c.translate(x, y); c.rotate(side * a * DEG); c.scale(L, L * side); c.beginPath(); c.moveTo(.0, 0); c.bezierCurveTo(-.02, -.13, .12, -.15, .25, -.125); c.bezierCurveTo(.42, -.09, .5, -.10, .62, -.155); c.bezierCurveTo(.78, -.20, .93, -.16, .985, -.05); c.bezierCurveTo(1.02, .04, .9, .14, .74, .165); c.bezierCurveTo(.55, .185, .42, .13, .28, .135); c.bezierCurveTo(.1, .14, .01, .10, 0, 0); c.closePath(); c.globalAlpha = al == null ? .30 : al; c.fillStyle = col; c.fill(); c.globalAlpha = 1; c.lineWidth = 2.2 / L; c.strokeStyle = col; c.stroke(); c.restore(); }
function barEx(c, x, y, k, th, F, o) {
  var K = C(), Q = QT(), p = o.p, sz = o.sz, L = 3 * k, top = [x, y - L], d = [Math.cos(th), Math.sin(th)], A = F / 75 * (p ? 92 : 124); steel(c, x - (p ? 8 : 11), y - L - 8, p ? 16 : 22, L + 16, 7); c.save(); line(c, [[top[0] - d[0] * (A + 20), top[1] - d[1] * (A + 20)], [top[0] + d[0] * L * 1.0, top[1] + d[1] * L * 1.0]], K.MUT, 1.8, [7, 6]); line(c, [[top[0] - A * 1.1, top[1]], [top[0], top[1]]], K.MUT, 1.4, [4, 5]); c.restore();
  var arcL = function () { if (th < .10) return; bow(c, top[0], top[1], p ? 46 : 62, Math.PI, Math.PI - th, K.INK, 2, false); var r = th < .33 ? (p ? 108 : 146) : (p ? 66 : 88); label(c, deg(th / DEG), top[0] - r * Math.cos(th / 2), top[1] - r * Math.sin(th / 2), { size: sz - 1, align: 'center' }); };
  if (o.dist) { var f = footOf([x, y], top, d); line(c, [[x, y], f], Q.d, p ? 5 : 7); rightA(c, f, [x, y], d, p ? 11 : 15, Q.d); subt(c, ['d', '⊥', o.dv || ''], (x + f[0]) / 2 + 18, (y + f[1]) / 2 + 14, { size: sz + 3, color: Q.d, plate: true }); }
  if (o.comp) { arrow(c, top[0] - A * Math.cos(th), top[1], top[0] - (p ? 8 : 11), top[1], { color: Q.m, width: p ? 6 : 9 }); if (Math.abs(Math.sin(th)) > .08) arrow(c, top[0] - A * Math.cos(th), top[1] - A * Math.sin(th), top[0] - A * Math.cos(th), top[1], { color: ink3(), width: p ? 5 : 7 }); subt(c, ['F', '⊥'], top[0] - A * Math.cos(th) * .5 - (p ? 6 : 8), top[1] + (p ? 20 : 26), { size: sz + 3, align: 'center', color: Q.m }); subt(c, ['F', '∥'], top[0] - A * Math.cos(th) - (p ? 30 : 38), top[1] - A * Math.sin(th) / 2, { size: sz + 1, color: ink3() }); }
  arrow(c, top[0] - d[0] * A, top[1] - d[1] * A, top[0], top[1], { color: Q.f, width: p ? 6 : 9 }); label(c, d0(F) + ' N', top[0] - d[0] * A - (p ? 4 : 6), top[1] - d[1] * A - (p ? 16 : 20), { size: sz + 2, align: 'center', color: Q.f }); if (o.len !== false) { var xx = x + (p ? 26 : 36) * (o.side || -1); span(c, xx, y, xx, y - L, K.INK); label(c, '3 m', xx + 12 * (o.side || -1), y - L * .45, { size: sz + 1, align: (o.side || -1) < 0 ? 'right' : 'left', plate: true }); } arcL(); pinD(c, x, y, p ? 8 : 11); label(c, 'O', x + (p ? 16 : 22), y + (p ? 14 : 18), { size: sz + 2 }); return top;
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

/* ============================================================
   THREE POSES, ONE POINT
   ============================================================ */
D.register('poses', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, V = { az: 0, tl: .05 }, now = 1;
  plays(node, function (s) {
    now = s; var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 4 : s % 10.6, u = keyE(t, [[0, 0], [1.8, 0], [3.3, .5], [5.2, .5], [6.7, 1], [8.8, 1], [10.4, 0]]), S = p ? 178 : 220, gy = H - (p ? 30 : 34), x = W * .46, P; ax.clear(); disc(c, x, gy, S * .95, V.tl); P = guy(c, 'poses', u, x, gy, S, { az: V.az, tl: V.tl, floor: gy });
    line(c, [[P.com[0], P.com[1]], [P.com[0], gy]], Q.f, 2, [7, 6]); arrow(c, P.com[0], P.com[1], P.com[0], P.com[1] + (p ? 74 : 92), { color: Q.f, width: p ? 6 : 8 }); label(c, 'mg', P.com[0] + (p ? 10 : 14), P.com[1] + (p ? 72 : 90), { size: sz, color: Q.f, plate: true }); mark(c, P, p ? 11 : 14);
    var tx = W - (p ? 8 : 14), ty = p ? 20 : 30; label(c, 'centre of gravity', tx, ty, { size: sz, align: 'right' }); line(c, [[tx - (p ? 74 : 92), ty + (p ? 12 : 15)], [P.com[0] + (p ? 13 : 17), P.com[1] - (p ? 7 : 9)]], K.INK, 1.6); handSign(c, p ? 30 : 38, H - (p ? 24 : 30), p ? 18 : 22);
  }, 1);
  turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* ============================================================
   55 TO 57 PER CENT: the sum on two measured people
   ============================================================ */
var CG = window.COFG17, ORDER = [['foot', 'feet'], ['leg', 'legs'], ['thigh', 'thighs'], ['trunk', 'trunk'], ['headneck', 'head and neck'], ['upperarm', 'upper arms'], ['forearm', 'forearms'], ['hand', 'hands']];
/* the points of a measured body where the body on the screen has its joints: every segment goes to the same part of the height */
D.register('height', function (node) {
  var b = fig(node, 1180, 500, 430, 640), ax = b.ax, n = 8;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 19, S = p ? 168 : 252, gy = p ? 336 : 474; ax.clear(); ground(c, 6, W - 6, gy, K);
    CG.subs.forEach(function (sb, i) {
      var h = sb.height_cm / 100, x = p ? 106 + i * 216 : 300 + i * 590, w = p ? 96 : 200, P = guy(c, 'poses', 0, x, gy, S * h / 1.625, { who: i ? 'nia' : 'mei', alpha: .92, add: [{ b: 'upperarm_l', ax: [1, 0, 0], a: .13 }, { b: 'upperarm_r', ax: [1, 0, 0], a: -.13 }] }), m = 0, r = 0, k = {}; ORDER.slice(0, n).forEach(function (q) { k[q[0]] = 1; }); sb.parts.forEach(function (q) { if (!k[q.k]) return; m += q.m; r += q.m * q.p[1]; var X = x + q.p[2] * S / 100, Y = gy - q.p[1] * S / 100; c.save(); c.fillStyle = Q.l; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.arc(X, Y, (p ? 9 : 14) * Math.sqrt(q.m / .1) * .72 + (p ? 1 : 2), 0, 7); c.fill(); c.stroke(); c.restore(); }); var y = r / m, Yc = gy - y * S / 100; line(c, [[x - w * .9, Yc], [x + w * .74, Yc]], Q.f, 2.4, [8, 6]); cgm(c, x, Yc, p ? 9 : 14);
      var xh = x - w * .96; span(c, xh, gy, xh, gy - h * S, K.MUT); label(c, d0(sb.height_cm) + ' cm', p ? xh - 4 : xh - 10, gy - h * S - (p ? 12 : 14), { size: p ? 14 : sz - 2, color: K.MUT, align: 'center' }); var xc = x + w * .80; if (!p) { span(c, xc, gy, xc, Yc, Q.f); label(c, fmt(y, 1) + ' cm', xc + 12, (gy + Yc) / 2, { size: sz, color: Q.f }); } label(c, fmt(n === 8 ? sb.com_pc : 100 * y / sb.height_cm, 1) + ' %', p ? x : xc + 12, p ? gy + 34 : Yc - 20, { size: p ? 24 : 34, color: Q.f, align: p ? 'center' : 'left' }); label(c, 'of the height', p ? x : xc + 12, p ? gy + 60 : Yc + 14, { size: p ? 14 : sz - 2, color: Q.f, align: p ? 'center' : 'left' });
    });
    var mm = 0; CG.subs[0].parts.forEach(function (q) { if (ORDER.slice(0, n).some(function (o) { return o[0] === q.k; })) mm += q.m; }); label(c, (n === 8 ? 'all the segments' : 'added so far, from the ground up: ' + ORDER[n - 1][1]) , p ? W / 2 : W / 2 - 64, p ? gy + 98 : 20, { size: sz + (p ? 0 : 2), align: 'center' }); label(c, 'this is ' + d0(100 * mm) + ' % of the mass', p ? W / 2 : W / 2 - 64, p ? gy + 122 : 48, { size: sz - (p ? .5 : 1), align: 'center', color: K.MUT }); if (p) { var x0 = 14; c.fillStyle = tint(Q.l, .16); c.fillRect(x0, gy + 144, W - 28, 16); c.fillStyle = Q.l; c.fillRect(x0, gy + 144, (W - 28) * mm, 16); }
  }
  selfslide(node, b.ctl, 'Segments in the sum', 8, 8, function (v) { return d0(Math.max(1, v)) + ' of 8'; }, function (v) { n = Math.max(1, Math.round(v)); draw(); }, function (q) { var t = q % 11; return t < 8 ? 1 + Math.floor(t) : 8; }); node._draw = draw; draw();
});
/* the plane that divides the body into left and right */
D.register('mid', function (node) {
  var b = fig(node, 660, 560, 430, 480, false), ax = b.ax, V = { az: -.5, tl: .16 }, now = 0;
  plays(node, function (s) {
    now = s; var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, S = p ? 206 : 252, gy = H - (p ? 58 : 66), x = W * .48; if (!V.hand) V.az = still() ? -.5 : -.62 * Math.cos(s * .55); ax.clear(); disc(c, x, gy, S * .62, V.tl); var v = viewOf('poses', { az: V.az, tl: V.tl }), pr = function (q) { return [x + S * (q[0] * v[0][0] + q[1] * v[0][1]), gy - S * (q[0] * v[1][0] + q[1] * v[1][1] + q[2] * v[1][2])]; }, face = function (L, a) { c.save(); c.globalAlpha = a; c.fillStyle = Q.l; c.beginPath(); L.map(pr).forEach(function (q, i) { i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.restore(); line(c, L.concat([L[0]]).map(pr), Q.l, 1.8); }, top = 1.74, f = .52;
    face([[-f, 0, 0], [0, 0, 0], [0, 0, top], [-f, 0, top]], .20); var P = guy(c, 'poses', 0, x, gy, S, { who: 'kenji', az: V.az, tl: V.tl }); face([[0.02, 0, 0], [f, 0, 0], [f, 0, top], [0.02, 0, top]], .20); mark(c, P, p ? 11 : 14);
    label(c, 'midsagittal plane', W - 10, p ? 16 : 22, { size: sz, align: 'right', color: Q.l }); var xl = p ? 26 : 50, z0 = P.com[1]; var hB = pr([0, 0, 1.63])[1]; span(c, xl, gy, xl, z0, Q.f); line(c, [[xl, z0], [P.com[0], z0]], Q.f, 1.8, [6, 6]); label(c, '55 to 57 %', xl + 12, (gy + z0) / 2 - (p ? 10 : 14), { size: sz + 2, color: Q.f, plate: true }); label(c, 'of the height', xl + 12, (gy + z0) / 2 + (p ? 10 : 14), { size: sz - 2, color: Q.f, plate: true }); handSign(c, W - (p ? 30 : 38), H - (p ? 20 : 26), p ? 18 : 22);
  }, 0);
  turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* ============================================================
   THREE MASSES ON A BEAM
   ============================================================ */
function plankB(c, x, y, x0, x1, th, K) { c.save(); c.translate(x, y); c.rotate(th); c.fillStyle = light() ? '#c9a77b' : '#a5835a'; c.strokeStyle = light() ? '#8a6a43' : '#6f5436'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x0 - x, 0, x1 - x0, 12, 3); c.fill(); c.stroke(); c.restore(); }
function fulcrum(c, x, y, h, col) { c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + h * .62, y + h); c.lineTo(x - h * .62, y + h); c.closePath(); c.fill(); c.restore(); }
D.register('cofg1d', function (node) {
  var b = fig(node, 1180, 400, 430, 500), ax = b.ax, r1 = 1, stack = false;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 20, R = stack ? [3, 3, 3] : [r1, 3, 5], g = (R[0] + R[1] + R[2]) / 3, x0 = p ? 34 : 200, k = (W - 2 * x0) / 6, y = p ? 196 : 206, bs = p ? 34 : 52, bh = p ? 22 : 34, X = function (m) { return x0 + (6 - m) * k; }, cols = [Q.l, Q.m, Q.t]; ax.clear(); /* A is at the right, as on the slide */
    var gr = y + 12 + (p ? 48 : 58); ground(c, 8, W - 8, gr, K); plankB(c, X(g), y, X(6) - 8, X(0) + 8, 0, K); fulcrum(c, X(g), y + 12, gr - y - 12, Q.f); label(c, 'A', X(0) + (p ? 14 : 24), y - (p ? 14 : 18), { size: sz + 3 }); line(c, [[X(0), p ? 30 : 26], [X(0), y]], K.MUT, 1.6, [5, 5]);
    var lv = {}; R.forEach(function (r, i) { var o = lv[r.toFixed(2)] = (lv[r.toFixed(2)] || 0) + 1, yb = y - bh * o; if (!stack) R.forEach(function (q, j) { if (j < i && Math.abs(q - r) * k < bs && q !== r) yb = Math.min(yb, y - bh * 2); }); c.save(); c.fillStyle = cols[i]; c.beginPath(); c.roundRect(X(r) - bs / 2, yb, bs, bh - 2, 4); c.fill(); c.restore(); label(c, '1 kg', X(r), yb + bh / 2, { size: p ? 14 : 17, align: 'center', color: light() ? '#fff' : '#0f1a2c' }); });
    (stack ? [3] : R).forEach(function (r, i) { var yy = (p ? 34 : 30) + (stack ? 0 : 2 - i) * (p ? 26 : 30); span(c, X(0), yy, X(r), yy, stack ? K.INK : cols[i]); label(c, fmt(r, 1) + ' m', (X(0) + X(r)) / 2, yy, { size: p ? 14 : 18, align: 'center', color: stack ? K.INK : cols[i], plate: true }); });
    line(c, [[X(g), gr + 14], [X(g), gr + 24]], Q.f, 2); label(c, 'centre of gravity ' + fmt(g, 2) + ' m from A', Math.max(p ? 126 : 180, Math.min(W - (p ? 126 : 180), X(g))), gr + (p ? 32 : 38), { size: sz + 1, align: 'center', color: Q.f });
    var tq = R.map(function (r) { return 9.81 * (r - g); }), yt = p ? gr + 66 : gr + 78, T = function (v) { return (v > .005 ? '+' : '') + num(Math.abs(v) < .005 ? 0 : v, 2); }; label(c, 'torques about it (N·m):', p ? 14 : 150, yt, { size: sz, color: K.MUT }); var xx = p ? 14 : 400; if (p) yt += 28; R.forEach(function (r, i) { label(c, T(tq[i]), xx, yt, { size: sz + 1, color: cols[i] }); xx += wtext(c, T(tq[i]), sz + 1) + (p ? 14 : 22); if (i < 2) { label(c, '+', xx - (p ? 3 : 6), yt, { size: sz, align: 'center', color: K.MUT }); xx += p ? 8 : 14; } }); label(c, '= 0', xx, yt, { size: sz + 4, color: Q.f });
    if (p) { label(c, 'CG = (1·' + fmt(R[0], 1) + ' + 1·' + fmt(R[1], 1) + ' + 1·' + fmt(R[2], 1) + ') / 3', 14, yt + 38, { size: sz + 1 }); label(c, '= ' + fmt(g, 2) + ' m', 14, yt + 64, { size: sz + 4, color: Q.f }); } else label(c, 'CG = (1·' + fmt(R[0], 1) + ' + 1·' + fmt(R[1], 1) + ' + 1·' + fmt(R[2], 1) + ') / 3 = ' + fmt(g, 2) + ' m', xx + 64, yt, { size: sz, color: K.INK });
  }
  var sl = selfslide(node, b.ctl, 'First mass, distance from A', 60, 10, function (v) { return fmt(v / 10, 1) + ' m'; }, function (v) { r1 = v / 10; if (stack && sl) { stack = false; var B = node.querySelectorAll('.iseg-b'); B[0].classList.add('on'); B[1].classList.remove('on'); } draw(); }, function (q) { return keyE(q % 11, [[0, 10], [2.4, 10], [5, 56], [6.4, 56], [8.8, 10], [11, 10]]); });
  keepOut(seg(ctlRow(b.ctl), [['0', 'Spread out'], ['1', 'All three at 3 m']], '0', function (v) { stack = v === '1'; sl.input.dispatchEvent(new Event('pointerdown')); if (!stack) { r1 = 1; sl.quiet(10); } draw(); })); node._draw = draw; draw();
});
/* many small weights, one weight */
D.register('sumw', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 9 : s % 8.6, f = keyE(t, [[0, 0], [2.6, 0], [4.6, 1], [7.8, 1], [8.6, 0]]), S = p ? 232 : 290, gy = H - (p ? 28 : 34), x = W * .5, P, sw = still() ? 0 : f < .02 ? Math.sin(s * 5) * 2 : 0; if (still()) f = .0; ax.clear(); ground(c, 20, W - 20, gy, K); P = guy(c, 'poses', 0, x, gy, S, { who: 'raven', alpha: 1 - .25 * f }); if (!P.B) return;
    P.B.seg.forEach(function (q) { var a = P.at(q.p), X = a[0] + (P.com[0] - a[0]) * f, Y = a[1] + (P.com[1] - a[1]) * f, L = (p ? 210 : 270) * Math.sqrt(q.m) * .52; if (f < .98) { arrow(c, X, Y, X, Y + L * (1 - f) + (p ? 105 : 135) * f + sw, { color: Q.f, width: (p ? 4 : 5) + 3 * f }); c.save(); c.fillStyle = Q.f; c.beginPath(); c.arc(X, Y, p ? 4 : 5, 0, 7); c.fill(); c.restore(); } }); if (f > .9) arrow(c, P.com[0], P.com[1], P.com[0], P.com[1] + (p ? 122 : 156), { color: Q.f, width: p ? 9 : 12 }); mark(c, P, p ? 11 : 14);
    label(c, f < .5 ? 'every part of the body is pulled down' : 'the same as one force at one point', W / 2, p ? 14 : 18, { size: sz, align: 'center' }); if (f > .9) label(c, 'W = mg', P.com[0] + (p ? 18 : 24), P.com[1] + (p ? 112 : 142), { size: sz + 6, color: Q.f, plate: true });
  }, 0);
});
/* ============================================================
   A LEG OF THREE SEGMENTS
   ============================================================ */
var LS = [['thigh', 10, .5, 15, 46], ['leg', 4.65, .25, 19, 25], ['foot', 1.45, .1, 27, 5]];
function limbL(c, J, k, al) { var sk = light() ? '#c08a63' : '#b98058', sh = light() ? '#a06f4c' : '#9a6846', seg_ = function (a, b_, w0, w1, col) { var dx = b_[0] - a[0], dy = b_[1] - a[1], L = Math.hypot(dx, dy), n = [-dy / L, dx / L]; c.fillStyle = col; c.beginPath(); c.moveTo(a[0] + n[0] * w0, a[1] + n[1] * w0); c.quadraticCurveTo((a[0] + b_[0]) / 2 + n[0] * (w0 + w1) * .56, (a[1] + b_[1]) / 2 + n[1] * (w0 + w1) * .56, b_[0] + n[0] * w1, b_[1] + n[1] * w1); c.arc(b_[0], b_[1], w1, Math.atan2(n[1], n[0]), Math.atan2(-n[1], -n[0]), true); c.quadraticCurveTo((a[0] + b_[0]) / 2 - n[0] * (w0 + w1) * .56, (a[1] + b_[1]) / 2 - n[1] * (w0 + w1) * .56, a[0] - n[0] * w0, a[1] - n[1] * w0); c.arc(a[0], a[1], w0, Math.atan2(-n[1], -n[0]), Math.atan2(n[1], n[0]), true); c.closePath(); c.fill(); }; c.save(); c.globalAlpha = al == null ? 1 : al; seg_(J[1], J[2], 4.4 * k, 2.8 * k, sk); seg_(J[0], J[1], 6.4 * k, 4.4 * k, sh); seg_(J[2], J[3], 3.0 * k, 2.0 * k, light() ? '#64748b' : '#8595ab'); c.restore(); }
D.register('limb1', function (node) {
  var b = fig(node, 660, 400, 430, 330, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 7 : s % 8, x0 = p ? 40 : 60, k = (W - x0 - (p ? 34 : 54)) / .60, X = function (m) { return W - (p ? 34 : 54) - m * k; }, y = p ? 214 : 262, cols = [Q.l, Q.m, Q.t], g = .39, J = [[X(.60), y - (p ? 66 : 84)], [X(.36), y - (p ? 116 : 150)], [X(.13), y - (p ? 44 : 54)], [X(.02), y - (p ? 92 : 116)]], pos = [[X(.5), 0], [X(.25), 0], [X(.1), 0]]; ax.clear(); pos[0][1] = J[0][1] + (J[1][1] - J[0][1]) * .433; pos[1][1] = J[1][1] + (J[2][1] - J[1][1]) * .48; pos[2][1] = J[2][1] - (p ? 14 : 18); limbL(c, J, p ? 3.4 : 4.4); line(c, [[X(.60) - 6, y], [X(0) + 6, y]], K.INK, 2.4); [0, .1, .2, .3, .4, .5, .6].forEach(function (v) { line(c, [[X(v), y], [X(v), y + 7]], K.INK, 1.8); label(c, fmt(v, 1), X(v), y + (p ? 19 : 24), { size: p ? 14 : 16, align: 'center', color: K.MUT }); }); label(c, 'A', X(0) + (p ? 14 : 20), y - 12, { size: sz + 3 });
    LS.forEach(function (q, i) { var f = ease(t - .8 - i * .5), yy = pos[i][1] + (y - pos[i][1]) * f, r = (p ? 6 : 8) * Math.sqrt(q[1] / 1.6) ; line(c, [[pos[i][0], pos[i][1]], [pos[i][0], y]], cols[i], 1.8, [5, 5]); c.save(); c.fillStyle = cols[i]; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(pos[i][0], yy, r, 0, 7); c.fill(); c.stroke(); c.restore(); label(c, q[0], pos[i][0], p ? 16 : 20, { size: sz - 1, align: 'center', color: cols[i] }); label(c, q[1] + ' kg', pos[i][0], p ? 34 : 42, { size: sz - 1, align: 'center', color: cols[i] }); });
    var a = ease(t - 3); if (a > 0) { c.save(); c.globalAlpha = a; fulcrum(c, X(g), y + 4, p ? 32 : 40, Q.f); label(c, '0.39 m from A', X(g), y + (p ? 56 : 70), { size: sz + 4, align: 'center', color: Q.f }); c.restore(); }
  }, 7);
});
D.register('cofg2d', function (node) {
  var b = fig(node, 660, 400, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 9 : s % 10, cols = [Q.l, Q.m, Q.t], GX_ = 17.2, GY = 36.2; ax.clear(); part(ax, p ? 46 : 62, 12, p ? W - 12 : 420, H - (p ? 46 : 50), 0, 50, 0, 60); ax.frame({ grid: true, xticks: [0, 10, 20, 30, 40, 50], yticks: [0, 20, 40, 60], xlabel: 'x (cm)' }); if (!p) label(c, 'y (cm)', ax.X(31), p ? 20 : 22, { size: p ? 14 : 16, color: K.MUT }); var X = function (v) { return ax.X(v); }, Y = function (v) { return ax.Y(v); }, k = (X(50) - X(0)) / 50; limbL(c, [[X(6.6), Y(53.6)], [X(26), Y(36)], [X(9.8), Y(10.6)], [X(42), Y(3.6)]], k * .78, .9);
    var fx = ease(t - 1), fy = ease(t - 4); LS.forEach(function (q, i) { var x = X(q[3]), y = Y(q[4]), r = (p ? 6 : 7.5) * Math.sqrt(q[1] / 1.6); if (fx > 0) { line(c, [[x, y], [x, y + (Y(0) - y) * fx]], cols[i], 2, [5, 5]); c.save(); c.globalAlpha = fx; c.fillStyle = cols[i]; c.beginPath(); c.arc(x, Y(0), r * .6, 0, 7); c.fill(); c.restore(); } if (fy > 0) { line(c, [[x, y], [x + (X(0) - x) * fy, y]], cols[i], 2, [5, 5]); c.save(); c.globalAlpha = fy; c.fillStyle = cols[i]; c.beginPath(); c.arc(X(0), y, r * .6, 0, 7); c.fill(); c.restore(); } c.save(); c.fillStyle = cols[i]; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); });
    var a1 = ease(t - 2.4), a2 = ease(t - 5.4), a3 = ease(t - 6.6); c.save(); c.globalAlpha = a1; fulcrum(c, X(GX_), Y(0) + 2, p ? 16 : 20, Q.f); line(c, [[X(GX_), Y(0)], [X(GX_), Y(GY)]], Q.f, 2.4, [8, 5]); c.restore(); c.save(); c.globalAlpha = a2; line(c, [[X(0), Y(GY)], [X(GX_), Y(GY)]], Q.f, 2.4, [8, 5]); c.restore(); if (a3 > 0) { c.save(); c.globalAlpha = a3; cgm(c, X(GX_), Y(GY), p ? 10 : 13); c.restore(); }
    if (!p) { var x = 446; rows(c, [['', 'mass', 'x', 'y']].concat(LS.map(function (q) { return [q[0], q[1] + ' kg', String(q[3]), String(q[4])]; })), [x, x + 118, x + 158, x + 200], 40, 32, { size: 16, head: true }); c.save(); c.globalAlpha = Math.max(.12, a1); label(c, 'CofG x = 17.2 cm', x, 210, { size: 21, color: Q.f }); c.restore(); c.save(); c.globalAlpha = Math.max(.12, a2); label(c, 'CofG y = 36.2 cm', x, 246, { size: 21, color: Q.f }); c.restore(); label(c, 'the same sum,', x, 296, { size: 17, color: K.MUT }); label(c, 'once for each axis', x, 318, { size: 17, color: K.MUT }); } else { c.save(); c.globalAlpha = Math.max(.1, a3); label(c, '(17.2, 36.2)', W - 14, 24, { size: 19, align: 'right', color: Q.f, plate: true }); c.restore(); }
  }, 9);
});

/* ============================================================
   THE SEGMENTS
   ============================================================ */
var WT = {}; CG.winter.forEach(function (r) { WT[r[0]] = r; });
var ENDS = { thigh: ['hip', 'knee'], leg: ['knee', 'ank'], foot: ['ank', 'toe'], upperarm: ['sh', 'el'], forearm: ['el', 'wr'], hand: ['wr', 'tip'], forearmhand: ['el', 'wr'], totalarm: ['sh', 'wr'], footleg: ['knee', 'ank'], totalleg: ['hip', 'ank'] }, SEGN = { upperarm: 'upper arm', totalarm: 'total arm', forearmhand: 'forearm and hand' };
D.register('segpct', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax, L = ['upperarm', 'forearm', 'hand', 'thigh', 'leg', 'foot'];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, S = p ? 270 : 308, gy = H - (p ? 24 : 28), x = p ? 132 : 210, i = still() ? 3 : Math.floor(s / 2.4) % 6, z = still() ? 1 : ease((s % 2.4) / .6), k = L[i], r = WT[k], e = ENDS[k], P; ax.clear(); ground(c, 14, W - 14, gy, K); P = guy(c, 'poses', 0, x, gy, S, { who: 'nia' }); if (!P.B) return;
    L.forEach(function (q) { ['R', 'L'].forEach(function (d) { var a = P(ENDS[q][0] + d), o = P(ENDS[q][1] + d), f = WT[q][4]; if (q === 'foot') return; c.save(); c.fillStyle = '#fff'; c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.arc(a[0] + (o[0] - a[0]) * f, a[1] + (o[1] - a[1]) * f, p ? 4 : 5, 0, 7); c.fill(); c.stroke(); c.restore(); }); });
    var A = P(e[0] + 'L'), O = P(e[1] + 'L'), f = r[4]; if (k === 'foot') { A = [A[0], A[1]]; O = [O[0], gy - 6]; } var G_ = [A[0] + (O[0] - A[0]) * f, A[1] + (O[1] - A[1]) * f]; c.save(); c.lineCap = 'round'; line(c, [A, G_], Q.d, p ? 7 : 9); line(c, [G_, O], Q.l, p ? 7 : 9); c.restore(); cgm(c, G_[0], G_[1], p ? 9 : 12);
    var tx = p ? 262 : 410, ty = p ? 60 : 90; c.save(); c.globalAlpha = z; label(c, SEGN[k] || k, tx, ty, { size: sz + (p ? 6 : 12) }); label(c, d0(r[4] * 100) + ' %', tx, ty + (p ? 48 : 70), { size: p ? 30 : 42, color: Q.d }); label(c, 'from the near end', tx, ty + (p ? 74 : 104), { size: p ? 15 : 17, color: Q.d }); label(c, d0(100 - Math.round(r[4] * 100)) + ' %', tx, ty + (p ? 126 : 178), { size: p ? 30 : 42, color: Q.l }); label(c, 'from the far end', tx, ty + (p ? 152 : 212), { size: p ? 15 : 17, color: Q.l }); label(c, 'share of the mass:', tx, ty + (p ? 206 : 290), { size: p ? 15 : 17, color: K.MUT }); label(c, fmt(r[3] * 100, r[3] * 1000 % 10 > .01 ? (r[3] * 10000 % 10 > .01 ? 2 : 1) : 0) + ' %', tx, ty + (p ? 232 : 322), { size: sz + 5 }); c.restore();
  }, 0);
});
var TBL = { limbs: ['hand', 'forearm', 'upperarm', 'forearmhand', 'totalarm', 'foot', 'leg', 'thigh'] };
D.register('segtable', function (node) {
  var all = CG.winter, li_ = all.filter(function (r) { return r[3] < .2 && /hand|arm|foot|leg|thigh/i.test(r[0] + r[1]); }), tr = all.filter(function (r) { return li_.indexOf(r) < 0; }), b = fig(node, 1180, 470, 430, 700), ax = b.ax, G_ = li_, i = 7, M_ = 100, hand = 0;
  function v3(v) { return v == null ? '–' : fmt(v, 3); }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 17, r = G_[Math.min(i, G_.length - 1)], n = G_.length; ax.clear(); var h = p ? 31 : 34, R = [p ? ['segment', 'mass', 'near', 'far', 'k CG'] : ['segment', 'mass / body', 'CofG, near', 'CofG, far', 'k about CofG', 'k near', 'k far', 'density']].concat(G_.map(function (q) { var e = p ? [q[1].replace('Forearm and hand', 'Forearm, hand').replace(/Shoulder mass/, 'Shoulder'), (q[3] === .0145 || q[3] === .0465 ? fmt(q[3], 4) : v3(q[3])).replace(/^0/, ''), v3(q[4]).replace(/^0/, ''), v3(q[5]).replace(/^0/, ''), v3(q[6]).replace(/^0/, '')] : [q[1], q[3] === .0145 || q[3] === .0465 ? fmt(q[3], 4) : v3(q[3]), v3(q[4]), v3(q[5]), v3(q[6]), v3(q[7]), v3(q[8]), q[9] == null ? '–' : fmt(q[9], 2)]; return e; }));
    rows(c, R, p ? [16, 222, 288, 354, W - 14] : [376, 610, 710, 806, 926, 1000, 1076, 1168], p ? 16 : 22, h, { size: sz, head: true, hl: G_.indexOf(r) + 1, cols: [null, null, Q.d, Q.l] });
    var y0 = p ? 16 + h * (n + 1) + 6 : 0, S = p ? 120 : 236, gy = p ? H - 20 : H - 24, x = p ? 78 : 150, P = guy(c, 'poses', 0, x, gy, S, { who: 'samuel' }), e = ENDS[r[0]]; ground(c, p ? 8 : 16, p ? 150 : 290, gy, K); if (P.B) { if (e) { var A = P(e[0] + 'L'), O = P(e[1] + 'L'); if (r[0] === 'foot') O = [O[0], gy - 4]; if (r[4] != null) { var g = [A[0] + (O[0] - A[0]) * r[4], A[1] + (O[1] - A[1]) * r[4]]; c.save(); c.lineCap = 'round'; line(c, [A, g], Q.d, p ? 5 : 8); line(c, [g, O], Q.l, p ? 5 : 8); c.restore(); cgm(c, g[0], g[1], p ? 6 : 10); } } else { var t = P('neck'), m = P('hips'), hd = P('head'), a = /head/i.test(r[1]) && !/trunk/i.test(r[1]) ? [hd, hd] : [t, m]; c.save(); c.globalAlpha = .5; c.lineCap = 'round'; line(c, a[0] === a[1] ? [[hd[0], hd[1] - 1], [hd[0], hd[1] + 1]] : [[a[0][0], a[0][1] + 6], a[1]], Q.d, p ? 22 : 44); c.restore(); } }
    var tx = p ? 172 : 376, ty = p ? H - 128 : 22 + h * (n + 1) + 6, ms = r[3] * M_; label(c, r[1] + ' of a person of ' + d0(M_) + ' kg:', tx, ty, { size: p ? 14 : 18, color: K.MUT }); if (p && wtext(c, r[1] + ' of a person of ' + d0(M_) + ' kg:', 14) > W - tx) { c.clearRect(tx - 2, ty - 12, W, 24); label(c, r[1] + ',', tx, ty - 10, { size: 14, color: K.MUT }); label(c, 'a person of ' + d0(M_) + ' kg:', tx, ty + 10, { size: 14, color: K.MUT }); } label(c, fmt(r[3], r[3] * 1000 % 1 > .01 ? 4 : 3) + ' × ' + d0(M_) + ' = ' + fmt(ms, ms < 10 ? 2 : 1) + ' kg', p ? tx : tx + 380, p ? ty + 40 : ty, { size: p ? 18 : 24, color: Q.t });
  }
  selfslide(node, b.ctl, 'Row of the table', 100, 78, function (v) { return G_[Math.min(G_.length - 1, Math.floor(v / 100.01 * G_.length))][1]; }, function (v) { i = Math.min(G_.length - 1, Math.floor(v / 100.01 * G_.length)); draw(); }, function (q) { return (q * 100 / (G_.length * 1.9)) % 100; });
  slider(b.ctl, 'Body mass', 40, 120, 1, 100, function (v) { return d0(v) + ' kg'; }, function (v) { M_ = v; draw(); }); keepOut(seg(ctlRow(b.ctl), [['l', 'Limbs'], ['t', 'Head and trunk']], 'l', function (v) { G_ = v === 'l' ? li_ : tr; i = Math.min(i, G_.length - 1); draw(); })); node._draw = draw; draw();
});
/* ============================================================
   THE REACTION BOARD
   ============================================================ */
var BO = { m: 70, mb: 12, L2: 2.0, x0: -.10 };
function boardAt(u, add, who_) { var B = window.P3 && P3.body && P3.body('lie', u, { who: who_ || 'marcus', add: add }), x = B ? B.com[0] : 1; var L1 = x - BO.x0; return { L1: L1, S: (BO.m * L1 + BO.mb * .5 * BO.L2) / BO.L2 * G }; }
function boardDraw(c, x, y, S, K, Q, p) { var a = x + BO.x0 * S, e = a + BO.L2 * S; c.save(); c.fillStyle = light() ? '#c9a77b' : '#a5835a'; c.strokeStyle = light() ? '#8a6a43' : '#6f5436'; c.lineWidth = 1.4; c.beginPath(); c.roundRect(a - 12, y, e - a + 24, p ? 9 : 13, 3); c.fill(); c.stroke(); c.restore(); fulcrum(c, a, y + (p ? 9 : 13), p ? 30 : 44, Q.d); return [a, e]; }
function scaleD(c, x, y, h, val, p) { var w = p ? 74 : 108, K = C(); c.save(); c.fillStyle = light() ? '#334155' : '#64748b'; c.beginPath(); c.roundRect(x - w / 2, y, w, h, 6); c.fill(); c.fillStyle = '#d9f2e3'; c.beginPath(); c.roundRect(x - w / 2 + 6, y + 6, w - 12, h - 12, 4); c.fill(); c.restore(); label(c, val, x, y + h / 2 + 1, { size: p ? 14 : 19, align: 'center', color: '#0f3d2b' }); }
D.register('board', function (node) {
  var b = fig(node, 1180, 400, 430, 520), ax = b.ax, u = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, S = p ? 178 : 288, x = p ? 56 : 330, y = p ? 150 : 206, q, r = boardAt(u), fl = y + (p ? 39 : 57); ax.clear(); ground(c, 6, W - 6, fl, K); q = boardDraw(c, x, y, S, K, Q, p); scaleD(c, q[1], y + (p ? 11 : 15), p ? 28 : 42, d0(r.S) + ' N', p); var P = guy(c, 'lie', u, x, y, S, { who: 'marcus' }), gx = q[0] + r.L1 * S, mx = (q[0] + q[1]) / 2; mark(c, P, p ? 9 : 14);
    arrow(c, gx, P.com[1], gx, y + (p ? 74 : 104), { color: Q.f, width: p ? 6 : 10 }); subt(c, ['W', 'p'], gx + (p ? 8 : 14), y + (p ? 66 : 92), { size: sz + 2, color: Q.f, plate: true }); arrow(c, mx, y + 6, mx, y + (p ? 50 : 66), { color: Q.t, width: p ? 5 : 7 }); subt(c, ['W', 'b'], mx - (p ? 8 : 12), y + (p ? 58 : 74), { size: sz + 1, align: 'right', color: Q.t, plate: true }); arrow(c, q[1], y - 4, q[1], y - (p ? 72 : 112), { color: Q.l, width: p ? 6 : 9 }); label(c, 'S', q[1] + (p ? 7 : 14), y - (p ? 64 : 98), { size: sz + 4, color: Q.l }); label(c, 'O', q[0] - (p ? 14 : 26), y + (p ? 24 : 34), { size: sz + 3, align: 'right' });
    var y1 = fl + (p ? 60 : 48), y2 = y1 + (p ? 28 : 30); line(c, [[q[0], fl + 10], [q[0], y2 + 6]], K.MUT, 1.4, [4, 5]); line(c, [[q[1], fl + 10], [q[1], y2 + 6]], K.MUT, 1.4, [4, 5]); span(c, q[0], y1, gx, y1, Q.f); subt(c, ['L', '1', ' = ' + fmt(r.L1, 2) + ' m'], (q[0] + gx) / 2, y1, { size: sz, align: 'center', color: Q.f, plate: true }); span(c, q[0], y2, q[1], y2, K.INK); subt(c, ['L', '2', ' = ' + fmt(BO.L2, 1) + ' m'], p ? (q[0] + q[1]) / 2 + 60 : (gx + q[1]) / 2 + 90, y2, { size: sz, align: 'center', plate: true });
    if (p) { subt(c, ['L', '1', ' = (S·L', '2', ' − W', 'b', '·½L', '2', ') / W', 'p'], 14, y2 + 56, { size: 17 }); label(c, '= (' + d0(r.S) + '·2.0 − ' + d0(BO.mb * G) + '·1.0) / ' + d0(BO.m * G), 14, y2 + 88, { size: 16, color: K.MUT }); label(c, '= ' + fmt(r.L1, 2) + ' m from O', 14, y2 + 120, { size: 20, color: Q.f }); } else { subt(c, ['L', '1', ' = (S·L', '2', ' − W', 'b', '·½L', '2', ') / W', 'p', '  =  (' + d0(r.S) + '·2.0 − ' + d0(BO.mb * G) + '·1.0) / ' + d0(BO.m * G) + '  =  '], 250, H - 18, { size: 20 }); label(c, fmt(r.L1, 2) + ' m', 890, H - 18, { size: 26, color: Q.f }); }
  }
  selfslide(node, b.ctl, 'Arms, from the sides to over the head', 100, 0, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (q) { return 50 - 50 * Math.cos(Math.max(0, (q % 9) - .8) * TAU / 8.2); }); node._draw = draw; draw();
});
/* only one arm goes up: the scale changes, and that weighs the arm */
D.register('board1', function (node) {
  var b = fig(node, 660, 410, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 4 : s % 8, f = keyE(t, [[0, 0], [1.4, 0], [3.2, 1], [6.6, 1], [8, 0]]), S = p ? 168 : 250, x = p ? 52 : 90, y = p ? 158 : 204, fl = y + (p ? 39 : 57), q, ad = [{ b: 'upperarm_r', ax: [0, 1, 0], a: Math.PI / 2 * f }], r = boardAt(0, ad, 'emma'), r0 = boardAt(0, null, 'emma'); ax.clear(); ground(c, 6, W - 6, fl, K); q = boardDraw(c, x, y, S, K, Q, p); scaleD(c, q[1], y + (p ? 11 : 15), p ? 28 : 42, (f > .02 ? '+' : '') + fmt(r.S - r0.S, 1) + ' N', p); label(c, 'change in the scale', Math.min(q[1] + 40, W - 8), y + (p ? 60 : 78), { size: p ? 14 : 16, align: 'right', color: K.MUT }); var A = P3 && P3.body ? P3.body('lie', 0, { who: 'emma' }) : null, P = guy(c, 'lie', 0, x, y, S, { who: 'emma', add: ad }); if (!P.B || !A) return; var arm_ = function (B) { var m = 0, X = 0, Y = 0; B.seg.forEach(function (g) { if (/arm|hand/.test(g.k) && g.pa === g.pa) { var i = B.seg.indexOf(g); if (i > 1 && i < 8) { m += g.m; X += g.m * g.p[0]; Y += g.m * g.p[1]; } } }); return [X / m, Y / m, m]; }, a0 = arm_(A), a1 = arm_(P.B), p0 = P.at(a0), p1 = P.at(a1); ring(c, p0[0], p0[1], p ? 6 : 8, Q.d, 2.4); dot(c, p1[0], p1[1], p ? 6 : 8, Q.d); var ys = y - (p ? 136 : 188); if (f > .03) { line(c, [p0, [p0[0], ys + 6]], Q.d, 1.6, [5, 5]); line(c, [p1, [p1[0], ys + 6]], Q.d, 1.6, [5, 5]); span(c, p0[0], ys, p1[0], ys, Q.d); } subt(c, ['d', 'w', ' = ' + fmt(a1[0] - a0[0], 2) + ' m'], p0[0] - 12, ys, { size: sz + 1, align: 'right', color: Q.d });
    span(c, q[0], fl + 44, q[1], fl + 44, K.INK); label(c, 'D = 2.0 m', (q[0] + q[1]) / 2, fl + 44, { size: sz, align: 'center', plate: true }); var dw = a1[0] - a0[0], w = f > .5 ? BO.L2 * (r.S - r0.S) / dw : 0; label(c, 'W = D · ΔR / dw' + (f > .97 ? ' = ' + d0(w) + ' N' : ''), W / 2, H - (p ? 46 : 52), { size: sz + 5, align: 'center', color: Q.f }); label(c, f > .97 ? 'the arm is ' + fmt(w / G, 1) + ' kg of 70 kg' : 'the arm goes up', W / 2, H - (p ? 18 : 20), { size: sz, align: 'center', color: K.MUT });
  }, 4);
});
D.register('boardp', function (node) {
  var b = fig(node, 660, 400, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 4 : s % 8, f = keyE(t, [[0, 0], [1.4, 0], [3.2, 1], [6.6, 1], [8, 0]]), S = p ? 186 : 196, x = p ? 128 : 190, gy = H - (p ? 48 : 46), ad = [{ b: 'upperarm_r', ax: [0, 1, 0], a: -Math.PI / 2 * f }, { b: 'upperarm_l', ax: [0, 1, 0], a: -Math.PI / 2 * f }], A = window.P3 && P3.body ? P3.body('stand', 0, { who: 'arjun' }) : null, P; ax.clear(); c.save(); c.fillStyle = light() ? '#64748b' : '#94a3b8'; c.beginPath(); c.roundRect(x - S * .30, gy, S * .72, p ? 14 : 18, 3); c.fill(); c.restore(); label(c, 'force plate', x + S * .06, gy + (p ? 30 : 32), { size: p ? 14 : 16, align: 'center', color: K.MUT }); P = guy(c, 'stand', 0, x, gy, S, { who: 'arjun', add: ad }); if (!P.B || !A) return; var a0 = P.at(A.com), g = P.com; line(c, [[a0[0], gy], [a0[0], a0[1]]], K.MUT, 1.8, [5, 5]); mark(c, P, p ? 9 : 11); arrow(c, g[0], gy, g[0], gy - (p ? 58 : 66), { color: Q.f, width: p ? 5 : 7 }); dot(c, g[0], gy, p ? 5 : 7, Q.f);
    var lx = p ? 330 : 510, ly = p ? 108 : 124, R = p ? 74 : 92, z = p ? 7 : 8, d = (g[0] - a0[0]) * z; c.save(); c.fillStyle = C().PLATE; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.arc(lx, ly, R, 0, 7); c.fill(); c.stroke(); c.restore(); line(c, [[lx - 30, ly - R * .86], [lx - 30, ly + R * .86]], K.MUT, 1.8, [6, 6]); cgm(c, lx - 30 + d, ly - 8, p ? 12 : 15); if (f > .1) span(c, lx - 30, ly + 28, lx - 30 + d, ly + 28, Q.f); label(c, 'enlarged', lx, ly + R + (p ? 14 : 16), { size: p ? 14 : 16, align: 'center', color: K.MUT }); label(c, 'ΔCOP = ' + fmt((g[0] - a0[0]) / S * 100, 1) + ' cm', lx, ly + R + (p ? 48 : 56), { size: sz + 4, align: 'center', color: Q.f }); label(c, 'both arms, 10 % of', lx, ly + R + (p ? 78 : 92), { size: p ? 14 : 16, align: 'center', color: K.MUT }); label(c, 'the body, go forward', lx, ly + R + (p ? 97 : 113), { size: p ? 14 : 16, align: 'center', color: K.MUT });
  }, 4);
});
/* ============================================================
   A STACK OF ELLIPSES
   ============================================================ */
/* the leg of a person from the hip to the ankle: height, half width, half depth, middle (cm) */
var EL_ = [[84, 8.6, 9.6, 0], [78, 8.8, 9.4, .2], [70, 8.2, 8.8, .5], [60, 7.2, 7.8, .7], [52, 6.1, 6.7, .6], [46, 5.5, 6.0, .3], [42, 5.3, 5.7, 0], [38, 5.1, 5.4, -.4], [32, 5.5, 5.9, -1.4], [26, 5.3, 5.8, -1.6], [18, 4.1, 4.5, -1.1], [12, 3.3, 3.6, -.6], [8, 3.2, 3.7, -.3]];
function elAt(h) { for (var i = 1; i < EL_.length; i++) if (h >= EL_[i][0]) { var a = EL_[i - 1], e = EL_[i], f = (h - e[0]) / (a[0] - e[0]); return [1, 2, 3].map(function (k) { return e[k] + (a[k] - e[k]) * f; }); } return EL_[EL_.length - 1].slice(1); }
D.register('ellip', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax, V = { az: .5, tl: .30 }, now = 6, VT = 0; (function () { for (var h = 43; h < 84; h++) { var e = elAt(h + .5); VT += Math.PI * e[0] * e[1]; } })();
  plays(node, function (s) {
    now = s; var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 9 : s % 11, n = still() ? 1 : ease(t / 6), S = p ? 190 : 250, gy = p ? 366 : 440, k = S / 100; if (!V.hand) V.az = .5 + .5 * Math.sin(s * .5); ax.clear(); [['front', 0, 0], ['side', p ? 118 : 160, -Math.PI / 2]].forEach(function (q, i) { var x0 = (p ? 6 : 14) + q[1], w = p ? 112 : 150, y0 = p ? 40 : 46, j; c.save(); c.fillStyle = light() ? '#f4f6f9' : '#1b2a42'; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.roundRect(x0, y0, w, gy - y0 + 10, 5); c.fill(); c.stroke(); c.clip(); for (j = 0; j < 40; j++) { line(c, [[x0 + j * 10 * k, y0], [x0 + j * 10 * k, gy + 10]], K.GRID, 1); line(c, [[x0, gy - j * 10 * k], [x0 + w, gy - j * 10 * k]], K.GRID, 1); } var P = guy(c, 'poses', 0, x0 + w / 2, gy, S, { who: 'sofia', az: q[2] }), a = P('hipL'), e = P('ankL'); var top = 84, h; for (h = 84; h >= 84 - 76 * n; h -= 2) { var E = elAt(h), f = (84 - h) / 76, X = a[0] + (e[0] - a[0]) * f + (i ? E[2] * k * 0 : 0), Y = a[1] + (e[1] - a[1]) * f, hw = (i ? E[1] : E[0]) * k * .92; line(c, [[X - hw, Y], [X + hw, Y]], Q.f, 1.8); } c.restore(); label(c, q[0], x0 + w / 2, p ? 24 : 28, { size: sz, align: 'center' }); });
    var cx = p ? 338 : 500, cy = p ? 366 : 440, ks = p ? 3.55 : 4.5, ca = Math.cos(V.az), sa = Math.sin(V.az), h, st = Math.sin(V.tl), ct = Math.cos(V.tl); for (h = 8; h <= 84; h += 2) { if (h < 84 - 76 * n) continue; var E = elAt(h), A = Math.hypot(E[0] * ca, E[1] * sa), Y = cy - (h - 8) * ks * ct - 0, X = cx + E[2] * sa * ks, B = Math.hypot(E[0] * sa, E[1] * ca) * st + .3; c.save(); c.fillStyle = h > 42 ? (light() ? '#8fb3dd' : '#3f6ea8') : (light() ? '#e2a27a' : '#a9663c'); c.strokeStyle = h > 42 ? (light() ? '#2f66a8' : '#a9ccf5') : (light() ? '#a4501f' : '#f3c1a0'); c.lineWidth = 1.5; c.beginPath(); c.ellipse(X, Y, A * ks, B * ks, 0, 0, 7); c.fill(); c.stroke(); c.restore(); } label(c, 'a stack of ellipses', cx, p ? 24 : 28, { size: sz, align: 'center' }); handSign(c, W - (p ? 26 : 36), cy + (p ? 6 : 8), p ? 16 : 20);
    var y = p ? 410 : 486, a1 = ease(t - 6); c.save(); c.globalAlpha = Math.max(.12, a1); label(c, 'thigh: volume ' + fmt(VT / 1000, 1) + ' L × density 1.05 = ' + fmt(VT * 1.05 / 1000, 1) + ' kg', W / 2, y, { size: p ? 16 : 21, align: 'center', color: Q.f }); label(c, p ? 'the density still comes from the cadavers' : 'the shape is this person’s, the density still comes from the cadavers', W / 2, y + (p ? 28 : 34), { size: p ? 14 : 17, align: 'center', color: K.MUT }); c.restore();
  }, 9);
  turnable(node, b, V, b.port ? 236 : 330, 0, b.W, b.H, function () { node._draw(); });
});

/* ============================================================
   A BODY THAT CHANGES ITS SHAPE
   ============================================================ */
/* an enlarged look at a small movement of the centre of gravity */
function lens(c, x, y, R, dx, dy, z, r, col) { var K = C(), d = Math.hypot(dx, dy) * z, k = Math.min(1, (R - r * .6) / Math.max(1, d)); c.save(); c.fillStyle = K.PLATE; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.stroke(); c.clip(); line(c, [[x, y - R], [x, y + R]], K.MUT, 1.6, [6, 6]); line(c, [[x - R, y], [x + R, y]], K.MUT, 1.6, [6, 6]); c.restore(); ring(c, x, y, r, K.MUT, 2, [4, 4]); if (d > 3) arrow(c, x, y, x + dx * z * k, y + dy * z * k, { color: col, width: 4 }); cgm(c, x + dx * z * k, y + dy * z * k, r); }
var LIMB = { armL: ['upper arm', 'forearm', 'hand'] };
function grp(B, i0, i1) { var m = 0, v = [0, 0, 0]; B.seg.forEach(function (g, i) { if (i < i0 || i > i1) return; m += g.m; for (var k = 0; k < 3; k++) v[k] += g.m * g.v[k]; }); return { m: m, v: v.map(function (q) { return q / m; }) }; }
D.register('armlift', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 19, t = still() ? 4 : s % 8, f = keyE(t, [[0, 0], [1.2, 0], [3.2, 1], [6.4, 1], [8, 0]]), S = p ? 224 : 272, gy = H - (p ? 26 : 30), x = p ? 118 : 210, ad = [{ b: 'upperarm_l', ax: [1, 0, 0], a: 1.42 * f }], A = window.P3 && P3.body ? P3.body('poses', 0, { who: 'amara' }) : null, P; ax.clear(); ground(c, 10, W - 10, gy, K); line(c, [[x, p ? 40 : 34], [x, gy]], K.MUT, 2, [8, 7]); label(c, 'midsagittal plane', x, p ? 22 : 18, { size: p ? 14 : 16, align: 'center', color: K.MUT }); P = guy(c, 'poses', 0, x, gy, S, { who: 'amara', add: ad }); if (!P.B || !A) return; var g = grp(P.B, 8, 10), g0 = grp(P.B, 8, 10), a = P.at(P.B.pr(g.v)); /* the left arm */
    arrow(c, a[0], a[1], a[0], a[1] + (p ? 62 : 80), { color: Q.f, width: p ? 6 : 8 }); label(c, p ? 'weight' : 'weight of the arm', a[0] - (p ? 12 : 16), a[1] + (p ? 78 : 98), { size: p ? 14 : 17, color: Q.f, plate: true }); dot(c, a[0], a[1], p ? 6 : 8, Q.f); var ym = P('shL')[1] - (p ? 40 : 48); line(c, [[a[0], a[1]], [a[0], ym]], Q.d, 1.6, [5, 5]); span(c, x, ym, a[0], ym, Q.d); label(c, 'moment arm', a[0] + 8, ym, { size: sz, align: 'left', color: Q.d, plate: true }); mark(c, P, p ? 9 : 12);
    var lx = p ? 344 : 530, ly = p ? 396 : 330, R = p ? 60 : 96, com0 = P.at(A.com), dx = P.com[0] - com0[0], dy = P.com[1] - com0[1]; line(c, [[P.com[0] + 12, P.com[1] + 2], [lx - R * .94, ly - R * .34]], K.MUT, 1.4); lens(c, lx, ly, R, dx, dy, p ? 10 : 11, p ? 13 : 17, Q.m); label(c, 'enlarged', lx, ly + R + 14, { size: p ? 14 : 15, align: 'center', color: K.MUT }); label(c, fmt(Math.abs(dx) / S * 100, 1) + ' cm to the left,', lx, ly + R + (p ? 36 : 40), { size: p ? 14 : 17, align: 'center', color: Q.m }); label(c, fmt(-dy / S * 100, 1) + ' cm up', lx, ly + R + (p ? 54 : 62), { size: p ? 14 : 17, align: 'center', color: Q.m });
  }, 4);
});
var POS = { arm: ['Left arm', 1.5, 'arm', 8, 10, function (a) { return [{ b: 'upperarm_l', ax: [1, 0, 0], a: a }]; }], arms: ['Both arms', 2.9, 'arms', 0, 0, function (a) { return [{ b: 'upperarm_l', ax: [1, 0, 0], a: a }, { b: 'upperarm_r', ax: [1, 0, 0], a: -a }]; }], leg: ['Left leg', 1.0, 'leg', 11, 13, function (a) { return [{ b: 'thigh_l', ax: [1, 0, 0], a: a }]; }], bend: ['Bend forwards', 1.45, 'trunk', 0, 0, function (a) { return [{ b: 'spine_01', ax: [0, 1, 0], a: a * .42 }, { b: 'spine_02', ax: [0, 1, 0], a: a * .30 }, { b: 'spine_03', ax: [0, 1, 0], a: a * .28 }]; }] };
D.register('posable', function (node) {
  var b = fig(node, 1180, 480, 430, 640), ax = b.ax, V = { az: 0, tl: .05 }, w = 'arm', f = 1;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 176 : 238, gy = p ? 384 : 446, x = p ? W * .5 : 300, q = POS[w], ad = q[5](q[1] * f), who_ = 'liam', A = window.P3 && P3.body ? P3.body('poses', 0, { who: who_ }) : null, P; ax.clear(); disc(c, x, gy, S * .62, V.tl); P = guy(c, 'poses', 0, x, gy, S, { who: who_, add: ad, az: V.az, tl: V.tl, floor: gy }); if (!P.B || !A) return; var c0 = P.at(P.B.pr(A.comv)), g = P.B.comv, d = [0, 1, 2].map(function (i) { return (g[i] - A.comv[i]) * 100; }); line(c, [P.com, [P.com[0], gy]], Q.f, 1.8, [6, 6]); ring(c, c0[0], c0[1], p ? 9 : 13, K.INK, 2, [4, 4]); mark(c, P, p ? 9 : 13); handSign(c, p ? W - 34 : x + 190, gy - 6, p ? 18 : 22);
    var x1 = p ? 14 : 640, y1 = p ? 424 : 70, wd = p ? W - 28 : 470; label(c, 'the centre of gravity has moved', x1, y1, { size: sz + (p ? 0 : 3) }); [['to the left', d[1], Q.l], ['forwards', d[0], Q.d], ['up', d[2], Q.m]].forEach(function (r, i) { var y = y1 + (p ? 34 : 62) + i * (p ? 36 : 62), x0 = x1 + (p ? 86 : 120), ww = wd - (p ? 86 : 120) - (p ? 74 : 100), mx = x0 + ww * .4, k = ww * .6 / 17; label(c, r[0], x1, y, { size: sz, color: r[2] }); c.fillStyle = tint(r[2], .13); c.fillRect(x0, y - (p ? 10 : 16), ww, p ? 20 : 32); c.fillStyle = r[2]; var v = Math.max(-11, Math.min(17, r[1])); c.fillRect(Math.min(mx, mx + v * k), y - (p ? 10 : 16), Math.max(1.5, Math.abs(v * k)), p ? 20 : 32); line(c, [[mx, y - (p ? 13 : 21)], [mx, y + (p ? 13 : 21)]], K.INK, 2); label(c, num(Math.abs(r[1]) < .05 ? 0 : r[1], 1) + ' cm', x1 + wd, y, { size: sz + 1, align: 'right', color: r[2] }); });
    var y2 = p ? y1 + 150 : 330, G0, G1; if (q[3]) { G0 = grp(A, q[3], q[4]); G1 = grp(P.B, q[3], q[4]); } else if (w === 'arms') { G0 = grp(A, 8, 10); G1 = grp(P.B, 8, 10); G0.m = .10; G0.v[1] = G1.v[1] = 0; } else { var bod = function (B) { var m = 0, v = [0, 0, 0]; B.seg.forEach(function (z, i) { if (i > 1 && z.k !== 'upperarm' && z.k !== 'forearm' && z.k !== 'hand') return; m += z.m; for (var k = 0; k < 3; k++) v[k] += z.m * z.v[k]; }); return { m: m, v: v.map(function (n) { return n / m; }) }; }; G0 = bod(A); G1 = bod(P.B); } var mv = Math.hypot(G1.v[0] - G0.v[0], G1.v[1] - G0.v[1], G1.v[2] - G0.v[2]) * 100, name = { arm: 'the arm', arms: 'both arms', leg: 'the leg', bend: 'trunk, head and arms' }[w]; label(c, name + ': ' + fmt(G0.m * 100, G0.m === .161 ? 1 : 0) + ' % of the mass, moved ' + d0(mv) + ' cm', x1, y2, { size: p ? 14 : sz, color: K.MUT }); label(c, fmt(G0.m, 2) + ' × ' + d0(mv) + ' cm = ' + fmt(G0.m * mv, 1) + ' cm for the whole body', x1, y2 + (p ? 26 : 38), { size: p ? 16 : sz + 4, color: Q.f });
  }
  var sl = selfslide(node, b.ctl, 'How far', 100, 100, function (v) { return d0(v) + ' %'; }, function (v) { f = v / 100; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .9); }); keepOut(seg(ctlRow(b.ctl), Object.keys(POS).map(function (k) { return [k, POS[k][0]]; }), 'arm', function (v) { w = v; if (v === 'bend' && !V.hand) { V.az = -Math.PI / 2; } else if (!V.hand) V.az = 0; draw(); })); node._draw = draw; turnable(node, b, V, 0, 0, b.port ? b.W : 600, b.port ? 400 : b.H, draw); draw();
});
/* ============================================================
   CENTRE OF PRESSURE
   ============================================================ */
/* a foot from above that points at the viewer */
function foot2(c, x, y, L, side, load) { var K = C(), Q = QT(); c.save(); c.translate(x, y - L / 2); c.rotate(Math.PI / 2); sole(c, 0, 0, L, side, 6, light() ? '#cbd5e1' : '#475569', 1); if (load > .02) { sole(c, 0, 0, L, side, 6, Q.f, .10 + .55 * load); } c.restore(); }
D.register('cop2', function (node) {
  var b = fig(node, 660, 560, 430, 540, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 2.2 : s % 13, sh = keyE(t, [[0, 0], [1, 0], [2.4, .8], [3.6, .8], [6, -.8], [7.2, -.8], [8.6, 0], [9, 0]]), one = keyE(t, [[0, 0], [8.8, 0], [10.2, 1], [12, 1], [13, 0]]), S = p ? 172 : 190, gy = p ? 318 : 346, x = W * .36, wd = [.5 + sh / 2, .5 - sh / 2]; /* of the left foot (at the right for us) and of the right foot */ if (one > 0) wd = [.5 + .5 * Math.min(1, one * 1.6), .5 - .5 * Math.min(1, one * 1.6)]; ax.clear(); ground(c, 8, W - 8, gy, K); var a = window.P3 && P3.body ? P3.body('poses', 0, { who: 'joseph' }) : null; if (!a) return; var xL = a.j.ankL[0], xR = a.j.ankR[0], cop = xL * wd[0] + xR * wd[1], P = guy(c, 'poses', one * .30, x, gy, S, { who: 'joseph', rot: one > 0 ? 0 : -(cop - (xL + xR) / 2) * .55, about: [0, 0] });
    var k = p ? 460 : 520, fy = p ? 432 : 456, L = p ? 118 : 132, X = function (v) { return W * .36 + v * k; }; foot2(c, X(xL), fy, L, -1, wd[0]); if (one < .5) foot2(c, X(xR), fy, L, 1, wd[1]); var cx = X(cop); line(c, [[X(xL), fy], [X(one < .5 ? xR : xL), fy]], K.MUT, 1.6, [5, 5]); c.save(); c.fillStyle = Q.f; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(cx, fy, p ? 9 : 11, 0, 7); c.fill(); c.stroke(); c.restore(); arrow(c, x + cop * S, gy, x + cop * S, gy - (p ? 82 : 98), { color: Q.f, width: p ? 6 : 8 });
    var tx = p ? 300 : 440; label(c, 'centre of pressure', tx, fy - (p ? 8 : 12), { size: sz, color: Q.f, plate: true }); line(c, [[tx - 6, fy - (p ? 8 : 12)], [cx + (p ? 12 : 16), fy - 2]], Q.f, 1.6); [['right foot', wd[1]], ['left foot', wd[0]]].forEach(function (r, i) { var xx = X(i ? xL : xR), y = H - (p ? 24 : 24); label(c, d0(r[1] * 100) + ' %', xx, y, { size: sz + 1, align: 'center' }); }); label(c, one > .5 ? 'one foot: beneath that foot' : Math.abs(sh) < .06 ? 'equal weight: in the middle' : 'closer to the loaded foot', W - 12, p ? 20 : 26, { size: sz, align: 'right' });
  }, 2.2);
});
/* the force under the foot and the body above it, one measured stance phase */
D.register('copcom', function (node) {
  var b = fig(node, 1180, 490, 430, 720), ax = b.ax, st = .2, Z = CG.walk;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = Math.max(1, Math.min(Z.ng - 3, Math.round(st * (Z.ng - 1)))), u = i / 240 / Z.cycle_s, S = p ? 200 : 258, gy = p ? 362 : 462, x = p ? 180 : 260, F = Math.hypot(Z.fx[i], Z.fy[i]), v = [Z.fx[i] / F, -Z.fy[i] / F]; ax.clear(); ground(c, 8, p ? W - 8 : 500, gy, K); var P = guy(c, 's16', u, x, gy, S, {}); if (!P.B) return; var g = [P.com[0], gy - Z.comy_g[i] * S / 100], o = [g[0] + (Z.cx[i] - Z.comx_g[i]) * S / 100, gy], f = footOf(g, o, v), M_ = Z.mom[i]; line(c, [[o[0], o[1]], [o[0] + v[0] * S * 1.72, o[1] + v[1] * S * 1.72]], K.MUT, 2, [8, 6]); arrow(c, o[0], o[1], o[0] + v[0] * F * .30 * (p ? .8 : 1), o[1] + v[1] * F * .30 * (p ? .8 : 1), { color: Q.f, width: p ? 6 : 9 }); if (Math.hypot(f[0] - g[0], f[1] - g[1]) > 4) { line(c, [g, f], Q.d, p ? 5 : 7); } cgm(c, g[0], g[1], p ? 10 : 14); dot(c, o[0], o[1], p ? 5 : 7, Q.f); if (Math.abs(M_) > 6) curl2(c, g[0], g[1], p ? 34 : 48, M_ > 0 ? 1 : -1, Q.t, (p ? 3 : 4) + Math.abs(M_) / 22, Math.PI / 2);
    label(c, Math.abs(M_) < 6 ? 'through the centre of gravity: no torque' : M_ > 0 ? 'turns the body backwards' : 'turns the body forwards', p ? W / 2 : 14, p ? 16 : 20, { size: sz + 1, plate: true, color: Math.abs(M_) < 6 ? K.INK : Q.t, align: p ? 'center' : 'left' }); part(ax, p ? 50 : 610, p ? 440 : 60, W - 14, H - (p ? 52 : 58), 0, 100, -80, 100); ax.frame({ grid: true, zero: true, xticks: [0, 20, 40, 60, 80, 100], yticks: [-50, 0, 50, 100], xlabel: 'Stance phase (%)' }); var L = Z.mom.map(function (m, j) { return [100 * j / (Z.ng - 1), Math.max(-80, Math.min(100, m))]; }).slice(1, Z.ng - 2); fillTo(ax, L, 0, tint(Q.t, .14)); ax.poly(L, { color: Q.t, width: p ? 4 : 5 }); line(c, [[ax.X(st * 100), ax.Y(-80)], [ax.X(st * 100), ax.Y(100)]], K.MUT, 1.8); dot(c, ax.X(100 * i / (Z.ng - 1)), ax.Y(Math.max(-80, Math.min(100, M_))), p ? 7 : 9, Q.t); label(c, 'torque of the ground reaction force about the CofG (N·m)', p ? 12 : 566, p ? 418 : 30, { size: p ? 14 : 18, color: Q.t }); label(c, 'foot in front', ax.X(p ? 20 : 12), ax.Y(88), { size: p ? 14 : 16, color: K.MUT }); label(c, 'foot behind', ax.X(98), ax.Y(-70), { size: p ? 14 : 16, align: 'right', color: K.MUT });
  }
  selfslide(node, b.ctl, 'Stance phase', 100, 16, function (v) { return d0(v) + ' %'; }, function (v) { st = v / 100; draw(); }, function (q) { return Math.min(100, (q % 6.4) * 17.5); }); node._draw = draw; draw();
});
/* ============================================================
   STANDING STILL
   ============================================================ */
/* the ankle is at 0 cm. g: the body, p: the force under the foot. acc = (9.81 / h) (g - p) */
D.register('sway5', function (node) {
  var b = fig(node, 660, 440, 430, 480, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, w = 1.25, S = p ? 208 : 202, gy = H - (p ? 78 : 72), x = p ? 158 : 230, t = still() ? 1.1 : s, g = Math.sin(w * t), P = sway(c_(ax), 'stand', x, gy, S, .012 + .045 * g, { who: 'priya' }); function c_(a) { a.clear(); ground(a.c, 10, W - 10, gy, K); return a.c; } if (!P.B) return; var A = P('ankR'), k = .22 * S, gx = P.com[0], mid = A[0] + .045 * S, px = mid + (gx - mid) * 1.9, up = p ? 88 : 96; line(c, [[gx, P.com[1]], [gx, gy]], Q.l, 1.8, [6, 6]); arrow(c, gx, P.com[1], gx, P.com[1] + up, { color: Q.l, width: p ? 6 : 8 }); arrow(c, px, gy, px, gy - up, { color: Q.f, width: p ? 6 : 8 }); mark(c, P, p ? 10 : 13); pinD(c, A[0], A[1], p ? 5 : 6); label(c, 'W', gx + (px > gx ? -1 : 1) * (p ? 16 : 20), P.com[1] + up - 6, { size: sz + 2, align: 'center', color: Q.l, plate: true }); label(c, 'R', px + (px > gx ? 1 : -1) * (p ? 16 : 20), gy - up + 4, { size: sz + 2, align: 'center', color: Q.f, plate: true });
    var y = gy + (p ? 28 : 30), kz = p ? 5.5 : 6, X0 = W / 2, xx = function (v) { return X0 + (v - mid) * kz; }; line(c, [[X0 - (p ? 180 : 250), y], [X0 + (p ? 180 : 250), y]], K.GRID, 2); [[gx, Q.l, 'g'], [px, Q.f, 'p']].forEach(function (r) { c.save(); c.fillStyle = r[1]; c.beginPath(); c.arc(xx(r[0]), y, p ? 10 : 12, 0, 7); c.fill(); c.restore(); label(c, r[2], xx(r[0]), y + 1, { size: p ? 14 : 16, align: 'center', color: light() ? '#fff' : '#0f1a2c' }); }); label(c, 'the same two points, enlarged', X0, H - (p ? 14 : 12), { size: p ? 14 : 15, align: 'center', color: K.MUT }); var tx = p ? 262 : 370, fw = px > gx; label(c, 'the force is ' + (fw ? 'in front:' : 'behind:'), tx, p ? 56 : 90, { size: p ? 15 : 20, color: Q.f }); label(c, 'it pushes the', tx, p ? 80 : 122, { size: p ? 15 : 20 }); label(c, 'body ' + (fw ? 'back' : 'forward'), tx, p ? 102 : 150, { size: p ? 15 : 20 }); label(c, '(larger than in life)', tx, p ? 132 : 192, { size: p ? 14 : 15, color: K.MUT });
  }, 0);
});
D.register('balance', function (node) {
  var b = fig(node, 1180, 470, 430, 700), ax = b.ax, f = .5, T = 0, h = .9;
  function gp(t) { var w = TAU * f, L = [[1, .85, 0], [.62, .45, 1.1], [1.55, .22, 2.3]], g = 5, a = 0; L.forEach(function (q) { var W_ = w * q[0]; g += q[1] * Math.sin(W_ * t + q[2]); a -= q[1] * W_ * W_ * Math.sin(W_ * t + q[2]); }); return [g, g - h / G * a, a]; }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 170 : 238, gy = p ? 336 : 430, x = p ? 120 : 200, v = gp(T), off = v[1] > 14.5 || v[1] < -5.5; ax.clear(); ground(c, 8, p ? 250 : 390, gy, K); var P = sway(c, 'stand', x, gy, S, .012 + (v[0] - 5) * .018, { who: 'arjun' }); if (P.B) { var A = P('ankR'), px = A[0] + v[1] * S / 100 * 1.0, gx = P.com[0]; line(c, [[gx, P.com[1]], [gx, gy]], Q.l, 1.8, [6, 6]); arrow(c, px, gy, px, gy - (p ? 78 : 104), { color: Q.f, width: p ? 6 : 8 }); mark(c, P, p ? 10 : 13); if (Math.abs(v[2]) > .6) arrow(c, P.com[0], P.com[1] - (p ? 24 : 32), P.com[0] + Math.max(-1, Math.min(1, v[2] / 9)) * (p ? 60 : 90), P.com[1] - (p ? 24 : 32), { color: Q.m, width: p ? 5 : 7 }); }
    var n = 7, t0 = T - n * .72, i, L1 = [], L2 = []; part(ax, p ? 46 : 480, p ? 440 : 74, W - 14, H - (p ? 52 : 58), 0, n, -7, 17); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7], yticks: [-5, 0, 5, 10, 15], xlabel: 'Time (s)', ylabel: '' }); c.save(); c.fillStyle = tint(Q.d, .12); c.fillRect(ax.X(0), ax.Y(14.5), ax.X(n) - ax.X(0), ax.Y(-5.5) - ax.Y(14.5)); c.restore(); label(c, 'toes', ax.X(n) - 6, ax.Y(14.5) + (p ? 10 : 12), { size: p ? 14 : 16, align: 'right', color: Q.d }); label(c, 'heel', ax.X(n) - 6, ax.Y(-5.5) - (p ? 9 : 12), { size: p ? 14 : 16, align: 'right', color: Q.d }); for (i = 0; i <= 200; i++) { var t = n * i / 200, z = gp(t0 + t); if (t0 + t > T) break; L1.push([t, z[0]]); L2.push([t, Math.max(-7, Math.min(17, z[1]))]); } ax.poly(L2, { color: Q.f, width: p ? 3.4 : 4 }); ax.poly(L1, { color: Q.l, width: p ? 4.4 : 5.5 }); var e = L1[L1.length - 1], e2 = L2[L2.length - 1]; dot(c, ax.X(e[0]), ax.Y(e[1]), p ? 6 : 8, Q.l); dot(c, ax.X(e2[0]), ax.Y(e2[1]), p ? 6 : 8, Q.f);
    var X1 = p ? 12 : 480; label(c, 'centre of pressure', X1, p ? 392 : 24, { size: sz, color: Q.f }); label(c, 'centre of gravity', p ? 168 : 690, p ? 392 : 24, { size: sz, color: Q.l }); label(c, 'distance from the ankle (cm), a model', X1, p ? 418 : 50, { size: p ? 14 : 16, color: K.MUT }); if (off) label(c, 'past the end of the foot: a step is needed', p ? W / 2 : W - 16, p ? 20 : 24, { size: sz, align: p ? 'center' : 'right', color: Q.f }); else label(c, 'acceleration = (g / h) · (CofG − CoP)', p ? W / 2 : W - 16, p ? 20 : 50, { size: p ? 16 : 19, align: p ? 'center' : 'right', color: Q.m });
  }
  var raf, t0, base = 3.2; T = base; slider(b.ctl, 'How fast the body sways', 15, 90, 5, 50, function (v) { return fmt(v / 100, 2) + ' / s'; }, function (v) { f = v / 100; draw(); }); function loop(ts) { if (!t0) t0 = ts; T = base + (ts - t0) / 1000; draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); T = base; draw(); }; node._draw = draw; draw();
});
/* the area between the feet */
var BASE = [['feet together', 'a small base'], ['feet apart', 'a wider base, more room before a correction is needed'], ['with a cane', 'a much larger base, which is most of what a cane is for'], ['up on the toes', 'a base a few centimetres long, which is why it is hard']];
D.register('bos', function (node) {
  var b = fig(node, 660, 560, 430, 560, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = still() ? 2 : Math.floor(s / 4) % 4, z = still() ? 1 : (s % 4), S = p ? 160 : 180, gy = p ? 296 : 326, x = W * .5, sp = i === 1 ? .20 : 0, ad = [{ b: 'thigh_l', ax: [1, 0, 0], a: sp }, { b: 'thigh_r', ax: [1, 0, 0], a: -sp }, { b: 'foot_l', ax: [1, 0, 0], a: -sp }, { b: 'foot_r', ax: [1, 0, 0], a: sp }], P; if (i === 0) ad = [{ b: 'thigh_l', ax: [1, 0, 0], a: -.055 }, { b: 'thigh_r', ax: [1, 0, 0], a: .055 }]; if (i === 2) ad = [{ b: 'upperarm_r', ax: [1, 0, 0], a: -.32 }, { b: 'lowerarm_r', ax: [0, 1, 0], a: -.5 }]; if (i === 3) ad = [{ b: 'foot_l', ax: [0, 1, 0], a: .75 }, { b: 'foot_r', ax: [0, 1, 0], a: .75 }]; ax.clear(); pills(c, p ? ['together', 'apart', 'cane', 'toes'] : BASE.map(function (q) { return q[0]; }), i, 6, W - 6, 6, p ? 28 : 32, p ? 14 : 16); ground(c, 14, W - 14, gy, K);
    var lift = i === 3 ? .085 : i === 1 ? -(1 - Math.cos(sp)) * .83 : 0; P = guy(c, 'poses', 0, x, gy - lift * S, S, { who: 'raven', add: ad }); if (!P.B) return; if (i === 2) { var h = P('tipR'), e = [h[0] - .05 * S, gy]; c.save(); c.lineCap = 'round'; line(c, [[h[0] + 4, h[1] - 8], e], light() ? '#7a5a36' : '#c9a77b', p ? 5 : 6); line(c, [[h[0] - 10, h[1] - 9], [h[0] + 12, h[1] - 9]], light() ? '#7a5a36' : '#c9a77b', p ? 6 : 8); c.restore(); } mark(c, P, p ? 9 : 11); line(c, [P.com, [P.com[0], gy]], Q.f, 1.8, [6, 6]);
    var k = p ? 380 : 440, fy = p ? 412 : 442, L = p ? 104 : 118, X = function (v) { return x + (v - x) / S * k; }, xl = X(P('ankL')[0]), xr = X(P('ankR')[0]), hw = L * .19, y0 = fy - L / 2, y1 = fy + L / 2, pts; if (i === 3) y0 = fy + L * .12; pts = [[xr - hw, y0], [xl + hw, y0], [xl + hw, y1 - 6], [xr - hw, y1 - 6]]; if (i === 2) { var ca = X(P('tipR')[0] - .05 * S), cy = fy + L * .34; pts = [[xr - hw, y0], [xl + hw, y0], [xl + hw, y1 - 6], [xr - hw, y1 + 4], [ca, cy + 8], [ca - 8, cy]]; } c.save(); c.fillStyle = tint(Q.m, .22); c.strokeStyle = Q.m; c.lineWidth = 2.4; c.beginPath(); pts.forEach(function (q, j) { j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore(); c.save(); if (i === 3) c.globalAlpha = .35; foot2(c, xl, fy, L, -1, 0); foot2(c, xr, fy, L, 1, 0); c.restore(); if (i === 2) { c.save(); c.fillStyle = light() ? '#7a5a36' : '#c9a77b'; c.beginPath(); c.arc(ca, cy, 7, 0, 7); c.fill(); c.restore(); } var a = z * 1.5, cx = (xl + xr) / 2 + Math.sin(a * 1.7) * hw * .8, cyy = i === 3 ? fy + L * .30 + Math.sin(a * 2.3) * L * .10 : fy + Math.sin(a * 2.3) * L * .16; cgm(c, cx, cyy, p ? 9 : 11); txt(c, BASE[i][1], 14, H - (p ? 36 : 40), W - 28, { size: sz });
  }, 1);
});
/* ============================================================
   THROUGH THE CENTRE, AND OFF IT
   ============================================================ */
function pencil(c, x, y, L, th, al) { c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(th); var w = L * .085, h = L / 2; c.fillStyle = '#e0a526'; c.fillRect(-w / 2, -h + L * .10, w, L * .74); c.fillStyle = '#c78d14'; c.fillRect(w * .12, -h + L * .10, w * .38, L * .74); c.fillStyle = '#c9ced6'; c.fillRect(-w / 2, -h + L * .06, w, L * .04); c.fillStyle = '#d98a8a'; c.beginPath(); c.roundRect(-w / 2, -h, w, L * .065, 2); c.fill(); c.fillStyle = '#ecd2a4'; c.beginPath(); c.moveTo(-w / 2, h - L * .16); c.lineTo(w / 2, h - L * .16); c.lineTo(0, h); c.fill(); c.fillStyle = '#334155'; c.beginPath(); c.moveTo(-w * .16, h - L * .05); c.lineTo(w * .16, h - L * .05); c.lineTo(0, h); c.fill(); c.restore(); }
D.register('freeaxis', function (node) {
  var b = fig(node, 1180, 400, 430, 420), ax = b.ax, e = .14, T = 1.9;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 19, L = p ? 104 : 150, D_ = 4.6, z = T, dist = p ? W - 160 : 860, x0 = p ? 70 : 200, m = Math.max(0, z - .8), q = Math.min(1, m / 3); ax.clear(); [[0, 'through the centre: it only moves'], [e, e < .02 ? 'through the centre: it only moves' : 'off the centre: it moves and it turns']].forEach(function (r, i) { var y = H * (i ? .76 : .27), th = -12 * r[0] * dist / L * q * (p ? 1 : .62) * -1, j; line(c, [[x0, y], [x0 + dist, y]], Q.m, 2, [7, 6]); for (j = 0; j <= 4; j++) { var g = j / 4 * .98; if (g < q) pencil(c, x0 + dist * g, y, L, 12 * r[0] * dist / L * g * (p ? 1 : .62), .22); } pencil(c, x0 + dist * q, y, L, 12 * r[0] * dist / L * q * (p ? 1 : .62), 1); cgm(c, x0 + dist * q, y, p ? 8 : 11); var yf = y - r[0] * L, fl = z < .8 ? Math.min(1, z / .6) : Math.max(0, 1 - m / .5); if (fl > 0) { c.save(); c.globalAlpha = Math.min(1, fl * 1.4); arrow(c, x0 - (p ? 62 : 120) - 6 + 0, yf, x0 - (p ? 6 : 9), yf, { color: Q.f, width: p ? 7 : 10 }); c.restore(); } if (q > .02) arrow(c, x0 + dist * q + (p ? 14 : 20), y, x0 + dist * q + (p ? 54 : 96), y, { color: Q.m, width: p ? 5 : 7 }); label(c, r[1], p ? 10 : x0, y - L / 2 - (p ? 18 : 18), { size: sz, color: i && e >= .02 ? Q.t : K.INK }); });
  }
  var raf, t0; slider(b.ctl, 'Where it is flicked, in % of the length', 0, 45, 1, 14, function (v) { return v < 2 ? 'centre' : d0(v) + ' %'; }, function (v) { e = v / 100; draw(); }); function loop(ts) { if (!t0) t0 = ts; T = ((ts - t0) / 1000) % 5; draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); T = 2.3; draw(); }; node._draw = draw; T = 2.3; draw();
});
D.register('fpush', function (node) {
  var b = fig(node, 660, 560, 430, 560, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 2.6 : s % 5.2, m = Math.max(0, t - 1), S = p ? 128 : 134, q = Math.min(1, m / 3.2), d = W * .60; ax.clear(); [['through the centre of gravity', 0], ['above the centre of gravity', 1]].forEach(function (r, i) { var y0 = H / 2 * i, gy = y0 + H / 2 - (p ? 22 : 22), x0 = p ? 92 : 128, x = x0 + d * q, B = window.P3 && P3.body ? P3.body('poses', 0, { who: 'kenji' }) : null, ab = B ? B.com : [0, .95]; if (i) line(c, [[10, y0], [W - 10, y0]], K.GRID, 1.6); label(c, 'a force ' + r[0], 12, y0 + (p ? 18 : 20), { size: sz }); var P = guy(c, 'poses', 0, x, gy, S, { who: i ? 'amara' : 'kenji', rot: i ? -2.1 * q : 0, about: ab }), g = P.com, yy = g[1] - (i ? .36 * S : 0), fl = t < 1 ? Math.min(1, t / .5) : Math.max(0, 1 - m / .5); line(c, [[x0, g[1]], [x0 + d, g[1]]], Q.m, 1.8, [6, 6]); mark(c, P, p ? 9 : 10); if (fl > 0) { c.save(); c.globalAlpha = Math.min(1, fl * 1.5); arrow(c, x0 - (p ? 84 : 116), yy, x0 - (p ? 24 : 26), yy, { color: Q.f, width: p ? 7 : 9 }); label(c, 'force', x0 - (p ? 58 : 78), yy - (p ? 18 : 20), { size: sz - 1, align: 'center', color: Q.f }); c.restore(); } if (q > .03) { arrow(c, g[0] + (p ? 30 : 34), g[1], g[0] + (p ? 74 : 92), g[1], { color: Q.m, width: p ? 6 : 8 }); if (i) curl2(c, g[0], g[1], p ? 34 : 42, -1, Q.t, p ? 4 : 5, Math.PI); } label(c, i ? 'the same velocity, and it turns' : 'change in velocity', W - 12, y0 + (p ? 18 : 20) + (i ? (p ? 22 : 0) : 0), { size: sz - (p ? .5 : 1), align: 'right', color: i ? Q.t : Q.m }); });
  }, 2.6);
});
/* the example of the last lecture: a bar of 3 m, pushed at the top with 75 N */
D.register('ex', function (node, d) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, k = p ? 98 : 136, x = W * (d.q === '1' ? .50 : .56), y = H - (p ? 54 : 58), T = d.q === '1' ? 5 : 8, z = still() ? 2.6 : s % T, B = d.q === '2' && z >= 4; ax.clear(); barEx(c, x, y, k, d.q === '1' ? 0 : 30 * DEG, 75, { p: p, sz: sz, dist: d.q === '2' && !B && z > .8, comp: B && z > 4.6, dv: z > 1.6 ? ' = 2.6 m' : '', side: d.q === '1' || B ? 1 : -1 }); if (d.q === '2') { label(c, B ? 'Solution B' : 'Solution A', 14, p ? 18 : 22, { size: sz, color: B ? Q.m : Q.d }); if (B && z > 5.4) label(c, '65 N', x - (p ? 50 : 66), y - 3 * k + (p ? 48 : 60), { size: sz + 2, align: 'center', color: Q.m }); } else { var u = still() ? .4 : (s % 1.8) / 1.8; curl2(c, x, y, p ? 50 : 70, -1, Q.t, p ? 6 : 9); c.save(); c.globalAlpha = .28; c.translate(x, y); c.rotate(.30 * u); steel(c, -(p ? 8 : 11), -3 * k, p ? 16 : 22, 3 * k, 7); c.restore(); label(c, 'clockwise', x - (p ? 66 : 92), y - (p ? 26 : 34), { size: sz + 1, align: 'right', color: Q.t }); label(c, 'into the page', x - (p ? 66 : 92), y, { size: sz - 2, align: 'right', color: K.MUT }); }
  }, 2.6);
});



D.boot();

})();
