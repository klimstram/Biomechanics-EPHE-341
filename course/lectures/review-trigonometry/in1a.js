/* ============================================================
   EPHE 341: Trigonometry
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

/* ============================================================
   THE ROOM: x to the front, y to the body's left, z up. A view is
   an angle about the vertical (0: from the right side, 90°: from the
   front) and a tilt; everything below is drawn through it.
   ============================================================ */
var SIDE = [0, 0], FRONT = [Math.PI / 2, 0], ABOVE = [-Math.PI / 2, Math.PI / 2 - .001];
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
function sqr(c, x, y, a, s, col) { var p = pol(x, y, s, a), q = pol(x, y, s * Math.SQRT2, a + 45), r = pol(x, y, s, a + 90); line(c, [p, q, r], col, 2.6); }
function shape(c, P, fill, col, w) { c.save(); c.beginPath(); P.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (col) { c.strokeStyle = col; c.lineWidth = w || 4; c.lineJoin = 'round'; c.stroke(); } c.restore(); }
/* a label beside the middle of a side, away from the point o */
function beside(c, s, p, q, o, d, op) { var x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, nx = -(q[1] - p[1]), ny = q[0] - p[0], L = Math.hypot(nx, ny) || 1, k = ((x - o[0]) * nx + (y - o[1]) * ny) < 0 ? -1 : 1, w = wtext(c, s, op.size); nx *= k / L; ny *= k / L; d = d * .6 + Math.abs(nx) * w / 2 + Math.abs(ny) * op.size * .55; label(c, s, x + nx * d, y + ny * d, { size: op.size, color: op.color, align: 'center', plate: op.plate }); }
/* text in lines of width w; gives back the y of the next line */
function wrapT(c, s, x, y, w, o) { var l = '', h = o.size * 1.36; s.split(' ').forEach(function (q) { if (l && wtext(c, l + ' ' + q, o.size) > w) { label(c, l, x, y, o); l = q; y += h; } else l = l ? l + ' ' + q : q; }); label(c, l, x, y, o); return y + h; }
function osc(t, a, b, T) { return (a + b) / 2 - (b - a) / 2 * Math.cos(t / T * TAU); }
function dir(p, q) { return Math.atan2(p[1] - q[1], q[0] - p[0]) / DEG; }
/* the angle of the corner p between q and r, as [from, to] */
function corner(p, q, r) { var a = dir(p, q), b = dir(p, r), d = ((b - a) % 360 + 360) % 360; return d > 180 ? [b, b + 360 - d] : [a, a + d]; }


/* ============================================================
   THE EIGHT GEOMETRIC LAWS, one small moving figure each
   ============================================================ */
D.register('law', function (node) {
  var n = +node.getAttribute('data-n'), big = n > 5, b = fig(node, big ? 360 : 216, big ? 262 : 212, 400, 230, false), c = b.ax.c, p = b.port, W = b.W, H = b.H, x = W / 2, y = (H - 26) / 2, sz = p ? 21 : big ? 22 : 18, cap = function (s, col) { label(c, s, x, H - 14, { size: p ? 18 : big ? 18 : 15.5, align: 'center', color: col || C().INK }); };
  plays(node, function (t) {
    b.ax.clear(); var K = C(), L = Math.min(W * .44, big ? 160 : 92), a, q, r, o = still() ? 3 : t;
    var ln = function (X, Y, l, a, col) { line(c, [pol(X, Y, l, a), pol(X, Y, l, a + 180)], col, 4.5); };
    if (n === 1) { a = 18 * Math.sin(o * .8); wedge(c, x, y, 34, a, a + 90, K.ACC, '', { al: .16, w: .1 }); ln(x, y, L * .82, a, K.INK); ln(x, y, L * .82, a + 90, K.BLUE); sqr(c, x, y, a, 20, K.ACC); q = pol(x, y, 56, a + 45); label(c, '90°', q[0], q[1], { size: sz + 1, align: 'center', color: K.ACC }); cap('perpendicular'); }
    if (n === 2) { a = 16 * Math.sin(o * .7); var g = 26, u = pol(x, y, g, a + 90), v = pol(x, y, g, a - 90), k; ln(u[0], u[1], L * 1.05, a, K.INK); ln(v[0], v[1], L * 1.05, a, K.BLUE); var s = still() ? 0 : ((o * .5) % 1) * 1.7 - .85, m0 = pol(u[0], u[1], s * L, a), m1 = pol(v[0], v[1], s * L, a); line(c, [m0, m1], K.ACC, 3); dot(c, m0[0], m0[1], 4, K.ACC); dot(c, m1[0], m1[1], 4, K.ACC); cap('they never meet'); }
    if (n === 3 || n === 4) {
      a = osc(o, 24, 58, 7); wedge(c, x, y, 40, -a, a, K.ACC, 'ϕ', { sz: sz, rl: 58 }); wedge(c, x, y, 40, 180 - a, 180 + a, K.ACC, 'ϕ', { sz: sz, rl: 58 }); if (n === 4) { wedge(c, x, y, 40, a, 180 - a, K.VIO, 'θ', { sz: sz, rl: 58 }); wedge(c, x, y, 40, 180 + a, 360 - a, K.VIO, 'θ', { sz: sz, rl: 58 }); }
      ln(x, y, L * .92, a, K.INK); ln(x, y, L * .92, -a, K.BLUE); if (n === 4 && !still()) { var f = (o * 72) % 360; line(c, [[x, y], pol(x, y, 40, f)], K.INK, 2.5); }
      if (n === 3) cap('opposite angles match'); else cap('θ + θ + ϕ + ϕ = 360°', K.INK);
    }
    if (n === 5) { var y0 = y; a = osc(o, 32, 136, 8); y += 22; wedge(c, x, y, 40, 0, a, K.VIO, 'θ', { sz: sz, rl: 58 }); wedge(c, x, y, 40, a, 180, K.ACC, 'ϕ', { sz: sz, rl: 58 }); ln(x, y, L, 0, K.INK); line(c, [[x, y], pol(x, y, L * .95, a)], K.BLUE, 4.5); cap(d0(a) + '° + ' + d0(180 - Math.round(a)) + '° = 180°'); y = y0; }
    if (n === 6) {
      a = osc(o, 38, 74, 8); var G = p ? 48 : 58, dx = G / Math.tan(a * DEG); wedge(c, x + dx, y - G, 42, 180, 180 + a, K.ACC, 'θ', { sz: sz, rl: 62 }); wedge(c, x - dx, y + G, 42, 0, a, K.ACC, 'θ', { sz: sz, rl: 62 }); line(c, [[x - 160, y - G], [x + 160, y - G]], tint(K.INK, .4), 3); line(c, [[x - 160, y + G], [x + 160, y + G]], tint(K.INK, .4), 3); q = pol(x, y, G / Math.sin(a * DEG) + 34, a); r = pol(x, y, G / Math.sin(a * DEG) + 34, a + 180); line(c, [q, r], tint(K.BLUE, .45), 3);
      line(c, [[x - 120 + dx * .3, y - G], [x + dx, y - G], [x - dx, y + G], [x + 120 - dx * .3, y + G]], K.BLUE, 6); cap('a Z, and the two angles match');
    }
    if (n === 7 || n === 8) {
      var A = [x - 112, y + 70], B = [x + 112, y + 70], T = [x + 74 * Math.sin(o * .7), y - (p ? 62 : 82)], P = [A, B, T];
      if (n === 7) { shape(c, P, tint(K.ACC, light() ? .20 : .32)); var ext = function (u, v, col) { var d = Math.hypot(v[0] - u[0], v[1] - u[1]), e = 34 / d; line(c, [[u[0] - (v[0] - u[0]) * e, u[1] - (v[1] - u[1]) * e], [v[0] + (v[0] - u[0]) * e, v[1] + (v[1] - u[1]) * e]], col, 4.5); }; ext(A, B, K.INK); ext(B, T, K.BLUE); ext(A, T, K.GRN); cap('three lines, one triangle'); }
      else { var N = [], CL = [K.VIO, K.ACC, K.GRN], S_ = ['θ', 'ϕ', 'χ']; P.forEach(function (z, i) { var w = corner(z, P[(i + 1) % 3], P[(i + 2) % 3]); N.push(w[1] - w[0]); wedge(c, z[0], z[1], 34, w[0], w[1], CL[i], S_[i], { sz: sz, rl: 54 }); }); shape(c, P, null, K.INK, 4.5); var n0 = Math.round(N[0]), n1 = Math.round(N[1]); cap(n0 + '° + ' + n1 + '° + ' + (180 - n0 - n1) + '° = 180°'); }
    }
  }, 0);
});

/* ============================================================
   THE THREE SIDES OF A RIGHT ANGLE TRIANGLE, and which two of them
   each function uses
   ============================================================ */
function TC() { var K = C(); return { adj: K.GRN, opp: K.ACC, hyp: K.BLUE, th: K.VIO }; }
function rtri(c, x, y, L, th, o) { /* the corner of the angle at x, y; L the hypotenuse */
  var T = TC(), K = C(), B = [x + L * Math.cos(th * DEG), y], A = [x, y], E = [B[0], y - L * Math.sin(th * DEG)], on = o.on || ['adj', 'opp', 'hyp'], w = function (k) { return on.indexOf(k) < 0 ? 3 : o.w || 7; }, cl = function (k) { return on.indexOf(k) < 0 ? tint(K.INK, .35) : T[k]; };
  shape(c, [A, B, E], tint(K.BLUE, light() ? .10 : .20)); wedge(c, x, y, o.r || 46, 0, th, T.th, o.ts === undefined ? 'θ' : o.ts, { sz: (o.sz || 20) + 2, rl: o.rl || (o.r || 46) * 1.45 }); sqr(c, B[0], B[1], 90, 17, K.INK); line(c, [A, B], cl('adj'), w('adj')); line(c, [B, E], cl('opp'), w('opp')); line(c, [A, E], cl('hyp'), w('hyp'));
  if (o.adj) label(c, o.adj, (A[0] + B[0]) / 2, y + (o.sz || 20) * 1.15, { size: o.sz || 20, align: 'center', color: T.adj }); if (o.opp) label(c, o.opp, B[0] + 14, (B[1] + E[1]) / 2, { size: o.sz || 20, color: T.opp }); if (o.hyp) beside(c, o.hyp, A, E, B, 18, { size: o.sz || 20, color: T.hyp }); return { A: A, B: B, E: E };
}
D.register('rtri', function (node) {
  var b = fig(node, 700, 250, 430, 376, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), T = TC(), one = still(), k = one ? 0 : Math.floor(t / 3) % 3, th = one ? 34 : osc(t, 24, 46, 9), R = [['cosθ', ' = ', 'adj', ' / ', 'hyp', K.GRN], ['sinθ', ' = ', 'opp', ' / ', 'hyp', K.ACC], ['tanθ', ' = ', 'opp', ' / ', 'adj', K.BLUE]], L = p ? 270 : 268, xy = p ? [54, 196] : [54, 206];
    rtri(c, xy[0], xy[1], L, th, { on: one ? null : [R[k][2], R[k][4]], adj: 'adjacent', opp: 'opposite', hyp: 'hypotenuse', sz: 20 });
    R.forEach(function (r, i) { var X = p ? 130 : 470, Y = p ? 272 + i * 40 : 70 + i * 58, s = p ? 22 : 24, hot = one || i === k; c.save(); c.globalAlpha = hot ? 1 : .45; if (!one && hot) { c.fillStyle = tint(K.VIO, light() ? .10 : .24); c.beginPath(); c.roundRect(X - 8, Y - s, wtext(c, r[0] + r[1] + 'adj / hyp', s) + 20, s * 2, 8); c.fill(); } [r[0], r[1], r[2], r[3], r[4]].forEach(function (z, j) { label(c, z, X, Y, { size: s, color: T[z] || K.INK }); X += wtext(c, z, s); }); c.restore(); });
  }, 0);
});
var GF = [['sin', Math.sin, 'opp', 1.25], ['cos', Math.cos, 'adj', 1.25], ['tan', Math.tan, 'hyp', 3.4]];
D.register('graphs3', function (node) {
  var b = fig(node, 1160, 216, 430, 560, false), ax = b.ax, c = ax.c, p = b.port;
  plays(node, function (t) {
    ax.clear(); var K = C(), T = TC(), one = still(), x = one ? null : (t / 9 % 1) * TAU;
    GF.forEach(function (g, i) {
      var X0 = p ? 54 : 50 + i * 385, X1 = X0 + (p ? 340 : 320), Y0 = p ? 10 + i * 186 : 10, Y1 = Y0 + (p ? 130 : 154), col = T[g[2]]; part(ax, X0, Y0, X1, Y1, 0, TAU, -g[3], g[3]);
      line(c, [[X0, ax.Y(0)], [X1 + 8, ax.Y(0)]], K.INK, 2); line(c, [[X0, Y0], [X0, Y1]], K.INK, 2); if (i < 2) [1, -1].forEach(function (v) { line(c, [[X0, ax.Y(v)], [X1, ax.Y(v)]], K.GRID, 1.4, [5, 5]); label(c, d0(v), X0 - 9, ax.Y(v), { size: 16, align: 'right' }); }); else [.25, .75].forEach(function (v) { line(c, [[ax.X(v * TAU), Y0], [ax.X(v * TAU), Y1]], K.MUT, 1.4, [6, 5]); });
      [[Math.PI, 'π'], [TAU, '2π']].forEach(function (v) { line(c, [[ax.X(v[0]), ax.Y(0) - 5], [ax.X(v[0]), ax.Y(0) + 5]], K.INK, 2); label(c, v[1], ax.X(v[0]) - 2, ax.Y(0) + 17, { size: 16, align: 'center', plate: true }); });
      c.save(); c.beginPath(); c.rect(X0, Y0, X1 - X0, Y1 - Y0); c.clip(); (i < 2 ? [[0, TAU]] : [[0, 1.5], [1.65, 4.64], [4.79, TAU]]).forEach(function (r) { var L = [], j; for (j = 0; j <= 120; j++) { var v = r[0] + (r[1] - r[0]) * j / 120; L.push([ax.X(v), ax.Y(g[1](v))]); } line(c, L, col, 4.5); }); c.restore();
      if (x != null) { var v = g[1](x); if (Math.abs(v) < g[3]) { line(c, [[ax.X(x), ax.Y(0)], [ax.X(x), ax.Y(v)]], col, 2.4); dot(c, ax.X(x), ax.Y(v), 7, col); } } label(c, 'y = ' + g[0] + ' x', (X0 + X1) / 2, Y1 + (p ? 24 : 30), { size: 20, align: 'center', color: col });
    });
  }, 0);
});

/* ============================================================
   ONE POINT GOING ROUND ONE CIRCLE
   ============================================================ */
var SP = [[0, '0', '1', '0'], [30, '1/2', '√3/2', '√3/3'], [45, '√2/2', '√2/2', '1'], [60, '√3/2', '1/2', '√3'], [90, '1', '0', '—']];
D.register('unitcircle', function (node) {
  var b = fig(node, 1160, 424, 430, 1040), ax = b.ax, c = ax.c, p = b.port, th = 30, on = false, raf = 0, t0 = 0, a0 = 0, goal = null;
  function draw() {
    ax.clear(); var K = C(), T = TC(), r = th * DEG, s = Math.sin(r), q = Math.cos(r), R = p ? 128 : 142, x = p ? 215 : 178, y = p ? 158 : 196, e = [x + R * q, y - R * s], f = [x + R * q, y], sz = p ? 18 : 17.5;
    line(c, [[x - R - 18, y], [x + R + 18, y]], K.GRID, 2); line(c, [[x, y - R - 18], [x, y + R + 18]], K.GRID, 2); c.save(); c.strokeStyle = K.INK; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, R, 0, 7); c.stroke(); c.restore();
    shape(c, [[x, y], f, e], tint(K.BLUE, .10)); if (th > 1) wedge(c, x, y, 34, 0, Math.min(th, 359.9), T.th); line(c, [[x, y], f], T.adj, 7); line(c, [f, e], T.opp, 7); line(c, [[x, y], e], K.INK, 4); dot(c, e[0], e[1], 8, K.INK);
    var y2 = p ? 316 : 376; label(c, 'θ = ' + deg(th), x - (p ? 128 : 122), y2, { size: sz, color: T.th, align: 'center' }); label(c, 'sin = ' + num(s, 3), x, y2, { size: sz, color: T.opp, align: 'center' }); label(c, 'cos = ' + num(q, 3), x + (p ? 134 : 128), y2, { size: sz, color: T.adj, align: 'center' }); if (!p) label(c, 'radius 1', x, y2 + 28, { size: 15, color: K.MUT, align: 'center' });
    GF.forEach(function (g, i) {
      var X0 = p ? 46 : 416, X1 = p ? 412 : 776, h = p ? 116 : 104, Y0 = (p ? 352 : 8) + i * (p ? 142 : 134), col = T[g[2]], v = g[1](r); part(ax, X0, Y0, X1, Y0 + h, 0, 360, -g[3], g[3]);
      [0, 90, 180, 270, 360].forEach(function (d) { line(c, [[ax.X(d), Y0], [ax.X(d), Y0 + h]], K.GRID, 1.3); if (i === 2) label(c, deg(d), ax.X(d) - (d === 360 ? 8 : 0), Y0 + h + 15, { size: 15, align: 'center' }); }); line(c, [[X0, ax.Y(0)], [X1, ax.Y(0)]], K.INK, 1.8); (i < 2 ? [1, -1] : [3, -3]).forEach(function (z) { label(c, d0(z), X0 - 8, ax.Y(z), { size: 14.5, align: 'right' }); });
      c.save(); c.beginPath(); c.rect(X0, Y0, X1 - X0, h); c.clip(); (i < 2 ? [[0, 360]] : [[0, 88], [92, 268], [272, 360]]).forEach(function (z) { var L = [], j; for (j = 0; j <= 100; j++) { var d = z[0] + (z[1] - z[0]) * j / 100; L.push([ax.X(d), ax.Y(g[1](d * DEG))]); } line(c, L, tint(col, .45), 3.4); }); c.restore();
      if (Math.abs(v) < g[3]) { line(c, [[ax.X(th), ax.Y(0)], [ax.X(th), ax.Y(v)]], col, 6); dot(c, ax.X(th), ax.Y(v), 7, col); } label(c, g[0] + ' θ = ' + (Math.abs(v) > 60 ? 'off the scale' : num(v, 3)), X0 + 8, Y0 + (i === 0 ? h - 13 : i === 1 ? h - 13 : 13), { size: 17, color: col, plate: true });
    });
    /* the table */
    var tx = p ? 20 : 836, ty = p ? 822 : 40, cw = p ? [46, 150, 268, 384] : [44, 136, 226, 310], hh = p ? 34 : 58; label(c, 'the special angles, on the circle', p ? 215 : tx + 160, ty - 20, { size: 17, align: 'center' });
    [['θ', T.th], ['sinθ', T.opp], ['cosθ', T.adj], ['tanθ', T.hyp]].forEach(function (z, i) { label(c, z[0], tx + cw[i], ty + 18, { size: 18, align: 'right', color: z[1] }); });
    SP.forEach(function (z, i) { var Y = ty + (p ? 48 : 66) + i * hh, hot = Math.abs(th - z[0]) < (on ? 5 : 1.2); if (hot) { c.save(); c.fillStyle = tint(T.th, light() ? .13 : .3); c.beginPath(); c.roundRect(tx - 14, Y - hh / 2 + 2, p ? 416 : 336, hh - 4, 8); c.fill(); c.restore(); } [z[0] + '°', z[1], z[2], z[3]].forEach(function (q, j) { label(c, q, tx + cw[j], Y, { size: p ? 18 : 21, align: 'right', color: hot ? [T.th, T.opp, T.adj, T.hyp][j] : K.INK }); }); });
  }
  var r1 = ctlRow(b.ctl), sl = slider(r1, 'The angle θ', 0, 360, 1, th, deg, function (v) { if (on) return; th = v; draw(); }), sg = keepOut(seg(p ? ctlRow(b.ctl) : r1, SP.map(function (z) { return [z[0], z[0] + '°']; }), 30, function (v) { stop(); th = v; sl.quiet(v); draw(); })), g = el('button', 'ibtn'); g.setAttribute('data-unsafe', '1'); (p ? ctlRow(b.ctl) : r1).appendChild(g);
  function tag() { g.innerHTML = on ? '❚❚ Stop' : '▶ Go round'; }
  function stop() { on = false; cancelAnimationFrame(raf); tag(); }
  function loop(ts) { if (!t0) t0 = ts; th = (a0 + (ts - t0) / 1000 * 26) % 360; sl.quiet(Math.round(th)); draw(); if (on) raf = requestAnimationFrame(loop); }
  function go() { cancelAnimationFrame(raf); if (still()) { draw(); return; } on = true; tag(); Array.prototype.forEach.call(sg.children, function (q) { q.classList.remove('on'); }); a0 = th; t0 = 0; raf = requestAnimationFrame(loop); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { sl.input.addEventListener(e, function () { stop(); }, { passive: true }); }); g.addEventListener('click', function () { on ? stop() : go(); });
  tag(); node._draw = draw; draw(); node._start = function () { th = 0; go(); }; node._stop = function () { stop(); th = 30; sl.quiet(30); draw(); };
});

/* ============================================================
   THE SPECIAL TRIANGLES
   ============================================================ */
D.register('gtri', function (node) {
  var b = fig(node, 520, 290, 430, 250, false), c = b.ax.c, p = b.port;
  plays(node, function (t) { b.ax.clear(); rtri(c, p ? 40 : 60, p ? 200 : 244, p ? 260 : 340, still() ? 32 : osc(t, 20, 42, 9), { adj: 'h cosθ', opp: 'h sinθ', hyp: 'h', sz: 22 }); }, 0);
});
D.register('special', function (node) {
  var b = fig(node, 600, 236, 430, 500, false), c = b.ax.c, p = b.port, L = p ? 200 : 206;
  node._draw = function () { b.ax.clear(); var K = C();
    [[30, '√3/2', '1/2', '30 · 60 · 90'], [45, '√2/2', '√2/2', '45 · 45 · 90']].forEach(function (z, i) { var x = p ? 110 : 34 + i * 312, y = (p ? 180 + i * 250 : 178), r = rtri(c, x, y, L, z[0], { adj: z[1], opp: z[2], hyp: '1', sz: 20, r: 40, rl: i ? 66 : 74, ts: z[0] + '°' }), w = corner(r.E, r.A, r.B); wedge(c, r.E[0], r.E[1], 32, w[0], w[1], K.VIO, (90 - z[0]) + '°', { sz: 17, rl: 50 }); label(c, z[3], (r.A[0] + r.B[0]) / 2, y + 48, { size: 17, align: 'center' }); }); };
  node._draw();
});

/* ============================================================
   ONE FORCE AND ITS TWO PARTS. The second button moves the angle, not
   the force: the arrow and both answers stay, sine and cosine change places
   ============================================================ */
D.register('parts', function (node) {
  var b = fig(node, 1160, 400, 430, 610), c = b.ax.c, p = b.port, th = 30, from = 'h', F = 200, L = p ? 285 : 330;
  function draw() {
    b.ax.clear(); var K = C(), T = TC(), x = p ? 74 : 130, y = p ? 330 : 356, a = th * DEG, tip = [x + L * Math.cos(a), y - L * Math.sin(a)], hs = from === 'h', A = hs ? th : 90 - th, foot = hs ? [tip[0], y] : [x, tip[1]], sz = p ? 18 : 21;
    line(c, [[x - 30, y], [x + L + 34, y]], hs ? K.INK : K.GRID, 2, hs ? null : [6, 6]); line(c, [[x, y + 20], [x, y - L - 14]], hs ? K.GRID : K.INK, 2, hs ? [6, 6] : null);
    shape(c, [[x, y], foot, tip], tint(K.BLUE, light() ? .09 : .2)); if (hs) wedge(c, x, y, 58, 0, th, T.th, A + '°', { sz: sz + 1, rl: 88, plate: true }); else wedge(c, x, y, 58, th, 90, T.th, A + '°', { sz: sz + 1, rl: 88, plate: true });
    arrow(c, x, y, foot[0], foot[1], { color: T.adj, width: 7 }); arrow(c, foot[0], foot[1], tip[0], tip[1], { color: T.opp, width: 7 }); arrow(c, x, y, tip[0], tip[1], { color: T.hyp, width: 10 }); sqr(c, foot[0], foot[1], hs ? 90 : -90, 16, K.INK);
    beside(c, F + ' N', [x, y], tip, foot, 22, { size: sz + 3, color: T.hyp, plate: true }); if (hs) { label(c, 'next to the angle', (x + foot[0]) / 2, y + 24, { size: sz - 1, align: 'center', color: T.adj }); label(c, 'opposite', foot[0] + 14, (y + tip[1]) / 2, { size: sz - 1, color: T.opp, plate: true }); } else { c.save(); c.translate(x - 22, (y + foot[1]) / 2); c.rotate(-Math.PI / 2); label(c, 'next to the angle', 0, 0, { size: sz - 1, align: 'center', color: T.adj }); c.restore(); label(c, 'opposite', (x + tip[0]) / 2, tip[1] - 22, { size: sz - 1, align: 'center', color: T.opp }); }
    var X = p ? 16 : 610, Y = p ? 402 : 76, G = p ? 104 : 142; [['horizontal part', hs ? 'cos' : 'sin', F * Math.cos(a), hs ? T.adj : T.opp], ['vertical part', hs ? 'sin' : 'cos', F * Math.sin(a), hs ? T.opp : T.adj]].forEach(function (z, i) { var yy = Y + i * G; label(c, z[0], X, yy, { size: p ? 17 : 20 }); label(c, 'F ' + z[1] + ' θ = ' + F + ' ' + z[1] + ' ' + A + '°', X, yy + (p ? 30 : 38), { size: p ? 20 : 27, color: z[3] }); label(c, '= ' + z[2].toFixed(1) + ' N', p ? X + 262 : X + 352, yy + (p ? 30 : 38), { size: p ? 21 : 29 }); c.save(); c.fillStyle = z[3]; c.beginPath(); c.roundRect(X, yy + (p ? 50 : 62), Math.max(2, z[2] / F * (p ? 390 : 500)), p ? 10 : 14, 5); c.fill(); c.restore(); });
  }
  keepOut(seg(ctlRow(b.ctl), [['h', 'Angle from the horizontal'], ['v', 'Angle from the vertical']], 'h', function (v) { from = v; draw(); }));
  selfslide(node, b.ctl, 'Tilt of the force', 90, 30, deg, function (v) { th = Math.round(v); draw(); }, function (q) { return keyE(q % 13, [[0, 30], [1.5, 30], [4, 60], [5.5, 60], [8, 80], [11, 10], [13, 30]]); });
  node._draw = draw; draw();
});

/* ============================================================
   THE ANGLE OF THE SHANK: ankle, knee, and the two distances
   ============================================================ */
D.register('shank', function (node) {
  var b = fig(node, 600, 520, 430, 470, false), c = b.ax.c, p = b.port, who = 'emma', T0 = null;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), T = TC(), W = b.W, one = still(), q = one ? 9 : t % 9, S = p ? 680 : 760, x = W / 2 - (p ? 86 : 96), y = b.H - (p ? 90 : 96); if (!window.P3 || !P3.body) return; var Z = P3.body('front', 0, { who: who, ri: X_, up: Z_ }); if (!Z) return;
    var an = Z.v.ankR, kn = Z.v.kneeR, sh = Math.atan2(kn[2] - an[2], kn[0] - an[0]), want = Math.atan2(.4, .1), dl = sh - want, L = Math.hypot(kn[2] - an[2], kn[0] - an[0]), k = Math.hypot(.4, .1) / L, add = [tn('thigh_r', Y_, -dl * 1.9), tn('calf_r', Y_, dl * 2.9), tn('foot_r', Y_, -dl), tn('thigh_l', Y_, dl * 1.2), tn('calf_l', Y_, -dl * .6), tn('foot_l', Y_, -dl * .6)], B = P3.body('front', 0, { who: who, add: add, ri: X_, up: Z_ }), a = B.v.ankR, V = { ri: X_, up: Z_, e: Ym }, SS = S * k;
    var X = x - SS * a[0], Y = y + SS * a[2]; line(c, [[24, Y], [W - 24, Y]], K.INK, 3); man(c, 'front', 0, V, X, Y, SS, [0, 0, W, b.H], { who: who, add: add, alpha: .62 });
    var A = [x, y], N = [x + .1 * S, y - .4 * S], F = [N[0], y], sz = p ? 19 : 23; if (q > .8) line(c, [A, F], T.adj, 7); if (q > 1.8) line(c, [F, N], T.opp, 7); line(c, [A, N], T.hyp, 6); sqr(c, F[0], F[1], 90, 16, K.INK); dot(c, A[0], A[1], 9, K.INK); dot(c, N[0], N[1], 9, K.INK); label(c, 'ankle', A[0] - 18, A[1] - 4, { size: sz, align: 'right', plate: true }); label(c, 'knee', N[0] - 20, N[1] - 6, { size: sz, align: 'right', plate: true });
    if (q > .8) label(c, '0.10 m', F[0] + 16, y + 6, { size: sz, color: T.adj, plate: true }); if (q > 1.8) label(c, '0.40 m', N[0] + 16, (N[1] + y) / 2 - 20, { size: sz, color: T.opp, plate: true }); if (q > 3) { wedge(c, A[0], A[1], 48, 0, 76, T.th); label(c, q > 4.2 ? 'θ = 76°' : 'θ', F[0] + 16, y - (p ? 52 : 58), { size: sz + 3, color: T.th, plate: true }); }
  }, 9);
});

/* ============================================================
   ANY TRIANGLE: every side has the colour and the letter of the angle
   that faces it
   ============================================================ */
function tcol() { var K = C(); return [K.ACC, K.GRN, K.BLUE]; }
D.register('anytri', function (node) {
  var b = fig(node, 600, 380, 430, 340, false), c = b.ax.c, p = b.port;
  plays(node, function (t) {
    b.ax.clear(); var K = C(), one = still(), k = one ? -1 : Math.floor(t / 2.6) % 3, o = one ? 0 : t, m = p ? .70 : 1, P = [[p ? 48 : 70, p ? 256 : 292], [p ? 374 : 520, p ? 232 : 256], [(p ? 210 : 290) + 70 * m * Math.sin(o * .6), p ? 66 : 62]], G = ['α', 'β', 'γ'], CL = tcol(), N = ['A', 'B', 'C'], sd = ['a', 'b', 'c'], cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3;
    shape(c, P, tint(K.VIO, light() ? .10 : .2)); P.forEach(function (z, i) { var u = P[(i + 1) % 3], v = P[(i + 2) % 3], w = corner(z, u, v), hot = one || i === k; c.save(); c.globalAlpha = hot ? 1 : .5; wedge(c, z[0], z[1], 46, w[0], w[1], CL[i], G[i], { sz: 24, rl: 70 }); line(c, [u, v], CL[i], hot && !one ? 10 : 6); beside(c, sd[i], u, v, z, 24, { size: 27, color: CL[i] }); c.restore(); if (hot && !one) { var mx = (u[0] + v[0]) / 2, my = (u[1] + v[1]) / 2; line(c, [[z[0] + (mx - z[0]) * .34, z[1] + (my - z[1]) * .34], [z[0] + (mx - z[0]) * .92, z[1] + (my - z[1]) * .92]], CL[i], 2.4, [7, 7]); } var d = Math.hypot(z[0] - cx, z[1] - cy); label(c, N[i], z[0] + (z[0] - cx) / d * 24, z[1] + (z[1] - cy) / d * 24, { size: 24, align: 'center' }); });
    label(c, 'each side is named for the angle facing it', b.W / 2, b.H - 18, { size: p ? 18 : 20, align: 'center' });
  }, 0);
});

/* ============================================================
   ONE TRIANGLE, ALL THE LAWS. It changes by itself until somebody takes
   hold of a corner. Sides in metres
   ============================================================ */
function sss(P) { var d = function (i, j) { return Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); }, a = d(1, 2), b = d(0, 2), c = d(0, 1), ang = function (x, y, z) { return Math.acos(Math.max(-1, Math.min(1, (y * y + z * z - x * x) / (2 * y * z)))) / DEG; }; return { s: [a, b, c], A: [ang(a, b, c), ang(b, a, c), ang(c, a, b)] }; }
D.register('triangle', function (node) {
  var b = fig(node, 1160, 410, 430, 790), c = b.ax.c, cv = b.cv, p = b.port, P = [[.02, .03], [.46, .05], [.30, .34]], show = 'laws', on = false, raf = 0, t0 = 0, drag = -1, S = p ? 740 : 890, ox = p ? 28 : 60, oy = p ? 318 : 352, X = function (q) { return [ox + q[0] * S, oy - q[1] * S]; };
  function draw() {
    b.ax.clear(); var K = C(), CL = tcol(), t = sss(P), Q = P.map(X), N = ['A', 'B', 'C'], sd = ['a', 'b', 'c'], sq = -1; t.A.forEach(function (v, i) { if (Math.abs(v - 90) < .6) sq = i; }); shape(c, Q, tint(K.BLUE, light() ? .09 : .2));
    var ps = p ? 16 : 19, cx = (Q[0][0] + Q[1][0] + Q[2][0]) / 3, cy = (Q[0][1] + Q[1][1] + Q[2][1]) / 3; Q.forEach(function (z, i) { var u = Q[(i + 1) % 3], v = Q[(i + 2) % 3], w = corner(z, u, v); if (i === sq) sqr(c, z[0], z[1], w[0], 22, K.VIO); else wedge(c, z[0], z[1], 34, w[0], w[1], CL[i]); line(c, [u, v], CL[i], 6); });
    Q.forEach(function (z, i) { var u = Q[(i + 1) % 3], v = Q[(i + 2) % 3], d = Math.hypot(z[0] - cx, z[1] - cy) || 1, s = N[i] + ' = ' + t.A[i].toFixed(1) + '°', w = wtext(c, s, ps), x = z[0] + (z[0] - cx) / d * (20 + w * .5 * Math.abs(z[0] - cx) / d), y = z[1] + (z[1] - cy) / d * 34 + (z[1] > cy ? 8 : 0); beside(c, sd[i] + ' = ' + t.s[i].toFixed(3), u, v, z, 20, { size: ps, color: CL[i], plate: true }); x = Math.max(w / 2 + 4, Math.min((p ? 426 : 600) - w / 2, x)); label(c, s, x, y, { size: ps, align: 'center', color: i === sq ? K.VIO : CL[i], plate: true }); c.save(); c.fillStyle = light() ? '#fff' : '#0f1a2c'; c.strokeStyle = CL[i]; c.lineWidth = 4; c.beginPath(); c.arc(z[0], z[1], 11, 0, 7); c.fill(); c.stroke(); c.restore(); });
    label(c, 'drag any corner', p ? 215 : 300, p ? 382 : 402, { size: p ? 15 : 15, align: 'center', color: K.MUT });
    var x = p ? 12 : 640, y = p ? 420 : 24, w = p ? 406 : 510, h1 = p ? 18 : 21, h2 = p ? 17 : 19, put = function (s, r, col) { y = wrapT(c, s, x, y, w, { size: h1, color: col }); y = wrapT(c, r, x, y + 2, w, { size: h2, color: K.INK }) + (p ? 12 : 16); }, a = t.s, A = t.A;
    if (show === 'laws') {
      put('the angles always sum to 180°', A.map(function (v) { return v.toFixed(1) + '°'; }).join(' + ') + ' = 180.0°', K.VIO);
      put('the sine law: a/sinA = b/sinB = c/sinC', a.map(function (v, i) { return (v / Math.sin(A[i] * DEG)).toFixed(3); }).join('   ') + '   (all one number)', K.GRN);
      put('the cosine law: c² = a² + b² − 2ab·cosC', a[0].toFixed(3) + '² + ' + a[1].toFixed(3) + '² − 2(' + a[0].toFixed(3) + ')(' + a[1].toFixed(3) + ')cos' + A[2].toFixed(1) + '° → c = ' + a[2].toFixed(3) + ', and c measures ' + a[2].toFixed(3), K.BLUE);
    } else if (sq < 0) put('none of the three angles is 90° yet', 'drag a corner until one angle reads 90.0° and the right-angle functions appear', K.MUT);
    else { var i = (sq + 1) % 3, j = (sq + 2) % 3, h = a[sq], o = a[i], ad = a[j], q = A[i].toFixed(1) + '°'; if (sq === 0) { i = 1; } put('sin θ = opposite / hypotenuse', 'sin ' + q + ' = ' + o.toFixed(3) + ' / ' + h.toFixed(3) + ' = ' + (o / h).toFixed(4), TC().opp); put('cos θ = adjacent / hypotenuse', 'cos ' + q + ' = ' + ad.toFixed(3) + ' / ' + h.toFixed(3) + ' = ' + (ad / h).toFixed(4), TC().adj); put('tan θ = opposite / adjacent', 'tan ' + q + ' = ' + o.toFixed(3) + ' / ' + ad.toFixed(3) + ' = ' + (o / ad).toFixed(4), TC().hyp); put('Pythagoras: hypotenuse² = adjacent² + opposite²', (h * h).toFixed(5) + ' = ' + (ad * ad + o * o).toFixed(5), K.VIO); }
    if (show === 'laws' || sq < 0) wrapT(c, sq >= 0 ? 'One angle is square, so the cosine law’s last term is 2ab·cos 90° = 0 and it has turned into Pythagoras.' : 'Which law you use is decided by what you were given, not by what you want: two angles and a side → the sine law; two sides and the angle between them → the cosine law; a right angle → either, or sin, cos and tan.', x, y + 6, w, { size: p ? 16.5 : 17, color: sq >= 0 ? K.VIO : K.INK });
  }
  function stop() { on = false; cancelAnimationFrame(raf); }
  function loop(ts) { if (!t0) t0 = ts; var t = (ts - t0) / 1000; P = [[.02 + .03 * Math.sin(t * .5), .03], [.46, .05 + .03 * Math.sin(t * .37)], [.27 + .15 * Math.sin(t * .45 + .2), .31 + .03 * Math.cos(t * .6)]]; draw(); if (on) raf = requestAnimationFrame(loop); }
  cv.setAttribute('data-prevent-swipe', ''); cv.style.touchAction = 'pan-y'; var loc = function (e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * b.W, (e.clientY - r.top) / r.height * b.H]; };
  cv.addEventListener('pointerdown', function (e) { var q = loc(e), best = 44, i; P.forEach(function (z, k) { var u = X(z), d = Math.hypot(q[0] - u[0], q[1] - u[1]); if (d < best) { best = d; i = k; } }); if (i == null) return; stop(); drag = i; try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); e.stopPropagation(); });
  cv.addEventListener('touchstart', function (e) { var r = cv.getBoundingClientRect(), f = e.touches[0], q = loc(f); if (P.some(function (z) { var u = X(z); return Math.hypot(q[0] - u[0], q[1] - u[1]) < 44; })) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointermove', function (e) { if (drag < 0) return; var q = loc(e), n = [Math.max(-.02, Math.min(.5, (q[0] - ox) / S)), Math.max(-.02, Math.min(.36, (oy - q[1]) / S))], o = P[drag]; P[drag] = n; var t = sss(P); if (Math.min.apply(null, t.s) < .06 || Math.min.apply(null, t.A) < 4 || !isFinite(t.A[0])) P[drag] = o; draw(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { cv.addEventListener(k, function () { drag = -1; }); });
  var r = ctlRow(b.ctl), sg = keepOut(seg(r, [['laws', 'The sine and cosine laws'], ['right', 'The right-angle functions']], 'laws', function (v) { show = v; draw(); })), mk = function (s, q) { var g = el('button', 'ibtn', s); g.setAttribute('data-unsafe', '1'); g.addEventListener('click', function () { stop(); P = q.map(function (z) { return z.slice(); }); draw(); }); r.appendChild(g); }; mk('Make it right-angled', [[.04, .04], [.44, .04], [.04, .32]]); mk('Make it equilateral', [[.06, .03], [.42, .03], [.24, .342]]);
  node._draw = draw; draw(); node._start = function () { stop(); if (still()) return; on = true; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { stop(); P = [[.02, .03], [.46, .05], [.30, .34]]; draw(); };
});

/* ============================================================
   THE TWO EXAMPLES, to scale; the lines come one after another
   ============================================================ */
function ex1(c, x, y, L, n, sz, val) { var K = C(), r = rtri(c, x, y, L, 30, { adj: n > 2 && val ? '√3/2 m = 0.87 m' : 'adjacent side', opp: n > 1 && val ? '0.5 m' : 'opposite side', hyp: val ? '1 m' : '1', sz: sz, r: 56, rl: 92, ts: '30°' }), w = corner(r.E, r.A, r.B); wedge(c, r.E[0], r.E[1], 44, w[0], w[1], K.VIO, n > 0 ? '60°' : 'ϕ', { sz: sz, rl: 66 }); }
function ex2(c, x, y, S, n, sz) { /* C at x, y; the angle opens downwards */
  var K = C(), CL = tcol(), Cc = [x, y], a1 = -18, a2 = -40, B = pol(x, y, .30 * S, a1), A = pol(x, y, .15 * S, a2); shape(c, [Cc, B, A], tint(K.VIO, light() ? .10 : .2)); wedge(c, x, y, 62, a2, a1, K.VIO); line(c, [Cc, B], CL[0], 7); line(c, [Cc, A], CL[1], 7); line(c, [A, B], n > 3 ? CL[2] : tint(CL[2], .5), n > 3 ? 8 : 5, n > 3 ? null : [10, 8]);
  label(c, '22°', x + 88, y + 47, { size: sz, align: 'center', color: K.VIO }); label(c, 'C', x - 16, y - 12, { size: sz + 2, align: 'center' }); label(c, 'B', B[0] + 18, B[1] + 2, { size: sz + 2, align: 'center' }); label(c, 'A', A[0] - 14, A[1] + 18, { size: sz + 2, align: 'center' }); beside(c, 'a = 0.30 m', Cc, B, A, 20, { size: sz, color: CL[0] }); beside(c, 'b = 0.15 m', Cc, A, B, 14, { size: sz, color: CL[1] }); beside(c, n > 3 ? 'c = 0.1705 m' : 'c', A, B, Cc, 22, { size: sz, color: CL[2] });
}
D.register('ex', function (node) {
  var k = node.getAttribute('data-ex'), b = fig(node, 600, k === '1' ? 284 : 360, 430, k === '1' ? 270 : 300, false), c = b.ax.c, p = b.port;
  plays(node, function (t) { b.ax.clear(); var n = still() ? 0 : Math.floor(t / 2.4) % 5; if (k === '1') ex1(c, p ? 22 : 50, p ? 220 : 244, p ? 320 : 420, n, p ? 18 : 22, true); else ex2(c, p ? 50 : 60, p ? 70 : 90, p ? 1130 : 1560, still() ? 0 : n * 1.2, p ? 18 : 22); }, 0);
});
D.register('trigex', function (node) {
  var b = fig(node, 1160, 440, 430, 660), c = b.ax.c, p = b.port, ex = 2, now = 0, T0 = 0;
  var Q = { 1: 'Two of the angles of a triangle are 90° and 30° and the length of the hypotenuse is 1 m. What is the value of the other angle and what are the lengths of the other two sides?', 2: 'What is the value of side c, given angle C = 22°, side a = 0.30 m and side b = 0.15 m?' };
  var LN = { 1: ['the interior angles sum to 180°, so the third is 180 − 90 − 30 = 60°', 'opposite = hypotenuse × sin θ = 1 × sin 30° = 0.500 m', 'adjacent = hypotenuse × cos θ = 1 × cos 30° = 0.8660 m', 'the 30-60-90 special triangle: opposite ½, adjacent √3/2'], 2: ['two sides and the angle between them, so this is the cosine law', 'c² = a² + b² − 2ab·cos C', 'c² = 0.30² + 0.15² − 2(0.30)(0.15)cos 22°', 'c² = 0.1125 − 0.0834 = 0.0291', 'c = 0.1705 m', 'check: c is shorter than a, as a 22° angle between a and b requires'] };
  function draw(t) {
    now = t; b.ax.clear(); var K = C(), one = still(), L = LN[ex], n = one ? 9 : Math.floor(((t - T0) % (L.length * 2 + 5)) / 2), sz = p ? 17 : 21, x = p ? 12 : 640, y = p ? 330 : 30, w = p ? 406 : 505;
    if (ex === 1) { ex1(c, p ? 22 : 40, p ? 226 : 300, p ? 320 : 470, n, sz, true); } else ex2(c, p ? 50 : 62, p ? 60 : 78, p ? 1130 : 1560, n >= 4 ? 5 : 0, sz);
    /* one tenth of a metre, to scale */
    var u = (ex === 1 ? (p ? 320 : 470) : (p ? 1130 : 1560)) * .1, yy = p ? 284 : 404, xx = p ? 30 : 60; span(c, xx, yy, xx + u, yy, K.INK); label(c, '0.10 m', xx + u + 12, yy, { size: p ? 15 : 17 }); label(c, 'drawn to scale', xx + u + 84, yy, { size: p ? 15 : 17, color: K.MUT });
    y = wrapT(c, Q[ex], x, y, w, { size: p ? 16 : 19, color: K.INK }) + (p ? 10 : 14); L.forEach(function (s, i) { var last = i === L.length - 1, ans = ex === 1 ? i < 3 && i >= 0 : i === 4; c.save(); c.globalAlpha = one || i <= n ? 1 : .16; y = wrapT(c, s, x, y, w, { size: ans && ex === 2 ? (p ? 21 : 26) : p ? 16 : 19, color: last ? K.GRN : ans && ex === 2 ? K.ACC : K.INK }) + (p ? 6 : 10); c.restore(); });
  }
  keepOut(seg(ctlRow(b.ctl), [[1, 'Example 1'], [2, 'Example 2']], 2, function (v) { ex = v; T0 = now; draw(now); })); plays(node, draw, 0); var s0 = node._start; node._start = function () { T0 = 0; s0(); };
});



D.boot();

})();
