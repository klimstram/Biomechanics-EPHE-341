/* ============================================================
   EPHE 341: Dynamic analysis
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
function limb(c, a, b, w, col) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }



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
window.CAST = {"s16": "mei", "jump": "kenji"};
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
   o: flip, alpha, who, add (turned joints), az (seen from another side), tl, floor (y of the ground, for a shadow), rot and about (the whole picture turned about a point), box (only this part of the picture plane, in metres).
   Gives back a function: name of a joint -> [x, y]; .com is the centre of gravity and .B the whole body */
function guy(c, name, u, x, gy, S, o) {
  o = o || {}; var none = function () { return [x, gy]; }, B, f = o.flip ? -1 : 1, k, x0 = 9, x1 = -9, z0 = 9, z1 = -9, rot = o.rot || 0, ab = o.about || [0, 0]; none.com = [x, gy]; none.B = null; if (!window.P3 || !P3.body) return none; if (o.az != null || o.tl) { var v = viewOf(name, o); o.ri = v[0]; o.up = v[1]; }
  B = P3.body(name, u, o); if (!B) return none; for (k in B.j) { x0 = Math.min(x0, B.j[k][0]); x1 = Math.max(x1, B.j[k][0]); z0 = Math.min(z0, B.j[k][1]); z1 = Math.max(z1, B.j[k][1]); } x0 -= .24; x1 += .24; z0 -= .16; z1 += .18; if (o.box) { x0 = o.box[0]; z0 = o.box[1]; x1 = o.box[2]; z1 = o.box[3]; }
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
function bone(c, a, b, w) { var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), g; c.save(); c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, '#fbf5e4'); g.addColorStop(.5, '#e6d9ba'); g.addColorStop(1, '#a8987490'.slice(0, 7)); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w * .8); c.bezierCurveTo(L * .16, -w * .75, L * .2, -w * .42, L * .5, -w * .40); c.bezierCurveTo(L * .8, -w * .42, L * .86, -w * .85, L, -w * .8); c.bezierCurveTo(L + w * .5, -w * .3, L + w * .5, w * .3, L, w * .8); c.bezierCurveTo(L * .86, w * .85, L * .8, w * .42, L * .5, w * .40); c.bezierCurveTo(L * .2, w * .42, L * .16, w * .75, 0, w * .8); c.bezierCurveTo(-w * .5, w * .3, -w * .5, -w * .3, 0, -w * .8); c.fill(); c.strokeStyle = 'rgba(80,65,35,.45)'; c.lineWidth = 1.4; c.stroke(); c.restore(); }
/* ---------------- for the bodies in space ------------------------------- */
/* a value that goes from one to the next: K is [[seconds, value], …], still in between when two values are the same */
function keyE(s, K) { if (s <= K[0][0]) return K[0][1]; for (var i = 1; i < K.length; i++) if (s <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * ease((s - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[K.length - 1][1]; }
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }

var DY = window.DY20, WK = DY.walk;
/* the centre of mass of the measured stride, in centimetres, at 101 moments (the authors' own) */
var CMX = [0,1.35,2.71,4.08,5.46,6.85,8.25,9.64,11.04,12.42,13.8,15.16,16.51,17.83,19.14,20.43,21.71,22.98,24.25,25.52,26.77,28.02,29.27,30.5,31.73,32.96,34.17,35.38,36.59,37.78,38.98,40.17,41.36,42.55,43.74,44.94,46.15,47.36,48.58,49.81,51.04,52.28,53.51,54.75,55.99,57.22,58.46,59.71,61,62.31,63.65,65.04,66.46,67.89,69.36,70.84,72.33,73.83,75.34,76.84,78.33,79.81,81.27,82.7,84.1,85.47,86.8,88.09,89.36,90.62,91.87,93.11,94.35,95.58,96.8,98.02,99.23,100.43,101.63,102.82,104,105.18,106.36,107.53,108.71,109.88,111.07,112.25,113.45,114.65,115.87,117.09,118.33,119.58,120.84,122.13,123.43,124.74,126.08,127.44,128.81], CMY = [87.74,87.72,87.74,87.78,87.88,87.99,88.13,88.3,88.48,88.66,88.85,89.03,89.21,89.38,89.54,89.7,89.85,89.99,90.14,90.28,90.41,90.55,90.68,90.79,90.89,90.99,91.05,91.09,91.1,91.08,91.04,90.98,90.88,90.76,90.62,90.45,90.27,90.07,89.86,89.65,89.43,89.22,89.03,88.84,88.67,88.53,88.4,88.29,88.21,88.15,88.12,88.11,88.13,88.17,88.25,88.34,88.44,88.57,88.7,88.84,88.99,89.13,89.28,89.42,89.56,89.7,89.85,90,90.14,90.29,90.44,90.59,90.73,90.86,90.97,91.07,91.14,91.18,91.21,91.18,91.13,91.06,90.94,90.81,90.65,90.47,90.27,90.06,89.85,89.63,89.4,89.18,88.97,88.75,88.55,88.36,88.17,88.01,87.87,87.75,87.65];
/* ============================================================
   MOVING WITHOUT, AND WITH, ACCELERATION
   ============================================================ */
function lin(A, x) { var i = Math.max(0, Math.min(A.length - 2, Math.floor(x))); return A[i] + (A[i + 1] - A[i]) * (x - i); }
D.register('strobe', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, z = still() ? 1 : Math.min(1, (s % 6.2) / 4.6), S = p ? 172 : 246, gy = p ? 336 : 440, x0 = p ? 74 : 104, i, P, dots = []; ax.clear(); ground(c, 8, W - 8, gy, K); for (i = 0; i < 5; i++) if (i / 4 < z - .01 || i === 0 && z > .02) { P = guy(c, 's16', Math.min(.9999, i / 4), x0 + CMX[i * 25] / 100 * S, gy, S, { alpha: .30 }); dots.push([x0 + CMX[i * 25] / 100 * S, P.com[1]]); } P = guy(c, 's16', Math.min(.9999, z), x0 + lin(CMX, z * 100) / 100 * S, gy, S, {}); var g = [x0 + lin(CMX, z * 100) / 100 * S, P.com[1]]; dots.concat([g]).forEach(function (d, k) { cgm(c, d[0], d[1], p ? 6 : 9); }); var yy = p ? 22 : 30; dots.forEach(function (d, k) { line(c, [[d[0], yy + 14], [d[0], d[1] - 10]], K.GRID, 1.4, [4, 5]); if (k) { span(c, dots[k - 1][0], yy + (p ? 18 : 24), d[0], yy + (p ? 18 : 24), Q.d); label(c, fmt((CMX[k * 25] - CMX[(k - 1) * 25]) / 100, 2) + ' m', (d[0] + dots[k - 1][0]) / 2, yy, { size: p ? 14 : 17, align: 'center', color: Q.d }); } }); label(c, 'five instants, 0.28 s apart: nearly equal distances', W / 2, H - (p ? 56 : 66), { size: p ? 14.5 : 18, align: 'center' }); label(c, 'one measured stride', W / 2, H - (p ? 30 : 34), { size: p ? 14 : 15, align: 'center', color: K.MUT });
  }, 9);
});
D.register('equil', function (node) {
  var b = fig(node, 1180, 470, 430, 680), ax = b.ax, u = .3, V = [], Y = [], T = 1.1333, i; for (i = 0; i <= 100; i++) { var a = Math.max(0, i - 4), e = Math.min(100, i + 4); V.push([i, (CMX[e] - CMX[a]) / 100 / ((e - a) / 100 * T)]); Y.push([i, CMY[i]]); }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 176 : 238, gy = p ? 342 : 446, x = (p ? 60 : 90) + lin(CMX, u * 100) / 100 * S; ax.clear(); ground(c, 8, p ? W - 8 : 510, gy, K); var P = guy(c, 's16', u, x, gy, S, {}); if (P.B) { cgm(c, P.com[0], P.com[1], p ? 9 : 13); var i1 = Math.min(96, Math.max(4, u * 100)), ac = (lin(V.map(function (q) { return q[1]; }), Math.min(100, i1 + 3)) - lin(V.map(function (q) { return q[1]; }), i1 - 3)) / (6 / 100 * T); if (Math.abs(ac) > .15) arrow(c, P.com[0], P.com[1], P.com[0] + Math.max(-1, Math.min(1, ac / 2.4)) * (p ? 60 : 90), P.com[1], { color: Q.f, width: p ? 6 : 8 }); label(c, Math.abs(ac) < .15 ? '' : ac > 0 ? 'speeding up' : 'slowing down', p ? 14 : 20, p ? 18 : 24, { size: sz + 2, color: Q.f }); }
    [[V, 1.0, 1.42, [1, 1.2, 1.4], 'forward speed of the centre of mass (m/s)', Q.f, function (v) { return fmt(v, 1); }], [Y, 87, 92, [88, 90, 92], 'its height above the floor (cm)', Q.l, null]].forEach(function (r, k) { var y0 = p ? 402 + k * 146 : 52 + k * 216, y1 = p ? y0 + 90 : y0 + 146; part(ax, p ? 44 : 620, y0, W - 14, y1, 0, 100, r[1], r[2]); ax.frame({ grid: true, xticks: k ? [0, 25, 50, 75, 100] : [], yticks: r[3], yfmt: r[6] || function (v) { return d0(v); }, xlabel: '' }); if (k && !p) xname(ax, 'One stride (%)'); ax.poly(r[0].map(function (q) { return [q[0], Math.max(r[1], Math.min(r[2], q[1]))]; }), { color: r[5], width: p ? 4 : 5 }); line(c, [[ax.X(u * 100), y0], [ax.X(u * 100), y1]], K.MUT, 1.6); dot(c, ax.X(u * 100), ax.Y(lin(r[0].map(function (q) { return q[1]; }), u * 100)), p ? 6 : 8, r[5]); label(c, r[4], p ? 12 : 580, y0 - (p ? 16 : 22), { size: p ? 14 : 18, color: r[5] }); });
  }
  selfslide(node, b.ctl, 'The stride', 100, 30, function (v) { return d0(v) + ' %'; }, function (v) { u = Math.min(.999, v / 100); draw(); }, function (q) { return Math.min(100, (q % 6) * 20); }); node._draw = draw; draw();
});
D.register('laws2', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = 4, t = still() ? 1.6 : Math.min(2.7, s % T), h = H / 2, x = (p ? 96 : 130) + (p ? 26 : 38) * t * t, gy = h * .72, bw_ = p ? 76 : 100, bh = p ? 58 : 76; ax.clear(); label(c, 'ΣF = m a', 14, p ? 22 : 28, { size: sz + 5, color: Q.f }); ground(c, 10, W - 10, gy, K); boxB(c, x, gy - bh, bw_, bh, '#3f6ea8', 'm', sz); arrow(c, x - (p ? 66 : 96), gy - bh / 2, x - 4, gy - bh / 2, { color: Q.f, width: p ? 8 : 11 }); arrow(c, x + bw_ * .2, gy - bh - 16, x + bw_ * .2 + (p ? 56 : 76), gy - bh - 16, { color: Q.d, width: p ? 5 : 7 }); label(c, 'a', x + bw_ * .2 + (p ? 68 : 92), gy - bh - 16, { size: sz + 3, color: Q.d }); line(c, [[10, h], [W - 10, h]], K.GRID, 1.6); label(c, 'ΣM = I α', 14, h + (p ? 24 : 30), { size: sz + 5, color: Q.t }); var X = W * .52, Y = h + h * .56, L = p ? 88 : 122, a = .42 * t * t; c.save(); c.translate(X, Y); c.rotate(-a); steel(c, -L, -10, 2 * L, 20, 6); c.restore(); pinD(c, X, Y, p ? 9 : 12); curl2(c, X, Y, p ? 46 : 62, 1, Q.t, p ? 7 : 10, .3); bow(c, X, Y, p ? 66 : 88, 2.2, 3.5, Q.d, p ? 4 : 6, true); label(c, 'α', X - (p ? 84 : 112), Y + (p ? 4 : 6), { size: sz + 3, align: 'right', color: Q.d }); label(c, 'M', X + (p ? 58 : 78), Y - (p ? 26 : 34), { size: sz + 3, color: Q.t });
  }, 1.6);
});
function boxB(c, x, y, w, h, col, s, sz) { c.save(); var g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(col, .25)); g.addColorStop(1, shade(col, -.12)); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill(); c.restore(); if (s) label(c, s, x + w / 2, y + h / 2 + 1, { size: sz, align: 'center', color: '#fff' }); }
/* a limb in one colour */
function limbA(c, a, e, w0, w1, al) { var dx = e[0] - a[0], dy = e[1] - a[1], L = Math.hypot(dx, dy); c.save(); c.globalAlpha *= al == null ? 1 : al; c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); var g = c.createLinearGradient(0, -w0, 0, w0); g.addColorStop(0, light() ? '#dba27c' : '#b98058'); g.addColorStop(1, light() ? '#a86c48' : '#7d5236'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w0); c.bezierCurveTo(L * .3, -w0 * 1.25, L * .7, -w1 * 1.1, L, -w1); c.arc(L, 0, w1, -Math.PI / 2, Math.PI / 2); c.bezierCurveTo(L * .7, w1 * 1.1, L * .3, w0 * 1.2, 0, w0); c.arc(0, 0, w0, Math.PI / 2, -Math.PI / 2); c.fill(); c.restore(); }
/* the lower leg of the measured walker, on its own: the knee at x, y */
D.register('dof', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, N = [['across', 'ΣFx = m ax'], ['up', 'ΣFy = m ay'], ['turn', 'ΣM = I α']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = 3.2, i = still() ? 2 : Math.floor(s / T) % 3, w = still() ? .6 : Math.sin((s % T) / T * TAU), S = p ? 440 : 520, B = window.P3 && P3.body ? P3.body('s16', .79, {}) : null, x = W * .46, y = p ? 214 : 250; ax.clear(); if (!B) return; var k = B.j.kneeR, a = B.j.ankR, g = [k[0] + (a[0] - k[0]) * .433, k[1] + (a[1] - k[1]) * .433], dx = i === 0 ? w * (p ? 46 : 70) : 0, dy = i === 1 ? w * (p ? 40 : 56) : 0, th = i === 2 ? w * .42 : 0, cols = [Q.f, Q.l, Q.t]; line(c, [[x - (p ? 150 : 230), y], [x + (p ? 150 : 230), y]], tint(ink3(), .5), 1.6, [6, 6]); line(c, [[x, y - (p ? 170 : 210)], [x, y + (p ? 170 : 210)]], tint(ink3(), .5), 1.6, [6, 6]); guy(c, 's16', .79, x + dx - g[0] * S, y + dy + g[1] * S, S, { box: [g[0] - .34, g[1] - .42, g[0] + .30, g[1] + .30], part: 'low', rot: th, about: g }); var X = x + dx, Y = y + dy; cgm(c, X, Y, p ? 11 : 14); if (i === 0) span(c, x - (p ? 70 : 100), Y - (p ? 40 : 54), x + (p ? 70 : 100), Y - (p ? 40 : 54), Q.f); if (i === 1) span(c, X + (p ? 60 : 84), y - (p ? 66 : 92), X + (p ? 60 : 84), y + (p ? 66 : 92), Q.l); if (i === 2) { bow(c, X, Y, p ? 66 : 92, -.7, .7, Q.t, p ? 5 : 7, true); bow(c, X, Y, p ? 66 : 92, .7, -.7, Q.t, p ? 5 : 7, true); } N.forEach(function (n, j) { var xx = W * (j + .5) / 3, yy = H - (p ? 74 : 78); label(c, n[0], xx, yy, { size: sz, align: 'center', color: j === i ? cols[j] : K.MUT }); label(c, n[1], xx, yy + (p ? 28 : 34), { size: j === i ? sz + 4 : sz, align: 'center', color: j === i ? cols[j] : tint(ink3(), .8) }); }); label(c, 'in the plane a segment can do three things', W / 2, p ? 18 : 24, { size: sz - 1, align: 'center' });
  }, 1);
});
D.register('newton', function (node) {
  var b = fig(node, 1180, 530, 430, 640), ax = b.ax, F = 100, T = 1.2;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, a = (F - 50) / 10, M_ = (F - 50) * .06, al = M_ / .15, st = Math.abs(a) < .05; ax.clear(); var gy = p ? 180 : 310, bw_ = p ? 78 : 120, bh = p ? 62 : 96, x = (p ? 110 : 180) + Math.max(-60, Math.min(p ? 150 : 210, .5 * a * T * T * (p ? 14 : 20))), kf = p ? .62 : 1.0; label(c, 'ΣFx = ' + d0(F) + ' − 50 = ' + d0(F - 50) + ' N', 14, p ? 20 : 28, { size: sz + 2 }); ground(c, 8, p ? W - 8 : 560, gy, K); boxB(c, x, gy - bh, bw_, bh, '#3f6ea8', '10 kg', sz); arrow(c, x - 4 - F * kf, gy - bh * .6, x - 4, gy - bh * .6, { color: Q.f, width: p ? 7 : 11 }); label(c, d0(F) + ' N', x - 8 - F * kf / 2, gy - bh * .6 - (p ? 16 : 22), { size: sz, align: 'center', color: Q.f }); arrow(c, x + bw_ * .72, gy + 7, x + bw_ * .72 - 50 * kf, gy + 7, { color: Q.l, width: p ? 5 : 8 }); label(c, 'friction 50 N', x + bw_ * .72 + 8, gy + (p ? 26 : 32), { size: sz - 1, color: Q.l }); if (!st) { var A = Math.min(110, Math.abs(F - 50)) * kf * (a > 0 ? 1 : -1); c.save(); c.setLineDash([7, 6]); arrow(c, x + bw_ / 2, gy - bh - (p ? 16 : 22), x + bw_ / 2 - A, gy - bh - (p ? 16 : 22), { color: Q.d, width: p ? 5 : 7 }); c.restore(); label(c, '− m a', x + bw_ / 2 + (a > 0 ? 10 : -10), gy - bh - (p ? 16 : 22), { size: sz, align: a > 0 ? 'left' : 'right', color: Q.d }); }
    label(c, st ? 'ΣF = 0: last week’s problem' : 'ΣF = m a:  a = ' + num(a, 1) + ' m/s²', 14, gy + (p ? 58 : 84), { size: sz + 5, color: st ? Q.m : Q.d }); var X = p ? 120 : 830, Y = p ? 408 : 230, L = p ? 84 : 132, th = Math.max(-1.3, Math.min(1.3, .5 * al * T * T * .055)); if (p) line(c, [[10, 268], [W - 10, 268]], K.GRID, 1.6); else line(c, [[590, 16], [590, H - 16]], K.GRID, 1.6); label(c, 'ΣM = ' + num(M_, 1) + ' N·m', p ? 14 : 620, p ? 294 : 28, { size: sz + 2 }); c.save(); c.translate(X, Y); c.rotate(-th); steel(c, -L, -11, 2 * L, 22, 6); c.restore(); pinD(c, X, Y, p ? 9 : 13); if (!st) curl2(c, X, Y, p ? 48 : 72, M_ > 0 ? 1 : -1, Q.t, p ? 6 : 9, Math.PI / 2); label(c, 'I = 0.15 kg·m²', p ? 236 : X, p ? Y : Y + (p ? 0 : 118), { size: sz, align: p ? 'left' : 'center', color: K.MUT }); label(c, st ? 'ΣM = 0' : 'ΣM = I α:  α = ' + num(al, 0) + ' rad/s²', p ? 14 : 620, p ? 520 : gy + 84, { size: sz + 5, color: st ? Q.m : Q.d }); label(c, st ? 'the same free body, the same sums, zero on the right' : 'the same free body, the same sums, only the right side is new', 14, H - (p ? 20 : 24), { size: p ? 14 : 18, color: K.MUT });
  }
  selfslide(node, b.ctl, 'The push', 150, 100, function (v) { return d0(v) + ' N'; }, function (v, q) { F = Math.round(v / 5) * 5; T = q == null || q === 9 ? 1.2 : q % 2.6; draw(); }, function (q) { var n = Math.floor(q / 2.6) % 4; return [100, 50, 150, 80][n]; }); node._draw = draw; draw();
});
/* ============================================================
   FORCES IN, MOTION OUT
   ============================================================ */
D.register('robot', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, S_ = null, last = 0;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 1.1 : s % 5, x = p ? 120 : 190, y = H - (p ? 96 : 104), L1 = p ? 140 : 190, L2 = p ? 118 : 160, M1 = t < 1.2 ? 1 : t < 2.4 ? -1 : t < 3.4 ? -.6 : .6, M2 = t < 1 ? -1 : t < 2 ? 1 : t < 3.4 ? .5 : -.5, I = function (v) { return v; }, a1 = 1.15, a2 = -.9, w1 = 0, w2 = 0, q; for (q = 0; q < t; q += .02) { var m1 = q < 1.2 ? 1 : q < 2.4 ? -1 : q < 3.6 ? -.7 : q < 4.8 ? .7 : 0, m2 = q < 1 ? -1.1 : q < 2 ? 1.1 : q < 3.4 ? .5 : q < 4.8 ? -.5 : 0; w1 += m1 * .62 * .02; w2 += m2 * .9 * .02; a1 += w1 * .02; a2 += w2 * .02; } ax.clear(); var e = on(x, y, L1, a1), h = on(e[0], e[1], L2, a1 + a2), arm_ = function (u, v, w) { c.save(); c.lineCap = 'round'; c.strokeStyle = light() ? '#94a3b8' : '#64748b'; c.lineWidth = w; c.beginPath(); c.moveTo(u[0], u[1]); c.lineTo(v[0], v[1]); c.stroke(); c.strokeStyle = light() ? '#e2e8f0' : '#94a3b8'; c.lineWidth = w * .4; c.stroke(); c.restore(); }; c.save(); c.fillStyle = light() ? '#475569' : '#334155'; c.beginPath(); c.roundRect(x - (p ? 44 : 58), y + (p ? 16 : 20), p ? 88 : 116, p ? 26 : 32, 6); c.fill(); c.restore(); ground(c, 20, W - 20, y + (p ? 42 : 52), K); arm_([x, y], e, p ? 26 : 34); arm_(e, h, p ? 20 : 26); c.save(); c.translate(h[0], h[1]); c.rotate(-(a1 + a2)); c.strokeStyle = K.INK; c.lineWidth = p ? 5 : 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(16, -12); c.lineTo(30, -8); c.moveTo(0, 0); c.lineTo(16, 12); c.lineTo(30, 8); c.stroke(); c.restore(); [[x, y, p ? 22 : 28], [e[0], e[1], p ? 17 : 22]].forEach(function (m, i) { weight(c, m[0], m[1], m[2], Q.t, 'M' + (i + 1), p ? 14 : 16); }); var m1 = t < 1.2 ? 1 : t < 2.4 ? -1 : t < 3.6 ? -.7 : t < 4.8 ? .7 : 0, m2 = t < 1 ? -1.1 : t < 2 ? 1.1 : t < 3.4 ? .5 : t < 4.8 ? -.5 : 0; if (m1) curl2(c, x, y, p ? 40 : 52, m1 > 0 ? 1 : -1, Q.t, (p ? 3 : 4) + 4 * Math.abs(m1), Math.PI * .95); if (m2) curl2(c, e[0], e[1], p ? 34 : 44, m2 > 0 ? 1 : -1, Q.t, (p ? 3 : 4) + 4 * Math.abs(m2), Math.PI * .8); var tx = W - 12; label(c, 'torque in', tx, p ? 24 : 30, { size: sz + 2, align: 'right', color: Q.t }); label(c, 'α = M / I', tx, p ? 54 : 68, { size: sz + 2, align: 'right' }); label(c, 'motion out', tx, p ? 84 : 106, { size: sz + 2, align: 'right', color: Q.d });
  }, 1.1);
});
/* the examples: 1 and 2 a block, 3 and 4 a segment, 5 and 6 the other way round */
var FW = { 1: [100, 10], 2: [250, 25], 3: [-66.67], 4: [-146.67] };
D.register('fwd', function (node, d) {
  var b = fig(node, 660, 620, 430, 420, false), ax = b.ax, q = +d.q;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21, T = 3.4, t = still() ? 1.1 : s % T, m = Math.max(0, t - .6); ax.clear(); if (q === 1 || q === 2 || q === 5) { var gy = H * .56, bw_ = p ? 86 : 124, bh = p ? 78 : 112, a = { 1: 10, 2: 25, 5: 17.6 }[q], x = (p ? 126 : 190) + Math.min(p ? 200 : 320, a * (p ? 2.0 : 3) * m * m), y = gy - bh / 2; ground(c, 8, W - 8, gy, K); boxB(c, x, gy - bh, bw_, bh, '#3f6ea8', q === 5 ? '23 kg' : '10 kg', sz); cgm(c, x + bw_ / 2, y + (p ? 24 : 32), p ? 7 : 9); if (q === 2) { [[150, -1], [100, 1]].forEach(function (f) { var L = f[0] * (p ? .56 : .82), yy = y + f[1] * (p ? 16 : 24); arrow(c, x - 4 - L, yy, x - 4, yy, { color: f[1] < 0 ? Q.f : Q.l, width: p ? 7 : 10 }); label(c, f[0] + ' N', x - 10 - L, yy + (f[1] < 0 ? -1 : 1) * (p ? 16 : 22), { size: sz - 1, color: f[1] < 0 ? Q.f : Q.l }); }); } else { var L = q === 5 ? (p ? 92 : 130) : (p ? 66 : 96); arrow(c, x - 4 - L, y, x - 4, y, { color: Q.f, width: p ? 8 : 12 }); label(c, q === 5 ? 'F = ?' : '100 N', x - 4 - L / 2, y - (p ? 20 : 28), { size: sz, align: 'center', color: Q.f }); } arrow(c, x + bw_ * .3, gy - bh - (p ? 18 : 24), x + bw_ * .3 + a * (p ? 3 : 4.4), gy - bh - (p ? 18 : 24), { color: Q.d, width: p ? 5 : 8 }); label(c, q === 5 ? 'a = 17.6 m/s²' : 'ax', x + bw_ * .3, gy - bh - (p ? 38 : 50), { size: sz, color: Q.d }); label(c, { 1: 'a = 100 / 10 = 10 m/s²', 2: 'a = 250 / 10 = 25 m/s²', 5: 'F = 23 (17.6) = 404.8 N' }[q], W / 2, H - (p ? 62 : 74), { size: sz + 7, align: 'center', color: q === 5 ? Q.f : Q.d }); label(c, { 1: 'force in, acceleration out', 2: 'both go through the centre of gravity: no rotation', 5: 'acceleration in, force out' }[q], W / 2, H - (p ? 26 : 30), { size: p ? 14 : 17, align: 'center', color: K.MUT }); }
    else if (q === 3 || q === 4) { var x = p ? 60 : 100, y = p ? 160 : 240, k = p ? 2900 : 4300, al = q === 3 ? 66.67 : 146.67, th = -Math.min(1.35, al * .0052 * m * m * 1.6), at = function (r) { return on(x, y, r * k, th); }; c.save(); c.globalAlpha = .22; steel(c, x - 8, y - 9, .1 * k + 20, 18, 5); c.restore(); c.save(); c.translate(x, y); c.rotate(-th); steel(c, -8, -10, .1 * k + 20, 20, 6); c.restore(); (q === 3 ? [[.1, 100, Q.f]] : [[.06, 200, Q.l], [.1, 100, Q.f]]).forEach(function (f) { var e = at(f[0]), n = [Math.sin(-th) * -1, -Math.cos(th)], A = f[1] * (p ? .5 : .7) + 20; n = [-Math.sin(th), -Math.cos(th)]; arrow(c, e[0] + n[0] * (A + 12), e[1] + n[1] * (A + 12), e[0] + n[0] * 12, e[1] + n[1] * 12, { color: f[2], width: p ? 7 : 10 }); label(c, f[1] + ' N', e[0] + n[0] * (A + (p ? 28 : 36)), e[1] + n[1] * (A + (p ? 28 : 36)), { size: sz, align: 'center', color: f[2] }); }); pinD(c, x, y, p ? 10 : 13); label(c, 'axis', x, y - (p ? 28 : 36), { size: sz - 2, align: 'center', color: K.MUT }); curl2(c, x, y, p ? 42 : 58, -1, Q.t, p ? 5 : 7, -.9); var yy = y + (p ? 74 : 96); if (th > -.1) { (q === 4 ? [.06, .1] : [.1]).forEach(function (r, i) { span(c, x, yy + i * (p ? 26 : 32), x + r * k, yy + i * (p ? 26 : 32), Q.d); label(c, fmt(r, r === .1 ? 1 : 2) + ' m', x + r * k + 8, yy + i * (p ? 26 : 32), { size: sz - 2, color: Q.d }); }); } label(c, q === 3 ? 'α = −(100 × 0.1) / 0.15 = −66.67 rad/s²' : 'α = −(10 + 12) / 0.15 = −146.67 rad/s²', W / 2, H - (p ? 62 : 74), { size: sz + (p ? 1 : 4), align: 'center', color: Q.d }); label(c, 'clockwise: negative', W / 2, H - (p ? 26 : 30), { size: p ? 15 : 18, align: 'center', color: K.MUT }); }
    else { /* the elbow */ var ph = still() ? .5 : .5 - .5 * Math.cos(s * 1.9), B = window.P3 && P3.body ? P3.body('arm', .35 + .4 * ph, { who: 'arjun' }) : null, S = p ? 560 : 760; if (B) { var e = B.j.elR, x = p ? 130 : 210, y = p ? 220 : 270; guy(c, 'arm', .35 + .4 * ph, x - e[0] * S, y + e[1] * S, S, { who: 'arjun', box: [e[0] - .16, e[1] - .30, e[0] + .46, e[1] + .34] }); pinD(c, x, y, p ? 9 : 12); curl2(c, x, y, p ? 60 : 84, 1, Q.t, p ? 7 : 10, .5); label(c, 'M', x + (p ? 66 : 92), y - (p ? 56 : 76), { size: sz + 8, color: Q.t }); } label(c, 'M = 0.18 (112) = 20.2 N·m', W / 2, H - (p ? 54 : 62), { size: sz + 6, align: 'center', color: Q.t }); label(c, 'acceleration in, moment out', W / 2, H - (p ? 22 : 24), { size: p ? 14 : 17, align: 'center', color: K.MUT }); }
  }, 1.1);
});

/* forward dynamics: a leg of two segments with a torque at the hip and at the knee, and both legs on a crank.
   The real equations of motion, integrated in time. Angles from the downward vertical, forwards is positive. */
var SIM = (function () {
  var g = 9.81;

  /* Winter's table, for the 55 kg subject of the recording.  Link 2 is the
     leg and foot together, which is a row of the same table. */
  var m1 = 5.500, l1 = 0.392, lc1 = 0.433 * l1, I1 = m1 * Math.pow(0.323 * l1, 2);
  var m2 = 3.355, l2 = 0.385, lc2 = 0.606 * l2, I2 = m2 * Math.pow(0.416 * l2, 2);

  /* A limb is not a frictionless linkage.  Each joint carries a passive
     stiffness toward a rest posture and a damper -- the passive joint
     moments a musculoskeletal model carries -- which is what stops a
     constant torque spinning the leg up for ever. */
  var KH = 10, BH = 3.5, R1 = 0.0;       /* hip:  N·m/rad, N·m·s, rad */
  var KK = 8, BK = 2.4, R2 = -0.30;      /* knee: rest is 17 deg of FLEXION */

  /* The joints also have ends. rel = f2 - f1 is positive when the shank is in front of the
     line of the thigh, which at the knee would be hyperextension. */
  var FLEX_MAX = 2.44;                   /* about 140 degrees */
  var HIP_MIN = -0.52, HIP_MAX = 2.09;   /* 30 deg behind, 120 in front */

  function hard(over, rate) { return -2600 * over - 50 * rate; }

  function kneeStop(rel, dw) {
    if (rel > 0) return hard(rel, dw);                    /* no hyperextension */
    if (rel + FLEX_MAX < 0) return hard(rel + FLEX_MAX, dw);  /* folded up */
    return 0;
  }
  function hipStop(f1, w1) {
    if (f1 > HIP_MAX) return hard(f1 - HIP_MAX, w1);
    if (f1 < HIP_MIN) return hard(f1 - HIP_MIN, w1);
    return 0;
  }

  /* -------------------------------------------------------- the bicycle */
  var CRANK = 0.170;                     /* crank length, m */
  var BB = [0.120, 0.570];               /* bottom bracket, from the hip */
  var KP = 12000, CP = 120;              /* foot-on-pedal bushing, N/m, N·s/m */
  var ICR = 3.0;                         /* crank + flywheel, kg·m² */

  function ankle(f1, f2) {
    return [Math.sin(f1) * l1 + Math.sin(f2) * l2,
            Math.cos(f1) * l1 + Math.cos(f2) * l2];
  }
  function knee(f1) { return [Math.sin(f1) * l1, Math.cos(f1) * l1]; }
  function pedal(cr) {
    return [BB[0] + Math.sin(cr) * CRANK, BB[1] + Math.cos(cr) * CRANK];
  }

  /* one leg's accelerations, and the torque it puts into the crank */
  function limb(q, th, tk, cr, cw, onPedal) {
    var f1 = q[0], f2 = q[1], w1 = q[2], w2 = q[3];
    var F = [0, 0], Qc = 0, Q1 = 0, Q2 = 0;
    if (onPedal) {
      var a = ankle(f1, f2), p = pedal(cr);
      var av = [Math.cos(f1) * l1 * w1 + Math.cos(f2) * l2 * w2,
                -Math.sin(f1) * l1 * w1 - Math.sin(f2) * l2 * w2];
      var pv = [Math.cos(cr) * CRANK * cw, -Math.sin(cr) * CRANK * cw];
      F = [-KP * (a[0] - p[0]) - CP * (av[0] - pv[0]),
           -KP * (a[1] - p[1]) - CP * (av[1] - pv[1])];
      Qc = (-F[0]) * Math.cos(cr) * CRANK + F[1] * Math.sin(cr) * CRANK;
      Q1 = F[0] * Math.cos(f1) * l1 - F[1] * Math.sin(f1) * l1;
      Q2 = F[0] * Math.cos(f2) * l2 - F[1] * Math.sin(f2) * l2;
    }
    var d = f1 - f2, cd = Math.cos(d), sd = Math.sin(d);
    var rel = f2 - f1, dw = w2 - w1;
    var M11 = I1 + m1 * lc1 * lc1 + m2 * l1 * l1;
    var M12 = m2 * l1 * lc2 * cd;
    var M22 = I2 + m2 * lc2 * lc2;
    var C1 = m2 * l1 * lc2 * sd * w2 * w2;
    var C2 = -m2 * l1 * lc2 * sd * w1 * w1;
    var G1 = (m1 * lc1 + m2 * l1) * g * Math.sin(f1);
    var G2 = m2 * lc2 * g * Math.sin(f2);
    var TH = th - KH * (f1 - R1) - BH * w1 + hipStop(f1, w1);
    var TK = tk - KK * (rel - R2) - BK * dw + kneeStop(rel, dw);
    var b1 = (TH - TK) + Q1 - C1 - G1, b2 = TK + Q2 - C2 - G2;
    var det = M11 * M22 - M12 * M12;
    return { a: [(b1 * M22 - M12 * b2) / det, (M11 * b2 - M12 * b1) / det],
             Qc: Qc, F: F };
  }

  /* the muscle pattern: a sinusoid locked to the crank, not to the clock */
  var PH_HIP = Math.PI, PH_KNEE = 330 * Math.PI / 180;
  function drive(S, side) {
    var c = S.cr + (side ? Math.PI : 0) + S.tim;
    return [0.9 * S.eff * Math.sin(c + PH_HIP),
            0.6 * S.eff * Math.sin(c + PH_KNEE)];
  }

  function deriv(S) {
    if (S.mode !== 'cycle') {
      var L0 = limb([S.f1, S.f2, S.w1, S.w2], S.th, S.tk, 0, 0, false);
      return { near: L0.a, far: [0, 0], acr: 0, F: [0, 0] };
    }
    var dn = drive(S, 0), df = drive(S, 1);
    var L = limb([S.f1, S.f2, S.w1, S.w2], dn[0], dn[1], S.cr, S.cw, true);
    var R = limb([S.g1, S.g2, S.v1, S.v2], df[0], df[1],
                 S.cr + Math.PI, S.cw, true);
    return { near: L.a, far: R.a, acr: (L.Qc + R.Qc - S.res * S.cw) / ICR,
             F: L.F };
  }

  /* midpoint: good enough at 2 ms and it keeps the stops stable */
  var KEYS = ['f1', 'f2', 'w1', 'w2', 'g1', 'g2', 'v1', 'v2', 'cr', 'cw'];
  function rates(S, d) {
    return [S.w1, S.w2, d.near[0], d.near[1],
            S.v1, S.v2, d.far[0], d.far[1], S.cw, d.acr];
  }
  function step(S, dt) {
    var r1 = rates(S, deriv(S)), h = {}, i;
    for (i = 0; i < KEYS.length; i++) h[KEYS[i]] = S[KEYS[i]] + r1[i] * dt / 2;
    h.mode = S.mode; h.th = S.th; h.tk = S.tk;
    h.eff = S.eff; h.tim = S.tim; h.res = S.res;
    var d2 = deriv(h), r2 = rates(h, d2);
    for (i = 0; i < KEYS.length; i++) S[KEYS[i]] += r2[i] * dt;
    S.t += dt;
    S.pedalF = Math.hypot(d2.F[0], d2.F[1]);
    return S;
  }

  /* put a leg on a pedal: the elbow-down solution, which is the only one a
     knee can do */
  function place(cr) {
    var p = pedal(cr), d = Math.min(Math.hypot(p[0], p[1]), l1 + l2 - 1e-4);
    var cl = function (v) { return Math.max(-1, Math.min(1, v)); };
    var k = Math.acos(cl((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)));
    var base = Math.atan2(p[0], p[1]);
    var a1 = base + Math.acos(cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    return [a1, a1 - (Math.PI - k)];
  }

  function fresh(mode) {
    var S = { mode: mode, t: 0, th: 0, tk: 0, eff: 65, tim: 0, res: 4.0,
              pedalF: 0 };
    if (mode === 'cycle') {
      S.cr = Math.PI; S.cw = -45 * 2 * Math.PI / 60;   /* a push to start */
      var n = place(S.cr), f = place(S.cr + Math.PI);
      S.f1 = n[0]; S.f2 = n[1]; S.g1 = f[0]; S.g2 = f[1];
    } else {
      S.cr = 0; S.cw = 0;
      S.f1 = 0.35; S.f2 = 0.05; S.g1 = 0; S.g2 = 0;
    }
    S.w1 = S.w2 = S.v1 = S.v2 = 0;
    return S;
  }

  return { step: step, fresh: fresh, ankle: ankle, knee: knee, pedal: pedal,
           place: place, drive: drive,
           L1: l1, L2: l2, CRANK: CRANK, BB: BB, ICR: ICR,
           FLEX_MAX: FLEX_MAX, HIP_MIN: HIP_MIN, HIP_MAX: HIP_MAX };
})();

/* somebody whose legs have the angles of the model: f1 thigh, f2 leg, from the downward vertical, forwards positive */
function legAdd(B0, side, f1, f2, flat) { var h = B0.v['hip' + side], k = B0.v['knee' + side], a = B0.v['ank' + side], g1 = Math.atan2(k[0] - h[0], h[2] - k[2]), g2 = Math.atan2(a[0] - k[0], k[2] - a[2]), s = side.toLowerCase(), d1 = -(f1 - g1), d2 = -(f2 - g2); return [{ b: 'thigh_' + s, ax: [0, 1, 0], a: d1 }, { b: 'calf_' + s, ax: [0, 1, 0], a: d2 - d1 }].concat(flat ? [{ b: 'foot_' + s, ax: [0, 1, 0], a: -d2 }] : []); }
D.register('sim', function (node) {
  var b = fig(node, 1180, 470, 430, 720), ax = b.ax, mode = 'hang', S, raf, t0 = 0, last = 0, acc = 0, th = 45, tk = 0, eff = 65, tim = 0, H1 = [], who_ = 'raven';
  function reset() { S = SIM.fresh(mode === 'cycle' ? 'cycle' : 'hang'); S.th = th; S.tk = tk; S.eff = eff; S.tim = tim * DEG; H1 = []; }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, cyc = mode === 'cycle'; ax.clear(); var B0 = window.P3 && P3.body ? P3.body('stand', 0, { who: who_ }) : null, k = p ? 208 : 262; if (!B0) return; var L = Math.hypot(B0.j.kneeR[0] - B0.j.hipR[0], B0.j.kneeR[1] - B0.j.hipR[1]), sc = k / .392 * L * .392 / L, U = k * .392 / L / .392, Sp = k * (.392 / L); /* one metre of the model is k pixels, the body is drawn so that its thigh fits */ Sp = .392 * k / L; var hx = p ? (cyc ? 150 : 190) : (cyc ? 200 : 240), hy = p ? (cyc ? 178 : 190) : (cyc ? 206 : 220), M = function (q) { return [hx + q[0] * k, hy + q[1] * k]; }, ad = legAdd(B0, 'R', S.f1, S.f2, cyc), OF = [.115 * k, .098 * k];
    if (cyc) { var bb = M(SIM.BB); bb = [bb[0] + OF[0], bb[1] + OF[1]]; var g_ = light() ? '#94a3b8' : '#64748b'; ad = ad.concat(legAdd(B0, 'L', S.g1, S.g2, true)); ad = ad.concat([{ b: 'spine_01', ax: [0, 1, 0], a: .28 }, { b: 'spine_02', ax: [0, 1, 0], a: .22 }, { b: 'spine_03', ax: [0, 1, 0], a: .14 }, { b: 'upperarm_r', ax: [0, 1, 0], a: -1.35 }, { b: 'upperarm_l', ax: [0, 1, 0], a: -1.35 }, { b: 'lowerarm_r', ax: [0, 1, 0], a: -.10 }, { b: 'lowerarm_l', ax: [0, 1, 0], a: -.10 }, { b: 'neck_01', ax: [0, 1, 0], a: -.45 }]); var gy = bb[1] + (p ? 56 : 70), Bh = P3.body('stand', 0, { who: who_, add: ad }), hb = [hx + (Bh.j.wrR[0] - B0.j.hipR[0]) * Sp + .06 * k, hy - (Bh.j.wrR[1] - B0.j.hipR[1]) * Sp + .05 * k]; ground(c, 8, p ? W - 8 : 520, gy, K); c.save(); c.lineCap = 'round'; c.strokeStyle = g_; c.lineWidth = p ? 7 : 9; c.beginPath(); c.moveTo(hx - .04 * k, hy + .06 * k); c.lineTo(bb[0], bb[1]); c.lineTo(hb[0] + .05 * k, hb[1] + .05 * k); c.lineTo(hb[0] - .03 * k, hb[1] + .015 * k); c.moveTo(bb[0], bb[1]); c.lineTo(bb[0] - .22 * k, gy - 5); c.moveTo(bb[0], bb[1]); c.lineTo(bb[0] + .42 * k, gy - 5); c.stroke(); c.fillStyle = K.INK; c.beginPath(); c.ellipse(hx - .05 * k, hy + .075 * k, .13 * k, .028 * k, 0, 0, 7); c.fill(); c.strokeStyle = K.GRID; c.lineWidth = 2; c.beginPath(); c.arc(bb[0], bb[1], SIM.CRANK * k, 0, 7); c.stroke(); c.restore(); var pd = M(SIM.pedal(S.cr + Math.PI)); pd = [pd[0] + OF[0], pd[1] + OF[1]]; line(c, [bb, pd], g_, p ? 5 : 7); c.fillStyle = g_; c.fillRect(pd[0] - 16, pd[1] - 3, 32, 7); }
    else { var a = B0.j.ankL; ground(c, 8, p ? W - 8 : 480, hy + (B0.j.hipR[1]) * Sp + (0), K); }
    guy(c, 'stand', 0, hx - B0.j.hipR[0] * Sp, hy + B0.j.hipR[1] * Sp, Sp, { who: who_, add: ad }); var kn = M(SIM.knee(S.f1)), an = M(SIM.ankle(S.f1, S.f2)); c.save(); c.lineCap = 'round'; line(c, [[hx, hy], kn, an], tint(K.INK === '#fff' ? '#ffffff' : Q.l, .9), p ? 3 : 4); c.restore(); if (cyc) { var p1 = M(SIM.pedal(S.cr)); p1 = [p1[0] + OF[0], p1[1] + OF[1]]; line(c, [bb, p1], K.INK, p ? 5 : 7); c.fillStyle = K.INK; c.fillRect(p1[0] - 16, p1[1] - 3, 32, 7); pinD(c, bb[0], bb[1], p ? 6 : 8); } pinD(c, hx, hy, p ? 7 : 9); pinD(c, kn[0], kn[1], p ? 6 : 8); var dr = cyc ? SIM.drive(S, 0) : [th, tk]; [[[hx, hy], dr[0], Q.f], [kn, dr[1], Q.m]].forEach(function (z) { if (Math.abs(z[1]) < 2) return; curl2(c, z[0][0], z[0][1], p ? 28 : 38, z[1] > 0 ? 1 : -1, z[2], (p ? 2 : 3) + Math.min(7, Math.abs(z[1]) / 9), Math.PI * .1); });
    var tx = p ? 14 : 580, ty = p ? 432 : 26, rpm = Math.abs(S.cw * 60 / TAU); if (cyc) { label(c, 'the crank turns at ' + d0(rpm) + ' per minute', tx, ty, { size: sz + 4, color: rpm < 12 ? Q.f : Q.m }); label(c, rpm < 12 ? 'wrong timing: the same muscles do nothing' : 'the muscles push at the right place', tx, ty + (p ? 24 : 34), { size: p ? 14.5 : 18, color: K.MUT }); } else { label(c, 'hip ' + d0(th) + ' N·m,  knee ' + d0(tk) + ' N·m', tx, ty, { size: sz + 4 }); label(c, 'nobody told the leg where to go', tx, ty + (p ? 24 : 34), { size: p ? 14.5 : 18, color: K.MUT }); } part(ax, p ? 46 : 630, p ? 486 : 116, W - 14, H - (p ? 48 : 52), 0, 6, -140, 140); ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [-100, -50, 0, 50, 100], xlabel: 'Time (s)' }); var tt = S.t, off = Math.max(0, tt - 6); [[1, Q.f, 'hip angle (°)'], [2, Q.m, 'knee bend (°)']].forEach(function (r, j) { ax.poly(H1.filter(function (q) { return q[0] >= off; }).map(function (q) { return [q[0] - off, Math.max(-140, Math.min(140, q[r[0]]))]; }), { color: r[1], width: p ? 4 : 5 }); if (!p) label(c, r[2], 630 + j * 170, 96, { size: 17, color: r[1] }); if (p) label(c, r[2], ax.X(.2) + j * 150, ax.Y(122), { size: 14, color: r[1], plate: true }); });
  }
  var c1 = el('div'), c2 = el('div'); c1.style.cssText = 'display:grid;gap:12px;width:100%'; c2.style.cssText = 'gap:12px;width:100%'; b.ctl.appendChild(c1); b.ctl.appendChild(c2); slider(c1, 'Torque at the hip', -60, 90, 5, 45, function (v) { return d0(v) + ' N·m'; }, function (v) { th = v; S.th = v; }); slider(c1, 'Torque at the knee', -40, 60, 5, 0, function (v) { return d0(v) + ' N·m'; }, function (v) { tk = v; S.tk = v; }); slider(c2, 'Effort', 20, 100, 5, 65, function (v) { return d0(v) + ' %'; }, function (v) { eff = v; S.eff = v; }); slider(c2, 'Timing of the muscles', -90, 90, 5, 0, function (v) { return d0(v) + '°'; }, function (v) { tim = v; S.tim = v * DEG; }); c2.style.display = 'none';
  keepOut(seg(ctlRow(b.ctl), [['hang', 'A leg'], ['cycle', 'On a bicycle']], 'hang', function (v) { mode = v; c1.style.display = v === 'hang' ? 'grid' : 'none'; c2.style.display = v === 'cycle' ? 'grid' : 'none'; reset(); draw(); }));
  function adv(dt) { acc += Math.min(.08, dt); while (acc > .001) { SIM.step(S, .001); acc -= .001; if (!H1.length || S.t - H1[H1.length - 1][0] > .02) H1.push([S.t, S.f1 / DEG, (S.f1 - S.f2) / DEG]); if (H1.length > 700) H1.splice(0, 200); } }
  function loop(ts) { if (!last) last = ts; adv((ts - last) / 1000); last = ts; if (mode === 'hang' && S.t > 7) reset(); draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); reset(); last = 0; if (still()) { for (var i = 0; i < 40; i++) adv(.05); draw(); return; } raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); reset(); for (var i = 0; i < 40; i++) adv(.05); draw(); }; node._draw = draw; node._stop();
});

/* ============================================================
   ONE SEGMENT, CUT FREE
   ============================================================ */
/* the foot from the ankle A to the ball of the toes D, drawn as a shoe */
function footS(c, A, D_, al) { var L = Math.hypot(D_[0] - A[0], D_[1] - A[1]), k = L / .1701, r = Math.atan2(D_[1] - A[1], D_[0] - A[0]) - Math.atan2(.07, .155), g; c.save(); c.globalAlpha *= al == null ? 1 : al; c.translate(A[0], A[1]); c.rotate(r); c.scale(k, k); g = c.createLinearGradient(0, -.03, 0, .10); g.addColorStop(0, light() ? '#8fa0b5' : '#7f92ab'); g.addColorStop(1, light() ? '#5b6b80' : '#4b5c74'); c.fillStyle = light() ? '#d9a27b' : '#b98058'; c.beginPath(); c.moveTo(-.036, -.075); c.lineTo(.036, -.068); c.lineTo(.046, .0); c.lineTo(-.044, .0); c.closePath(); c.fill(); c.fillStyle = g; c.beginPath(); c.moveTo(-.045, -.022); c.quadraticCurveTo(-.082, .035, -.070, .078); c.lineTo(.20, .078); c.quadraticCurveTo(.232, .070, .214, .044); c.bezierCurveTo(.17, .020, .11, .008, .055, -.030); c.quadraticCurveTo(.005, -.012, -.045, -.022); c.fill(); c.fillStyle = light() ? '#e8edf3' : '#cbd5e1'; c.beginPath(); c.roundRect(-.073, .076, .296, .016, .006); c.fill(); c.restore(); }
/* one segment of the measured walker's right leg in 3D, cut at the joints and laid between two points; without 3D the drawn one */
function seg3(c, w, P, E, al) {
  var B = PON && window.P3 && P3.body && !P3.wait ? P3.body('stand', 0, { who: 'mei' }) : null; if (!B || !P3.blit) return false; var J = B.j, a = w === 'thigh' ? J.hipR : w === 'leg' ? J.kneeR : J.ankR, e = w === 'thigh' ? J.kneeR : w === 'leg' ? J.ankR : [a[0] + .150, a[1] - .058], L = Math.hypot(e[0] - a[0], e[1] - a[1]), S = Math.hypot(E[0] - P[0], E[1] - P[1]) / L, rot = Math.atan2(P[1] - E[1], E[0] - P[0]) - Math.atan2(e[1] - a[1], e[0] - a[0]), b = w === 'foot' ? [a[0] - .11, a[1] - .125, a[0] + .24, a[1] + .045] : [Math.min(a[0], e[0]) - .15, e[1] + (w === 'leg' ? .038 : -.02), Math.max(a[0], e[0]) + .15, a[1] + (w === 'leg' ? .03 : .05)], ok; c.save(); c.imageSmoothingQuality = 'high'; if (al != null) c.globalAlpha *= al; c.translate(P[0], P[1]); c.rotate(-rot); c.beginPath(); c.rect((b[0] - a[0]) * S, -(b[3] - a[1]) * S, (b[2] - b[0]) * S, (b[3] - b[1]) * S); c.clip(); ok = P3.blit(c, 'stand', 0, (b[0] - a[0]) * S, -(b[3] - a[1]) * S, (b[2] - b[0]) * S, (b[3] - b[1]) * S, b[0], b[3], S, { who: 'mei', part: w === 'thigh' ? 'leg' : 'low', prop: 0 }); c.restore(); return ok;
}
function segS(c, w, A, D_, al) { if (seg3(c, w, A, D_, al)) return; var L = Math.hypot(D_[0] - A[0], D_[1] - A[1]); if (w === 'foot') footS(c, A, D_, al); else if (w === 'leg') limbA(c, A, D_, L * .150, L * .085, al); else limbA(c, A, D_, L * .20, L * .14, al); }
/* the straight line of the diagram, with a square at each end */
function barS(c, A, D_, G_, w) { var K = C(); c.save(); c.lineCap = 'butt'; line(c, [A, D_], K.INK, w); c.fillStyle = K.INK; [A, D_].forEach(function (q) { c.fillRect(q[0] - w * 1.1, q[1] - w * 1.1, w * 2.2, w * 2.2); }); c.fillStyle = QT().l; c.beginPath(); c.arc(G_[0], G_[1], w * 1.35, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.restore(); }
/* what stands at which end: key: [end, x, y, colour, name, name in the leg] */
var FA = { Fxp: ['P', 1, 0, 'f'], Fyp: ['P', 0, 1, 'f'], Fxd: ['D', 1, 0, 'l'], Fyd: ['D', 0, 1, 'l'], mg: ['C', 0, -1, 'm'], max: ['C', 1, 0, 'd'], may: ['C', 0, 1, 'd'], Mp: ['P', 1, 0, 't'], Md: ['D', 1, 0, 't'] };
var NM = { gen: { Fxp: ['F', 'x-proximal'], Fyp: ['F', 'y-proximal'], Fxd: ['F', 'x-distal'], Fyd: ['F', 'y-distal'], mg: ['mg'], max: ['m a', 'x'], may: ['m a', 'y'] }, foot: { Fxp: ['F', 'ankle-x'], Fyp: ['F', 'ankle-y'], Fxd: ['GRF', 'x'], Fyd: ['GRF', 'y'], mg: ['mg'], max: ['m a', 'x'], may: ['m a', 'y'], Mp: ['M', 'ankle'] }, leg: { Fxp: ['F', 'knee-x'], Fyp: ['F', 'knee-y'], Fxd: ['F', 'ankle-x'], Fyd: ['F', 'ankle-y'], mg: ['mg'], max: ['m a', 'x'], may: ['m a', 'y'], Mp: ['M', 'knee'], Md: ['M', 'ankle'] } };
var SQ = {
  gen: { s: 'foot', n: 'gen', k: [['Fxp', 'at the proximal end: normally the unknown force'], ['Fyp', 'at the proximal end: normally the unknown force'], ['Fxd', 'at the distal end: the ground reaction force'], ['Fyd', 'at the distal end: the ground reaction force'], ['mg', 'the weight, at the centre of gravity, down'], ['max', 'mass times acceleration, across'], ['may', 'mass times acceleration, up']] },
  spec: { s: 'foot', n: 'foot', k: [['Fxp', 'the force at the ankle, across'], ['Fyp', 'the force at the ankle, up'], ['Fxd', 'the ground reaction force, across'], ['Fyd', 'the ground reaction force, up'], ['mg', 'the weight of the foot'], ['max', 'mass times acceleration, across'], ['may', 'mass times acceleration, up']] },
  mom: { s: 'foot', n: 'foot', th: 1, k: [['Mp', 'the moment at the ankle itself'], ['Fxp', 'the ankle force, across: times dP sinθ'], ['Fyp', 'the ankle force, up: times dP cosθ'], ['Fxd', 'the ground force, across: times dD sinθ'], ['Fyd', 'the ground force, up: times dD cosθ']] },
  arms: { s: 'foot', n: 'foot', arm: 1, k: [['Fxp', 'a horizontal force has a vertical arm: dP sinθ'], ['Fyp', 'a vertical force has a horizontal arm: dP cosθ'], ['Fxd', 'a horizontal force has a vertical arm: dD sinθ'], ['Fyd', 'a vertical force has a horizontal arm: dD cosθ']] },
  lgen: { s: 'leg', n: 'gen', k: [['Fxp', 'at the knee: unknown'], ['Fyp', 'at the knee: unknown'], ['Fxd', 'at the ankle: found on the foot, and turned round'], ['Fyd', 'at the ankle: found on the foot, and turned round'], ['mg', 'the weight of the leg'], ['max', 'mass times acceleration, across'], ['may', 'mass times acceleration, up']] },
  lspec: { s: 'leg', n: 'leg', k: [['Fxp', 'the force at the knee, across'], ['Fyp', 'the force at the knee, up'], ['Fxd', 'the ankle reaction force: the other way round now'], ['Fyd', 'the ankle reaction force: the other way round now'], ['mg', 'the weight of the leg']] },
  lmom: { s: 'leg', n: 'leg', k: [['Mp', 'the moment at the knee: the one we want'], ['Fxp', 'the knee force about the CofG'], ['Fyp', 'the knee force about the CofG'], ['Fxd', 'the ankle force about the CofG'], ['Fyd', 'the ankle force about the CofG'], ['Md', 'the ankle moment, turned round: that is the minus sign']] },
  f38: { s: 'foot', n: 'foot', swing: 1, v: { Fxp: '10.52 N', Fyp: '3.70 N', mg: '11.38 N', max: '10.52 N', may: '−7.68 N' }, k: [['max', '1.16 × 9.07 = 10.52 N'], ['Fxp', 'no ground force, so the ankle makes all of it: 10.52 N'], ['may', '1.16 × (−6.62) = −7.68 N: the foot accelerates down'], ['mg', '1.16 × 9.81 = 11.38 N'], ['Fyp', '−7.68 + 11.38 = 3.70 N']] },
  f39: { s: 'foot', n: 'foot', swing: 1, arm: 1, av: ['0.02 m', '0.01 m'], k: [['Fxp', 'dP sinθ = 0.01 m goes with the horizontal force'], ['Fyp', 'dP cosθ = 0.02 m goes with the vertical force'], ['Mp', 'the unknown'], ['Fxd', 'no ground reaction force in swing: these two terms are zero']] },
  f40: { s: 'foot', n: 'foot', swing: 1, arm: 1, av: ['0.02 m', '0.01 m'], v: { Fxp: '10.52 N', Fyp: '3.70 N', Mp: '0.39 N·m' }, k: [['Fxp', '10.52 × 0.01 = 0.105 N·m, turns the foot clockwise'], ['Fyp', '3.70 × 0.02 = 0.074 N·m, turns the foot clockwise'], ['Ia', 'I α = 0.00995 × 21.63 = 0.215 N·m, counterclockwise'], ['Mp', '0.105 + 0.074 + 0.215 = 0.39 N·m']] },
  g41: { s: 'leg', n: 'leg', v: { Fxp: '10.41 N', Fyp: '24.53 N', Fxd: '10.52 N', Fyd: '3.70 N', mg: '36.49 N' }, k: [['Fxd', 'from the foot, turned round: 10.52 N'], ['Fxp', '10.52 + 3.72 × (−0.03) = 10.41 N'], ['Fyd', 'from the foot, turned round: 3.70 N'], ['mg', '3.72 × 9.81 = 36.49 N'], ['Fyp', '−15.66 + 3.70 + 36.49 = 24.53 N']] },
  g42: { s: 'leg', n: 'leg', arm: 1, end: 'P', av: ['0.142 m', '0.129 m'], v: { Fxp: '10.41 N', Fyp: '24.53 N' }, k: [['Fxp', '−(10.41)(0.129) = −1.34 N·m, clockwise'], ['Fyp', '(24.53)(0.142) = 3.48 N·m, counterclockwise']] },
  g43: { s: 'leg', n: 'leg', arm: 1, end: 'D', av: ['0.185 m', '0.169 m'], v: { Fxd: '10.52 N', Fyd: '3.70 N' }, k: [['Fxd', '−(10.52)(0.169) = −1.78 N·m, clockwise'], ['Fyd', '(3.70)(0.185) = 0.68 N·m, counterclockwise']] },
  g44: { s: 'leg', n: 'leg', v: { Mp: '1.71 N·m', Md: '0.39 N·m' }, k: [['Ia', 'I α = 0.0642 × 36.9 = 2.37 N·m'], ['FP', 'the knee force: 2.14 N·m, so −2.14'], ['FD', 'the ankle force: −1.09 N·m, so +1.09'], ['Md', 'the ankle moment, turned round: +0.39 N·m'], ['Mp', '2.37 − 2.14 + 1.09 + 0.39 = 1.71 N·m']] }
};
D.register('segf', function (node, d) {
  var b = fig(node, 660, 640, 430, 560, false), ax = b.ax, q = SQ[d.q], T = 2.2, N = q.k.length, forced = null, cur = null, sec = null, tm = 0;
  function light_(key) { if (!sec) { sec = node.closest && node.closest('section'); if (sec) Array.prototype.forEach.call(sec.querySelectorAll('.hv'), function (e) { var k = e.getAttribute('data-hi'); e.addEventListener('pointerenter', function () { forced = k; draw(tm); }); e.addEventListener('pointerleave', function () { forced = null; draw(tm); }); }); } if (sec && key !== cur) { Array.prototype.forEach.call(sec.querySelectorAll('.hv'), function (e) { e.classList.toggle('on', e.getAttribute('data-hi') === key); }); } cur = key; }
  function draw(s) {
    tm = s; var e_ = q.end === 'P', c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, i = still() ? -1 : Math.floor(s / T) % (N + 1) - 1, hk = forced || (i >= 0 ? q.k[i][0] : null), foot = q.s === 'foot', cap = null; q.k.forEach(function (k) { if (k[0] === hk) cap = k[1]; }); var yk = H - (p ? 78 : 84), P = foot ? [W * .28, yk * .32] : [W * .59, yk * (q.end === 'D' ? .16 : .29)], E = foot ? [W * .28 + (p ? 172 : 262), yk * .32 + (p ? 132 : 200)] : [W * .37, yk * (q.end === 'P' ? .84 : .74)], f = foot ? .5 : .433, G_ = [P[0] + (E[0] - P[0]) * f, P[1] + (E[1] - P[1]) * f], pt = { P: P, D: E, C: G_ }, A = p ? 62 : 86, w = p ? 5 : 7; ax.clear(); segS(c, q.s, P, E, .38); if (!foot) segS(c, 'foot', E, [E[0] + (p ? 66 : 96), E[1] + (p ? 30 : 44)], .16); barS(c, P, E, G_, p ? 5 : 7); if (!(q.arm && foot && (p || !q.av))) label(c, 'CofG', G_[0] + (q.arm ? (foot ? 0 : e_ ? -(p ? 12 : 16) : (p ? 14 : 18)) : foot ? -(p ? 10 : 14) : (p ? 14 : 20)), G_[1] + (q.arm ? (foot ? -26 : e_ ? -6 : (p ? 20 : 24)) : (p ? 20 : 26)), { size: p ? 14 : 15, align: q.arm ? (e_ ? 'right' : 'left') : foot ? 'right' : 'left', color: Q.l }); label(c, foot ? 'ankle' : 'knee', P[0] + (foot ? -(p ? 12 : 16) : (p ? 26 : 36)), P[1] + (foot ? (p ? 20 : 26) : (p ? 22 : 28)), { size: p ? 14 : 15, align: foot ? 'right' : 'left', color: ink3() }); label(c, foot ? (q.swing ? 'toes' : 'on the ground') : 'ankle', E[0] + (foot ? 0 : (p ? 62 : 92)), E[1] + (foot ? (p ? 48 : 66) : -(p ? 6 : 8)), { size: p ? 14 : 15, align: foot ? 'center' : 'left', color: ink3() });
    var keys = Object.keys(NM[q.n]).filter(function (k) { if (q.swing && /d$/.test(k) && k !== 'mg') return false; if (d.q === 'gen' || d.q === 'spec' || d.q === 'lgen' || d.q === 'f38') return k !== 'Mp' && k !== 'Md'; if (d.q === 'g41' || d.q === 'lspec') return !/^M|^ma/.test(k); if (q.end) return q.end === 'P' ? /F.p/.test(k) : /F.d/.test(k); return !/^ma/.test(k) && !(q.arm && k === 'mg') && !(d.q === 'mom' && k === 'mg') && !(q.arm && !q.v && !q.swing && /^M/.test(k)); });
    if (q.th || q.arm) { if (foot && !q.av) { line(c, [[E[0] - (p ? 120 : 170), E[1]], [E[0], E[1]]], K.MUT, 1.6, [5, 5]); bow(c, E[0], E[1], p ? 50 : 70, Math.PI, Math.PI - Math.atan2(E[1] - P[1], E[0] - P[0]), K.MUT, 2, false); label(c, 'θ', E[0] - (p ? 62 : 86), E[1] - (p ? 14 : 19), { size: sz + 2 }); subt(c, ['d', 'P'], (P[0] + G_[0]) / 2 + (p ? 12 : 16), (P[1] + G_[1]) / 2 - (p ? 14 : 18), { size: sz + 2, color: Q.d }); subt(c, ['d', 'D'], (E[0] + G_[0]) / 2 + (p ? 12 : 16), (E[1] + G_[1]) / 2 - (p ? 14 : 18), { size: sz + 2, color: Q.d }); } }
    if (q.arm) { (q.end ? [q.end] : foot && q.swing ? ['P'] : ['P', 'D']).forEach(function (e) { var o = pt[e], k = e === 'P' ? 'p' : 'd', hx = hk === 'Fy' + k, vx = hk === 'Fx' + k; line(c, [G_, [o[0], G_[1]]], hx ? Q.d : tint(Q.d, .45), hx ? 7 : 3, hx ? null : [6, 5]); line(c, [[o[0], G_[1]], o], vx ? Q.d : tint(Q.d, .45), vx ? 7 : 3, vx ? null : [6, 5]); var a = q.av || (e === 'P' ? ['dP cosθ', 'dP sinθ'] : ['dD cosθ', 'dD sinθ']); label(c, a[0], (G_[0] + o[0]) / 2, G_[1] + (e === 'P' && foot || e === 'D' && !foot ? 1 : -1) * (foot ? 1 : e === 'P' ? -1 : 1) * (p ? 15 : 19) * (foot && e === 'D' ? 1 : 1), { size: p ? 14 : 16, align: 'center', color: Q.d, plate: true }); label(c, a[1], o[0] + (o[0] < G_[0] ? -1 : 1) * 8, (G_[1] + o[1]) / 2 + (e === 'P' ? (p ? 6 : 8) : 0), { size: p ? 14 : 16, align: o[0] < G_[0] ? 'right' : 'left', color: Q.d, plate: true }); }); }
    keys.forEach(function (k) { var a = FA[k], o = pt[a[0]], sg = (!foot && a[0] === 'D') ? -1 : 1, on_ = hk == null || hk === k || hk === 'FP' && /F.p/.test(k) || hk === 'FD' && /F.d/.test(k), nm = NM[q.n][k], v = q.v && q.v[k], col = Q[a[3]]; c.save(); c.globalAlpha = on_ ? 1 : .26; if (/^M/.test(k)) { curl2(c, o[0], o[1], p ? 34 : 46, sg, col, on_ && hk ? w + 2 : w, k === 'Mp' ? Math.PI * .75 : Math.PI * 1.1); subt(c, nm, o[0] - (p ? 44 : 60), o[1] - (p ? 30 : 40) * (k === 'Mp' ? 1 : -1), { size: sz + 1, align: 'right', color: col }); if (v) label(c, v, o[0] - (p ? 44 : 60), o[1] - (p ? 30 : 40) * (k === 'Mp' ? 1 : -1) + (p ? 20 : 25), { size: sz, align: 'right', color: K.INK }); } else { var y_ = a[2] * sg * (k === 'may' && q.swing ? -1 : 1), x_ = a[1] * sg, L = A * (/^ma/.test(k) && foot && !q.swing ? .52 : k === 'may' && !q.swing ? .55 : k === 'mg' || /^ma/.test(k) ? .8 : 1), s0 = p ? 8 : 11, o1 = [o[0] + x_ * s0, o[1] - y_ * s0], dn = q.swing && foot && (k === 'may' || k === 'mg'); /* m a acts at the centre of gravity, like the weight; when both point down the shorter one lies on the longer one */ if (dn) L = A * (k === 'mg' ? 1.05 : 1.05 * 7.68 / 11.38); if (/^ma/.test(k)) c.setLineDash([7, 6]); if (dn && k === 'mg' && hk !== 'mg') c.globalAlpha *= .5; arrow(c, o1[0], o1[1], o1[0] + x_ * L, o1[1] - y_ * L, { color: col, width: dn ? (k === 'mg' ? w + 7 : w - 2) : on_ && hk ? w + 2 : w }); c.setLineDash([]); c.globalAlpha = on_ ? 1 : .26; var lx = o1[0] + x_ * (L + 8) + (dn ? (k === 'may' ? -1 : 1) * (p ? 15 : 20) : 0), ly = o1[1] - y_ * (L + (p ? 14 : 18)) - (dn ? (p ? 26 : 34) : 0), al = x_ > 0 ? 'left' : x_ < 0 ? 'right' : 'center'; if (foot && !q.swing && !q.arm && (k === 'Fyd' || k === 'may')) { lx += (p ? 9 : 13); ly += (p ? 18 : 24); al = 'left'; } if (q.swing && k === 'may') al = 'right'; if (q.swing && foot && k === 'mg') al = 'left'; subt(c, nm, lx, ly, { size: sz + 1, align: al, color: col }); if (v) label(c, v, lx, ly + (y_ > 0 ? -(p ? 20 : 25) : (p ? 20 : 25)), { size: sz, align: al }); } c.restore(); });
    if (hk === 'Ia') { curl2(c, G_[0], G_[1], p ? 44 : 60, 1, Q.d, w + 1, .6); label(c, 'I α', G_[0] + (p ? 54 : 72), G_[1] - (p ? 34 : 46), { size: sz + 4, color: Q.d }); }
    line(c, [[10, yk + 8], [W - 10, yk + 8]], K.GRID, 1.4); txt(c, cap || (keys.indexOf('may') >= 0 ? 'solid: the forces; dashed: m a, what they add up to' : q.swing ? 'in swing nothing touches the ground' : 'every force on this segment, and nothing else'), 14, yk + (p ? 32 : 38), W - 28, { size: p ? 15.5 : 20, color: hk ? (FA[hk] ? Q[FA[hk][3]] : Q.d) : K.MUT }); light_(hk);
  }
  plays(node, draw, 0);
});
D.register('barfoot', function (node) {
  var b = fig(node, 660, 560, 430, 460, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 3 : s % 7, a = keyE(t, [[0, 1], [1.4, 1], [3, .30], [4.6, .30], [5.6, 0], [6.6, 0], [7, 1]]), b_ = ease((t - 1.4) / 1.2) * (t > 6.7 ? 0 : 1), P = [W * .27, H * .30], E = [W * .27 + (p ? 180 : 280), H * .30 + (p ? 116 : 180)], G_ = [(P[0] + E[0]) / 2, (P[1] + E[1]) / 2]; ax.clear(); segS(c, 'foot', P, E, a); c.save(); c.globalAlpha = b_; barS(c, P, E, G_, p ? 7 : 10); label(c, 'proximal end: the ankle', P[0] + (p ? 14 : 20), P[1] - (p ? 22 : 30), { size: sz }); label(c, 'centre of gravity', G_[0] + (p ? 18 : 26), G_[1] - (p ? 14 : 18), { size: sz, color: Q.l }); label(c, 'distal end', E[0] + (p ? 4 : 10), E[1] + (p ? 28 : 38), { size: sz, align: 'center' }); c.restore(); label(c, a > .9 ? 'a foot' : a < .05 ? 'a line with a mass: the same free body' : 'the line takes the place of the bones', W / 2, H - (p ? 34 : 42), { size: sz + 2, align: 'center' });
  }, 3);
});
/* every force that crosses the ankle, and what is left of them */
D.register('netj', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, L = [[-.55, .84, 1.5, 'm', 'muscle'], [-.40, .92, .9, 'm', ''], [.55, .83, .55, 'm', ''], [.24, .97, .45, 'd', 'ligament'], [.22, -.975, 2.0, 'f', 'bone on bone']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, t = still() ? 5.6 : s % 8, f = keyE(t, [[0, 0], [2.6, 0], [4.4, 1], [7.4, 1], [8, 0]]), P = [W * .32, H * .42], E = [W * .32 + (p ? 160 : 240), H * .42 + (p ? 96 : 144)], G_ = [(P[0] + E[0]) / 2, (P[1] + E[1]) / 2], A = p ? 62 : 84, o = [[-26, 6], [-34, 14], [18, -4], [4, 0], [0, 0]]; ax.clear(); segS(c, 'foot', P, E, .55); arrow(c, E[0], E[1] + (p ? 16 : 22), E[0] + (p ? 8 : 12), E[1] - (p ? 60 : 84), { color: Q.l, width: p ? 6 : 9 }); label(c, 'F ground', E[0] + (p ? 12 : 18), E[1] - (p ? 72 : 98), { size: sz, align: 'center', color: Q.l }); arrow(c, G_[0], G_[1], G_[0], G_[1] + (p ? 34 : 46), { color: ink3(), width: p ? 4 : 6 }); label(c, 'mg', G_[0] - 10, G_[1] + (p ? 34 : 46), { size: sz - 1, align: 'right', color: ink3() }); if (f < .98) L.forEach(function (r, i) { var k = p ? .8 : 1.1, x = P[0] + o[i][0] * k * (1 - f), y = P[1] + o[i][1] * k * (1 - f), sg = 1; c.save(); c.globalAlpha = 1 - f * .8; if (r[1] < 0) arrow(c, x - r[0] * A * r[2] * .7, y + r[1] * A * r[2] * .7, x, y, { color: Q[r[3]], width: p ? 6 : 8 }); else arrow(c, x, y, x + r[0] * A * r[2], y - r[1] * A * r[2], { color: Q[r[3]], width: p ? 5 : 7 }); if (r[4] && f < .1) label(c, r[4], r[1] < 0 ? x + (p ? 18 : 24) : x + r[0] * A * r[2] + (i === 3 ? 10 : -8), r[1] < 0 ? y - A * 1.25 : y - r[1] * A * r[2] - (p ? 12 : 16), { size: sz - 1, align: i === 0 ? 'right' : 'left', color: Q[r[3]] }); c.restore(); }); if (f > .6) { c.save(); c.globalAlpha = (f - .6) / .4; arrow(c, P[0], P[1], P[0] - A * .22, P[1] + A * 1.0, { color: Q.f, width: p ? 8 : 12 }); subt(c, ['F', 'ankle'], P[0] - A * .22 - 14, P[1] + A * 1.1, { size: sz + 5, align: 'right', color: Q.f }); curl2(c, P[0], P[1], p ? 48 : 66, -1, Q.t, p ? 7 : 10, Math.PI * .62); subt(c, ['M', 'ankle'], P[0] - (p ? 40 : 56), P[1] - (p ? 58 : 78), { size: sz + 5, align: 'center', color: Q.t }); c.restore(); } pinD(c, P[0], P[1], p ? 7 : 9); label(c, f < .5 ? 'many forces cross the joint' : 'one net force, one net moment: the foot moves the same', W / 2, H - (p ? 26 : 32), { size: p ? 15 : 20, align: 'center' });
  }, 5.6);
});
/* ============================================================
   THE LIMB IN THREE PIECES
   ============================================================ */
/* the right leg at heel-off of the measured walk, cut in three pieces that move apart by g */
function limb3(g, x, y, S) { var B = window.P3 && P3.body ? P3.body('s16', .47, { who: 'mei' }) : null, J = B ? B.j : { hipR: [-.02, .87], kneeR: [.10, .50], ankR: [-.14, .15], toeR: [0, .03] }, q = function (a, m) { return [x + (a[0] - J.hipR[0]) * S, y + (J.hipR[1] - a[1]) * S + m * g]; }, t = [J.ankR[0] + (J.toeR[0] - J.ankR[0]) * .8, J.ankR[1] + (J.toeR[1] - J.ankR[1]) * .8]; return { J: J, S: S, x: x, y: y, g: g, thigh: [q(J.hipR, 0), q(J.kneeR, 0)], leg: [q(J.kneeR, 1), q(J.ankR, 1)], foot: [q(J.ankR, 2), q(t, 2)] }; }
function piece(c, L, n, al) {
  var J = L.J, m = { thigh: 0, leg: 1, foot: 2 }[n], z1 = [J.hipR[1] + .05, J.kneeR[1], J.ankR[1] + .02][m], z0 = [J.kneeR[1], J.ankR[1] + .02, -.05][m], x0 = Math.min(J.hipR[0], J.ankR[0]) - .22, x1 = Math.max(J.kneeR[0], J.toeR[0]) + .22, S = L.S, ok = false; if (PON && window.P3 && P3.blit && !P3.wait) { c.save(); if (al != null) c.globalAlpha *= al; c.beginPath(); c.rect(L.x + (x0 - J.hipR[0]) * S, L.y + (J.hipR[1] - z1) * S + m * L.g, (x1 - x0) * S, (z1 - z0) * S); c.clip(); ok = P3.blit(c, 's16', .47, L.x + (x0 - J.hipR[0]) * S, L.y + (J.hipR[1] - z1) * S + m * L.g, (x1 - x0) * S, (z1 - z0) * S, x0, z1, S, { who: 'mei', part: 'leg', prop: 0 }); c.restore(); } if (!ok) segS(c, n, L[n][0], L[n][1], al);
}
D.register('explode', function (node, d) {
  var b = fig(node, 660, 640, 430, 560, false), ax = b.ax, q = d.q;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, T = 9, t = still() ? 7 : s % T, g = (p ? 60 : 76) * keyE(t, [[0, 0], [.6, 0], [1.8, 1], [8.4, 1], [9, 0]]), L = limb3(g, W * (q === 'all' ? .50 : .47), p ? 52 : 66, p ? 390 : 455), st = t < 2 ? -1 : t < 4 ? 0 : t < 6 ? 1 : 2, N = ['foot', 'leg', 'thigh'], w = p ? 4.5 : 6; ax.clear(); N.forEach(function (n, i) { var S_ = L[n], P = S_[0], E = S_[1], on_ = q === 'all' || st >= i, act = q !== 'all' && st === i, G_ = [P[0] + (E[0] - P[0]) * .45, P[1] + (E[1] - P[1]) * .45]; piece(c, L, n, act || q === 'all' ? 1 : on_ ? .75 : .4); if (g < 20) return; c.save(); c.globalAlpha = Math.min(1, g / (p ? 60 : 80)); if (q === 'all') { var A = p ? 38 : 56; [[P, 1, 'f'], [E, i ? -1 : 1, 'l']].forEach(function (r) { if (!i && r[0] === E) { arrow(c, E[0], E[1] + 6, E[0], E[1] - A, { color: Q.l, width: w }); arrow(c, E[0], E[1], E[0] + A * .8, E[1], { color: Q.l, width: w }); return; } arrow(c, r[0][0], r[0][1], r[0][0] + A * .9 * r[1], r[0][1], { color: Q[r[2]], width: w }); arrow(c, r[0][0], r[0][1], r[0][0], r[0][1] - A * r[1], { color: Q[r[2]], width: w }); curl2(c, r[0][0], r[0][1], p ? 18 : 24, r[1], Q.t, p ? 3 : 4, r[1] > 0 ? Math.PI * .8 : Math.PI * 1.1); }); arrow(c, G_[0], G_[1], G_[0], G_[1] + A * .8, { color: Q.m, width: w }); arrow(c, G_[0], G_[1], G_[0] + A * .8, G_[1], { color: Q.d, width: w }); arrow(c, G_[0], G_[1], G_[0], G_[1] - A * .7, { color: Q.d, width: w }); curl2(c, G_[0], G_[1], p ? 15 : 20, 1, Q.d, p ? 3 : 4, .5); } else if (on_) { label(c, String(i + 1), P[0] - (p ? 74 : 104), (P[1] + E[1]) / 2, { size: p ? 26 : 34, align: 'center', color: act ? Q.f : K.MUT }); label(c, ['Foot', 'Leg', 'Thigh'][i], P[0] - (p ? 74 : 104), (P[1] + E[1]) / 2 + (p ? 24 : 32), { size: sz, align: 'center', color: act ? Q.f : K.MUT }); if (i < 2) { var n2 = L[N[i + 1]][1], x = (P[0] + n2[0]) / 2 + (p ? 26 : 36); arrow(c, x, P[1] - (i ? 6 : 10), x, n2[1] + 10, { color: Q.f, width: p ? 6 : 9 }); label(c, ['ankle', 'knee'][i] + ': F and M', x + (p ? 14 : 20), (P[1] + n2[1]) / 2, { size: sz, color: Q.f }); } } if (!i && q !== 'all' && st >= 0) { arrow(c, E[0] + 4, E[1] + (p ? 34 : 46), E[0], E[1] - (p ? 12 : 16), { color: Q.l, width: p ? 6 : 8 }); label(c, 'measured', E[0] + 16, E[1] + (p ? 28 : 36), { size: sz, color: Q.l }); } c.restore(); });
    if (q === 'all' && g > 40) { var X = p ? 10 : 16; [['joint above', 'f'], ['joint below', 'l'], ['moments', 't'], ['mg', 'm'], ['m a and I α', 'd']].forEach(function (r, i) { label(c, r[0], X, (p ? 20 : 26) + i * (p ? 21 : 27), { size: p ? 14 : 17, color: Q[r[1]] }); }); label(c, 'ten for each segment, thirty for the limb', W / 2, H - (p ? 14 : 16), { size: p ? 14.5 : 18, align: 'center' }); }
  }, 7);
});
/* the ledger: three unknowns against three equations */
var CH = [['Step 1: Foot', 'the ground', 'measured by the force plate', 'ankle', 'F ankle-x, F ankle-y, M ankle'], ['Step 2: Leg', 'the ankle', 'from step 1, turned round', 'knee', 'F knee-x, F knee-y, M knee'], ['Step 3: Thigh', 'the knee', 'from step 2, turned round', 'hip', 'F hip-x, F hip-y, M hip']];
D.register('chain', function (node) {
  var b = fig(node, 1180, 520, 430, 700), ax = b.ax, st = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, r = CH[st], N = ['foot', 'leg', 'thigh'], L = limb3(p ? 28 : 34, p ? W * .44 : 260, p ? 34 : 40, p ? 300 : 400); ax.clear(); N.forEach(function (n, i) { piece(c, L, n, i === st ? 1 : i < st ? .5 : .2); if (i < st) label(c, 'solved', L[n][0][0] - (p ? 66 : 92), (L[n][0][1] + L[n][1][1]) / 2, { size: p ? 14 : 17, align: 'center', color: Q.m }); }); var S_ = L[N[st]], P = S_[0], E = S_[1], w = p ? 6 : 8, A = p ? 40 : 54; arrow(c, E[0], E[1] + (st ? -A * .2 : A * .8), E[0], E[1] + (st ? A * .8 : -A * .2), { color: Q.l, width: w }); curl2(c, P[0], P[1], p ? 24 : 32, 1, Q.f, p ? 4 : 6, Math.PI * .8); arrow(c, P[0], P[1], P[0] + A, P[1], { color: Q.f, width: w }); arrow(c, P[0], P[1], P[0], P[1] - A, { color: Q.f, width: w }); label(c, '?', P[0] + A + (p ? 12 : 16), P[1] - A * .6, { size: p ? 26 : 36, color: Q.f });
    var tx = p ? 14 : 560, ty = p ? 384 : 40, dy = p ? 56 : 84; label(c, r[0], tx, ty, { size: p ? 22 : 32 }); [['known at the lower end', r[1] + ': ' + r[2], Q.l], ['known for the segment', 'm, I, ax, ay, α', Q.d], ['unknown at the ' + r[3], r[4], Q.f]].forEach(function (z, i) { label(c, z[0], tx, ty + (p ? 42 : 62) + i * dy, { size: p ? 14 : 18, color: K.MUT }); label(c, z[1], tx, ty + (p ? 64 : 92) + i * dy, { size: p ? 16 : 22, color: z[2] }); }); label(c, '3 unknowns, 3 equations: solved', tx, ty + (p ? 226 : 336), { size: p ? 18 : 26, color: Q.m }); label(c, st < 2 ? 'the result goes up to the next segment' : 'starting at the hip there would be 6 unknowns', tx, ty + (p ? 252 : 374), { size: p ? 14 : 18, color: K.MUT });
  }
  selfslide(node, b.ctl, 'Step', 2, 0, function (v) { return d0(v + 1) + ' of 3'; }, function (v) { st = Math.max(0, Math.min(2, Math.round(v))); draw(); }, function (q) { return Math.floor(q / 4) % 3; }); node._draw = draw; draw();
});
D.register('capture', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, z = still() ? .45 : Math.min(.999, (s % 5.4) / 4.6), S = p ? 196 : 236, gy = H - (p ? 116 : 124), x0 = p ? 72 : 120, x = x0 + 1.305 * z * S, B0 = window.P3 && P3.body ? P3.body('s16', .2, {}) : null, i, P; ax.clear(); if (!B0) return; var px = x0 + (B0.j.heelR[0] + 1.305 * .2) * S; c.save(); c.fillStyle = light() ? '#64748b' : '#94a3b8'; c.beginPath(); c.roundRect(px - S * .14, gy, S * .56, p ? 12 : 15, 3); c.fill(); c.restore(); line(c, [[8, gy], [W - 8, gy]], K.INK, 2.4); P = guy(c, 's16', z, x, gy, S, { alpha: .55 }); var J = [['shR', 'elR'], ['elR', 'wrR'], ['shR', 'hipR'], ['hipR', 'kneeR'], ['kneeR', 'ankR'], ['ankR', 'heelR'], ['heelR', 'toeR'], ['ankR', 'toeR']]; J.forEach(function (j) { line(c, [P(j[0]), P(j[1])], Q.l, p ? 3 : 4); }); ['head', 'shR', 'elR', 'wrR', 'hipR', 'kneeR', 'ankR', 'heelR', 'toeR'].forEach(function (n) { var q = P(n); c.save(); c.fillStyle = '#fff'; c.strokeStyle = Q.l; c.lineWidth = 2.6; c.beginPath(); c.arc(q[0], q[1], p ? 5 : 7, 0, 7); c.fill(); c.stroke(); c.restore(); }); i = z * 68; if (i < 41 && WK.grf.on[Math.floor(i)]) { var A = P('ankR'), i0 = Math.floor(i), o = [A[0] + (WK.grf.cx[i0] - WK.fig.ankR[0][i0]) * S / 100, gy], k = p ? .16 : .20; arrow(c, o[0], o[1], o[0] + WK.grf.fx[i0] * k, o[1] - WK.grf.fy[i0] * k, { color: Q.f, width: p ? 6 : 8 }); } label(c, 'markers: positions, so accelerations', 14, H - (p ? 66 : 70), { size: sz, color: Q.l }); label(c, 'plate: the external force', 14, H - (p ? 40 : 42), { size: sz, color: Q.f }); label(c, 'together: the net joint forces and moments', 14, H - (p ? 14 : 14), { size: sz });
  }, 2);
});
D.register('moments4', function (node) {
  var b = fig(node, 1180, 500, 430, 680), ax = b.ax, leg = true, hi = -1, M_ = { leg: [['M knee', 1.71, 'the moment at the proximal end', 'Mp'], ['from F knee', 2.14, 'the proximal force about the CofG', 'FP'], ['from F ankle', -1.09, 'the distal force about the CofG', 'FD'], ['− M ankle', -.39, 'the moment at the distal end', 'Md']], foot: [['M ankle', .39, 'the moment at the proximal end', 'Mp'], ['from F ankle', -.18, 'the proximal force about the CofG', 'FP'], ['from the ground', 0, 'the distal force: none in swing', 'FD'], ['at the toes', 0, 'the ground pushes, it does not twist', 'Md']] };
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, R = M_[leg ? 'leg' : 'foot'], P = leg ? (p ? [250, 56] : [330, 80]) : (p ? [130, 90] : [150, 120]), E = leg ? (p ? [160, 262] : [200, 380]) : (p ? [280, 200] : [360, 280]), f = leg ? .433 : .5, G_ = [P[0] + (E[0] - P[0]) * f, P[1] + (E[1] - P[1]) * f], cols = [Q.f, Q.d, Q.l, Q.t]; ax.clear(); segS(c, leg ? 'leg' : 'foot', P, E, .5); barS(c, P, E, G_, p ? 5 : 7); var al = function (i) { return hi < 0 || hi === i ? 1 : .22; }, A = p ? 40 : 58, w = p ? 6 : 9; c.save(); c.globalAlpha = al(0); curl2(c, P[0], P[1], p ? 34 : 50, 1, cols[0], w, Math.PI * .8); c.restore(); c.save(); c.globalAlpha = al(1); arrow(c, P[0], P[1], P[0] + A * .5, P[1] - A * (leg ? 1 : .4), { color: cols[1], width: w }); c.restore(); c.save(); c.globalAlpha = al(2); if (leg) arrow(c, E[0], E[1], E[0] - A * 1.0, E[1] + A * .4, { color: cols[2], width: w }); c.restore(); c.save(); c.globalAlpha = al(3); if (leg) curl2(c, E[0], E[1], p ? 30 : 44, -1, cols[3], w, Math.PI * .1); c.restore();
    var x0 = p ? 14 : 600, x1 = W - 14, k = (x1 - x0) / 4.1, z = x0, y = p ? 330 : 60, dy = p ? 58 : 74, h = p ? 22 : 30, sum = 0; if (!leg) k = (x1 - x0) / .5; R.forEach(function (r, i) { var yy = y + i * dy, a = z + sum * k, e = z + (sum + r[1]) * k; c.save(); c.globalAlpha = al(i); label(c, (i + 1) + '  ' + r[0] + '  ' + (r[1] > 0 ? '+' : '') + num(r[1], 2), x0 + 10, yy - (p ? 13 : 16), { size: sz, color: cols[i] }); c.fillStyle = cols[i]; c.fillRect(Math.min(a, e), yy, Math.max(3, Math.abs(e - a)), h); c.restore(); line(c, [[e, yy + h], [e, yy + dy]], K.MUT, 1.4, [4, 4]); sum += r[1]; }); var yt = y + 4 * dy; label(c, 'I α = ' + (leg ? '2.37' : '0.215') + ' N·m', x0 + 10, yt - (p ? 13 : 16), { size: sz + 2 }); c.fillStyle = K.INK; c.fillRect(z, yt, sum * k, h); line(c, [[z, y - 6], [z, yt + h + 6]], K.INK, 1.6); if (hi >= 0) label(c, R[hi][2], p ? 14 : 20, p ? 304 : H - 20, { size: p ? 14.5 : 18, color: cols[hi] });
  }
  keepOut(seg(ctlRow(b.ctl), [['leg', 'The leg'], ['foot', 'The foot']], 'leg', function (v) { leg = v === 'leg'; draw(); })); var raf, t0; function loop(ts) { if (!t0) t0 = ts; hi = Math.floor((ts - t0) / 2200) % 5 - 1; draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); hi = -1; draw(); }; node._draw = draw; draw();
});
D.register('uphill', function (node) {
  var b = fig(node, 1180, 500, 430, 700), ax = b.ax, ok = true, z = 1;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, g = (p ? 78 : 116) * z, cx = p ? 180 : 260, kn = [cx + (p ? 66 : 92), p ? 34 : 40], a1 = [cx, kn[1] + (p ? 126 : 178)], a2 = [cx, a1[1] + g], to = [cx + (p ? 72 : 104), a2[1] + (p ? 42 : 60)], A = p ? 44 : 62, w = p ? 6 : 9; ax.clear(); segS(c, 'leg', kn, a1, .9); segS(c, 'foot', a2, to, .9); if (z > .5) { c.save(); c.globalAlpha = (z - .5) * 2; [[a2, 1, 'on the foot'], [a1, ok ? -1 : 1, 'on the leg']].forEach(function (r) { var o = r[0], sg = r[1]; arrow(c, o[0], o[1], o[0] + A * sg, o[1], { color: Q.f, width: w }); arrow(c, o[0], o[1], o[0], o[1] - A * .75 * (o === a1 ? -1 : 1), { color: Q.f, width: w }); curl2(c, o[0], o[1], p ? 26 : 36, sg, Q.t, p ? 4 : 6, sg > 0 ? Math.PI * .8 : Math.PI * 1.0); label(c, r[2], o[0] - (p ? 52 : 76), o[1] + (o === a1 ? -6 : 16), { size: p ? 14 : 17, align: 'right', color: K.MUT }); }); c.restore(); } [kn, a1, a2].forEach(function (q) { pinD(c, q[0], q[1], p ? 6 : 8); });
    var tx = p ? 14 : 580, ty = p ? 384 : 50, R = [['on the foot', '10.52 N,  3.70 N,  +0.39 N·m', Q.f], ['on the leg', ok ? '−10.52 N,  −3.70 N,  −0.39 N·m' : '−10.52 N,  −3.70 N,  +0.39 N·m  (forgotten)', ok ? Q.f : Q.t]]; R.forEach(function (r, i) { label(c, r[0], tx, ty + i * (p ? 54 : 82), { size: p ? 14 : 18, color: K.MUT }); label(c, r[1], tx, ty + i * (p ? 54 : 82) + (p ? 22 : 32), { size: p ? 15.5 : 23, color: r[2] }); }); var v = ok ? 1.71 : .93, yb = ty + (p ? 132 : 216); label(c, 'knee moment', tx, yb, { size: p ? 14 : 18, color: K.MUT }); c.fillStyle = tint(Q.t, .14); c.fillRect(tx, yb + (p ? 14 : 20), p ? W - 28 : 540, p ? 28 : 40); c.fillStyle = ok ? Q.t : tint(Q.t, .5); c.fillRect(tx, yb + (p ? 14 : 20), (p ? W - 28 : 540) * v / 2.6, p ? 28 : 40); label(c, fmt(v, 2) + ' N·m', tx + (p ? W - 28 : 540) * v / 2.6 + 10, yb + (p ? 28 : 40), { size: sz + 6, color: Q.t }); txt(c, ok ? 'equal and opposite at the cut: the force and the moment both change sign' : 'the moment was not turned round: the knee comes out wrong by twice the ankle moment', tx, yb + (p ? 70 : 104), p ? W - 28 : 560, { size: p ? 14.5 : 19, color: ok ? K.INK : Q.f });
  }
  keepOut(seg(ctlRow(b.ctl), [['1', 'Both turned round'], ['0', 'Forget the moment']], '1', function (v) { ok = v === '1'; draw(); })); var raf, t0; function loop(ts) { if (!t0) t0 = ts; z = keyE((ts - t0) / 1000 % 7, [[0, 0], [.8, 0], [2.2, 1], [6.4, 1], [7, 0]]); draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); z = 1; draw(); }; node._draw = draw; draw();
});
/* the same net moment from one muscle or from two that work against each other */
D.register('cocon', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, pl = still() ? 1 : .94 + .06 * Math.sin(s * 4); ax.clear(); [['one muscle', 1000, 0, W * .27], ['two, against each other', 1750, 1000, W * .76]].forEach(function (r, i) { var x = r[3], y = p ? 160 : 192, L = p ? 104 : 128, k = (p ? .060 : .076); label(c, r[0], x, p ? 18 : 24, { size: sz, align: 'center' }); segS(c, 'thigh', [x, y - L], [x, y]); segS(c, 'leg', [x, y], [x, y + L * 1.08]); pinD(c, x, y, p ? 9 : 11); var f = [r[1] * k * pl, r[2] * k * pl], xf = x + (p ? 26 : 34), xb = x - (p ? 24 : 30); arrow(c, xf, y + 10, xf, y + 10 - f[0], { color: Q.f, width: p ? 7 : 10 }); label(c, d0(r[1]) + ' N', xf + (p ? 13 : 19), y + 10 - f[0] * .62, { size: sz - 1, color: Q.f }); if (r[2]) { arrow(c, xb, y + 10, xb, y + 10 - f[1], { color: Q.l, width: p ? 7 : 10 }); label(c, d0(r[2]) + ' N', xb - (p ? 13 : 19), y + 10 - f[1] * .62, { size: sz - 1, align: 'right', color: Q.l }); } var yy = p ? 344 : 396; label(c, 'net moment', x, yy, { size: p ? 14 : 16, align: 'center', color: K.MUT }); label(c, '40 N·m', x, yy + (p ? 26 : 32), { size: sz + 9, align: 'center', color: Q.t }); label(c, 'on the joint', x, yy + (p ? 62 : 74), { size: p ? 14 : 16, align: 'center', color: K.MUT }); label(c, i ? '2750 N and more' : '1000 N and more', x, yy + (p ? 86 : 104), { size: sz + 2, align: 'center', color: i ? Q.f : K.INK }); }); label(c, 'inverse dynamics gives the same answer for both', W / 2, H - (p ? 16 : 18), { size: p ? 14.5 : 18, align: 'center' });
  }, 0);
});

/* ============================================================
   ON MEASURED STRIDES
   ============================================================ */
var BWW = WK.mass_kg * 9.81, NW = WK.nf;
function wi(u) { return Math.max(0, Math.min(NW - 1, Math.round(u * (NW - 1)))); }
function wpts(A, k) { return WK.pc.map(function (q, i) { return [q, A[i] * (k || 1)]; }); }
/* the recording itself: the markers on one side, the plate on the other */
D.register('record', function (node) {
  var b = fig(node, 1180, 330, 430, 640, false), ax = b.ax;
  plays(node, function (s) {
    var u = still() ? .3 : Math.min(1, (s % 5.6) / 4.6), c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, i = wi(u), uu = Math.min(.9999, i / (NW - 1)), S = p ? 170 : 168, gy = p ? 326 : 306, x0 = p ? 74 : 120, x = x0 + 1.305 * uu * S, B0 = window.P3 && P3.body ? P3.body('s16', .2, {}) : null, f = WK.grf; ax.clear(); if (B0) { var px = x0 + (B0.j.heelR[0] + 1.305 * .2) * S; c.fillStyle = light() ? '#64748b' : '#94a3b8'; c.beginPath(); c.roundRect(px - S * .14, gy, S * .56, 11, 3); c.fill(); } line(c, [[8, gy], [p ? W - 8 : 480, gy]], K.INK, 2.4); var P = guy(c, 's16', uu, x, gy, S, { alpha: .6 }); if (P.B) { [['shR', 'elR'], ['elR', 'wrR'], ['shR', 'hipR'], ['hipR', 'kneeR'], ['kneeR', 'ankR'], ['ankR', 'heelR'], ['heelR', 'toeR'], ['ankR', 'toeR']].forEach(function (j) { line(c, [P(j[0]), P(j[1])], Q.l, 2.6); }); ['head', 'shR', 'elR', 'wrR', 'hipR', 'kneeR', 'ankR', 'heelR', 'toeR'].forEach(function (n) { var q = P(n); c.fillStyle = '#fff'; c.strokeStyle = Q.l; c.lineWidth = 2.2; c.beginPath(); c.arc(q[0], q[1], 4.4, 0, 7); c.fill(); c.stroke(); }); if (f.on[i] && f.fy[i] > 5) { var A = P('ankR'), ox = A[0] + (f.cx[i] - WK.fig.ankR[0][i]) * S / 100; arrow(c, ox, gy, ox + f.fx[i] * .16, gy - f.fy[i] * .16, { color: Q.f, width: 6 }); } }
    part(ax, p ? 50 : 600, p ? 414 : 56, W - 14, H - (p ? 50 : 54), 0, 100, -150, 750); ax.frame({ grid: true, zero: true, xticks: [0, 20, 40, 60, 80, 100], yticks: [0, 300, 600], xlabel: 'One stride (%)' }); ax.poly(wpts(f.fy), { color: Q.f, width: 4.4 }); ax.poly(wpts(f.fx), { color: Q.l, width: 4.4 }); dot(c, ax.X(WK.pc[i]), ax.Y(f.fy[i]), 7, Q.f); dot(c, ax.X(WK.pc[i]), ax.Y(f.fx[i]), 7, Q.l); label(c, 'ground force (N):', p ? 10 : 560, p ? 382 : 22, { size: p ? 14 : 17 }); label(c, 'up', p ? 142 : 712, p ? 382 : 22, { size: p ? 14 : 17, color: Q.f }); label(c, 'forwards', p ? 178 : 752, p ? 382 : 22, { size: p ? 14 : 17, color: Q.l });
  }, 1.38);
});
/* what the leg of the example is given */
D.register('given', function (node) {
  var b = fig(node, 660, 640, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, k = p ? 800 : 1120, i = still() ? -1 : Math.floor(s / 2) % 4 - 1, kn = [W * (p ? .80 : .74), H * .10], g2 = [kn[0] - .142 * k, kn[1] + .129 * k], an = [g2[0] - .185 * k, g2[1] + .169 * k], g1 = [an[0] + .02 * k, an[1] + .01 * k], to = [an[0] + .155 * k, an[1] + .0775 * k]; ax.clear(); segS(c, 'leg', kn, an, .75); segS(c, 'foot', an, to, .9); [[kn, g2, '0.191 m', 0], [g2, an, '0.251 m', 1], [an, g1, '0.022 m', 2]].forEach(function (r) { var on_ = i === r[3], col = on_ ? Q.f : K.INK; line(c, [r[0], r[1]], col, on_ ? 9 : p ? 4 : 5); var m = [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2]; if (r[3] < 2) label(c, r[2], m[0] - (p ? 22 : 30), m[1] - (p ? 24 : 32), { size: on_ ? sz + 4 : sz, align: 'right', color: on_ ? Q.f : Q.d, plate: true }); else { label(c, r[2], m[0] - (p ? 16 : 30), m[1] + (p ? 52 : 66), { size: on_ ? sz + 4 : sz, align: 'center', color: on_ ? Q.f : Q.d }); line(c, [[m[0] - (p ? 10 : 18), m[1] + (p ? 38 : 50)], [m[0], m[1] + 8]], K.MUT, 1.6); } }); pinD(c, kn[0], kn[1], p ? 9 : 11); pinD(c, an[0], an[1], p ? 8 : 10); cgm(c, g2[0], g2[1], p ? 10 : 13); cgm(c, g1[0], g1[1], p ? 7 : 9); label(c, 'knee', kn[0] + (p ? 34 : 50), kn[1] - 4, { size: sz }); label(c, 'CofG of the leg', g2[0] + (p ? 26 : 36), g2[1] + (p ? 26 : 34), { size: sz, color: Q.l }); label(c, 'ankle', an[0] - (p ? 10 : 14), an[1] - (p ? 30 : 38), { size: sz, align: 'right' }); label(c, 'toe', to[0] + (p ? 42 : 54), to[1] + (p ? 2 : 4), { size: sz }); label(c, 'mid-swing: nothing is touching the ground', W / 2, H - (p ? 18 : 22), { size: p ? 15 : 18, align: 'center' });
  }, 0);
});
/* the foot of a real walk, with the three equations and the numbers of that moment */
D.register('fbd20', function (node) {
  var b = fig(node, 1180, 490, 430, 800), ax = b.ax, u = .456, F = WK.seg.foot, MA = WK.full.Ma;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = wi(u), S = p ? 620 : 820, gy = p ? 330 : 440, B = window.P3 && P3.body ? P3.body('s16', Math.min(.9999, i / (NW - 1)), {}) : null, kf = p ? .20 : .26, f = WK.grf, on_ = f.on[i] && f.fy[i] > 5; ax.clear(); if (!B) return; var a = B.j.ankR, lift = Math.max(0, a[1] - .20), x0 = p ? 170 : 230, yy = gy + lift * S; ax.c.save(); c.beginPath(); c.rect(0, 0, p ? W : 520, p ? 386 : H); c.clip(); if (yy < gy + 60) ground(c, 8, p ? W - 8 : 500, yy, K); var P = guy(c, 's16', Math.min(.9999, i / (NW - 1)), x0 - a[0] * S, yy, S, { box: [a[0] - .25, a[1] - .24, a[0] + .24, a[1] + .24], alpha: .62 }), A = P('ankR'), M = [A[0] + (WK.fig.metR[0][i] - WK.fig.ankR[0][i]) * S / 100, A[1] - (WK.fig.metR[1][i] - WK.fig.ankR[1][i]) * S / 100], G_ = [(A[0] + M[0]) / 2, (A[1] + M[1]) / 2]; barS(c, A, M, G_, p ? 4 : 5); var fa = [WK.full.Fax[i], WK.full.Fay[i]], ma = -MA[i] * WK.mass_kg; if (on_) { var o = [A[0] + (f.cx[i] - WK.fig.ankR[0][i]) * S / 100, yy]; arrow(c, o[0], o[1], o[0] + f.fx[i] * kf, o[1] - f.fy[i] * kf, { color: Q.l, width: p ? 7 : 10 }); label(c, 'GRF', o[0] + f.fx[i] * kf + (p ? 12 : 16), o[1] - f.fy[i] * kf + 12, { size: sz, color: Q.l, plate: true }); } var hy = Math.hypot(fa[0], fa[1]); if (hy > 12) { var ty = A[1] + fa[1] * kf; arrow(c, A[0] - fa[0] * kf, ty, A[0], A[1], { color: Q.f, width: p ? 7 : 10 }); label(c, 'F ankle', A[0] - fa[0] * kf - (p ? 12 : 16), Math.max(16, ty + 14), { size: sz, align: 'right', color: Q.f, plate: true }); } if (Math.abs(ma) > .6) { curl2(c, A[0], A[1], p ? 44 : 60, ma > 0 ? 1 : -1, Q.t, (p ? 3 : 4) + Math.min(6, Math.abs(ma) / 14), Math.PI * .9); label(c, 'M ankle', A[0] - (p ? 54 : 74), A[1] + (p ? 34 : 44), { size: sz, align: 'right', color: Q.t, plate: true }); } if (!on_) label(c, 'in the air: no ground force', p ? W / 2 : 250, p ? 20 : 26, { size: sz, align: 'center', color: K.MUT }); ax.c.restore();
    var X1 = p ? 14 : 560, y1 = p ? 412 : 30, dy = p ? 58 : 76, N0 = function (v) { return num(v, 0); }, R = [['F ankle-x = m ax − GRFx', fmt(F.m, 2) + ' × ' + par(WK.kin.foot_a[0][i], 1) + ' − ' + par(f.fx[i], 0), num(fa[0], 1) + ' N', Q.f], ['F ankle-y = m ay − GRFy − mg', fmt(F.m, 2) + ' × ' + par(WK.kin.foot_a[1][i], 1) + ' − ' + par(f.fy[i], 0) + ' + ' + fmt(F.m * 9.81, 1), num(fa[1], 1) + ' N', Q.f], ['M ankle = I α − M F ankle − M GRF', 'I α = ' + fmt(F.I, 4) + ' × ' + par(WK.kin.foot_al[i], 0) + ' = ' + num(F.I * WK.kin.foot_al[i], 2), num(ma, 1) + ' N·m', Q.t]]; R.forEach(function (r, m) { label(c, r[0], X1, y1 + m * dy, { size: p ? 15 : 20 }); label(c, r[1], X1, y1 + m * dy + (p ? 23 : 30), { size: p ? 14 : 17, color: K.MUT }); label(c, r[2], W - 12, y1 + m * dy + (p ? 23 : 16), { size: p ? 18 : 28, align: 'right', color: r[3] }); });
    part(ax, p ? 46 : 610, p ? 632 : 304, W - 14, H - (p ? 48 : 52), 0, 100, -20, 110); ax.frame({ grid: true, zero: true, xticks: [0, 20, 40, 60, 80, 100], yticks: [0, 50, 100], xlabel: 'One stride (%)' }); c.save(); c.fillStyle = tint(Q.l, .10); c.fillRect(ax.X(0), ax.Y(110), ax.X(60) - ax.X(0), ax.Y(-20) - ax.Y(110)); c.restore(); ax.poly(wpts(MA, WK.mass_kg), { color: Q.t, width: p ? 4 : 5 }); dot(c, ax.X(WK.pc[i]), ax.Y(MA[i] * WK.mass_kg), p ? 7 : 9, Q.t); label(c, 'ankle moment, plantarflexor up (N·m)', X1, p ? 606 : 276, { size: p ? 14 : 18, color: Q.t });
  }
  selfslide(node, b.ctl, 'The stride', 100, 46, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (q) { return Math.min(100, (q % 7.4) * 14.5); }); node._draw = draw; draw();
});
function par(v, n) { var s = num(v, n); return v < 0 ? '(' + s + ')' : s; }
/* the example in swing and the same method in stance, at one scale */
D.register('swing', function (node) {
  var b = fig(node, 1180, 500, 430, 820), ax = b.ax, st = 6, E = DY.ex, N = [['F ankle-x', 'Fax', 'N', 2], ['F ankle-y', 'Fay', 'N', 2], ['M ankle', 'Ma', 'N·m', 2], ['F knee-x', 'Fkx', 'N', 2], ['F knee-y', 'Fky', 'N', 2], ['M knee', 'Mk', 'N·m', 2]];
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18; ax.clear(); [['swing', .80], ['stance', .50]].forEach(function (z, m) { var e = E[z[0]], S = p ? 250 : 330, x0 = p ? 108 + m * 214 : 110 + m * 230, gy = p ? 292 : 414, u = z[1], B = window.P3 && P3.body ? P3.body('s16', u, {}) : null, kf = p ? .24 : .32; if (!B) return; label(c, z[0], x0, p ? 16 : 24, { size: p ? 18 : 24, align: 'center', color: m ? Q.l : Q.d }); var a = B.j.ankR, k = B.j.kneeR, mx = (a[0] + k[0]) / 2; ground(c, x0 - (p ? 98 : 106), x0 + (p ? 98 : 106), gy, K); var P = guy(c, 's16', u, x0 - mx * S, gy, S, { box: [mx - .36, -.03, mx + .36, .86], part: 'leg' }), A = P('ankR'), Kn = P('kneeR'); if (m) { var o = [P('toeR')[0] - S * .05, gy]; arrow(c, o[0], o[1], o[0] + e.grf[0] * kf, o[1] - e.grf[1] * kf, { color: Q.l, width: p ? 6 : 9 }); } [[A, e.ans.Fax, e.ans.Fay, e.ans.Ma], [Kn, e.ans.Fkx, e.ans.Fky, e.ans.Mk]].forEach(function (r, j) { if (st < j * 3 + 2) return; var h = Math.hypot(r[1], r[2]) * kf; if (h > 16) arrow(c, r[0][0] - r[1] * kf, r[0][1] + r[2] * kf, r[0][0], r[0][1], { color: Q.f, width: p ? 5 : 8 }); else dot(c, r[0][0], r[0][1], p ? 6 : 8, Q.f); if (st >= j * 3 + 3 && Math.abs(r[3]) > 5) curl2(c, r[0][0], r[0][1], p ? 32 : 44, r[3] > 0 ? 1 : -1, Q.t, (p ? 2.5 : 3) + Math.abs(r[3]) / 14, Math.PI * (j ? .1 : .95)); }); label(c, m ? 'ground force 461 N' : 'no ground force', x0, gy + (p ? 30 : 36), { size: p ? 14 : 16, align: 'center', color: m ? Q.l : K.MUT }); label(c, m ? 'on the foot' : 'at the same scale', x0, gy + (p ? 50 : 60), { size: p ? 14 : 16, align: 'center', color: K.MUT }); });
    var X0 = p ? 14 : 580, xs = p ? 218 : 860, xe = p ? W - 8 : 1100, y0 = p ? 378 : 34, dy = p ? 64 : 72; label(c, 'swing', xs, y0, { size: sz, align: 'right', color: Q.d }); label(c, 'stance', xe, y0, { size: sz, align: 'right', color: Q.l }); N.forEach(function (n, j) { var y = y0 + (p ? 36 : 44) + j * dy, M_ = /^M/.test(n[0]), on_ = j < st; c.save(); c.globalAlpha = on_ ? 1 : .2; label(c, n[0], X0, y, { size: p ? 16 : 21, color: M_ ? Q.t : Q.f }); [[E.swing.ans[n[1]], xs, Q.d], [E.stance.ans[n[1]], xe, Q.l]].forEach(function (r) { label(c, on_ ? num(r[0], Math.abs(r[0]) < 30 ? 2 : 1) + ' ' + n[2] : '…', r[1], y, { size: p ? 15.5 : 22, align: 'right' }); var w = (p ? 90 : 170) * Math.min(1, Math.abs(r[0]) / (M_ ? 76.3 : 440)); c.fillStyle = r[2]; c.fillRect(r[1] - w, y + (p ? 13 : 17), Math.max(1.5, w), p ? 6 : 8); }); c.restore(); });
  }
  selfslide(node, b.ctl, 'Line by line', 6, 6, function (v) { return d0(v) + ' of 6'; }, function (v) { st = Math.round(v); draw(); }, function (q) { return Math.min(6, Math.floor((q % 12) / 1.2)); }); node._draw = draw; draw();
});
/* the whole method on a measured stride, beside the answer that was published with it */
D.register('walk20', function (node) {
  var b = fig(node, 1180, 490, 430, 800), ax = b.ax, u = .456, H_ = WK.hl;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, i = wi(u), uu = Math.min(.9999, i / (NW - 1)), S = p ? 170 : 236, gy = p ? 336 : 440, x = (p ? 76 : 100) + 1.305 * uu * S, f = WK.grf, kf = p ? .17 : .23; ax.clear(); ground(c, 8, p ? W - 8 : 530, gy, K); var P = guy(c, 's16', uu, x, gy, S, {}); if (P.B) { var A = P('ankR'), Kn = P('kneeR'); if (f.on[i] && f.fy[i] > 5) { var ox = A[0] + (f.cx[i] - WK.fig.ankR[0][i]) * S / 100; arrow(c, ox, gy, ox + f.fx[i] * kf, gy - f.fy[i] * kf, { color: Q.l, width: p ? 5 : 8 }); } [[A, -WK.full.Ma[i], Q.f], [Kn, WK.full.Mk[i], Q.m]].forEach(function (z) { if (Math.abs(z[1]) > .06) curl2(c, z[0][0], z[0][1], p ? 20 : 28, z[1] > 0 ? 1 : -1, z[2], 2 + Math.abs(z[1]) * (p ? 2.6 : 3.6), z[1] === WK.full.Mk[i] ? Math.PI * .1 : Math.PI); pinD(c, z[0][0], z[0][1], p ? 5 : 6); }); } label(c, 'foot, then leg, at every moment of the stride', p ? W / 2 : 16, p ? 14 : 22, { size: sz, align: p ? 'center' : 'left', color: K.MUT });
    [['ankle, plantarflexor up', WK.full.Ma, WK.pub.ank, -.3, 2, [0, 1, 2], Q.f], ['knee, extensor up', WK.full.Mk, WK.pub.knee, -.45, 1, [0, .5, 1], Q.m]].forEach(function (r, k) { var y0 = p ? 426 + k * 194 : 60 + k * 224, y1 = p ? y0 + 124 : y0 + 144; part(ax, p ? 46 : 620, y0, W - 14, y1, 0, 100, r[3], r[4]); ax.frame({ grid: true, zero: true, xticks: k ? [0, 20, 40, 60, 80, 100] : [], yticks: r[5], yfmt: function (v) { return k ? fmt(v, 1) : d0(v); }, xlabel: k && !p ? 'One stride (%)' : '' }); ax.poly(wpts(r[2]), { color: K.MUT, width: p ? 3 : 4, dash: [8, 6] }); ax.poly(wpts(r[1]), { color: r[6], width: p ? 4 : 5 }); line(c, [[ax.X(WK.pc[i]), y0], [ax.X(WK.pc[i]), y1]], K.MUT, 1.6); dot(c, ax.X(WK.pc[i]), ax.Y(r[1][i]), p ? 6 : 8, r[6]); label(c, r[0] + ' (N·m/kg)', p ? 12 : 580, y0 - (p ? 42 : 24), { size: sz, color: r[6] }); var X = p ? 12 : 900, Y = p ? y0 - 20 : y0 - 24; label(c, 'ours ' + fmt(k ? H_.kne_pk : H_.ank_pk, 2), X, Y, { size: p ? 14 : 17, color: r[6] }); label(c, 'published ' + fmt(k ? H_.kne_pub : H_.ank_pub, 2), X + (p ? 90 : 112), Y, { size: p ? 14 : 17, color: K.MUT }); });
  }
  selfslide(node, b.ctl, 'The stride', 100, 46, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (q) { return Math.min(100, (q % 6.2) * 17.5); }); node._draw = draw; draw();
});
/* the same stride with the ma and the I alpha taken out of the equations */
D.register('dynstat', function (node) {
  var b = fig(node, 1180, 520, 430, 760), ax = b.ax, z = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18; ax.clear(); [['ankle, plantarflexor up', WK.full.Ma, WK.stat.Ma, -.3, 2, [0, 1, 2], Q.f, 'peak 1.738 and 1.737: 0.06 %'], ['knee, extensor up', WK.full.Mk, WK.stat.Mk, -.45, 1, [0, .5, 1], Q.m, 'in swing statics points the wrong way for most of it']].forEach(function (r, k) { var x0 = p ? 46 : 60 + k * 600, x1 = p ? W - 14 : x0 + 500, y0 = p ? 74 + k * 372 : 96, y1 = p ? y0 + 220 : 424, cur = r[1].map(function (v, i) { return r[2][i] + (v - r[2][i]) * z; }); part(ax, x0, y0, x1, y1, 0, 100, r[3], r[4]); ax.frame({ grid: true, zero: true, xticks: [0, 20, 40, 60, 80, 100], yticks: r[5], yfmt: function (v) { return k ? fmt(v, 1) : d0(v); }, xlabel: '' }); c.save(); c.fillStyle = tint(Q.l, .10); c.fillRect(ax.X(0), y0, ax.X(60) - ax.X(0), y1 - y0); c.restore(); c.save(); c.fillStyle = tint(Q.d, .35); c.beginPath(); WK.pc.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](ax.X(q), ax.Y(r[1][i])); }); for (var i = NW - 1; i >= 0; i--) c.lineTo(ax.X(WK.pc[i]), ax.Y(cur[i])); c.fill(); c.restore(); ax.poly(wpts(r[1]), { color: r[6], width: p ? 4 : 5 }); ax.poly(wpts(cur), { color: K.INK, width: p ? 3 : 3.6, dash: [8, 6] }); label(c, r[0] + ' (N·m/kg)', x0 - (p ? 34 : 30), y0 - (p ? 46 : 62), { size: sz + 1, color: r[6] }); label(c, r[7], x0 - (p ? 34 : 30), y0 - (p ? 20 : 30), { size: p ? 14 : 17 }); label(c, 'on the ground', ax.X(30), y1 - (p ? 12 : 16), { size: p ? 14 : 15, align: 'center', color: Q.l }); label(c, 'in the air', ax.X(80), y1 - (p ? 12 : 16), { size: p ? 14 : 15, align: 'center', color: K.MUT }); });
    label(c, z < .02 ? 'dashed: ma and Iα set to zero, as in static analysis' : z > .98 ? 'dashed: ma and Iα all in, the two lines are the same' : 'dashed: ' + d0(z * 100) + ' % of ma and Iα', W / 2, H - (p ? 24 : 24), { size: p ? 14.5 : 19, align: 'center' });
  }
  selfslide(node, b.ctl, 'ma and Iα in the equations', 100, 0, function (v) { return d0(v) + ' %'; }, function (v) { z = v / 100; draw(); }, function (q) { return 100 * keyE(q % 9, [[0, 1], [1.4, 1], [3.4, 0], [6.8, 0], [8.6, 1], [9, 1]]); }); node._draw = draw; draw();
});
/* the jump. u: the place in the clip of the person that goes with frame i of the recording */
var JP = window.DY20JUMP;
function ju(i) { return Math.max(0, Math.min(.999, .56 + (i - JP.takeoff) / (JP.land - JP.takeoff) * .275)); }
var JM = [['ankle', -1, 'f', 'ankR'], ['knee', 1, 'm', 'kneeR'], ['hip', -1, 'l', 'hipR']];
D.register('jump', function (node) {
  var b = fig(node, 1180, 500, 430, 790), ax = b.ax, i = 39, V = { az: 0, tl: 0 }, n = JP.n;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14.5 : 18, S = p ? 150 : 186, gy = p ? 400 : 462, x = p ? 200 : 250, air = i >= JP.takeoff && i < JP.land, t = (i - JP.takeoff) / JP.rate; ax.clear(); ground(c, 20, p ? W - 20 : 500, gy, K); var P = guy(c, 'jump', ju(i), x, gy, S, { floor: gy, az: V.az, tl: V.tl }), ca = Math.cos(V.az); if (P.B) { var A = P('ankR'), fy = JP.grf.fy[i], kf = p ? .16 : .20; if (!air && fy > 20) { var ox = A[0] + (JP.grf.cx[i] - JP.sk.Rankle[0][i]) / 1000 * S * ca; arrow(c, ox, gy, ox + JP.grf.fx[i] * kf * ca, gy - fy * kf, { color: K.INK, width: p ? 5 : 7 }); label(c, d0(fy) + ' N', ox + (p ? 12 : 16), gy - fy * kf + 4, { size: sz, plate: true }); } if (Math.abs(ca) > .5) JM.forEach(function (m) { var v = JP.M[m[0]][i], q = P(m[3]); if (Math.abs(v) > 8) curl2(c, q[0], q[1], p ? 19 : 25, v * m[1] * (ca > 0 ? 1 : -1) > 0 ? 1 : -1, Q[m[2]], 2 + Math.abs(v) * (p ? .04 : .055), m[0] === 'knee' ? 0 : Math.PI); }); } label(c, air ? 'in the air: no ground force' : t < 0 ? (i < JP.onset ? 'standing' : fmt(-t, 2) + ' s before take-off') : 'landing', p ? 14 : 20, p ? 16 : 24, { size: sz + 2, color: air ? Q.d : K.INK });
    part(ax, p ? 46 : 610, p ? 500 : 104, W - 14, H - (p ? 48 : 54), 0, n - 1, -40, 165); c.save(); c.fillStyle = tint(Q.d, .14); c.fillRect(ax.X(JP.takeoff), ax.Y(165), ax.X(JP.land) - ax.X(JP.takeoff), ax.Y(-40) - ax.Y(165)); c.restore(); ax.frame({ grid: true, zero: true, xticks: [10, 30, 50, 70, 90], xfmt: function (v) { return num((v - 50) / 40, 1); }, yticks: [0, 50, 100, 150], xlabel: 'Time from take-off (s)' }); JM.forEach(function (m) { ax.poly(JP.M[m[0]].map(function (v, k) { return [k, v]; }), { color: Q[m[2]], width: p ? 4 : 5 }); }); line(c, [[ax.X(i), ax.Y(-40)], [ax.X(i), ax.Y(165)]], K.MUT, 1.6); JM.forEach(function (m) { dot(c, ax.X(i), ax.Y(JP.M[m[0]][i]), p ? 6 : 8, Q[m[2]]); }); label(c, 'moment of the right leg, extensor up (N·m)', p ? 12 : 570, p ? 446 : 24, { size: p ? 14 : 18 }); JM.forEach(function (m, k) { label(c, m[0] + ' ' + num(JP.M[m[0]][i], 0), (p ? 12 : 570) + k * (p ? 138 : 190), p ? 474 : 62, { size: p ? 17 : 24, color: Q[m[2]] }); }); label(c, 'air', (ax.X(JP.takeoff) + ax.X(JP.land)) / 2, ax.Y(165) + (p ? 14 : 16), { size: p ? 14 : 15, align: 'center', color: Q.d });
  }
  selfslide(node, b.ctl, 'The jump', JP.n - 1, 39, function (v) { return num((v - JP.takeoff) / JP.rate, 2) + ' s'; }, function (v) { i = Math.max(0, Math.min(n - 1, Math.round(v))); draw(); }, function (q) { return Math.min(n - 1, 6 + (q % 6.4) * 15); }); node._draw = draw; turnable(node, b, V, 0, 0, b.port ? b.W : 520, b.port ? 410 : b.H, draw); draw();
});
D.register('jpeaks', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, pk = [['knee', 39, 151, 'm', '0.28 s'], ['hip', 41, 62, 'l', '0.23 s'], ['ankle', 47, 84, 'f', '0.07 s']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, e = still() ? 50 : Math.min(50, 26 + (s % 7.5) * 4.6); ax.clear(); label(c, 'the push-off (N·m)', 14, p ? 16 : 22, { size: sz }); part(ax, p ? 46 : 60, p ? 44 : 56, W - 16, H - (p ? 50 : 60), 26, 50, -30, 175); ax.frame({ grid: true, zero: true, xticks: [30, 34, 38, 42, 46, 50], xfmt: function (v) { return num((v - 50) / 40, 1); }, yticks: [0, 50, 100, 150], xlabel: 'Time to take-off (s)' }); pk.forEach(function (r) { var A = JP.M[r[0]], P = [], j; for (j = 26; j <= Math.floor(e); j++) P.push([j, A[j]]); if (e < 50) P.push([e, lin(A, e)]); ax.poly(P, { color: Q[r[3]], width: p ? 5 : 6 }); }); pk.forEach(function (r, m) { if (e < r[1]) return; var X = ax.X(r[1]), Y = ax.Y(JP.M[r[0]][r[1]]); line(c, [[X, Y], [X, ax.Y(0)]], Q[r[3]], 2, [5, 5]); dot(c, X, Y, p ? 8 : 10, Q[r[3]]); label(c, (m + 1) + '  ' + r[0] + ' ' + r[2], X + (m === 0 ? -(p ? 14 : 18) : m === 1 ? -(p ? 14 : 18) : (p ? -4 : 0)), Y - (m === 1 ? (p ? -2 : -4) : (p ? 20 : 26)), { size: sz + 1, align: m === 2 ? 'center' : 'right', color: Q[r[3]], plate: true }); });
  }, 7);
});



D.boot();

})();
