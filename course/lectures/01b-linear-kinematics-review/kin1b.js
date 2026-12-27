/* ============================================================
   EPHE 341: Linear kinematics (review)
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
/* the round floor under somebody who can be turned */
function disc(c, x, y, r, tl) { c.save(); c.fillStyle = flat('g'); c.strokeStyle = C().GRID; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, r, Math.max(4, r * Math.sin(tl)), 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
/* the sign for something that can be turned by hand */
function handSign(c, x, y, r) { var K = C(); c.save(); c.globalAlpha = .75; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r, r * .36, 0, .5, Math.PI * 2 - .9); c.stroke(); var a = Math.PI * 2 - .9, px = x + r * Math.cos(a), py = y + r * .36 * Math.sin(a); c.fillStyle = K.MUT; c.beginPath(); c.moveTo(px + 7, py + 5); c.lineTo(px - 7, py - 3); c.lineTo(px + 4, py - 9); c.fill(); c.restore(); }
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
/* turn the vector v about the axis n (a unit vector) by a */
function rotV(v, n, a) { var c = Math.cos(a), s = Math.sin(a), d = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) * (1 - c); return [v[0] * c + (n[1] * v[2] - n[2] * v[1]) * s + n[0] * d, v[1] * c + (n[2] * v[0] - n[0] * v[2]) * s + n[1] * d, v[2] * c + (n[0] * v[1] - n[1] * v[0]) * s + n[2] * d]; }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }

/* ============================================================
   THE ROOM: x to the front, y to the body's left, z up. A view is
   an angle about the vertical (0: from the right side, 90°: from the
   front) and a tilt; everything below is drawn through it.
   ============================================================ */
function vw(az, tl) { var e = [Math.sin(az), -Math.cos(az), 0]; return { ri: [Math.cos(az), Math.sin(az), 0], up: [-e[0] * Math.sin(tl), -e[1] * Math.sin(tl), Math.cos(tl)], e: [e[0] * Math.cos(tl), e[1] * Math.cos(tl), Math.sin(tl)] }; }
var SIDE = [0, 0], FRONT = [Math.PI / 2, 0], ABOVE = [-Math.PI / 2, Math.PI / 2 - .001];
function dt(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function plus(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
/* somebody in the room; V the view, (x, y) the place of the room's origin, win = [x0, y0, x1, y1] the part of the canvas to fill */
function man(c, name, u, V, x, y, S, win, o) {
  if (!window.P3 || !P3.body) return null; var q = { who: o.who, add: o.add, ri: V.ri, up: V.up }, B = P3.body(name, u, q); if (!B) return null;
  c.save(); c.beginPath(); c.rect(win[0], win[1], win[2] - win[0], win[3] - win[1]); c.clip(); if (o.alpha != null) c.globalAlpha *= o.alpha; c.imageSmoothingQuality = 'high';
  var x0 = 9, x1 = -9, z0 = 9, z1 = -9, k; for (k in B.j) { x0 = Math.min(x0, B.j[k][0]); x1 = Math.max(x1, B.j[k][0]); z0 = Math.min(z0, B.j[k][1]); z1 = Math.max(z1, B.j[k][1]); }
  x0 = Math.max(x0 - .22, (win[0] - x) / S); x1 = Math.min(x1 + .22, (win[2] - x) / S); z1 = Math.min(z1 + .20, (y - win[1]) / S); z0 = Math.max(z0 - .16, (y - win[3]) / S);
  if (PON && !P3.wait && x1 > x0 && z1 > z0 && !P3.blit(c, name, u, x + x0 * S, y - z1 * S, (x1 - x0) * S, (z1 - z0) * S, x0, z1, S, q)) { c.translate(x, y); plain(c, B, S); } c.restore(); return B;
}
var X_ = [1, 0, 0], Y_ = [0, 1, 0], Z_ = [0, 0, 1], Xm = [-1, 0, 0], Ym = [0, -1, 0], Zm = [0, 0, -1];
function tn(b, ax, a) { return { b: b, ax: ax, a: a }; }

/* ---------------- lines, angles and triangles ----------------------------
   angles in degrees, anticlockwise from the x-axis */
function pol(x, y, r, a) { return [x + r * Math.cos(a * DEG), y - r * Math.sin(a * DEG)]; }
function wedge(c, x, y, r, a0, a1, col, s, o) {
  o = o || {}; c.save(); c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -a0 * DEG, -a1 * DEG, true); c.closePath(); c.fillStyle = tint(col, o.al || (light() ? .20 : .34)); c.fill(); c.beginPath(); c.arc(x, y, r, -a0 * DEG, -a1 * DEG, true); c.strokeStyle = col; c.lineWidth = o.w || 3; c.stroke(); c.restore();
  if (s) { var q = pol(x, y, o.rl || r * 1.45, (a0 + a1) / 2); label(c, s, q[0], q[1], { size: o.sz || 20, align: 'center', color: col, plate: o.plate }); }
}
function shape(c, P, fill, col, w) { c.save(); c.beginPath(); P.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = w || 4; c.lineJoin = 'round'; c.stroke(); } c.restore(); }
/* a label beside the middle of a side, away from the point o */
function beside(c, s, p, q, o, d, op) { var x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, nx = -(q[1] - p[1]), ny = q[0] - p[0], L = Math.hypot(nx, ny) || 1, k = ((x - o[0]) * nx + (y - o[1]) * ny) < 0 ? -1 : 1, w = wtext(c, s, op.size); nx *= k / L; ny *= k / L; d = d * .6 + Math.abs(nx) * w / 2 + Math.abs(ny) * op.size * .55; label(c, s, x + nx * d, y + ny * d, { size: op.size, color: op.color, align: 'center', plate: op.plate }); }
function dir(p, q) { return Math.atan2(p[1] - q[1], q[0] - p[0]) / DEG; }
/* the angle of the corner p between q and r, as [from, to] */
function corner(p, q, r) { var a = dir(p, q), b = dir(p, r), d = ((b - a) % 360 + 360) % 360; return d > 180 ? [b, b + 360 - d] : [a, a + d]; }


var WV = 1.51 / 1.11, WT = 1.11;   /* the measured walk: metres per second, seconds in a stride */
var PTS = ['head', 'neck', 'shR', 'shL', 'elR', 'elL', 'wrR', 'wrL', 'hipR', 'hipL', 'kneeR', 'kneeL', 'ankR', 'ankL'];
/* PEOPLE AS POINTS: the same walk with the body and with the joints only */
D.register('points', function (node) {
  var b = fig(node, 560, 520, 430, 480, false), c = b.ax.c, p = b.port, V = { az: 1.2, tl: .06 };
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 0 : t % 10, al = one ? .35 : 1 - ease((s - 3) / .8) + ease((s - 8.6) / .8), u = one ? .1 : (t / WT) % 1, v = vw(V.az, V.tl), S = p ? 208 : 232, x = b.W / 2, gy = b.H - (p ? 40 : 46), B = window.P3 && P3.body && P3.body('walk', u, { who: 'mateo' }); if (!B) return; var h = B.v.hips, ox = x - S * dt([h[0], h[1], 0], v.ri), oy = gy + S * dt([h[0], h[1], 0], v.up); disc(c, x, gy, .6 * S, Math.max(.05, V.tl));
    if (al > .02) man(c, 'walk', u, v, ox, oy, S, [0, 0, b.W, b.H], { who: 'mateo', alpha: Math.min(1, al) }); PTS.forEach(function (k) { var q = B.v[k], X = ox + S * dt(q, v.ri), Y = oy - S * dt(q, v.up); c.save(); c.fillStyle = K.ACC; c.beginPath(); c.arc(X, Y, p ? 6 : 7, 0, 7); c.fill(); c.restore(); }); handSign(c, 30, 30, 15); if (!one && !V.hand) V.az = 1.2 + .35 * Math.sin(t * .4);
  }, 0); turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* THE LEG ABOUT THE HIP: one angle, two distances */
D.register('legswing', function (node) {
  var b = fig(node, 560, 540, 430, 480, false), c = b.ax.c, p = b.port, who = 'emma';
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), a = one ? .72 : .30 - .55 * Math.cos(t * 1.7), a0 = -.25, S = p ? 210 : 246, x = p ? 180 : 230, y = b.H - (p ? 26 : 30), V = vw(0, 0), add = function (q) { return [tn('thigh_r', Ym, q)]; }, B0 = window.P3 && P3.body && P3.body('front', 0, { who: who, add: add(a0), ri: V.ri, up: V.up }); if (!B0) return; var P = function (q) { return [x + S * q[0], y - S * q[2]]; }; ground(c, 20, b.W - 20, y, K);
    man(c, 'front', 0, V, x, y, S, [0, 0, b.W, b.H], { who: who, add: add(a0), alpha: .22 }); var B = man(c, 'front', 0, V, x, y, S, [0, 0, b.W, b.H], { who: who, add: add(a) }), H = B.v.hipR, h = P(H), arcs = [['kneeR', K.BLUE, 'knee'], ['ankR', K.ACC, 'ankle']];
    arcs.forEach(function (z) { var L = [], M = [], j, r = plus(B0.v[z[0]], H, -1), f = function (q) { return P(plus(H, rotV(r, Ym, q), 1)); }; for (j = 0; j <= 24; j++) { L.push(f((.85 - a0) * j / 24)); M.push(f((a - a0) * j / 24)); } line(c, L, tint(z[1], .35), 2.6, [6, 6]); if (a - a0 > .03) line(c, M, z[1], 7); var e = P(B.v[z[0]]); dot(c, e[0], e[1], 8, z[1]); var q = f((.85 - a0)); label(c, z[2], q[0] + 14, q[1] - 6, { size: p ? 20 : 23, color: z[1] }); });
    var k0 = P(B0.v.kneeR), k1 = P(B.v.kneeR), d0a = dir(h, k0), d1a = dir(h, k1); if (d1a - d0a > 1) wedge(c, h[0], h[1], 62, d0a, d1a, K.VIO, 'θ', { sz: 25, rl: 86 }); dot(c, h[0], h[1], 8, K.VIO); label(c, 'hip (the axis)', h[0] + 34, h[1] - 22, { size: p ? 18 : 21, color: K.VIO, plate: true });
  }, 0);
});
/* WALKING IS GENERAL MOTION: head and pelvis go along, arms and legs swing */
D.register('general', function (node) {
  var b = fig(node, 700, 440, 430, 330, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), S = p ? 132 : 188, gy = b.H - (p ? 30 : 34), x0 = p ? 34 : 60, D_ = (b.W - 2 * x0) / S, T = D_ / WV, s = one ? T : Math.min(T, t % (T + 1.4)), X = function (q) { return x0 + WV * q * S; }, u = function (q) { return (q / WT) % 1; }, j, L = { head: [], hips: [], ankR: [] }; ground(c, 6, b.W - 6, gy, K);
    for (j = 0; j < s - .15; j += .62) guy(c, 'walk', u(j), X(j), gy, S, { who: 'sofia', alpha: .22 }); if (window.P3 && P3.body) for (j = 0; j <= s; j += .04) { var B = P3.body('walk', u(j), { who: 'sofia' }); if (!B) break; Object.keys(L).forEach(function (k) { L[k].push([X(j) + B.j[k][0] * S, gy - B.j[k][1] * S]); }); } guy(c, 'walk', u(s), X(s), gy, S, { who: 'sofia', floor: gy });
    [['head', K.ACC], ['hips', K.BLUE], ['ankR', K.GRN]].forEach(function (z) { if (L[z[0]].length > 1) line(c, L[z[0]], z[1], 4.5); }); label(c, 'head', 12, p ? 26 : 34, { size: p ? 18 : 21, color: K.ACC }); label(c, 'pelvis', p ? 100 : 100, p ? 26 : 34, { size: p ? 18 : 21, color: K.BLUE }); label(c, 'ankle', p ? 200 : 210, p ? 26 : 34, { size: p ? 18 : 21, color: K.GRN });
  }, 0);
});
/* THE AXES OF THE BODY */
D.register('bodyaxes', function (node) {
  var b = fig(node, 520, 330, 430, 380, false), c = b.ax.c, p = b.port, V = { az: .9, tl: .24 };
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), k = one ? -1 : Math.floor(t / 2.4) % 4, S = p ? 158 : 142, x = b.W / 2, H = .97, v; if (!V.hand && !one) V.az = .9 + .4 * Math.sin(t * .45); v = vw(V.az, V.tl); var y = (p ? 186 : 166) + S * H * v.up[2], P = function (q) { return [x + S * dt(q, v.ri), y - S * dt(q, v.up)]; }; disc(c, x, y, .5 * S, V.tl); man(c, 'front', 0, v, x, y, S, [0, 0, b.W, b.H], { who: 'raven' });
    [[[0, 0, -.02], [0, 0, 2.0], K.BLUE, 'longitudinal'], [[0, -.75, H], [0, .75, H], K.GRN, 'mediolateral'], [[-.75, 0, H], [.8, 0, H], K.ACC, 'anteroposterior']].forEach(function (z, i) { var a = P(z[0]), e = P(z[1]), hot = k < 0 || k === 3 || k === i; c.save(); c.globalAlpha = hot ? 1 : .25; arrow(c, a[0], a[1], e[0], e[1], { color: z[2], width: hot ? 5 : 3 }); label(c, z[3], Math.max(58, Math.min(b.W - 62, e[0] + (i === 0 ? 66 : e[0] > x ? 34 : -34))), e[1] + (i === 0 ? 8 : e[1] > y - S * H ? 20 : -18), { size: p ? 17 : 17, align: 'center', color: z[2], plate: true }); c.restore(); }); handSign(c, 26, 26, 13);
  }, 0); turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
D.register('refs', function (node) {
  var b = fig(node, 1160, 256, 430, 730, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), sz = p ? 18 : 20, A = [p ? 215 : 210, 116], R = [p ? 215 : 590, p ? 384 : 134], G = [p ? 215 : 960, p ? 598 : 122];
    c.save(); c.strokeStyle = K.INK; c.lineWidth = 3; c.fillStyle = tint(K.ORG, .13); c.beginPath(); c.rect(A[0] - 130, A[1] - 72, 260, 144); c.fill(); c.stroke(); line(c, [[A[0], A[1] - 72], [A[0], A[1] + 72]], K.INK, 2.4); c.beginPath(); c.arc(A[0], A[1], 24, 0, 7); c.stroke(); c.strokeRect(A[0] - 130, A[1] - 28, 48, 56); c.strokeRect(A[0] + 82, A[1] - 28, 48, 56); c.restore(); var o = [A[0] - 130, A[1] + 72]; arrow(c, o[0], o[1], o[0] + 292, o[1], { color: K.BLUE, width: 5 }); arrow(c, o[0], o[1], o[0], o[1] - 170 + (p ? 0 : 6), { color: K.GRN, width: 5 }); label(c, 'x', o[0] + 300, o[1] - 16, { size: sz, color: K.BLUE }); label(c, 'y', o[0] - 18, o[1] - 150, { size: sz, color: K.GRN }); var q = one ? .4 : t * .6, bx = A[0] + 96 * Math.sin(q), by = A[1] + 50 * Math.sin(q * 1.7); line(c, [[o[0], by], [bx, by], [bx, o[1]]], K.ACC, 2, [5, 5]); dot(c, bx, by, 8, K.ACC); label(c, 'a court', A[0], A[1] + 110, { size: sz, align: 'center' });
    var az = .7, v = vw(az, .35), s = 74, P = function (q) { return [R[0] + s * dt(q, v.ri), R[1] + 30 - s * dt(q, v.up)]; }, w = 1.05, cr = [[-w, -w, 0], [w, -w, 0], [w, w, 0], [-w, w, 0]]; shape(c, cr.map(P), tint(K.INK, .06), K.MUT, 2); [[0, 1.2], [1, 1.2], [2, 1.2], [3, 1.2]].forEach(function (z) { var e = cr[z[0]]; line(c, [P(e), P([e[0], e[1], z[1]])], tint(K.MUT, .6), 1.6, [4, 5]); }); var O = [-w, w, 0]; [[[2.4, 0, 0], K.ACC, 'x'], [[0, -2.4, 0], K.GRN, 'y'], [[0, 0, 1.7], K.BLUE, 'z']].forEach(function (z) { var a = P(O), e = P(plus(O, z[0], 1)); arrow(c, a[0], a[1], e[0], e[1], { color: z[1], width: 5 }); label(c, z[2], e[0] + (z[2] === 'y' ? -14 : 14), e[1] + (z[2] === 'z' ? 0 : -8), { size: sz, align: 'center', color: z[1] }); }); label(c, 'a room', R[0], p ? 482 : A[1] + 110, { size: sz, align: 'center' });
    /* the axes of the shank go with it */
    var a = one ? .35 : .35 + .35 * Math.sin(t * 1.3), add = [tn('thigh_r', Ym, .5), tn('calf_r', Y_, .5 + a)], V = vw(0, 0), B = window.P3 && P3.body && P3.body('front', 0, { who: 'samuel', add: add, ri: V.ri, up: V.up }), S = p ? 270 : 300; if (B) { var k = B.v.kneeR, n = B.v.ankR, X = G[0] - S * (k[0] + n[0]) / 2, Y = G[1] + S * (k[2] + n[2]) / 2, M = [(k[0] + n[0]) / 2, 0, (k[2] + n[2]) / 2], L = Math.hypot(k[0] - n[0], k[2] - n[2]), uy = [(k[0] - n[0]) / L, 0, (k[2] - n[2]) / L], ux = [uy[2], 0, -uy[0]], Q = function (r) { return [X + S * r[0], Y - S * r[2]]; }; man(c, 'front', 0, V, X, Y, S, [G[0] - 150, G[1] - (p ? 90 : 106), G[0] + 150, G[1] + (p ? 80 : 88)], { who: 'samuel', add: add }); [[uy, K.GRN, 'y′', .34], [ux, K.ACC, 'x′', .30]].forEach(function (z) { var m = Q(M), e = Q(plus(M, z[0], z[3])); arrow(c, m[0], m[1], e[0], e[1], { color: z[1], width: 6 }); label(c, z[2], e[0] + 16, e[1] + 4, { size: sz + 2, color: z[1], plate: true }); }); } label(c, 'a body segment', G[0], p ? 708 : A[1] + 110, { size: sz, align: 'center' });
  }, 0);
});
/* THE FRAME OF A VIDEO: pixels to the right and down */
D.register('pixels', function (node) {
  var b = fig(node, 1160, 420, 430, 330, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), x0 = p ? 44 : 190, y0 = p ? 44 : 52, W = p ? 366 : 800, H = p ? 206 : 340, k = W / 1920 * 1, S = p ? 92 : 160, gy = y0 + H - (p ? 16 : 24), T = (W / S - .5) / WV, s = one ? T * .72 : t % T, X = x0 + (.25 + WV * s) * S; c.save(); c.fillStyle = flat('f'); c.fillRect(x0, y0, W, H); c.beginPath(); c.rect(x0, y0, W, H); c.clip(); c.fillStyle = flat('g'); c.fillRect(x0, gy - 4, W, H); c.restore();
    var P = guy(c, 'walk', (s / WT) % 1, X, gy, S, { who: 'arjun', floor: gy }), m = P.com; c.save(); c.strokeStyle = K.INK; c.lineWidth = 3; c.strokeRect(x0, y0, W, H); c.restore(); line(c, [[x0, m[1]], m, [m[0], y0]], K.ACC, 3, [8, 6]); cgm(c, m[0], m[1], p ? 9 : 13); arrow(c, x0, y0, x0 + W + (p ? 16 : 60), y0, { color: K.BLUE, width: p ? 5 : 7 }); arrow(c, x0, y0, x0, y0 + H + (p ? 28 : 24), { color: K.GRN, width: p ? 5 : 7 }); label(c, '(0,0)', x0 - 4, y0 - (p ? 20 : 24), { size: p ? 17 : 22, align: 'center' }); label(c, 'x', x0 + W + (p ? 10 : 74), y0 - (p ? 20 : 0), { size: p ? 20 : 25, color: K.BLUE }); label(c, 'y', x0 - (p ? 20 : 26), y0 + H + 14, { size: p ? 20 : 25, color: K.GRN });
    var px = Math.round((m[0] - x0) / k), py = Math.round((m[1] - y0) / k), l = '(' + px + ', ' + py + ') px', w = wtext(c, l, p ? 18 : 25), lx = m[0] + w + 40 > x0 + W ? m[0] - w - 24 : m[0] + 24; label(c, l, lx, m[1] - (p ? 14 : 18), { size: p ? 18 : 25, color: K.ACC, plate: true }); label(c, 'centre of mass', lx, m[1] + (p ? 8 : 12), { size: p ? 15 : 18, plate: true });
  }, 0);
});
/* TWO CAMERAS AND A MARKER */
D.register('cams', function (node) {
  var b = fig(node, 1160, 430, 430, 420, false), c = b.ax.c, p = b.port, V = { az: .55, tl: .42 }, CM = [[2.0, -1.9, 1.95], [-1.9, -1.5, 2.0]];
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 9 : t % 11, S = p ? 84 : 138, x = b.W / 2, y = p ? 330 : 352, u = one ? .2 : (t / WT / 2) % 1; if (!V.hand && !one) V.az = .55 + .5 * Math.sin(t * .3); var v = vw(V.az, V.tl), B = window.P3 && P3.body && P3.body('walk', u, { who: 'kenji' }); if (!B) return; var h = B.v.hips, ox = x - S * dt([h[0], h[1], 0], v.ri), oy = y + S * dt([h[0], h[1], 0], v.up), P = function (q) { return [ox + S * dt(q, v.ri), oy - S * dt(q, v.up)]; }, m = plus(B.v.kneeR, [0, -.06, 0], 1), M = P(m); disc(c, x, y, 2.1 * S, V.tl);
    var ray = function (i, col, a) { var C0 = CM[i], d = plus(m, C0, -1), e = s < 3 || (i === 1 && s < 5.5) ? plus(C0, d, 1.55) : m, q = P(C0), r = P(e); c.save(); c.globalAlpha = a; line(c, [q, r], col, 4, [10, 7]); c.restore(); }; if (B.v.kneeR && dt([0, -1, 0], v.e) < 0) { if (s > .6) ray(0, K.BLUE, 1); if (s > 3) ray(1, K.GRN, 1); }
    man(c, 'walk', u, v, ox, oy, S, [0, 0, b.W, b.H], { who: 'kenji' }); if (dt([0, -1, 0], v.e) >= 0) { if (s > .6) ray(0, K.BLUE, 1); if (s > 3) ray(1, K.GRN, 1); }
    CM.forEach(function (q, i) { var o = P(q), g = P([q[0], q[1], 0]), col = i ? K.GRN : K.BLUE, a = Math.atan2(M[1] - o[1], M[0] - o[0]); line(c, [g, o], K.MUT, 3); c.save(); c.translate(o[0], o[1]); c.rotate(a); c.fillStyle = K.INK; c.beginPath(); c.roundRect(-26, -13, 38, 26, 5); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(12, -8); c.lineTo(25, -13); c.lineTo(25, 13); c.lineTo(12, 8); c.closePath(); c.fill(); c.restore(); label(c, 'camera ' + (i + 1), o[0], o[1] - 30, { size: p ? 16 : 20, align: 'center', color: col, plate: true }); });
    c.save(); c.fillStyle = '#fff'; c.strokeStyle = K.ACC; c.lineWidth = 4; c.beginPath(); c.arc(M[0], M[1], p ? 7 : 9, 0, 7); c.fill(); c.stroke(); c.restore(); label(c, 'marker', M[0] + 18, M[1] + 18, { size: p ? 16 : 20, color: K.ACC, plate: true }); label(c, s < 3 ? 'one camera: the marker is somewhere on this line' : s < 5.5 ? 'a second camera: a second line' : 'the marker is where the two lines meet', b.W / 2, p ? 20 : 22, { size: p ? 16.5 : 23, align: 'center' }); handSign(c, 28, p ? 52 : 34, 14);
  }, 9); turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* VIDEO ANALYSIS: the joints found in every picture */
D.register('video', function (node) {
  var b = fig(node, 1160, 400, 430, 520, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), fr = Math.floor((one ? .3 : t) * 12), u = (fr / 12 / .767 * .5) % 1, x0 = p ? 14 : 330, y0 = p ? 150 : 14, W = p ? 402 : 620, H = p ? 330 : 350, S = p ? 154 : 164, gy = y0 + H - 24; var cx = p ? 80 : 130, cy = p ? 74 : 190; c.save(); c.fillStyle = K.INK; c.beginPath(); c.roundRect(cx - 58, cy - 38, 116, 80, 12); c.fill(); c.beginPath(); c.roundRect(cx - 24, cy - 54, 48, 22, 6); c.fill(); c.fillStyle = light() ? '#dbe7f4' : '#7f92ab'; c.beginPath(); c.arc(cx, cy + 2, 29, 0, 7); c.fill(); c.fillStyle = K.BLUE; c.beginPath(); c.arc(cx, cy + 2, 18, 0, 7); c.fill(); c.restore(); if (p) arrow(c, 150, 74, 210, 130, { color: K.MUT, width: 5 }); else arrow(c, 210, 190, 312, 190, { color: K.MUT, width: 6 });
    c.save(); c.fillStyle = flat('f'); c.fillRect(x0, y0, W, H); c.fillStyle = flat('g'); c.fillRect(x0, gy - 6, W, H + y0 - gy + 6); c.strokeStyle = K.INK; c.lineWidth = 4; c.strokeRect(x0, y0, W, H); c.restore(); var P = guy(c, 'run', u, x0 + W / 2, gy, S, { who: 'nia', floor: gy }); if (P.B) { [['head', 'neck'], ['neck', 'hips'], ['neck', 'elR'], ['elR', 'wrR'], ['hips', 'kneeR'], ['kneeR', 'ankR'], ['ankR', 'toeR']].forEach(function (z) { line(c, [P(z[0]), P(z[1])], K.ACC, 4); }); ['head', 'neck', 'elR', 'wrR', 'hips', 'kneeR', 'ankR', 'toeR'].forEach(function (k) { var q = P(k); c.save(); c.strokeStyle = K.ACC; c.lineWidth = 3.4; c.beginPath(); c.arc(q[0], q[1], p ? 11 : 13, 0, 7); c.stroke(); c.restore(); }); } label(c, 'picture ' + (fr % 240 + 1), x0 + 16, y0 + 22, { size: p ? 17 : 19 });
  }, 0);
});
/* TIMING GATES, 5 m apart; the runner is the measured one, 2.6 m/s */
D.register('gates', function (node) {
  var b = fig(node, 660, 420, 430, 330, false), c = b.ax.c, p = b.port, DG_ = 5, VR = 2.6;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), S = p ? 62 : 96, x0 = p ? 62 : 92, gy = b.H - (p ? 54 : 62), s = one ? 2.3 : t % 4.4, X = x0 + (s - .5) * VR * S, tm = Math.max(0, Math.min(DG_ / VR, s - .5)); ground(c, 4, b.W - 4, gy, K); [0, 1].forEach(function (i) { var x = x0 + i * DG_ * S, cut = Math.abs(X - x) < S * .22; line(c, [[x - 9, gy + 8], [x - 9, gy - 1.0 * S]], K.MUT, 4); line(c, [[x + 9, gy - 8], [x + 9, gy - 1.0 * S - 16]], K.MUT, 4); piece(c, x - 24, gy - 1.12 * S, 26, 22, K.INK); piece(c, x - 4, gy - 1.12 * S - 18, 26, 22, K.INK); line(c, [[x - 10, gy - 1.12 * S + 10], [x + 8, gy - 1.12 * S - 8]], cut ? tint(K.ACC, .25) : K.ACC, 6); label(c, 'IR beam', x, gy - 1.12 * S - 38, { size: p ? 16 : 19, align: 'center', color: K.ACC }); label(c, i ? 'stop' : 'start', x, gy + 34, { size: p ? 17 : 20, align: 'center' }); });
    guy(c, 'run', (s / .767) % 1, X, gy, S, { who: 'marcus', floor: gy }); var w = p ? 150 : 190; c.save(); c.fillStyle = '#0f1a2c'; c.beginPath(); c.roundRect(b.W / 2 - w / 2, 10, w, p ? 54 : 66, 10); c.fill(); c.restore(); label(c, tm.toFixed(2) + ' s', b.W / 2, p ? 38 : 44, { size: p ? 30 : 38, align: 'center', color: '#ffb35c' }); label(c, 'timer', b.W / 2, p ? 78 : 92, { size: p ? 15 : 17, align: 'center' }); span(c, x0, gy + (p ? 34 : 36), x0 + DG_ * S, gy + (p ? 34 : 36), K.MUT); label(c, '5 m', x0 + DG_ * S / 2, gy + (p ? 34 : 36), { size: p ? 16 : 19, align: 'center', plate: true }); [0, 1].forEach(function (i) { label(c, i ? 'stop' : 'start', x0 + i * DG_ * S, gy + (p ? 34 : 36), { size: p ? 16 : 19, align: 'center', plate: true }); });
  }, 0);
});

function piece(c, x, y, w, h, col) { c.save(); c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, 5); c.fill(); c.restore(); }
function ball(c, x, y, r, a, al) { c.save(); if (al != null) c.globalAlpha = al; c.translate(x, y); c.rotate(-a); c.beginPath(); c.moveTo(-r, 0); c.bezierCurveTo(-r * .55, -r * .78, r * .55, -r * .78, r, 0); c.bezierCurveTo(r * .55, r * .78, -r * .55, r * .78, -r, 0); c.closePath(); var g = c.createLinearGradient(0, -r * .6, 0, r * .6); g.addColorStop(0, '#c96a34'); g.addColorStop(1, '#7d3512'); c.fillStyle = g; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.4, r * .07); c.beginPath(); c.moveTo(-r * .34, -r * .2); c.lineTo(r * .34, -r * .2); for (var i = -2; i <= 2; i++) { c.moveTo(i * r * .15, -r * .32); c.lineTo(i * r * .15, -r * .08); } c.stroke(); c.restore(); }
/* TRANSLATION along a straight and along a curved line */
D.register('transl', function (node) {
  var b = fig(node, 1160, 300, 430, 420, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), q = one ? .75 : Math.min(1, (t % 4.4) / 3.2), W = p ? 380 : 480, r = p ? 26 : 34; [['Rectilinear Translation', function (f) { return 0; }, K.BLUE], ['Curvilinear Translation', function (f) { return Math.sin(f * TAU) * (p ? 44 : 66); }, K.ACC]].forEach(function (z, i) { var x = p ? 25 : 60 + i * 570, y = p ? 78 + i * 210 : 116, L = [], j; for (j = 0; j <= 60; j++) L.push([x + W * j / 60, y - z[1](j / 60)]); line(c, L, tint(z[2], .35), 3, [8, 7]); if (q > .02) line(c, L.slice(0, Math.max(2, Math.round(q * 60) + 1)), z[2], 5); [0, .33, .66].forEach(function (f) { if (q > f + .1) ball(c, x + W * f, y - z[1](f), r, 0, .28); }); ball(c, x + W * q, y - z[1](q), r, 0); label(c, z[0], x + W / 2, y + (p ? 80 : 122), { size: p ? 20 : 25, align: 'center', color: z[2] }); });
  }, 0);
});
/* THE FIELD GOAL: the ball goes along a curve and turns end over end */
D.register('kick', function (node) {
  var b = fig(node, 700, 400, 430, 290, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), q = one ? .62 : Math.min(1, (t % 4.2) / 2.8), W = b.W, gy = b.H - (p ? 26 : 34), x0 = p ? 34 : 50, x1 = p ? 360 : 596, h = p ? 180 : 262, X = function (f) { return x0 + (x1 - x0) * f; }, Y = function (f) { return gy - (p ? 14 : 18) - h * (3.5 * f * (1 - f) + .52 * f * f); }, A = function (f) { return -f * TAU * 2.25 + .6; }, L = [], j; ground(c, 4, W - 4, gy, K, 'f'); for (j = 0; j <= 50; j++) L.push([X(j / 50), Y(j / 50)]); line(c, L, K.MUT, 3, [7, 7]); [0, .15, .3, .45, .6, .75, .9].forEach(function (f) { if (f < q - .04) ball(c, X(f), Y(f), p ? 17 : 24, A(f), .3); });
    var px = x1 + (p ? 14 : 22), py = gy - (p ? 70 : 100), pw = p ? 26 : 38; line(c, [[px, gy], [px, py]], '#d9a400', p ? 6 : 8); line(c, [[px - pw, py - (p ? 110 : 160)], [px - pw, py], [px + pw, py], [px + pw, py - (p ? 110 : 160)]], '#d9a400', p ? 5 : 7); ball(c, X(q), Y(q), p ? 21 : 30, A(q)); arrow(c, X(.36), p ? 20 : 26, X(.64), p ? 20 : 26, { color: K.BLUE, width: 6 }); label(c, 'translates', X(.32), p ? 20 : 26, { size: p ? 17 : 22, align: 'right', color: K.BLUE }); if (q < .95) bow2(c, X(q), Y(q), p ? 33 : 46, -A(q) * 0 + .4, K.ACC); label(c, 'rotates', X(q), Y(q) + (p ? 50 : 70), { size: p ? 17 : 22, align: 'center', color: K.ACC });
  }, 0);
});
function bow2(c, x, y, r, a, col) { c.save(); c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r, a - 1.4, a + .5); c.stroke(); c.restore(); var e = [x + r * Math.cos(a + .5), y + r * Math.sin(a + .5)], d = a + .5 + Math.PI / 2; arrow(c, e[0] - 10 * Math.cos(d), e[1] - 10 * Math.sin(d), e[0] + 9 * Math.cos(d), e[1] + 9 * Math.sin(d), { color: col, width: 4 }); }
/* THE FOUR QUADRANTS */
D.register('quads', function (node) {
  var b = fig(node, 520, 470, 430, 400, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), x = b.W / 2, y = b.H / 2, R = p ? 150 : 180, sz = p ? 18 : 21, a = one ? .7 : t * .55, X = R * .34 * Math.cos(a), Y = R * .34 * Math.sin(a), k = X >= 0 ? (Y >= 0 ? 0 : 3) : Y >= 0 ? 1 : 2, Q = [['quadrant I', '(+, +)', 1, 1], ['quadrant II', '(−, +)', -1, 1], ['quadrant III', '(−, −)', -1, -1], ['quadrant IV', '(+, −)', 1, -1]];
    Q.forEach(function (q, i) { c.save(); c.fillStyle = tint(i === k ? K.ACC : K.BLUE, i === k ? .2 : .08); c.fillRect(x + (q[2] < 0 ? -R : 0), y + (q[3] < 0 ? 0 : -R), R, R); c.restore(); label(c, q[0], x + q[2] * R * .60, y - q[3] * R * .72 - 12, { size: sz, align: 'center', color: i === k ? K.ACC : K.INK }); label(c, q[1], x + q[2] * R * .60, y - q[3] * R * .72 + 14, { size: sz, align: 'center', color: i === k ? K.ACC : K.INK }); }); arrow(c, x - R - 22, y, x + R + 24, y, { color: K.INK, width: 4 }); arrow(c, x, y + R + 22, x, y - R - 24, { color: K.INK, width: 4 }); label(c, '+ x', x + R + 32, y - 20, { size: sz, align: 'center' }); label(c, '− x', x - R - 28, y - 20, { size: sz, align: 'center' }); label(c, '+ y', x + 26, y - R - 18, { size: sz, align: 'center' }); label(c, '− y', x + 26, y + R + 18, { size: sz, align: 'center' }); line(c, [[x + X, y], [x + X, y - Y], [x, y - Y]], K.ACC, 3, [6, 6]); dot(c, x + X, y - Y, 10, K.ACC); label(c, '(0, 0)', x + 8, y + 16, { size: 16, plate: true });
  }, 0);
});
/* A TABLE OF NUMBERS, TWO GRAPHS AND ONE PATH. x = sin(t), y = cos(t) */
function numtab(c, H, R, x, y, cw, rh, k, sz, K) { H.forEach(function (h, j) { label(c, h, x + cw[j], y, { size: sz + 1, align: 'right', color: [K.INK, K.BLUE, K.ACC, K.GRN][j] }); }); R.forEach(function (r, i) { var Y = y + (i + 1) * rh; if (i === k) { c.save(); c.fillStyle = tint(K.VIO, .18); c.beginPath(); c.roundRect(x - 8, Y - rh / 2, cw[cw.length - 1] + 18, rh, 5); c.fill(); c.restore(); } r.forEach(function (v, j) { label(c, v, x + cw[j], Y, { size: sz, align: 'right' }); }); }); }
function strip(ax, x0, y0, x1, y1, f, k, col, name, m) { var c = ax.c, K = C(), i, L = []; part(ax, x0, y0, x1, y1, 0, 24, -m, m); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.GRID, 2); c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.6; c.strokeRect(x0, y0, x1 - x0, y1 - y0); c.restore(); for (i = 1; i <= 23; i++) L.push([ax.X(i), ax.Y(f(i))]); line(c, L, tint(col, .35), 2.4); if (k > 0) line(c, L.slice(0, k + 1), col, 4); L.forEach(function (q, i) { c.save(); c.fillStyle = i <= k ? col : tint(col, .35); c.beginPath(); c.arc(q[0], q[1], i === k ? 7 : 3.6, 0, 7); c.fill(); c.restore(); }); label(c, name, x1 - 14, y0 + 14, { size: 22, align: 'center', color: col, plate: true }); }
D.register('circxy', function (node) {
  var b = fig(node, 1160, 500, 430, 900, false), ax = b.ax, c = ax.c, p = b.port, R = [], i; for (i = 1; i <= 23; i++) R.push([String(i), minus(Math.sin(i).toFixed(4)), minus(Math.cos(i).toFixed(4))]);
  plays(node, function (t) { ax.clear(); var K = C(), k = still() ? 22 : Math.min(22, Math.floor((t % 15) / .55)), rh = p ? 21 : 20; if (p) numtab(c, ['time', 'x', 'y'], R.slice(Math.max(0, Math.min(13, k - 5)), Math.max(0, Math.min(13, k - 5)) + 10), 60, 16, [50, 170, 300], 24, k - Math.max(0, Math.min(13, k - 5)), 17, K); else numtab(c, ['time', 'x', 'y'], R, 34, 14, [46, 160, 280], rh, k, 16, K);
    strip(ax, p ? 14 : 370, p ? 280 : 10, p ? 416 : 720, p ? 400 : 236, Math.sin, k, K.BLUE, 'x', 1.25); strip(ax, p ? 14 : 370, p ? 414 : 256, p ? 416 : 720, p ? 534 : 482, Math.cos, k, K.ACC, 'y', 1.25); var x = p ? 215 : 948, y = p ? 716 : 248, r = p ? 142 : 176, P = [], j; line(c, [[x - r - 30, y], [x + r + 30, y]], K.INK, 2.4); line(c, [[x, y - r - 30], [x, y + r + 30]], K.INK, 2.4); label(c, 'x', x + r + 34, y - 16, { size: 22, align: 'center', color: K.BLUE }); label(c, 'y', x + 18, y - r - 26, { size: 22, align: 'center', color: K.ACC }); for (j = 0; j <= k; j++) P.push([x + r * Math.sin(j + 1), y - r * Math.cos(j + 1)]); c.save(); c.strokeStyle = K.GRID; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.restore(); if (P.length > 1) line(c, P, tint(K.VIO, .45), 2); P.forEach(function (q, j) { c.save(); c.fillStyle = K.VIO; c.beginPath(); c.arc(q[0], q[1], j === k ? 10 : 6, 0, 7); c.fill(); c.restore(); }); var e = P[k]; line(c, [[e[0], y], e, [x, e[1]]], K.VIO, 2.4, [6, 5]);
  }, 0);
});
/* x, y and z of a point in a room that can be turned */
function room3(c, V, x, y, S, K, m) { var v = vw(V.az, V.tl), P = function (q) { return [x + S * dt(q, v.ri), y - S * dt(q, v.up)]; }; [[[m, 0, 0], K.BLUE, 'x'], [[0, m, 0], K.ACC, 'y'], [[0, 0, m], K.GRN, 'z']].forEach(function (z) { var o = P([0, 0, 0]), e = P(z[0]), d = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1; arrow(c, o[0], o[1], e[0], e[1], { color: z[1], width: 5 }); label(c, z[2], e[0] + (e[0] - o[0]) / d * 18, e[1] + (e[1] - o[1]) / d * 18, { size: 25, align: 'center', color: z[1] }); }); return P; }
D.register('xyz', function (node) {
  var b = fig(node, 620, 470, 430, 420, false), c = b.ax.c, p = b.port, V = { az: -.62, tl: .42 };
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 9 : t % 9, S = p ? 62 : 76, f = function (a) { return ease((s - a) / 1); }, a = [4 * f(.4), 3 * f(1.8), 2 * f(3.2)]; if (!V.hand && !one) V.az = -.62 + .35 * Math.sin(t * .4); var v = vw(V.az, V.tl), x = b.W / 2 - S * dt([2, 1.5, 1], v.ri), y = b.H / 2 + S * dt([2, 1.5, 1], v.up) + 10, G = [], i, P = function (q) { return [x + S * dt(q, v.ri), y - S * dt(q, v.up)]; }; for (i = 0; i <= 4; i++) line(c, [P([i, 0, 0]), P([i, 4, 0])], K.GRID, 1.4); for (i = 0; i <= 4; i++) line(c, [P([0, i, 0]), P([4, i, 0])], K.GRID, 1.4); room3(c, V, x, y, S, K, 4.6);
    var q = [[0, 0, 0], [a[0], 0, 0], [a[0], a[1], 0], a]; line(c, [P(q[0]), P(q[1])], K.BLUE, 9); line(c, [P(q[1]), P(q[2])], K.ACC, 9); line(c, [P(q[2]), P(q[3])], K.GRN, 9); if (s > 3.6) { line(c, [P([0, 3, 0]), P([4, 3, 0])], K.MUT, 2, [5, 5]); line(c, [P([0, 3, 0]), P([0, 3, 2]), P(a), P([4, 0, 2]), P([4, 0, 0])], K.MUT, 2, [5, 5]); line(c, [P([0, 3, 2]), P([0, 0, 2]), P([4, 0, 2])], K.MUT, 2, [5, 5]); } [['4 m', [2, 0, 0], K.BLUE, .8], ['3 m', [4, 1.5, 0], K.ACC, 2.2], ['2 m', [4, 3, 1], K.GRN, 3.6]].forEach(function (z) { if (s > z[3]) { var e = P(z[1]); label(c, z[0], e[0] + 14, e[1] + 20, { size: p ? 18 : 21, color: z[2], plate: true }); } }); var e = P(a); dot(c, e[0], e[1], 11, K.VIO); if (s > 4) label(c, '(4, 3, 2)', e[0] + 14, e[1] - 22, { size: p ? 22 : 27, color: K.VIO, plate: true }); handSign(c, 30, 30, 15);
  }, 9); turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
D.register('pathxyz', function (node) {
  var b = fig(node, 1160, 500, 430, 1010, false), ax = b.ax, c = ax.c, p = b.port, R = [], i, F = [Math.sin, Math.cos, function (n) { return Math.sin(n) + Math.cos(n); }], V = { az: -.9, tl: .35 }; for (i = 1; i <= 23; i++) R.push([String(i)].concat(F.map(function (f) { return minus(f(i).toFixed(3)); })));
  plays(node, function (t) { ax.clear(); var K = C(), one = still(), k = one ? 22 : Math.min(22, Math.floor((t % 15) / .55)); if (!V.hand && !one) V.az = -.9 + .5 * Math.sin(t * .3); var o = Math.max(0, Math.min(13, k - 5)); if (p) numtab(c, ['time', 'x', 'y', 'z'], R.slice(o, o + 10), 24, 16, [46, 150, 255, 360], 24, k - o, 17, K); else numtab(c, ['time', 'x', 'y', 'z'], R, 24, 14, [44, 132, 220, 308], 20, k, 15.5, K);
    F.forEach(function (f, j) { strip(ax, p ? 14 : 370, p ? 280 + j * 118 : 8 + j * 164, p ? 416 : 720, p ? 386 + j * 118 : 156 + j * 164, f, k, [K.BLUE, K.ACC, K.GRN][j], 'xyz'[j], [1.3, 1.3, 1.7][j]); }); var P = room3(c, V, p ? 215 : 945, p ? 838 : 262, p ? 92 : 122, K, 1.75), L = [], E = [], j; for (j = 0; j <= 60; j++) E.push(P([Math.sin(j / 60 * TAU), Math.cos(j / 60 * TAU), Math.sin(j / 60 * TAU) + Math.cos(j / 60 * TAU)])); line(c, E, K.GRID, 2.4); for (j = 0; j <= k; j++) L.push(P(F.map(function (f) { return f(j + 1); }))); if (L.length > 1) line(c, L, tint(K.VIO, .4), 2); L.forEach(function (q, j) { c.save(); c.fillStyle = K.VIO; c.beginPath(); c.arc(q[0], q[1], j === k ? 10 : 6, 0, 7); c.fill(); c.restore(); }); handSign(c, p ? 30 : 770, p ? 660 : 30, 15);
  }, 0); turnable(node, b, V, p ? 0 : 740, p ? 640 : 0, b.W, b.H, function () { node._draw(); });
});
/* POLAR COORDINATES */
D.register('polar', function (node) {
  var b = fig(node, 600, 470, 430, 400, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), x = b.W / 2 - (p ? 0 : 10), y = b.H / 2, R = p ? 150 : 192, u = R / 4.2, i, s = one ? 3 : t % 12, A = one || s < 6 ? [3, 60, K.GRN] : [4, 210, K.ACC], q = one ? 1 : s % 6, th = A[1] * ease(q / 2), r = A[0] * ease((q - 2) / 1.2); if (one) { th = 60; r = 3; } for (i = 1; i <= 4; i++) { c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, u * i, 0, 7); c.stroke(); c.restore(); } for (i = 0; i < 12; i++) { line(c, [[x, y], pol(x, y, u * 4, i * 30)], K.GRID, 1.3); if (i) { var e = pol(x, y, R + 14, i * 30); label(c, i * 30 + '°', e[0], e[1], { size: p ? 15 : 17, align: 'center', color: K.MUT }); } } arrow(c, x, y, x + R + 34, y, { color: K.INK, width: 4 }); label(c, 'L', x + R + 40, y - 18, { size: 22, align: 'center' }); label(c, '0', x - 12, y + 18, { size: 17, align: 'center' }); label(c, '1', x + u, y + 18, { size: 17, align: 'center' });
    (one ? [[3, 60, K.GRN, 60, 3], [4, 210, K.ACC, 210, 4]] : [[A[0], A[1], A[2], th, r]]).forEach(function (z) { if (z[3] > 1) wedge(c, x, y, u * (z[0] === 3 ? .9 : 1.4), 0, z[3], z[2], '', { al: .12 }); line(c, [[x, y], pol(x, y, u * 4, z[3])], tint(z[2], .4), 2.4, [6, 6]); var e = pol(x, y, u * z[4], z[3]); line(c, [[x, y], e], z[2], 6); dot(c, e[0], e[1], 10, z[2]); if (z[4] > z[0] - .05) { label(c, '(' + z[0] + ', ' + z[1] + '°)', e[0] + (z[0] === 3 ? 18 : -6), e[1] + (z[0] === 3 ? -16 : 28), { size: p ? 21 : 25, align: z[0] === 3 ? 'left' : 'center', color: z[2], plate: true }); var m = pol(x, y, u * z[0] * .6, z[3]); label(c, 'r', m[0] - 14, m[1] - 14, { size: 22, align: 'center', color: z[2] }); } });
  }, 0);
});
/* THREE CIRCLES, ONE PLACE */
D.register('gps', function (node) {
  var b = fig(node, 560, 520, 430, 430, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 9 : t % 9.5, k = p ? .68 : .86, Y0 = [(p ? 330 : 300) * k, 316 * k], S = [[205, 190, light() ? '#c62828' : '#ff6b6b', 'A'], [452, 230, K.BLUE, 'B'], [262, 452, K.GRN, 'C']].map(function (z) { var x = (z[0] + (p ? 30 : 0)) * k, y = z[1] * k; return [x, y, z[2], z[3], Math.hypot(x - Y0[0], y - Y0[1])]; }); S.forEach(function (z, i) { var f = ease((s - i * 2) / 1.4); if (f <= 0) return; c.save(); c.fillStyle = tint(z[2], .10); c.strokeStyle = z[2]; c.lineWidth = 5; c.beginPath(); c.arc(z[0], z[1], z[4] * f, 0, 7); c.fill(); c.stroke(); c.restore(); if (f < 1) line(c, [[z[0], z[1]], [z[0] + (Y0[0] - z[0]) * f, z[1] + (Y0[1] - z[1]) * f]], z[2], 2.4, [6, 6]); });
    S.forEach(function (z, i) { if (s < i * 2 - .4) return; c.save(); c.translate(z[0], z[1]); c.rotate(-.5); c.fillStyle = K.BLUE; c.fillRect(-32, -8, 21, 16); c.fillRect(11, -8, 21, 16); c.fillStyle = K.INK; c.fillRect(-10, -10, 20, 20); c.restore(); label(c, z[3], z[0], z[1] - 32, { size: p ? 23 : 28, align: 'center', color: z[2] }); }); if (s > 5.6) { dot(c, Y0[0], Y0[1], 11, K.VIO); label(c, 'you', Y0[0] + 20, Y0[1] + 4, { size: p ? 22 : 27, color: K.VIO, plate: true }); }
  }, 9);
});
/* DISTANCE ALONG THE PATH, DISPLACEMENT STRAIGHT */
D.register('distdisp', function (node) {
  var b = fig(node, 1160, 190, 430, 240, false), c = b.ax.c, p = b.port, F = function (f) { return Math.sin(f * Math.PI) * (.82 + .42 * Math.sin(f * 7.2)); };
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), q = one ? 1 : Math.min(1, (t % 5) / 3.4), x0 = p ? 40 : 250, W = p ? 350 : 620, y = b.H - (p ? 46 : 40), h = p ? 104 : 104, P = function (f) { return [x0 + W * f, y - h * F(f)]; }, L = [], j; for (j = 0; j <= 80; j++) L.push(P(j / 80)); line(c, L, tint(K.BLUE, .3), 3, [7, 7]); if (q > .02) line(c, L.slice(0, Math.max(2, Math.round(q * 80) + 1)), K.BLUE, 7); var e = P(q); if (q > .06) arrow(c, x0, y, e[0], e[1], { color: K.ACC, width: 6 }); dot(c, x0, y, 9, K.INK); dot(c, e[0], e[1], 9, K.INK); label(c, 'ℓ', x0 + W * .3, y - h * F(.3) - 24, { size: 30, align: 'center', color: K.BLUE }); label(c, 'd', x0 + (e[0] - x0) * .5, (y + e[1]) / 2 + 24, { size: 26, align: 'center', color: K.ACC });
  }, 0);
});
/* A ROLLING BALL TIMED WITH THE PULSE */
D.register('galileo', function (node) {
  var b = fig(node, 600, 430, 430, 330, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), s = one ? 3.4 : Math.min(3.4, t % 4.6), k = p ? .72 : 1, A = [40 * k, 62 * k], B = [560 * k, 250 * k], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], r = 15 * k, at = function (q) { var d = 20 + (L - 60) * q * q / 9.6; return [A[0] + u[0] * d + u[1] * r, A[1] + u[1] * d - u[0] * r]; }, i, T = 1, x0 = 20 * k, W = 560 * k, y = 356 * k; shape(c, [A, B, [A[0], B[1]]], tint(K.ORG, .2), K.INK, 3); for (i = 0; i < 4; i++) if (s >= i * .98 - .02) { var e = at(i * .98); dot(c, e[0], e[1], r, K.BLUE); label(c, 'beat ' + (i + 1), e[0] + (i ? 4 : 30), e[1] - 30 * k - 4, { size: p ? 16 : 20, align: 'center', color: K.BLUE }); } var g = at(s); c.save(); c.fillStyle = K.ACC; c.beginPath(); c.arc(g[0], g[1], r, 0, 7); c.fill(); c.restore();
    var ecg = function (q) { var f = ((q + .08) % .98 + .98) % .98; return f < .04 ? -.12 * f / .04 : f < .08 ? -.12 + 1.12 * (f - .04) / .04 : f < .12 ? 1 - 1.3 * (f - .08) / .04 : f < .16 ? -.3 + .3 * (f - .12) / .04 : f > .32 && f < .52 ? .22 * Math.sin((f - .32) / .2 * Math.PI) : 0; }, P = [], n = Math.round(s / 3.4 * 340); for (i = 0; i <= n; i++) P.push([x0 + W * i / 340, y - 52 * k * ecg(i / 340 * 3.4)]); if (P.length > 1) line(c, P, K.ACC, 4); label(c, 'Galileo used his own pulse as a measure of time', b.W / 2, b.H - 16, { size: p ? 16.5 : 21, align: 'center' });
  }, 0);
});
/* ============================================================
   THE 100 m IN BEIJING, split by split
   ============================================================ */
var BS = [1.85, 1.02, .91, .87, .85, .82, .82, .82, .83, .90], BT = [0], BVEL = BS.map(function (s) { return 10 / s; }), BAC = [2.92, 4.31, 1.30, .58, .32, .52, 0, 0, -.18, -1.04]; BS.forEach(function (s) { BT.push(BT[BT.length - 1] + s); });
function bd(t) { for (var i = 1; i < 11; i++) if (t <= BT[i]) return 10 * (i - 1) + 10 * (t - BT[i - 1]) / BS[i - 1]; return 100; }
function sprinter(c, x, gy, S, t) { guy(c, 'fast', (bd(t) / 4.6) % 1, x, gy, S, { who: 'marcus', floor: gy }); }
D.register('bdisp', function (node) {
  var b = fig(node, 1160, 392, 430, 730, false), ax = b.ax, c = ax.c, p = b.port, R = BT.map(function (t, i) { return [String(i * 10), t.toFixed(2)]; });
  plays(node, function (t) {
    ax.clear(); var K = C(), one = still(), s = one ? 9.69 : Math.min(9.69, (t % 7.6) * 1.7), k = 0; BT.forEach(function (q, i) { if (s >= q - .001) k = i; }); numtab(c, ['distance (m)', 'time (s)'], R, p ? 60 : 30, p ? 14 : 16, [130, 270], p ? 24 : 32.5, k, p ? 17 : 20, K); var x0 = p ? 52 : 410, x1 = b.W - 24, y0 = p ? 400 : 78, y1 = p ? 668 : 334; grid2(ax, x0, y0, x1, y1, [0, 10], [0, 105], [0, 2, 4, 6, 8, 10], [0, 20, 40, 60, 80, 100], p ? 15 : 17);
    var L = [], j; for (j = 0; j <= k; j++) L.push([ax.X(BT[j]), ax.Y(10 * j)]); if (k < 10) L.push([ax.X(s), ax.Y(bd(s))]); line(c, L, K.BLUE, 5); L.forEach(function (q) { dot(c, q[0], q[1], 6, K.BLUE); }); label(c, 'displacement (m)', p ? 8 : 330, p ? 304 : 20, { size: p ? 16 : 19, color: K.BLUE }); label(c, 'time from the gun (s)', (x0 + x1) / 2, b.H - 10, { size: p ? 16 : 19, align: 'center' }); if (s >= 9.69) label(c, '100 m at 9.69 s', ax.X(9.4), ax.Y(100) + 34, { size: p ? 18 : 22, align: 'right', color: K.ACC, plate: true }); var gx = p ? 24 : 560, gw = p ? 370 : 560, gy = p ? 384 : 70; line(c, [[gx, gy], [gx + gw, gy]], K.INK, 3); sprinter(c, gx + gw * bd(s) / 100, gy, p ? 28 : 34, s);
  }, 0);
});
function grid2(ax, x0, y0, x1, y1, X, Y, tx, ty, sz) { var c = ax.c, K = C(); part(ax, x0, y0, x1, y1, X[0], X[1], Y[0], Y[1]); tx.forEach(function (v) { line(c, [[ax.X(v), y0], [ax.X(v), y1]], K.GRID, 1.3); label(c, minus(String(v)), ax.X(v), y1 + sz, { size: sz, align: 'center' }); }); ty.forEach(function (v) { line(c, [[x0, ax.Y(v)], [x1, ax.Y(v)]], K.GRID, 1.3); label(c, minus(String(v)), x0 - 8, ax.Y(v), { size: sz, align: 'right' }); }); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.INK, 2.6); line(c, [[x0, y0], [x0, y1]], K.INK, 2.6); }
D.register('bvel', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax, c = ax.c, p = b.port;
  plays(node, function (t) {
    ax.clear(); var K = C(), one = still(), s = one ? 9.69 : Math.min(9.69, (t % 9) * 1.45), k = 0, sz = p ? 15 : 17, x0 = p ? 50 : 60, x1 = b.W - 14, h = p ? 166 : 186; BT.forEach(function (q, i) { if (s >= q - .001) k = i; }); label(c, 'displacement (m)', p ? 8 : 10, 14, { size: sz + 1, color: K.BLUE }); grid2(ax, x0, 34, x1, 34 + h, [0, 10], [0, 105], [0, 2, 4, 6, 8, 10], [0, 50, 100], sz); line(c, [[ax.X(0), ax.Y(0)], [ax.X(9.69), ax.Y(100)]], K.ACC, 3, [8, 6]); label(c, 'slope: 10.32 m/s', ax.X(3.4), ax.Y(66), { size: sz + 2, align: 'center', color: K.ACC, plate: true }); var L = [], j; for (j = 0; j <= k; j++) L.push([ax.X(BT[j]), ax.Y(10 * j)]); if (k < 10) L.push([ax.X(s), ax.Y(bd(s))]); line(c, L, K.BLUE, 4.5); L.forEach(function (q) { dot(c, q[0], q[1], 5, K.BLUE); }); if (k < 10 && s > 0) line(c, [[ax.X(BT[k]), ax.Y(10 * k)], [ax.X(BT[k + 1]), ax.Y(10 * k + 10)]], K.GRN, 6);
    var y = p ? 262 : 292; label(c, 'velocity (m/s)', p ? 8 : 10, y, { size: sz + 1, color: K.GRN }); grid2(ax, x0, y + 20, x1, y + 20 + h, [0, 10], [0, 14], [0, 2, 4, 6, 8, 10], [0, 4, 8, 12], sz); for (j = 0; j < 10; j++) { if (j > k) break; c.save(); c.fillStyle = tint(K.GRN, j === k && k < 10 ? .5 : .28); c.strokeStyle = K.GRN; c.lineWidth = 2.6; c.beginPath(); c.rect(ax.X(BT[j]), ax.Y(BVEL[j]), ax.X(BT[j + 1]) - ax.X(BT[j]) - 1, ax.Y(0) - ax.Y(BVEL[j])); c.fill(); c.stroke(); c.restore(); if (!p || j < 2 || j === 5 || j === 9) label(c, BVEL[j].toFixed(j < 2 || !p ? (p ? 2 : 1) : 1), (ax.X(BT[j]) + ax.X(BT[j + 1])) / 2, ax.Y(BVEL[j]) - 12, { size: p ? 15 : 16, align: 'center', color: K.GRN }); } line(c, [[ax.X(0), ax.Y(10.32)], [ax.X(9.69), ax.Y(10.32)]], K.ACC, 3, [8, 6]); label(c, '10.32 m/s, the whole race', ax.X(5.4), ax.Y(8.6), { size: sz + 1, align: 'center', color: K.ACC, plate: true }); label(c, 'time from the gun (s)', (x0 + x1) / 2, b.H - 8, { size: sz, align: 'center' });
  }, 0);
});
D.register('bva', function (node) {
  var b = fig(node, 620, 540, 430, 500, false), ax = b.ax, c = ax.c, p = b.port;
  plays(node, function (t) {
    ax.clear(); var K = C(), k = still() ? 9 : Math.min(9, Math.floor((t % 9.5) / .75)), sz = p ? 15 : 17, h = p ? 170 : 188; [['velocity (m/s)', BVEL, K.BLUE, [0, 14], [0, 4, 8, 12]], ['acceleration (m/s²)', BAC, K.ACC, [-2, 5], [-2, 0, 2, 4]]].forEach(function (z, i) { var y = i * (p ? 246 : 266), x0 = p ? 48 : 60, L; label(c, z[0], 10, y + 14, { size: sz + 3, color: z[2] }); grid2(ax, x0, y + 32, b.W - 14, y + 32 + h, [0, 104], z[3], [0, 20, 40, 60, 80, 100], z[4], sz); L = z[1].map(function (v, j) { return [ax.X(10 * j + 10), ax.Y(v)]; }); if (i === 0) L.unshift([ax.X(0), ax.Y(0)]); var m = k + (i === 0 ? 1 : 0); line(c, L, tint(z[2], .25), 3); line(c, L.slice(0, m + 1).length > 1 ? L.slice(0, m + 1) : [L[0], L[0]], z[2], 5); L.forEach(function (q, j) { if (j <= m) dot(c, q[0], q[1], j === m ? 8 : 5, z[2]); }); }); label(c, 'distance (m)', b.W / 2, b.H - 8, { size: sz, align: 'center' });
  }, 0);
});

/* ============================================================
   the figures of in1b.js that have a slider or a step: they play by
   themselves until somebody takes hold of them
   data-auto = which slider, from, to, seconds, rest at the end
   ============================================================ */
function auto(n) {
  var q = n.getAttribute('data-auto'); if (!q || n._auto) return; q = q.split(',').map(Number); var I = n.querySelectorAll('input[type=range]')[q[0]], raf = 0, t0 = 0, on = false, last = null, back = n._stop; if (!I) return; n._auto = true; var v0 = I.value;
  function put(v) { v = String(v); if (v === last) return; last = v; I.value = v; I.dispatchEvent(new Event('input')); }
  function stop() { on = false; cancelAnimationFrame(raf); }
  function loop(ts) { if (!on) return; if (!t0) t0 = ts; var t = ((ts - t0) / 1000) % (q[3] + q[4]), f = Math.min(1, t / q[3]), st = +I.step || 1, v = q[1] + (q[2] - q[1]) * f; if (st >= 1 && Math.abs(q[2] - q[1]) < 12) v = q[1] + Math.min(q[2] - q[1], Math.floor(f * (q[2] - q[1] + 1))); v = Math.round(v / st) * st; put(+v.toFixed(3)); raf = requestAnimationFrame(loop); }
  ['pointerdown', 'keydown'].forEach(function (e) { n.addEventListener(e, stop, true); }); n._start = function () { stop(); if (still()) return; on = true; t0 = 0; last = null; raf = requestAnimationFrame(loop); }; n._stop = function () { stop(); if (back) back(); put(v0); };
}
function autos() { Array.prototype.forEach.call(document.querySelectorAll('.iplot[data-auto]'), auto); var s = window.Reveal && Reveal.getCurrentSlide && Reveal.getCurrentSlide(); }
D.boot = (function (b) { return function () { b(); autos(); }; })(D.boot);
D.reboot = (function (b) { return function () { Array.prototype.forEach.call(document.querySelectorAll('.iplot[data-auto]'), function (n) { n._auto = false; }); b(); autos(); }; })(D.reboot);



D.boot();

})();
