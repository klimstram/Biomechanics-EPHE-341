/* ============================================================
   EPHE 341: Planes and axes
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
function limb(c, a, b, w, col) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }



function dot(c, x, y, r, col) { c.save(); c.fillStyle = '#fff'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); }
function tint(col, a) { var n = parseInt(col.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function flat(col) { return light() ? { g: '#e4e8e2', f: '#dfe9d8' }[col] : { g: '#24364f', f: '#21402f' }[col]; }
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
function pill(c, s, x, y, col, sz) { var w = wtext(c, s, sz) + sz * 1.5; c.save(); c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - sz * .95, w, sz * 1.9, sz); c.fill(); c.restore(); label(c, s, x, y + 1, { size: sz, align: 'center', color: light() ? '#fff' : '#0f1a2c' }); }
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

function PC(k) { var K = C(); return { sagittal: K.BLUE, frontal: K.GRN, transverse: K.VIO }[k]; }
var XC = function () { var K = C(); return [K.ACC, K.GRN, K.BLUE]; };

/* ============================================================
   THREE PLANES AND THREE AXES through somebody who can be turned.
   mode planes: one plane after another; meet: two planes and the line
   where they meet; axes: one axis after another; without a mode: walking,
   with a choice of planes
   ============================================================ */
var PL = [['sagittal', 'divides left from right'], ['frontal', 'divides front from back'], ['transverse', 'divides top from bottom']];
function roomDraw(b, V3, u, who, show, axs, big, cx, cy, S, name, win) {
  var c = b.ax.c, K = C(), V = vw(V3.az, V3.tl), H0 = .97, R = .62, T = 1.95 - H0, L = -H0, body = name === 'front' ? { hips: [0, 0, H0] } : null, x = cx, y = cy + S * (H0 - .02) * V.up[2];
  var P = function (p) { return [x + S * dt(p, V.ri), y - S * dt(p, V.up)]; }, quad = function (pts, col, a) { c.save(); c.beginPath(); pts.forEach(function (p, i) { var s = P(p); c[i ? 'lineTo' : 'moveTo'](s[0], s[1]); }); c.closePath(); c.fillStyle = col; c.globalAlpha = a; c.fill(); c.globalAlpha = Math.min(1, a * 2.8); c.strokeStyle = col; c.lineWidth = 1.8; c.stroke(); c.restore(); };
  /* the floor */
  var f = P([0, 0, 0]); disc(c, f[0], f[1], .66 * S, V3.tl);
  /* a plane is cut along the axis that is most across the view, so that one half lies behind the body and one in front */
  var bk = [], fr = [];
  show.forEach(function (s) {
    var k = s[0], al = s[1]; if (al < .01) return; var col = PC(k), h = [];
    if (k === 'sagittal') [-1, 1].forEach(function (q) { h.push([[[0, 0, 0], [q * R, 0, 0], [q * R, 0, H0 + T], [0, 0, H0 + T]], [q, 0, 0]]); });
    if (k === 'frontal') [-1, 1].forEach(function (q) { h.push([[[0, 0, 0], [0, q * R, 0], [0, q * R, H0 + T], [0, 0, H0 + T]], [0, q, 0]]); });
    if (k === 'transverse') { var byx = Math.abs(V.e[0]) > Math.abs(V.e[1]); [-1, 1].forEach(function (q) { h.push(byx ? [[[0, -R, H0], [0, R, H0], [q * R, R, H0], [q * R, -R, H0]], [q, 0, 0]] : [[[-R, 0, H0], [R, 0, H0], [R, q * R, H0], [-R, q * R, H0]], [0, q, 0]]); }); }
    h.forEach(function (z) { (dt(z[1], V.e) > 0 ? fr : bk).push([z[0], col, al]); });
  });
  bk.forEach(function (z) { quad(z[0], z[1], .30 * z[2]); });
  var AX = [[[-.72, 0, H0], [.78, 0, H0], 'x', 'front and back'], [[0, -.72, H0], [0, .78, H0], 'y', 'left and right'], [[0, 0, 0], [0, 0, 2.06], 'z', 'up and down']];
  var XS = XC(), ln = function (i, a) { var p = P(AX[i][0]), q = P(AX[i][1]); c.save(); c.globalAlpha = a; arrow(c, p[0], p[1], q[0], q[1], { color: XS[i], width: 3 + 3 * (big === i) }); c.restore(); };
  axs.forEach(function (a, i) { if (a > .01) ln(i, a * .5); });
  var hp = name === 'walk' && P3 && P3.body ? P3.body('walk', u, { who: who }) : null, dx = hp ? hp.v.hips[0] : 0, dy = hp ? hp.v.hips[1] : 0;
  man(c, name, u, V, x - S * dt([dx, dy, 0], V.ri), y + S * dt([dx, dy, 0], V.up), S, win, { who: who });
  fr.forEach(function (z) { quad(z[0], z[1], .15 * z[2]); });
  axs.forEach(function (a, i) { if (a < .01) return; ln(i, a * .75); var p = P(AX[i][0]), q = P(AX[i][1]), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; c.save(); c.globalAlpha = a; label(c, AX[i][2], q[0] + (q[0] - p[0]) / l * 16, q[1] + (q[1] - p[1]) / l * 16, { color: XS[i], size: b.port ? 24 : 24, align: 'center' }); c.restore(); });
  return P;
}
function fade3(t, T, i) { /* 1 while number i is on */ var s = t % (T * 4), a = i * T; if (s >= T * 3) return 1; return .10 + .90 * Math.max(0, Math.min(1, Math.min((s - a) / .5 + (i === 0 ? 1 : 0), (a + T - s) / .5 + 0))); }
D.register('axes3', function (node) {
  var md = node.getAttribute('data-mode'), W = md ? 600 : 1160, H = md ? 560 : 500, b = fig(node, W, H, 430, md ? 480 : 520, md ? false : undefined), p = b.port, c = b.ax.c, V = { az: md === 'planes' ? .95 : .9, tl: .30 }, who = md === 'planes' ? 'amara' : md === 'meet' ? 'arjun' : md === 'axes' ? 'mei' : 'marcus', now = 0, on = 'all', last = 0;
  var cx = md ? b.W / 2 : p ? 215 : 430, cy = p ? (md ? 232 : 250) : md ? 272 : 254, S = p ? (md ? 188 : 205) : md ? 228 : 214, win = [0, 0, b.W, b.H], sz = p ? 16 : 18;
  function draw(t) {
    now = t; b.ax.clear(); var K = C(), T = 3.2, st = t % (T * 4), i = Math.min(3, Math.floor(st / T)), one = still() || t < 0; V.az = V.hand ? V.az : (md === 'planes' ? .95 : .9) + .28 * Math.sin(t * .5);
    if (md === 'planes') {
      roomDraw(b, V, 0, who, PL.map(function (q, k) { return [q[0], one ? 1 : fade3(t, T, k)]; }), [0, 0, 0], -1, cx, cy, S, 'front', win); var j = one ? 3 : i;
      PL.forEach(function (q, k) { if (j === k) { label(c, q[0], b.W / 2, b.H - (p ? 34 : 40), { size: sz + 5, align: 'center', color: PC(q[0]) }); label(c, q[1], b.W / 2, b.H - (p ? 12 : 14), { size: sz, align: 'center', color: K.INK }); } });
      if (j === 3) PL.forEach(function (q, k) { label(c, q[0], b.W * (.2 + .3 * k), b.H - 20, { size: sz + 2, align: 'center', color: PC(q[0]) }); });
    } else if (md === 'meet') {
      var W3 = [['sagittal', 'frontal', 2], ['frontal', 'transverse', 1], ['sagittal', 'transverse', 0]], q = one ? W3[0] : W3[Math.floor(t / 4.5) % 3], g = one ? 1 : Math.min(1, (t % 4.5) / .5, (4.5 - t % 4.5) / .4), a3 = [0, 0, 0]; a3[q[2]] = one ? 1 : Math.max(0, Math.min(1, (t % 4.5 - .9) / .5)) * g;
      roomDraw(b, V, 0, who, [[q[0], g], [q[1], g]], a3, q[2], cx, cy, S, 'front', win); c.save(); c.globalAlpha = g;
      var s1 = q[0], s2 = q[1], w1 = wtext(c, s1, sz + 1), w2 = wtext(c, ' and ', sz), w3 = wtext(c, s2, sz + 1), x = b.W / 2 - (w1 + w2 + w3) / 2, y = b.H - (p ? 34 : 40); label(c, s1, x, y, { size: sz + 1, color: PC(s1) }); label(c, ' and ', x + w1, y, { size: sz, color: K.INK }); label(c, s2, x + w1 + w2, y, { size: sz + 1, color: PC(s2) }); label(c, 'meet along the ' + 'xyz'[q[2]] + '-axis', b.W / 2, b.H - (p ? 12 : 14), { size: sz, align: 'center', color: XC()[q[2]] }); c.restore();
    } else if (md === 'axes') {
      var ord = [2, 1, 0], k = one ? 3 : i, a = ord.map(function () { return 0; }); ord.forEach(function (n, m) { a[n] = one ? 1 : fade3(t, T, m); }); var pr = [['sagittal', 'frontal'], ['frontal', 'transverse'], ['sagittal', 'transverse']][k] || [];
      roomDraw(b, V, 0, who, pr.map(function (z) { return [z, .55]; }), a, k < 3 ? ord[k] : -1, cx, cy, S, 'front', win); var XS = XC(), nm = ['front and back', 'left and right', 'up and down'];
      if (k < 3) label(c, 'xyz'[ord[k]] + '-axis: ' + nm[ord[k]], b.W / 2, b.H - 20, { size: sz + 4, align: 'center', color: XS[ord[k]] }); else ord.forEach(function (n, m) { label(c, 'xyz'[n] + ': ' + nm[n], b.W * (.18 + .32 * m), b.H - 18, { size: sz - 1, align: 'center', color: XS[n] }); });
    } else {
      var sh = on === 'axes' ? [] : PL.filter(function (z) { return on === 'all' || on === z[0]; }).map(function (z) { return [z[0], 1]; });
      roomDraw(b, V, walk ? (t * .8) % 1 : 0, who, sh, [1, 1, 1], -1, cx, cy, S, walk ? 'walk' : 'front', p ? win : [0, 0, 860, b.H]); if (!p) { var yy = 96; PL.forEach(function (z) { var hot = on === 'all' || on === z[0]; c.save(); c.globalAlpha = hot ? 1 : .35; c.fillStyle = PC(z[0]); c.fillRect(800, yy - 18, 7, 62); label(c, z[0] + ' plane', 822, yy, { size: 21, color: PC(z[0]) }); label(c, z[1], 822, yy + 28, { size: 17, color: K.INK }); c.restore(); yy += 104; }); }
    }
    handSign(c, p ? 34 : 40, p ? 34 : 40, p ? 15 : 17);
  }
  var walk = true, t0 = 0;
  if (!md) {
    var r = ctlRow(b.ctl); keepOut(seg(r, [['all', 'All planes'], ['sagittal', 'Sagittal'], ['frontal', 'Frontal'], ['transverse', 'Transverse'], ['axes', 'Only the axes']], on, function (v) { on = v; draw(now); }));
    var g = el('button', 'ibtn'); g.innerHTML = 'Stand still'; g.addEventListener('click', function () { walk = !walk; g.innerHTML = walk ? 'Stand still' : 'Walk'; draw(now); }); g.setAttribute('data-unsafe', '1'); r.appendChild(g);
  }
  turnable(node, b, V, 0, 0, b.W, b.H, function () { draw(now); }); plays(node, draw, md ? -1 : 0);
});

/* ============================================================
   THE JOINT ACTIONS. Each one turns the bones of a body in the
   anatomical position about the axis of the joint, through the
   normal active range.
   ax: the axis, a positive angle goes to the second name; j the joint and
   k the point that swings (rad: the radius of the arc in arm lengths);
   v the view; w the height of the picture in metres, c where its middle is
   as seen from the joint; back: the name of the way home after flexion
   ============================================================ */
function spine(ax, a) { return ['spine_01', 'spine_02', 'spine_03'].map(function (b) { return tn(b, ax, a / 3); }); }
function lift(a) { return [tn('thigh_r', Ym, a), tn('calf_r', Y_, a)]; }
var AR = Math.PI / 2;
var JA = {
  shoulder_flex: { t: 'Shoulder', pl: 'sagittal', n: ['hyperextension', 'flexion'], back: 'extension', lo: -45, hi: 160, v: SIDE, ax: Ym, j: 'shR', k: 'wrR', rad: 1.12, w: 2.05, c: [.02, 0, -.32], add: function (a) { return [tn('clavicle_r', X_, -.10 * Math.max(0, a) / 2.8), tn('upperarm_r', Ym, a)]; } },
  elbow_flex: { t: 'Elbow', pl: 'sagittal', n: ['extension', 'flexion'], lo: 0, hi: 140, v: SIDE, ax: Ym, j: 'elR', k: 'tipR', rad: .95, w: 1.35, c: [.10, 0, .02], add: function (a) { return [tn('lowerarm_r', Ym, a)]; } },
  wrist_flex: { t: 'Wrist', pl: 'sagittal', n: ['hyperextension', 'flexion'], back: 'extension', lo: -60, hi: 70, v: SIDE, ax: Ym, j: 'wrR', k: 'tipR', rad: 1.12, w: .62, c: [.0, 0, .02], add: function (a) { return [tn('lowerarm_r', Ym, AR), tn('hand_r', Ym, a)]; } },
  neck_flex: { t: 'Neck', pl: 'sagittal', n: ['hyperextension', 'flexion'], back: 'extension', lo: -40, hi: 40, v: SIDE, ax: Y_, j: 'neck', k: 'top', rad: 1.18, w: .86, c: [0, 0, .05], add: function (a) { return [tn('neck_01', Y_, a * .5), tn('head', Y_, a * .5)]; } },
  trunk_flex: { t: 'Trunk', pl: 'sagittal', n: ['hyperextension', 'flexion'], back: 'extension', lo: -25, hi: 75, v: SIDE, ax: Y_, j: 'hips', k: 'top', rad: 1.12, w: 2.15, c: [.16, 0, .02], add: function (a) { return spine(Y_, a).concat([tn('upperarm_r', Ym, a * .85), tn('upperarm_l', Ym, a * .85)]); } },
  hip_flex: { t: 'Hip', pl: 'sagittal', n: ['hyperextension', 'flexion'], back: 'extension', lo: -20, hi: 70, v: SIDE, ax: Ym, j: 'hipR', k: 'ankR', rad: 1.13, w: 2.05, c: [.12, 0, .05], add: function (a) { return [tn('thigh_r', Ym, a)]; } },
  knee_flex: { t: 'Knee', pl: 'sagittal', n: ['extension', 'flexion'], lo: 0, hi: 130, v: SIDE, ax: Y_, j: 'kneeR', k: 'ankR', rad: 1.30, w: 1.45, c: [-.06, 0, .10], add: function (a) { return [tn('calf_r', Y_, a)]; } },
  ankle: { t: 'Ankle', pl: 'sagittal', n: ['dorsiflexion', 'plantar flexion'], lo: -20, hi: 45, v: SIDE, ax: Y_, j: 'ankR', k: 'toeR', rad: 1.35, w: .72, c: [.05, 0, .05], add: function (a) { return lift(.75).concat([tn('foot_r', Y_, a)]); } },
  shoulder_abd: { t: 'Shoulder', pl: 'frontal', n: ['adduction', 'abduction'], lo: 0, hi: 160, v: FRONT, ax: Xm, j: 'shR', k: 'wrR', rad: 1.12, w: 2.05, c: [0, 0, -.32], add: function (a) { return [tn('clavicle_r', Xm, a * .14), tn('upperarm_r', Xm, a * .86)]; } },
  wrist_dev: { t: 'Wrist', pl: 'frontal', n: ['ulnar deviation', 'radial deviation'], lo: -28, hi: 18, v: FRONT, ax: Xm, j: 'wrR', k: 'tipR', rad: 1.2, w: .52, c: [0, 0, -.05], add: function (a) { return [tn('upperarm_r', Xm, .35), tn('hand_r', Xm, a)]; } },
  neck_bend: { t: 'Neck', pl: 'frontal', n: ['lateral flexion to the left', 'lateral flexion to the right'], lo: -35, hi: 35, v: FRONT, ax: X_, j: 'neck', k: 'top', rad: 1.18, w: .90, c: [0, 0, .05], add: function (a) { return [tn('neck_01', X_, a * .5), tn('head', X_, a * .5)]; } },
  trunk_bend: { t: 'Trunk', pl: 'frontal', n: ['lateral flexion to the left', 'lateral flexion to the right'], lo: -30, hi: 30, v: FRONT, ax: X_, j: 'hips', k: 'top', rad: 1.12, w: 2.15, c: [0, 0, .02], add: function (a) { return spine(X_, a); } },
  hip_abd: { t: 'Hip', pl: 'frontal', n: ['adduction', 'abduction'], lo: 0, hi: 40, v: FRONT, ax: Xm, j: 'hipR', k: 'ankR', rad: 1.13, w: 2.05, c: [0, -.05, .05], add: function (a) { return [tn('thigh_r', Xm, a)]; } },
  ankle_inv: { t: 'Ankle', pl: 'frontal', n: ['eversion', 'inversion'], lo: -15, hi: 30, v: FRONT, ax: X_, j: 'ankR', r0: [0, 0, -.17], w: .62, c: [0, .02, .02], add: function (a) { return lift(.75).concat([tn('foot_r', X_, a)]); } },
  shoulder_rot: { t: 'Shoulder', pl: 'transverse', n: ['external rotation', 'internal rotation'], lo: -60, hi: 60, v: [Math.PI / 2, .62], ax: Z_, j: 'elR', r0: [.52, 0, 0], w: 1.45, c: [.0, .12, .16], add: function (a) { return [tn('upperarm_r', X_, .18), tn('upperarm_r', Z_, a), tn('lowerarm_r', rotV(Ym, Z_, a), AR)]; } },
  shoulder_hab: { t: 'Shoulder at 90°', pl: 'transverse', n: ['horizontal abduction', 'horizontal adduction'], lo: -40, hi: 100, v: ABOVE, ax: Z_, j: 'shR', k: 'wrR', rad: 1.18, w: 1.75, c: [.12, .06, 0], add: function (a) { return [tn('clavicle_r', Xm, .15), tn('upperarm_r', Xm, 1.18), tn('clavicle_r', Z_, a * .15), tn('upperarm_r', Z_, a * .85)]; } },
  pronation: { t: 'Forearm', pl: 'transverse', n: ['supination', 'pronation'], lo: -75, hi: 80, v: [.62, .42], ax: Xm, j: 'wrR', r0: [0, 0, .17], w: .66, c: [0, 0, 0], add: function (a) { return [tn('lowerarm_r', Ym, AR), tn('lowerarm_r', Xm, (a + 1.31) * .55), tn('hand_r', Xm, (a + 1.31) * .45)]; } },
  neck_rot: { t: 'Neck', pl: 'transverse', n: ['rotation to the left', 'rotation to the right'], lo: -60, hi: 60, v: ABOVE, ax: Zm, j: 'neck', r0: [.27, 0, 0], w: 1.0, c: [.02, 0, 0], add: function (a) { return [tn('neck_01', Zm, a * .4), tn('head', Zm, a * .6)]; } },
  trunk_rot: { t: 'Trunk', pl: 'transverse', n: ['rotation to the right', 'rotation to the left'], lo: -40, hi: 40, v: ABOVE, ax: Z_, j: 'hips', r0: [.56, 0, 0], w: 1.95, c: [0, 0, 0], add: function (a) { return spine(Z_, a).concat([tn('upperarm_r', rotV(Xm, Z_, a), 1.25), tn('upperarm_l', rotV(X_, Z_, a), 1.25)]); } },
  hip_rot: { t: 'Hip', pl: 'transverse', n: ['external rotation', 'internal rotation'], lo: -35, hi: 35, v: FRONT, ax: Xm, j: 'kneeR', k: 'ankR', rad: 1.25, w: 1.75, c: [0, .0, -.02], add: function (a) { return [tn('thigh_r', Ym, AR), tn('thigh_r', Xm, a), tn('calf_r', rotV(Y_, Xm, a), AR)]; } },
  girdle: { t: 'Shoulder girdle', pl: 'frontal', n: ['depression', 'elevation'], lo: -8, hi: 24, v: FRONT, ax: Xm, j: 'neck', r0: [0, -.30, -.02], w: .95, c: [0, 0, .02], add: function (a) { return ['r', 'l'].reduce(function (L, s) { var A = s === 'r' ? Xm : X_; return L.concat([tn('clavicle_' + s, A, a), tn('upperarm_' + s, A, -a)]); }, []); } }
};
var WHOJ = ['kenji', 'amara', 'liam', 'nia', 'marcus', 'mei', 'arjun', 'raven'];
/* the angle at t seconds, in degrees, and the name of what the body is doing */
function beatOf(A) { return A.lo < 0 ? [[0, 0], [1.5, A.hi], [2.2, A.hi], [3.7, 0], [5, A.lo], [5.7, A.lo], [7, 0], [CYC, 0]] : [[0, 0], [2.4, A.hi], [3.3, A.hi], [5.9, 0], [CYC, 0]]; }
var CYC = 7.4;
function nameAt(A, t) { t = ((t % CYC) + CYC) % CYC; var B = beatOf(A), i, d = 0; for (i = 1; i < B.length; i++) { if (B[i][1] !== B[i - 1][1]) d = B[i][1] > B[i - 1][1] ? 1 : -1; if (t <= B[i][0]) break; } return { a: keyE(t, B), s: d > 0 ? A.n[1] : A.back && t < 3.7 ? A.back : A.n[0] }; }
var ZERO = {};
function zeroOf(k, who) { var id = k + who; if (ZERO[id]) return ZERO[id]; if (!window.P3 || !P3.body) return null; var B = P3.body('front', 0, { who: who, add: JA[k].add(0) }); return B ? ZERO[id] = B.v : null; }
/* one joint action in the frame [x, y, w, h] of the canvas. a in degrees. o: who, V (another view), names (write the two names at the ends of the arc), sz, now (the name of what is going on) */
function actDraw(c, k, a, x, y, w, h, o) {
  var A = JA[k], K = C(), Z = zeroOf(k, o.who), V = o.V || vw(A.v[0], A.v[1]), S = Math.min(h / A.w, w / (A.wx || A.w * .62)) , col = PC(A.pl), ra = a * DEG; if (!Z) return;
  var J0 = Z[A.j], m = plus(J0, A.c, 1), ox = x + w / 2 - S * dt(m, V.ri), oy = y + h / 2 + S * dt(m, V.up), P = function (p) { return [ox + S * dt(p, V.ri), oy - S * dt(p, V.up)]; }, win = [x, y, x + w, y + h];
  /* the floor, when the body stands in the picture */
  if (V.up[2] > .5) { var f = P([.05, 0, 0]); if (f[1] < y + h - 2) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.globalAlpha = light() ? .10 : .35; c.fillStyle = light() ? '#0f172a' : '#000'; c.beginPath(); c.ellipse(f[0], f[1], .32 * S, Math.max(.035, .3 * Math.abs(V.e[2])) * S, 0, 0, 7); c.fill(); c.restore(); } }
  if (Math.abs(a) > 3) man(c, 'front', 0, V, ox, oy, S, win, { who: o.who, add: A.add(0), alpha: .20 });
  var B = man(c, 'front', 0, V, ox, oy, S, win, { who: o.who, add: A.add(ra) }); if (!B) return;
  var J = B.v[A.j], r = A.r0; if (!r) { r = plus(Z[A.k], J0, -1); r = plus(r, A.ax, -dt(r, A.ax)); r = [r[0] * A.rad, r[1] * A.rad, r[2] * A.rad]; }
  var at = function (d) { return P(plus(J, rotV(r, A.ax, d * DEG), 1)); }, arc = function (d0_, d1) { var L = [], n = Math.max(2, Math.ceil(Math.abs(d1 - d0_) / 5)); for (var i = 0; i <= n; i++) L.push(at(d0_ + (d1 - d0_) * i / n)); return L; };
  /* the axis of the joint: a line through it, or a ring when it comes straight out of the picture */
  var n = A.ax, e = [P(plus(J, n, -.34 * A.w / 2)), P(plus(J, n, .34 * A.w / 2))], q = P(J), lw = o.lw || 3;
  if (Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) > 16) line(c, e, K.ACC, lw, [9, 6]);
  c.save(); c.fillStyle = K.ACC; c.beginPath(); c.arc(q[0], q[1], lw * 1.3, 0, 7); c.fill(); c.strokeStyle = K.ACC; c.lineWidth = lw * .75; c.beginPath(); c.arc(q[0], q[1], lw * 2.7, 0, 7); c.stroke(); c.restore();
  var L = arc(A.lo, A.hi); c.save(); c.globalAlpha = .55; line(c, L, col, lw * .8); c.restore(); if (Math.abs(a) > 2) line(c, arc(0, a), col, lw * 1.7);
  [[L, 1], [L.slice().reverse(), A.lo < 0 ? 1 : 0]].forEach(function (z) { var l = z[0], u = l[l.length - 1], v = l[l.length - 2]; if (z[1]) { var d = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1; arrow(c, u[0] - (u[0] - v[0]) / d * 12, u[1] - (u[1] - v[1]) / d * 12, u[0] + (u[0] - v[0]) / d * 5, u[1] + (u[1] - v[1]) / d * 5, { color: col, width: lw * 1.2 }); } });
  var z0 = at(0), za = at(a); c.save(); c.fillStyle = light() ? '#fff' : '#0f1a2c'; c.strokeStyle = col; c.lineWidth = lw * .8; c.beginPath(); c.arc(z0[0], z0[1], lw * 1.7, 0, 7); c.fill(); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(za[0], za[1], lw * 2, 0, 7); c.fill(); c.restore();
  return { S: S, at: at, q: q, P: P };
}
/* the name of what is going on, in the colour of its plane */
function actName(c, s, x, y, w, col, sz) { while (wtext(c, s, sz) + sz * 1.3 > w && sz > 11) sz -= .5; pill(c, s, x, y, col, sz); }
D.register('acts', function (node) {
  var ks = node.getAttribute('data-acts').split(','), n = ks.length, off = +(node.getAttribute('data-who') || 0), pr = D.portrait(), hh = 236, b = fig(node, 1160, 452, 430, hh * 0 + Math.ceil(n / 2) * 316, false), c = b.ax.c, p = b.port;
  function draw(t) {
    b.ax.clear(); var K = C(), one = still(), gap = p ? 8 : 14, col = p ? 2 : n, w = (b.W - gap * (col + 1)) / col, h = p ? 236 : 368;
    ks.forEach(function (k, i) {
      var A = JA[k], solo = p && n % 2 && i === n - 1, x = solo ? (b.W - w) / 2 : gap + (i % col) * (w + gap), y = p ? 4 + Math.floor(i / 2) * 316 : 4, q = one ? { a: A.hi, s: A.n[1] } : nameAt(A, t);
      c.save(); c.fillStyle = tint(PC(A.pl), light() ? .06 : .12); c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.restore();
      actDraw(c, k, q.a, x + 2, y + 2, w - 4, h - 4, { who: WHOJ[(off + i) % 8], lw: p ? 2.4 : 3.2 });
      label(c, A.t, x + w / 2, y + h + (p ? 18 : 24), { size: p ? 17 : 21, align: 'center', color: K.INK }); if (one) { var N1 = A.n[0] + ' ↔ ' + A.n[1], z1 = p ? 14 : 16; if (wtext(c, N1, z1) < w) label(c, N1, x + w / 2, y + h + (p ? 46 : 56), { size: z1, align: 'center', color: PC(A.pl) }); else A.n.forEach(function (m, r) { label(c, m + (r ? '' : ' ↔'), x + w / 2, y + h + (p ? 41 : 48) + r * 19, { size: z1 - 1, align: 'center', color: PC(A.pl) }); }); } else actName(c, q.s, x + w / 2, y + h + (p ? 48 : 60), w, PC(A.pl), p ? 16 : 19);
    });
  }
  plays(node, draw, 0);
});

/* ============================================================
   NAME THE ACTION: one small moving body, without its name
   ============================================================ */
D.register('quizact', function (node) {
  var k = node.getAttribute('data-act'), A = JA[k], b = fig(node, 230, 262, 230, 250, false), c = b.ax.c, who = node.getAttribute('data-who');
  plays(node, function (t) { b.ax.clear(); actDraw(c, k, still() ? A.hi : nameAt(A, t).a, 0, 0, b.W, b.H, { who: who, lw: 2.4 }); }, 0);
});

/* ============================================================
   EVERY JOINT ACTION WITH ITS PLANE AND ITS AXIS: the table of the slide
   chooses, the body moves, and it can be turned
   ============================================================ */
D.register('joints', function (node) {
  var tbl = node.querySelector('table.actions'), p = D.portrait(), wrap = el('div', 'iwrap ijoints'), left = el('div', 'jleft'), right = el('div', 'jright'), stage = el('div', 'istage'), cv = el('canvas'), ctl = el('div', 'ictls');
  stage.appendChild(cv); left.appendChild(stage); left.appendChild(ctl); node.insertBefore(wrap, node.firstChild); wrap.appendChild(left); wrap.appendChild(right); if (tbl) right.appendChild(tbl);
  var ax = new Axes(cv, { w: p ? 430 : 400, h: p ? 330 : 470, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false }), b = { cv: cv, W: ax.W, H: ax.H }, c = ax.c; if (p) cv.style.maxWidth = '680px';
  var key = 'shoulder_flex', a = 0, V = { az: 0, tl: 0 }, play = false, raf = 0, t0 = 0, t = 0, say = '', want = null, order = Object.keys(JA);
  function draw() {
    ax.clear(); var A = JA[key], K = C(), W = ax.W, H = ax.H; actDraw(c, key, a, 4, 4, W - 8, H - 74, { who: WHOJ[order.indexOf(key) % 8], V: vw(V.az, V.tl), lw: 3.4 });
    handSign(c, 30, 30, 15); label(c, A.t, W / 2, H - 52, { size: 22, align: 'center', color: K.INK }); var z = Math.abs(a) < 1.5 && !play ? 'anatomical position' : say || A.n[1]; actName(c, z + (Math.abs(a) < 1.5 ? '' : '  ' + d0(Math.abs(a)) + '°'), W / 2, H - 19, W, PC(A.pl), 19);
  }
  var row = ctlRow(ctl), sl = slider(row, 'Range', -45, 160, 1, 0, function (v) { return minus(d0(v)) + '°'; }, function (v) { if (play) return; say = v > a ? JA[key].n[1] : v < a ? (JA[key].back && v > 0 ? JA[key].back : JA[key].n[0]) : say; a = v; draw(); }), g = el('button', 'ibtn'); g.setAttribute('data-unsafe', '1'); row.appendChild(g); ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { sl.input.addEventListener(e, function () { stop(); }, { passive: true }); }); g.addEventListener('click', function () { if (play) stop(); else { t = 0; go(); } });
  function tag() { g.innerHTML = play ? '❚❚ Stop' : '▶ Move'; }
  function stop() { play = false; want = null; cancelAnimationFrame(raf); tag(); }
  function loop(ts) { if (!t0) t0 = ts - t * 1000; t = (ts - t0) / 1000; var A = JA[key];
    if (want) { var f = want.from, q = Math.min(1, (t - want.t) / 1.3), e = ease(q); a = f + (want.to - f) * e; say = want.s; if (q >= 1 && t - want.t > 3) { t = want.up ? (A.lo < 0 ? 2.2 : 3.3) : want.to === 0 ? (A.lo < 0 ? 3.7 : 5.9) : 5.7; t0 = ts - t * 1000; want = null; } } else { var n = nameAt(A, t); a = n.a; say = n.s; }
    sl.quiet(Math.round(a)); draw(); if (play) raf = requestAnimationFrame(loop); }
  function go() { cancelAnimationFrame(raf); if (still()) { a = JA[key].hi; draw(); return; } play = true; tag(); t0 = 0; raf = requestAnimationFrame(loop); }
  function pick(k, end, word) { var A = JA[k]; if (k !== key || !end) { a = 0; } if (k !== key) { V.az = A.v[0]; V.tl = Math.max(.0, A.v[1]); V.hand = false; } key = k; sl.input.min = A.lo; sl.input.max = A.hi; t = 0; var to = end === 'lo' ? (A.back && word === A.back ? 0 : A.lo) : A.hi; if (end === 'lo' && to === 0) a = A.hi; else a = 0; want = end ? { from: a, to: to, t: 0, s: word, up: end === 'hi' } : null; say = word || ''; sl.quiet(a); go(); }
  if (tbl) { var acts = Array.prototype.slice.call(tbl.querySelectorAll('.act[data-j]')), hit = function (e) { var q = e.target.closest ? e.target.closest('.act[data-j]') : null; if (!q) return; e.preventDefault(); acts.forEach(function (z) { z.classList.toggle('on', z === q); }); pick(q.getAttribute('data-j'), q.getAttribute('data-e'), q.textContent.trim()); }; tbl.addEventListener('click', hit); tbl.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') hit(e); }); }
  var names = el('div', 'icalc-chips jch'); right.appendChild(names);
  order.forEach(function (k) { var A = JA[k], q = el('button', 'icalc-chip'); q.innerHTML = A.t.replace(' at 90°', ''); q.setAttribute('data-k', k); q.addEventListener('click', function () { acts && acts.forEach(function (z) { z.classList.remove('on'); }); pick(k); fill(); }); names.appendChild(q); }); keepOut(names);
  function fill() { var pl = JA[key].pl; Array.prototype.forEach.call(names.children, function (q) { var A = JA[q.getAttribute('data-k')]; q.style.display = A.pl === pl ? '' : 'none'; q.classList.toggle('on', q.getAttribute('data-k') === key); }); }
  var pick0 = pick; pick = function (k, e, w) { pick0(k, e, w); fill(); };
  turnable(node, b, V, 0, 0, b.W, b.H, function () { draw(); });
  sl.input.min = -45; sl.input.max = 160; tag(); fill(); node._draw = draw; draw(); node._start = go; node._stop = function () { stop(); };
});

/* ============================================================
   ONE MOVEMENT, THREE SHARES. The arm turns once, by 156°, about a
   slanted axis: that is the turn whose parts about the three axes are
   90° each (90² + 90² + 90² = 156²). Beside it the three parts alone
   ============================================================ */
var DG = { n: [1 / Math.sqrt(3), -1 / Math.sqrt(3), 1 / Math.sqrt(3)], a: 90 * Math.sqrt(3) };
D.register('diag', function (node) {
  var b = fig(node, 1160, 440, 430, 900, false), c = b.ax.c, p = b.port, V = { az: 1.15, tl: .22 }, now = 0, who = 'nia', TR = null, D0 = [.05, -.42, .91], SH = null, UP = null;
  /* the arm as it hangs, turned to where the movement starts */
  function start() { if (SH) return true; var B = window.P3 && P3.body && P3.body('front', 0, { who: who }); if (!B) return false; SH = B.v.shR; var u = plus(B.v.wrR, SH, -1), l = Math.hypot(u[0], u[1], u[2]); u = u.map(function (q) { return q / l; }); var d = D0.slice(), m = Math.hypot(d[0], d[1], d[2]); d = d.map(function (q) { return q / m; }); var x = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]], s = Math.hypot(x[0], x[1], x[2]); UP = tn('upperarm_r', x.map(function (q) { return q / s; }), Math.atan2(s, dt(u, d))); return true; }
  function add(a) { return [UP, tn('upperarm_r', DG.n, a)]; }
  var SM = [['90° of flexion', 'in the sagittal plane', 'sagittal', SIDE, function (a) { return [tn('upperarm_r', Ym, a)]; }, Ym], ['90° of adduction', 'in the frontal plane', 'frontal', FRONT, function (a) { return [tn('upperarm_r', Xm, 1.30), tn('upperarm_r', X_, a)]; }, X_], ['90° of internal rotation', 'in the transverse plane', 'transverse', [Math.PI / 2, .75], function (a) { a -= .8; return [tn('upperarm_r', X_, .18), tn('upperarm_r', Z_, a), tn('lowerarm_r', rotV(Ym, Z_, a), AR)]; }, Z_]];
  function trail(P, L, col, w, dash) { line(c, L.map(P), col, w, dash); }
  function draw(t) {
    now = t; b.ax.clear(); if (!start()) return; var K = C(), one = still(), q = one ? .62 : keyE(t % 5.6, [[0, 0], [.5, 0], [3, 1], [4, 1], [5.2, 0], [5.6, 0]]); if (!V.hand) V.az = 1.15 + (one ? 0 : .25 * Math.sin(t * .45));
    var v = vw(V.az, V.tl), S = p ? 178 : 262, cx = p ? 215 : 300, cy = p ? 170 : 235, m = [0, -.12, 1.28], ox = cx - S * dt(m, v.ri), oy = cy + S * dt(m, v.up), P = function (r) { return [ox + S * dt(r, v.ri), oy - S * dt(r, v.up)]; }, win = p ? [0, 0, 430, 372] : [0, 0, 640, 440];
    if (!TR) { TR = []; for (var i = 0; i <= 30; i++) TR.push(P3.body('front', 0, { who: who, add: add(DG.a * DEG * i / 30) }).v.tipR); }
    man(c, 'front', 0, v, ox, oy, S, win, { who: who, add: add(0), alpha: .2 }); man(c, 'front', 0, v, ox, oy, S, win, { who: who, add: add(DG.a * DEG * q) });
    trail(P, TR, tint(K.ACC, .6), 2.4, [7, 6]); if (q > .03) trail(P, TR.slice(0, Math.max(2, Math.ceil(q * 30) + 1)), K.ACC, 5); var a = P(TR[0]), e = P(TR[30]), e1 = P(TR[29]); arrow(c, e1[0], e1[1], e[0] + (e[0] - e1[0]) * .6, e[1] + (e[1] - e1[1]) * .6, { color: K.ACC, width: 4 }); dot(c, a[0], a[1], 5, K.ACC);
    label(c, 'the hand starts here', Math.max(p ? 84 : 100, Math.min(a[0], p ? 340 : 540)), a[1] - 20, { size: p ? 15 : 17, align: 'center', color: K.ACC, plate: true }); handSign(c, 30, 30, 15);
    if (!p) { label(c, 'one movement', 640, 34, { size: 24, color: K.INK }); label(c, 'and no plane has all of it', 640, 62, { size: 17, color: K.MUT }); label(c, 'Name it by its three shares.', 640, 396, { size: 19, color: K.INK }); label(c, 'That is what the planes are for.', 640, 422, { size: 19, color: K.INK }); }
    else { label(c, 'one movement', 215, 398, { size: 20, align: 'center', color: K.INK }); label(c, 'and no plane has all of it', 215, 422, { size: 15, align: 'center', color: K.MUT }); label(c, 'Name it by its three shares.', 215, 868, { size: 17, align: 'center', color: K.INK }); label(c, 'That is what the planes are for.', 215, 890, { size: 17, align: 'center', color: K.INK }); }
    SM.forEach(function (z, i) {
      var w = p ? 150 : 158, h = p ? 134 : 206, x = p ? 10 : 640 + i * 174, y = p ? 440 + i * 138 : 88, s = p ? 82 : 128, vv = vw(z[3][0], z[3][1]), col = PC(z[2]), mm = [0, i === 0 ? 0 : -.16, 1.12], X = x + w / 2 - s * dt(mm, vv.ri), Y = y + h / 2 + s * dt(mm, vv.up), a = AR * q;
      c.save(); c.fillStyle = tint(col, light() ? .07 : .14); c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill(); c.restore(); man(c, 'front', 0, vv, X, Y, s, [x, y, x + w, y + h], { who: who, add: z[4](0), alpha: .2 }); var B = man(c, 'front', 0, vv, X, Y, s, [x, y, x + w, y + h], { who: who, add: z[4](a) }); if (!B) return;
      var J = i === 2 ? B.v.elR : B.v.shR, r = plus(B.v[i === 2 ? 'wrR' : 'tipR'], J, -1), L = [], k; for (k = 0; k <= 12; k++) { var g = plus(J, rotV(r, z[5], -a * k / 12), 1); L.push([X + s * dt(g, vv.ri), Y - s * dt(g, vv.up)]); } if (a > .04) { line(c, L.slice().reverse(), col, 3.6); }
      if (p) { label(c, z[0], 172, y + 54, { size: 18, color: col }); label(c, z[1], 172, y + 78, { size: 15, color: K.INK }); } else { var ww = z[0].split(' of '); label(c, ww[0] + ' of', x + w / 2, y + h + 22, { size: 17, align: 'center', color: col }); label(c, ww[1], x + w / 2, y + h + 44, { size: 17, align: 'center', color: col }); label(c, z[1], x + w / 2, y + h + 68, { size: 13.5, align: 'center', color: K.INK }); }
    });
  }
  turnable(node, b, V, 0, 0, p ? 430 : 620, p ? 372 : 440, function () { draw(now); }); plays(node, draw, 2);
});

/* ============================================================
   THE AXIS OF THE ELBOW GOES WITH THE ARM: a wheel in the plane in
   which the forearm moves, with its hub. Raise the arm and the wheel
   goes from the sagittal to the transverse plane
   ============================================================ */
D.register('jointaxis', function (node) {
  var b = fig(node, 1160, 420, 430, 560), c = b.ax.c, p = b.port, V = { az: 1.0, tl: .30 }, ab = 0, fl = 60, who = 'arjun', now = 0, A0 = null, on = false, raf = 0, t0 = 0;
  function draw() {
    b.ax.clear(); if (!window.P3 || !P3.body) return; var K = C(), Z = P3.body('front', 0, { who: who }); if (!Z) return; if (A0 == null) { var u = plus(Z.v.elR, Z.v.shR, -1); A0 = Math.atan2(-u[1], -u[2]); }
    var v = vw(V.az, V.tl), S = p ? 235 : 262, m = [.05, -.22, 1.22], cx = p ? 215 : 330, cy = p ? 205 : 212, ox = cx - S * dt(m, v.ri), oy = cy + S * dt(m, v.up), P = function (r) { return [ox + S * dt(r, v.ri), oy - S * dt(r, v.up)]; }, win = p ? [0, 0, 430, 420] : [0, 0, 700, 420];
    var th = ab * DEG, hub = [0, Math.cos(th), -Math.sin(th)], add = [tn('upperarm_r', Xm, th - A0), tn('lowerarm_r', [-hub[0], -hub[1], -hub[2]], fl * DEG)], B = P3.body('front', 0, { who: who, add: add }), E = B.v.elR, up = [0, -Math.sin(th), -Math.cos(th)], R = .34, near = dt(hub, v.e) > 0, W = [], i;
    for (i = 0; i <= 60; i++) W.push(P(plus(plus(E, X_, R * Math.cos(i / 60 * TAU)), up, R * Math.sin(i / 60 * TAU))));
    var wheel = function (al) { c.save(); c.beginPath(); W.forEach(function (q, k) { c[k ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.closePath(); c.fillStyle = K.ACC; c.globalAlpha = al; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.ACC; c.lineWidth = 3.5; c.stroke(); c.restore(); }, h0 = P(plus(E, hub, -.30)), h1 = P(plus(E, hub, .30));
    man(c, 'front', 0, v, ox, oy, S, win, { who: who, add: add }); wheel(.16); var e = P(E), w = P(plus(E, rotV(up, [-hub[0], -hub[1], -hub[2]], fl * DEG), R)); line(c, [e, P(plus(E, up, -R)), e, w], K.ACC, 3); arrow(c, h0[0], h0[1], h1[0], h1[1], { color: K.VIO, width: 6 }); arrow(c, h1[0], h1[1], h0[0], h0[1], { color: K.VIO, width: 6 }); dot(c, e[0], e[1], 5, K.VIO); handSign(c, 30, 30, 15);
    var pl = ab < 8 ? ['the wheel is in the sagittal plane', PC('sagittal')] : ab > 82 ? ['the wheel is in the transverse plane', PC('transverse')] : ['the wheel is in none of the three planes', K.INK], x = p ? 16 : 730, y = p ? 446 : 56, z = p ? 15 : 18;
    if (!p) label(c, 'one elbow, one action', x, y, { size: 24, color: K.INK }); if (!p) y += 48; c.fillStyle = K.ACC; c.fillRect(x, y - 3, 26, 6); label(c, 'the wheel', x + 36, y, { size: z + 1, color: K.ACC }); label(c, 'the plane the elbow moves in', p ? x + 122 : x + 36, p ? y : y + 26, { size: p ? 14 : z - 2, color: K.INK }); y += p ? 28 : 66; c.fillStyle = K.VIO; c.fillRect(x, y - 3, 26, 6); label(c, 'the hub', x + 36, y, { size: z + 1, color: K.VIO }); label(c, 'the axis it turns about', p ? x + 122 : x + 36, p ? y : y + 26, { size: p ? 14 : z - 2, color: K.INK }); y += p ? 34 : 78;
    label(c, ab < 8 ? 'arm at the side' : ab > 82 ? 'arm raised to the side, ' + deg(ab) : 'arm raised by ' + deg(ab), x, y, { size: z + 1, color: K.INK }); label(c, pl[0], x, y + (p ? 26 : 32), { size: p ? 17 : 20, color: pl[1] }); if (!p) label(c, 'Move the limb and the wheel moves with it. So does the hub.', x, y + 66, { size: 14, color: K.INK });
  }
  var r = ctlRow(b.ctl), s1 = slider(r, 'Shoulder abduction', 0, 90, 1, ab, deg, function (q) { if (on) return; ab = q; draw(); }), s2 = slider(r, 'Elbow flexion', 0, 140, 1, fl, deg, function (q) { if (on) return; fl = q; draw(); }), g = el('button', 'ibtn'); g.setAttribute('data-unsafe', '1'); ctlRow(b.ctl).appendChild(g); [s1, s2].forEach(function (z) { ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { z.input.addEventListener(e, function () { stop(); }, { passive: true }); }); });
  function tag() { g.innerHTML = on ? '❚❚ Stop' : '▶ Raise the arm'; }
  function stop() { on = false; cancelAnimationFrame(raf); tag(); }
  function loop(ts) { if (!t0) t0 = ts; var t = ((ts - t0) / 1000) % 15; ab = keyE(t, [[0, 0], [4.4, 0], [7, 90], [12, 90], [14.4, 0], [15, 0]]); fl = 65 - 55 * Math.cos(t / 15 * TAU * 6); s1.quiet(Math.round(ab)); s2.quiet(Math.round(fl)); draw(); if (on) raf = requestAnimationFrame(loop); }
  function go() { cancelAnimationFrame(raf); if (still()) { draw(); return; } on = true; tag(); t0 = 0; raf = requestAnimationFrame(loop); }
  g.addEventListener('click', function () { on ? stop() : go(); }); turnable(node, b, V, 0, 0, p ? 430 : 700, 420, draw); tag(); node._draw = draw; draw(); node._start = go; node._stop = function () { cancelAnimationFrame(raf); on = false; tag(); ab = 0; fl = 60; s1.quiet(0); s2.quiet(60); draw(); };
});

/* ============================================================
   THE SAME 90° SEEN FROM TWO SIDES. The arm goes up from 15.7° to
   105.7° in the frontal plane; its length in each view against its real one
   ============================================================ */
D.register('views', function (node) {
  var b = fig(node, 1160, 400, 430, 620, false), c = b.ax.c, p = b.port, who = 'mei', A0 = null, a0 = 15.7;
  function one(B, v, i, q, K) {
    var col = i ? K.ACC : K.GRN, w = p ? 205 : 370, h = p ? 330 : 330, x = p ? 6 + i * 213 : 10 + i * 390, y = 4, S = p ? 172 : 205, m = [0, i ? 0 : -.18, 1.20], ox = x + w / 2 - S * dt(m, v.ri), oy = y + h / 2 + S * dt(m, v.up), P = function (r) { return [ox + S * dt(r, v.ri), oy - S * dt(r, v.up)]; }, win = [x, y, x + w, y + h];
    c.save(); c.fillStyle = tint(col, light() ? .06 : .12); c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.restore(); man(c, 'front', 0, v, ox, oy, S, win, { who: who, add: [tn('upperarm_r', Xm, a0 * DEG - A0)], alpha: .2 }); man(c, 'front', 0, v, ox, oy, S, win, { who: who, add: [tn('upperarm_r', Xm, (a0 + q) * DEG - A0)] });
    var s = B.v.shR, L = Math.hypot(B.v.tipR[1] - s[1], B.v.tipR[2] - s[2]), at = function (d) { return P([s[0], s[1] - L * Math.sin(d * DEG), s[2] - L * Math.cos(d * DEG)]); }, T = [], k; for (k = 0; k <= 24; k++) T.push(at(a0 + 90 * k / 24)); line(c, T, tint(col, .6), 2.4, [7, 6]); if (q > 2) line(c, T.slice(0, Math.max(2, Math.ceil(q / 90 * 24) + 1)), col, 5); var j = P(s), e = at(a0 + q); line(c, [j, e], col, 3); dot(c, j[0], j[1], 6, col); dot(c, e[0], e[1], 6, col);
    var f = i ? Math.abs(Math.cos((a0 + q) * DEG)) : 1; label(c, d0(100 * f) + '%', e[0] + (i ? 18 : q > 60 ? 0 : -16), e[1] + (i ? 0 : q > 60 ? -22 : 0), { size: p ? 18 : 22, align: i ? 'left' : q > 60 ? 'center' : 'right', color: col, plate: true });
    label(c, i ? 'seen from the side' : 'seen from the front', x + w / 2, y + h + 22, { size: p ? 16 : 19, align: 'center', color: K.INK }); label(c, 'this view measures ' + (i ? '180°' : '90°'), x + w / 2, y + h + 48, { size: p ? 15 : 18, align: 'center', color: col });
  }
  function draw(t) {
    b.ax.clear(); var K = C(), q = still() ? 90 : keyE(t % 6.4, [[0, 0], [.7, 0], [3, 90], [4.4, 90], [6, 0], [6.4, 0]]); if (!window.P3 || !P3.body) return; var B = P3.body('front', 0, { who: who }); if (!B) return; if (A0 == null) { var u = plus(B.v.tipR, B.v.shR, -1); A0 = Math.atan2(-u[1], -u[2]); }
    one(B, vw(FRONT[0], 0), 0, q, K); one(B, vw(0, 0), 1, q, K);
    var x = p ? 14 : 800, y = p ? 420 : 30, T = [['the same 90°', 23, K.INK, 27], ['and only one view shows it', 17, K.INK, 32], ['the % at each hand: how long the arm', 14.5, K.INK, 20], ['looks in that view, out of its real length', 14.5, K.INK, 36], ['from the front', 19, K.GRN, 25], ['90°, and the arm keeps', 16, K.INK, 22], ['all 100% of its length', 16, K.INK, 36], ['from the side', 19, K.ACC, 25], ['180° straight up through', 16, K.INK, 22], ['the shoulder, and the arm', 16, K.INK, 22], ['looks 27% as long at the top', 16, K.INK, 36], ['No shoulder can do that.', 19, K.INK, 0]];
    if (p) T = [['the same 90°, and only one view shows it', 17, K.INK, 26], ['the % at each hand: how long the arm looks', 14.5, K.INK, 20], ['in that view, out of its real length', 14.5, K.INK, 30], ['from the front: 90°, and the arm keeps', 15, K.GRN, 21], ['all 100% of its length', 15, K.GRN, 28], ['from the side: 180° straight up through the', 15, K.ACC, 21], ['shoulder, and the arm looks 27% as long', 15, K.ACC, 28], ['No shoulder can do that.', 17, K.INK, 0]];
    T.forEach(function (z) { label(c, z[0], x, y, { size: z[1], color: z[2] }); y += z[3]; });
  }
  plays(node, draw, 0);
});



D.boot();

})();
