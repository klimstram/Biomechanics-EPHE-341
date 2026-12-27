/* ============================================================
   EPHE 341: Lecture 1, introduction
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

/* the measured stride and jump (SUSU youth motion dataset, CC BY 4.0) and the topics of the term */
window.IN1A = {"body":{"src":"SUSU youth motion dataset, subject SUSU-30, trial Walking1-2","j":["head","neck","trunk","pelvis","shL","elL","wrL","shR","elR","wrR","hipL","kneeL","ankL","heelL","mtL","toeL","hipR","kneeR","ankR","heelR","mtR","toeR"],"links":[["head","neck","c"],["neck","trunk","c"],["trunk","pelvis","c"],["neck","shL","l"],["shL","elL","l"],["elL","wrL","l"],["neck","shR","r"],["shR","elR","r"],["elR","wrR","r"],["pelvis","hipL","l"],["hipL","kneeL","l"],["kneeL","ankL","l"],["ankL","heelL","l"],["heelL","mtL","l"],["mtL","toeL","l"],["ankL","mtL","l"],["pelvis","hipR","r"],["hipR","kneeR","r"],["kneeR","ankR","r"],["ankR","heelR","r"],["heelR","mtR","r"],["mtR","toeR","r"],["ankR","mtR","r"]],"n":61,"P":[60,-4,1841,46,-11,1504,47,-11,1279,14,-1,1016,55,194,1463,119,246,1169,323,247,1021,40,-219,1471,-72,-231,1174,-133,-289,918,7,75,934,-78,148,471,-379,78,151,-478,66,139,-299,67,18,-243,50,18,21,-77,927,225,-90,475,243,-74,68,180,-59,7,410,-88,36,464,-93,39,85,-10,1841,73,-16,1504,76,-15,1280,42,-3,1017,82,189,1465,138,242,1170,337,248,1013,67,-224,1468,-40,-233,1170,-93,-288,912,37,73,934,-29,155,463,-349,79,164,-449,68,170,-297,61,26,-236,55,13,48,-79,930,250,-89,475,245,-73,69,181,-58,8,411,-87,32,465,-90,36,111,-15,1841,100,-21,1505,103,-17,1280,69,-5,1019,108,185,1467,155,239,1170,347,249,1005,94,-228,1466,-7,-236,1166,-51,-288,906,64,72,934,23,162,457,-316,80,181,-413,70,204,-283,64,35,-226,57,7,74,-82,934,269,-90,477,246,-73,69,182,-58,8,412,-88,31,466,-90,33,136,-21,1842,126,-25,1506,130,-18,1281,94,-6,1020,134,182,1470,171,235,1171,354,252,996,122,-231,1465,27,-238,1162,-8,-287,900,91,71,933,77,166,453,-277,82,200,-368,71,238,-260,69,46,-217,59,0,97,-83,937,287,-96,477,247,-73,69,182,-59,9,413,-88,30,466,-91,31,161,-25,1844,153,-27,1508,155,-19,1282,118,-6,1021,159,180,1473,187,231,1173,359,254,987,150,-234,1463,62,-239,1158,38,-285,894,117,71,932,131,168,452,-235,84,218,-313,75,268,-232,74,62,-204,62,-4,119,-83,940,301,-102,477,247,-74,69,182,-59,10,413,-89,29,467,-91,30,185,-30,1846,179,-30,1510,179,-20,1284,141,-7,1023,183,178,1476,200,227,1175,361,256,979,177,-235,1463,97,-240,1155,86,-284,891,141,70,933,186,171,456,-190,85,236,-262,73,289,-194,81,78,-171,70,9,141,-83,942,314,-107,476,248,-74,70,183,-59,10,413,-89,28,468,-91,29,210,-33,1849,205,-32,1513,203,-21,1287,164,-8,1025,206,176,1480,213,224,1178,361,257,972,204,-237,1464,133,-240,1154,135,-282,889,166,68,936,240,172,462,-143,85,253,-218,71,300,-137,90,93,-113,81,26,163,-85,944,323,-107,476,248,-74,70,182,-59,11,414,-89,28,468,-92,28,234,-35,1853,229,-33,1517,226,-22,1290,187,-11,1028,228,175,1484,225,220,1181,358,259,966,230,-238,1467,169,-239,1154,185,-279,889,189,66,940,292,173,471,-91,85,265,-172,72,306,-77,95,105,-49,87,40,185,-87,947,330,-106,475,249,-75,71,182,-59,12,414,-89,27,468,-92,28,259,-37,1857,253,-35,1521,249,-23,1294,210,-12,1033,249,174,1488,236,218,1186,355,261,962,255,-239,1470,205,-239,1155,235,-276,891,213,64,945,342,172,481,-37,85,271,-121,76,308,-15,98,113,16,89,49,208,-89,950,338,-105,475,250,-74,72,183,-59,13,414,-89,27,468,-92,27,284,-38,1861,276,-35,1526,272,-24,1299,233,-13,1038,270,174,1492,248,215,1190,350,262,959,280,-239,1475,241,-239,1157,285,-273,895,236,63,951,392,171,494,19,86,273,-69,80,304,49,100,116,85,90,55,230,-90,955,343,-106,476,251,-74,72,183,-58,14,414,-89,27,468,-92,27,309,-38,1865,299,-36,1530,295,-25,1303,256,-14,1043,291,173,1496,259,214,1194,345,264,958,304,-240,1479,278,-238,1160,335,-270,900,260,62,956,440,170,507,76,87,270,-16,84,295,117,101,117,157,91,58,251,-90,959,349,-106,477,251,-75,73,184,-58,15,415,-89,27,468,-93,27,333,-38,1869,322,-36,1533,318,-25,1307,278,-14,1047,312,173,1500,269,212,1199,339,265,958,327,-240,1483,314,-238,1162,385,-266,907,283,62,961,485,167,519,134,88,264,39,88,280,187,102,115,231,92,59,273,-90,963,353,-106,478,251,-74,74,184,-57,16,415,-90,27,469,-92,27,356,-36,1871,344,-36,1536,341,-25,1310,301,-15,1050,333,173,1502,279,210,1203,334,265,958,350,-240,1487,349,-238,1165,436,-263,914,306,61,964,529,163,530,194,89,253,96,91,261,260,103,110,309,92,59,295,-91,966,359,-105,479,252,-74,75,184,-56,18,414,-91,26,469,-93,27,379,-34,1873,367,-36,1538,364,-25,1312,323,-16,1052,354,174,1504,289,209,1207,329,266,960,373,-239,1490,380,-238,1169,485,-260,923,329,60,967,570,159,541,255,89,239,156,94,237,335,105,104,389,94,59,317,-92,968,364,-104,480,253,-74,76,185,-55,20,414,-91,26,469,-93,26,402,-32,1874,390,-35,1539,387,-26,1313,346,-16,1053,375,175,1505,300,208,1211,325,266,962,397,-238,1493,414,-238,1171,533,-257,932,352,60,968,608,155,550,318,90,223,219,96,209,412,107,97,470,95,58,339,-92,968,370,-104,481,254,-73,77,186,-54,22,415,-90,26,469,-94,26,425,-30,1874,413,-34,1540,410,-25,1314,368,-17,1053,396,176,1505,311,207,1214,322,266,964,421,-237,1494,449,-238,1174,580,-254,941,375,60,968,643,151,558,383,91,205,286,98,179,490,108,90,552,97,57,360,-93,968,377,-102,481,256,-73,79,187,-51,25,416,-90,26,468,-95,26,447,-27,1873,437,-32,1539,433,-24,1313,390,-17,1052,418,177,1504,322,206,1217,320,266,966,446,-236,1495,482,-239,1175,626,-251,951,399,60,967,674,147,562,450,91,185,356,100,148,569,110,83,634,99,57,381,-93,967,385,-101,481,258,-71,81,188,-50,28,418,-89,25,470,-95,25,470,-24,1871,461,-30,1537,455,-23,1311,413,-17,1050,439,179,1502,334,205,1219,320,266,969,471,-234,1494,516,-238,1176,670,-248,959,422,60,965,701,144,563,519,92,165,429,102,117,649,113,78,717,102,59,403,-94,965,394,-100,481,259,-70,84,189,-48,31,418,-89,25,471,-92,23,493,-20,1868,487,-28,1536,479,-21,1308,435,-17,1048,462,181,1500,347,205,1220,322,267,971,496,-232,1492,548,-238,1175,713,-245,968,445,59,963,724,140,561,589,93,145,506,104,86,729,115,75,798,105,65,424,-93,964,404,-98,480,261,-69,86,191,-47,34,419,-89,24,471,-93,23,516,-17,1865,511,-26,1533,502,-20,1305,459,-17,1045,483,183,1497,361,204,1221,324,267,973,522,-229,1490,578,-237,1175,753,-243,976,470,59,959,743,137,556,661,94,128,585,107,60,808,117,74,878,107,73,447,-93,962,414,-97,480,263,-68,88,192,-46,37,419,-88,24,471,-93,23,541,-14,1861,536,-23,1529,525,-18,1301,483,-17,1042,506,186,1494,377,204,1221,330,268,975,548,-227,1487,610,-237,1173,791,-241,982,495,59,955,758,134,547,732,96,115,665,110,38,885,118,77,955,107,84,471,-93,959,424,-96,479,265,-68,91,193,-45,41,420,-88,24,471,-93,23,565,-10,1857,561,-20,1526,550,-16,1297,508,-17,1038,528,188,1490,393,204,1220,338,270,976,574,-224,1484,639,-236,1171,828,-239,987,520,59,950,772,130,536,799,97,108,742,111,23,956,119,87,1026,108,102,495,-92,956,435,-97,478,267,-68,93,194,-45,45,420,-89,23,471,-94,22,590,-6,1853,586,-17,1521,575,-14,1293,533,-15,1033,551,191,1486,412,204,1219,348,272,977,600,-221,1481,669,-234,1168,862,-238,990,547,60,945,784,125,524,860,98,107,812,111,16,1018,119,102,1086,108,125,520,-91,952,448,-98,476,269,-69,96,195,-46,49,420,-89,23,471,-94,22,615,-1,1849,611,-14,1517,600,-11,1288,560,-14,1029,574,193,1482,431,205,1216,360,272,978,626,-217,1477,698,-233,1166,895,-236,992,574,62,939,797,122,513,910,98,108,872,109,14,1070,119,118,1135,108,146,546,-90,948,463,-100,475,272,-70,99,196,-48,54,421,-89,23,471,-94,22,640,4,1845,636,-10,1513,627,-9,1284,587,-12,1024,598,197,1477,453,206,1214,375,274,977,652,-214,1474,726,-231,1163,925,-236,993,601,63,934,813,121,506,947,95,107,917,100,12,1107,118,128,1171,110,162,572,-88,945,480,-102,474,275,-70,102,198,-49,60,421,-90,22,471,-94,21,666,10,1841,662,-6,1509,653,-6,1280,613,-10,1020,622,200,1473,477,208,1210,393,276,975,679,-210,1471,754,-229,1161,954,-235,992,629,66,929,838,119,503,966,91,100,938,88,5,1127,117,124,1189,112,158,598,-86,941,498,-105,473,280,-71,107,201,-51,68,423,-91,21,471,-94,21,692,17,1838,689,-1,1506,680,-2,1276,640,-8,1017,647,204,1470,502,209,1206,415,279,973,706,-205,1469,780,-227,1159,980,-235,990,655,69,926,868,117,501,973,87,90,940,78,-2,1135,112,103,1200,108,133,625,-84,938,519,-108,471,286,-73,112,205,-54,77,423,-93,21,471,-94,21,718,24,1836,716,4,1504,707,2,1274,668,-5,1015,672,209,1466,530,212,1201,440,281,969,735,-201,1468,805,-225,1158,1004,-234,988,682,71,926,896,115,501,972,81,79,931,71,-7,1136,102,78,1204,98,101,655,-80,935,542,-110,469,293,-75,119,210,-58,87,424,-94,19,472,-94,21,744,30,1834,743,9,1503,736,5,1273,697,-4,1014,698,213,1464,559,215,1196,468,284,965,764,-196,1467,829,-223,1157,1025,-234,984,712,72,926,921,115,499,974,76,72,927,67,-8,1138,89,61,1208,82,79,683,-80,933,570,-112,466,303,-77,126,218,-61,102,425,-94,18,471,-95,21,771,37,1833,771,15,1502,766,9,1272,728,-2,1014,725,219,1461,590,218,1192,499,286,960,792,-189,1468,851,-221,1156,1044,-234,980,742,74,926,941,114,494,988,76,70,932,68,-3,1147,79,49,1218,71,61,715,-78,931,602,-115,461,317,-79,135,230,-63,119,428,-93,17,473,-95,21,798,45,1834,799,21,1502,796,12,1273,760,0,1014,754,224,1459,622,222,1187,535,289,954,819,-183,1469,873,-218,1157,1060,-234,975,772,77,927,964,113,493,998,77,68,934,68,1,1156,80,34,1228,71,37,747,-77,930,641,-119,455,336,-79,147,249,-63,141,432,-94,17,476,-96,19,826,52,1836,827,26,1503,825,15,1274,789,2,1014,784,229,1457,656,226,1183,574,291,947,846,-178,1473,893,-215,1159,1074,-234,970,801,79,929,991,113,494,1001,77,68,935,68,2,1157,81,30,1228,72,32,777,-75,930,686,-124,448,361,-79,160,276,-63,169,438,-94,19,481,-97,16,852,59,1837,855,32,1505,853,18,1276,816,4,1017,814,234,1455,692,230,1179,617,294,941,874,-174,1477,912,-212,1163,1085,-234,965,826,80,933,1015,115,496,1002,78,68,935,68,2,1158,81,29,1229,71,30,805,-73,930,734,-129,442,391,-78,177,310,-61,200,448,-95,25,490,-99,12,879,65,1838,883,37,1507,880,21,1279,842,6,1019,845,239,1453,728,234,1174,662,296,933,900,-170,1481,929,-210,1166,1093,-234,961,852,82,936,1033,120,497,1003,79,68,935,69,2,1159,82,28,1229,72,28,832,-71,931,786,-132,437,426,-78,198,353,-60,233,467,-95,36,501,-98,9,907,72,1840,910,40,1509,906,22,1282,868,7,1021,876,242,1452,765,238,1170,712,299,925,926,-166,1486,945,-208,1170,1099,-234,958,876,83,941,1046,127,497,1003,80,68,936,69,3,1159,82,27,1230,72,28,861,-68,931,838,-133,434,470,-78,219,405,-59,262,492,-98,51,515,-102,6,934,78,1842,937,44,1511,930,23,1285,893,8,1023,906,245,1451,803,242,1166,764,301,918,951,-163,1491,959,-207,1174,1103,-234,954,899,84,944,1057,132,496,1004,81,68,936,69,4,1159,82,27,1230,72,26,886,-68,933,892,-133,434,517,-77,236,456,-56,284,528,-100,67,544,-105,17,961,82,1844,962,46,1513,955,23,1288,917,9,1026,934,247,1451,841,246,1163,817,303,913,975,-161,1495,973,-207,1179,1106,-234,952,923,86,948,1066,135,495,1005,81,68,936,69,4,1160,83,26,1230,72,26,911,-68,935,946,-133,437,562,-75,253,499,-52,298,576,-101,84,595,-109,34,989,85,1847,987,48,1517,980,23,1291,940,10,1029,962,249,1452,879,249,1160,872,304,908,997,-160,1499,985,-207,1184,1106,-235,951,946,87,951,1074,135,494,1005,82,68,936,69,5,1160,83,26,1230,72,25,935,-66,937,1000,-132,442,611,-73,266,545,-52,307,632,-101,97,653,-108,49,1017,87,1851,1011,49,1520,1003,24,1295,963,12,1032,989,250,1454,917,252,1158,928,305,906,1019,-159,1504,997,-206,1188,1106,-236,950,969,89,954,1082,135,494,1006,82,69,936,69,5,1160,83,26,1231,72,25,958,-64,941,1053,-131,450,664,-72,273,596,-52,312,691,-99,105,714,-105,58,1044,89,1855,1035,50,1524,1027,25,1299,987,13,1037,1015,250,1457,957,254,1156,985,306,906,1040,-159,1508,1008,-206,1194,1105,-237,950,991,90,958,1088,136,494,1008,82,70,936,69,6,1160,82,25,1231,73,24,982,-63,946,1105,-130,459,720,-72,276,648,-55,312,753,-95,109,779,-100,63,1070,90,1858,1058,50,1528,1051,25,1303,1010,14,1041,1040,250,1460,997,255,1156,1042,305,908,1062,-159,1512,1017,-206,1199,1104,-239,951,1013,91,962,1094,136,495,1009,82,72,937,69,8,1160,83,25,1231,72,24,1006,-62,951,1155,-129,469,775,-72,274,699,-57,306,820,-92,110,848,-95,66,1096,89,1861,1081,50,1531,1074,25,1306,1033,14,1045,1064,250,1463,1038,256,1157,1099,305,912,1085,-159,1515,1028,-206,1205,1101,-240,952,1034,89,965,1100,136,496,1010,81,74,937,68,9,1161,82,25,1231,72,23,1031,-61,955,1205,-127,480,834,-71,268,753,-59,295,889,-88,109,921,-91,67,1120,88,1864,1105,49,1534,1097,25,1309,1056,14,1048,1087,249,1467,1078,256,1159,1156,303,919,1108,-160,1518,1039,-206,1211,1099,-242,954,1056,90,967,1107,134,497,1011,80,76,938,67,11,1161,82,24,1232,72,23,1055,-61,959,1252,-124,491,892,-70,258,808,-61,278,960,-87,105,996,-88,66,1145,86,1866,1128,49,1535,1120,25,1311,1078,15,1050,1111,249,1470,1118,255,1161,1212,302,927,1131,-160,1520,1050,-206,1216,1096,-245,957,1078,90,969,1115,131,497,1013,79,79,939,66,14,1161,82,24,1232,71,21,1079,-61,961,1296,-120,502,952,-69,243,865,-61,257,1033,-86,99,1073,-85,65,1170,83,1867,1151,48,1537,1143,25,1313,1101,15,1051,1136,248,1472,1158,254,1163,1268,299,936,1154,-161,1521,1063,-206,1220,1095,-247,958,1100,91,969,1123,128,498,1015,78,81,940,64,17,1163,81,23,1233,71,20,1102,-60,963,1338,-117,511,1012,-70,231,926,-61,232,1110,-86,92,1151,-86,61,1195,81,1867,1174,47,1537,1166,25,1313,1124,16,1051,1160,247,1473,1197,254,1164,1322,296,946,1178,-163,1521,1077,-206,1223,1094,-250,960,1122,91,969,1131,126,498,1017,77,84,941,63,21,1163,80,23,1233,71,19,1125,-60,963,1377,-113,520,1075,-71,211,989,-61,203,1187,-89,85,1232,-88,57,1220,78,1867,1198,45,1536,1189,24,1312,1146,16,1051,1185,246,1473,1235,253,1167,1375,291,956,1201,-164,1520,1092,-206,1225,1094,-253,962,1144,91,969,1139,125,498,1019,76,86,942,63,25,1164,80,23,1234,71,19,1148,-60,963,1412,-110,526,1141,-71,190,1055,-62,173,1266,-91,77,1313,-91,54,1244,75,1866,1222,43,1535,1213,23,1311,1169,16,1050,1211,244,1473,1272,252,1168,1427,287,967,1225,-166,1519,1108,-206,1226,1096,-257,964,1166,91,968,1148,125,499,1021,76,89,943,62,29,1164,80,22,1234,71,18,1172,-60,962,1444,-107,530,1209,-72,168,1126,-63,140,1346,-94,70,1396,-95,53,1269,72,1865,1246,41,1534,1236,22,1309,1192,15,1048,1237,242,1472,1309,251,1170,1476,281,979,1248,-168,1516,1126,-206,1226,1099,-260,965,1189,91,966,1156,125,500,1023,76,92,944,62,33,1165,80,23,1234,71,18,1196,-60,959,1472,-105,531,1279,-73,146,1200,-65,108,1426,-96,64,1478,-99,54,1294,69,1863,1270,39,1532,1260,20,1307,1216,15,1046,1264,240,1472,1344,250,1172,1524,276,991,1272,-170,1514,1145,-206,1225,1104,-263,966,1212,90,965,1164,125,500,1025,76,95,946,62,37,1166,80,22,1234,71,18,1220,-61,957,1496,-104,529,1351,-75,125,1277,-67,77,1507,-101,61,1559,-102,58,1319,65,1860,1295,37,1529,1284,18,1305,1241,15,1043,1291,237,1471,1378,249,1173,1568,270,1004,1296,-173,1511,1165,-206,1223,1112,-267,967,1237,92,963,1173,125,501,1027,76,98,947,62,41,1166,80,22,1234,71,18,1246,-61,954,1516,-103,523,1424,-77,105,1357,-72,49,1588,-104,62,1639,-104,65,1345,61,1857,1321,34,1526,1309,17,1302,1266,15,1041,1318,234,1470,1411,248,1174,1610,264,1015,1320,-176,1507,1187,-206,1220,1122,-271,967,1261,91,961,1184,126,501,1030,76,100,949,62,46,1167,81,21,1235,71,18,1272,-61,951,1534,-102,515,1498,-81,92,1437,-77,28,1665,-107,68,1716,-108,76,1370,55,1854,1346,30,1522,1334,15,1298,1292,14,1037,1346,231,1468,1444,247,1175,1648,259,1024,1345,-179,1503,1209,-207,1217,1135,-275,966,1286,90,958,1196,127,501,1033,77,104,950,62,50,1167,80,21,1235,71,18,1299,-62,946,1550,-98,505,1565,-84,84,1511,-81,13,1734,-109,79,1784,-110,93,1395,50,1850,1372,26,1518,1360,13,1294,1320,12,1033,1374,227,1466,1475,246,1175,1685,254,1032,1370,-182,1498,1232,-208,1212,1150,-278,965,1312,89,954,1211,127,500,1036,77,107,953,63,56,1168,80,20,1235,71,17,1327,-64,942,1566,-95,496,1625,-86,81,1579,-85,5,1794,-111,93,1843,-111,112,1420,43,1846,1398,22,1514,1386,10,1290,1347,11,1028,1403,223,1464,1505,245,1174,1719,249,1037,1395,-187,1493,1256,-210,1207,1168,-280,962,1338,87,951,1228,127,499,1040,77,111,955,63,62,1169,81,19,1235,72,17,1356,-66,936,1581,-93,488,1676,-88,82,1634,-85,3,1843,-112,106,1891,-113,127,1446,37,1842,1425,17,1510,1413,7,1285,1375,9,1024,1430,218,1462,1535,244,1173,1750,245,1040,1420,-191,1487,1282,-213,1202,1189,-283,958,1366,85,946,1247,129,497,1046,78,116,959,64,70,1170,81,18,1235,72,18,1384,-68,932,1602,-92,484,1708,-86,79,1672,-80,-2,1875,-112,111,1921,-114,135,1472,30,1839,1452,12,1506,1441,4,1281,1403,6,1020,1458,213,1460,1563,243,1173,1779,242,1041,1446,-196,1481,1307,-216,1196,1214,-285,953,1395,83,942,1269,131,496,1053,78,121,964,66,79,1171,81,17,1235,72,18,1411,-71,927,1631,-92,481,1724,-84,72,1683,-75,-4,1890,-110,100,1937,-113,123,1498,22,1836,1480,6,1503,1470,1,1277,1432,4,1016,1486,208,1458,1590,242,1171,1805,240,1039,1472,-201,1475,1334,-220,1190,1242,-287,946,1424,81,938,1295,133,493,1062,80,127,970,68,89,1172,80,16,1236,72,17,1440,-72,923,1660,-92,477,1732,-81,67,1682,-72,-4,1899,-105,76,1950,-106,92,1525,14,1834,1508,0,1500,1498,-4,1275,1462,3,1012,1515,203,1458,1614,241,1170,1829,239,1036,1498,-207,1471,1362,-223,1184,1272,-288,939,1455,80,933,1326,135,488,1073,82,133,978,71,101,1173,80,16,1237,73,16,1470,-74,921,1685,-92,476,1741,-81,65,1684,-71,-3,1908,-99,57,1960,-100,68,1552,5,1832,1535,-6,1498,1528,-8,1273,1493,1,1010,1543,198,1457,1637,239,1169,1849,239,1030,1524,-213,1466,1392,-226,1179,1307,-289,931,1487,78,930,1363,138,482,1087,84,141,990,73,117,1175,80,16,1239,73,15,1499,-75,920,1708,-93,471,1750,-80,63,1689,-70,1,1917,-95,42,1970,-97,49,1579,-3,1832,1563,-12,1498,1558,-12,1272,1524,-1,1009,1571,192,1457,1659,238,1168,1866,239,1022,1551,-218,1463,1423,-230,1173,1344,-290,923,1518,75,928,1406,142,473,1108,85,150,1009,75,138,1180,80,17,1242,73,13,1529,-78,920,1732,-94,468,1754,-79,63,1691,-69,2,1922,-96,32,1974,-97,37],"rto":0.594,"mass":70.3,"ht":1.87,"note":"millimetres; +x is the direction of travel, +y is to the subject’s left, +z is up — the axis system defined on slides 41 to 46","G":[3,-5,45,183,-84,0,-4,-12,173,209,-48,0,-33,-11,351,226,-54,0,-87,5,598,244,-60,0,-102,-7,722,252,-58,0,-116,7,808,262,-59,0,-120,22,846,273,-63,0,-117,46,860,284,-68,0,-106,49,863,295,-72,0,-92,42,838,304,-76,0,-78,36,807,313,-76,0,-66,27,750,322,-78,0,-53,22,686,332,-80,0,-40,22,627,341,-83,0,-30,20,583,351,-85,0,-22,18,546,357,-85,0,-14,17,525,364,-85,0,-8,14,520,369,-84,0,-2,11,520,372,-83,0,4,11,530,376,-80,0,9,13,541,380,-78,0,13,11,567,383,-76,0,21,9,604,386,-73,0,33,9,640,388,-72,0,49,11,688,389,-72,0,66,17,747,391,-72,0,83,22,798,391,-73,0,101,26,826,393,-73,0,118,27,834,394,-73,0,134,29,817,394,-73,0,156,32,757,395,-74,0,180,32,653,397,-74,0,149,26,496,402,-75,0,105,11,314,413,-76,0,45,2,172,433,-73,0,22,5,75,449,-73,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"lhs":0.506,"stride":1.11,"gnote":"MO_G from the Forces deck, unchanged: six numbers a frame for the RIGHT foot — ground reaction force x,y,z in newtons then the centre of pressure x,y,z in millimetres, in the same path frame as the joint centres. Zero while that foot is off the floor. The left plate’s anteroposterior channel is dead in this trial, so only the right foot is drawn."},"jump":{"src":"SUSU youth motion dataset, subject SUSU-46, trial Vertical Jump (Single) 1 — the trial lecture 20 solves","note":"millimetres, sagittal projection; +x is the way he faces and +z is up. The centre of mass is computed from the markers with Winter’s segment table, not from the plate.","mass":60.74,"bw":595.9,"rate":40,"n":91,"onset":14,"takeoff":50,"land":69,"flight":0.4556,"peak_bw":3.15,"floor":7,"j":["head","neck","Lshoulder","Rshoulder","Lelbow","Relbow","Lwrist","Rwrist","pelvis","Lhip","Rhip","Lknee","Rknee","Lankle","Rankle","Lheel","Rheel","Lmt","Rmt"],"links":[[0,1],[1,2],[1,3],[2,4],[4,6],[3,5],[5,7],[1,8],[8,9],[8,10],[9,11],[11,13],[13,15],[13,17],[15,17],[10,12],[12,14],[14,16],[14,18],[16,18]],"P":[170,1789,83,1515,134,1445,77,1419,47,1250,-39,1246,136,1091,84,1083,108,972,124,892,83,902,104,440,111,453,31,62,26,58,-49,16,-34,9,159,18,170,25,171,1789,83,1515,134,1445,78,1419,48,1251,-38,1247,133,1092,81,1085,108,972,124,892,83,901,104,440,111,453,31,62,26,58,-49,16,-34,8,159,18,170,25,172,1789,84,1514,135,1445,79,1419,48,1251,-37,1247,129,1091,78,1086,107,972,123,893,83,902,103,440,111,453,31,62,26,58,-49,16,-34,8,159,18,170,25,173,1788,84,1515,135,1445,80,1419,49,1249,-36,1246,127,1089,76,1085,107,972,122,893,82,902,103,440,111,453,31,62,26,57,-49,16,-34,8,159,18,170,25,174,1789,85,1514,135,1444,81,1419,50,1247,-35,1245,125,1087,75,1084,106,972,121,893,81,902,103,440,111,453,31,62,26,57,-49,16,-34,8,159,18,170,25,174,1789,85,1514,136,1444,82,1418,50,1245,-33,1243,122,1084,73,1082,105,972,121,892,81,902,102,440,110,454,31,62,26,57,-49,16,-34,8,159,18,170,25,175,1789,86,1515,136,1443,84,1417,50,1242,-32,1242,120,1081,71,1080,104,972,121,892,80,902,102,441,110,454,31,62,26,57,-49,16,-34,8,159,18,170,25,175,1788,87,1515,137,1442,85,1417,50,1239,-31,1240,117,1078,69,1077,104,972,119,893,79,902,102,441,110,455,31,62,26,57,-49,16,-34,8,159,18,170,25,176,1788,88,1515,138,1442,87,1416,50,1237,-30,1239,116,1077,71,1075,102,973,118,893,78,902,102,441,111,455,31,62,26,57,-49,16,-34,8,159,18,170,25,177,1788,90,1514,140,1441,89,1415,50,1234,-29,1238,116,1075,69,1074,101,973,117,893,77,902,102,441,112,455,30,62,25,57,-49,16,-34,8,159,18,170,26,179,1787,91,1514,141,1440,91,1415,51,1232,-27,1237,116,1073,69,1074,100,973,115,894,74,902,103,441,114,455,30,61,25,57,-49,15,-34,8,159,18,170,26,181,1787,93,1514,142,1440,93,1414,51,1231,-25,1236,116,1071,69,1073,98,972,113,894,73,902,104,442,116,455,30,61,25,57,-49,15,-34,8,159,18,170,26,184,1786,95,1514,144,1439,96,1414,53,1229,-23,1234,115,1068,67,1071,96,972,111,894,71,902,107,442,118,455,30,61,25,57,-49,15,-34,7,159,18,170,26,188,1786,98,1514,146,1438,99,1413,54,1228,-21,1232,114,1066,67,1068,93,972,109,893,68,902,111,442,121,455,30,62,25,57,-49,15,-34,7,159,18,170,26,192,1785,101,1513,148,1437,103,1412,58,1227,-18,1230,112,1064,67,1064,90,971,105,892,65,901,118,442,125,455,30,62,25,57,-49,15,-34,7,159,18,170,26,196,1783,104,1512,150,1436,106,1410,61,1225,-16,1228,111,1061,65,1061,86,970,101,892,63,900,128,441,129,454,30,62,25,57,-49,15,-34,7,159,18,170,26,202,1780,108,1510,154,1434,110,1408,64,1224,-13,1227,108,1058,65,1059,82,969,96,890,60,898,140,440,134,454,30,62,25,57,-49,16,-34,7,159,18,170,26,209,1775,113,1507,158,1431,115,1405,67,1222,-10,1225,105,1054,64,1057,76,967,90,887,56,896,152,438,141,453,31,62,26,57,-49,16,-34,7,159,18,170,26,215,1769,119,1503,162,1427,120,1400,70,1218,-8,1222,101,1049,61,1053,71,963,84,883,52,893,163,436,148,451,31,62,26,58,-49,16,-34,7,159,18,170,26,223,1760,125,1496,167,1420,126,1393,73,1213,-5,1218,96,1042,58,1048,65,957,77,876,46,888,173,433,157,449,31,63,26,58,-49,16,-34,7,159,18,170,26,231,1749,132,1487,173,1411,132,1384,75,1205,-3,1211,91,1033,53,1040,58,949,71,868,39,881,181,429,167,447,31,63,26,58,-49,16,-34,7,159,18,170,26,240,1735,140,1475,179,1399,139,1371,78,1196,0,1203,85,1022,47,1030,50,940,63,858,32,871,191,424,178,443,31,63,26,58,-49,16,-34,8,159,18,169,26,251,1717,149,1460,186,1384,146,1355,80,1183,2,1191,80,1009,41,1018,42,927,56,846,25,859,202,420,190,439,30,63,26,58,-49,16,-34,8,159,18,169,26,260,1695,157,1441,193,1365,153,1337,81,1167,3,1176,73,993,36,1002,34,912,47,831,18,843,213,414,203,433,30,63,26,58,-49,16,-34,8,159,18,169,27,270,1669,166,1418,200,1342,159,1314,83,1148,5,1158,67,974,30,984,27,893,39,813,11,824,225,407,216,427,30,63,26,58,-49,16,-34,8,159,18,169,27,281,1640,174,1391,207,1315,166,1287,84,1126,7,1137,61,952,26,962,19,871,32,790,4,802,237,399,229,420,30,63,25,58,-49,16,-35,8,159,18,168,27,290,1607,181,1359,214,1284,172,1256,85,1100,8,1111,56,926,20,937,11,846,24,765,-3,777,250,390,243,413,31,64,26,58,-49,16,-34,7,159,18,169,27,299,1571,191,1325,220,1251,179,1222,86,1070,10,1082,50,897,17,908,4,818,16,738,-8,749,262,380,256,404,31,64,26,59,-49,16,-34,8,159,18,169,26,308,1532,199,1290,227,1214,185,1186,86,1039,13,1049,45,866,13,876,-2,787,11,708,-13,719,275,370,269,396,31,64,27,59,-49,16,-34,8,159,18,169,26,316,1493,206,1252,232,1176,191,1147,87,1006,15,1015,41,834,11,843,-6,755,5,677,-17,687,287,360,282,387,32,64,27,59,-48,16,-34,8,159,17,169,26,324,1452,214,1214,237,1138,196,1108,88,972,17,980,39,801,8,808,-11,724,1,645,-24,658,300,350,293,378,32,64,28,59,-48,17,-34,8,160,17,169,25,330,1413,220,1178,242,1101,201,1070,89,939,21,944,37,768,7,773,-14,692,-2,613,-27,626,311,339,304,369,33,64,28,59,-48,17,-35,9,160,17,170,25,336,1376,225,1142,245,1066,205,1035,91,908,24,910,36,737,7,740,-15,661,-3,583,-28,595,322,329,315,361,34,64,29,60,-47,17,-34,9,160,17,170,25,341,1343,230,1111,248,1034,208,1002,91,878,26,878,36,707,8,708,-15,633,-3,554,-29,566,332,319,324,353,34,65,30,60,-47,18,-33,9,161,16,170,25,344,1314,235,1083,251,1006,211,974,92,853,29,849,37,682,9,680,-14,608,-2,530,-31,542,341,310,332,346,35,65,31,60,-47,18,-34,10,161,16,171,25,346,1293,238,1061,254,984,215,951,94,831,33,826,38,661,11,657,-13,589,-1,511,-30,522,348,303,338,340,36,66,31,61,-46,20,-34,10,162,16,171,25,347,1277,241,1047,257,969,218,935,96,816,37,809,40,645,13,641,-11,575,1,497,-28,508,354,298,343,335,37,67,32,61,-46,21,-34,10,162,16,171,25,348,1269,245,1039,260,960,222,926,100,807,42,800,43,636,16,633,-9,568,3,490,-26,500,357,294,347,333,37,67,32,62,-46,21,-34,10,162,17,171,25,349,1269,246,1039,262,960,226,925,103,806,46,797,46,635,19,631,-7,568,5,489,-23,500,359,292,349,331,38,67,32,62,-46,21,-33,10,162,16,171,25,349,1277,250,1046,264,967,229,932,107,812,51,803,49,641,22,636,-4,574,8,497,-19,506,360,293,351,330,38,68,33,62,-45,21,-33,10,162,17,171,25,350,1293,251,1062,266,982,232,948,109,825,56,816,52,655,26,649,-1,588,11,511,-16,520,358,296,351,331,38,68,32,62,-45,22,-33,10,162,17,171,25,349,1316,251,1084,267,1004,234,970,112,846,60,836,55,676,31,670,3,609,14,531,-11,540,355,301,350,335,38,69,32,62,-45,22,-34,11,162,17,171,25,348,1347,252,1113,268,1034,237,1000,113,874,64,864,58,703,36,697,7,636,18,558,-6,568,350,307,347,341,38,67,32,62,-45,21,-33,11,162,17,171,24,346,1385,252,1151,268,1070,239,1037,115,908,69,899,62,737,42,731,12,669,23,591,-1,601,342,316,342,348,37,67,32,62,-46,20,-34,12,162,17,171,24,343,1430,250,1195,267,1114,240,1081,116,949,73,939,66,777,49,771,18,708,29,630,5,639,332,328,335,359,37,67,32,62,-46,20,-33,13,162,16,172,24,340,1482,238,1246,265,1165,241,1132,117,996,76,986,71,823,55,816,26,752,36,675,12,684,319,343,324,373,38,67,33,63,-46,21,-32,15,162,16,172,24,337,1542,231,1302,261,1223,239,1190,118,1050,79,1039,78,876,63,868,36,803,46,727,21,735,302,363,309,391,39,68,34,65,-45,22,-31,21,162,16,173,24,332,1610,224,1369,255,1289,235,1256,118,1111,80,1098,86,935,72,926,47,861,58,785,31,792,276,389,288,416,41,72,37,71,-44,26,-28,32,163,16,175,23,327,1684,217,1441,250,1361,229,1328,120,1177,81,1163,96,999,81,990,62,924,71,849,44,854,242,425,259,449,48,81,44,81,-40,44,-22,53,166,16,180,23,320,1760,208,1515,244,1436,222,1404,122,1246,81,1232,105,1068,89,1057,76,990,84,915,59,918,203,473,223,492,65,100,60,100,-25,81,-8,84,172,17,186,22,312,1833,199,1583,239,1508,215,1477,123,1314,80,1301,113,1136,97,1124,88,1055,96,979,72,982,164,531,184,541,93,131,85,131,3,138,15,134,184,32,196,32,303,1895,190,1644,232,1571,209,1541,124,1373,78,1364,119,1196,103,1187,100,1112,106,1037,84,1037,136,586,155,590,108,179,98,177,27,199,32,190,197,77,203,71,294,1944,182,1694,224,1621,204,1593,123,1423,76,1417,123,1246,108,1242,105,1160,111,1086,90,1085,136,632,152,637,95,223,86,222,23,244,20,235,191,125,193,120,283,1990,177,1735,218,1663,201,1636,121,1462,75,1459,125,1285,109,1286,104,1201,111,1124,88,1127,147,675,161,679,79,271,68,272,14,296,0,287,167,162,164,160,269,2030,172,1772,214,1699,199,1673,120,1494,75,1494,122,1316,108,1320,101,1235,108,1158,85,1162,163,711,175,715,63,316,48,317,-1,339,-25,336,144,200,132,199,261,2060,170,1803,211,1729,199,1703,118,1522,75,1522,118,1345,106,1348,97,1264,104,1187,81,1190,175,741,183,745,50,353,34,356,-17,379,-44,380,128,233,106,232,258,2084,168,1827,208,1753,198,1727,114,1547,74,1545,114,1370,103,1371,94,1287,101,1212,78,1213,182,765,187,769,45,380,26,385,-24,411,-55,416,116,256,88,257,254,2103,165,1845,206,1772,196,1745,111,1567,71,1563,111,1391,100,1390,93,1306,100,1230,77,1232,183,783,186,787,44,396,22,402,-27,431,-60,438,113,272,79,275,248,2117,163,1857,203,1786,194,1758,108,1582,69,1577,110,1405,98,1403,93,1318,101,1243,76,1244,180,794,181,799,45,406,21,412,-30,439,-63,446,117,283,79,287,246,2124,159,1864,198,1794,190,1766,105,1589,66,1585,110,1413,97,1411,94,1325,103,1249,76,1251,175,798,173,804,47,409,22,414,-30,438,-65,444,123,288,86,292,243,2126,156,1864,195,1795,186,1767,104,1589,62,1587,111,1413,97,1414,94,1325,103,1249,76,1252,169,797,165,804,49,406,24,410,-27,432,-63,435,131,287,94,292,240,2121,152,1859,193,1790,183,1763,104,1583,59,1582,112,1407,96,1409,94,1320,104,1243,76,1247,162,791,157,798,50,397,26,401,-22,420,-59,421,138,281,104,287,237,2109,150,1848,192,1777,179,1753,105,1569,55,1571,113,1394,95,1398,93,1308,104,1230,75,1236,155,778,149,787,52,382,29,385,-17,403,-53,401,146,269,114,275,234,2091,148,1829,191,1759,176,1735,105,1551,51,1554,113,1376,93,1380,92,1289,102,1211,73,1218,147,760,140,769,57,362,32,363,-13,380,-45,377,154,251,121,256,231,2067,144,1807,191,1734,173,1711,106,1526,47,1531,112,1351,90,1357,90,1265,101,1186,71,1194,139,735,132,746,61,335,38,337,-10,351,-37,349,161,227,129,232,229,2036,143,1776,191,1703,170,1681,106,1495,43,1501,111,1321,87,1327,88,1234,99,1156,68,1164,134,704,126,717,65,304,43,305,-5,316,-30,316,166,198,138,203,228,1999,142,1739,191,1666,166,1645,106,1458,38,1465,109,1284,82,1291,85,1198,97,1118,65,1128,131,667,120,682,68,268,47,269,-4,277,-26,276,168,161,147,170,226,1955,141,1696,191,1622,163,1601,107,1414,32,1423,107,1241,77,1249,80,1155,92,1074,60,1086,131,624,117,641,67,225,48,226,-5,236,-20,233,163,117,151,129,225,1903,141,1646,192,1572,160,1551,108,1364,27,1375,104,1191,71,1200,74,1106,86,1025,54,1038,140,576,120,594,62,178,46,179,-10,194,-17,188,151,66,148,79,226,1846,142,1590,194,1515,159,1494,108,1308,23,1322,100,1137,63,1146,65,1051,77,970,45,982,158,524,131,541,51,130,38,130,-29,148,-23,140,132,19,138,26,227,1783,142,1527,194,1452,158,1432,107,1248,19,1264,94,1078,56,1087,54,991,66,910,34,922,182,469,150,485,1,91,-9,87,-79,77,-69,64,116,15,126,22,230,1720,143,1463,194,1389,157,1369,104,1187,16,1202,87,1016,50,1026,40,931,54,850,19,864,197,420,170,437,-19,69,-27,64,-97,37,-89,16,110,16,116,24,232,1666,146,1405,195,1330,155,1309,98,1130,14,1142,79,957,43,965,27,877,43,796,6,811,203,376,189,402,-30,61,-35,56,-107,14,-93,5,100,17,108,26,238,1619,151,1360,196,1280,155,1260,93,1082,11,1091,70,907,36,913,15,834,30,752,-5,768,232,354,224,388,-32,64,-35,60,-113,17,-93,10,95,17,108,26,245,1577,156,1321,198,1242,157,1220,90,1046,9,1054,59,872,30,875,7,798,20,717,-11,733,256,346,249,379,-28,66,-31,61,-110,21,-92,12,97,17,109,26,253,1542,159,1288,199,1211,160,1188,86,1018,8,1026,52,845,24,848,1,769,13,689,-17,703,266,331,265,363,-28,66,-31,62,-110,20,-92,12,97,17,110,26,262,1512,161,1259,199,1184,163,1160,82,993,9,1003,46,821,20,824,-4,742,8,663,-21,676,274,317,278,353,-28,67,-30,62,-110,21,-92,12,97,17,110,26,269,1485,162,1234,198,1158,167,1135,78,970,11,980,42,798,19,802,-8,719,3,639,-24,653,283,310,289,345,-26,68,-29,64,-109,23,-91,13,98,16,111,26,274,1459,164,1210,197,1135,170,1111,74,947,14,957,37,774,19,780,-11,697,-2,618,-25,631,291,304,298,338,-24,70,-27,65,-108,25,-90,14,98,17,111,26,278,1437,167,1188,197,1112,174,1088,72,925,17,934,32,753,19,757,-15,678,-6,599,-28,611,296,299,304,332,-23,71,-27,66,-107,26,-89,14,99,17,112,26,283,1416,171,1169,197,1092,179,1067,70,906,22,914,27,734,19,736,-19,661,-11,583,-31,595,300,294,307,327,-23,71,-27,67,-107,27,-90,14,99,17,111,27,289,1396,174,1151,198,1075,184,1048,68,890,27,896,24,719,19,720,-22,647,-14,569,-33,581,303,291,311,324,-22,72,-26,67,-107,27,-90,14,99,17,112,27,295,1379,177,1136,199,1060,188,1032,68,877,31,881,21,707,18,707,-25,635,-18,558,-35,569,306,289,313,320,-22,72,-26,67,-106,28,-90,14,99,17,112,27,302,1365,180,1124,200,1048,193,1018,68,866,34,869,18,697,17,697,-28,626,-21,548,-37,559,308,287,314,319,-21,72,-26,67,-106,29,-90,14,99,17,111,27,310,1353,182,1115,201,1040,196,1008,67,857,37,860,15,689,16,689,-30,618,-24,540,-39,552,309,286,315,318,-21,72,-26,67,-106,29,-90,14,99,17,112,27,317,1345,184,1108,202,1033,197,1001,66,851,39,854,13,683,15,683,-32,613,-26,535,-39,547,309,286,315,318,-21,72,-26,67,-107,29,-90,14,99,17,111,27,323,1338,185,1104,202,1028,198,996,65,848,39,850,12,679,14,680,-34,610,-28,532,-41,544,308,287,315,318,-21,72,-26,67,-107,29,-90,14,99,17,112,26,328,1334,185,1101,202,1026,199,993,64,846,39,848,10,678,13,678,-35,609,-30,531,-42,543,308,287,315,319,-21,72,-26,67,-107,29,-90,14,99,17,112,26,331,1332,186,1100,202,1025,199,992,64,846,38,848,9,678,11,679,-36,609,-31,531,-43,543,308,287,315,319,-22,72,-26,67,-107,28,-90,14,99,17,111,26,333,1333,186,1102,202,1026,199,994,64,847,37,849,8,679,10,680,-36,611,-31,533,-44,544,307,287,314,320,-22,72,-26,67,-107,28,-90,15,99,17,112,26,334,1337,185,1106,201,1031,198,998,64,851,36,853,9,683,9,684,-36,615,-31,537,-44,549,306,289,313,322,-22,72,-26,67,-107,28,-90,15,99,17,112,26],"com":[[941,941,941,940,938,937,936,936,937,938,941,944,948,955,962,972,984,997,1011,1024,1038,1053,1070,1089,1108,1127,1147,1170,1195,1222,1248,1276,1306,1336,1366,1394,1420,1445,1469,1490,1509,1524,1538,1546,1546,1538,1527,1516,1503,1486,1467,1447,1427,1404,1381,1359,1339,1320,1302,1284,1264,1244,1223,1201,1178,1156,1135,1113,1091,1065,1033,1001,983,984,996,1006,1012,1018,1025,1031,1036,1042,1047,1051,1054,1055,1054,1053,1051,1049,1045],[10445,10444,10444,10443,10441,10440,10440,10440,10439,10437,10435,10433,10430,10426,10418,10407,10391,10366,10328,10274,10202,10109,9991,9847,9673,9469,9238,8983,8711,8429,8144,7862,7594,7348,7135,6966,6847,6784,6779,6835,6951,7126,7358,7646,7990,8389,8850,9373,9951,10559,11162,11722,12214,12638,12999,13301,13543,13725,13847,13909,13911,13853,13733,13550,13308,13003,12637,12209,11721,11184,10621,10076,9593,9196,8874,8603,8368,8159,7971,7801,7650,7519,7408,7319,7251,7202,7171,7155,7154,7168,7195]],"comScale":10,"grf":{"tot":[583,590,590,590,595,600,598,596,595,595,596,595,587,574,562,545,514,481,451,434,414,367,344,334,317,317,381,429,471,538,618,694,783,900,1007,1075,1117,1153,1178,1173,1144,1110,1096,1111,1132,1153,1200,1220,1046,558,97,-6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-3,-1,398,786,1146,1798,1186,985,941,856,760,744,781,788,782,807,803,778,755,728,728,760,798,824],"fx":[-3,-3,-3,-3,-2,-3,-3,-2,-2,0,2,2,3,2,2,2,0,-1,-2,-3,-1,2,-1,0,4,7,6,9,10,10,15,14,5,-1,-11,-14,-10,0,4,5,8,6,4,-2,-19,-33,-38,-48,-43,-3,18,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,-56,6,76,161,75,-17,19,20,9,-9,-11,8,9,9,9,3,5,10,14,13,6,2],"cx":[77,77,76,74,73,72,72,70,67,62,56,53,50,48,47,47,47,46,46,44,41,37,37,35,32,33,37,43,49,55,61,72,81,87,94,98,98,97,97,100,107,116,124,133,148,161,168,173,180,192,207,179,174,175,175,175,175,175,175,175,175,175,175,175,175,175,175,175,176,151,100,51,-3,21,47,45,51,63,77,79,73,71,68,70,74,75,75,74,77,81,82]},"r":0.998,"gbar":-9.72},"topics":[["Force","04-forces"],["Moment of Force / Torque","15-angular-kinetics-1"],["Static Equilibrium","19-static-analysis"],["Friction","06-linear-kinetics-1"],["Linear Kinematics","03-calculus-and-kinematics"],["Angular Kinematics","10-angular-kinematics"],["General Kinematics","11-general-kinematics"],["Basic Calculus","03-calculus-and-kinematics"],["Projectile motion","08-projectile-motion"],["Anthropometry","17-angular-kinetics-2"],["Moment of Inertia","18-angular-kinetics-3"],["Dynamic Equilibrium","20-dynamic-analysis"],["Work / Energy","09-work-energy-power"],["Power","09-work-energy-power"],["Impulse Momentum","07-linear-kinetics-2"],["3D Forces and Moments","16-gait-analysis"],["Current measurement tools","02-sensors-and-data-acquisition"],["Force measurement","04-forces"],["3D motion analysis","16-gait-analysis"],["Electromyography","14-electromyography"],["Mechanical properties of muscle","12-muscle-mechanics"],["Gait analysis","16-gait-analysis"],["Signals","05-signals"]]};

/* ============================================================
   ONE STRIDE, BOTH KINDS OF FORCE. External: the ground reaction under the
   right foot, measured. Internal: the pull of the Achilles tendon that
   the ankle moment asks for, with a moment arm of 50 mm. One scale
   ============================================================ */
var BD = window.IN1A.body, BI = {}; BD.j.forEach(function (n, i) { BI[n] = i; });
function lerpF(f, g) { var a = Math.floor(f), t = f - a, b = Math.min(BD.n - 1, a + 1); return g(a) + (g(b) - g(a)) * t; }
function bdP(n, f, k) { return lerpF(f, function (i) { return BD.P[(i * BD.j.length + BI[n]) * 3 + k] / 1000; }); }
function bdG(f, k) { return lerpF(f, function (i) { return BD.G[i * 6 + k]; }); }
var ACH = [], EXT = [], q_; for (q_ = 0; q_ < BD.n; q_++) { var on_ = BD.G[q_ * 6 + 2] > 25; EXT.push(on_ ? BD.G[q_ * 6 + 2] : 0); ACH.push(on_ ? Math.max(0, -((BD.G[q_ * 6 + 5] / 1000 - bdP('ankR', q_, 2)) * BD.G[q_ * 6] - (BD.G[q_ * 6 + 3] / 1000 - bdP('ankR', q_, 0)) * BD.G[q_ * 6 + 2])) / .05 : 0); }
D.register('walkloop', function (node) {
  var b = fig(node, 760, 500, 430, 760, false), ax = b.ax, c = ax.c, p = b.port, V = { az: 0, tl: .06 }, now = .5;
  function draw(t) {
    now = t; ax.clear(); var K = C(), u = still() ? .52 : (t / 1.9) % 1, f = u * (BD.n - 1), S = p ? 170 : 226, x = p ? 215 : 170, gy = p ? 372 : 452, v = vw(V.az, V.tl), W = b.W, B0 = window.P3 && P3.body && P3.body('walk', u, { who: 'sofia' }); if (!B0) return;
    var h = B0.v.hips, ox = x - S * dt([h[0], h[1], 0], v.ri), oy = gy + S * dt([h[0], h[1], 0], v.up), P = function (r) { return [ox + S * dt(r, v.ri), oy - S * dt(r, v.up)]; }; disc(c, x, gy, .62 * S, Math.max(.05, V.tl));
    man(c, 'walk', u, v, ox, oy, S, p ? [0, 0, 430, 410] : [0, 0, 350, 500], { who: 'sofia' }); var an = B0.v.ankR, F = [bdG(f, 0), bdG(f, 1), bdG(f, 2)], r = [bdG(f, 3) / 1000 - bdP('ankR', f, 0) + an[0], an[1] + (bdG(f, 4) / 1000 - bdP('ankR', f, 1)), 0], ks = .32 / 900; if (F[2] > 30) { var a = P(r), e = P([r[0] + F[0] * ks, r[1] + F[1] * ks, F[2] * ks]); arrow(c, a[0], a[1], e[0], e[1], { color: K.BLUE, width: 7 }); }
    /* the tendon pulls the heel up towards the calf: from its insertion, along the tendon, to the same scale as the ground reaction */
    var A = lerpF(f, function (i) { return ACH[i]; }); if (A > 40) { var hl = B0.v.heelR, kn = B0.v.kneeR, q = [hl[0] + .01, hl[1], hl[2] + .055], d = [an[0] + (kn[0] - an[0]) * .62 - .055 - q[0], an[1] + (kn[1] - an[1]) * .62 - q[1], an[2] + (kn[2] - an[2]) * .62 - q[2]], l = Math.hypot(d[0], d[1], d[2]), q0 = P(q), q1 = P(plus(q, d, A * ks / l)); arrow(c, q0[0], q0[1], q1[0], q1[1], { color: K.ACC, width: 7 }); c.save(); c.fillStyle = K.ACC; c.beginPath(); c.arc(q0[0], q0[1], 5, 0, 7); c.fill(); c.restore(); }
    handSign(c, 28, 28, 14);
    [['external: ground reaction, measured', EXT, K.BLUE], ['internal: Achilles, computed', ACH, K.ACC]].forEach(function (z, i) {
      var X0 = p ? 52 : 402, X1 = W - 14, Y0 = p ? 436 + i * 170 : 44 + i * 236, Y1 = Y0 + (p ? 110 : 168); part(ax, X0, Y0, X1, Y1, 0, 100, 0, 2250); [0, 1000, 2000].forEach(function (y) { line(c, [[X0, ax.Y(y)], [X1, ax.Y(y)]], K.GRID, 1.4); label(c, String(y), X0 - 8, ax.Y(y), { size: p ? 15 : 15, align: 'right' }); }); var bw = ax.Y(BD.mass * 9.81); line(c, [[X0, bw], [X1, bw]], K.INK, 1.6, [6, 5]); if (i === 0) label(c, 'body weight', X1 - 2, bw - 13, { size: 14.5, align: 'right' });
      var L = z[1].map(function (y, k) { return [ax.X(100 * k / (BD.n - 1)), ax.Y(y)]; }); c.save(); c.beginPath(); c.moveTo(X0, Y1); L.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.lineTo(X1, Y1); c.closePath(); c.fillStyle = tint(z[2], .14); c.fill(); c.restore(); line(c, L, z[2], 4.5); var y = lerpF(f, function (k) { return z[1][k]; }); line(c, [[ax.X(100 * u), Y0], [ax.X(100 * u), Y1]], K.MUT, 1.6); dot(c, ax.X(100 * u), ax.Y(y), 8, z[2]);
      label(c, z[0], X0 - (p ? 40 : 40), Y0 - (p ? 18 : 22), { size: p ? 17 : 17, color: z[2] }); label(c, d0(y) + ' N', X1, Y0 - (p ? 18 : 22), { size: 17, align: 'right', color: z[2] }); if (i) label(c, 'one stride, 0 to 100%', (X0 + X1) / 2, Y1 + 20, { size: 15, align: 'center' });
    });
  }
  turnable(node, b, V, 0, 0, p ? 430 : 350, p ? 410 : 500, function () { draw(now); }); plays(node, draw, 0);
});

/* ============================================================
   THE SAME STRIDE IN WORDS AND IN NUMBERS. The run stops twice: at the
   push-off and at the landing. The numbers are the angles of this body
   ============================================================ */
D.register('runwords', function (node) {
  var b = fig(node, 760, 500, 430, 700, false), c = b.ax.c, p = b.port, U = [42 / 48, 47 / 48], NUM = [[['2°', 'trunk, forward of vertical', 'chest'], ['35°', 'front hip flexion', 'hipR'], ['18°', 'back ankle, plantar flexion', 'ankL']], [['78°', 'elbow flexion', 'elR'], ['30°', 'front hip flexion', 'hipR'], ['22°', 'front knee flexion', 'kneeR']]], TXT = [[['tall, leaning', 'slightly forward', 'chest'], ['back leg pushing', 'off the toes', 'toeL']], [['arms bent, swinging', 'opposite the legs', 'wrR'], ['foot lands just', 'ahead of the hips', 'heelR']]], NAME = ['push-off', 'landing'];
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), T = 13.5, s = one ? 12 : t % T, k, u, a = 0; /* run 1.5 s, stop at the push-off, on to the landing, stop, … */
    if (s < 1.6) u = U[0] - (1.6 - s) / 1.6; else if (s < 6) { u = U[0]; k = 0; a = Math.min(1, (s - 1.6) / .4, (6 - s) / .4); } else if (s < 6.8) u = U[0] + (U[1] - U[0]) * (s - 6) / .8; else if (s < 12.6) { u = U[1]; k = 1; a = Math.min(1, (s - 6.8) / .4, (12.6 - s) / .4); } else u = U[1] + (s - 12.6) / .9 * (1 + U[0] - U[1]); if (one) a = 1; u = ((u % 1) + 1) % 1;
    var S = p ? 168 : 214, x = p ? 215 : 392, gy = p ? 470 : 452, sz = p ? 17 : 19; ground(c, 14, b.W - 14, gy, K); var P = guy(c, 'run', u, x, gy, S, { who: 'marcus', floor: gy }); if (!P.B) return; P.chest = function () { var n = P('neck'), h = P('hips'); return [(n[0] * 2 + h[0]) / 3, (n[1] * 2 + h[1]) / 3]; };
    label(c, 'quantitative: numbers', p ? 10 : 14, 18, { size: p ? 16 : 18, color: K.BLUE }); label(c, 'qualitative: words', b.W - (p ? 10 : 14), 18, { size: p ? 16 : 18, align: 'right', color: K.ACC }); if (k != null) { c.save(); c.globalAlpha = a; label(c, NAME[k], x, p ? 52 : 50, { size: 20, align: 'center' });
      NUM[k].forEach(function (z, i) { var X = p ? 10 : 14, Y = p ? 520 + i * 44 : 112 + i * 112, j = z[2] === 'chest' ? P.chest() : P(z[2]); if (!p) { var w = Math.max(wtext(c, z[1], 16), 60); line(c, [[X + 60, Y], [j[0], j[1]]], tint(K.BLUE, .55), 2); } dot(c, j[0], j[1], 7, K.BLUE); label(c, z[0], X, Y, { size: p ? 23 : 27, color: K.BLUE, plate: !p }); label(c, z[1], p ? X + 62 : X, p ? Y : Y + 26, { size: 16, color: K.INK, plate: !p }); });
      TXT[k].forEach(function (z, i) { var X = b.W - (p ? 10 : 14), Y = p ? 650 : k ? [150, 380][i] : [130, 380][i], j = z[2] === 'chest' ? P.chest() : P(z[2]); if (!p) { line(c, [[X - Math.max(wtext(c, z[0], sz), wtext(c, z[1], sz)) - 6, Y + 11], j], tint(K.ACC, .55), 2); dot(c, j[0], j[1], 7, K.ACC); label(c, z[0], X, Y, { size: sz, align: 'right', color: K.ACC, plate: true }); label(c, z[1], X, Y + 24, { size: sz, align: 'right', color: K.ACC, plate: true }); } else label(c, z[0] + ' ' + z[1], X, 646 + i * 26 + (i ? 4 : 0), { size: 17, align: 'right', color: K.ACC }); }); c.restore(); }
    if (!p) { label(c, '0.77 s a stride · 156 steps/min', 14, 484, { size: 17, color: K.BLUE }); label(c, 'a steady run, not a sprint', b.W - 14, 484, { size: 17, align: 'right', color: K.ACC }); }
  }, 12);
});

/* ============================================================
   THE MEASURED JUMP: positions from the markers, forces from the plate.
   u: the place in the clip of the drawn body that goes with frame i
   ============================================================ */
var JP = window.IN1A.jump, JI = {}, JH = [], JV = [], JAc = []; JP.j.forEach(function (n, i) { JI[n] = i; });
(function () { var n = JP.n, d = 1 / JP.rate, S = (JP.comScale || 1) * 1000, z = JP.com[1], i; for (i = 0; i < n; i++) { var lo = Math.max(0, i - 1), hi = Math.min(n - 1, i + 1); JH.push(z[i] / S); JV.push((z[hi] - z[lo]) / S / ((hi - lo) * d)); JAc.push((z[lo] - 2 * z[i] + z[hi]) / S / (d * d)); } })();
function ju(i) { return Math.max(0, Math.min(.999, .56 + (i - JP.takeoff) / (JP.land - JP.takeoff) * .275)); }
function jcop(i) { return (JP.grf.cx[i] - JP.P[(i * JP.j.length + JI.Rankle) * 2]) / 1000; }
var LOW = (function () { var z = JP.com[1], l = JP.onset, i; for (i = JP.onset; i < JP.takeoff; i++) if (z[i] < z[l]) l = i; return l; })(), PHS = [[0, 'stand'], [LOW, 'dip'], [Math.round((LOW + JP.takeoff) / 2), 'push'], [JP.takeoff, 'take-off'], [JP.takeoff + 8, 'flight'], [JP.land + 3, 'land']];
function jgraph(ax, x0, y0, x1, y1, A, i, o) {
  var c = ax.c, K = C(), L; part(ax, x0, y0, x1, y1, 0, (JP.n - 1) / JP.rate, o.lo, o.hi); c.save(); c.fillStyle = tint(K.ORG, light() ? .10 : .16); c.fillRect(ax.X(JP.takeoff / JP.rate), y0, ax.X(JP.land / JP.rate) - ax.X(JP.takeoff / JP.rate), y1 - y0); c.restore(); o.ticks.forEach(function (v) { line(c, [[x0, ax.Y(v)], [x1, ax.Y(v)]], K.GRID, 1.3); label(c, d0(v) === minus(String(v)) ? d0(v) : minus(String(v)), x0 - 8, ax.Y(v), { size: 15, align: 'right' }); }); if (o.zero != null) line(c, [[x0, ax.Y(o.zero)], [x1, ax.Y(o.zero)]], K.INK, 1.8, o.dash);
  L = A.map(function (v, k) { return [ax.X(k / JP.rate), ax.Y(v)]; }); if (o.fill) { c.save(); c.beginPath(); c.moveTo(L[0][0], ax.Y(o.zero)); L.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.lineTo(L[L.length - 1][0], ax.Y(o.zero)); c.closePath(); c.fillStyle = tint(o.col, .16); c.fill(); c.restore(); } line(c, L, tint(o.col, .4), 3.5); line(c, L.slice(0, i + 1), o.col, 5); line(c, [[ax.X(i / JP.rate), y0], [ax.X(i / JP.rate), y1]], K.MUT, 1.5); dot(c, ax.X(i / JP.rate), ax.Y(A[i]), 7, o.col); label(c, o.t, x0, y0 - 14, { size: o.sz, color: o.col }); label(c, minus(A[i].toFixed(o.dp)) + o.u, x1, y0 - 14, { size: o.sz + 1, align: 'right', color: o.col });
}
function jctl(node, b, draw) { var r = ctlRow(b.ctl), s, sg = keepOut(seg(r, PHS, -1, function (v) { s.input.dispatchEvent(new Event('pointerdown', { bubbles: false })); s.set(v); })); s = selfslide(node, b.ctl, 'The jump', JP.n - 1, PHS[2][0], function (v) { return (v / JP.rate).toFixed(2) + ' s'; }, function (v) { draw(Math.max(0, Math.min(JP.n - 1, Math.round(v)))); }, function (q) { return Math.min(JP.n - 1, 4 + (q % 6.8) * 14); }); return s; }
D.register('jumpkin', function (node) {
  var b = fig(node, 1160, 408, 430, 830), ax = b.ax, c = ax.c, p = b.port, i = PHS[2][0], V = { az: 0, tl: .02 }, TR = null;
  function draw(k) {
    if (k != null) i = k; ax.clear(); var K = C(), S = p ? 150 : 176, x = p ? 190 : 190, gy = p ? 372 : 392, sz = p ? 16 : 18; ground(c, 14, p ? 416 : 400, gy, K); if (!TR && window.P3 && P3.body && P3.body('jump', 0, { who: 'kenji' })) { TR = []; for (var m = 0; m < JP.n; m++) TR.push(P3.body('jump', ju(m), { who: 'kenji' }).comv); }
    var P = guy(c, 'jump', ju(i), x, gy, S, { who: 'kenji', floor: gy, az: V.az, tl: V.tl }); if (TR && P.B) { var L = TR.map(function (q) { return P.at(P.B.pr(q)); }); line(c, L, tint(K.ACC, .3), 3); line(c, L.slice(0, i + 1), K.ACC, 4); var g = P.com; cgm(c, g[0], g[1], 9); if (Math.abs(JV[i]) > .12) arrow(c, g[0], g[1], g[0], g[1] - JV[i] * 34, { color: K.BLUE, width: 7 }); label(c, 'centre of mass', g[0] + (p ? 34 : 42), g[1], { size: sz - 1, color: K.ACC, plate: true }); } handSign(c, 28, 28, 14);
    var X0 = p ? 52 : 500, X1 = b.W - 16, y = p ? 424 : 28, h = p ? 96 : 90, G = p ? 138 : 130; [['height of the centre of mass', JH, ' m', K.ACC, .6, 1.6, [.75, 1, 1.25, 1.5], 2], ['its vertical velocity', JV, ' m/s', K.BLUE, -3.6, 3.2, [-2, 0, 2], 2], ['its vertical acceleration', JAc, ' m/s²', K.GRN, -14, 22, [-10, 0, 10, 20], 1]].forEach(function (z, n) { jgraph(ax, X0, y + n * G, X1, y + n * G + h, z[1], i, { t: z[0], u: z[2], col: z[3], lo: z[4], hi: z[5], ticks: z[6], zero: n ? 0 : null, dp: z[7], sz: sz }); });
    label(c, 'time (s); shaded: in the air', (X0 + X1) / 2, b.H - 10, { size: 15, align: 'center' });
  }
  jctl(node, b, draw); turnable(node, b, V, 0, 0, p ? 430 : 420, p ? 390 : 408, function () { draw(); }); node._draw = function () { draw(); }; draw();
});
D.register('jumpkic', function (node) {
  var b = fig(node, 1160, 408, 430, 790), ax = b.ax, c = ax.c, p = b.port, i = PHS[2][0], V = { az: 0, tl: .02 }, BW = JP.grf.tot.map(function (v) { return v / JP.bw; });
  function draw(k) {
    if (k != null) i = k; ax.clear(); var K = C(), S = p ? 150 : 176, x = p ? 200 : 210, gy = p ? 372 : 392, sz = p ? 16 : 18, ks = (p ? 118 : 138) / JP.bw * .8; ground(c, 14, p ? 416 : 410, gy, K); var P = guy(c, 'jump', ju(i), x, gy, S, { who: 'kenji', floor: gy, az: V.az, tl: V.tl }), F = JP.grf.tot[i], ca = Math.cos(V.az); if (P.B) { var g = P.com, a = P('ankR'); if (F > 8) { var ox = a[0] + jcop(i) * S * ca; arrow(c, ox, gy, ox + 2 * JP.grf.fx[i] * ks * ca, gy - F * ks, { color: K.BLUE, width: 9 }); label(c, 'ground reaction', ox + (p ? 60 : 74), gy - F * ks - 2, { size: sz, color: K.BLUE, plate: true }); label(c, d0(F) + ' N · ' + (F / JP.bw).toFixed(2) + ' BW', ox + (p ? 60 : 74), gy - F * ks + 22, { size: sz, color: K.BLUE, plate: true }); } else label(c, 'nothing is touching the floor', p ? 215 : 210, gy - 18, { size: sz, align: 'center', color: K.INK, plate: true }); arrow(c, g[0], g[1], g[0], g[1] + JP.bw * ks, { color: K.ORG, width: 7 }); cgm(c, g[0], g[1], 9); label(c, 'weight', g[0] - (p ? 44 : 54), g[1] + JP.bw * ks * .5 - 4, { size: sz, align: 'right', color: K.ORG, plate: true }); label(c, d0(JP.bw) + ' N', g[0] - (p ? 44 : 54), g[1] + JP.bw * ks * .5 + 20, { size: sz, align: 'right', color: K.ORG, plate: true }); } handSign(c, 28, 28, 14);
    var X0 = p ? 52 : 500, X1 = b.W - 16, y = p ? 424 : 28, h = p ? 140 : 148, G = p ? 186 : 196; jgraph(ax, X0, y, X1, y + h, BW, i, { t: p ? 'ground reaction, body weights' : 'ground reaction force, in body weights', u: ' BW', col: K.BLUE, lo: 0, hi: 3.6, ticks: [0, 1, 2, 3], zero: 1, dash: [7, 6], fill: true, dp: 2, sz: sz }); jgraph(ax, X0, y + G, X1, y + G + h, JAc, i, { t: 'and the acceleration it produced', u: ' m/s²', col: K.GRN, lo: -14, hi: 22, ticks: [-10, 0, 10, 20], zero: 0, dp: 1, sz: sz });
    label(c, p ? 'time (s); dashed: body weight' : 'time (s); dashed: body weight; shaded: in the air', (X0 + X1) / 2, b.H - 10, { size: 15, align: 'center' });
  }
  jctl(node, b, draw); turnable(node, b, V, 0, 0, p ? 430 : 420, p ? 390 : 408, function () { draw(); }); node._draw = function () { draw(); }; draw();
});
/* STATICS AND DYNAMICS: the same person standing still, and through a whole jump */
D.register('statdyn', function (node) {
  var dyn = node.getAttribute('data-k') === 'dyn', b = fig(node, 580, 340, 430, 330, false), c = b.ax.c, p = b.port, top = 0; JP.grf.tot.forEach(function (v, k) { if (k < JP.takeoff && v > JP.grf.tot[top]) top = k; });
  plays(node, function (t) {
    b.ax.clear(); var K = C(), i = !dyn ? 4 : still() ? top : Math.min(JP.n - 1, Math.floor(4 + (t % 7.4) * 14)), S = p ? 112 : 130, x = p ? 108 : 150, gy = p ? 300 : 316, air = dyn && i >= JP.takeoff && i < JP.land, F = air ? 0 : dyn ? JP.grf.tot[i] : JP.bw, ks = (p ? 64 : 76) / JP.bw, sz = p ? 17 : 20; ground(c, 10, b.W - 10, gy, K); var P = guy(c, 'jump', dyn ? ju(i) : 0, x, gy, S, { who: 'kenji', floor: gy }); if (!P.B) return; var g = P.com, a = P('ankR'), ox = a[0] + (dyn ? jcop(i) * S : (g[0] - a[0]));
    if (F > 12) arrow(c, ox, gy, ox, gy - F * ks, { color: K.BLUE, width: 9 }); arrow(c, g[0], g[1], g[0], g[1] + JP.bw * ks, { color: K.ORG, width: 8 }); cgm(c, g[0], g[1], 8);
    var X = p ? 206 : 276, y = p ? 40 : 44, dy = p ? 32 : 36, net = F - JP.bw, on = Math.round(F) - Math.round(JP.bw), v = JV[i], what = !dyn ? 'standing still' : air ? 'in the air' : i >= JP.land ? 'landing' : i < JP.onset ? 'standing still' : v < -.05 && i <= LOW + 1 ? 'dipping' : 'pushing off', near = dyn && Math.abs(net) < 15; label(c, what, X, y, { size: sz + 3 }); label(c, 'weight ' + d0(JP.bw) + ' N', X, y + dy, { size: sz, color: K.ORG }); label(c, 'ground reaction ' + d0(F) + ' N', X, y + 2 * dy, { size: sz, color: K.BLUE }); label(c, 'ΣF = ' + d0(F) + ' − ' + d0(JP.bw), X, y + 3 * dy + 8, { size: sz + 2 }); label(c, near ? '≈ 0' : dyn ? '= ' + d0(Math.abs(on)) + ' N ' + (on > 0 ? 'up' : 'down') : '= 0', X + (p ? 38 : 45), y + 4 * dy + 8, { size: sz + 2, color: dyn && !near ? K.ACC : K.GRN }); label(c, near ? 'a ≈ 0' : dyn ? 'a = ' + Math.abs(net / JP.mass).toFixed(1) + ' m/s²' + (net > 0 ? ' up' : ' down') : 'a = 0', X, y + 5 * dy + 14, { size: sz + 2, color: dyn && !near ? K.ACC : K.GRN });
  }, 4);
});

var DA = window.IN1A;
D.register('topics', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var T = DA.topics;

  /* Marc, 7 Nov: the same links, read as a map of the term rather than a
     flat list.  The blocks are the course's own vocabulary -- the two the
     slides just defined, kinematics and kinetics, then the analysis that
     uses both, the tools that measure it, and the muscle underneath. */
  var GROUPS = [
    ['Kinematics', 'describing movement', 'BLUE',
     ['Linear Kinematics', 'Basic Calculus', 'Angular Kinematics',
      'General Kinematics', 'Projectile motion']],
    ['Linear kinetics', 'what causes movement in a line', 'ACC',
     ['Force', 'Friction', 'Impulse Momentum', 'Work / Energy', 'Power']],
    ['Angular kinetics', 'what causes turning', 'VIO',
     ['Moment of Force / Torque', 'Anthropometry', 'Moment of Inertia']],
    ['Analysis', 'the whole body at once', 'GRN',
     ['Static Equilibrium', 'Dynamic Equilibrium', '3D Forces and Moments',
      'Gait analysis']],
    ['Measurement', 'the instruments and their signals', 'ORG',
     ['Current measurement tools', 'Signals', 'Force measurement',
      '3D motion analysis']],
    ['Muscle', 'where the force comes from', 'GRN',
     ['Electromyography', 'Mechanical properties of muscle']]
  ];

  var deckOf = {};
  T.forEach(function (t) { deckOf[t[0]] = t[1]; });

  /* every topic in the data is on the map, and nothing on the map is
     invented: the self-test reads these two counts */
  var placed = 0;
  GROUPS.forEach(function (g) { placed += g[3].length; });
  node._topicCount = placed;
  node._topicTotal = T.length;

  /* links rather than a canvas: these are navigation, and navigation
     should be real anchors that a keyboard can reach */
  var wrap = el('div', 'topicmap');
  var seen = {};
  GROUPS.forEach(function (g) {
    var box = el('div', 'tgroup');
    box.style.setProperty('--tg', C()[g[2]]);
    var h = el('div', 'tghead');
    h.innerHTML = '<span class="tgn">' + g[0] + '</span>' +
                  '<span class="tgs">' + g[1] + '</span>';
    box.appendChild(h);
    g[3].forEach(function (name) {
      var deck = deckOf[name];
      if (!deck) return;
      var a = document.createElement('a');
      a.className = 'topiclink';
      a.href = '../' + deck + '/index.html';
      a.innerHTML = '<span class="tname">' + name + '</span>' +
                    '<span class="tdeck">' + deck.replace(/^\d+-/, '').replace(/-/g, ' ') +
                    '</span>';
      if (seen[deck]) a.classList.add('dup');
      seen[deck] = 1;
      box.appendChild(a);
    });
    wrap.appendChild(box);
  });
  u.stage.innerHTML = '';
  u.stage.appendChild(wrap);
  u.stage.classList.add('topicstage');

  /* no caption under the grid (Marc, 28 Oct): the links say it */

  node._draw = function () {};
});
D.register('method', function (node) {
  /* The steps themselves are text in the slide (an <ol class="msteps"> next
     to this figure) so that they can be edited like any other text; this
     draws the diagram, which is step 3, and moves the highlight down the
     list.  Click a step, or use the slider. */
  var port = D.portrait();
  var u = build(node, {});
  var S = { step: 10 };
  var sec = node.closest('section');
  var list = sec ? sec.querySelector('ol.msteps') : null;
  var items = list ? Array.prototype.slice.call(list.children) : [];
  var feet = sec ? Array.prototype.slice.call(sec.querySelectorAll('.mfoot')) : [];
  var N = items.length || 11;

  var ax = new Axes(u.cv, { w: port ? 430 : 520, h: port ? 250 : 270,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: 1, ymin: 0, ymax: 1 });
  var c = ax.c;
  var VF = 14, A = 2, D0 = 8;
  var VI = Math.sqrt(VF * VF - 2 * A * D0);

  function draw() {
    var K = C(), W = ax.W, H = ax.H, p = port, x0 = p ? 40 : 54, x1 = W - x0, y = H - (p ? 62 : 74), n = S.step, d = n >= 2, now = still() ? 1 : pos, X = x0 + (x1 - x0) * now, v = Math.sqrt(VI * VI + 2 * A * D0 * now);
    ax.clear(); ground(c, 6, W - 6, y, K); if (n >= 2) { [x0, x1].forEach(function (q) { line(c, [[q, y - 14], [q, y + 14]], K.INK, 3); }); span(c, x0, y + 34, x1, y + 34, K.INK); label(c, 'd = 8 m', W / 2, y + 34, { size: 19, align: 'center', plate: true }); }
    guy(c, 'fast', ph, X, y, p ? 58 : 66, { who: 'nia', floor: y }); if (d) { label(c, n >= 8 ? 'Vᵢ = 12.81 m/s' : 'Vᵢ = ?', p ? 10 : 12, 22, { size: 20, color: K.ACC }); label(c, 'Vƒ = 14 m/s', W - (p ? 10 : 12), 22, { size: 20, align: 'right', color: K.GRN }); label(c, 'a = 2 m/s²', W / 2, 22, { size: 18, align: 'center', color: K.INK }); }
  }
  var pos = 1, ph = .3, raf = 0, t0 = 0;
  function loop(ts) { if (!t0) t0 = ts; var t = ((ts - t0) / 1000) % 3.4; pos = Math.min(1, (Math.sqrt(VI * VI + 4 * A * D0 * 0 + 0) * t * .16 + .5 * A * t * t * .0256) / D0 * 2.6); ph = (pos * D0 / 3.1) % 1; draw(); raf = requestAnimationFrame(loop); }
  function show() {
    items.forEach(function (li, i) {
      li.classList.toggle('cur', i === S.step);
      li.classList.toggle('later', i > S.step);
    });
    /* the note under the figure: step 6 (index 5) and step 9 (index 9) have
       their own; everything else gets the general one */
    var key = S.step === 5 ? '5' : S.step === 9 ? '9' : '';
    feet.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-at') === key); });
    draw();
  }

  u.ctl.className = 'ictls';
  var ss = slider(u.ctl, 'Step', 0, N - 1, 1, S.step,
                  function (v) { var li = items[v]; return li ? li.getAttribute('data-num') : String(v); },
                  function (v) { S.step = Math.round(v); show(); });
  ss.quiet(S.step);
  items.forEach(function (li, i) {
    li.addEventListener('click', function () {
      S.step = i; ss.quiet(i); show();
    });
  });

  node._draw = draw; node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); pos = 1; ph = .3; draw(); };
  show();
});



D.boot();

})();
