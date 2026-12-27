/* ============================================================
   EPHE 341: Basic math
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
function minus(s) { return String(s).replace(/-/g, '−'); }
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
window.CAST = {};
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
  var at = function (p) { var X = p[0] - ab[0], Y = p[1] - ab[1], C_ = Math.cos(rot), S_ = Math.sin(rot); return [x + f * S * (ab[0] + X * C_ - Y * S_), gy - S * (ab[1] + X * S_ + Y * C_)]; }, P = function (n) { return B.j[n] ? at(B.j[n]) : [x, gy]; }; P.com = at(B.com); P.B = B; P.at = at; P.again = function (k, part) { var z = {}, q; for (q in o) z[q] = o[q]; z.part = part; z.alpha = null; z.floor = null; guy(k, name, u, x, gy, S, z); }; return P;
}
/* the picture plane of a clip turned by az about the vertical and tilted by tl */
function viewOf(name, o) { var q = P3.clip(name), m = q && (q.m || q.f), r = m ? m.v[0] : [1, 0, 0], a = o.az || 0, t = o.tl || 0, R = [r[0] * Math.cos(a) - r[1] * Math.sin(a), r[0] * Math.sin(a) + r[1] * Math.cos(a), 0], l = Math.hypot(R[0], R[1]) || 1; R = [R[0] / l, R[1] / l, 0]; var E = [R[1], -R[0], 0]; return [R, [-E[0] * Math.sin(t), -E[1] * Math.sin(t), Math.cos(t)]]; }

/* ---------------- small tools of this lecture ---------------------------- */
var DEG = Math.PI / 180, TAU = 2 * Math.PI;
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




/* ---------------- for the bodies in space ------------------------------- */
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }

/* ---------------- lines, angles and triangles ----------------------------
   angles in degrees, anticlockwise from the x-axis */
/* a label beside the middle of a side, away from the point o */
function beside(c, s, p, q, o, d, op) { var x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, nx = -(q[1] - p[1]), ny = q[0] - p[0], L = Math.hypot(nx, ny) || 1, k = ((x - o[0]) * nx + (y - o[1]) * ny) < 0 ? -1 : 1, w = wtext(c, s, op.size); nx *= k / L; ny *= k / L; d = d * .6 + Math.abs(nx) * w / 2 + Math.abs(ny) * op.size * .55; label(c, s, x + nx * d, y + ny * d, { size: op.size, color: op.color, align: 'center', plate: op.plate }); }
function dir(p, q) { return Math.atan2(p[1] - q[1], q[0] - p[0]) / DEG; }
/* the angle of the corner p between q and r, as [from, to] */
function corner(p, q, r) { var a = dir(p, q), b = dir(p, r), d = ((b - a) % 360 + 360) % 360; return d > 180 ? [b, b + 360 - d] : [a, a + d]; }


/* ---------------- numbers as pieces ------------------------------------- */
function ck(t, T) { return ((t % T) + T) % T; }
function piece(c, x, y, w, h, col, s, sz) { c.save(); c.fillStyle = col; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, 6); c.fill(); c.restore(); if (s) label(c, s, x + w / 2, y + h / 2 + 1, { size: sz || 20, align: 'center', color: light() ? '#fff' : '#0f1a2c' }); }
function eqn(c, parts, x, y, sz) { /* [[text, colour], …] in the middle of x */ var w = 0; parts.forEach(function (p) { w += wtext(c, p[0], sz); }); x -= w / 2; parts.forEach(function (p) { label(c, p[0], x, y, { size: sz, color: p[1] || C().INK }); x += wtext(c, p[0], sz); }); }
function ABC() { var K = C(); return [K.ACC, K.BLUE, K.GRN]; }

/* THE NUMBER LINE: numbers of the course come up one after another */
var NL = [[0, '0'], [2.5, '2.5'], [-4, '−4'], [1 / 3, '1/3'], [-9.81, '−9.81'], [Math.PI, 'π'], [Math.SQRT2, '√2'], [7, '7']];
D.register('numline', function (node) {
  var b = fig(node, 1160, 210, 430, 200, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), y = p ? 112 : 118, x0 = p ? 26 : 60, x1 = b.W - x0, X = function (v) { return b.W / 2 + v * (p ? 16.4 : 46); }, i; arrow(c, b.W / 2, y, x1 + 8, y, { color: K.INK, width: 4 }); arrow(c, b.W / 2, y, x0 - 8, y, { color: K.INK, width: 4 }); label(c, '−∞', x0, y + 32, { size: p ? 20 : 26, align: 'center' }); label(c, '+∞', x1, y + 32, { size: p ? 20 : 26, align: 'center' });
    for (i = -10; i <= 10; i++) { line(c, [[X(i), y - 9], [X(i), y + 9]], K.INK, 2.4); if (p ? i % 5 === 0 : i % 2 === 0) label(c, d0(i), X(i), y + 30, { size: p ? 16 : 19, align: 'center' }); }
    var k = one ? 99 : Math.floor(t / 1.7) % (NL.length + 1), f = one ? 1 : ease((t % 1.7) / .4); NL.forEach(function (n, j) { if (j > k && k < NL.length) return; var hot = j === k, up = j === k ? -26 * (1 - f) : 0, tall = !p && (j === 3 || j === 6); if (one && p && [3, 5, 6].indexOf(j) >= 0) return; c.save(); if (hot) c.globalAlpha = f; dot(c, X(n[0]), y + up, hot ? 10 : 7, hot ? K.ACC : K.BLUE); if (hot || one || !p) label(c, n[1], X(n[0]) + (p ? 0 : j === 6 ? 16 : 0), y - (tall ? 62 : hot ? 66 : 34) + up, { size: hot ? (p ? 26 : 32) : p ? 17 : 21, align: 'center', color: hot ? K.ACC : K.BLUE }); c.restore(); });
  }, 0);
});

/* COMMUTATIVE: two bars change places; a block of dots turns by a quarter */
D.register('commut', function (node) {
  var b = fig(node, 620, 420, 430, 420, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), CL = ABC(), one = still(), s = ck(t, 6), q = one ? 0 : s < 1.4 ? 0 : s < 2.6 ? ease((s - 1.4) / 1.2) : s < 4.4 ? 1 : ease(1 - (s - 4.4) / 1.2), W = b.W, u = p ? 44 : 60, A = 3, B = 2, x = W / 2 - u * (A + B) / 2, y = p ? 82 : 78, h = 54, up = Math.sin(q * Math.PI) * 46;
    label(c, 'Addition', W / 2, 16, { size: 20, align: 'center', color: K.MUT }); piece(c, x + B * u * q, y - up, A * u, h, CL[0], 'a = 3', 20); piece(c, x + A * u * (1 - q), y + up, B * u, h, CL[1], 'b = 2', 20); span(c, x, y + h + 44, x + u * 5, y + h + 44, K.INK); eqn(c, q < .5 ? [['a', CL[0]], [' + '], ['b', CL[1]], [' = 5']] : [['b', CL[1]], [' + '], ['a', CL[0]], [' = 5']], W / 2, y + h + 72, 26);
    var y2 = 262, cx = W / 2 - (p ? 90 : 120), cy = y2 + 100, g = p ? 38 : 42, i, j; label(c, 'Multiplication', W / 2, y2, { size: 20, align: 'center', color: K.MUT }); for (i = 0; i < 3; i++) for (j = 0; j < 2; j++) { var X = (i - 1) * g, Y = (j - .5) * g, a = q * Math.PI / 2; c.save(); c.fillStyle = K.VIO; c.beginPath(); c.arc(cx + X * Math.cos(a) - Y * Math.sin(a), cy + X * Math.sin(a) + Y * Math.cos(a), 14, 0, 7); c.fill(); c.restore(); }
    eqn(c, q < .5 ? [['3', CL[0]], [' × '], ['2', CL[1]], [' = 6']] : [['2', CL[1]], [' × '], ['3', CL[0]], [' = 6']], W / 2 + (p ? 96 : 110), cy, p ? 26 : 32);
  }, 0);
});

/* ASSOCIATIVE: the bracket moves, the pieces stay in their order */
D.register('assoc', function (node) {
  var b = fig(node, 620, 400, 430, 390, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), CL = ABC(), one = still(), s = ck(t, 8), k = one ? 0 : s < 4 ? 0 : 1, f = one ? 1 : ease(ck(s, 4) / .5) * ease((4 - ck(s, 4)) / .4), W = b.W, u = p ? 41 : 58, V = [2, 3, 4], x0 = W / 2 - u * 4.5, y = 74, h = 54, x = x0, E = [];
    label(c, 'Addition', W / 2, 18, { size: 20, align: 'center', color: K.MUT }); V.forEach(function (v, i) { piece(c, x, y, v * u, h, CL[i], String(v), 24); E.push(x); x += v * u; }); E.push(x);
    var m = k ? [1, 3] : [0, 2]; c.save(); c.globalAlpha = f; c.strokeStyle = K.VIO; c.lineWidth = 5; c.beginPath(); c.roundRect(E[m[0]] - 5, y - 8, E[m[1]] - E[m[0]] + 10, h + 16, 12); c.stroke(); c.restore();
    var sz = p ? 21 : 26, t2 = function (o, r1, r2) { return k ? [['2', CL[0]], [o], ['(', K.VIO], ['3', CL[1]], [o], ['4', CL[2]], [')', K.VIO], [' = 2' + o + r2]] : [['(', K.VIO], ['2', CL[0]], [o], ['3', CL[1]], [')', K.VIO], [o], ['4', CL[2]], [' = ' + r1 + o + '4']]; }; eqn(c, t2(' + ', 5, 7).concat([[' = 9']]), W / 2, y + h + 42, sz);
    label(c, 'Multiplication', W / 2, 238, { size: 20, align: 'center', color: K.MUT }); eqn(c, t2(' × ', 6, 12).concat([[' = 24']]), W / 2, 282, sz);
    /* 24 dots in groups */
    var g = p ? 15 : 19, n = k ? 2 : 4, per = 24 / n, cw = k ? 4 : 3, rw = per / cw, gw = cw * g + 24, i, j; for (i = 0; i < n; i++) for (j = 0; j < per; j++) { c.save(); c.globalAlpha = f; c.fillStyle = k ? CL[0] : CL[2]; c.beginPath(); c.arc(W / 2 + (i - (n - 1) / 2) * gw + (j % cw - (cw - 1) / 2) * g, 346 + (Math.floor(j / cw) - (rw - 1) / 2) * g, g * .36, 0, 7); c.fill(); c.restore(); }
  }, 0);
});

/* DISTRIBUTIVE: one rectangle, cut in two */
D.register('distr', function (node) {
  var b = fig(node, 620, 400, 430, 380, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), CL = ABC(), one = still(), s = ck(t, 7), q = one ? 1 : s < 1.6 ? 0 : s < 2.6 ? ease(s - 1.6) : s < 6 ? 1 : ease(7 - s), W = b.W, u = p ? 40 : 56, A = 3, B = 4, D_ = 3, gap = 34 * q, x = W / 2 - u * 3.5 - gap / 2, y = 56, i, j;
    [[B, CL[1], 0], [D_, CL[2], B * u + gap]].forEach(function (z) { for (i = 0; i < z[0]; i++) for (j = 0; j < A; j++) piece(c, x + z[2] + i * u, y + j * u, u, u, tint(z[1], .85)); });
    span(c, x - 20, y, x - 20, y + A * u, CL[0]); label(c, 'a = 3', x - 32, y + A * u / 2, { size: p ? 17 : 22, align: 'right', color: CL[0] }); if (q > .5) label(c, 'a', x + B * u + gap / 2, y + A * u / 2, { size: 22, align: 'center', color: CL[0] }); label(c, 'b = 4', x + B * u / 2, y - 22, { size: p ? 18 : 22, align: 'center', color: CL[1] }); label(c, 'c = 3', x + B * u + gap + D_ * u / 2, y - 22, { size: p ? 18 : 22, align: 'center', color: CL[2] });
    var yy = y + A * u + (p ? 50 : 54), sz = p ? 24 : 30; eqn(c, [['3', CL[0]], ['('], ['4', CL[1]], [' + '], ['3', CL[2]], [') = 3 × 7 = 21']], W / 2, yy, sz); c.save(); c.globalAlpha = .12 + .88 * q; eqn(c, [['(3', CL[0]], [' × '], ['4)', CL[1]], [' + '], ['(3', CL[0]], [' × '], ['3)', CL[2]], [' = 12 + 9 = 21']], W / 2, yy + (p ? 42 : 50), p ? 21 : 27); c.restore();
  }, 3);
});

/* LAW 8: a fractional power, worked out both ways */
D.register('root8', function (node) {
  var b = fig(node, 1160, 300, 430, 480, false), c = b.ax.c, p = b.port;
  function pw(x, y, B, e, sz, col) { label(c, B, x, y, { size: sz, color: col }); x += wtext(c, B, sz); if (e) { label(c, e, x + 1, y - sz * .42, { size: sz * .62, color: col }); x += wtext(c, e, sz * .62) + 3; } return x; }
  function root(x, y, s, e, sz, col) { var w = wtext(c, s, sz) + (e ? wtext(c, e, sz * .62) + 6 : 0); line(c, [[x, y + 2], [x + sz * .14, y - sz * .04], [x + sz * .34, y + sz * .5], [x + sz * .6, y - sz * .82], [x + sz * .66 + w + 6, y - sz * .82]], col, 3.4); pw(x + sz * .72, y, s, e, sz, col); return x + sz * .8 + w + 6; }
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), n = one ? 9 : Math.floor(ck(t, 9) / 1.4), sz = p ? 32 : 44, T = [['do the division first', K.BLUE], ['do the root last', K.GRN]];
    T.forEach(function (z, i) { var x = p ? 20 : 40 + i * 580, y = p ? 60 + i * 230 : 70, w = p ? 390 : 520; c.save(); c.fillStyle = tint(z[1], light() ? .08 : .18); c.beginPath(); c.roundRect(x, y - 46, w, p ? 206 : 246, 14); c.fill(); c.restore(); label(c, z[0], x + 24, y - 14, { size: p ? 18 : 21, color: z[1] }); var X = x + 24, Y = y + (p ? 46 : 58), st = function (k, f) { c.save(); c.globalAlpha = n >= k ? 1 : .12; f(); c.restore(); };
      st(0, function () { X = pw(X, Y, '3', '4/2', sz, K.INK); }); st(1, function () { label(c, ' = ', X, Y, { size: sz }); X += wtext(c, ' = ', sz); if (i === 0) X = pw(X, Y, '3', '2', sz, z[1]); else X = root(X, Y, '3', '4', sz, z[1]); });
      X = x + 24; Y += p ? 62 : 82; if (i === 0) st(3, function () { label(c, '= 3 × 3 = 9', X, Y, { size: sz, color: K.INK }); }); else { st(2, function () { label(c, '= ', X, Y, { size: sz }); X = root(X + wtext(c, '= ', sz), Y, '81', '', sz, K.INK); }); st(3, function () { label(c, ' = 9', X, Y, { size: sz, color: K.INK }); }); } });
  }, 0);
});

/* ============================================================
   THE TWENTY-FOUR, both sides worked out with any numbers
   ============================================================ */
var TH = [['a − b = a + (−b)', function (a, b) { return [a - b, a + -b]; }], ['a − (−b) = a + b', function (a, b) { return [a - -b, a + b]; }], ['(−1)(a) = −a', function (a) { return [-1 * a, -a]; }], ['a(b + c) = a·b + a·c', function (a, b, c) { return [a * (b + c), a * b + a * c]; }], ['a(b − c) = a·b − a·c', function (a, b, c) { return [a * (b - c), a * b - a * c]; }], ['−(a + b) = −a − b', function (a, b) { return [-(a + b), -a - b]; }], ['−(a − b) = −a + b', function (a, b) { return [-(a - b), -a + b]; }], ['−(−a) = a', function (a) { return [a, a]; }],
  ['(−a)(−b) = a·b', function (a, b) { return [-a * -b, a * b]; }], ['a(1/b) = a/b', function (a, b) { return [a * (1 / b), a / b]; }], ['−1/a = 1/−a', function (a) { return [-1 / a, 1 / -a]; }], ['−a/−b = a/b', function (a, b) { return [-a / -b, a / b]; }], ['(1/a)(1/b) = 1/(a·b)', function (a, b) { return [1 / a / b, 1 / (a * b)]; }], ['a/b + c/d = (a·d + b·c)/(b·d)', function (a, b, c, d) { return [a / b + c / d, (a * d + b * c) / (b * d)]; }], ['(a/b)(c/d) = (a·c)/(b·d)', function (a, b, c, d) { return [a / b * c / d, a * c / (b * d)]; }], ['(a/b)/(c/d) = (a/b)(d/c)', function (a, b, c, d) { return [a / b / (c / d), a / b * d / c]; }]];
var LX = [['cⁿ · cᵐ = cⁿ⁺ᵐ', function (c, n, m) { return [Math.pow(c, n) * Math.pow(c, m), Math.pow(c, n + m)]; }], ['x⁰ = 1', function (c) { return [Math.pow(c, 0), 1]; }], ['x⁻ⁿ = 1/xⁿ', function (c, n) { return [Math.pow(c, -n), 1 / Math.pow(c, n)]; }], ['cᵐ / cⁿ = cᵐ⁻ⁿ', function (c, n, m) { return [Math.pow(c, m) / Math.pow(c, n), Math.pow(c, m - n)]; }], ['(cⁿ)ᵐ = cⁿᵐ', function (c, n, m) { return [Math.pow(Math.pow(c, n), m), Math.pow(c, n * m)]; }], ['(c·d)ⁿ = cⁿ · dⁿ', function (c, n) { return [Math.pow(c * 3, n), Math.pow(c, n) * Math.pow(3, n)]; }], ['(c/d)ⁿ = cⁿ / dⁿ', function (c, n) { return [Math.pow(c / 3, n), Math.pow(c, n) / Math.pow(3, n)]; }], ['xᵐᐟⁿ = ⁿ√(xᵐ)', function (c, n, m) { return [Math.pow(c, m / n), Math.pow(Math.pow(c, m), 1 / n)]; }]];
function nice(v) { if (Math.abs(v) >= 1e7) return v.toExponential(3).replace('e+', ' × 10^'); if (v !== 0 && Math.abs(v) < 1e-3) return minus(v.toExponential(2)).replace('e−', ' × 10^−'); return minus(String(Math.round(v * 1e4) / 1e4)); }
D.register('exponents', function (node) {
  var b = fig(node, 1160, 316, 430, 860), c = b.ax.c, p = b.port, tab = 'expo', B = 2, n = 3, m = 5;
  function draw() {
    b.ax.clear(); var K = C(), ex = tab === 'expo', L = ex ? LX : TH, nc = p ? (ex ? 1 : 1) : ex ? 4 : 2, rows = Math.ceil(L.length / nc), w = b.W / nc, h = b.H / rows;
    L.forEach(function (z, i) { var col = ex ? i % nc : Math.floor(i / rows), row = ex ? Math.floor(i / nc) : i % rows, x = col * w + 6, y = row * h + 5, r = ex ? z[1](B, n, m) : z[1](B, n, m, 4), S = nice(r[0]) + ' = ' + nice(r[1]), ok = Math.abs(r[0] - r[1]) <= 1e-9 * Math.max(1, Math.abs(r[0])); c.save(); c.fillStyle = tint(ex ? K.BLUE : K.VIO, light() ? .06 : .16); c.beginPath(); c.roundRect(x, y, w - 12, h - 10, 10); c.fill(); c.restore();
      if (ex && !p) { label(c, String(i + 1), x + 16, y + 28, { size: 18, color: K.ACC }); label(c, z[0], x + 42, y + 30, { size: 25 }); label(c, ok ? '✓' : '✗', x + 16, y + h - 40, { size: 22, color: K.GRN }); var sz = 21; while (wtext(c, S, sz) > w - 62 && sz > 12) sz -= .5; if (sz < 15) { sz = 18; label(c, nice(r[0]), x + 42, y + h - 62, { size: sz, color: K.GRN }); label(c, '= ' + nice(r[1]), x + 42, y + h - 34, { size: sz, color: K.GRN }); } else label(c, S, x + 42, y + h - 40, { size: sz, color: K.GRN }); }
      else { var s1 = p ? 17 : 19, yy = y + (h - 10) / 2; if (p && ex) { label(c, (i + 1) + '', x + 12, y + 28, { size: 17, color: K.ACC }); label(c, z[0], x + 38, y + 30, { size: 22 }); label(c, '✓ ' + S, x + 38, y + 66, { size: S.length > 34 ? 14 : 17, color: K.GRN }); } else if (p) { label(c, (i + 1) + '', x + 8, yy, { size: 14, color: K.ACC }); label(c, z[0], x + 32, yy, { size: z[0].length > 22 ? 14 : 16 }); label(c, '✓ ' + S.split(' = ')[0], x + w - 20, yy, { size: 15, align: 'right', color: K.GRN }); } else { label(c, (i + 1) + '', x + 12, yy, { size: 17, color: K.ACC }); label(c, z[0], x + 46, yy, { size: s1 }); label(c, '✓ ' + S, x + w - 26, yy, { size: s1 - 2, align: 'right', color: K.GRN }); } } });
  }
  var names = { expo: ['The base', 'The first power', 'The second power'], thm: ['a', 'b', 'c'] }, r1 = ctlRow(b.ctl), S = []; keepOut(seg(r1, [['expo', 'The eight laws of exponents'], ['thm', 'The sixteen theorems']], 'expo', function (v) { tab = v; S.forEach(function (s, i) { s.row.querySelector('.ictl-l').innerHTML = names[tab][i]; }); draw(); })); var r2 = ctlRow(b.ctl);
  var on = false, raf = 0, t0 = 0, SEQ = [[2, 3, 5], [5, 2, 3], [3, 4, 2], [7, 4, 2], [4, 3, 3], [9, 2, 5]], last = -1; function stop() { on = false; cancelAnimationFrame(raf); }
  [[2, 9, B, function (v) { B = v; }], [1, 6, n, function (v) { n = v; }], [1, 6, m, function (v) { m = v; }]].forEach(function (z, i) { var s = slider(p ? b.ctl : r2, names.expo[i], z[0], z[1], 1, z[2], d0, function (v) { if (on) return; z[3](v); draw(); }); ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { s.input.addEventListener(e, stop, { passive: true }); }); S.push(s); });
  function put(q) { B = q[0]; n = q[1]; m = q[2]; S.forEach(function (s, i) { s.quiet(q[i]); }); draw(); }
  function loop(ts) { if (!t0) t0 = ts; var k = Math.floor((ts - t0) / 2600) % SEQ.length; if (k !== last) { last = k; put(SEQ[k]); } if (on) raf = requestAnimationFrame(loop); }
  node._draw = draw; draw(); node._start = function () { stop(); if (still()) return; on = true; t0 = 0; last = -1; raf = requestAnimationFrame(loop); }; node._stop = function () { stop(); put(SEQ[0]); };
});

/* ============================================================
   THE TWO SIDES OF AN EQUATION on a balance: the same is done to both
   ============================================================ */
var BAL = [['(3x + 7)/11', '2', ''], ['3x + 7', '2(11)', 'multiply both sides by 11'], ['3x', '2(11) − 7', 'subtract 7 from both sides'], ['x', '(2(11) − 7)/3', 'divide both sides by 3'], ['x', '5', '']];
D.register('balance', function (node) {
  var b = fig(node, 620, 330, 430, 320, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), T = 2.9, s = one ? 0 : ck(t, T * 6), i = one ? 4 : Math.min(4, Math.floor(s / T)), q = one ? 2.9 : ck(s, T), W = b.W, cx = W / 2, y = p ? 96 : 100, L = p ? 118 : 178, a = i > 0 && i < 4 && q < 1.1 ? .10 * Math.sin(q * 5.7) * Math.exp(-q * 1.6) * (q < .02 ? 0 : 1) : 0, bw = p ? 176 : 236, end = function (d) { return [cx + d * L * Math.cos(a), y + d * L * Math.sin(a)]; };
    line(c, [[cx, y], [cx, y + 148]], K.INK, 8); line(c, [[cx - 70, y + 150], [cx + 70, y + 150]], K.INK, 10); var e0 = end(-1), e1 = end(1); line(c, [e0, e1], K.INK, 8); dot(c, cx, y, 9, K.INK);
    [e0, e1].forEach(function (e, k) { var col = k ? K.BLUE : K.ACC, yy = e[1] + 62; line(c, [e, [e[0] - bw / 2 + 14, yy + 20]], K.MUT, 2.4); line(c, [e, [e[0] + bw / 2 - 14, yy + 20]], K.MUT, 2.4); c.save(); c.fillStyle = tint(col, light() ? .14 : .32); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.roundRect(e[0] - bw / 2, yy, bw, 52, 10); c.fill(); c.stroke(); c.restore(); var S = BAL[i][k], sz = p ? 21 : 28; while (wtext(c, S, sz) > bw - 16) sz -= 1; c.save(); c.globalAlpha = one ? 1 : ease(q / .5); label(c, S, e[0], yy + 27, { size: sz, align: 'center', color: K.INK }); c.restore(); });
    label(c, '=', cx, y - 34, { size: 34, align: 'center' }); label(c, i === 4 ? 'x = 5' : BAL[i][2] || 'find x', cx, y + 194, { size: i === 4 ? 30 : p ? 21 : 25, align: 'center', color: i === 4 ? K.ACC : K.VIO });
  }, 0);
});

/* THE RUNNER of the example: 2 m/s to 8 m/s over 15 m at 2 m/s² */
D.register('speedup', function (node) {
  var b = fig(node, 620, 214, 430, 220, false), c = b.ax.c, p = b.port, ph = [], TT = 3;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 2.2 : Math.min(TT, ck(t, 4.4)), v = 2 + 2 * s, x = 2 * s + s * s, W = b.W, x0 = p ? 40 : 56, k = (W - 2 * x0 - (p ? 34 : 56)) / 15, y = p ? 158 : 164, S = p ? 56 : 60, X = x0 + x * k; ground(c, 8, W - 8, y, K); [0, 5, 10, 15].forEach(function (m) { line(c, [[x0 + m * k, y], [x0 + m * k, y + 12]], K.INK, 2.4); label(c, m + ' m', x0 + m * k, y + 32, { size: p ? 15 : 17, align: 'center' }); });
    guy(c, 'run', (x / 2.1) % 1, X, y, S, { who: 'nia', floor: y }); arrow(c, X, y - S * 2.15, X + v * (p ? 9 : 13), y - S * 2.15, { color: K.GRN, width: 6 }); label(c, v.toFixed(1) + ' m/s', Math.max(46, Math.min(W - 50, X + v * (p ? 4.5 : 6.5))), y - S * 2.15 - 22, { size: p ? 18 : 21, align: 'center', color: K.GRN });
  }, 0);
});

/* ============================================================
   THE THREE KINDS OF EQUATION, with the answer drawn
   ============================================================ */
function grid2(ax, x0, y0, x1, y1, X, Y, tx, ty, sz) { var c = ax.c, K = C(); part(ax, x0, y0, x1, y1, X[0], X[1], Y[0], Y[1]); tx.forEach(function (v) { line(c, [[ax.X(v), y0], [ax.X(v), y1]], K.GRID, 1.3); label(c, minus(String(v)), ax.X(v), y1 + sz, { size: sz, align: 'center' }); }); ty.forEach(function (v) { line(c, [[x0, ax.Y(v)], [x1, ax.Y(v)]], K.GRID, 1.3); label(c, minus(String(v)), x0 - 8, ax.Y(v), { size: sz, align: 'right' }); }); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.INK, 2.6); if (X[0] <= 0) line(c, [[ax.X(0), y0], [ax.X(0), y1]], K.INK, 2.6); }
function inBox(c, x0, y0, x1, y1, f) { c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); f(); c.restore(); }
function crossing(ax, x0, y0, x1, y1, q, sz) { var c = ax.c, K = C(); grid2(ax, x0, y0, x1, y1, [-1, 4], [-1, 5], [0, 1, 2, 3], [1, 2, 3, 4], sz); inBox(c, x0, y0, x1, y1, function () { [[function (x) { return 3 - x; }, K.ACC, 0], [function (x) { return 4 - 2 * x; }, K.GRN, 1]].forEach(function (z) { var f = ease(Math.max(0, Math.min(1, q - z[2]))), e = -1 + 5 * f; if (f > .01) line(c, [[ax.X(-1), ax.Y(z[0](-1))], [ax.X(e), ax.Y(z[0](e))]], z[1], 5); }); }); if (q > .6) label(c, 'x + y = 3', ax.X(2.55), ax.Y(1.05), { size: sz + 3, color: K.ACC, plate: true }); if (q > 1.6) label(c, '2x + y = 4', ax.X(.42), ax.Y(3.9), { size: sz + 3, color: K.GRN, plate: true }); if (q > 2.1) { line(c, [[ax.X(1), ax.Y(0)], [ax.X(1), ax.Y(2)], [ax.X(0), ax.Y(2)]], K.VIO, 2.4, [6, 6]); dot(c, ax.X(1), ax.Y(2), 10, K.VIO); label(c, 'x = 1, y = 2', ax.X(1) + 20, ax.Y(2) - 16, { size: sz + 6, color: K.VIO, plate: true }); } }
function parab(ax, x0, y0, x1, y1, q, sz, frac) { var c = ax.c, K = C(), f = function (x) { return -2 * x * x + 5 * x - 2; }; grid2(ax, x0, y0, x1, y1, [-.4, 2.8], [-2.4, 1.8], [0, .5, 1, 1.5, 2, 2.5], [-2, -1, 1], sz); inBox(c, x0, y0, x1, y1, function () { var L = [], e = -.4 + 3.2 * Math.min(1, q), x; for (x = -.4; x <= e; x += .02) L.push([ax.X(x), ax.Y(f(x))]); if (L.length > 1) line(c, L, K.BLUE, 5.5); }); label(c, 'y = −2x² + 5x − 2', ax.X(1.25), ax.Y(1.5), { size: sz + 3, align: 'center', color: K.BLUE, plate: true }); [[.5, 'x = ' + (frac ? '½' : '0.5'), .32, -1], [2, 'x = 2', .8, 1]].forEach(function (z) { if (q > z[2]) { dot(c, ax.X(z[0]), ax.Y(0), 10, K.ACC); label(c, z[1], ax.X(z[0]) + z[3] * 16, ax.Y(0) + (z[3] < 0 ? -22 : -22), { size: sz + 6, align: z[3] < 0 ? 'right' : 'left', color: K.ACC, plate: true }); } }); }
D.register('two', function (node) { var b = fig(node, 600, 420, 430, 360, false), p = b.port; plays(node, function (t) { b.ax.clear(); crossing(b.ax, p ? 34 : 44, 10, b.W - 12, b.H - 30, still() ? 9 : ck(t, 8), p ? 15 : 17); }, 0); });
D.register('quad', function (node) { var b = fig(node, 560, 430, 430, 360, false), p = b.port; plays(node, function (t) { b.ax.clear(); parab(b.ax, p ? 34 : 44, 10, b.W - 12, b.H - 30, still() ? 9 : ck(t, 8) / 3, p ? 15 : 17, true); }, 0); });
var EQS = { one: ['(3x + 7)/11 = 2,  find x', [['multiply both sides by 11', '3x + 7 = 2(11)'], ['subtract 7 from both sides', '3x = 2(11) − 7'], ['divide both sides by 3', 'x = (22 − 7)/3 = 15/3 = 5']], 'x = 5'], two: ['x + y = 3  and  2x + y = 4,  find x and y', [['isolate one variable', 'x = 3 − y'], ['substitute into the second', '2(3 − y) + y = 4'], ['solve', '6 − 2y + y = 4,  y = 2'], ['back-substitute', 'x + 2 = 3,  x = 1']], 'x = 1, y = 2'], quad: ['−2x² + 5x − 2 = 0,  find x', [['the quadratic formula', 'x = (−b ± √(b² − 4ac)) / 2a'], ['substitute', 'x = (−5 ± √(25 − 16)) / −4'], ['so', 'x = (−5 ± 3) / −4 = 0.5 or 2']], 'x = 0.5 and x = 2'] };
D.register('solver', function (node) {
  var b = fig(node, 1160, 410, 430, 760), ax = b.ax, c = ax.c, p = b.port, k = 'quad', T0 = 0, now = 0;
  function draw(t) {
    now = t; ax.clear(); var K = C(), one = still(), E = EQS[k], n = E[1].length, q = one ? 99 : ck(t - T0, n * 2.4 + 5.5), i = Math.floor(q / 2.4), done = one || i >= n, x0 = p ? 34 : 60, y0 = p ? 10 : 12, x1 = p ? 418 : 580, y1 = p ? 290 : 372, sz = p ? 15 : 18, r = done ? (one ? 9 : (q - n * 2.4) / 1) : 0;
    if (k === 'one') { var y = (y0 + y1) / 2, X = function (v) { return x0 + 10 + (v + 1) / 9 * (x1 - x0 - 20); }, v; line(c, [[X(-1), y], [X(8), y]], K.INK, 4); for (v = -1; v <= 8; v++) { line(c, [[X(v), y - 9], [X(v), y + 9]], K.INK, 2.6); label(c, d0(v), X(v), y + 32, { size: sz + 1, align: 'center' }); } if (done) { var g = one ? 1 : ease(r); dot(c, X(5), y - 60 * (1 - g), 13, K.ACC); label(c, 'x = 5', X(5), y - 46 - 40 * (1 - g), { size: 30, align: 'center', color: K.ACC }); } }
    else if (k === 'two') crossing(ax, x0, y0, x1, y1, done ? (one ? 9 : r * 1.5) : 0, sz); else parab(ax, x0, y0, x1, y1, done ? (one ? 9 : r / 2) : 0, sz);
    var x = p ? 14 : 660, yy = p ? 346 : 30; label(c, E[0], x, yy, { size: p ? 19 : 25 }); yy += p ? 40 : 50; E[1].forEach(function (s, j) { c.save(); c.globalAlpha = one || j <= i ? 1 : .14; label(c, s[0], x, yy, { size: p ? 16 : 18, color: K.MUT }); label(c, s[1], x, yy + (p ? 26 : 29), { size: p ? 20 : 24, color: j === i && !done ? K.VIO : K.INK }); c.restore(); yy += p ? 66 : 72; }); c.save(); c.globalAlpha = done ? 1 : .1; label(c, E[2], x, yy + 6, { size: p ? 25 : 30, color: K.ACC }); c.restore();
  }
  keepOut(seg(ctlRow(b.ctl), [['one', 'One unknown'], ['two', 'Two unknowns'], ['quad', 'A quadratic']], 'quad', function (v) { k = v; T0 = now; draw(now); })); plays(node, draw, 0); var s0 = node._start; node._start = function () { T0 = 0; s0(); };
});



D.boot();

})();
