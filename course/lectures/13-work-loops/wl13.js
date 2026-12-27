/* ============================================================
   EPHE 341: Work loops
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
function ground(c, x0, x1, y, K, kind) { c.save(); c.fillStyle = flat(kind || 'g'); c.fillRect(x0, y, x1 - x0, 12); c.restore(); line(c, [[x0, y], [x1, y]], K.INK, 2.4); }


/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"arm": "samuel", "cj": "nia"};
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


function ink3() { return light() ? '#5b6675' : '#9fb0c6'; }
function pinD(c, x, y, r) { var K = C(); c.save(); c.fillStyle = K.INK; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = light() ? '#fff' : '#0f1a2c'; c.beginPath(); c.arc(x, y, r * .42, 0, 7); c.fill(); c.restore(); }


function bone(c, a, b, w) { var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), g; c.save(); c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, '#fbf5e4'); g.addColorStop(.5, '#e6d9ba'); g.addColorStop(1, '#a8987490'.slice(0, 7)); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w * .8); c.bezierCurveTo(L * .16, -w * .75, L * .2, -w * .42, L * .5, -w * .40); c.bezierCurveTo(L * .8, -w * .42, L * .86, -w * .85, L, -w * .8); c.bezierCurveTo(L + w * .5, -w * .3, L + w * .5, w * .3, L, w * .8); c.bezierCurveTo(L * .86, w * .85, L * .8, w * .42, L * .5, w * .40); c.bezierCurveTo(L * .2, w * .42, L * .16, w * .75, 0, w * .8); c.bezierCurveTo(-w * .5, w * .3, -w * .5, -w * .3, 0, -w * .8); c.fill(); c.strokeStyle = 'rgba(80,65,35,.45)'; c.lineWidth = 1.4; c.stroke(); c.restore(); }
/* ---------------- for the bodies in space ------------------------------- */
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }

/* ---------------- muscles that lie in the body ------------------------------
   The muscle follows a curved path (px) through the points Q: a spindle between two tendons, thicker when it is shorter.
   w is half its width, rest the length of the belly at that width, t0 and t1 the parts of the path that are tendon. */
function belly3(c, Q, w, o) {
  o = o || {}; var P = [], n = Q.length, i, j, k, N = 14; for (i = 0; i < n - 1; i++) for (j = 0; j < N; j++) { var a = Q[Math.max(0, i - 1)], b = Q[i], e = Q[i + 1], f = Q[Math.min(n - 1, i + 2)], t = j / N, h = function (z) { return .5 * (2 * b[z] + (e[z] - a[z]) * t + (2 * a[z] - 5 * b[z] + 4 * e[z] - f[z]) * t * t + (3 * b[z] - a[z] - 3 * e[z] + f[z]) * t * t * t); }; P.push([h(0), h(1)]); } P.push(Q[n - 1]);
  var L = [0]; for (i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); var T = L[L.length - 1], at = function (s) { s = Math.max(0, Math.min(T - .01, s)); for (k = 1; L[k] < s; k++); var u = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), p = P[k - 1], q = P[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, -(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
  var s0 = T * (o.t0 == null ? .08 : o.t0), s1 = T * (1 - (o.t1 == null ? .22 : o.t1)), l = s1 - s0, W = w * Math.sqrt(Math.max(.55, Math.min(1.7, (o.rest || l) / l))), M = 26, G = [], tw = o.tw || w * .42; for (i = 0; i <= M; i++) { var g = at(s0 + l * i / M), y = Math.pow(Math.sin(Math.PI * i / M), .72); g.push(W * y * (1 + .14 * Math.cos(Math.PI * i / M))); G.push(g); }
  c.save(); if (o.alpha != null) c.globalAlpha *= o.alpha; c.lineCap = 'round'; c.lineJoin = 'round'; var ten = function (a, b) { var i; [[tw, '#cfc6b2'], [tw * .62, '#ece6d8']].forEach(function (z) { c.strokeStyle = z[1]; c.lineWidth = z[0]; c.beginPath(); for (i = 0; i <= 10; i++) { var g = at(a + (b - a) * i / 10); c[i ? 'lineTo' : 'moveTo'](g[0], g[1]); } c.stroke(); }); }; if (s0 > 2) ten(0, s0 + l * .05); if (T - s1 > 2) ten(s1 - l * .05, T);
  var B = o.col || '#b3463b', strip = function (u, v, col) { var i; c.fillStyle = c.strokeStyle = col; c.lineWidth = .6; c.beginPath(); G.forEach(function (g, i) { c[i ? 'lineTo' : 'moveTo'](g[0] + g[2] * g[4] * u, g[1] + g[3] * g[4] * u); }); for (i = M; i >= 0; i--) c.lineTo(G[i][0] + G[i][2] * G[i][4] * v, G[i][1] + G[i][3] * G[i][4] * v); c.closePath(); c.fill(); c.stroke(); };
  for (i = 0; i < 14; i++) { var u = -1 + i / 7, m = u + 1 / 14, z = Math.sqrt(Math.max(0, 1 - m * m)), d = .10 + .62 * Math.max(0, z * .72 - m * (o.lit || 1) * .55) - .34 * (1 - z); strip(u, u + 1 / 7 + .004, shade(B, Math.max(-.42, Math.min(.42, d - .28)))); }
  c.strokeStyle = 'rgba(255,226,214,.30)'; c.lineWidth = Math.min(1.3, Math.max(.5, W * .035)); for (j = -4; j <= 4; j++) { c.beginPath(); G.forEach(function (g, i) { c[i ? 'lineTo' : 'moveTo'](g[0] + g[2] * g[4] * j / 5, g[1] + g[3] * g[4] * j / 5); }); c.stroke(); } c.restore(); return P;
}
/* paints something on a body: it stays inside the outline of the body (mask draws the body again), and what over draws comes on top of it */
var FL = [];
function flesh(c, paint, mask, over, alpha) {
  if (!window.P3 || !P3.body || P3.wait || !PON || !c.canvas || !P3.ok()) { c.save(); if (alpha != null) c.globalAlpha *= alpha; paint(c); c.restore(); return; }
  var W = c.canvas.width, H = c.canvas.height, layer = function (i) { var q = FL[i] || (FL[i] = document.createElement('canvas')); if (q.width !== W || q.height !== H) { q.width = W; q.height = H; } var k = q.getContext('2d'); k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.clearRect(0, 0, W, H); k.setTransform(c.getTransform()); return k; }, put = function (i, a) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (a != null) c.globalAlpha *= a; c.drawImage(FL[i], 0, 0); c.restore(); };
  var k = layer(0); paint(k); k.globalCompositeOperation = 'destination-in'; mask(k); put(0, alpha); if (over) { k = layer(1); mask(k); k.globalCompositeOperation = 'destination-in'; over(k); put(1, alpha); }
}
/* the path of the biceps in metres: s the shoulder, e the elbow, I where it is attached to the forearm; it lies in the front of the upper arm */
function bicepsPath(s, e, I) { var x = s[0] - e[0], y = s[1] - e[1], l = Math.hypot(x, y), u = [x / l, y / l], n = [u[1], -u[0]], a = function (h, f) { return [e[0] + u[0] * h + n[0] * f, e[1] + u[1] * h + n[1] * f]; }; return [a(l + .02, .010), a(.190, .021), a(.125, .031), a(.065, .035), I]; }
/* ============================================================
   THE MUSCLE: the model of the Virtual Muscle Lab
   ============================================================ */
var VM = { L0: .084, F0: 1871, Vx: 10, af: .30, ta: .010, td: .040 }, VMC = {};
/* one and a quarter cycles in 1251 steps. on and off in % of the cycle, x the excursion in mm, f in Hz; ideal: force–velocity alone, switched on and off at once at 25 and 75 % */
function vm(on_, off, x, f, ideal) {
  var key = [on_, off, x, f, ideal].join(); if (VMC[key]) return VMC[key]; var n = 1251, dt = .001 / f, X = x / 1000, w = VM.L0 * Math.sin(.087), cp = Math.cos(.087), V0 = VM.Vx * VM.L0, r = { p: [], x: [], v: [], F: [], P: [], a: [], W: 0, Wp: 0, Wn: 0, f: f, on: on_, off: off }, a = 0, u0 = 0, i;
  for (i = 0; i < n; i++) { var q = 2 * Math.PI * i / 1000, pos = X * Math.sin(q), v = -2 * Math.PI * f * X * Math.cos(q) / Math.cos(Math.asin(w / (pos + VM.L0))), u = i / 10 >= on_ - 1e-9 && i / 10 <= off + 1e-9 ? 1 : 0; if (i) a = u0 + (a - u0) * Math.exp(-dt / (u0 >= a ? VM.ta : VM.td)); u0 = u; var A = ideal ? (i >= 250 && i <= 750 ? 1 : 0) : a, vn = v / (V0 * (.5 + .5 * A)), l = (pos / cp + VM.L0) / VM.L0, fl = ideal ? 1 : Math.exp(-(l - 1) * (l - 1) / .5), fv = vn >= 1 ? 0 : vn > 0 ? (1 - vn) / (1 + vn / VM.af) : 1.8 - .8 * (1 + v / V0) / (1 - 7.56 * .21 * v / V0), F = A * VM.F0 * fl * fv, d = F * v * dt; r.p.push(i / 10); r.x.push(pos * 1000); r.v.push(v); r.F.push(F); r.P.push(F * v); r.a.push(A); r.W += d; if (d > 0) r.Wp += d; else r.Wn += d; }
  return VMC[key] = r;
}
function vq(A, u) { var i = Math.max(0, Math.min(A.length - 2, Math.floor(u * 10))), t = u * 10 - i; return A[i] + (A[i + 1] - A[i]) * t; }
/* the colours of this lecture: theoretical, actual, optimized, length, velocity, power, the muscle */
function WC() { var K = C(); return { t: K.BLUE, a: K.ACC, o: K.GRN, x: K.VIO, v: K.ORG, P: K.GRN, m: light() ? '#a63d33' : '#d9695d' }; }
/* one panel: k is A force, B position, C loop, D velocity, E power; S: {T, A, O: the runs, x: the excursion, u: how far} */
var PN = { A: ['force (N)', 'F', 0, 2000, [0, 500, 1000, 1500]], B: ['position (mm)', 'x'], C: ['force (N) against excursion (mm)', 'F', 0, 2000, [0, 500, 1000, 1500]], D: ['velocity (m/s), shortening up', 'v'], E: ['power (W)', 'P'] };
function lp(r, k, a, b) { var L = [], i, X = k === 'C' ? r.x : r.p, Y = r[PN[k][1]]; for (i = Math.round(a * 10); i <= Math.round(b * 10); i += 4) L.push([X[i], Y[i]]); L.push([vq(X, Math.min(b, 125)), vq(Y, Math.min(b, 125))]); return L; }
function panel(ax, k, x0, y0, x1, y1, S, o) {
  o = o || {}; var c = ax.c, K = C(), Q = WC(), p = o.p, X = S.x || 20, n = PN[k], lo = n[2], hi = n[3], yt = n[4], sz = o.sz || (p ? 14 : 16), vmx = 2 * Math.PI * 2 * X / 1000; if (k === 'B') { lo = -X * 1.2; hi = X * 1.2; yt = [-X, 0, X]; } if (k === 'D') { var s = X <= 12 ? .1 : X > 30 ? .4 : .2; lo = -vmx * 1.2; hi = vmx * 1.2; yt = [-s, 0, s]; } if (k === 'E') { lo = -70; hi = 185; yt = [-50, 0, 50, 100, 150]; }
  if (k === 'C') part(ax, x0, y0, x1, y1, -(o.xr || X) * 1.12, (o.xr || X) * 1.12, lo, hi); else part(ax, x0, y0, x1, y1, 0, 125, lo, hi);
  if (k !== 'C' && o.shade !== false) { c.save(); c.fillStyle = tint(Q.o, light() ? .10 : .13); c.fillRect(ax.X(25), y0, ax.X(75) - ax.X(25), y1 - y0); c.restore(); }
  ax.frame({ grid: true, zero: lo < 0, xticks: k === 'C' ? [-(o.xr || X), 0, (o.xr || X)] : o.xt === false ? [] : [0, 25, 50, 75, 100, 125], yticks: yt, xlabel: '', yfmt: function (v) { return k === 'D' ? num(v, 1) : num(v, 0); }, xfmt: function (v) { return k === 'C' ? num(v, 0) : d0(v); } });
  label(c, k, x0 - (p ? 34 : 44), y0 - (p ? 15 : 18), { size: sz + 5 }); label(c, o.name || n[0], x0 - (p ? 34 : 44) + sz * 1.6, y0 - (p ? 14 : 17), { size: sz, color: K.MUT });
  var w = o.w || (p ? 3.4 : 4.2), u = S.u == null ? 125 : S.u, one = k === 'B' ? Q.x : k === 'D' ? Q.v : null; if (one) { ax.poly(lp(S.A || S.T, k, 0, 125), { color: u < 125 ? tint(one, .32) : one, width: w }); if (u < 125) ax.poly(lp(S.A || S.T, k, 0, u), { color: one, width: w }); }
  else [['T', Q.t], ['O', Q.o], ['A', Q.a]].forEach(function (r) { var R = S[r[0]]; if (!R) return; var W_ = r[0] === 'T' ? w * .72 : w, D_ = r[0] === 'O' ? [9, 6] : null; ax.poly(lp(R, k, 0, k === 'C' ? 100 : 125), { color: u < 125 ? tint(r[1], .30) : r[1], width: W_, dash: D_ }); if (u < 125) ax.poly(lp(R, k, k === 'C' ? Math.max(0, u - 100) : 0, u), { color: r[1], width: W_, dash: D_ }); });
  if (u < 125) { if (k !== 'C') line(c, [[ax.X(u), y0], [ax.X(u), y1]], K.MUT, 1.4); (one ? [[S.A || S.T, one]] : [[S.T, Q.t], [S.A, Q.a]]).forEach(function (r) { if (!r[0]) return; var a = k === 'C' ? vq(r[0].x, u) : u; dot(c, ax.X(a), ax.Y(vq(r[0][n[1]], u)), p ? 6 : 7, r[1]); }); }
}
function names(c, x, y, L, sz, gap) { L.forEach(function (r) { label(c, r[0], x, y, { size: sz, color: r[1] }); x += wtext(c, r[0], sz) + (gap || 26); }); }
/* ============================================================
   THE ARM, THE CYCLIST, THE LEG EXTENSION, THE PULL-UP
   ============================================================ */
/* the arm in 3D with its muscle: f is the bend of the elbow, x and y the elbow, S pixels per metre */
function armM(c, f, x, y, S, o) {
  o = o || {}; var T = window.P3 && P3.body, W = o.who || 'samuel', A0 = T ? P3.body('arm', 0, { who: W }) : null; if (!A0) return null; var ang = function (B) { var J = B.j, a = [J.elR[0] - J.shR[0], J.elR[1] - J.shR[1]], b = [J.wrR[0] - J.elR[0], J.wrR[1] - J.elR[1]]; return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / DEG; };
  if (!armM.t) { armM.t = []; for (var i = 0; i <= 20; i++) armM.t.push(ang(P3.body('arm', i / 20, { who: W }))); } var t = armM.t, u = 0; f = Math.max(t[0], Math.min(t[20], f)); for (var k = 1; k <= 20; k++) if (f <= t[k]) { u = (k - 1 + (f - t[k - 1]) / (t[k] - t[k - 1])) / 20; break; }
  var B = P3.body('arm', u, { who: W }), e = B.j.elR, P = guy(c, 'arm', u, x - e[0] * S, y + e[1] * S, S, { who: W, prop: 0, alpha: o.alpha, box: [e[0] - .17, e[1] - .32, e[0] + .40, e[1] + .34] }), s = P('shR'), E_ = P('elR'), w = P('wrR'), d = [w[0] - E_[0], w[1] - E_[1]], L = Math.hypot(d[0], d[1]), up = [s[0] - E_[0], s[1] - E_[1]], l = Math.hypot(up[0], up[1]), nx = -up[1] / l, ny = up[0] / l, I = [E_[0] + d[0] / L * .045 * S + d[1] / L * .008 * S, E_[1] + d[1] / L * .045 * S - d[0] / L * .008 * S], M = function (q) { return [q[0] / S, -q[1] / S]; }, Q_ = bicepsPath(M(s), M(E_), M(I)).map(function (q) { return [q[0] * S, -q[1] * S]; }), len = 0; for (k = 1; k < Q_.length; k++) len += Math.hypot(Q_[k][0] - Q_[k - 1][0], Q_[k][1] - Q_[k - 1][1]) / S; flesh(c, function (z) { belly3(z, Q_, .023 * S, { rest: .165 * S, t0: .10, t1: .060 / len, tw: .010 * S }); }, function (z) { P.again(z); }, null, o.alpha); return { P: P, e: E_, w: w, s: s, len: len };
}
/* the bend of the elbow that goes with the length of the muscle in the cycle (mm of 20) */
function bendOf(x) { return 72 - 55 * x / 20; }
function legAdd(B0, side, f1, f2, flat) { var h = B0.v['hip' + side], k = B0.v['knee' + side], a = B0.v['ank' + side], g1 = Math.atan2(k[0] - h[0], h[2] - k[2]), g2 = Math.atan2(a[0] - k[0], k[2] - a[2]), s = side.toLowerCase(), d1 = -(f1 - g1), d2 = -(f2 - g2); return [{ b: 'thigh_' + s, ax: [0, 1, 0], a: d1 }, { b: 'calf_' + s, ax: [0, 1, 0], a: d2 - d1 }].concat(flat ? [{ b: 'foot_' + s, ax: [0, 1, 0], a: -d2 }] : []); }
function rotY(L) { var o = []; for (var k in L) o.push({ b: k, ax: [0, 1, 0], a: L[k] }); return o; }
/* somebody who pedals. cr is the angle of the crank, hx and hy the hip, k pixels per metre of the model (thigh .392, leg .385, crank .17) */
var RID = { a: .392, b: .385, r: .17, bb: [.12, .57] };
function pedalAt(cr) { return [RID.bb[0] + RID.r * Math.sin(cr), RID.bb[1] + RID.r * Math.cos(cr)]; }
function ikLeg(q) { var L = Math.hypot(q[0], q[1]), t = Math.atan2(q[0], q[1]), A = Math.acos((RID.a * RID.a + L * L - RID.b * RID.b) / (2 * RID.a * L)), f1 = t + A, f2 = Math.atan2(q[0] - RID.a * Math.sin(f1), q[1] - RID.a * Math.cos(f1)); return [f1, f2]; }
function rider(c, cr, hx, hy, k, p, x0, x1, who_) {
  var K = C(), B0 = window.P3 && P3.body ? P3.body('stand', 0, { who: who_ }) : null; if (!B0) return null; var L = Math.hypot(B0.j.kneeR[0] - B0.j.hipR[0], B0.j.kneeR[1] - B0.j.hipR[1]), Sp = .392 * k / L, M = function (q) { return [hx + q[0] * k, hy + q[1] * k]; }, OF = [.115 * k, .098 * k], a = ikLeg(pedalAt(cr)), b_ = ikLeg(pedalAt(cr + Math.PI)), g_ = light() ? '#94a3b8' : '#64748b', of = function (q) { q = M(q); return [q[0] + OF[0], q[1] + OF[1]]; }, bb = of(RID.bb);
  var ad = legAdd(B0, 'R', a[0], a[1], true).concat(legAdd(B0, 'L', b_[0], b_[1], true), rotY({ spine_01: .28, spine_02: .22, spine_03: .14, upperarm_r: -1.35, upperarm_l: -1.35, lowerarm_r: -.10, lowerarm_l: -.10, neck_01: -.45 })), Bh = P3.body('stand', 0, { who: who_, add: ad }), gy = bb[1] + .27 * k, hb = [hx + (Bh.j.wrR[0] - B0.j.hipR[0]) * Sp + .06 * k, hy - (Bh.j.wrR[1] - B0.j.hipR[1]) * Sp + .05 * k];
  ground(c, x0, x1, gy, K); c.save(); c.lineCap = 'round'; c.strokeStyle = g_; c.lineWidth = .034 * k; c.beginPath(); c.moveTo(hx - .04 * k, hy + .06 * k); c.lineTo(bb[0], bb[1]); c.lineTo(hb[0] + .05 * k, hb[1] + .05 * k); c.lineTo(hb[0] - .03 * k, hb[1] + .015 * k); c.moveTo(bb[0], bb[1]); c.lineTo(bb[0] - .22 * k, gy - 5); c.moveTo(bb[0], bb[1]); c.lineTo(bb[0] + .42 * k, gy - 5); c.stroke(); c.fillStyle = K.INK; c.beginPath(); c.ellipse(hx - .05 * k, hy + .075 * k, .13 * k, .028 * k, 0, 0, 7); c.fill(); c.strokeStyle = K.GRID; c.lineWidth = 2; c.beginPath(); c.arc(bb[0], bb[1], RID.r * k, 0, 7); c.stroke(); c.restore(); var pl = function (z, col) { var q = of(pedalAt(z)); line(c, [bb, q], col, .025 * k); c.fillStyle = col; c.fillRect(q[0] - .062 * k, q[1] - .012 * k, .124 * k, .027 * k); }; pl(cr + Math.PI, g_);
  guy(c, 'stand', 0, hx - B0.j.hipR[0] * Sp, hy + B0.j.hipR[1] * Sp, Sp, { who: who_, add: ad }); pl(cr, K.INK); pinD(c, bb[0], bb[1], .03 * k); return { hip: [hx, hy], knee: M([RID.a * Math.sin(a[0]), RID.a * Math.cos(a[0])]), ank: M(pedalAt(cr)), bend: (a[0] - a[1]) / DEG, a: a };
}
/* somebody on the leg extension machine: b is the bend of the knee in degrees */
function legExt(c, bend, hx, hy, S, x0, x1, gy) {
  var K = C(), W = 'arjun', B0 = window.P3 && P3.body ? P3.body('stand', 0, { who: W }) : null; if (!B0) return null; var th = 1.50, f2 = th - bend * DEG, pad = light() ? '#334155' : '#475569', fr = light() ? '#94a3b8' : '#64748b', ad = legAdd(B0, 'R', th, f2).concat(legAdd(B0, 'L', th, f2), rotY({ spine_01: -.10, upperarm_r: .34, upperarm_l: .34, lowerarm_r: -.22, lowerarm_l: -.22 })), X = function (q) { return [hx + (q[0] - B0.j.hipR[0]) * S, hy - (q[1] - B0.j.hipR[1]) * S]; };
  ground(c, x0, x1, gy, K); c.save(); c.fillStyle = fr; c.fillRect(hx + .10 * S, hy + .12 * S, .06 * S, gy - hy - .12 * S); c.fillRect(hx - .12 * S, gy - .05 * S, .52 * S, .05 * S); c.fillStyle = pad; c.beginPath(); c.roundRect(hx - .20 * S, hy + .085 * S, .56 * S, .075 * S, .03 * S); c.fill(); c.save(); c.translate(hx - .17 * S, hy + .06 * S); c.rotate(-.10); c.beginPath(); c.roundRect(-.075 * S, -.62 * S, .075 * S, .62 * S, .03 * S); c.fill(); c.restore(); c.restore();
  var P = guy(c, 'stand', 0, hx - B0.j.hipR[0] * S, hy + B0.j.hipR[1] * S, S, { who: W, add: ad }), kn = P('kneeR'), an = P('ankR'), h = P('hipR'), d = [an[0] - kn[0], an[1] - kn[1]], l = Math.hypot(d[0], d[1]), n = [d[1] / l, -d[0] / l], pt = [an[0] - d[0] * .10 + n[0] * .085 * S, an[1] - d[1] * .10 + n[1] * .085 * S]; line(c, [[kn[0] + n[0] * -.10 * S, kn[1] - n[1] * .10 * S], kn], 'rgba(0,0,0,0)', 1); c.save(); c.fillStyle = pad; c.beginPath(); c.arc(pt[0], pt[1], .05 * S, 0, 7); c.fill(); c.restore(); line(c, [kn, [pt[0] - n[0] * .02 * S, pt[1] - n[1] * .02 * S]], tint(fr, .8), .022 * S); pinD(c, kn[0], kn[1], .024 * S);
  var tv = [kn[0] - h[0], kn[1] - h[1]], tl = Math.hypot(tv[0], tv[1]), mt = function (o, x, y) { return [o[0] + (tv[0] / tl * x + tv[1] / tl * y) * S, o[1] + (tv[1] / tl * x - tv[0] / tl * y) * S]; }, ms = function (x, y) { return [kn[0] + (d[0] / l * x + d[1] / l * y) * S, kn[1] + (d[1] / l * x - d[0] / l * y) * S]; }; flesh(c, function (z) { belly3(z, [mt(h, .02, .030), mt(h, .13, .050), mt(h, .25, .046), mt(kn, .010, .050), ms(.050, .024)], .034 * S, { rest: .27 * S, t0: .04, t1: .28, tw: .011 * S }); }, function (z) { P.again(z); }, function (z) { P.again(z, 'armr'); }); return { knee: kn, ank: an, hip: h };
}
/* a pull-up: z from 0 (hanging) to 1 (up). The hands stay on the bar at x, y */
function pullUp(c, z, x, y, S, who_, al) {
  if (!window.P3 || !P3.body) return null; var up = -2.86 + 1.95 * z, fo = -.16 - 2.02 * z, ad = rotY({ upperarm_r: up, upperarm_l: up, lowerarm_r: fo, lowerarm_l: fo, thigh_r: -.10, thigh_l: -.10, calf_r: .55, calf_l: .75, spine_01: -.06 * z, neck_01: -.14 }), B = P3.body('stand', 0, { who: who_, add: ad }); if (!B) return null; var h = [(B.j.wrR[0] + B.j.tipR[0]) / 2, (B.j.wrR[1] + B.j.tipR[1]) / 2]; return guy(c, 'stand', 0, x - h[0] * S, y + h[1] * S, S, { who: who_, add: ad, alpha: al });
}
D.register('ride', function (node) {
  var b = fig(node, 660, 600, 430, 480, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21, cr = still() ? .9 : -s * 3.1, k = p ? 262 : 330; ax.clear(); var r = rider(c, cr, p ? 150 : 236, p ? 218 : 272, k, p, 8, W - 8, 'raven'); if (!r) return; var a1 = Math.atan2(-(r.hip[1] - r.knee[1]), r.hip[0] - r.knee[0]), a2 = Math.atan2(-(r.ank[1] - r.knee[1]), r.ank[0] - r.knee[0]), R = p ? 74 : 98; if (a2 < a1) a2 += TAU; c.save(); c.globalAlpha = .34; c.fillStyle = Q.o; c.beginPath(); c.moveTo(r.knee[0], r.knee[1]); c.arc(r.knee[0], r.knee[1], R, -a1, -a2, true); c.closePath(); c.fill(); c.restore(); line(c, [r.hip, r.knee, r.ank], Q.o, p ? 4 : 5); [r.hip, r.knee, r.ank].forEach(function (q) { pinD(c, q[0], q[1], p ? 5 : 7); }); label(c, 'knee ' + deg(180 - r.bend), W - (p ? 12 : 20), p ? 24 : 34, { size: sz + 4, align: 'right', color: Q.o }); if (!p) ['the same angles,', 'turn after turn'].forEach(function (t, i) { label(c, t, W - 20, 68 + i * 24, { size: 17, align: 'right', color: K.MUT }); }); }, 1);
});
/* ============================================================
   THE THREE PROPERTIES
   ============================================================ */
function fpas(x) { if (x <= 1) return 0; return Math.min(1.6, (Math.exp(3.2 * (x - 1) / .6) - 1) / (Math.exp(3.2) - 1)); }
function fvel(v) { return v >= 0 ? Math.max(0, (1 - v) / (1 + v / .3)) : 1.8 - .8 * (1 + v) / (1 - 7.56 * .21 * v); }
/* smooth top for the length curve */
function flS(x) { return Math.max(0, 1 - Math.pow((x - 1) / (x < 1 ? .44 : .62), 2)); }
function onoff(t, on_, off) { return t < on_ ? 0 : t < off ? 1 - Math.exp(-(t - on_) / 10) : (1 - Math.exp(-(off - on_) / 10)) * Math.exp(-(t - off) / 40); }
function under(ax, f, a, b, col) { var c = ax.c, i; c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(ax.X(a), ax.Y(0)); for (i = 0; i <= 80; i++) { var x = a + (b - a) * i / 80; c.lineTo(ax.X(x), ax.Y(f(x))); } c.lineTo(ax.X(b), ax.Y(0)); c.closePath(); c.fill(); c.restore(); }
D.register('three', function (node) {
  var b = fig(node, 1180, 330, 430, 720, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, z = still() ? 1 : ease((s % 5 - .4) / 3.2); ax.clear(); [['velocity', Q.v, 0, 1, fvel], ['time', Q.o, 0, 300, function (t) { return onoff(t, 20, 160); }], ['length', Q.x, .56, 1.62, flS]].forEach(function (r, i) { var x0 = p ? 30 : 34 + i * 398, y0 = p ? 40 + i * 236 : 44; part(ax, x0, y0, p ? W - 14 : x0 + 330, y0 + (p ? 150 : 220), r[2], r[3], 0, 1.1); ax.frame({ xticks: [], yticks: [], xlabel: '' }); label(c, 'force', x0 - 4, y0 - 18, { size: p ? 16 : 19, color: K.MUT }); label(c, r[0], p ? W - 14 : x0 + 330, y0 + (p ? 172 : 244), { size: p ? 18 : 22, color: r[1], align: 'right' }); var x = r[2] + (r[3] - r[2]) * z; if (z > .01) under(ax, r[4], r[2], x, tint(r[1], .22)); curve(ax, r[4], r[2], r[3], { color: r[1], width: 4.8 }); label(c, '?', (ax.X(r[2]) + ax.X(r[3])) / 2 - (i ? 0 : p ? 60 : 60), ax.Y(i ? .42 : .18), { size: p ? 34 : 44, align: 'center', color: K.INK }); if (z < 1) dot(c, ax.X(x), ax.Y(r[4](x)), 7, r[1]); }); }, 1);
});
D.register('fv13', function (node) {
  var b = fig(node, 660, 620, 430, 540, false), ax = b.ax, N = [[-.42, 'Eccentrically, heavier weight = more force and faster speed'], [-.07, 'Eccentrically, lighter weight = less force and slower speed'], [.07, 'Concentrically, heavier weight = more force and slower speed'], [.72, 'Concentrically, lighter weight = less force and faster speed']];
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15.5 : 20, t = still() ? 7.2 : s % 12, i = Math.min(3, Math.floor(t / 3)), q = ease((t - i * 3) / .9), v = i ? N[i - 1][0] + (N[i][0] - N[i - 1][0]) * q : N[0][0], F = fvel(v); ax.clear(); part(ax, p ? 14 : 20, p ? 96 : 110, W - 14, H - (p ? 54 : 62), -.5, 1, 0, 1.85); c.save(); c.fillStyle = tint(Q.x, .09); c.fillRect(ax.X(-.5), ax.Y(1.85), ax.X(0) - ax.X(-.5), ax.Y(0) - ax.Y(1.85)); c.fillStyle = tint(v < 0 ? Q.x : Q.o, .30); c.fillRect(Math.min(ax.X(0), ax.X(v)), ax.Y(F), Math.abs(ax.X(v) - ax.X(0)), ax.Y(0) - ax.Y(F)); c.restore(); line(c, [[ax.X(-.5), ax.Y(0)], [ax.X(1), ax.Y(0)]], K.INK, 2); line(c, [[ax.X(0), ax.Y(0)], [ax.X(0), ax.Y(1.85)]], K.INK, 2); curve(ax, fvel, -.5, 1, { color: Q.a, width: 5 }); label(c, 'Force', ax.X(0) + 10, ax.Y(1.85) + 12, { size: sz, color: K.MUT }); label(c, 'Negative (eccentric)', ax.X(-.5) + 4, H - (p ? 30 : 34), { size: sz, color: Q.x }); label(c, 'Positive velocity (concentric)', W - 14, H - (p ? 30 : 34), { size: sz, align: 'right', color: Q.o }); if (Math.abs(v) > .12) label(c, 'P = F · v', (ax.X(0) + ax.X(v)) / 2, ax.Y(F / 2), { size: sz + 1, align: 'center' }); dot(c, ax.X(v), ax.Y(F), p ? 8 : 10, Q.a); txt(c, N[i][1], p ? 12 : 20, p ? 22 : 28, W - 30, { size: p ? 16 : 21, color: v < 0 ? Q.x : Q.o }); }, 7.2);
});
D.register('ft13', function (node) {
  var b = fig(node, 660, 640, 430, 560, false), ax = b.ax, G_ = window.WL13.jump;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, z = still() ? 1 : ease((s % 6 - .4) / 4), T = (G_.length - 1) / 40, y1 = p ? 246 : 284; ax.clear(); label(c, 'ground reaction force of a jump (N)', p ? 8 : 12, p ? 14 : 18, { size: sz, color: K.MUT }); part(ax, p ? 48 : 60, p ? 36 : 44, W - 14, y1 - (p ? 30 : 34), 0, T, 0, 2000); ax.frame({ grid: true, xticks: [0, .5, 1, 1.5, 2], yticks: [0, 1000, 2000], xlabel: '', yfmt: d0, xfmt: function (v) { return fmt(v, 1); } }); var f = function (t) { return Math.max(0, lin_(G_, t * 40)); }; if (z > .01) under(ax, f, 0, T * z, tint(Q.t, .22)); ax.poly(G_.map(function (v, i) { return [i / 40, Math.max(0, v)]; }), { color: Q.t, width: p ? 4 : 4.6 }); label(c, 'in the air', ax.X(1.49), ax.Y(260), { size: p ? 14 : 16, align: 'center', color: K.MUT });
    label(c, 'turn on, turn off (% of the force)', p ? 8 : 12, y1 + (p ? 18 : 20), { size: sz, color: K.MUT }); part(ax, p ? 48 : 60, y1 + (p ? 40 : 46), W - 14, H - (p ? 94 : 108), 0, 300, 0, 1.1); ax.frame({ grid: true, xticks: [0, 100, 200, 300], yticks: [0, .5, 1], xlabel: '', yfmt: function (v) { return d0(v * 100); }, xfmt: d0 }); var g = function (t) { return onoff(t, 20, 170); }; if (z > .01) under(ax, g, 0, 300 * z, tint(Q.a, .20)); curve2(ax, g, 0, 300, { color: Q.a, width: p ? 4 : 4.6 }); label(c, 'takes time', ax.X(38), ax.Y(.45), { size: sz, color: Q.a, plate: true }); label(c, 'takes longer', ax.X(218), ax.Y(.45), { size: sz, color: Q.a, plate: true }); label(c, 'Time (ms)', W - 14, H - (p ? 62 : 70), { size: p ? 14 : 16, align: 'right', color: K.MUT }); label(c, 'J = Δp = F · Δt', W / 2, H - (p ? 24 : 28), { size: p ? 22 : 28, align: 'center' }); }, 1);
});
function curve2(ax, f, a, b, o) { var L = [], i; for (i = 0; i <= 600; i++) { var x = a + (b - a) * i / 600; L.push([x, f(x)]); } ax.poly(L, o); }
function lin_(A, x) { var i = Math.max(0, Math.min(A.length - 2, Math.floor(x))); return A[i] + (A[i + 1] - A[i]) * (x - i); }
D.register('fl13', function (node) {
  var b = fig(node, 660, 640, 430, 560, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, x = still() ? 1 : 1.09 - .40 * Math.cos(s * .9), tot = function (q) { return flS(q) + fpas(q); }; ax.clear(); belly(c, [p ? 16 : 24, p ? 52 : 66], [(p ? 16 : 24) + x * (p ? 250 : 390), p ? 52 : 66], p ? 26 : 40, { rest: p ? 180 : 280, t0: .12, t1: .12, tw: p ? 7 : 10 }); part(ax, p ? 20 : 30, p ? 122 : 150, W - 14, H - (p ? 124 : 144), .56, 1.60, 0, 1.75); ax.frame({ xticks: [], yticks: [], xlabel: '' }); label(c, 'Tension', p ? 8 : 12, p ? 104 : 130, { size: sz, color: K.MUT }); label(c, 'Increasing length', W - 14, H - (p ? 100 : 118), { size: sz, align: 'right', color: K.MUT }); line(c, [[ax.X(1), ax.Y(0)], [ax.X(1), ax.Y(1.12)]], K.INK, 2, [8, 6]); label(c, 'Resting length', ax.X(1), H - (p ? 100 : 118), { size: sz, align: 'center' }); curve(ax, flS, .56, 1.6, { color: Q.o, width: 4.6 }); curve(ax, fpas, 1, 1.6, { color: Q.x, width: 4.6 }); curve(ax, tot, .56, 1.6, { color: Q.t, width: 3.4 }); names(c, p ? 100 : 150, p ? 104 : 130, [['Total', Q.t], ['Active', Q.o], ['Passive', Q.x]], sz, p ? 18 : 30); line(c, [[ax.X(x), ax.Y(0)], [ax.X(x), ax.Y(tot(x))]], K.MUT, 1.6, [5, 4]); [[fpas, Q.x], [flS, Q.o], [tot, Q.t]].forEach(function (r) { dot(c, ax.X(x), ax.Y(r[0](x)), p ? 7 : 8, r[1]); }); label(c, 'W = F · d', W / 2, H - (p ? 36 : 42), { size: p ? 22 : 28, align: 'center' }); }, 1);
});
/* ============================================================
   ONE CYCLE
   ============================================================ */
D.register('elbow13', function (node) {
  var b = fig(node, 660, 600, 430, 500, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? 50 : (s / 5 * 100) % 100, x = 20 * Math.sin(u / 100 * TAU), S = p ? 520 : 760; ax.clear(); armM(c, bendOf(x), p ? 160 : 240, p ? 226 : 290, S); var y = H - (p ? 62 : 72), x0 = p ? 20 : 30, x1 = W - x0; label(c, 'one cycle', x0, y - (p ? 28 : 34), { size: sz, color: K.MUT }); c.save(); c.fillStyle = K.GRID; c.beginPath(); c.roundRect(x0, y - 6, x1 - x0, 12, 6); c.fill(); c.fillStyle = Q.a; c.beginPath(); c.roundRect(x0, y - 6, Math.max(12, (x1 - x0) * u / 100), 12, 6); c.fill(); c.restore(); [0, 25, 50, 75, 100].forEach(function (v) { label(c, v + '%', x0 + (x1 - x0) * v / 100, y + (p ? 26 : 30), { size: sz, align: v === 0 ? 'left' : v === 100 ? 'right' : 'center', color: K.MUT }); }); dot(c, x0 + (x1 - x0) * u / 100, y, p ? 9 : 11, Q.a); }, 1);
});
var CY = [['Muscles must', 'become', 'activated'], ['Produce', 'Force while', 'shortening'], ['Relax'], ['Undergo', 'Passive', 'Lengthening']], CP = [['Force-Time', 'Force-Length'], ['Force-Time', 'Force-Velocity', 'Force-Length'], ['Force-Time', 'Force-Velocity', 'Force-Length'], ['Force-Time', 'Eccentric F-V']];
D.register('cycle4', function (node, d) {
  var pr = d.q === 'props', b = fig(node, 1180, pr ? 540 : 480, 430, pr ? 760 : 760, false), ax = b.ax, r = vm(22, 66, 20, 2);
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, u = still() ? 40 : (s / 8 * 100 + 15) % 100, n = u >= 15 && u < 28 ? 0 : u < 66 && u >= 28 ? 1 : u >= 66 && u < 80 ? 2 : 3, R = p ? 56 : 74, X = pr ? W / 2 : p ? W / 2 : 320, Y = pr ? (p ? 270 : H / 2) : p ? 232 : H / 2, dx = p ? 128 : pr ? 190 : 200, dy = p ? 164 : pr ? 186 : 156; ax.clear(); if (pr && p) { dx = 0; } var O = pr && p ? [0, 1, 2, 3].map(function (i) { return [96, 92 + i * 184]; }) : [[X, Y - dy], [X + dx, Y], [X, Y + dy], [X - dx, Y]];
    O.forEach(function (q, i) { var e = O[(i + 1) % 4], a = Math.atan2(e[1] - q[1], e[0] - q[0]), L = Math.hypot(e[0] - q[0], e[1] - q[1]), m = R + 10; if (pr && p && i === 3) return; arrow(c, q[0] + Math.cos(a) * m, q[1] + Math.sin(a) * m, e[0] - Math.cos(a) * m, e[1] - Math.sin(a) * m, { color: i === n ? Q.a : tint(ink3(), .7), width: p ? 6 : 9 }); void L; });
    O.forEach(function (q, i) { var h = i === n; c.save(); c.fillStyle = h ? Q.a : light() ? '#e8eef5' : '#22344d'; c.strokeStyle = h ? Q.a : tint(ink3(), .6); c.lineWidth = 2.4; c.beginPath(); c.arc(q[0], q[1], R + (h ? 5 : 0), 0, 7); c.fill(); c.stroke(); c.restore(); CY[i].forEach(function (t, j) { label(c, t, q[0], q[1] + (j - (CY[i].length - 1) / 2) * sz * 1.3, { size: sz, align: 'center', color: h ? (light() ? '#fff' : '#1a0d08') : K.INK }); }); if (pr) CP[i].forEach(function (t, j) { var rt = p || i === 1 || i === 0, xx = p ? q[0] + R + 26 : i === 3 ? q[0] - R - 24 : i === 1 ? q[0] + R + 24 : i === 0 ? q[0] + R + 24 : q[0] - R - 24; label(c, t, xx, q[1] + (j - (CP[i].length - 1) / 2) * (p ? 26 : 31), { size: p ? 17 : 22, align: rt ? 'left' : 'right', color: h ? Q.a : K.INK }); }); });
    if (!pr) { var S = p ? 360 : 560, ex = p ? 170 : 820, ey = p ? 566 : 196; armM(c, bendOf(vq(r.x, u)), ex, ey, S); var a_ = vq(r.a, u), bx = p ? 20 : 730, by = H - (p ? 24 : 34), bw_ = p ? W - 40 : 380; label(c, 'how much the muscle is switched on', bx, by - (p ? 24 : 28), { size: p ? 14 : 17, color: K.MUT }); c.save(); c.fillStyle = K.GRID; c.fillRect(bx, by - 8, bw_, 16); c.fillStyle = Q.a; c.fillRect(bx, by - 8, bw_ * a_, 16); c.restore(); }
  }, 1);
});
D.register('calcium', function (node) {
  var b = fig(node, 660, 640, 430, 560, false), ax = b.ax, N = 14;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, T = 300, t = still() ? 120 : (s % 7) / 7 * (T + 20), a = onoff(t, 30, 160), y0 = p ? 44 : 56, y1 = p ? 172 : 206, y2 = p ? 236 : 288, i, on_ = t >= 30 && t < 160; ax.clear(); c.save(); c.fillStyle = light() ? '#dbe7f3' : '#26405f'; c.strokeStyle = Q.t; c.lineWidth = 3; c.beginPath(); c.roundRect(14, y0 - (p ? 26 : 34), W - 28, p ? 52 : 68, 18); c.fill(); c.stroke(); c.restore(); label(c, 'sarcoplasmic reticulum', W / 2, y0 + (p ? 40 : 52), { size: p ? 14 : 16, align: 'center', color: Q.t });
    /* the thin filament, and the heads of the thick one */
    line(c, [[14, y1], [W - 14, y1]], light() ? '#c07a1c' : '#f0b45a', p ? 9 : 13); line(c, [[14, y2], [W - 14, y2]], Q.m, p ? 14 : 20); for (i = 0; i < N; i++) { var x = 40 + (W - 80) * i / (N - 1), th = .08 + .80 * ((i * 5) % N) / N, e = ease((a - th + .06) / .12), sx = 34 + (W - 68) * ((i * 9 + 3) % N) / (N - 1), sy = y0 + (i % 2 ? 9 : -9); c.save(); c.fillStyle = light() ? '#8a5c2c' : '#ffd79a'; c.beginPath(); c.ellipse(x, y1, p ? 8 : 11, p ? 6 : 8, 0, 0, 7); c.fill(); c.restore(); line(c, [[x + 8, y2], [x + 8 - 6 * e, y2 + (y1 - y2 + (p ? 8 : 11)) * (.45 + .55 * e)]], Q.m, p ? 4 : 6); dot(c, x + 8 - 6 * e, y2 + (y1 - y2 + (p ? 8 : 11)) * (.45 + .55 * e), p ? 4 : 6, Q.m); var X = sx + (x - sx) * e, Y = sy + (y1 - (p ? 8 : 11) - sy) * e; c.save(); c.fillStyle = Q.o; c.beginPath(); c.arc(X, Y, p ? 5.5 : 7.5, 0, 7); c.fill(); c.restore(); }
    label(c, 'actin', 14, y1 - (p ? 20 : 24), { size: p ? 14 : 16, color: light() ? '#8a5c2c' : '#f0b45a', plate: true }); label(c, 'myosin', 14, y2 + (p ? 22 : 28), { size: p ? 14 : 16, color: Q.m }); label(c, 'calcium', W - 14, y1 - (p ? 20 : 24), { size: p ? 14 : 16, align: 'right', color: Q.o, plate: true });
    label(c, on_ ? 'on: the gates open, the calcium runs out by itself' : t < 30 ? 'waiting for the action potential' : 'off: pumps carry the calcium back, and use ATP', W / 2, y2 + (p ? 58 : 70), { size: p ? 14.5 : 19, align: 'center', color: on_ ? Q.o : Q.a });
    part(ax, p ? 44 : 56, y2 + (p ? 104 : 120), W - 14, H - (p ? 50 : 58), 0, T, 0, 1.1); ax.frame({ grid: true, xticks: [0, 100, 200, 300], yticks: [0, .5, 1], xlabel: 'Time (ms)', yfmt: function (v) { return d0(v * 100); } }); label(c, 'force (%)', p ? 8 : 12, y2 + (p ? 86 : 100), { size: p ? 14 : 16, color: K.MUT }); var g = function (q) { return onoff(q, 30, 160); }; curve2(ax, g, 0, T, { color: tint(Q.a, .35), width: 4 }); if (t > 1) curve2(ax, g, 0, Math.min(T, t), { color: Q.a, width: 5 }); dot(c, ax.X(Math.min(T, t)), ax.Y(g(Math.min(T, t))), p ? 7 : 9, Q.a); label(c, '10 ms', ax.X(46), ax.Y(.25), { size: sz, color: Q.a, plate: true }); label(c, '40 ms', ax.X(212), ax.Y(.55), { size: sz, color: Q.a, plate: true });
  }, 2.6);
});
D.register('pull', function (node) {
  var b = fig(node, 660, 620, 430, 540, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? 30 : (s / 4.4 * 100) % 100, z = function (q) { return .5 - .5 * Math.cos(q / 100 * TAU); }, S = p ? 150 : 206, y = p ? 84 : 96; ax.clear(); var bx = [.20, .5, .82].map(function (q) { return q * W; }); c.save(); c.strokeStyle = light() ? '#475569' : '#94a3b8'; c.lineWidth = p ? 7 : 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, y); c.lineTo(W - 14, y); c.stroke(); c.restore(); pullUp(c, 0, bx[0], y, S, 'emma', .34); pullUp(c, 1, bx[2], y, S, 'emma', .34); pullUp(c, z(u), bx[1], y, S, 'emma'); label(c, '0%', bx[0], y + S * 2.18 + 8, { size: sz, align: 'center', color: K.MUT }); label(c, '50%', bx[2], y + S * 1.70 + 8, { size: sz, align: 'center', color: K.MUT }); label(c, d0(u) + '% of the cycle', bx[1], H - (p ? 16 : 20), { size: sz + 3, align: 'center', color: Q.a }); }, 1);
});

/* ============================================================
   THE CYCLE AS CURVES
   ============================================================ */
var T20 = vm(25, 75, 20, 2, true), A20 = vm(22, 66, 20, 2);
/* two curves of the cycle above each other, with the arm that makes them. q: xv, vf, real */
D.register('two', function (node, d) {
  var q = d.q, b = fig(node, 1180, 520, 430, 740), ax = b.ax, u = 40;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, x = vq(A20.x, u), sh = vq(A20.v, u) > .012 ? 1 : vq(A20.v, u) < -.012 ? -1 : 0; ax.clear(); armM(c, bendOf(x), p ? 130 : 170, p ? 122 : 236, p ? 310 : 540); label(c, sh > 0 ? 'Shortening' : sh < 0 ? 'Lengthening' : 'turning round', p ? 14 : 24, p ? 256 : 400, { size: sz + 5, color: sh > 0 ? Q.o : sh < 0 ? Q.x : K.MUT }); label(c, d0(u) + '% of the cycle', p ? 220 : 24, p ? 256 : 436, { size: sz, color: K.MUT });
    var x0 = p ? 50 : 520, x1 = W - 14, ks = q === 'xv' ? ['B', 'D'] : ['D', 'A'], y = p ? [308, 528] : [48, 296], h = p ? 154 : 176, S = { A: A20, T: q === 'xv' ? null : T20, x: 20, u: u }; ks.forEach(function (k, i) { panel(ax, k, x0, y[i], x1, y[i] + h, k === 'A' && q === 'vf' ? { T: T20, x: 20, u: u } : S, { p: p, xt: i ? null : null }); if (k !== 'A') [['Lengthening', 12.5, Q.x], ['Shortening', 50, Q.o], ['Lengthening', 100, Q.x]].forEach(function (r) { if (p && r[1] < 20) return; label(c, r[0], ax.X(r[1]), y[i] + (r[1] === 50 && k === 'D' || r[1] < 20 && k === 'B' ? h - 14 : 14), { size: p ? 14 : 16, align: 'center', color: r[2], plate: true }); }); });
    if (!p) label(c, 'Cycle %', x1, H - 14, { size: 16, align: 'right', color: K.MUT }); else label(c, 'Cycle %', x1, H - 14, { size: 14, align: 'right', color: K.MUT }); if (q === 'real') names(c, p ? x0 + 74 : 700, y[1] - (p ? 14 : 17), [['Theoretical Force', Q.t], ['Actual Force', Q.a]], p ? 14 : 17, p ? 14 : 30);
  }
  selfslide(node, b.ctl, 'The cycle', 125, 40, function (v) { return d0(v) + ' %'; }, function (v) { u = Math.max(0, Math.min(124.9, v)); draw(); }, function (z) { return Math.min(125, (z % 7.4) * 18.4); }); node._draw = draw; draw();
});
/* the loop, with the four corners of the cycle */
function tags(ax, R, p, sz, L) { var c = ax.c, K = C(); L.forEach(function (t) { var X = ax.X(vq(R.x, t[0])), Y = ax.Y(vq(R.F, t[0])); dot(c, X, Y, p ? 5 : 6, K.INK); label(c, t[0] + '%', X + t[1] * (p ? .72 : 1), Y + t[2] * (p ? .8 : 1), { size: sz, align: 'center', plate: true }); }); }
D.register('loop', function (node) {
  var b = fig(node, 1180, 520, 430, 760), ax = b.ax, u = 40;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, S = { A: A20, T: T20, x: 20, u: u }; ax.clear(); panel(ax, 'B', p ? 50 : 70, p ? 40 : 60, p ? W - 14 : 470, p ? 190 : 250, S, { p: p }); [25, 50, 75, 100].forEach(function (t) { dot(c, ax.X(t), ax.Y(vq(A20.x, t)), p ? 4 : 5, K.INK); }); label(c, 'Cycle %', p ? W - 14 : 470, p ? 226 : 290, { size: p ? 14 : 16, align: 'right', color: K.MUT }); if (!p) armM(c, bendOf(vq(A20.x, u)), 190, 426, 330);
    panel(ax, 'C', p ? 50 : 640, p ? 316 : 66, W - 14, H - (p ? 84 : 46), S, { p: p, w: p ? 4.4 : 6 }); tags(ax, A20, p, p ? 14 : 17, [[25, -34, -20], [50, 0, -26], [100, 0, -24]]); names(c, p ? 16 : 760, p ? 274 : 30 - 12, [['Theoretical Force', Q.t], ['Actual Force', Q.a]], sz, p ? 16 : 34); label(c, 'Actual Work ' + fmt(A20.W, 2) + ' Nm', (ax.X(-20) + ax.X(20)) / 2, ax.Y(440), { size: p ? 17 : 24, align: 'center', color: Q.a }); label(c, '20 mm, 24% L0,  2 Hz', (ax.X(-20) + ax.X(20)) / 2, ax.Y(440) + (p ? 24 : 32), { size: p ? 14 : 16, align: 'center', color: K.MUT }); if (p) label(c, 'Excursion (mm)', W - 14, H - 42, { size: 14, align: 'right', color: K.MUT });
  }
  selfslide(node, b.ctl, 'The cycle', 125, 40, function (v) { return d0(v) + ' %'; }, function (v) { u = Math.max(0, Math.min(124.9, v)); draw(); }, function (z) { return Math.min(125, (z % 7.4) * 18.4); }); node._draw = draw; draw();
});
D.register('loopcc', function (node) {
  var b = fig(node, 660, 640, 430, 540, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? 100 : Math.min(100, (s % 7) * 18), S = { A: A20, T: T20, x: 20, u: u }; ax.clear(); panel(ax, 'C', p ? 50 : 60, p ? 74 : 92, W - 14, H - (p ? 58 : 66), S, { p: p, w: p ? 5 : 7 }); names(c, p ? 16 : 16, p ? 22 : 26, [['Theoretical Force', Q.t], ['Actual Force', Q.a]], sz, 26); label(c, 'Excursion (mm)', W - 14, H - (p ? 16 : 20), { size: p ? 14 : 17, align: 'right', color: K.MUT }); [[0, 0, -30], [25, -40, -20], [50, 0, -30], [75, 44, -12]].forEach(function (t) { if (u + .1 >= t[0]) tags(ax, A20, p, p ? 15 : 19, [t]); }); var X = ax.X(0), Y = ax.Y(400); bow(c, X, Y, p ? 26 : 36, -2.4, 2.4, Q.a, p ? 5 : 7, true); dot(c, ax.X(vq(A20.x, u)), ax.Y(vq(A20.F, u)), p ? 8 : 10, Q.a);
  }, 5.5);
});
/* loops read off printed figures: length, force (or stress), and how many of the points belong to the switched-on part */
function sm(P) { var o = [], n = P.length, i, j; for (i = 0; i < n; i++) for (j = 0; j < 8; j++) { var a = P[(i - 1 + n) % n], b = P[i], e = P[(i + 1) % n], f = P[(i + 2) % n], t = j / 8, h = function (k) { return .5 * (2 * b[k] + (e[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * e[k] - f[k]) * t * t + (3 * b[k] - a[k] - 3 * e[k] + f[k]) * t * t * t); }; o.push([h(0), h(1)]); } return o; }
var RL = window.WL13.loops, RS = {}; Object.keys(RL).forEach(function (k) { RS[k] = sm(RL[k].p); });
function readLoop(ax, k, col, u, p, o) { o = o || {}; var R = RL[k], P = RS[k], n = P.length, a = Math.round((R.on - 1) * 8), i = Math.floor((u % 1) * n), c = ax.c; if (o.fill) { c.save(); c.fillStyle = tint(col, .13); c.beginPath(); P.forEach(function (q, j) { j ? c.lineTo(ax.X(q[0]), ax.Y(q[1])) : c.moveTo(ax.X(q[0]), ax.Y(q[1])); }); c.closePath(); c.fill(); c.restore(); } ax.poly(P.concat([P[0]]), { color: col, width: p ? 2.6 : 3.2 }); if (R.on) ax.poly(P.slice(0, a + 1), { color: col, width: p ? 6 : 8 }); dot(c, ax.X(P[i][0]), ax.Y(P[i][1]), p ? 6 : 8, col); }
D.register('bird', function (node) {
  var b = fig(node, 660, 640, 430, 620, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 18, u = still() ? .2 : s / 3.6 % 1; ax.clear(); [['Supra', 'level1', Q.t], ['Pect', 'level2', Q.a]].forEach(function (m, i) { ['level', 'ascent'].forEach(function (r, j) { var k = (j ? 'asc' : 'level') + (i + 1), w = (W - (p ? 24 : 30)) / 2, x0 = (p ? 40 : 56) + i * (w + (p ? 12 : 10)), y0 = (p ? 78 : 88) + j * (p ? 274 : 280); part(ax, x0, y0, x0 + w - (p ? 34 : 50), y0 + (p ? 192 : 186), -.32, .28, 0, i ? 52 : 155); ax.frame({ grid: true, xticks: [-.2, 0, .2], yticks: i ? [0, 20, 40] : [0, 50, 100, 150], xlabel: '', yfmt: d0, xfmt: function (v) { return num(v, 1); } }); readLoop(ax, k, m[2], u + i * .5, p, { fill: 1 }); label(c, m[0] + ', ' + r, x0 - (p ? 30 : 44), y0 - (p ? 34 : 40), { size: sz + 1, color: m[2] }); label(c, RL[k].t, x0 - (p ? 30 : 44), y0 - (p ? 14 : 16), { size: p ? 14 : 16, color: K.INK }); }); }); label(c, 'muscle stress (kPa) against length (L/Lr)', W / 2, H - (p ? 12 : 14), { size: p ? 14 : 16, align: 'center', color: K.MUT }); }, .7);
});

/* ============================================================
   THE PIGEON AND THE FROG
   Both animals are our own drawings (assets/pigeon.webp, assets/frog.webp: one cycle in 32 and 40 pictures). Their position
   comes from the loops: the wing is up where the pectoralis is longest, the ankle is stretched where the calf muscle is shortest.
   AN gives the place on each loop for 120 moments of the cycle, and how far the frog has swum.
   ============================================================ */
var AN = window.WL13.an;
function anq(k, u, tot) { var A = AN[k], f = ((u % 1) + 1) % 1 * 120, i = Math.floor(f), a = A[i], b = A[(i + 1) % 120]; if (i === 119) b += tot; return a + (b - a) * (f - i); }
var AIM = {}; function animal(c, f, n, w, h, u, x, y, W) { var im = AIM[f]; if (!im) { im = AIM[f] = new Image(); im.onload = function () { im.ok = 1; pdraw(); }; im.src = 'assets/' + f + '.webp?v=20261227f'; } if (!im.ok) return; var i = Math.floor((((u % 1) + 1) % 1) * n) % n; c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(im, i % 8 * w, Math.floor(i / 8) * h, w, h, x, y, W, W * h / w); c.restore(); }
/* a loop with the dot at the place z (counted in the points of the figure) */
function loopAt(ax, k, col, z, p) { var n = RL[k].p.length; readLoop(ax, k, col, ((z / n) % 1 + 1) % 1, p, { fill: 1 }); }
function forceAt(k, z) { var P = RS[k], n = P.length, y = P[Math.floor(((z / RL[k].p.length) % 1 + 1) % 1 * n) % n][1], m = 0; P.forEach(function (q) { m = Math.max(m, q[1]); }); return Math.max(0, y / m); }
var WD = .56; function wingAngle(u) { return (-34 + 96 * anq('wa', u, 0)) * DEG; }
/* the chest cut across at the shoulders, seen from the front. S pixels per centimetre, fp and fs how hard the two muscles pull */
function chest(c, x, y, S, th, fp, fs, p) {
  var K = C(), Q = WC(), bone = light() ? '#e9e1cd' : '#d9d0b8', be = light() ? '#9a8f76' : '#6f6650', rest = light() ? '#e3b7ae' : '#8a5a52', mixc = function (a, b, t) { var h = function (s, i) { return parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16); }; return '#' + [0, 1, 2].map(function (i) { return ('0' + Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16)).slice(-2); }).join(''); }, cp = mixc(rest, Q.a, fp), cs = mixc(light() ? '#b9c6d8' : '#51637d', Q.t, fs);
  c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
  [-1, 1].forEach(function (d) {
    c.save(); c.scale(d, 1); var X = function (a) { return a * S; }, Y = function (b) { return -b * S; }, M = function (a, b) { c.moveTo(X(a), Y(b)); }, Ln = function (a, b) { c.lineTo(X(a), Y(b)); }, Bz = function (a, b, e, f, g, h) { c.bezierCurveTo(X(a), Y(b), X(e), Y(f), X(g), Y(h)); };
    var s = [2.95, 2.75], u = [Math.cos(th), Math.sin(th)], n = [-u[1], u[0]], at = function (l, o) { return [s[0] + u[0] * l + n[0] * o, s[1] + u[1] * l + n[1] * o]; }, h1 = at(1.75, -.18), h2 = at(2.45, -.16), g = at(.95, .30), e = at(4.6, 0), w = at(9.4, -.4 + .5 * u[1]);
    /* the wing: feathers, then the bones */
    c.fillStyle = light() ? '#c7ced8' : '#46546b'; c.strokeStyle = light() ? '#8792a1' : '#8a97aa'; c.lineWidth = 1.4; c.beginPath(); var a1 = at(.6, .32), a2 = at(4.4, .42), a3 = at(4.4, -.34), a4 = at(.8, -.30); M(a1[0], a1[1]); Ln(a2[0], a2[1]); c.quadraticCurveTo(X((a2[0] + w[0]) / 2 + n[0] * .3), Y((a2[1] + w[1]) / 2 + n[1] * .3), X(w[0]), Y(w[1])); c.quadraticCurveTo(X((a3[0] + w[0]) / 2), Y((a3[1] + w[1]) / 2), X(a3[0]), Y(a3[1])); Ln(a4[0], a4[1]); c.closePath(); c.fill(); c.stroke();
    /* the outline of half the body */
    c.fillStyle = light() ? '#eef1f5' : '#2b3850'; c.beginPath(); M(0, 4.1); Bz(1.6, 4.2, 3.2, 3.8, 3.7, 2.7); Bz(4.7, 1.2, 4.6, -2.0, 2.9, -3.6); Bz(2.0, -4.5, .8, -4.75, 0, -4.8); c.closePath(); c.fill(); c.beginPath(); M(0, 4.1); Bz(1.6, 4.2, 3.0, 3.9, 3.5, 3.2); M(4.25, .9); Bz(4.6, -1.0, 4.2, -2.5, 2.9, -3.6); Bz(2.0, -4.5, .8, -4.75, 0, -4.8); c.stroke();
    /* the pectoralis: from the keel to the underside of the humerus */
    c.fillStyle = cp; c.strokeStyle = shade(cp, -.35); c.lineWidth = 1.5; var ex = 1 + .10 * fp, pe = function (f) { c.beginPath(); M(.16, -4.15); Bz(1.5 * ex, -4.2, 3.4 * ex, -3.0, 3.85 * ex, -.9); Bz(4.1, .4, h2[0] + .15, h2[1] - 1.3, h2[0], h2[1]); Ln(h1[0], h1[1]); Bz(h1[0] - .25, h1[1] - 1.2, 2.9, -.2, 2.35, -1.3); Bz(1.8, -2.3, .7, -2.9, .16, -3.0); c.closePath(); f(); }; pe(function () { c.fill(); }); c.save(); pe(function () { c.clip(); }); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1.1; for (var i = 1; i < 7; i++) { var t = i / 7; c.beginPath(); M(.16, -4.15 + 1.15 * t); Bz(1.5 - .8 * t, -4.2 + 1.3 * t, 3.5 - 1.6 * t, -3.0 + .8 * t, 3.75 - 1.3 * t, -.9 - .3 * t); Bz(3.95 - .8 * t, .4 - .6 * t, h2[0] - .1, h2[1] - 1.3, h2[0] + (h1[0] - h2[0]) * t, h2[1] + (h1[1] - h2[1]) * t); c.stroke(); } c.restore(); pe(function () { c.stroke(); });
    /* the bones: shoulder girdle and breastbone */
    c.fillStyle = bone; c.strokeStyle = be; c.lineWidth = 1.4; c.beginPath(); M(0, -.35); Ln(1.2, -.15); Ln(2.55, 2.35); Ln(2.95, 2.25); Ln(1.75, -.45); Ln(.25, -.85); Ln(.16, -4.2); Ln(0, -4.3); c.closePath(); c.fill(); c.stroke();
    /* the supracoracoideus: beside the keel, its tendon runs up and over the shoulder to the top of the humerus */
    var up = fs, J = [1.62, .25 - .55 * (.5 - .5 * Math.sin(th)) + .15]; c.strokeStyle = light() ? '#fff' : '#e6edf7'; c.lineWidth = S * .30; var td = function () { c.beginPath(); M(J[0], J[1] - .25); Bz(2.0, 1.2, 2.25, 2.3, 2.42, 3.0); Bz(2.55, 3.45, 2.95, 3.35, g[0], g[1]); }; td(); c.strokeStyle = be; c.lineWidth = S * .30 + 2; c.globalCompositeOperation = 'source-over'; td(); c.stroke(); c.strokeStyle = '#f2ecdc'; c.lineWidth = S * .24; td(); c.stroke();
    c.fillStyle = cs; c.strokeStyle = shade(cs, -.35); c.lineWidth = 1.5; c.beginPath(); M(.22, -2.75); Bz(.9 + .25 * up, -2.9, 1.75 + .30 * up, -1.6, J[0] + .18, J[1]); Ln(J[0] - .18, J[1] - .02); Bz(1.15, -.55, .5, -.75, .22, -.85); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1.1; for (i = 1; i < 4; i++) { c.beginPath(); M(.24, -2.75 + i * .47); Bz(.8, -2.5 + i * .4, 1.3, -1.5 + i * .2, J[0], J[1]); c.stroke(); }
    /* the humerus on its joint */
    c.strokeStyle = be; c.lineWidth = S * .50 + 2; c.beginPath(); M(s[0], s[1]); Ln(e[0], e[1]); c.stroke(); c.strokeStyle = bone; c.lineWidth = S * .50; c.stroke(); c.fillStyle = bone; c.strokeStyle = be; c.lineWidth = 1.4; c.beginPath(); c.arc(X(s[0]), Y(s[1]), S * .42, 0, 7); c.fill(); c.stroke(); c.restore();
  }); c.restore();
}
function sky(c, x, y, w, h) { var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, light() ? '#d5e6f4' : '#1d3554'); g.addColorStop(1, light() ? '#f3f8fc' : '#2a4568'); c.save(); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.restore(); }
D.register('birdfly', function (node) {
  var b = fig(node, 1180, 500, 430, 1000), ax = b.ax, u = .22;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, v = u % 1, dn = v < AN.ud, zp = anq('level2', v, RL.level2.p.length), zs = anq('level1', v, RL.level1.p.length), fp = forceAt('level2', zp), fs = forceAt('level1', zs), bx = p ? 0 : 0, by = p ? 0 : 0, bw = p ? W : 420, bh = p ? 330 : H; ax.clear();
    sky(c, bx, by, bw, bh); c.save(); c.beginPath(); c.roundRect(bx, by, bw, bh, 12); c.clip(); animal(c, 'pigeon', 32, 640, 540, anq('bs', v, 1), p ? 0 : -38, p ? -2 : 58, p ? 430 : 496); c.restore(); label(c, dn ? 'downstroke' : 'upstroke', bx + 16, by + 26, { size: sz + 6, color: dn ? Q.a : Q.t }); label(c, dn ? 'the pectoralis shortens' : 'the supracoracoideus shortens', bx + 16, by + (p ? 52 : 56), { size: sz - 2, color: K.INK });
    var cx = p ? W / 2 : 615, cy = p ? 536 : 276, S = p ? 19 : 21; label(c, 'across the chest, from the front', cx, p ? 356 : 20, { size: p ? 15 : 17, align: 'center', color: K.MUT }); c.save(); c.beginPath(); c.rect(p ? 0 : 428, p ? 366 : 34, p ? W : 374, p ? 300 : H - 34); c.clip(); chest(c, cx, cy, S, wingAngle(v), fp, fs, p); c.restore();
    label(c, 'pectoralis', cx, cy + S * 5.7, { size: sz, align: 'center', color: Q.a }); label(c, 'supracoracoideus', cx, cy + S * (p ? 6.9 : 7.0), { size: sz, align: 'center', color: Q.t });
    [['level2', Q.a, 'Pect, level', zp, 52, [0, 20, 40]], ['level1', Q.t, 'Supra, level', zs, 155, [0, 50, 100, 150]]].forEach(function (r, i) { var x0 = p ? 40 + i * 216 : 866, x1 = p ? x0 + 166 : W - 14, y0 = p ? 762 : 48 + i * 232, y1 = p ? H - 40 : y0 + 164; part(ax, x0, y0, x1, y1, -.32, .28, 0, r[4]); ax.frame({ grid: true, xticks: [-.2, 0, .2], yticks: r[5], xlabel: '', yfmt: d0, xfmt: function (v) { return num(v, 1); } }); loopAt(ax, r[0], r[1], r[3], p); if (!p) updown(ax, r[0], p); label(c, r[2], x0 - (p ? 32 : 46), y0 - (p ? 40 : 20), { size: sz - 1, color: r[1] }); label(c, p ? 'stress (kPa)' : 'stress (kPa) against length', p ? x0 - 32 : W - 14, y0 - (p ? 18 : 20), { size: p ? 14 : 15, color: K.MUT, align: p ? 'left' : 'right' }); });
    if (p) label(c, 'against length (L/Lr)', W - 8, H - 8, { size: 14, color: K.MUT, align: 'right' });
  }
  selfslide(node, b.ctl, 'One wing beat', 100, 22, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (z) { return z / 2.6 % 1 * 100; }); node._draw = draw; draw();
});
D.register('frogswim', function (node) {
  var b = fig(node, 1180, 500, 430, 860), ax = b.ax, u = .17, B = [], i; for (i = 0; i < 46; i++) B.push([(i * 321.4) % 520, (i * 54.13 + 31) % 100, 1 + (i * 7 % 5) * .55]);
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, v = u % 1, z = anq('frog', v, 35), fs = anq('fs', v, 1), ph = fs < .055 || fs > .95 ? 0 : fs < .33 ? 1 : fs < .52 ? 2 : 3, w = p ? W : 700, h = p ? 350 : H, k = p ? 1 : 1.5, sw = anq('swim', v, 1) * 520, g = c.createLinearGradient(0, 0, 0, h); ax.clear();
    g.addColorStop(0, light() ? '#b9d9e6' : '#17435a'); g.addColorStop(1, light() ? '#8fc0d3' : '#0f3247'); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 12); c.clip(); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = light() ? 'rgba(255,255,255,.75)' : 'rgba(190,225,240,.45)'; c.lineCap = 'round'; var sp = AN.v[Math.floor(v * 120) % 120]; [0, 1].forEach(function (r) { B.forEach(function (q) { var x = ((q[0] - sw) % 520 + 520) % 520 + r * 520, y = q[1] / 100 * h; if (x * 1 > w + 30) return; c.lineWidth = q[2] * (p ? .8 : 1.1); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3 + 26 * sp * (q[2] / 3), y); c.stroke(); }); });
    var fw = p ? 408 : 584; animal(c, 'frog', 40, 780, 570, fs, p ? 4 : 48, p ? 50 : 72, fw); c.restore();
    var N = ['the legs are folded', 'the kick', 'the glide', 'the legs fold again'], T = ['the calf muscle is long, its force starts to rise', 'the calf muscle shortens and pushes the feet back', 'the calf muscle is short and lets go', 'the calf muscle is stretched, almost without force']; label(c, N[ph], p ? 12 : 18, p ? 22 : 30, { size: sz + 6, color: light() ? '#7a2408' : '#ffb08a' }); label(c, T[ph], p ? 12 : 18, p ? 48 : 60, { size: p ? 15 : 18, color: light() ? '#0f2f3d' : '#e6f3f8' });
    part(ax, p ? 40 : 780, p ? 440 : 78, W - 14, H - (p ? 60 : 62), 27.6, 33, -1, 8); ax.frame({ grid: true, zero: true, xticks: [28, 29, 30, 31, 32], yticks: [0, 2, 4, 6], xlabel: '', yfmt: d0, xfmt: d0 }); label(c, 'Muscle length (mm)', W - 14, H - (p ? 16 : 14), { size: p ? 15 : 17, align: 'right', color: K.MUT }); label(c, 'a frog that swims', p ? 8 : 736, p ? 382 : 22, { size: sz + 3 }); label(c, 'muscle force (N)', p ? 8 : 736, p ? 410 : 52, { size: p ? 15 : 17, color: K.MUT }); loopAt(ax, 'frog', Q.o, z, p); label(c, RL.frog.t, ax.X(30.1), ax.Y(2.6), { size: sz + 1, align: 'center', color: Q.o });
  }
  selfslide(node, b.ctl, 'One kick', 100, 17, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (z) { return z / 4.6 % 1 * 100; }); node._draw = draw; draw();
});
/* ---------------- the recordings behind the loops -----------------------------
   Read off the printed figures of the two papers (WL13.rec): FLY a pigeon that takes off, flies and lands (time in s, strain,
   stress in kPa), KICKS five kicks of a frog and KICK one of them (force and length with the scale bars of the figure),
   the EMG as the time and the height of every burst; the spikes inside a burst are drawn, not recorded. w and s give the picture. */
function rnd(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
function sat(A, t0, dt, t) { var f = Math.max(0, Math.min(A.length - 1.001, (t - t0) / dt)), i = Math.floor(f); return A[i] + (A[i + 1] - A[i]) * (f - i); }
function cyc(A, t0, dt, t) { return A[Math.max(0, Math.min(A.length - 1, Math.round((t - t0) / dt)))]; }
/* the spikes between a and b seconds: X the place of a time, y the base line, k pixels per unit, up and dn the height at a time */
function spikes(c, X, a, b, y, k, up, dn, col, w, st) { var x0 = X(a), x1 = X(b), n = Math.round((x1 - x0) / (st || 1.7)), i, t; c.save(); c.strokeStyle = col; c.lineWidth = w || 1.1; c.lineJoin = 'round'; c.beginPath(); for (i = 0; i <= n; i++) { t = a + (b - a) * i / n; c.lineTo(x0 + (x1 - x0) * i / n, i % 2 ? y - k * up(t) * (.25 + .75 * rnd(i + a * 91)) : y + k * dn(t) * (.25 + .75 * rnd(i + 7 + a * 53))); } c.stroke(); c.restore(); }
function burst(E) { return function (t) { var h = .008, i; for (i = 0; i < E.length; i++) if (t > E[i][0] - .004 && t < E[i][1] + .004) { var u = (t - E[i][0] + .004) / (E[i][1] - E[i][0] + .008); h = Math.max(h, E[i][2] * Math.pow(Math.sin(Math.PI * u), .55)); } return h; }; }
function curveT(ax, A, t0, dt, a, b, col, w, m) { var L = [], i; for (i = Math.max(0, Math.ceil((a - t0) / dt)); i < A.length && t0 + i * dt <= b; i++) L.push([(t0 + i * dt) * (m || 1), A[i]]); L.push([Math.min(b, t0 + (A.length - 1) * dt) * (m || 1), sat(A, t0, dt, b)]); if (L.length > 1) ax.poly(L, { color: col, width: w }); }
/* a curve that is pale until the time gets there */
function grow(ax, A, t0, dt, a, b, t, col, w, m) { curveT(ax, A, t0, dt, a, b, tint(col, .30), w * .8, m); if (t > a) curveT(ax, A, t0, dt, a, Math.min(t, b), col, w, m); dot(ax.c, ax.X(t * (m || 1)), ax.Y(sat(A, t0, dt, t)), w > 3 ? 6 : 5, col); }
function water(c, x, y, w, h, off, sp, B, k) { var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, light() ? '#b9d9e6' : '#17435a'); g.addColorStop(1, light() ? '#8fc0d3' : '#0f3247'); c.fillStyle = g; c.fillRect(x, y, w, h); c.strokeStyle = light() ? 'rgba(255,255,255,.75)' : 'rgba(190,225,240,.45)'; c.lineCap = 'round'; [0, 1, 2].forEach(function (r) { B.forEach(function (q) { var X = ((q[0] - off) % 520 + 520) % 520 + r * 520; if (X > w + 30) return; c.lineWidth = q[2] * k; c.beginPath(); c.moveTo(x + X, y + q[1] / 100 * h); c.lineTo(x + X + 3 + 26 * sp * (q[2] / 3), y + q[1] / 100 * h); c.stroke(); }); }); }
function flakes() { var B = [], i; for (i = 0; i < 46; i++) B.push([(i * 321.4) % 520, (i * 54.13 + 31) % 100, 1 + (i * 7 % 5) * .55]); return B; }
function tri(c, x, y, up, col, s) { c.save(); c.fillStyle = col; c.strokeStyle = C().PLATE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - s, y + (up ? s * .8 : -s * .8)); c.lineTo(x + s, y + (up ? s * .8 : -s * .8)); c.lineTo(x, y + (up ? -s : s)); c.closePath(); c.fill(); c.stroke(); c.restore(); }
/* where the wing starts to go up and to go down, as in the printed loops of the level flight */
function updown(ax, k, p) { var U = k === 'level1' ? [[.129, 32, 1, 1], [-.238, 21, 0, 0]] : [[-.149, 6.5, 1, 0], [.245, 17, 0, 0]], K = C(); U.forEach(function (q) { var x = ax.X(q[0]), y = ax.Y(q[1]), sd = k === 'level1' && !q[3]; tri(ax.c, x, y, q[2], K.INK, p ? 6 : 7.5); label(ax.c, q[2] ? 'Up' : 'Down', x + (q[3] ? 12 : sd ? -4 : -12), y + (sd ? -30 : 0), { size: 16, align: q[3] ? 'left' : sd ? 'center' : 'right', color: K.INK }); }); }
var REC = window.WL13.rec, FLY = REC.FLY, KIX = REC.KICKS, KIC = REC.KICK; ['fg', 'fy', 'fr'].forEach(function (k) { var A = REC.LOOPS[k], o = [], i; for (i = 0; i < A.length; i += 2) o.push([A[i], A[i + 1]]); RS[k] = o; });

/* the whole flight: strain with EMG, and stress, of both muscles */
D.register('flight', function (node) {
  var b = fig(node, 1180, 560, 430, 1080), ax = b.ax, t = .86, T1 = 2.56, e1 = burst(FLY.e1), e2 = burst(FLY.e2);
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 17, fly = t > FLY.fly[0] && t < FLY.fly[1], ph = cyc(FLY.w, FLY.t0, FLY.dt, t), dn = ph < WD, sw = p ? W : 356, sh = p ? 296 : H; ax.clear();
    sky(c, 0, 0, sw, sh); c.save(); c.beginPath(); c.roundRect(0, 0, sw, sh, 12); c.clip(); c.globalAlpha = fly ? 1 : .32; animal(c, 'pigeon', 32, 640, 540, ph, p ? 20 : -20, p ? -8 : 110, p ? 390 : 396); c.restore();
    var n = FLY.e2.filter(function (q) { return t >= q[0]; }).length; label(c, fly ? (dn ? 'downstroke' : 'upstroke') : 'no wing beat', 16, p ? 24 : 28, { size: sz + 6, color: fly ? (dn ? Q.a : Q.t) : K.MUT }); label(c, fly ? 'wing beat ' + Math.max(1, n) + ' of 12' : 'the wings are still', 16, p ? 50 : 58, { size: sz, color: K.INK });
    var x0 = p ? 50 : 430, x1 = W - 14, y = p ? 352 : 34, g = p ? 176 : 131, R = [['supracoracoideus: strain and EMG', 's1', -.30, .24, [-.2, 0, .2], Q.t, e1, -.075, .49], ['supracoracoideus: stress (kPa)', 'f1', -45, 165, [0, 100], Q.t], ['pectoralis: strain and EMG', 's2', -.22, .34, [-.2, 0, .2], Q.a, e2, .068, .49], ['pectoralis: stress (kPa)', 'f2', -6, 60, [0, 25, 50], Q.a]];
    R.forEach(function (r, i) { var y0 = y + i * g, y1 = y0 + g - (p ? 40 : 34); part(ax, x0, y0, x1, y1, 0, 2.6, r[2], r[3]); c.save(); c.fillStyle = tint(K.MUT, light() ? .18 : .26); c.fillRect(ax.X(FLY.beat[0]), y0, ax.X(FLY.beat[1]) - ax.X(FLY.beat[0]), y1 - y0); c.restore(); ax.frame({ grid: true, zero: r[2] < -.1, xticks: i === 3 ? (p ? [0, 1, 2] : [0, .5, 1, 1.5, 2]) : [], yticks: r[4], xlabel: '', yfmt: function (v) { return Math.abs(v) < 1 && v ? num(v, 1) : num(v, 0); }, xfmt: function (v) { return v.toFixed(1); } });
      if (r[6]) spikes(c, function (q) { return ax.X(q); }, .03, 2.56, ax.Y(r[7]), (y1 - y0) / (r[3] - r[2]) * r[8], r[6], r[6], tint(K.INK, light() ? .55 : .62), 1, 1.05); line(c, [[ax.X(t), y0], [ax.X(t), y1]], K.MUT, 1.4); grow(ax, FLY[r[1]], FLY.t0, FLY.dt, FLY.t0, T1, t, r[5], p ? 2.2 : 2.8); label(c, r[0], x0, y0 - (p ? 13 : 12), { size: sz - 1, color: r[5] }); });
    label(c, 'Time (s)', x1, H - (p ? 8 : 6), { size: sz - 1, align: 'right', color: K.MUT }); if (!p) label(c, 'grey: the wing beat of the next slide', x1, y - 12, { size: 15, align: 'right', color: K.MUT });
  }
  selfslide(node, b.ctl, 'Time', 256, 86, function (v) { return (v / 100).toFixed(2) + ' s'; }, function (v) { t = Math.max(.03, v / 100); draw(); }, function (z) { return Math.min(256, z % 11.5 / 10.6 * 256); }); node._draw = draw; draw();
});
/* one wing beat of it, enlarged */
D.register('beat', function (node) {
  var b = fig(node, 1180, 560, 430, 1092), ax = b.ax, u = .22, TB = FLY.beat[1] - FLY.beat[0], a = FLY.beat[0], ms = 1000;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, v = Math.min(.9999, u), t = a + v * TB, dn = v < AN.ud, sw = p ? W : 400, sh = p ? 332 : H, B1 = burst(FLY.e1), B2 = burst(FLY.e2), on1 = B1(t) > .06, on2 = B2(t) > .06; ax.clear();
    sky(c, 0, 0, sw, sh); c.save(); c.beginPath(); c.roundRect(0, 0, sw, sh, 12); c.clip(); animal(c, 'pigeon', 32, 640, 540, anq('bs', v, 1), p ? 16 : -34, p ? 40 : 88, p ? 398 : 470); c.restore(); label(c, dn ? 'downstroke' : 'upstroke', 16, p ? 24 : 30, { size: sz + 6, color: dn ? Q.a : Q.t });
    label(c, on2 ? 'the pectoralis is switched on' : on1 ? 'the supracoracoideus is switched on' : 'both muscles are switched off', 16, p ? 50 : 62, { size: sz - 1, color: K.INK });
    var x0 = p ? 50 : 486, x1 = W - 14, tm = TB * ms, LB = [], R = [[p ? 'strain' : 'length: strain', -.27, .32, [-.2, 0, .2], [['s1', Q.t], ['s2', Q.a]], p ? 150 : 128], ['supracoracoideus: stress (kPa)', -35, 160, [0, 100], [['f1', Q.t]], p ? 120 : 86], ['pectoralis: stress (kPa)', -4, 58, [0, 25, 50], [['f2', Q.a]], p ? 120 : 86]], y = p ? 404 : 52;
    var X = function (z) { return x0 + (x1 - x0) * z; }, ytop = y, ybot = H - (p ? 46 : 40); [[0, AN.ud, Q.a, 'downstroke'], [AN.ud, 1, Q.t, 'upstroke']].forEach(function (r) { c.save(); c.fillStyle = tint(r[2], light() ? .07 : .12); c.fillRect(X(r[0]), ytop - 4, X(r[1]) - X(r[0]), ybot - ytop + 4); c.restore(); label(c, r[3], X((r[0] + r[1]) / 2), ytop - (p ? 40 : 38), { size: sz, align: 'center', color: r[2] }); });
    R.forEach(function (r, i) { part(ax, x0, y, x1, y + r[5], 0, tm, r[1], r[2]); ax.frame({ grid: true, zero: true, xticks: [], yticks: r[3], xlabel: '', yfmt: function (v) { return Math.abs(v) < 1 && v ? num(v, 1) : num(v, 0); } }); r[4].forEach(function (q) { var A = FLY[q[0]]; ax.poly(Array.from({ length: 61 }, function (_, j) { return [tm * j / 60, sat(A, FLY.t0, FLY.dt, a + TB * j / 60)]; }), { color: q[1], width: p ? 3 : 4 }); dot(c, ax.X(tm * v), ax.Y(sat(A, FLY.t0, FLY.dt, t)), p ? 6 : 7, q[1]); }); LB.push([r[0], y - 13, i === 1 ? Q.t : i === 2 ? Q.a : K.MUT]); y += r[5] + (p ? 34 : 32); });
    label(c, 'EMG', x0, y - 10, { size: sz - 2, color: K.MUT }); [[B1, Q.t], [B2, Q.a]].forEach(function (r, i) { spikes(c, function (q) { return X((q - a) / TB); }, a, a + TB, y + (p ? 18 : 16) + i * (p ? 38 : 34), p ? 56 : 52, r[0], r[0], r[1], 1.5); });
    line(c, [[X(v), ytop - 4], [X(v), ybot]], K.INK, 1.6); LB.forEach(function (q) { label(c, q[0], x0, q[1], { size: sz - 2, color: q[2], plate: true }); }); [0, 25, 50, 75, 100].forEach(function (q) { label(c, d0(q), X(q / tm), ybot + 14, { size: p ? 14 : 15, align: 'center', color: K.MUT }); }); label(c, p ? 'ms' : 'Time (ms)', x1, ybot + (p ? 34 : 32), { size: sz - 2, align: 'right', color: K.MUT });
    label(c, 'supracoracoideus', X(.5), (p ? 404 : 52) - 13, { size: p ? 14 : 15, align: 'right', color: Q.t }); label(c, 'pectoralis', X(.53), (p ? 404 : 52) - 13, { size: p ? 14 : 15, color: Q.a });
  }
  selfslide(node, b.ctl, 'One wing beat', 100, 22, function (v) { return d0(v) + ' %'; }, function (v) { u = v / 100; draw(); }, function (z) { return z / 3.4 % 1 * 100; }); node._draw = draw; draw();
});
/* the four kicks have the colours of the printed figure: green, yellow, blue, red */
function kcol() { var K = C(), Q = WC(); return [Q.o, light() ? '#b8860b' : '#facc15', Q.t, Q.a]; }
function bars(c, x, y, s, k, sz) { var K = C(); line(c, [[x, y], [x, y - k]], K.INK, 3); label(c, s, x + 8, y - k / 2, { size: sz, color: K.INK }); }
var SWIM = (function () { var o = [0], v = .35, i, F = KIX.f; for (i = 1; i < F.length; i++) { v += (Math.max(0, F[i] - 1.2) * 2.2 - v * v * 1.6) * KIX.dt * 4.5; o.push(o[i - 1] + v); } var e = o[o.length - 1]; return o.map(function (q) { return q / e; }); })();
D.register('kicks', function (node) {
  var b = fig(node, 1180, 540, 430, 940), ax = b.ax, t = .60, B = flakes(), TE = (KIX.f.length - 1) * KIX.dt;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, s = cyc(KIX.s, 0, KIX.dt, t), w = p ? W : 440, h = p ? 300 : H, sp = Math.min(1, (sat(SWIM, 0, 1, t / KIX.dt + 3) - sat(SWIM, 0, 1, Math.max(0, t / KIX.dt - 3))) * 38), col = kcol(); ax.clear();
    c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 12); c.clip(); water(c, 0, 0, w, h, sat(SWIM, 0, 1, t / KIX.dt) * 2100, sp, B, p ? .8 : 1); animal(c, 'frog', 40, 780, 570, s, p ? 22 : 8, p ? 20 : 116, p ? 380 : 424); c.restore(); var n = ext5(t); label(c, 'kick ' + n + ' of 5', 16, p ? 24 : 30, { size: sz + 5, color: light() ? '#7a2408' : '#ffb08a' });
    var x0 = p ? 14 : 500, x1 = W - (p ? 62 : 82), R = [['force', 'f', -.6, 7.4, K.INK, p ? 170 : 170], ['length', 'l', -4.4, 2.0, Q.x, p ? 170 : 150]], y = p ? 344 : 34;
    R.forEach(function (r, i) { part(ax, x0, y, x1, y + r[5], 0, TE, r[2], r[3]); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.MUT, 1.6, [9, 7]); label(c, i ? 'muscle length' : 'muscle force', x0, y - 14, { size: sz, color: r[4] }); if (!i) KIX.bar.forEach(function (q, j) { line(c, [[ax.X(q[0]), y + r[5] + 9], [ax.X(q[1]), y + r[5] + 9]], col[j], 6); }); line(c, [[ax.X(t), y], [ax.X(t), y + r[5]]], K.MUT, 1.4); grow(ax, KIX[r[1]], 0, KIX.dt, 0, TE, t, r[4], p ? 2.8 : 3.6); bars(c, x1 + (p ? 10 : 16), ax.Y(i ? -2 : 0), i ? '2 mm' : '2 N', ax.Y(0) - ax.Y(2), p ? 14 : 16); y += r[5] + (p ? 54 : 48); });
    var ye = y + (p ? 44 : 46), k = p ? 42 : 46; label(c, 'EMG', x0, y - 14, { size: sz, color: K.MUT }); part(ax, x0, y, x1, ye, 0, TE, 0, 1); spikes(c, function (q) { return ax.X(q); }, 0, TE, ye, k, function (q) { return sat(KIX.u, 0, KIX.dt, q); }, function (q) { return sat(KIX.d, 0, KIX.dt, q); }, tint(K.INK, .62), 1.2); line(c, [[ax.X(t), y], [ax.X(t), ye + 20]], K.MUT, 1.4); line(c, [[x0, H - (p ? 16 : 18)], [ax.X(.2), H - (p ? 16 : 18)]], K.INK, 3); label(c, '0.2 s', ax.X(.2) + 10, H - (p ? 16 : 18), { size: p ? 14 : 16 });
  }
  function ext5(t) { var A = [.07, .33, .60, .89, 1.17], n = 1; A.forEach(function (q, i) { if (t > q - .07) n = i + 1; }); return n; }
  selfslide(node, b.ctl, 'Time', 138, 60, function (v) { return (v / 100).toFixed(2) + ' s'; }, function (v) { t = v / 100; draw(); }, function (z) { return Math.min(138, z % 10.4 / 9.6 * 138); }); node._draw = draw; draw();
});
/* one kick with the five moments of the printed figure */
var FIVE = [['the legs are folded', 'long, switched on'], ['the kick', 'the force is highest'], ['the glide', 'short, force fades'], ['the legs fold', 'is being stretched'], ['ready again', 'long, switched on']];
D.register('five5', function (node) {
  var b = fig(node, 1180, 580, 430, 1040), ax = b.ax, t = .063, B = flakes(), a = KIC.t0, z = .31;
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, now = 0, d = 9, P = KIC.pos, i; ax.clear(); P.forEach(function (q, i) { if (Math.abs(q - t) < d) { d = Math.abs(q - t); now = i; } });
    var cw = p ? W / 2 : W / 5, S = [], hh = p ? 122 : 150, x0 = p ? 14 : 150, x1 = W - (p ? 62 : 150), yt = p ? 552 : 300, X = function (q) { return x0 + (x1 - x0) * (q - a) / (z - a); };
    P.forEach(function (q, i) { var cx = p ? (i % 2) * cw + (i === 4 ? cw / 2 : 0) : i * cw, cy = p ? Math.floor(i / 2) * 172 : 0, on_ = i === now; S.push([cx + cw / 2, cy + hh + (p ? 48 : 52)]); c.save(); c.beginPath(); c.roundRect(cx + 4, cy, cw - 8, hh, 10); c.clip(); c.globalAlpha = on_ ? 1 : .5; water(c, cx + 4, cy, cw - 8, hh, i * 90, .25, B, .6); animal(c, 'frog', 40, 780, 570, KIC.s[i], cx + 6, cy + (p ? -12 : -9), cw - 12); c.restore(); if (on_) { c.save(); c.strokeStyle = K.ACC; c.lineWidth = 3; c.beginPath(); c.roundRect(cx + 4, cy, cw - 8, hh, 10); c.stroke(); c.restore(); } label(c, String(i + 1), cx + 16, cy + 18, { size: sz + 3, plate: on_, color: on_ ? K.ACC : light() ? '#0f2f3d' : '#e6f3f8' }); label(c, FIVE[i][0], cx + cw / 2, cy + hh + 16, { size: p ? 15 : 17, align: 'center', color: on_ ? K.INK : K.MUT }); label(c, FIVE[i][1], cx + cw / 2, cy + hh + (p ? 35 : 38), { size: p ? 14 : 15, align: 'center', color: on_ ? K.ACC : K.MUT }); });
    var y = yt, R = [['muscle force', 'f', -.4, 6.8, K.INK, p ? 170 : 104, 'force'], ['muscle length', 'l', -4, 1.8, Q.x, p ? 150 : 92, 'length']];
    P.forEach(function (q, i) { var on_ = i === now, col = on_ ? K.ACC : K.MUT; if (!p) line(c, [[S[i][0], S[i][1]], [X(q), yt - 24]], col, on_ ? 2.2 : 1.5, [3, 5]); line(c, [[X(q), yt - (p ? 14 : 24)], [X(q), H - (p ? 34 : 26)]], col, on_ ? 2.2 : 1.5, [3, 5]); if (p) label(c, String(i + 1), X(q), yt - 24, { size: 17, align: 'center', color: col }); });
    R.forEach(function (r, i) { part(ax, x0, y, x1, y + r[5], a, z, r[2], r[3]); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.MUT, 1.6, [9, 7]); label(c, p ? r[0] : r[6], p ? x0 : x0 - 12, p ? y + (i ? r[5] - 8 : 4) : ax.Y(0), { size: sz, color: r[4], align: p ? 'left' : 'right', plate: p }); grow(ax, KIC[r[1]], a, KIC.dt, a, z, t, r[4], p ? 3.2 : 4); bars(c, x1 + (p ? 10 : 18), ax.Y(i ? -2 : 0), i ? '2 mm' : '2 N', ax.Y(0) - ax.Y(2), p ? 14 : 16); y += r[5] + (p ? 24 : 12); });
    var ye = y + (p ? 44 : 34), k = p ? 44 : 34, eu = function (q) { return sat(KIC.u, KIC.et[0], KIC.et[1], q); }, ed = function (q) { return sat(KIC.d, KIC.et[0], KIC.et[1], q); }; label(c, 'EMG', p ? x0 : x0 - 12, p ? y - 2 : ye, { size: sz, color: K.MUT, align: p ? 'left' : 'right' }); spikes(c, X, a, z, ye, k, eu, ed, tint(K.INK, .62), 1.3); line(c, [[X(t), yt], [X(t), ye + 18]], K.INK, 1.6); line(c, [[X(0), H - 12], [X(.1), H - 12]], K.INK, 3); label(c, '0.1 s', X(.1) + 10, H - 12, { size: p ? 14 : 16 });
  }
  selfslide(node, b.ctl, 'One kick', 100, 21, function (v) { return d0(v) + ' %'; }, function (v) { t = v / 100 * KIC.T; draw(); }, function (q) { return Math.min(100, q % 7.4 / 6.6 * 100); }); node._draw = draw; draw();
});
/* four kicks in a row and the loop of each of them */
D.register('four4', function (node) {
  var b = fig(node, 1180, 540, 430, 960), ax = b.ax, t = 1.09, KS = ['fg', 'fy', 'frog', 'fr'], TX = ['23.2 W/kg', '22.7 W/kg', '22.1 W/kg', '20.7 W/kg'];
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, col = kcol(), TE = 1.13, now = -1, i; ax.clear(); KIX.bar.forEach(function (q, j) { if (t >= q[0]) now = j; });
    var x0 = p ? 14 : 16, x1 = p ? W - 62 : 536, y = p ? 34 : 60; [['muscle force', 'f', -.6, 7.4, 180], ['muscle length', 'l', -4.4, 2.0, 170]].forEach(function (r, i) { part(ax, x0, y, x1, y + r[4], 0, TE, r[2], r[3]); line(c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.MUT, 1.4, [9, 7]); label(c, r[0], x0, y - 16, { size: sz, color: K.INK }); KIX.bar.forEach(function (q, j) { curveT(ax, KIX[r[1]], 0, KIX.dt, q[0], q[1], tint(col[j], .30), p ? 3 : 4); if (t > q[0]) curveT(ax, KIX[r[1]], 0, KIX.dt, q[0], Math.min(t, q[1]), col[j], p ? 3 : 4); if (!i) line(c, [[ax.X(q[0]), y + r[4] + 10], [ax.X(q[1]), y + r[4] + 10]], j <= now ? col[j] : tint(col[j], .35), 6); }); if (now >= 0) dot(c, ax.X(t), ax.Y(sat(KIX[r[1]], 0, KIX.dt, t)), 7, col[now]); bars(c, x1 + (p ? 10 : 14), ax.Y(i ? -2 : 0), i ? '2 mm' : '2 N', ax.Y(0) - ax.Y(2), p ? 14 : 16); y += r[4] + (p ? 54 : 58); });
    line(c, [[x0, y - 26], [x0 + (x1 - x0) * .2 / TE, y - 26]], K.INK, 3); label(c, '0.2 s', x0 + (x1 - x0) * .2 / TE + 10, y - 26, { size: p ? 14 : 16 });
    part(ax, p ? 40 : 690, p ? 556 : 60, W - 14, H - (p ? 50 : 56), 27, 33, -1, 8); ax.frame({ grid: true, zero: true, xticks: [28, 29, 30, 31, 32], yticks: [0, 2, 4, 6], xlabel: '', yfmt: d0, xfmt: d0 }); label(c, 'muscle force (N)', p ? 8 : 650, p ? 530 : 30, { size: sz, color: K.MUT }); label(c, 'Muscle length (mm)', W - 14, H - 12, { size: p ? 15 : 17, align: 'right', color: K.MUT });
    KS.forEach(function (k, j) { var P = k === 'frog' ? RS.frog.slice(0, 273) : RS[k], q = KIX.bar[j], f = Math.max(0, Math.min(1, (t - q[0]) / (q[1] - q[0]))), zz = KIX.z[j], g = f * (zz.length - 1), i = Math.min(zz.length - 2, Math.floor(g)), e = (zz[i] + (zz[i + 1] - zz[i]) * (g - i)) * (P.length - 1), m = Math.floor(e); if (t < q[0]) return; var L = P.slice(0, m + 1); if (m < P.length - 1) L.push([P[m][0] + (P[m + 1][0] - P[m][0]) * (e - m), P[m][1] + (P[m + 1][1] - P[m][1]) * (e - m)]); ax.poly(L, { color: j === now ? col[j] : tint(col[j], .75), width: j === now ? (p ? 4 : 5.5) : (p ? 2.6 : 3.4) }); if (j === now && f < 1) dot(c, ax.X(L[L.length - 1][0]), ax.Y(L[L.length - 1][1]), p ? 7 : 8, col[j]); });
    TX.forEach(function (s, j) { label(c, s, ax.X(30), ax.Y(4.1 - j * (p ? .78 : .72)), { size: sz + 1, align: 'center', color: j <= now ? col[j] : tint(col[j], .4) }); });
  }
  selfslide(node, b.ctl, 'Time', 113, 113, function (v) { return (v / 100).toFixed(2) + ' s'; }, function (v) { t = v / 100; draw(); }, function (z) { return Math.min(113, z % 12 / 9.8 * 113); }); node._draw = draw; draw();
});
D.register('excur', function (node) {
  var b = fig(node, 1180, 520, 430, 860, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? .2 : s / 4.2 % 1, R = [['m1', Q.t], ['m2', K.INK], ['m3', Q.a]]; ax.clear(); label(c, 'one muscle, three excursions', p ? 10 : 16, p ? 16 : 22, { size: sz + 3 });
    R.forEach(function (r, i) { var k = r[0], P = RS[k], q = P[Math.floor(u * P.length)], y = p ? 74 + i * 92 : 128 + i * 140, x0 = p ? 16 : 24, L0 = p ? 300 : 340, L = L0 * (1 + q[0] / 4), f = Math.max(0, q[1]) / 16.35, on_ = u * RL[k].p.length < RL[k].on; label(c, RL[k].t, x0, y - (p ? 32 : 50), { size: p ? 15 : 18, color: r[1] }); [-1, 1].forEach(function (d) { var X = x0 + L0 * (1 + d * [.111, .222, .321][i] / 4); line(c, [[X, y - (p ? 20 : 32)], [X, y + (p ? 20 : 32)]], tint(r[1], .55), 2, [4, 4]); }); belly3(c, [[x0, y], [x0 + L / 2, y], [x0 + L, y]], p ? 15 : 25, { rest: L0 * .82, t0: .09, t1: .09, tw: p ? 5 : 7, alpha: on_ ? 1 : .45 }); if (f > .05) arrow(c, x0 + L, y, x0 + L + f * (p ? 62 : 110), y, { color: r[1], width: p ? 5 : 7 }); });
    label(c, 'strong colour: switched on. The arrow is the force', p ? 10 : 16, p ? 330 : H - 24, { size: p ? 14 : 16, color: K.MUT });
    part(ax, p ? 40 : 640, p ? 420 : 74, W - 14, H - (p ? 56 : 62), -.36, .38, -1, 18); ax.frame({ grid: true, zero: true, xticks: [-.3, -.2, -.1, 0, .1, .2, .3], yticks: [0, 5, 10, 15], xlabel: '', yfmt: d0, xfmt: function (v) { return num(v, 1); } }); label(c, 'Muscle length change (mm)', W - 14, H - (p ? 14 : 14), { size: p ? 15 : 17, align: 'right', color: K.MUT }); label(c, 'force (mN)', p ? 10 : 596, p ? 390 : 40, { size: p ? 14 : 17, color: K.MUT }); R.forEach(function (r) { readLoop(ax, r[0], r[1], u, p); }); [['m1', p ? -.17 : -.20, 12.4, Q.t], ['m2', .02, 14.0, K.INK], ['m3', .17, 16.6, Q.a]].forEach(function (r) { label(c, RL[r[0]].t, ax.X(r[1]), ax.Y(r[2]), { size: p ? 14 : 16, align: 'center', color: r[3], plate: true }); }); }, .7);
});
D.register('legx', function (node) {
  var b = fig(node, 1180, 500, 430, 800), ax = b.ax, sh = false, u = 40, r = vm(22, 66, 20, 2), raf, t0;
  function draw() { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21; ax.clear(); var x = vq(r.x, u); legExt(c, 52 + 38 * x / 20, p ? 150 : 200, p ? 200 : 268, p ? 190 : 262, 10, p ? W - 10 : 560, p ? 344 : 454); part(ax, p ? 50 : 680, p ? 424 : 60, W - 14, H - (p ? 56 : 62), -23, 23, 0, 2000); if (sh) panel(ax, 'C', p ? 50 : 680, p ? 424 : 60, W - 14, H - (p ? 56 : 62), { A: r, T: T20, x: 20, u: u }, { p: p, w: p ? 4.4 : 6, name: 'force (N)' }); else { ax.frame({ xticks: [], yticks: [], xlabel: '' }); label(c, 'force', ax.X(-23), ax.Y(2000) - 18, { size: sz, color: K.MUT }); label(c, '?', ax.X(0), ax.Y(1000), { size: p ? 90 : 130, align: 'center', color: tint(ink3(), .55) }); } label(c, 'length of the muscle', W - 14, H - (p ? 20 : 24), { size: p ? 15 : 18, align: 'right', color: K.MUT }); if (sh) tags(ax, r, p, p ? 14 : 17, [[25, -34, -20], [50, 0, -26], [100, 0, -24]]); }
  keepOut(seg(ctlRow(b.ctl), [['0', 'What does this look like?'], ['1', 'Show a loop']], '0', function (v) { sh = v === '1'; draw(); })); function go(ts) { if (!t0) t0 = ts; u = ((ts - t0) / 1000 / 5 * 100) % 100; draw(); raf = requestAnimationFrame(go); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(go); }; node._stop = function () { cancelAnimationFrame(raf); u = 40; draw(); }; node._draw = draw; draw();
});
/* ============================================================
   THE FIVE PANELS
   ============================================================ */
D.register('vel5', function (node) {
  var b = fig(node, 1180, 440, 430, 500), ax = b.ax, u = 125;
  function draw() { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H; ax.clear(); panel(ax, 'D', p ? 50 : 80, p ? 44 : 56, W - (p ? 14 : 40), H - (p ? 56 : 62), { A: A20, x: 20, u: Math.min(124.9, u) }, { p: p, sz: p ? 15 : 20, w: p ? 4.4 : 6 }); label(c, 'Cycle %', W - (p ? 14 : 40), H - (p ? 16 : 18), { size: p ? 14 : 18, align: 'right', color: K.MUT }); [0, 25, 50, 75, 100].forEach(function (t) { if (u + .3 < t) return; var v = vq(A20.v, t), up = v > .1; dot(c, ax.X(t), ax.Y(v), p ? 7 : 9, Q.v); label(c, num(Math.abs(v) < .004 ? 0 : v, 2) + (p ? '' : ' m/s'), ax.X(t) + (t === 0 ? (p ? 26 : 56) : t === 25 ? -(p ? 30 : 64) : t === 75 ? (p ? 32 : 66) : 0), ax.Y(v) + (t === 0 ? -(p ? 24 : 24) : up ? (p ? 26 : 34) : t === 100 ? -(p ? 24 : 32) : 0), { size: p ? 16 : 24, align: 'center', color: Q.v, plate: true }); }); }
  selfslide(node, b.ctl, 'The cycle', 125, 125, function (v) { return d0(v) + ' %'; }, function (v) { u = v; draw(); }, function (z) { return Math.min(125, (z % 8.4) * 17); }); node._draw = draw; draw();
});
D.register('dip', function (node) {
  var b = fig(node, 1180, 440, 430, 680), ax = b.ax, u = 50;
  function draw() { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 18, S = { A: A20, T: T20, x: 20, u: Math.min(124.9, u) }; ax.clear(); [['A', p ? 50 : 70, p ? 40 : 56, p ? W - 14 : 560, p ? 288 : H - 62], ['D', p ? 50 : 680, p ? 378 : 56, W - 14, H - (p ? 56 : 62)]].forEach(function (r) { panel(ax, r[0], r[1], r[2], r[3], r[4], S, { p: p, sz: p ? 14 : 18, shade: false, w: p ? 4 : 5 }); c.save(); c.globalAlpha = .16; c.fillStyle = Q.t; c.fillRect(ax.X(25), r[2], ax.X(50) - ax.X(25), r[4] - r[2]); c.fillStyle = Q.a; c.fillRect(ax.X(50), r[2], ax.X(66) - ax.X(50), r[4] - r[2]); c.restore(); if (r[0] === 'D') { label(c, 'faster', ax.X(37.5), r[4] - (p ? 14 : 18), { size: sz, align: 'center', color: Q.t }); label(c, 'slower', ax.X(p ? 60 : 58), r[4] - (p ? 14 : 18), { size: sz, align: 'center', color: Q.a }); } }); }
  selfslide(node, b.ctl, 'The cycle', 125, 50, function (v) { return d0(v) + ' %'; }, function (v) { u = v; draw(); }, function (z) { var t = z % 9; return t < 7 ? 20 + t * 7.2 : 70.4; }); node._draw = draw; draw();
});
function results(c, R, p, x, y, w, sz) { var K = C(), nx = R.length, H = ['Results', nx > 2 ? '' : 'Units'].concat(R.map(function (r) { return r[0]; })), dy = p ? 27 : 32, X = [x, x + w * .355]; R.forEach(function (r, i) { X.push(x + w * (nx > 2 ? [.60, .77, 1][i] : .76 + .24 * i)); }); [H].concat([['Total Work', 'W', 'Nm'], ['Positive Work', 'Wp', 'Nm'], ['Negative Work', 'Wn', 'Nm'], ['Power', 'PW', 'W']].map(function (m) { return (nx > 2 ? [m[0] + ' (' + m[2] + ')', ''] : [m[0], m[2]]).concat(R.map(function (r) { var v = m[1] === 'PW' ? r[1].W * 2 : r[1][m[1]]; return num(Math.abs(v) < .005 ? 0 : v, 2); })); })).forEach(function (row, j) { row.forEach(function (t, i) { label(c, t, X[i], y + j * dy, { size: sz, align: i > 1 ? 'right' : 'left', color: i > 1 ? R[i - 2][2] : j ? K.INK : K.MUT }); }); line(c, [[x, y + (j + .5) * dy], [x + w, y + (j + .5) * dy]], K.GRID, 1.2); }); }
/* q: all (the cycle runs), on and off (the timing is changed) */
D.register('five', function (node, d) {
  var q = d.q, b = fig(node, 1180, 540, 430, q === 'all' ? 1210 : 1230), ax = b.ax, u = 125, on_ = q === 'on' ? 20 : 22, off = q === 'off' ? 70 : 66, OP = vm(23, 66, 20, 2);
  function draw() {
    var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 16, A = vm(on_, off, 20, 2), S = { A: A, T: T20, O: q === 'all' ? null : OP, x: 20, u: q === 'all' ? Math.min(124.9, u) : null }; ax.clear(); var bx = p ? ['A', 'B', 'D', 'E', 'C'].map(function (k, i) { return [k, 50, 44 + i * 198, W - 14, 44 + i * 198 + 128 + (i === 4 ? 24 : 0)]; }) : [['A', 56, 46, 384, 216], ['B', 456, 46, 784, 216], ['D', 846, 46, 1174, 216], ['C', 56, 312, 384, 482], ['E', 456, 312, 784, 482]]; bx.forEach(function (r) { panel(ax, r[0], r[1], r[2], r[3], r[4], S, { p: p, sz: sz, name: r[0] === 'C' ? (p ? null : 'force (N), work loop') : r[0] === 'D' ? 'velocity (m/s)' : null }); if (r[0] === 'A' && q === 'all') { var X = ax.X(66), Y = ax.Y(vq(A.F, 66)); c.save(); c.strokeStyle = Q.o; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, p ? 13 : 16, 0, 7); c.stroke(); c.restore(); label(c, '66% location', X + (p ? 20 : 24), Y - (p ? 16 : 20), { size: sz, color: Q.o, plate: true }); } if (r[0] === 'A' && q !== 'all') { [[on_, Q.a], [off, Q.a]].forEach(function (z) { line(c, [[ax.X(z[0]), r[2]], [ax.X(z[0]), r[4]]], z[1], 1.6, [5, 4]); }); } });
    var tx = p ? 14 : 818, ty = p ? 1072 : 338, L = [['Theoretical', T20, Q.t], ['Actual', A, Q.a]]; if (q !== 'all') L.push(['Optimized', OP, Q.o]); results(c, L, p, tx, ty, p ? W - 28 : 356, q === 'all' && !p ? 16 : 14); if (q !== 'all') label(c, 'Optimized Onset: 23    Optimized Offset: 66', tx, ty + (p ? 146 : 168), { size: p ? 14 : 16, color: Q.o });
  }
  if (q === 'all') selfslide(node, b.ctl, 'The cycle', 125, 125, function (v) { return d0(v) + ' %'; }, function (v) { u = v; draw(); }, function (z) { return Math.min(125, (z % 8.6) * 16.5); }); else if (q === 'on') selfslide(node, b.ctl, 'Onset (% of cycle)', 40, 20, function (v) { return d0(v); }, function (v) { on_ = Math.round(v); draw(); }, function (z) { return 20 + 14 * Math.sin(z * .6); }); else selfslide(node, b.ctl, 'Offset (% of cycle)', 95, 70, function (v) { return d0(Math.max(45, v)); }, function (v) { off = Math.max(45, Math.round(v)); draw(); }, function (z) { return 70 + 18 * Math.sin(z * .6); }); node._draw = draw; draw();
});
D.register('grid5', function (node) {
  var b = fig(node, 660, 660, 430, 660, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, H = b.H, u = still() ? 125 : Math.min(124.9, (s % 8.6) * 16.5), S = { A: A20, T: T20, x: 20, u: u }, w = p ? 150 : 256; ax.clear(); [['A', 0, 0], ['D', 1, 0], ['B', 0, 1], ['E', 1, 1], ['C', 0, 2]].forEach(function (r) { var x0 = (p ? 46 : 52) + r[1] * (p ? 214 : 338), y0 = (p ? 38 : 38) + r[2] * (p ? 214 : 222); panel(ax, r[0], x0, y0, x0 + w, y0 + (p ? 134 : 140), S, { p: p, sz: 14, w: 3.2, name: { A: 'force (N)', B: 'position (mm)', C: 'work loop', D: p ? 'velocity' : 'velocity (m/s)', E: 'power (W)' }[r[0]] }); }); var x = p ? 236 : 360, y = p ? 490 : 520; label(c, d0(Math.min(125, u)) + '%', x, y, { size: p ? 36 : 50 }); label(c, 'of the cycle', x, y + (p ? 32 : 42), { size: p ? 15 : 18, color: K.MUT }); label(c, vq(A20.v, u) > 0 ? 'shortening' : 'lengthening', x, y + (p ? 60 : 76), { size: p ? 17 : 21, color: vq(A20.v, u) > 0 ? Q.o : Q.x }); label(c, vq(A20.P, u) > 2 ? 'work out' : vq(A20.P, u) < -2 ? 'work in' : 'no work', x, y + (p ? 86 : 106), { size: p ? 17 : 21, color: vq(A20.P, u) < -2 ? Q.a : K.INK }); void H; }, 7.6);
});
D.register('exc', function (node) {
  var b = fig(node, 1180, 520, 430, 1160), ax = b.ax, u = 125;
  function draw() { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, sz = p ? 14 : 16; ax.clear(); [[10, 'Excursion 10 mm'], [41, 'Excursion 41 mm']].forEach(function (e, i) { var X = p ? 0 : i * 600, Y = p ? i * 580 : 0, T = vm(25, 75, e[0], 2, true), A = vm(22, 66, e[0], 2), S = { A: A, T: T, x: e[0], u: Math.min(124.9, u) }; label(c, e[1], X + (p ? 12 : 12), Y + (p ? 18 : 20), { size: p ? 19 : 24 }); if (p) { panel(ax, 'A', 50, Y + 74, W - 14, Y + 180, S, { p: p, sz: sz }); panel(ax, 'E', 50, Y + 250, W - 14, Y + 356, S, { p: p, sz: sz }); panel(ax, 'C', 50, Y + 426, W - 14, Y + 520, S, { p: p, sz: sz, xr: 41, name: 'force (N), work loop, same scale' }); label(c, 'Total Work ' + fmt(A.W, 1) + ' of ' + fmt(T.W, 1) + ' Nm', W - 14, Y + 18, { size: 15, align: 'right', color: Q.a }); } else { panel(ax, 'A', X + 56, 84, X + 290, 236, S, { sz: sz }); panel(ax, 'E', X + 340, 84, X + 566, 236, S, { sz: sz }); panel(ax, 'C', X + 56, 318, X + 340, 480, S, { sz: sz, xr: 41, name: 'force (N), work loop, same scale' }); [['Total Work', A.W, T.W], ['Positive Work', A.Wp, T.Wp], ['Negative Work', A.Wn, 0], ['Power', A.W * 2, T.W * 2]].forEach(function (r, j) { label(c, r[0], X + 366, 330 + j * 40, { size: 16, color: K.MUT }); label(c, num(r[1], 1), X + 566, 330 + j * 40, { size: 20, align: 'right', color: Q.a }); }); } }); if (!p) line(c, [[592, 10], [592, 490]], K.GRID, 1.6); }
  selfslide(node, b.ctl, 'The cycle', 125, 125, function (v) { return d0(v) + ' %'; }, function (v) { u = v; draw(); }, function (z) { return Math.min(125, (z % 8.6) * 16.5); }); node._draw = draw; draw();
});
/* what the timing does to the work of a whole cycle */
D.register('sweep', function (node) {
  var b = fig(node, 1180, 360, 430, 720, false), ax = b.ax, L = [[], []], i; function mk() { for (i = 4; i <= 40; i++) { var r = vm(i, 66, 20, 2); L[0].push([i, r.Wp, r.Wn, r.W]); } for (i = 45; i <= 95; i++) { r = vm(22, i, 20, 2); L[1].push([i, r.Wp, r.Wn, r.W]); } } mk();
  plays(node, function (s) { var c = ax.c, K = C(), Q = WC(), p = b.port, W = b.W, z = still() ? .5 : .5 - .5 * Math.cos(s * .8); ax.clear(); [['Onset (% of cycle)', 4, 40, [10, 20, 30, 40]], ['Offset (% of cycle)', 45, 95, [50, 60, 70, 80, 90]]].forEach(function (r, k) { var x0 = p ? 46 : 56 + k * 600, y0 = p ? 62 + k * 350 : 62; part(ax, x0, y0, p ? W - 14 : x0 + 500, y0 + (p ? 220 : 236), r[1], r[2], -52, 42); ax.frame({ grid: true, zero: true, xticks: r[3], yticks: [-40, -20, 0, 20, 40], xlabel: '', yfmt: function (v) { return num(v, 0); }, xfmt: d0 }); label(c, r[0], p ? W - 14 : x0 + 500, y0 + (p ? 254 : 274), { size: p ? 15 : 18, align: 'right' }); label(c, 'work of one cycle (Nm)', x0 - (p ? 36 : 44), y0 - (p ? 42 : 42), { size: p ? 14 : 16, color: K.MUT }); names(c, x0 - (p ? 36 : 44) + (p ? 0 : 200), y0 - (p ? 18 : 42), [['positive', Q.o], ['negative', Q.x], ['total', Q.a]], p ? 15 : 17, 18); [[1, Q.o], [2, Q.x], [3, Q.a]].forEach(function (m) { ax.poly(L[k].map(function (v) { return [v[0], v[m[0]]]; }), { color: m[1], width: m[0] === 3 ? 5.4 : 3.6 }); }); var j = Math.round(z * (L[k].length - 1)), v = L[k][j]; line(c, [[ax.X(v[0]), y0], [ax.X(v[0]), y0 + (p ? 220 : 236)]], K.MUT, 1.4); [[1, Q.o], [2, Q.x], [3, Q.a]].forEach(function (m) { dot(c, ax.X(v[0]), ax.Y(v[m[0]]), p ? 6 : 7, m[1]); }); }); }, 1);
});
var LU = [0, .25];
D.register('lift13', function (node) {
  var b = fig(node, 660, 600, 430, 500, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, z = still() ? .2 : (s % 6) / 6, S = p ? 206 : 286, gy = H - (p ? 60 : 70); ax.clear(); ground(c, 8, W - 8, gy, K); guy(c, 'cj', LU[0] + (LU[1] - LU[0]) * (still() ? .5 : .5 - .5 * Math.cos(z * TAU)), W * .46, gy, S, { who: 'nia', floor: gy, ri: [1, 0, 0], up: [0, 0, 1] }); label(c, 'lift, lower, lift: also a cycle', W / 2, H - (p ? 20 : 24), { size: p ? 15 : 19, align: 'center', color: K.MUT }); }, 1);
});



D.boot();

})();
