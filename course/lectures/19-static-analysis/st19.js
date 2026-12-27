/* ============================================================
   EPHE 341: Static analysis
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
window.CAST = {"s16": "mei", "cross": "kenji", "arm": "samuel", "snatch": "nia"};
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
/* the sign for something that can be turned by hand */
function handSign(c, x, y, r) { var K = C(); c.save(); c.globalAlpha = .75; c.strokeStyle = K.MUT; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r, r * .36, 0, .5, Math.PI * 2 - .9); c.stroke(); var a = Math.PI * 2 - .9, px = x + r * Math.cos(a), py = y + r * .36 * Math.sin(a); c.fillStyle = K.MUT; c.beginPath(); c.moveTo(px + 7, py + 5); c.lineTo(px - 7, py - 3); c.lineTo(px + 4, py - 9); c.fill(); c.restore(); }
/* rows of numbers: [[text, text, …], …], xs the right edges (the first column is at the left edge) */
function rows(c, R, xs, y, h, o) { var K = C(); R.forEach(function (r, i) { var Y = y + i * h; if (o.hl === i) { c.save(); c.fillStyle = tint(o.col || K.ACC, light() ? .14 : .26); c.beginPath(); c.roundRect(xs[0] - 8, Y - h / 2 + 1, xs[xs.length - 1] - xs[0] + 18, h - 2, 6); c.fill(); c.restore(); } r.forEach(function (t, j) { label(c, t, xs[j], Y, { size: o.size, align: j ? 'right' : 'left', color: i === 0 && o.head ? K.MUT : o.cols && o.cols[j] && i ? o.cols[j] : K.INK, weight: i === 0 && o.head || j === 0 || o.hl === i ? '700' : '600' }); }); if (i === 0 && o.head) line(c, [[xs[0], Y + h / 2], [xs[xs.length - 1], Y + h / 2]], K.GRID, 1.6); }); }
/* turn the vector v about the axis n (a unit vector) by a */
function rotV(v, n, a) { var c = Math.cos(a), s = Math.sin(a), d = (v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) * (1 - c); return [v[0] * c + (n[1] * v[2] - n[2] * v[1]) * s + n[0] * d, v[1] * c + (n[2] * v[0] - n[0] * v[2]) * s + n[1] * d, v[2] * c + (n[0] * v[1] - n[1] * v[0]) * s + n[2] * d]; }
/* somebody in the air: the centre of gravity stands at x, y, and the body has turned by a about the axis ax through it */
function guyR(c, name, u, x, y, S, o) { o = o || {}; var v = viewOf(name, { az: o.view || 0, tl: o.tilt || 0 }), n = o.ax || [0, 1, 0], a = -(o.a || 0), q = { who: o.who, add: o.add, alpha: o.alpha, shirt: o.shirt, ri: rotV(v[0], n, a), up: rotV(v[1], n, a) }, B = window.P3 && P3.body ? P3.body(name, u, q) : null; if (!B) return guy(c, name, u, x, y, S, q); return guy(c, name, u, x - B.com[0] * S, y + B.com[1] * S, S, q); }
/* moment of inertia of a drawn body about the axis n through its centre of gravity (or through the point p): Winter's masses and
   radii of gyration. M in kilograms, k makes the body larger; the turning about a segment's own long axis comes from its density */
var SEGK = { thigh: [.323, 1.05], leg: [.302, 1.09], foot: [.475, 1.10], upperarm: [.322, 1.07], forearm: [.303, 1.13], hand: [.297, 1.16], trunk: [.5, 1.03], headneck: [.495, 1.11] };
/* a round weight with its mass written on it */
function weight(c, x, y, r, col, s, sz) { c.save(); var g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, shade(col, .45)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.25)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); if (s) label(c, s, x, y + 1, { size: sz, align: 'center', color: '#fff' }); }
/* the joints of a body that is seen from another side */
function bodyV(name, u, o) { if (!window.P3 || !P3.body) return null; var v = viewOf(name, o || {}); return P3.body(name, u, { who: o.who, add: o.add, ri: v[0], up: v[1] }); }

/* ============================================================
   WHAT CAN BE MEASURED, AND WHAT CANNOT
   ============================================================ */
var ST = window.ST19 || window.STAT19, ZW = ST.walk, IR_ = ST.iron;
D.register('measure', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = still() ? 118 : Math.min(ZW.ng - 4, Math.round((s % 5) / 4.4 * (ZW.ng - 4))), u = i / 240 / 1.1344, S = p ? 216 : 258, gy = H - (p ? 66 : 74), x0 = p ? 74 : 120, x = x0 + 1.305 * u * S, P, B0 = window.P3 && P3.body ? P3.body('s16', .2, {}) : null, px = B0 ? x0 + (B0.j.heelR[0] + 1.305 * .2) * S : x; ax.clear(); c.save(); c.fillStyle = light() ? '#64748b' : '#94a3b8'; c.beginPath(); c.roundRect(px - S * .14, gy, S * .56, p ? 12 : 15, 3); c.fill(); c.restore(); line(c, [[8, gy], [W - 8, gy]], K.INK, 2.4); label(c, 'force plate', px + S * .14, gy + (p ? 26 : 32), { size: p ? 14 : 16, align: 'center', color: K.MUT }); P = guy(c, 's16', u, x, gy, S, {}); if (!P.B) return; var a = P('ankR'), k = P('kneeR'), o = [a[0] + (ZW.cx[i] - ZW.ank[i][0]) * S / 100, gy], F = Math.hypot(ZW.fx[i], ZW.fy[i]), A = p ? .20 : .24; arrow(c, o[0], o[1], o[0] + ZW.fx[i] * A, o[1] - ZW.fy[i] * A, { color: Q.l, width: p ? 6 : 9 }); label(c, d0(F) + ' N', o[0] + ZW.fx[i] * A + (p ? 12 : 16), o[1] - ZW.fy[i] * A + 8, { size: sz + 2, color: Q.l, plate: true }); var d = [k[0] - a[0], k[1] - a[1]], L = Math.hypot(d[0], d[1]), n = [d[1] / L, -d[0] / L], h = [a[0] + n[0] * S * .045, a[1] + n[1] * S * .045]; var q = still() ? 1 : .6 + .4 * Math.sin(s * 5); c.save(); c.globalAlpha = q; arrow(c, h[0], h[1], h[0] + d[0] * .72, h[1] + d[1] * .72, { color: Q.f, width: p ? 5 : 7 }); label(c, '?', h[0] + d[0] * .4 + n[0] * (p ? 16 : 20), h[1] + d[1] * .4 + n[1] * (p ? 16 : 20), { size: sz + 12, align: 'center', color: Q.f }); label(c, '?', a[0] + (p ? 20 : 26), a[1] - (p ? 10 : 12), { size: sz + 8, align: 'center', color: Q.f }); c.restore(); pinD(c, a[0], a[1], p ? 5 : 7); label(c, 'from outside: measured', p ? 10 : 14, p ? 18 : 24, { size: sz, color: Q.l }); label(c, 'inside: worked out', p ? 10 : 14, p ? 42 : 54, { size: sz, color: Q.f });
  }, 0);
});
/* ============================================================
   NET
   ============================================================ */
function boxB(c, x, y, w, h, col, s, sz) { c.save(); var g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(col, .25)); g.addColorStop(1, shade(col, -.12)); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 6); c.fill(); c.restore(); if (s) label(c, s, x + w / 2, y + h / 2 + 1, { size: sz, align: 'center', color: '#fff' }); }
D.register('net', function (node) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, T = 4.6, t = still() ? 1.6 : Math.min(3.4, s % T), h = H / 2; ax.clear(); [['the net force is zero: equilibrium', 60, 60, Q.m], ['the net force is not zero: change in motion', 60, 100, Q.f]].forEach(function (r, i) { var y0 = h * i, gy = y0 + h * .74, bw_ = p ? 82 : 112, bh = p ? 62 : 82, dx = i ? (p ? 9 : 14) * t * t : 0, x = (p ? 118 : 200) + dx, y = gy - bh / 2; if (i) line(c, [[10, y0], [W - 10, y0]], K.GRID, 1.6); label(c, r[0], 14, y0 + (p ? 20 : 26), { size: sz + 1, color: r[3] }); ground(c, 10, W - 10, gy, K); boxB(c, x, gy - bh, bw_, bh, '#3f6ea8', '', 1); var k = p ? .72 : 1.0; arrow(c, x - (p ? 8 : 10) - r[2] * k, y, x - 4, y, { color: Q.f, width: p ? 7 : 10 }); arrow(c, x + bw_ + (p ? 8 : 10) + r[1] * k, y, x + bw_ + 4, y, { color: Q.l, width: p ? 7 : 10 }); label(c, r[2] + ' N', x - 10 - r[2] * k / 2, y - (p ? 18 : 24), { size: sz, align: 'center', color: Q.f }); label(c, r[1] + ' N', x + bw_ + 10 + r[1] * k / 2, y - (p ? 18 : 24), { size: sz, align: 'center', color: Q.l }); label(c, 'ΣF = ' + r[2] + ' − ' + r[1] + ' = ' + (r[2] - r[1]) + ' N', 14, y0 + h - (p ? 18 : 20), { size: sz + 1 }); });
  }, 1.6);
});
/* a bar with two forces; what the two sums say about it */
var EQC = [['a pair in opposite directions', [[-1, 1], [1, -1]], 'ΣF = 0', 'ΣM ≠ 0', 'it spins on the spot', 'spin'], ['two up, at equal distances', [[-1, 1], [1, 1]], 'ΣF ≠ 0', 'ΣM = 0', 'it flies away without turning', 'up'], ['two up, and the weight down', [[-1, .5], [1, .5], [0, -1]], 'ΣF = 0', 'ΣM = 0', 'it stays: equilibrium', 'rest']];
D.register('equilib', function (node) {
  var b = fig(node, 1180, 400, 430, 780, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = 4.4, t = still() ? 1.1 : s % T, q = Math.min(3.4, t); ax.clear(); EQC.forEach(function (r, i) { var cw = p ? W : W / 3, x0 = p ? 0 : cw * i, y0 = p ? 258 * i : 0, x = x0 + cw / 2, y = y0 + (p ? 132 : 176), L = p ? 110 : 128, th = r[5] === 'spin' ? -.30 * q * q : 0, dy = r[5] === 'up' ? -(p ? 5 : 7) * q * q : 0, n = [Math.cos(th), -Math.sin(th)]; if (i) line(c, p ? [[10, y0], [W - 10, y0]] : [[x0, 14], [x0, H - 14]], K.GRID, 1.6); label(c, r[0], x, y0 + (p ? 18 : 24), { size: sz - (p ? 1 : 1), align: 'center', color: K.MUT }); c.save(); c.beginPath(); c.rect(x0, y0 + (p ? 30 : 42), cw, p ? 156 : 250); c.clip(); c.save(); c.translate(x, y + dy); c.rotate(-th); steel(c, -L - 12, -9, 2 * L + 24, 18, 6); c.restore(); r[1].forEach(function (f) { var px = x + n[0] * f[0] * L, py = y + dy + n[1] * f[0] * L, A = (p ? 58 : 84) * Math.abs(f[1]), sg = f[1] > 0 ? 1 : -1, u = r[5] === 'spin' ? [Math.sin(-th) * -sg, -Math.cos(th) * sg] : [0, -sg]; if (sg > 0) arrow(c, px - u[0] * (A + 10), py - u[1] * (A + 10), px - u[0] * 10, py - u[1] * 10, { color: Q.f, width: p ? 6 : 9 }); else arrow(c, px - (r[5] === 'spin' ? u[0] * (A + 10) : 0), py - (r[5] === 'spin' ? u[1] * (A + 10) : -8), px + (r[5] === 'spin' ? -u[0] * 10 : 0), py + (r[5] === 'spin' ? -u[1] * 10 : 8 + A), { color: r[5] === 'rest' ? Q.l : Q.f, width: p ? 6 : 9 }); }); cgm(c, x, y + dy, p ? 9 : 12); c.restore(); var yy = y0 + (p ? 206 : 316), ok = [r[2] === 'ΣF = 0', r[3] === 'ΣM = 0']; label(c, r[2], x - (p ? 62 : 74), yy, { size: sz + 5, align: 'center', color: ok[0] ? Q.m : Q.f }); label(c, r[3], x + (p ? 62 : 74), yy, { size: sz + 5, align: 'center', color: ok[1] ? Q.m : Q.f }); label(c, r[4], x, yy + (p ? 32 : 44), { size: sz, align: 'center', color: ok[0] && ok[1] ? Q.m : K.INK }); });
  }, 1.1);
});
/* three axes and three planes */
D.register('planes', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, V = { az: -.7, tl: .24 }, now = 0;
  plays(node, function (s) {
    now = s; var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, S = p ? 152 : 186, x = W / 2, y = p ? 226 : 268, T = 3.6, m = still() ? 1 : Math.floor(s / T) % 2, z = still() ? 1 : ease((s % T) / .8); if (!V.hand && !still()) V.az = -.7 + .35 * Math.sin(s * .5); ax.clear(); var v = viewOf('poses', V), pr = function (q) { return [x + S * (q[0] * v[0][0] + q[1] * v[0][1] + q[2] * v[0][2]), y - S * (q[0] * v[1][0] + q[1] * v[1][1] + q[2] * v[1][2])]; }, E = [v[0][1], -v[0][0]], f = .78, face = function (L, col, al) { c.save(); c.globalAlpha = al; c.fillStyle = col; c.beginPath(); L.map(pr).forEach(function (q, i) { i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.globalAlpha = Math.min(1, al * 3); c.strokeStyle = col; c.lineWidth = 1.6; c.stroke(); c.restore(); }, a1 = .20, a2 = m ? .20 * (1 - z) + .03 : .03 + .17 * z, sg = [E[0] > 0 ? 1 : -1, E[1] > 0 ? 1 : -1]; /* the halves behind the body first */ [1, -1].forEach(function (d) { if (d < 0) guyR(c, 'poses', 0, x, y, S, { who: 'arjun', view: V.az, tilt: V.tl }); d = -d; face([[0, 0, -1], [f * sg[0] * d, 0, -1], [f * sg[0] * d, 0, .86], [0, 0, .86]], Q.f, d > 0 ? a1 : a1); face([[0, 0, -1], [0, f * sg[1] * d, -1], [0, f * sg[1] * d, .86], [0, 0, .86]], Q.l, a2); }); [['x', [1.05, 0, 0], Q.f], ['y', [0, 0, 1.12], Q.f], ['z', [0, -1.05, 0], Q.l]].forEach(function (q, i) { var e = pr(q[1]), o = pr([0, 0, 0]); c.save(); c.globalAlpha = i === 2 ? Math.max(.25, a2 * 5) : 1; arrow(c, o[0], o[1], e[0], e[1], { color: q[2], width: p ? 4 : 5 }); label(c, q[0], e[0] + (e[0] - o[0]) * .08, e[1] + (e[1] - o[1]) * .08 - 4, { size: sz + 5, align: 'center', color: q[2] }); c.restore(); }); label(c, m ? 'in this course: one plane, x and y' : 'three axes', W / 2, p ? 18 : 24, { size: sz + 2, align: 'center', color: m ? Q.f : K.INK }); label(c, m ? 'ΣFx = 0   ΣFy = 0   ΣM = 0' : 'six equations', W / 2, H - (p ? 20 : 24), { size: sz + 3, align: 'center' }); handSign(c, W - (p ? 28 : 38), H - (p ? 50 : 26), p ? 18 : 22);
  }, 0);
  turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
});
/* ============================================================
   THE ELBOW WITH A WEIGHT IN THE HAND
   ============================================================ */
/* the arm at a right angle, the elbow at x, y */
function armR(c, x, y, S, who_) { var U = .642, B = window.P3 && P3.body ? P3.body('arm', U, { who: who_ }) : null; if (!B) return null; var e = B.j.elR, P = guy(c, 'arm', U, x - e[0] * S, y + e[1] * S, S, { who: who_, box: [e[0] - .16, e[1] - .16, e[0] + .52, e[1] + .34] }); return P; }
D.register('jrf', function (node) {
  var b = fig(node, 1180, 470, 430, 680), ax = b.ax, F = 50, dm = 4;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, S = p ? 560 : 900, x = p ? 110 : 210, y = p ? 214 : 262, dl = .33, M_ = F * dl, Fm = M_ / (dm / 100), R = Fm - F; ax.clear(); var P = armR(c, x, y, S, 'samuel'), kf = (p ? 118 : 170) / 900, hx = x + dl * S, ix = x + dm / 100 * S; boxB(c, hx - (p ? 17 : 26), y - (p ? 24 : 38), p ? 34 : 52, p ? 48 : 76, '#475569', '', 1); if (!P) return; var A = Math.max(p ? 14 : 20, F * kf * 1); arrow(c, hx, y + (p ? 24 : 38), hx, y + (p ? 24 : 38) + A + 14, { color: Q.l, width: p ? 6 : 8 }); label(c, d0(F) + ' N', hx, y + (p ? 24 : 38) + A + (p ? 32 : 42), { size: sz, align: 'center', color: Q.l }); arrow(c, ix, y - 6, ix, y - 6 - Fm * kf, { color: Q.m, width: p ? 7 : 11 }); label(c, 'muscle ' + d0(Fm) + ' N', ix + (p ? 14 : 20), y - 6 - Fm * kf + 8, { size: sz + 1, color: Q.m, plate: true }); arrow(c, x, y - R * kf - 0, x, y - 8, { color: Q.f, width: p ? 7 : 11 }); label(c, 'joint ' + d0(R) + ' N', x - (p ? 12 : 18), y - R * kf + 8, { size: sz + 1, align: 'right', color: Q.f, plate: true }); pinD(c, x, y, p ? 9 : 13); var yy = y + (p ? 62 : 84); line(c, [[x, y + 12], [x, yy + 30]], K.MUT, 1.4, [4, 5]); span(c, x, yy, ix, yy, Q.d); label(c, fmt(dm, 1) + ' cm', ix + 10, yy, { size: sz - 1, color: Q.d, plate: true }); span(c, x, yy + (p ? 28 : 36), hx, yy + (p ? 28 : 36), Q.d); label(c, '33 cm', (x + hx) / 2, yy + (p ? 28 : 36), { size: sz - 1, align: 'center', color: Q.d, plate: true });
    var tx = p ? 14 : 700, ty = p ? 372 : 76, dy = p ? 60 : 108; [['ΣM = 0 about the elbow', d0(F) + ' × 0.33 = ' + fmt(M_, 1) + ' N·m', Q.t], ['the muscle has to cancel it', fmt(M_, 1) + ' / ' + fmt(dm / 100, 3) + ' = ' + d0(Fm) + ' N', Q.m], ['ΣF = 0: the joint carries the rest', d0(Fm) + ' − ' + d0(F) + ' = ' + d0(R) + ' N', Q.f]].forEach(function (r, i) { label(c, r[0], tx, ty + i * dy, { size: p ? 14 : 18, color: K.MUT }); label(c, r[1], tx, ty + i * dy + (p ? 25 : 38), { size: p ? 19 : 27, color: r[2] }); }); label(c, 'the joint carries ' + fmt(R / F, 1) + ' times the weight in the hand', tx, ty + 3 * dy + (p ? 0 : 4), { size: p ? 15 : 20 });
  }
  slider(b.ctl, 'Weight in the hand', 10, 100, 5, 50, function (v) { return d0(v) + ' N'; }, function (v) { F = v; draw(); }); selfslide(node, b.ctl, 'Muscle insertion', 70, 40, function (v) { return fmt(Math.max(25, v) / 10, 1) + ' cm'; }, function (v) { dm = Math.max(25, v) / 10; if (F / dm * 33 > 900) dm = Math.max(dm, F * 33 / 900); draw(); }, function (q) { return keyE(q % 9, [[0, 40], [1.6, 40], [3.6, 25], [5, 25], [7, 60], [7.6, 60], [9, 40]]); }); node._draw = draw; draw();
});
/* PowerPoint 7 to 9: the components have to be zero, and the moment too */
D.register('comp8', function (node) {
  var b = fig(node, 660, 560, 430, 540, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 3 : s % 9, m = t > 5.2, a1 = ease(t - .9), x = p ? 112 : 190, y = p ? 220 : 250, L = p ? 230 : 330, th = .10, h = [x + L * Math.cos(th), y - L * Math.sin(th)], F = p ? 84 : 112, fa = 1.13, f = [Math.cos(fa), Math.sin(fa)]; ax.clear(); c.save(); c.globalAlpha = .95; limbA(c, [x, y], h, p ? 17 : 24, p ? 12 : 17); c.restore(); var e = [h[0], h[1] - 0], ap = function (o, d, col, nm, al) { var a = [o[0] - d[0] * F, o[1] + d[1] * F]; arrow(c, a[0], a[1], o[0], o[1], { color: col, width: p ? 6 : 9 }); if (al > 0) { c.save(); c.globalAlpha = al; arrow(c, a[0], a[1], o[0], a[1], { color: tint(col, .75), width: p ? 4 : 5 }); arrow(c, o[0], a[1], o[0], o[1], { color: tint(col, .75), width: p ? 4 : 5 }); c.restore(); } return a; }; var o1 = [e[0], e[1] + (p ? 14 : 20)], a = ap(o1, f, Q.l, '', m ? 0 : a1); subt(c, ['F', 'applied'], a[0] - (p ? 8 : 10), a[1] + (p ? 20 : 24), { size: sz + 1, align: 'center', color: Q.l }); var o2 = [x, y - (p ? 12 : 16)], g = [-f[0], -f[1]], a_ = ap(o2, g, Q.f, '', m ? 0 : a1); subt(c, ['F', 'reaction'], a_[0] + (p ? 6 : 8), a_[1] - (p ? 16 : 20), { size: sz + 1, align: 'center', color: Q.f }); pinD(c, x, y, p ? 9 : 12); label(c, 'elbow', x - (p ? 16 : 22), y + (p ? 24 : 30), { size: sz - 1, align: 'right', color: K.MUT }); if (m) { var q = ease(t - 5.4); c.save(); c.globalAlpha = q; curl2(c, x, y, p ? 50 : 68, 1, Q.l, p ? 5 : 8, -.3); subt(c, ['M', 'applied'], x + (p ? 58 : 80), y - (p ? 42 : 58), { size: sz, color: Q.l }); c.restore(); c.save(); c.globalAlpha = ease(t - 6.6); curl2(c, x, y, p ? 34 : 46, -1, Q.t, p ? 5 : 8, 2.6); subt(c, ['M', '?'], x - (p ? 48 : 66), y - (p ? 38 : 48), { size: sz + 2, align: 'right', color: Q.t }); c.restore(); } var yy = p ? 400 : 432; [['ΣF', 'x', ' = F', 'ax', ' + F', 'rx', ' = 0'], ['ΣF', 'y', ' = F', 'ay', ' + F', 'ry', ' = 0']].forEach(function (r, i) { subt(c, r, W / 2, yy + i * (p ? 36 : 40), { size: sz + 3, align: 'center', color: m ? K.MUT : K.INK }); }); subt(c, ['ΣM = M', 'applied', ' + M', '?', ' = 0'], W / 2, yy + (p ? 80 : 90), { size: sz + 3, align: 'center', color: m ? Q.t : tint(ink3(), .5) });
  }, 3);
});
function limbA(c, a, e, w0, w1) { var dx = e[0] - a[0], dy = e[1] - a[1], L = Math.hypot(dx, dy); c.save(); c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); var g = c.createLinearGradient(0, -w0, 0, w0); g.addColorStop(0, light() ? '#dba27c' : '#b98058'); g.addColorStop(1, light() ? '#a86c48' : '#7d5236'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w0); c.bezierCurveTo(L * .3, -w0 * 1.25, L * .7, -w1 * 1.1, L, -w1); c.arc(L, 0, w1, -Math.PI / 2, Math.PI / 2); c.bezierCurveTo(L * .7, w1 * 1.1, L * .3, w0 * 1.2, 0, w0); c.arc(0, 0, w0, Math.PI / 2, -Math.PI / 2); c.fill(); c.restore(); }

/* ============================================================
   THE GYMNAST ON THE RINGS
   ============================================================ */
/* the free body diagram: x, y the shoulder, k pixels per metre. st: 0 axes, 1 reactions, 2 muscle, 3 gravity, 4 rings */
function fbd(c, x, y, k, st, o) {
  var K = C(), Q = QT(), sz = o.sz, w = o.w || 6, L = k * .20, hl = o.hl, col = function (i) { return hl == null || hl === i ? K.INK : tint(ink3(), .75); }, hc = [null, Q.f, Q.m, Q.t, Q.l], cc = function (i) { return hl === i || hl == null ? hc[i] : tint(ink3(), .6); }; if (o.axes !== 0) { arrow(c, x - k * .02, y, x + k * 1.12, y, { color: K.INK, width: 2.4 }); label(c, 'x', x + k * 1.14, y + 2, { size: sz }); line(c, [[x, y], [x, y - k * .23]], K.INK, 1.8, [6, 5]); label(c, 'y', x, y - k * .23 - sz * .8, { size: sz, align: 'center' }); }
  line(c, [[x, y], [x + k * .88, y]], K.INK, 4);
  if (st >= 1) { arrow(c, x - L * .8, y, x - 7, y, { color: cc(1), width: w }); subt(c, ['R', 'x'], x - L * .8 - 4, y - sz * .9, { size: sz + 1, align: 'center', color: cc(1) }); arrow(c, x, y, x, y - L * .85, { color: cc(1), width: w }); subt(c, ['R', 'y'], x + sz * .5, y - L * .72, { size: sz + 1, color: cc(1) }); }
  if (st >= 2) { var a = 220 * DEG, m = [x + .08 * k, y]; arrow(c, m[0], m[1], m[0] + Math.cos(a) * L, m[1] - Math.sin(a) * L, { color: cc(2), width: w }); label(c, 'M', m[0] + Math.cos(a) * L - sz * .3, m[1] - Math.sin(a) * L + sz * .75, { size: sz + 2, align: 'center', color: cc(2) }); bow(c, m[0], m[1], L * .36, 0, -140 * DEG, cc(2), 1.8, false); label(c, '140°', m[0] + L * .30, m[1] + L * .52, { size: sz - 1, color: cc(2) }); }
  if (st >= 3) { var g = [x + .39 * k, y]; arrow(c, g[0], g[1], g[0], g[1] + L * .8, { color: cc(3), width: w }); label(c, 'mg', g[0] + sz * .55, g[1] + L * .72, { size: sz + 1, color: cc(3) }); cgm(c, g[0], g[1], w * 1.3); }
  if (st >= 4) { var r = [x + .88 * k, y], e = 100 * DEG; arrow(c, r[0], r[1], r[0] + Math.cos(e) * L * 1.25, r[1] - Math.sin(e) * L * 1.25, { color: cc(4), width: w }); label(c, '400 N', r[0] + sz * .1, r[1] - L * 1.25 - sz * .5, { size: sz + 1, align: 'center', color: cc(4) }); bow(c, r[0], r[1], L * .42, Math.PI, 100 * DEG, cc(4), 1.8, false); label(c, '80°', r[0] - L * .50, r[1] - L * .36, { size: sz - 1, align: 'right', color: cc(4) }); }
  c.save(); c.fillStyle = K.INK; c.beginPath(); c.arc(x, y, w * 1.05, 0, 7); c.fill(); c.restore();
  if (o.dims) [[.08, 2], [.39, 3], [.88, 4]].forEach(function (d, i) { if (st < d[1]) return; var yy = y + L * 1.30 + i * sz * 1.45; span(c, x, yy, x + d[0] * k, yy, cc(d[1])); label(c, fmt(d[0], 2) + ' m', x + d[0] * k + 8, yy, { size: sz - 1, color: cc(d[1]) }); });
}
D.register('rings', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, t = still() ? 3 : s % 6.5, z = ease(t - 1.4), w = still() ? 0 : .008 * Math.sin(s * 1.7), S = p ? 196 : 244, x = p ? W * .50 : W * .47, top = 8, B = window.P3 && P3.body ? P3.body('cross', 0, { az: 0 }) : null; ax.clear(); if (!B) return; var h0 = B.j.wrR[1], gy = (p ? 122 : 140) + h0 * S + w * 100; var P0 = null, hands = []; var dr = function () { P0 = guy(c, 'cross', 0, x, gy, S, { az: Math.PI }); }; dr(); if (!P0.B) return; ['R', 'L'].forEach(function (d) { var a = P0('wr' + d), t_ = P0('tip' + d), h = [a[0] + (t_[0] - a[0]) * .62, a[1] + 2], sg = h[0] > x ? -1 : 1; hands.push(h); c.save(); c.strokeStyle = light() ? '#64748b' : '#94a3b8'; c.lineWidth = p ? 3 : 4; c.beginPath(); c.moveTo(h[0], h[1] - S * .17); c.lineTo(h[0] + sg * (h[1] - S * .17 - top) * .176, top - 10); c.stroke(); c.strokeStyle = '#b9834a'; c.lineWidth = p ? 6 : 8; c.beginPath(); c.arc(h[0] + sg * S * .012, h[1] - S * .085, S * .085, 0, 7); c.stroke(); c.restore(); }); var sh = P0('shR'), hr = P0('tipR'), x0 = Math.min(sh[0], hr[0]) - (p ? 14 : 18), x1 = Math.max(sh[0], hr[0]) + (p ? 10 : 14); c.save(); c.globalAlpha = z; c.strokeStyle = Q.f; c.lineWidth = 3; c.beginPath(); c.roundRect(x0, sh[1] - S * .20, x1 - x0, S * .36, 8); c.stroke(); c.restore(); label(c, 'the right arm', (x0 + x1) / 2, sh[1] + S * .16 + (p ? 18 : 24), { size: sz + 1, align: 'center', color: Q.f }); label(c, 'seen from behind', 12, H - (p ? 18 : 22), { size: p ? 14 : 16, color: K.MUT }); label(c, 'he holds still: ΣF = 0 and ΣM = 0', W - 12, H - (p ? 18 : 22), { size: sz - (p ? 1 : 0), align: 'right' });
  }, 3);
});
var FS = [['The arm, cut free', 'The arm is a straight line. It is horizontal. The shoulder is the axis, and the positive X and Y axes are shown.'], ['Draw the reaction forces', 'Vertical (Ry) and horizontal (Rx) reaction forces at the shoulder. Their size is not known yet.'], ['Draw the muscle force', 'Add vector direction, magnitude and point of application: 0.08 m from the shoulder, 40° below the negative X axis.'], ['Draw the gravitational force', 'Add the vector direction, magnitude and point of application: mg = 3.4 (9.81), 0.39 m from the shoulder.'], ['Draw the force of the rings', 'Add the vector direction, magnitude and point of application: 400 N, 0.88 m from the shoulder, 80° above the negative X axis.']];
D.register('fbd', function (node) {
  var b = fig(node, 1180, 484, 430, 640), ax = b.ax, st = 4;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, k = p ? 282 : 540, x = p ? 78 : 150, y = p ? 236 : 264, B = bodyV('cross', 0, { az: Math.PI }); ax.clear(); if (B) { var a = B.j.shR, S = p ? 330 : 560, h = [B.j.wrR[0] * .4 + B.j.tipR[0] * .6, B.j.wrR[1]], o = guy(c, 'cross', 0, x - a[0] * (k * .88 / (h[0] - a[0])), (p ? 60 : 58) + a[1] * (k * .88 / (h[0] - a[0])), k * .88 / (h[0] - a[0]), { az: Math.PI, part: 'arm', fade: [1 / .13, 0, -(a[0] + .015) / .13], box: [a[0], a[1] - .13, a[0] + .82, a[1] + .13] });  }
    fbd(c, x, y, k, st, { sz: sz, w: p ? 5 : 8, dims: true, hl: st ? st : null }); var F_ = FS[st], tx = p ? 14 : 800, ty = p ? 452 : 70; if (!p) { FS.forEach(function (f, i) { label(c, (i + 1) + '  ' + f[0], tx, 40 + i * 38, { size: i === st ? 21 : 18, color: i === st ? Q.f : i < st ? K.INK : tint(ink3(), .7) }); }); txt(c, F_[1], tx, 270, W - tx - 12, { size: 19 }); } else { label(c, (st + 1) + '  ' + F_[0], tx, ty, { size: 18, color: Q.f }); txt(c, F_[1], tx, ty + 30, W - 28, { size: 15 }); }
  }
  selfslide(node, b.ctl, 'Step', 4, 4, function (v) { return d0(v + 1) + ' of 5'; }, function (v) { st = Math.max(0, Math.min(4, Math.round(v))); draw(); }, function (q) { return Math.min(4, Math.floor((q % 16.5) / 2.8)); }); node._draw = draw; draw();
});
var FTC = ['Force', 'X component', 'Y component', 'Moment'], FTR = [['rings', '−400cos80°', '400sin80°', '400(0.88sin80°)'], ['gravity', '0', '−3.4(9.81)', '−3.4(9.81)(0.39)'], ['muscle', '−Mcos40°', '−Msin40°', '−M(0.08sin40°)'], ['Rx', 'Rx', '0', '0'], ['Ry', '0', 'Ry', '0']];
function ftab(c, x, y, w, h, R, o) { /* o.fill(i, j) shows a cell, o.hot(i, j) paints it, o.col paints a column */ var K = C(), Q = QT(), cw = [.16, .26, .26, .32], X = [x], i, j; for (j = 0; j < 4; j++) X.push(X[j] + cw[j] * w); for (i = 0; i <= R.length; i++) for (j = 0; j < 4; j++) { var y0 = y + i * h, hot = i ? o.hot && o.hot(i - 1, j) : false, cl = o.col === j && j > 0; if (hot || cl) { c.fillStyle = tint(Q.f, light() ? .13 : .26); c.fillRect(X[j], y0, X[j + 1] - X[j], h); } else if (!i) { c.fillStyle = tint(ink3(), .14); c.fillRect(X[j], y0, X[j + 1] - X[j], h); } c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.5; c.strokeRect(X[j], y0, X[j + 1] - X[j], h); c.restore(); var s = i ? R[i - 1][j] : (o.head || FTC)[j]; if (i && !(j === 0 || !o.fill || o.fill(i - 1, j))) continue; var sz = o.size; while (wtext(c, s, sz) > X[j + 1] - X[j] - 8 && sz > 9) sz -= .5; label(c, s, j ? (X[j] + X[j + 1]) / 2 : X[j] + 8, y0 + h / 2 + 1, { size: sz, align: j ? 'center' : 'left', color: hot || cl ? Q.f : i ? K.INK : K.MUT }); } }
D.register('tabout', function (node) {
  var b = fig(node, 660, 560, 430, 500, false), ax = b.ax, R = [['F1', 'F1x', 'F1y', 'M1'], ['F2', 'F2x', 'F2y', 'M2'], ['Rx', 'Rx', '0', '0'], ['Ry', '0', 'Ry', '0'], ['Total', '0', '0', '0']], E = [['ΣF', 'x', ' = 0'], ['ΣF', 'y', ' = 0'], ['ΣM', '', ' = 0']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21, i = still() ? 2 : Math.floor(s / 2.6) % 3, x = p ? 10 : 30, w = W - 2 * x, h = p ? 48 : 60, y = p ? 26 : 34; ax.clear(); ftab(c, x, y, w, h, R, { size: sz, col: i + 1, head: ['Forces', 'Fx', 'Fy', 'M'], hot: function (a) { return false; } }); var cx = x + w * [.29, .55, .84][i], yb = y + 6 * h; arrow(c, cx, yb + 8, cx, yb + (p ? 44 : 56), { color: Q.f, width: 5 }); subt(c, E[i], cx, yb + (p ? 68 : 84), { size: sz + 8, align: 'center', color: Q.f }); label(c, 'each column is one equation', x, H - (p ? 20 : 26), { size: sz - 1, color: K.MUT });
  }, 0);
});
/* the table fills itself: what is new, which force, and why */
var FSTEP = [[-1, [], 4, 'Now that we have drawn a comprehensive free body diagram we can use the information we have and the equations of static equilibrium to create a table'], [0, [1, 2], 4, 'Resolve the force of the rings into X and Y components. It points to the negative X side, and up.', 'comp'], [0, [3], 4, 'Determine the moment about the shoulder axis caused by the rings: the moment arm is 0.88sin80°.', 'arm'], [1, [1, 2], 3, 'Resolve the force of gravity. It is the mass times 9.81. It always acts directly downward and has a zero X component.'], [1, [3], 3, 'Determine the moment about the shoulder axis caused by gravity: clockwise, so it is negative.'], [2, [1, 2], 2, 'Resolve the muscle force into X and Y components. Both are negative: down, and towards the body.', 'comp'], [2, [3], 2, 'Determine the muscle moment: the moment arm is 0.08sin40°.', 'arm'], [3, [1, 2, 3], 1, 'The joint reaction forces are positive and they each have a zero moment because they act at the axis.'], [4, [1, 2, 3], null, 'The force table is now complete and should be consistent with the FBD.']];
D.register('forcetable', function (node) {
  var b = fig(node, 1180, 490, 430, 700), ax = b.ax, st = 8;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 18, S_ = FSTEP[st], k = p ? 270 : 400, x = p ? 78 : 104, y = p ? 118 : 150, ord = function (i, j) { for (var q = 1; q < FSTEP.length; q++) if (FSTEP[q][0] === i && FSTEP[q][1].indexOf(j) >= 0) return q; return 99; }; ax.clear(); fbd(c, x, y, k, 4, { sz: sz, w: p ? 5 : 7, dims: true, hl: st ? S_[2] : null }); var L = k * .20; if (S_[4] === 'comp') { var r = S_[2] === 4, a = (r ? 100 : 220) * DEG, o = [x + (r ? .88 : .08) * k, y], q = L * (r ? 1.25 : 1), e = [o[0] + Math.cos(a) * q, o[1] - Math.sin(a) * q], cl = r ? Q.l : Q.m; line(c, [o, [e[0], o[1]]], cl, 4, [6, 4]); line(c, [[e[0], o[1]], e], cl, 4, [6, 4]); } if (S_[4] === 'arm') { var r2 = S_[2] === 4, a2 = (r2 ? 100 : 220) * DEG, o2 = [x + (r2 ? .88 : .08) * k, y], u = [Math.cos(a2), -Math.sin(a2)], f = footOf([x, y], o2, u); line(c, [[o2[0] - u[0] * 20, o2[1] - u[1] * 20], [f[0] + u[0] * 14, f[1] + u[1] * 14]], K.MUT, 1.6, [5, 5]); line(c, [[x, y], f], Q.d, p ? 4 : 6); rightA(c, f, [x, y], u, p ? 8 : 11, Q.d); }
    var tx = p ? 10 : 590, tw = p ? W - 20 : W - tx - 10, th = p ? 34 : 44, ty = p ? 300 : 20; ftab(c, tx, ty, tw, th, FTR, { size: p ? 14 : 18, fill: function (i, j) { return ord(i, j) <= st; }, hot: function (i, j) { return S_[0] === i && (j === 0 || S_[1].indexOf(j) >= 0); } }); var yy = ty + 6 * th + (p ? 26 : 32); txt(c, S_[3], p ? 12 : tx, yy, p ? W - 24 : tw, { size: p ? 15 : 18, color: st ? K.INK : K.MUT }); if (st === 8) { var E = p ? 0 : 0; [['ΣF', 'x', ' = 0'], ['ΣF', 'y', ' = 0'], ['ΣM', '', ' = 0']].forEach(function (r, i) { subt(c, r, tx + tw * [.29, .55, .84][i], yy + (p ? 72 : 82), { size: p ? 18 : 24, align: 'center', color: Q.f }); }); label(c, 'three equations, three unknowns: M, Rx, Ry', p ? W / 2 : tx + tw / 2, yy + (p ? 104 : 122), { size: p ? 14 : 18, align: 'center', color: K.MUT }); }
  }
  selfslide(node, b.ctl, 'Build a force table', 8, 8, function (v) { return 'step ' + d0(v); }, function (v) { st = Math.max(0, Math.min(8, Math.round(v))); draw(); }, function (q) { return Math.min(8, Math.floor((q % 30) / 3)); }); node._draw = draw; draw();
});
D.register('advantage', function (node) {
  var b = fig(node, 1180, 470, 430, 680), ax = b.ax, d = .08;
  function Mu(v) { return (346.652 - 13.008) / (v * Math.sin(40 * DEG)); }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, k = p ? 330 : 470, x = p ? 40 : 60, y = p ? 150 : 210, m = Mu(d); ax.clear(); limbA(c, [x, y], [x + .88 * k, y], p ? 19 : 28, p ? 11 : 15); var mp = [x + d * k, y], A = Math.min(p ? 118 : 170, m / 6488 * (p ? 70 : 100)), a = 220 * DEG; arrow(c, mp[0], mp[1], mp[0] + Math.cos(a) * A * .55, mp[1] - Math.sin(a) * A, { color: Q.m, width: p ? 7 : 11 }); arrow(c, x + .88 * k, y - 12, x + .88 * k - 9, y - (p ? 54 : 74), { color: Q.l, width: p ? 5 : 7 }); label(c, '400 N', x + .88 * k - 8, y - (p ? 70 : 92), { size: sz, align: 'center', color: Q.l }); pinD(c, x, y, p ? 8 : 11); span(c, x, y - (p ? 40 : 56), mp[0], y - (p ? 40 : 56), Q.m); label(c, fmt(d * 100, 0) + ' cm', mp[0] + 10, y - (p ? 40 : 56), { size: sz, color: Q.m }); var yb = y + (p ? 56 : 0) + (p ? 0 : 130); if (!p) { span(c, x, yb, x + .88 * k, yb, Q.l); label(c, '88 cm', x + .44 * k, yb, { size: sz, align: 'center', color: Q.l, plate: true }); label(c, 'the rings pull ' + fmt(.88 / d, 0) + ' times further out', x, yb + 50, { size: 19, color: K.MUT }); }
    part(ax, p ? 62 : 660, p ? 306 : 64, W - 14, H - (p ? 54 : 58), 0, .20, 0, 20000); ax.frame({ grid: true, xticks: [0, .05, .10, .15, .20], yticks: [0, 5000, 10000, 15000, 20000], xlabel: 'Muscle insertion, from the shoulder (m)', yfmt: function (v) { return d0(v / 1000) + ' kN'; } }); label(c, 'muscle force needed', p ? 14 : 600, p ? 280 : 28, { size: p ? 15 : 19, color: Q.m }); var L = [], v; for (v = .026; v <= .2; v += .002) L.push([v, Mu(v)]); ax.poly(L, { color: Q.m, width: p ? 4 : 5.5 }); line(c, [[ax.X(d), ax.Y(0)], [ax.X(d), ax.Y(Math.min(20000, m))]], K.MUT, 1.8, [5, 5]); dot(c, ax.X(d), ax.Y(Math.min(20000, m)), p ? 8 : 10, Q.m); label(c, d0(m) + ' N', ax.X(d) + 14, ax.Y(Math.min(20000, m)) - (p ? 12 : 16), { size: sz + 8, color: Q.m, plate: true }); label(c, fmt(m / 400, 1) + ' × the force of the rings', ax.X(.2) - 6, ax.Y(17400), { size: sz + 1, align: 'right' });
  }
  selfslide(node, b.ctl, 'Muscle insertion', 180, 80, function (v) { return fmt(Math.max(30, v) / 10, 1) + ' cm'; }, function (v) { d = Math.max(30, v) / 1000; draw(); }, function (q) { return keyE(q % 10, [[0, 80], [1.8, 80], [4, 35], [5.4, 35], [8, 160], [8.6, 160], [10, 80]]); }); node._draw = draw; draw();
});
/* the four forces to scale */
D.register('scale4', function (node) {
  var b = fig(node, 1180, 170, 430, 270, false), ax = b.ax, R = [['muscle', 6488, 'm', '195 × the weight of the arm'], ['shoulder joint', 6318, 'f', 'about 9 × body weight'], ['rings', 400, 'l', ''], ['weight of the arm', 33, 't', '']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, z = still() ? 1 : ease((s % 7) / 1.6); ax.clear(); R.forEach(function (r, i) { var y = p ? 14 + i * 66 : 8 + i * 41, x = p ? 12 : 210, w = (p ? W - 24 : 640) * r[1] / 6488 * z, h = p ? 24 : 28; label(c, r[0], p ? 12 : 196, p ? y + 2 : y + h / 2, { size: sz, align: p ? 'left' : 'right', color: Q[r[2]] }); c.fillStyle = Q[r[2]]; c.fillRect(x, p ? y + 14 : y, Math.max(2, w), h); label(c, d0(r[1]) + ' N' + (r[3] ? ':  ' + r[3] : ''), p ? W - 12 : x + Math.max(2, w) + 12, p ? y + 2 : y + h / 2, { size: p ? 14 : 18, align: p ? 'right' : 'left', color: K.INK }); });
  }, 2);
});
/* ============================================================
   THREE MORE, FROM THE TUTOR
   ============================================================ */
var TQ = [{ n: 'Forearm', a: 0, m: [.03, 90], l: [.13, -90, 20], q: 'What muscle force holds a 20 N forearm?', L: ['F (0.03) − 20 (0.13) = 0', 'F = 2.6 / 0.03', 'F = 86.7 N'], ml: '0.03 m', ll: '0.13 m', len: .30, k: 1.0 }, { n: 'Shoulder', a: 0, m: [.12, 30, 400], l: [.40, -90, 60], q: 'The deltoid pulls with 400 N at 30°. What does the joint carry?', L: ['400 (0.12) sin30° − 60 (0.40) = 24 − 24 = 0', 'Rx = −400cos30° = −346.4 N', 'Ry = 60 − 400sin30° = −140 N,   R = 373.6 N'], ml: '0.12 m', ll: '0.40 m', len: .62, k: .52, back: 1 }, { n: 'Tilted forearm', a: 37, m: [.07, 47], l: [.28, -90, 100], q: 'The forearm is tilted by 37° and the muscle pulls at 47° to it. What is F?', L: ['100 (0.28) cos37° = 22.4 N·m', 'F (0.07) sin47° = 22.4  (θ to the bone)', 'F = 468 N'], ml: '0.07 m', ll: '0.28 m', len: .32, k: .74, rel: 1 }];
/* recorded steps of one problem: q goes from 0 to 4 */
D.register('tutorq', function (node) {
  var b = fig(node, 1180, 440, 430, 600), ax = b.ax, i = 0, z = 4, hand = false;
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, q = TQ[i], S = (p ? 1080 : 1500) * q.k, x = p ? 60 : 110, y = p ? (q.a ? 246 : 214) : q.a ? 292 : 226, u = [Math.cos(q.a * DEG), -Math.sin(q.a * DEG)], at = function (d) { return [x + u[0] * d * S, y + u[1] * d * S]; }; ax.clear(); if (q.a) { line(c, [[x, y], [x + .25 * S, y]], K.MUT, 1.8, [6, 5]); bow(c, x, y, p ? 60 : 90, 0, q.a * DEG, K.MUT, 2, false); label(c, '37°', x + (p ? 70 : 104), y - (p ? 20 : 28), { size: sz }); } limbA(c, [x, y], at(q.len), p ? 15 : 22, p ? 10 : 14); pinD(c, x, y, p ? 9 : 12); var m = at(q.m[0]), l = at(q.l[0]), ma = (q.rel ? q.a + 180 - q.m[1] : q.back ? 180 - q.m[1] : q.m[1]) * DEG, A = p ? 84 : 118; if (z > .3) { arrow(c, m[0], m[1], m[0] + Math.cos(ma) * A, m[1] - Math.sin(ma) * A, { color: Q.m, width: p ? 6 : 9 }); label(c, q.m[2] ? q.m[2] + ' N' : 'F', m[0] + Math.cos(ma) * A + (Math.cos(ma) < -.3 ? 0 : 10), m[1] - Math.sin(ma) * A - (p ? 12 : 16), { size: sz + 4, align: Math.cos(ma) < -.3 ? 'center' : 'left', color: Q.m }); if (q.rel) { bow(c, m[0], m[1], p ? 34 : 46, ma, (180 + q.a) * DEG, Q.m, 2.4, false); label(c, '47°', m[0] - (p ? 40 : 56), m[1] - (p ? 22 : 30), { size: sz - 1, align: 'center', color: Q.m }); } if (q.back) bow(c, m[0], m[1], p ? 48 : 66, ma, Math.PI, Q.m, 2.4, false); if (q.back) label(c, '30°', m[0] - (p ? 62 : 84), m[1] - (p ? 25 : 35), { size: sz - 1, align: 'right', color: Q.m }); arrow(c, l[0], l[1], l[0], l[1] + (p ? 62 : 84), { color: Q.l, width: p ? 6 : 9 }); label(c, q.l[2] + ' N', l[0] + (p ? 10 : 14), l[1] + (p ? 54 : 74), { size: sz + 2, color: Q.l }); }
    if (!q.a) { var yy = y + (p ? 84 : 104); span(c, x, yy, m[0], yy, Q.d); label(c, q.ml, x + 4, yy + (p ? 18 : 22), { size: sz - 1, color: Q.d }); span(c, x, yy + (p ? 38 : 46), l[0], yy + (p ? 38 : 46), Q.d); label(c, q.ll, (x + l[0]) / 2, yy + (p ? 56 : 68), { size: sz - 1, align: 'center', color: Q.d }); } else { label(c, q.ml, m[0] - (p ? 14 : 18), m[1] - (p ? 58 : 80), { size: sz - 1, color: Q.d }); label(c, q.ll, l[0] - (p ? 16 : 22), l[1] - (p ? 22 : 30), { size: sz - 1, align: 'right', color: Q.d }); line(c, [[l[0], l[1]], [l[0], y]], K.MUT, 1.5, [5, 5]); line(c, [[x, y], [l[0], y]], Q.d, 4); label(c, '0.28 cos37°', (x + l[0]) / 2 + (p ? 10 : 20), y + (p ? 20 : 26), { size: sz - 1, align: 'center', color: Q.d }); }
    var tx = p ? 14 : 640, ty = p ? 400 : 60; txt(c, q.q, tx, p ? 24 : ty, p ? W - 28 : W - tx - 10, { size: p ? 15 : 21, color: K.MUT }); q.L.forEach(function (s, j) { var a_ = ease(z - 1 - j * .9); if (a_ <= 0) return; c.save(); c.globalAlpha = a_; var fz = (j === 2 ? 4 : 0) + (p ? 15.5 : 23); while (wtext(c, s, fz) > W - tx - 10) fz -= .5; label(c, s, tx, (p ? 432 : 176) + j * (p ? 38 : 62), { size: fz, color: j === 2 ? Q.f : K.INK }); c.restore(); });
  }
  var sg_ = seg(ctlRow(b.ctl), TQ.map(function (q, j) { return [String(j), q.n]; }), '0', function (v) { i = +v; hand = true; t0 = 0; draw(); }); keepOut(sg_); var raf, t0; function loop(ts) { if (!t0) t0 = ts; var q = (ts - t0) / 1000; if (!hand) { var j = Math.floor(q / 8) % 3; if (j !== i) { i = j; Array.prototype.forEach.call(sg_.children, function (x, k) { x.classList.toggle('on', k === j); }); } } z = q % 8; draw(); raf = requestAnimationFrame(loop); } node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); z = 6; draw(); }; node._draw = draw; z = 6; draw();
});
/* ============================================================
   A MEASURED FOOT
   ============================================================ */
D.register('achilles', function (node) {
  var b = fig(node, 1180, 490, 430, 740), ax = b.ax, st = .755, da = 5, BW = ZW.mass_kg * G;
  function at_(i) { var M_ = Math.max(0, ZW.mom[i]), T = M_ / (da / 100), k = ZW.knee[i], a = ZW.ank[i], d = [k[0] - a[0], k[1] - a[1]], L = Math.hypot(d[0], d[1]); d = [d[0] / L, d[1] / L]; return { T: T, d: d, J: [-(T * d[0] + ZW.fx[i]), -(T * d[1] + ZW.fy[i])], M: M_ }; }
  function draw() {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = Math.max(0, Math.min(ZW.ng - 4, Math.round(st * (ZW.ng - 1)))), u = i / 240 / 1.1344, S = p ? 560 : 760, gy = p ? 372 : 452, x0 = p ? 170 : 240, r = at_(i), B = window.P3 && P3.body ? P3.body('s16', u, {}) : null, kf = (p ? .068 : .088); ax.clear(); ground(c, 8, p ? W - 8 : 520, gy, K); if (!B) return; var a = B.j.ankR, P = guy(c, 's16', u, x0 - a[0] * S, gy, S, { box: [a[0] - .24, -.03, a[0] + .21, .44] }), A = P('ankR'), kn = P('kneeR'), d = [kn[0] - A[0], kn[1] - A[1]], L = Math.hypot(d[0], d[1]), dd = [d[0] / L, d[1] / L], n = [dd[1], -dd[0]], h = [A[0] + n[0] * S * da / 100, A[1] + n[1] * S * da / 100], he = P('heelR'), to = P('toeR'), f = (ZW.cx[i] - ZW.heel[i][0]) / (ZW.toe[i][0] - ZW.heel[i][0] || 1), o = [A[0] + (ZW.cx[i] - ZW.ank[i][0]) * S / 100, gy]; var F = Math.hypot(ZW.fx[i], ZW.fy[i]); line(c, [A, h], Q.d, p ? 4 : 5); if (r.T > 30) { arrow(c, h[0], h[1], h[0] + dd[0] * r.T * kf, h[1] + dd[1] * r.T * kf, { color: Q.m, width: p ? 7 : 10 }); label(c, 'tendon', h[0] + dd[0] * r.T * kf - (p ? 10 : 14), h[1] + dd[1] * r.T * kf + 6, { size: sz, align: 'right', color: Q.m, plate: true }); } arrow(c, o[0], o[1], o[0] + ZW.fx[i] * kf, o[1] - ZW.fy[i] * kf, { color: Q.l, width: p ? 6 : 9 }); label(c, 'ground', o[0] + (p ? 12 : 16), o[1] - ZW.fy[i] * kf + 8, { size: sz, color: Q.l, plate: true }); var J = r.J; arrow(c, A[0] - J[0] * kf, A[1] + J[1] * kf, A[0], A[1], { color: Q.f, width: p ? 7 : 10 }); label(c, 'joint', A[0] - J[0] * kf + (p ? 12 : 16), A[1] + J[1] * kf + 10, { size: sz, color: Q.f, plate: true }); pinD(c, A[0], A[1], p ? 7 : 10);
    var X1 = p ? 12 : 580; part(ax, p ? 46 : 620, p ? 474 : 128, W - 14, H - (p ? 52 : 56), 0, 100, 0, 6); ax.frame({ grid: true, xticks: [0, 20, 40, 60, 80, 100], yticks: [0, 2, 4, 6], xlabel: 'Stance phase (%)' }); var LJ = [], LT = [], LG = [], j; for (j = 0; j < ZW.ng - 3; j++) { var q = at_(j), xx = 100 * j / (ZW.ng - 1); LT.push([xx, q.T / BW]); LJ.push([xx, Math.hypot(q.J[0], q.J[1]) / BW]); LG.push([xx, Math.hypot(ZW.fx[j], ZW.fy[j]) / BW]); } [[LJ, Q.f], [LT, Q.m], [LG, Q.l]].forEach(function (r_) { ax.poly(r_[0], { color: r_[1], width: p ? 4 : 5 }); }); line(c, [[ax.X(st * 100), ax.Y(0)], [ax.X(st * 100), ax.Y(6)]], K.MUT, 1.6); [[LJ, Q.f], [LT, Q.m], [LG, Q.l]].forEach(function (r_) { var v = r_[0][Math.min(i, r_[0].length - 1)]; dot(c, ax.X(v[0]), ax.Y(v[1]), p ? 6 : 8, r_[1]); }); label(c, 'force, in body weights', X1, p ? 412 : 26, { size: p ? 14 : 18 }); [['joint', LJ, Q.f], ['tendon', LT, Q.m], ['ground', LG, Q.l]].forEach(function (r_, m) { label(c, r_[0] + ' ' + fmt(r_[1][Math.min(i, r_[1].length - 1)][1], 1), X1 + m * (p ? 134 : 190), p ? 440 : 66, { size: p ? 17 : 24, color: r_[2] }); });
  }
  selfslide(node, b.ctl, 'Stance phase', 100, 76, function (v) { return d0(v) + ' %'; }, function (v) { st = v / 100; draw(); }, function (q) { var t = q % 6.4; return Math.min(97, t * 19); }); slider(b.ctl, 'Moment arm of the tendon', 35, 65, 1, 50, function (v) { return fmt(v / 10, 1) + ' cm'; }, function (v) { da = v / 10; draw(); }); node._draw = draw; draw();
});
D.register('lift', function (node) {
  var b = fig(node, 660, 440, 430, 420, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, S = p ? 220 : 270, gy = H - (p ? 46 : 48), x = p ? 104 : 170, z = still() ? .5 : .5 - .5 * Math.cos(s * 1.1), P; ax.clear(); ground(c, 10, W - 10, gy, K); P = guy(c, 'snatch', .02 + .015 * z, x, gy, S, { who: 'nia' }); if (!P.B) return; var br = P3.pt('snatch', .02 + .015 * z, 'bar', { who: 'nia' }), h = br ? P.at(br) : P('tipR'), hp = P('hips'), nk = P('neck'), l5 = [hp[0] + (nk[0] - hp[0]) * .16, hp[1] + (nk[1] - hp[1]) * .16], d = [nk[0] - hp[0], nk[1] - hp[1]], L = Math.hypot(d[0], d[1]); d = [d[0] / L, d[1] / L]; var n = [d[1], -d[0]], m = [l5[0] + n[0] * S * .055, l5[1] + n[1] * S * .055]; arrow(c, m[0] + d[0] * (p ? 84 : 104), m[1] + d[1] * (p ? 84 : 104), m[0], m[1], { color: Q.m, width: p ? 7 : 9 }); pinD(c, l5[0], l5[1], p ? 7 : 9); var yy = l5[1]; line(c, [[h[0], h[1]], [h[0], yy - 4]], K.MUT, 1.6, [5, 5]); span(c, l5[0], yy, h[0], yy, Q.d); arrow(c, h[0], h[1] - (p ? 20 : 26), h[0], h[1] + (p ? 40 : 50), { color: Q.l, width: p ? 6 : 8 }); var tx = p ? 250 : 380; label(c, 'the load has a long arm', tx, p ? 60 : 70, { size: sz, color: Q.d }); label(c, 'the back muscles have', tx, p ? 92 : 108, { size: sz, color: Q.m }); label(c, 'about 5 cm', tx, p ? 114 : 132, { size: sz, color: Q.m }); label(c, 'so the spine carries', tx, p ? 148 : 172, { size: sz, color: Q.f }); label(c, 'many times the load', tx, p ? 170 : 196, { size: sz, color: Q.f });
  }, 1);
});
D.register('angsign', function (node) {
  var b = fig(node, 660, 400, 430, 430, false), ax = b.ax, L = [['rings', 100, '80° above the negative x axis', 'l'], ['muscle', 220, '40° below the negative x axis', 'm']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QT(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, T = 6, i = still() ? 0 : Math.floor(s / T) % 2, t = still() ? 5 : s % T, r = L[i], a = r[1] * ease((t - .4) / 2.2), R = p ? 104 : 142, x = p ? 126 : 178, y = p ? 160 : 194, e = on(x, y, R, a * DEG), col = Q[r[3]]; ax.clear(); line(c, [[x - R - 18, y], [x + R + 18, y]], K.MUT, 1.8); line(c, [[x, y - R - 18], [x, y + R + 18]], K.MUT, 1.8); label(c, 'x', x + R + (p ? 6 : 26), y + (p ? 16 : 0), { size: sz }); label(c, 'y', x, y - R - 28, { size: sz, align: 'center' }); ring(c, x, y, R, K.GRID, 1.6, [5, 5]); bow(c, x, y, R * .36, 0, a * DEG, Q.t, 4, true); label(c, 'θ = ' + d0(a) + '°', x + R * .42, y - R * .42, { size: sz + 1, color: Q.t, plate: true }); line(c, [[x, y], [e[0], y]], Q.f, 6); line(c, [[e[0], y], e], Q.d, 6); arrow(c, x, y, e[0], e[1], { color: col, width: p ? 6 : 8 }); var tx = p ? 268 : 370, C_ = Math.cos(a * DEG), S_ = Math.sin(a * DEG); label(c, r[0] + ':', tx, p ? 40 : 46, { size: sz + 5, color: col }); txt(c, r[2], tx, p ? 68 : 80, W - tx - 6, { size: p ? 14 : 16, color: K.MUT }); label(c, 'cos θ = ' + num(C_, 2), tx, p ? 150 : 170, { size: sz + 3, color: Q.f }); label(c, C_ < -.005 ? 'to the left: minus' : 'to the right: plus', tx, p ? 172 : 196, { size: p ? 14 : 16, color: Q.f }); label(c, 'sin θ = ' + num(S_, 2), tx, p ? 214 : 246, { size: sz + 3, color: Q.d }); label(c, S_ < -.005 ? 'down: minus' : 'up: plus', tx, p ? 236 : 272, { size: p ? 14 : 16, color: Q.d }); label(c, 'the signs come by themselves', W / 2, H - (p ? 24 : 20), { size: sz, align: 'center' });
  }, 5);
});



D.boot();

})();
