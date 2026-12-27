/* ============================================================
   EPHE 341 — Muscle mechanics
   Interactive figures. Needs deck-core.js. No other dependencies.
   Force-length blue, force-velocity red, force-time green, activation orange,
   passive tissue violet. Every figure uses the same model, M, with the
   constants of the Virtual Muscle Lab.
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
function floorline(c, x0, x1, y, K) { c.save(); c.fillStyle = light() ? '#e4e8e2' : '#24364f'; c.fillRect(x0, y, x1 - x0, 9); c.restore(); line(c, [[x0, y], [x1, y]], K.INK, 2.4); }

/* ---------------- people: a measured body drawn with simple limbs ----------------
   J(name) gives a joint on the canvas as [x, y, depth]; S is pixels in a metre */
function bodyCols() {
  return light()
    ? { skin: '#c79f83', skin2: '#b18a70', shirt: '#7d93ad', shirt2: '#667c96', leg: '#59647a', leg2: '#465064', shoe: '#2f3642' }
    : { skin: '#b08d74', skin2: '#947460', shirt: '#6d86a6', shirt2: '#4f647f', leg: '#56637c', leg2: '#3f4a60', shoe: '#1d2532' };
}
function limb(c, a, b, w, col) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
function person3(c, J, S, o) {
  o = o || {}; var B = bodyCols(), k = o.fat || 1; if (o.shirt) { B.shirt = o.shirt; B.shirt2 = shade(o.shirt, -.22); }
  function side(s, far) {
    var hip = J('hip' + s), kn = J('knee' + s), an = J('ank' + s), he = J('heel' + s), mt = J('mt' + s), to = J('toe' + s);
    limb(c, he, mt, .075 * S, B.shoe); limb(c, mt, to, .06 * S, B.shoe); limb(c, an, he, .07 * S, B.shoe);
    limb(c, kn, an, .1 * S * k, far ? B.leg2 : B.leg); limb(c, hip, kn, .15 * S * k, far ? B.leg2 : B.leg);
  }
  function armOf(s, far) {
    var sh = J('sh' + s), e = J('el' + s), w = J('wr' + s);
    limb(c, e, w, .065 * S * k, far ? B.skin2 : B.skin); limb(c, sh, e, .09 * S * k, far ? B.shirt2 : B.shirt);
    c.fillStyle = far ? B.skin2 : B.skin; c.beginPath(); c.arc(w[0], w[1], .045 * S, 0, 7); c.fill();
  }
  var near = J('shL')[2] > J('shR')[2] ? 'L' : 'R', far = near === 'L' ? 'R' : 'L';
  c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; armOf(far, true); side(far, true);
  var n = J('neck'), h = J('head'), q = [J('hipR'), J('hipL'), J('shL'), J('shR')], hc = [n[0] + (h[0] - n[0]) * .62, n[1] + (h[1] - n[1]) * .62];
  limb(c, n, hc, .1 * S, B.skin); c.fillStyle = c.strokeStyle = B.shirt; c.lineJoin = 'round'; c.lineWidth = .15 * S * k;
  c.beginPath(); q.forEach(function (v, i) { c[i ? 'lineTo' : 'moveTo'](v[0], v[1]); }); c.closePath(); c.fill(); c.stroke();
  side(near, false); c.fillStyle = B.skin; c.beginPath(); c.ellipse(hc[0], hc[1], .09 * S, .118 * S, 0, 0, 7); c.fill(); armOf(near, false); c.restore();
}



/* text with small letters, at the left, the right or the middle */
function subw(c, parts, size) { var w = 0; parts.forEach(function (p, i) { w += wtext(c, p, i % 2 ? size * .75 : size) + 1; }); return w; }
function subt(c, parts, x, y, o) { var w = subw(c, parts, o.size); x = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x; if (o.plate) { c.save(); c.fillStyle = C().PLATE; c.globalAlpha = .88; c.fillRect(x - 4, y - o.size * .7, w + 8, o.size * 1.5); c.restore(); } return sub(c, parts, x, y, o); }
function dot(c, x, y, r, col) { c.save(); c.fillStyle = '#fff'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); }
function tint(col, a) { var n = parseInt(col.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function flat(col) { return light() ? { g: '#e4e8e2', f: '#dfe9d8' }[col] : { g: '#24364f', f: '#21402f' }[col]; }
/* one colour for each quantity, everywhere in this lecture */
function EC() { var K = C(); return { k: K.BLUE, g: K.ORG, e: K.VIO, w: K.GRN, p: K.ACC }; }
/* a measuring line with arrows at both ends */
function span(c, x0, y0, x1, y1, col) { var mx = (x0 + x1) / 2, my = (y0 + y1) / 2; arrow(c, mx, my, x0, y0, { color: col, width: 2.4 }); arrow(c, mx, my, x1, y1, { color: col, width: 2.4 }); }
function ground(c, x0, x1, y, K, kind) { c.save(); c.fillStyle = flat(kind || 'g'); c.fillRect(x0, y, x1 - x0, 12); c.restore(); line(c, [[x0, y], [x1, y]], K.INK, 2.4); }


/* ---------------- the people -----------------------------------------------
   Pictures of a 3D body (MakeHuman, CC0), one sheet of frames for each movement.
   Walking, running, the squat, the jump and the repeated jumps are measured
   (SUSU youth motion dataset, UVic); the other movements are solved from the
   positions of the hands and the feet. PM: n frames, w h of one frame, r frames
   in a row, s pixels per metre, x0 z1 the top left corner in metres from the
   origin (on the floor under the body), p the points of each frame. */
var PM = {"arm":{"n":30,"w":520,"h":720,"r":7,"s":900,"x0":-0.1247,"z1":1.4826,"p":[{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0316,0.859],"h":[0.0432,0.7748]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0516,0.8624],"h":[0.0696,0.7794]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0712,0.8675],"h":[0.0955,0.786]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0904,0.8741],"h":[0.1208,0.7947]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.109,0.8822],"h":[0.1453,0.8054]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1269,0.8917],"h":[0.1689,0.818]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.144,0.9027],"h":[0.1914,0.8325]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1602,0.915],"h":[0.2128,0.8487]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1754,0.9286],"h":[0.2329,0.8666]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1895,0.9433],"h":[0.2515,0.886]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2024,0.9591],"h":[0.2685,0.9069]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2141,0.9759],"h":[0.2839,0.9291]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2244,0.9937],"h":[0.2975,0.9525]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2333,1.0121],"h":[0.3093,0.9769]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2408,1.0313],"h":[0.3192,1.0022]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2469,1.051],"h":[0.3272,1.0282]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2513,1.0712],"h":[0.3331,1.0547]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2543,1.0916],"h":[0.3369,1.0817]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2556,1.1123],"h":[0.3387,1.109]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2554,1.133],"h":[0.3384,1.1363]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2536,1.1537],"h":[0.3361,1.1636]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2502,1.1741],"h":[0.3316,1.1906]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2453,1.1943],"h":[0.3251,1.2172]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2389,1.214],"h":[0.3166,1.2432]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.231,1.2332],"h":[0.3062,1.2684]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2216,1.2517],"h":[0.2939,1.2928]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2109,1.2694],"h":[0.2797,1.3162]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1989,1.2862],"h":[0.2639,1.3384]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1856,1.302],"h":[0.2464,1.3593]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1712,1.3167],"h":[0.2274,1.3787]}]}};
var PI = {}, PCYC = { run: 1, fast: 1, walk: 1, carry: 1, haul: 1, up: 1, down: 1, upfast: 1, bound: 1, climb: 1, hop: 1 };
/* the sheets are only fetched for the slides around the one that is shown, and the others are let go again */
var PLOAD = {}, PUSE = {}, PON = false, PALL = /print-pdf/i.test(location.search);
function pnear() { var all = window.Reveal && Reveal.getSlides ? Reveal.getSlides() : [], i = all.indexOf(window.Reveal && Reveal.getCurrentSlide ? Reveal.getCurrentSlide() : null), q = PALL || i < 0 ? all : all.slice(Math.max(0, i - 1), i + 3), o = []; q.forEach(function (s) { Array.prototype.push.apply(o, s.querySelectorAll('.iplot')); }); return o; }
function pdraw() { pnear().forEach(function (n) { if (n._draw) { try { n._draw(); } catch (e) {} } }); }
var pagain = (function () { var w = 0; return function () { clearTimeout(w); w = setTimeout(pdraw, 30); }; })();
function pimg(f) { PUSE[f] = 1; if (PI[f] || PLOAD[f] || !PON) return PI[f]; var im = PLOAD[f] = new Image(); im.onload = function () { delete PLOAD[f]; PI[f] = im; pagain(); }; im.onerror = function () { delete PLOAD[f]; }; im.src = 'assets/people/' + f + '.webp?v=20261226d'; }
function pslide() { PON = true; PUSE = {}; pdraw(); if (!PALL) setTimeout(function () { Object.keys(PI).forEach(function (f) { if (!PUSE[f] && Object.keys(PI).length > 9) delete PI[f]; }); }, 1500); }
if (window.Reveal) { Reveal.on('ready', pslide); Reveal.on('slidechanged', pslide); if (Reveal.isReady && Reveal.isReady()) setTimeout(pslide, 0); } window.addEventListener('load', function () { setTimeout(pslide, 60); });
function pframe(name, u) { var m = PM[name]; return PCYC[name] ? Math.floor(((u % 1) + 1) % 1 * m.n) % m.n : Math.max(0, Math.min(m.n - 1, Math.round(u * (m.n - 1)))); }
/* a moment between two pictures: everything that has a number goes smoothly from one to the next */
function pmix(a, b, t) { if (typeof a === 'number') return typeof b === 'number' ? a + (b - a) * t : a; if (Array.isArray(a)) return Array.isArray(b) && b.length === a.length ? a.map(function (v, i) { return pmix(v, b[i], t); }) : a; if (a && typeof a === 'object') { var o = {}; Object.keys(a).forEach(function (k) { o[k] = b && b[k] != null ? pmix(a[k], b[k], t) : a[k]; }); return o; } return a; }
/* the 3D bodies of ../../hub/people.js; where they cannot be drawn, the pictures in assets/people take over */
var PNM = {}; window.CAST = {"arm": "marcus"};
function p3on(name) { return !!(window.P3 && P3.ok(PNM[name] || name)); }
function pri(v, name) { return p3on(name || 'arm') ? v : Math.round(v); }
/* all points of the body at the moment u (or only the point k) */
function pat(name, u, o, k) {
  var m = PM[name]; if (!p3on(name)) return m.p[pframe(name, u)] || {}; var n = m.n, cy = PCYC[name], f = cy ? ((u % 1) + 1) % 1 * n : Math.max(0, Math.min(1, u)) * (n - 1), i = Math.min(Math.floor(f), n - 1), P = m.p.length ? pmix(m.p[i] || {}, m.p[cy ? (i + 1) % n : Math.min(n - 1, i + 1)] || {}, f - i) : {}, q = PNM[name] || name; (k ? [k] : P3.keys(q, o)).forEach(function (j) { var v = P3.pt(q, u, j, o); if (v) P[j] = v; }); return P;
}
/* the person of one moment in the frame of its picture */
function pblit(c, name, u, dx, dy, dw, dh, o) {
  if (window.P3 && P3.wait) return; if (!PON) return; var m = PM[name]; o = o || {}; if (p3on(name) && P3.blit(c, PNM[name] || name, u, dx, dy, dw, dh, m.x0, m.z1, dw / (m.w / m.s), o)) return; var i = pframe(name, u), im = pimg(name + (o.alt && m.alt ? '-o' : '')); if (im) c.drawImage(im, (i % m.r) * m.w, Math.floor(i / m.r) * m.h, m.w, m.h, dx, dy, dw, dh);
}
document.addEventListener('people-ready', function () { pagain(); });
/* draw a person: u is the part of the cycle or of the clip, x and gy the place of the origin, S pixels per metre.
   o: flip, alpha, alt (somebody else in an orange shirt), who, wide, floor (y of the ground, for a shadow). Gives back a function: name of a point -> [x, y] */
function who(c, name, u, x, gy, S, o) {
  o = o || {}; var m = PM[name], k = S / m.s, f = o.flip ? -1 : 1, wd = o.wide || 1, P = pat(name, u, o);
  if (o.floor != null && P.com) { var q = Math.max(0, Math.min(1, 1 - (o.floor - gy) / S / .8)); c.save(); c.fillStyle = light() ? '#0f172a' : '#000'; c.globalAlpha = (light() ? .10 : .35) * q * (o.alpha || 1); c.beginPath(); c.ellipse(x + f * P.com[0] * S, o.floor + .012 * S, .30 * S * wd, .035 * S, 0, 0, 7); c.fill(); c.restore(); }
  c.save(); c.imageSmoothingQuality = 'high'; if (o.alpha != null) c.globalAlpha *= o.alpha; c.translate(x, gy); c.scale(f * wd, 1); pblit(c, name, u, m.x0 * S, -m.z1 * S, m.w * k, m.h * k, o); c.restore();
  return function (n) { var a = P[n]; return a ? [x + f * wd * a[0] * S, gy - a[1] * S] : [x, gy]; };
}


/* ---------------- small tools of this lecture ---------------------------- */
var DEG = Math.PI / 180, TAU = 2 * Math.PI;
/* a part of a circle, angles counterclockwise in radians; head: a point at the end */
function bow(c, x, y, r, a0, a1, col, w, head) {
  if (Math.abs(a1 - a0) < .004) return; var h = head ? Math.min(Math.abs(a1 - a0) * r * .6, 6 + w * 2.4) / r * (a1 > a0 ? 1 : -1) : 0, e = a1 - h * .8; c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, -a0, -e, a1 > a0); c.stroke();
  if (head) { var b = a1 - h, k = 4 + w * 1.25; c.beginPath(); c.moveTo(x + r * Math.cos(a1), y - r * Math.sin(a1)); c.lineTo(x + (r + k) * Math.cos(b), y - (r + k) * Math.sin(b)); c.lineTo(x + (r - k) * Math.cos(b), y - (r - k) * Math.sin(b)); c.closePath(); c.fill(); } c.restore();
}
function pie(c, x, y, r, a0, a1, col) { c.save(); c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, -a0, -a1, a1 > a0); c.closePath(); c.fill(); c.restore(); }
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
function text2(c, a, b, x, y, col, sz) { label(c, a, x, y, { size: sz, color: C().MUT }); label(c, b, x, y + sz * 1.45, { size: sz * 1.45, color: col }); }

/* ============================================================
   THE MUSCLE MODEL: one place for every curve of the lecture
   ============================================================ */
var M = { L0: .084, F0: 1871, VX: 10, AF: .30, TAU_A: 10, TAU_D: 40, SIGMA: 20 };
/* active force against length, from the overlap of the filaments (the corners of the curve on the slide) */
var FLP = [[.58, 0], [.77, .80], [.92, 1], [1.07, 1], [1.70, 0]];
function flA(x) { if (x <= FLP[0][0] || x >= FLP[4][0]) return 0; for (var i = 1; i < 5; i++) if (x <= FLP[i][0]) { var a = FLP[i - 1], b = FLP[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 0; }
function flP(x) { if (x <= 1) return 0; return Math.min(1.6, (Math.exp(3.2 * (x - 1) / .6) - 1) / (Math.exp(3.2) - 1)); }
/* force against velocity: v is a part of vmax, positive when the muscle shortens */
function fvA(v, af) { af = af || M.AF; return v >= 0 ? Math.max(0, (1 - v) / (1 + v / af)) : 1.8 - .8 * (1 + v) / (1 - 7.56 * .21 * v); }
function activate(E, dt, ta, td) { var a = [0], i; for (i = 1; i < E.length; i++) { var u = E[i - 1], p = a[i - 1]; a.push(u + (p - u) * Math.exp(-dt / (u >= p ? ta : td))); } return a; }
function MC() { var K = C(); return { l: K.BLUE, v: K.ACC, t: K.GRN, a: K.ORG, p: K.VIO, m: light() ? '#a63d33' : '#d9695d' }; }
function curve(ax, f, a, b, o) { var L = [], i; for (i = 0; i <= 120; i++) { var x = a + (b - a) * i / 120; L.push([x, f(x)]); } ax.poly(L, o); }
function txt(c, s, x, y, w, o) { var a = s.split(' '), l = '', n = 0; a.forEach(function (q) { if (l && wtext(c, l + ' ' + q, o.size) > w) { label(c, l, x, y + n * o.size * 1.35, o); l = q; n++; } else l = l ? l + ' ' + q : q; }); label(c, l, x, y + n * o.size * 1.35, o); return n + 1; }

/* ---------------- pictures: a sarcomere, a muscle belly, the arm ---------- */
/* one sarcomere of S micrometres in the middle at x, y; k pixels per micrometre. Thin filament 1.0, thick 1.6 */
function sarc(c, x, y, S, k, h, o) {
  o = o || {}; var K = C(), z = S / 2 * k, n = o.rows || 2, thin = light() ? '#c07a1c' : '#f0b45a', thick = light() ? '#a63d33' : '#e07a6e', i, j; for (i = 0; i <= n; i++) { var yy = y - h / 2 + h * i / n; [-1, 1].forEach(function (s) { line(c, [[x + s * z, yy], [x + s * (z - k), yy]], thin, o.thin || 4); }); }
  for (i = 0; i < n; i++) { var ym = y - h / 2 + h * (i + .5) / n; line(c, [[x - .8 * k, ym], [x + .8 * k, ym]], thick, o.thick || 9); if (o.heads !== 0) for (j = 0; j < 8; j++) [-1, 1].forEach(function (s) { var u = .13 + j * .087, on_ = u >= S / 2 - 1 && u <= S / 2 && !(S < 2 && u < 1 - S / 2 + .02), hx = x + s * u * k, g = h / n / 2 - (o.thin || 4) / 2 - 1; [-1, 1].forEach(function (d) { line(c, [[hx, ym], [hx - s * k * .035, ym + d * g * (on_ ? 1 : .55)]], on_ ? thick : K.MUT, o.head || 2.4); if (on_) { c.save(); c.fillStyle = thick; c.beginPath(); c.arc(hx - s * k * .035, ym + d * (g - 2), (o.head || 2.4) * 1.5, 0, 7); c.fill(); c.restore(); } }); }); }
  [-1, 1].forEach(function (s) { var L = [], m = 9; for (i = 0; i <= m; i++) L.push([x + s * z + (i % 2 ? 3 : -3), y - h / 2 - 8 + (h + 16) * i / m]); line(c, L, K.INK, o.z || 5); });
}
/* a muscle belly between two points, with tendons. w is the half width at rest, L0 the rest length: it gets thicker when it gets shorter */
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
function belly(c, a, b, w, o) {
  o = o || {}; var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), t0 = o.t0 == null ? .10 : o.t0, t1 = o.t1 == null ? .22 : o.t1, l = L * (1 - t0 - t1), W = w * Math.sqrt(Math.max(.4, (o.rest || l) / l)), Q = MC(), i; c.save(); if (o.alpha != null) c.globalAlpha = o.alpha; c.translate(a[0], a[1]); c.rotate(Math.atan2(dy, dx)); c.strokeStyle = light() ? '#e9e2d2' : '#d8d2c4'; c.lineCap = 'round'; c.lineWidth = o.tw || 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * t0 + 6, 0); c.moveTo(L * (1 - t1) - 6, 0); c.lineTo(L, 0); c.stroke(); c.strokeStyle = 'rgba(90,80,60,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, (o.tw || 7) / 2); c.lineTo(L * t0, (o.tw || 7) / 2); c.moveTo(L * (1 - t1), (o.tw || 7) / 2); c.lineTo(L, (o.tw || 7) / 2); c.stroke();
  var g = c.createLinearGradient(0, -W, 0, W); g.addColorStop(0, shade('#b5483c', .18)); g.addColorStop(.4, '#b5483c'); g.addColorStop(1, shade('#b5483c', -.35)); var x0 = L * t0, x1 = L * (1 - t1), path = function (k) { c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + l * .22, -W * 1.33 * k, x1 - l * .22, -W * 1.33 * k, x1, 0); c.bezierCurveTo(x1 - l * .22, W * 1.33 * k, x0 + l * .22, W * 1.33 * k, x0, 0); }; c.fillStyle = g; path(1); c.fill(); c.strokeStyle = 'rgba(255,235,225,' + (W < 18 ? .22 : .35) + ')'; c.lineWidth = Math.min(1.4, Math.max(.6, W * .04)); for (i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + l * .22, W * 1.33 * i / 5, x1 - l * .22, W * 1.33 * i / 5, x1, 0); c.stroke(); } c.restore();
}
/* the arm: f is the bend of the elbow in degrees (0 straight). Gives the points and the geometry of the muscle, in metres and in pixels */
var AF0 = .10 / DEG, AF1 = 2.36 / DEG;
function geo(f) { var p = PM.arm.p[0], s = p.s, e = p.e, r = Math.max(AF0, Math.min(AF1, f)) * DEG + .04, d = [Math.sin(r) * .978, -Math.cos(r)], n = [Math.cos(r) * .978, Math.sin(r)], O = [s[0] + .026, s[1] - .012], I = [e[0] + d[0] * .045 + n[0] * .011, e[1] + d[1] * .045 + n[1] * .011], L = Math.hypot(I[0] - O[0], I[1] - O[1]), m = Math.abs((O[0] - e[0]) * (I[1] - e[1]) - (O[1] - e[1]) * (I[0] - e[0])) / L, u = ((e[0] - O[0]) * (I[0] - O[0]) + (e[1] - O[1]) * (I[1] - O[1])) / L / L; return { O: O, I: I, e: e, s: s, L: L, r: m, foot: [O[0] + (I[0] - O[0]) * u, O[1] + (I[1] - O[1]) * u], x: 1 + (L - GX) / .14 }; }
var GX = 1; GX = geo(70).L;
function arm(c, f, x, y, S, o) { o = o || {}; var m = PM.arm, i = Math.max(0, Math.min(m.n - 1, pri((f - AF0) / (AF1 - AF0) * (m.n - 1)))), g = geo(f), P = function (a) { return [x + (a[0] - g.e[0]) * S, y - (a[1] - g.e[1]) * S]; }; turned(c, 'arm', i, g.e[0], g.e[1], x, y, S, 0, o.alpha); var g3 = window.P3 && P3.body ? 1 : 0; if (g3) flesh(c, function (k) { belly3(k, bicepsPath(g.s, g.e, g.I).map(P), .023 * S, { rest: .150 * S, t0: .10, t1: .058 / (.058 + Math.max(.09, g.L - .03)), tw: .010 * S }); }, function (k) { turned(k, 'arm', i, g.e[0], g.e[1], x, y, S, 0); }, null, o.ma); else belly(c, P(g.O), P(g.I), .021 * S, { rest: .165 * S, t0: .08, t1: .20, tw: .010 * S, alpha: o.ma }); return { g: g, P: P, O: P(g.O), I: P(g.I), e: P(g.e), foot: P(g.foot), h: P(pat('arm', i / (m.n - 1)).h) }; }

/* ============================================================
   FROM MUSCLE TO SARCOMERE
   ============================================================ */
D.register('levels', function (node) {
  var b = fig(node, 660, 590, 430, 540, false), ax = b.ax, N = [['muscle', 'centimetres'], ['fascicle', '1 to 2 mm thick'], ['fibre', '0.05 mm thick'], ['myofibril', '0.001 mm thick'], ['sarcomere', '0.002 mm long']];
  function tube(c, x, y, w, r, face, stripe) { var g = c.createLinearGradient(0, y - r, 0, y + r), i; g.addColorStop(0, shade('#b5483c', .30)); g.addColorStop(.45, shade('#b5483c', .04)); g.addColorStop(1, shade('#b5483c', -.38)); c.save(); c.fillStyle = g; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + w, y - r); c.ellipse(x + w, y, r * .34, r, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(x, y + r); c.closePath(); c.fill(); if (stripe) { c.clip(); for (i = 0; i < w / stripe + 1; i++) { c.fillStyle = 'rgba(60,10,10,.34)'; c.fillRect(x + i * stripe, y - r, stripe * .52, 2 * r); } } c.restore(); c.save(); c.fillStyle = shade('#b5483c', .46); c.beginPath(); c.ellipse(x, y, r * .34, r, 0, 0, 7); c.fill(); if (face) { c.fillStyle = shade('#b5483c', -.05); face.forEach(function (q) { c.beginPath(); c.ellipse(x + q[0] * r * .34, y + q[1] * r, q[2] * r * .36, q[2] * r, 0, 0, 7); c.fill(); }); } c.restore(); }
  function pack(n, r) { var L = [[0, 0, r]], k; [.42, .76].forEach(function (R, j) { var m = Math.round(n * (j + 1)); for (k = 0; k < m; k++) L.push([R * Math.cos(k / m * TAU + j), R * Math.sin(k / m * TAU + j), r]); }); return L; }
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var cur = still() ? -1 : Math.floor(s / 1.7) % 6 - 1 + 1, rh = H / 5, x0 = p ? 24 : 40, w = p ? 230 : 390;
    for (var i = 0; i < 5; i++) { var y = rh * (i + .5), hot = cur === i || cur === -1 || cur === 5; c.save(); c.globalAlpha = hot ? 1 : .42; if (i) { var yp = rh * (i - .5) + (i === 4 ? 14 : 12), xa = x0 + w * .45; c.fillStyle = tint(Q.m, .13); c.beginPath(); c.moveTo(xa, yp); c.lineTo(xa + (p ? 16 : 26), yp); c.lineTo(x0 + w, y - rh * .30); c.lineTo(x0, y - rh * .30); c.closePath(); c.fill(); }
      if (i === 0) belly(c, [x0, y], [x0 + w, y], rh * .27, { rest: w * .68 }); else if (i === 1) tube(c, x0 + 10, y, w - 16, rh * .28, pack(5, .15)); else if (i === 2) tube(c, x0 + 10, y, w - 16, rh * .26, pack(7, .10), p ? 7 : 9); else if (i === 3) tube(c, x0 + 10, y, w - 16, rh * .20, null, p ? 26 : 40); else sarc(c, x0 + w / 2, y, 2.3, w / 2.7, rh * .46, { thin: 3.5, thick: p ? 7 : 9, z: 4 }); c.restore();
      label(c, N[i][0], x0 + w + (p ? 14 : 28), y - (p ? 10 : 13), { size: hot && cur >= 0 && cur < 5 ? sz + 2 : sz, color: hot ? Q.m : K.MUT }); label(c, N[i][1], x0 + w + (p ? 14 : 28), y + (p ? 12 : 16), { size: p ? 14 : 17, color: K.MUT }); }
  }, 0);
});
D.register('slide', function (node) {
  var b = fig(node, 660, 480, 430, 360, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var S = 2.45 + .55 * Math.cos((still() ? 2.1 : s) * 1.1), k = p ? 124 : 204, y = H * .46, h = p ? 112 : 176, x = W / 2; sarc(c, x, y, S, k, h, { thin: p ? 4 : 6, thick: p ? 10 : 15, head: p ? 2.2 : 3.2, z: p ? 5 : 7 }); var yy = y - h / 2 - (p ? 34 : 46); span(c, x - S / 2 * k, yy, x + S / 2 * k, yy, K.INK); label(c, 'sarcomere ' + fmt(S, 2) + ' µm', x, yy - (p ? 16 : 22), { size: sz + 1, align: 'center' }); var y2 = y + h / 2 + (p ? 30 : 40); span(c, x - .8 * k, y2, x + .8 * k, y2, light() ? '#a63d33' : '#e07a6e'); label(c, 'myosin: always the same length', x, y2 + (p ? 18 : 24), { size: sz, align: 'center', color: Q.m }); var y3 = y2 + (p ? 44 : 60); span(c, x - S / 2 * k, y3, x - S / 2 * k + k, y3, light() ? '#a8640f' : '#f0b45a'); label(c, 'actin: always the same length', x, y3 + (p ? 18 : 24), { size: sz, align: 'center', color: light() ? '#a8640f' : '#f0b45a' });
  }, 2.1);
});
function flAxes(ax, x0, y0, x1, y1, p, o) { o = o || {}; part(ax, x0, y0, x1, y1, .5, 1.8, 0, o.top || 1.1); ax.frame({ grid: true, xticks: [.6, .8, 1, 1.2, 1.4, 1.6], yticks: o.top > 1.3 ? [0, .5, 1, 1.5] : [0, .5, 1], xlabel: o.xl == null ? 'Length (part of optimal)' : o.xl, yfmt: function (v) { return d0(v * 100); }, xfmt: function (v) { return d0(v * 100) + '%'; } }); }
D.register('sarcomere', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, S = 2.2;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var k = p ? 104 : 150, x = p ? W / 2 : 310, y = p ? 130 : 196, h = p ? 120 : 176, X = S / 2.2, F = flA(X); sarc(c, x, y, S, k, h, { thin: p ? 4 : 6, thick: p ? 10 : 15, head: p ? 2.2 : 3.2, z: p ? 5 : 7 }); label(c, fmt(S, 2) + ' µm', x, y - h / 2 - (p ? 24 : 34), { size: sz + 2, align: 'center' }); label(c, X < .92 ? 'too short: the thin filaments are in each other’s way' : X <= 1.07 ? 'every head has actin to bind to' : 'too long: the grey heads have nothing to bind to', x, y + h / 2 + (p ? 34 : 50), { size: p ? 15 : 20, align: 'center', color: Q.m });
    flAxes(ax, p ? 46 : 700, p ? 300 : 56, W - (p ? 12 : 20), H - (p ? 54 : 62), p); label(c, 'active force (%)', p ? 14 : 670, p ? 276 : 26, { size: p ? 15 : 18, color: Q.l }); curve(ax, flA, .5, 1.8, { color: Q.l, width: 4 }); line(c, [[ax.X(X), ax.Y(0)], [ax.X(X), ax.Y(F)]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(X), ax.Y(F), 9, Q.v); label(c, d0(F * 100) + ' %', p ? W - 14 : W - 24, p ? 276 : 26, { size: sz + 4, color: Q.v, align: 'right' }); }
  selfslide(node, b.ctl, 'Sarcomere length', 240, 90, function (v) { return fmt(1.3 + v / 100, 2) + ' µm'; }, function (v) { S = 1.3 + v / 100; draw(); }, function (q) { return 115 - 113 * Math.cos(q * .55 + 1.35); }); node._draw = draw; draw();
});
/* one cross-bridge. The four steps last the same time */
D.register('bridge', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, ST = [['1  attach', 'the head binds to the actin'], ['2  pull', 'about 10 nm, 2 to 10 pN'], ['3  detach', 'a new ATP binds'], ['4  cock', 'the ATP is split, the head turns back']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, z = still() ? 1.9 : s / 1.5, n = Math.floor(z), j = n % 4, u = ease((z - n) / .75), cy = Math.floor(z / 4); ax.clear(); var pitch = p ? 62 : 90, sh = (cy + (j === 0 ? 0 : j === 1 ? u : 1)) * pitch, y0 = H * .30, y1 = H * .62, r = p ? 15 : 21, i, g = light() ? '#5f9e74' : '#6cc48a'; c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    for (i = -2; i < W / (r * 1.55) + 4; i++) [0, 1].forEach(function (k) { var X = i * r * 1.55 - (sh % (r * 1.55 * 4)), ph = (i * r * 1.55 - (sh % (r * 1.55 * 4)) + sh) / (r * 1.55) * .42 + k * Math.PI; if (Math.cos(ph) < 0) sphere(c, X, y0 + Math.sin(ph) * r * .8, r * .92, shade2(g, -.12)); }); for (i = -2; i < W / (r * 1.55) + 4; i++) [0, 1].forEach(function (k) { var X = i * r * 1.55 - (sh % (r * 1.55 * 4)), ph = (X + sh) / (r * 1.55) * .42 + k * Math.PI; if (Math.cos(ph) >= 0) sphere(c, X, y0 + Math.sin(ph) * r * .8, r, g); });
    /* the binding sites */
    var bx = W * .56; for (i = -6; i < 8; i++) { var X2 = bx + i * pitch - (sh % pitch); c.save(); c.fillStyle = '#f59e0b'; c.strokeStyle = '#92400e'; c.lineWidth = 1.5; c.beginPath(); c.arc(X2, y0 + r * 1.55, p ? 5 : 7, 0, 7); c.fill(); c.stroke(); c.restore(); }
    var gr = c.createLinearGradient(0, y1, 0, y1 + (p ? 50 : 70)); gr.addColorStop(0, '#9a5bb0'); gr.addColorStop(1, '#5c2f70'); c.fillStyle = gr; c.fillRect(0, y1, W, p ? 50 : 70); for (i = 1; i < 5; i++) line(c, [[0, y1 + i * (p ? 10 : 14)], [W, y1 + i * (p ? 10 : 14)]], 'rgba(255,255,255,.18)', 1.5); c.restore();
    var top = y0 + r * 1.55 + (p ? 9 : 12), dn = p ? 20 : 30, hx = j === 0 ? bx : j === 1 ? bx - u * pitch : j === 2 ? bx - pitch : bx - pitch + u * pitch, hy = top + (j === 0 ? dn * (1 - u) : j === 1 ? 0 : j === 2 ? dn * u : dn), ba = [bx - pitch * .5 + (p ? 34 : 50), y1 + 4]; var ne = [hx + (p ? 10 : 15), hy + (p ? 30 : 44)]; line(c, [ba, ne], '#7d4693', p ? 9 : 13); line(c, [ne, [hx, hy + (p ? 12 : 18)]], '#9a5bb0', p ? 14 : 20); sphere(c, hx, hy + (p ? 12 : 17), p ? 14 : 20, '#a566bd'); dot(c, ba[0], ba[1], p ? 5 : 7, '#7d4693');
    if (j >= 2) { var ax_ = hx + (p ? 30 : 44), ay = hy + (p ? 14 : 20); c.save(); c.fillStyle = '#f59e0b'; c.beginPath(); c.roundRect(ax_ - (p ? 2 : 2), ay - (p ? 11 : 15), p ? 44 : 60, p ? 22 : 30, 8); c.fill(); c.restore(); label(c, 'ATP', ax_ + (p ? 20 : 28), ay + 1, { size: p ? 14 : 18, color: '#3b1d02', align: 'center' }); }
    if (j === 1) arrow(c, bx - 20, y0 - r * 2.6, bx - 20 - (p ? 84 : 120), y0 - r * 2.6, { color: Q.v, width: p ? 6 : 9 }); label(c, 'actin', p ? 10 : 14, y0 - r * 2.6, { size: sz - 1, color: light() ? '#3f7a53' : g }); label(c, 'myosin', p ? 10 : 14, y1 + (p ? 68 : 94), { size: sz - 1, color: light() ? '#7d4693' : '#c79ad6' }); label(c, ST[j][0], W / 2, H - (p ? 44 : 56), { size: sz + 5, align: 'center', color: Q.v }); label(c, ST[j][1], W / 2, H - (p ? 16 : 20), { size: sz - 2, align: 'center', color: K.MUT });
  }, 1.9);
});
function shade2(col, k) { var n = parseInt(col.slice(1), 16), f = function (v) { return Math.round(v * (1 + k)); }, h = function (v) { return ('0' + v.toString(16)).slice(-2); }; return '#' + h(f(n >> 16)) + h(f(n >> 8 & 255)) + h(f(n & 255)); }

/* ============================================================
   ARCHITECTURE
   ============================================================ */
/* one standing muscle. kind 0 parallel, 1 fusiform, 2 pennate, 3 bipennate; s is its length now (1 at rest) */
function mus(c, kind, x, y0, h, w, s, o) {
  o = o || {}; var K = C(), i, fc = 'rgba(255,238,228,.75)', red = '#b5483c', H = h * s, y1 = y0 + H, W = w * Math.sqrt(1 / s), T = light() ? '#cfc6b2' : '#d8d2c4', ten = function (a, b, l) { line(c, [a, b], T, l || 9); }; c.save();
  if (kind === 0) { ten([x, y0 - 40], [x, y0]); ten([x, y1], [x, y1 + 40]); c.fillStyle = red; c.fillRect(x - W * .42, y0, W * .84, H); for (i = -3; i <= 3; i++) line(c, [[x + i * W * .11, y0 + 4], [x + i * W * .11, y1 - 4]], fc, 1.8); line(c, [[x - W * .42, y0], [x + W * .42, y0]], T, 6); line(c, [[x - W * .42, y1], [x + W * .42, y1]], T, 6); }
  else if (kind === 1) { belly(c, [x, y0 - 40], [x, y1 + 40], W * .46, { rest: H * .84, t0: 34 / (H + 80), t1: 34 / (H + 80), tw: 9 }); }
  else { var bi = kind === 3, th = o.th || 24 * DEG, L0 = W * (bi ? .52 : .84) / Math.sin(th), hw = W * (bi ? .52 : .84), rise = hw / Math.tan(th), n = 11; if (bi) ten([x, y1], [x, y1 + 40]); c.fillStyle = red; if (bi) { c.beginPath(); c.moveTo(x - hw, y0); c.lineTo(x, y0 + rise * .9); c.lineTo(x + hw, y0); c.lineTo(x + hw, y1 - rise); c.lineTo(x, y1); c.lineTo(x - hw, y1 - rise); c.closePath(); c.fill(); for (i = 0; i <= n; i++) { var yy = y0 + (H - rise) * i / n; [-1, 1].forEach(function (d) { line(c, [[x + d * hw, yy], [x, yy + rise * (i === 0 ? .95 : 1)]], fc, 1.8); }); } line(c, [[x, y0 + rise * .5], [x, y1]], T, 7); line(c, [[x - hw, y0 - 30], [x - hw, y1 - rise]], T, 6); line(c, [[x + hw, y0 - 30], [x + hw, y1 - rise]], T, 6); }
    else { var a = x - hw / 2, d = x + hw / 2; c.beginPath(); c.moveTo(a, y0); c.lineTo(d, y0 + rise); c.lineTo(d, y1); c.lineTo(a, y1 - rise); c.closePath(); c.fill(); for (i = 0; i <= n; i++) { var y2 = y0 + (H - rise) * i / n; line(c, [[a, y2], [d, y2 + rise]], fc, 1.8); } line(c, [[a, y0 - 40], [a, y1 - rise]], T, 7); line(c, [[d, y0 + rise], [d, y1 + 40]], T, 7); } c.restore(); return { hw: hw, rise: rise, th: th, y1: y1, L0: L0 }; }
  c.restore(); return { y1: y1, W: W };
}
D.register('arch', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax, N = ['parallel', 'fusiform', 'pennate', 'bipennate'];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H; ax.clear(); var q = still() ? 0 : .5 - .5 * Math.cos(s * 1.5), w = p ? 74 : 112, h = p ? 230 : 330, y0 = p ? 62 : 70;
    for (var i = 0; i < 4; i++) { var x = W * (i + .5) / 4, th = (24 + 9 * q) * DEG, g = mus(c, i, x, y0, h, w, i < 2 ? 1 - .28 * q : 1 - .09 * q, { th: th }), ym = y0 + h * .46, tx = x; line(c, [[tx, 14], [tx, H - (p ? 62 : 78)]], Q.l, 2, [7, 6]); var a = i < 2 ? 0 : th, L = p ? 62 : 92, o = i === 2 ? [x + g.hw / 2, ym + g.rise * .7] : i === 3 ? [x, ym + g.rise * .7] : [x, ym + L * .7]; arrow(c, o[0], o[1], o[0] - Math.sin(a) * L, o[1] - Math.cos(a) * L, { color: '#f59e0b', width: p ? 5 : 8 }); if (i === 3) arrow(c, o[0], o[1], o[0] + Math.sin(a) * L, o[1] - Math.cos(a) * L, { color: '#f59e0b', width: p ? 5 : 8 }); label(c, N[i], x, H - (p ? 34 : 42), { size: p ? 16 : 21, align: 'center' }); if (i > 1) label(c, d0(th / DEG) + '°', x, H - (p ? 12 : 14), { size: p ? 15 : 18, align: 'center', color: K.MUT }); }
  }, 0);
});
D.register('cuts', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var phys = still() || Math.floor(s / 2.8) % 2 === 1, u = still() ? 1 : ease((s % 2.8) / .8), h = p ? 230 : 330, y0 = p ? 74 : 86, w = p ? 112 : 170, col = phys ? Q.v : K.MUT; label(c, phys ? 'physiological: perpendicular to the fibres' : 'anatomical: straight across the muscle', W / 2, p ? 16 : 24, { size: sz, align: 'center', color: col });
    [1, 3].forEach(function (k, i) { var x = W * (i ? .71 : .27), g = mus(c, k, x, y0, h, w, 1, { th: 30 * DEG }), ym = y0 + h * .50, R = p ? 70 : 104, a = k === 3 && phys ? 30 * DEG : 0; if (k === 3 && phys) { [-1, 1].forEach(function (d) { var px = x + d * g.hw * .5, py = ym + g.rise * .35, L = R * 1.0 * u; line(c, [[px - d * Math.cos(a) * L * .25, py - Math.sin(a) * L * -.25 * 1], [px + d * Math.cos(a) * L * .0, py]], col, 0.01); }); line(c, [[x - g.hw * 1.05 * u, ym + g.rise * .1 + g.hw * Math.tan(a) * 0], [x, ym + g.rise * .1 + g.hw * Math.tan(a)]].map(function (q, n) { return n ? [x, ym + g.hw * Math.tan(a) * 0 + 0] : [x - g.hw * 1.05 * u, ym + g.hw * Math.tan(a) * u]; }), col, p ? 4 : 6, [10, 6]); line(c, [[x, ym], [x + g.hw * 1.05 * u, ym + g.hw * Math.tan(a) * u]], col, p ? 4 : 6, [10, 6]); } else line(c, [[x - R * .95 * u, ym], [x + R * .95 * u, ym]], col, p ? 4 : 6, [10, 6]);
      var A = k === 1 ? 1 : phys ? 1.9 : 1, rx = (p ? 27 : 38) * Math.sqrt(A), yy = H - (p ? 44 : 56); c.save(); c.fillStyle = tint(col, .28); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(x, yy, rx * 1.35, rx * .62, 0, 0, 7); c.fill(); c.stroke(); c.restore(); label(c, 'area', x, yy, { size: sz - 3, align: 'center', color: col }); });
  }, 5);
});
var PV = { L: 12, T: 1.46, V: 97.8 };
function plen(r) { return r < 1e-4 ? PV.L : Math.min(PV.L, PV.T / Math.sin(r)); }
D.register('pennation', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, th = 17;
  function draw() {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, r = th * DEG, fl = plen(r), A = PV.V / fl, F = A * 20 * Math.cos(r), v = fl * 10 * Math.cos(r), i; ax.clear(); var x0 = p ? 30 : 50, bw = p ? 330 : 500, cy = p ? 130 : 200, hp = p ? 62 : 92, T = light() ? '#cfc6b2' : '#d8d2c4'; line(c, [[x0 - 30, cy], [x0 + bw + (p ? 50 : 80), cy]], Q.l, 2, [7, 6]); c.save(); c.fillStyle = '#b5483c'; c.beginPath(); c.roundRect(x0, cy - hp, bw, 2 * hp, 14); c.fill(); c.clip(); var fc = 'rgba(255,238,228,.8)', sp = p ? 12 : 15; if (fl >= PV.L - 1e-6) for (i = -9; i < 10; i++) line(c, [[x0, cy + i * sp * .75], [x0 + bw, cy + i * sp * .75]], fc, 2); else for (i = -60; i < 80; i++) { var X = x0 + i * sp / Math.sin(r); [-1, 1].forEach(function (d) { line(c, [[X, cy], [X - hp / Math.tan(r), cy + d * hp]], fc, 2); }); } c.restore(); if (fl < PV.L) { line(c, [[x0, cy], [x0 + bw + 26, cy]], T, 8); line(c, [[x0, cy - hp], [x0 + bw * .94, cy - hp]], T, 6); line(c, [[x0, cy + hp], [x0 + bw * .94, cy + hp]], T, 6); } arrow(c, x0 + bw + 22, cy, x0 + bw + (p ? 60 : 100), cy, { color: Q.v, width: p ? 7 : 10 });
    if (fl < PV.L) { var o = [x0 + bw * .62, cy], L = hp / Math.sin(r) * .96; arrow(c, o[0], o[1], o[0] - Math.cos(r) * L, o[1] - Math.sin(r) * L, { color: '#f59e0b', width: p ? 4 : 6 }); } label(c, 'fibre length ' + fmt(fl, 1) + ' cm', x0, cy + hp + (p ? 26 : 40), { size: sz + 1 }); label(c, th < 7 ? 'parallel' : 'pennation ' + d0(th) + '°', x0, cy - hp - (p ? 22 : 32), { size: sz + 1 });
    var R = [['area', A, PV.V / PV.L, 'cm²', 1, Q.m], ['force', F, PV.V / PV.L * 20, 'N', 0, Q.v], ['speed', v, PV.L * 10, 'cm/s', 0, Q.t]], Y = p ? 300 : 96, dy = p ? 96 : 124, X0 = p ? 14 : 740, u = (p ? 330 : 340) / 5.6; R.forEach(function (q, i) { var y = Y + i * dy, k = q[1] / q[2]; label(c, q[0], X0, y - (p ? 24 : 32), { size: sz + 2, color: q[5] }); label(c, fmt(q[1], q[4]) + ' ' + q[3], X0 + (p ? 80 : 100), y - (p ? 24 : 32), { size: sz + 2 }); c.save(); c.fillStyle = tint(q[5], .85); c.fillRect(X0, y - 10, Math.max(3, k * u), p ? 24 : 32); c.restore(); line(c, [[X0 + u, y - 16], [X0 + u, y + (p ? 20 : 28)]], K.INK, 2, [5, 4]); label(c, '× ' + fmt(k, 1), X0 + Math.max(k, 1) * u + 12, y + (p ? 2 : 6), { size: sz + 1, color: q[5] }); }); label(c, 'dashed line: the same muscle with parallel fibres', X0, H - (p ? 16 : 14), { size: p ? 14 : 17, color: K.MUT });
  }
  selfslide(node, b.ctl, 'Pennation angle', 35, 17, function (v) { return d0(v) + '°'; }, function (v) { th = v; draw(); }, function (q) { return 17.5 - 17.5 * Math.cos(q * .5 + 1.5); }); node._draw = draw; draw();
});
D.register('worked', function (node) {
  var b = fig(node, 1180, 520, 430, 720, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 20, z = still() ? 0 : s % 4.4, u = ease((z - .8) / 1.4) * (1 - ease((z - 3.4) / .8)); ax.clear(); var k = p ? 9 : 14.5, x0 = p ? 14 : 30, T = light() ? '#a79d86' : '#d8d2c4';
    [0, 1].forEach(function (n) {
      var y = (p ? 40 : 60) + n * (p ? 350 : 262), i, L = n ? 36.8 - 3.6 * u : 36.8 - 12 * u, h = p ? 52 : 74; label(c, n ? 'fibres at 15°' : 'parallel fibres', x0, y - (p ? 20 : 30), { size: sz + 3, color: Q.m }); label(c, 'length ' + fmt(L, 1) + ' cm', x0 + (p ? 190 : 250), y - (p ? 20 : 30), { size: sz + 1 });
      if (!n) { var hh = h * Math.sqrt(36.8 / L); c.fillStyle = '#b5483c'; c.fillRect(x0, y + (h - hh) / 2, L * k, hh); for (i = 1; i < 7; i++) line(c, [[x0, y + (h - hh) / 2 + hh * i / 7], [x0 + L * k, y + (h - hh) / 2 + hh * i / 7]], 'rgba(255,238,228,.7)', 1.6); [0, 1, 2, 3].forEach(function (j) { line(c, [[x0 + L * k * j / 3, y + (h - hh) / 2 - 3], [x0 + L * k * j / 3, y + (h + hh) / 2 + 3]], T, j % 3 ? 4 : 8); }); }
      else { var f = 12 - 4 * u, a = Math.asin(12 * Math.sin(15 * DEG) / f), H1 = 12 * Math.sin(15 * DEG) * k * 1.5, dx = f * Math.cos(a) * k, base = 36.8 * k - 12 * Math.cos(15 * DEG) * k; c.fillStyle = '#b5483c'; c.beginPath(); c.moveTo(x0, y + H1); c.lineTo(x0 + dx, y); c.lineTo(x0 + dx + base, y); c.lineTo(x0 + base, y + H1); c.closePath(); c.fill(); for (i = 0; i <= 14; i++) line(c, [[x0 + base * i / 14, y + H1], [x0 + base * i / 14 + dx, y]], 'rgba(255,238,228,.75)', 1.8); line(c, [[x0, y + H1], [x0 + base, y + H1]], T, 7); line(c, [[x0 + dx, y], [x0 + dx + base, y]], T, 7); label(c, d0(Math.floor(a / DEG + .1)) + '°', x0 + base + 8, y + H1 + (p ? 14 : 18), { size: sz + 1 }); h = H1; }
      var ty = p ? y + h + 34 : y + 6, tx = p ? x0 : 640, R = n ? [['area', '25 cm²'], ['force', '25 cm² × cos 15° × 20 N/cm² = '], ['velocity', '(36.8 − 33.2) / 0.033 s = ']] : [['area', '8.15 cm²'], ['force', '8.15 cm² × 20 N/cm² = '], ['velocity', '(36.8 − 24.8) / 0.033 s = ']], A = n ? ['', '483 N', '109 cm/s'] : ['', '163 N', '364 cm/s']; R.forEach(function (r, i) { var yy = ty + i * (p ? 62 : 58); label(c, r[0], tx, yy, { size: sz, color: K.MUT }); var X = p ? tx : tx + 96, Y = p ? yy + 25 : yy; label(c, r[1], X, Y, { size: p ? 16 : 19 }); if (A[i]) label(c, A[i], X + wtext(c, r[1], p ? 16 : 19), Y, { size: p ? 19 : 25, color: i === 1 ? Q.v : Q.t }); });
    }); if (!p) line(c, [[20, 268], [W - 20, 268]], K.GRID, 1.6);
  }, 0);
});

/* ============================================================
   THE MOMENT ARM
   ============================================================ */
function rline(c, q, Q, p, sz, txt_) { line(c, [q.O, q.I], Q.l, p ? 2.4 : 3.4, [9, 6]); line(c, [q.e, q.foot], '#f59e0b', p ? 5 : 8); dot(c, q.e[0], q.e[1], p ? 6 : 9, C().INK); if (txt_) label(c, txt_, q.e[0] - (p ? 14 : 22), q.e[1] + (p ? 16 : 22), { size: sz, color: C().ORG, align: 'right', plate: true }); }
function bend(s) { return 72 - 58 * Math.cos(s * .9); }
D.register('elbow', function (node, d) {
  var ch = d.q === 'chain', b = fig(node, 660, 560, 430, 450, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, f = still() ? 80 : bend(s); ax.clear(); var S = p ? 590 : 830, q = arm(c, f, W * (p ? .19 : .21), H * (p ? .45 : .46), S), u = Math.hypot(q.O[0] - q.I[0], q.O[1] - q.I[1]); rline(c, q, Q, p, sz, 'r'); var L = p ? 74 : 104; arrow(c, q.I[0], q.I[1], q.I[0] + (q.O[0] - q.I[0]) / u * L, q.I[1] + (q.O[1] - q.I[1]) / u * L, { color: Q.v, width: p ? 6 : 9 });
    var X = W - (p ? 12 : 20); if (!ch) { label(c, 'elbow ' + deg(f), X, H - (p ? 96 : 134), { size: sz, align: 'right' }); label(c, 'moment arm r = ' + fmt(q.g.r * 100, 1) + ' cm', X, H - (p ? 70 : 98), { size: sz + 1, align: 'right', color: K.ORG }); label(c, 'force F', X, H - (p ? 44 : 60), { size: sz, align: 'right', color: Q.v }); label(c, 'line of action', X, H - (p ? 16 : 22), { size: sz - 2, align: 'right', color: Q.l }); }
    else { [['θ = ' + deg(f), K.INK], ['r(θ) = ' + fmt(q.g.r * 100, 1) + ' cm', K.ORG], ['L(θ) = ' + d0(q.g.x * 100) + ' %', Q.l]].forEach(function (r, i) { label(c, r[0], X, H - (p ? 78 : 106) + i * (p ? 28 : 38), { size: sz + 1, align: 'right', color: r[1] }); }); label(c, 'F', q.I[0] + (p ? 12 : 18), q.I[1] - (p ? 40 : 56), { size: sz + 3, color: Q.v }); }
  }, 1);
});
D.register('momentarm', function (node) {
  var b = fig(node, 1180, 500, 430, 740), ax = b.ax, f = 80, F0 = 600; function mr(q) { return F0 * geo(q).r; } function mt(q) { var g = geo(q); return F0 * g.r * flA(g.x); }
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var q = arm(c, f, p ? 116 : 180, p ? 196 : 270, p ? 500 : 760); rline(c, q, Q, p, sz, fmt(q.g.r * 100, 1) + ' cm'); part(ax, p ? 46 : 690, p ? 460 : 116, W - (p ? 12 : 24), H - (p ? 54 : 62), 5, 135, 0, 34); ax.frame({ grid: true, xticks: [10, 40, 70, 100, 130], yticks: [0, 10, 20, 30], xlabel: 'Elbow bend (°)', yfmt: d0 }); label(c, 'moment ' + fmt(mt(f), 1) + ' N·m', p ? 14 : 660, p ? 376 : 24, { size: sz + 3, color: Q.v }); label(c, 'moment arm alone, constant force', p ? 14 : 660, p ? 404 : 56, { size: p ? 15 : 18, color: K.MUT }); label(c, 'moment arm × force–length', p ? 14 : 660, p ? 428 : 84, { size: p ? 15 : 18, color: Q.v }); curve(ax, mr, 6, 134, { color: K.MUT, width: 2.6, dash: [8, 6] }); curve(ax, mt, 6, 134, { color: Q.v, width: 4.5 }); line(c, [[ax.X(f), ax.Y(0)], [ax.X(f), ax.Y(mr(f))]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(f), ax.Y(mr(f)), 6, K.MUT); dot(c, ax.X(f), ax.Y(mt(f)), 9, Q.v); }
  selfslide(node, b.ctl, 'Elbow bend', 128, 74, function (v) { return d0(6 + v) + '°'; }, function (v) { f = 6 + v; draw(); }, function (q) { return 64 - 63 * Math.cos(q * .7 + 1.8); }); node._draw = draw; draw();
});

/* ============================================================
   THE THREE PROPERTIES AND THE MODEL
   ============================================================ */
function twi(m, t) { if (t < m[0]) return 0; var s = t - m[0]; return Math.pow(s / m[1], 1.6) * Math.exp(1.6 * (1 - s / m[1])); }
var TW = { eye: [2, 7, 'eye muscle', 'VIO'], gas: [3, 25, 'gastrocnemius', 'BLUE'], sol: [4, 75, 'soleus', 'GRN'] };
D.register('three', function (node) {
  var b = fig(node, 1180, 290, 430, 690, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, u = still() ? .42 : .5 - .5 * Math.cos(s * .8); ax.clear(); [['length', Q.l, .5, 1.8, function (x) { return flA(x); }], ['velocity', Q.v, 0, 1, function (x) { return fvA(x); }], ['time', Q.t, 0, 140, function (x) { return twi([3, 28], x); }]].forEach(function (r, i) { var x0 = p ? 30 : 34 + i * 398, y0 = p ? 34 + i * 228 : 34; part(ax, x0, y0, p ? W - 14 : x0 + 330, y0 + (p ? 150 : 200), r[2], r[3], 0, 1.1); ax.frame({ xticks: [], yticks: [], xlabel: '' }); label(c, 'force', x0 - 4, y0 - 16, { size: p ? 15 : 18, color: K.MUT }); label(c, r[0], p ? W - 14 : x0 + 330, y0 + (p ? 172 : 224), { size: p ? 17 : 21, color: r[1], align: 'right' }); curve(ax, r[4], r[2], r[3], { color: r[1], width: 4.5 }); var x = r[2] + (r[3] - r[2]) * (i === 0 ? .08 + .8 * u : u); dot(c, ax.X(x), ax.Y(r[4](x)), 8, r[1]); }); }, .5);
});
/* contractile, parallel and series part. a: activation; st: stretch of the whole unit (1 is optimal); gives back the forces */
function zig(c, x0, x1, y, h, n, col, w) { var L = [[x0, y]], i; for (i = 0; i <= n; i++) L.push([x0 + (x1 - x0) * (.12 + .76 * i / n), y + (i === 0 || i === n ? 0 : i % 2 ? h : -h)]); L.push([x1, y]); line(c, L, col, w); }
function hillS(a, st) { var s = 0, i; for (i = 0; i < 60; i++) { var x = st - s, F = a * flA(x) + flP(x); s += (F * .10 - s) * .3; } var X = st - s; return { s: s, x: X, cc: a * flA(X), pe: flP(X) }; }
function hillD(c, x, y, k, a, st, Q, K, p, sz) { var h = hillS(a, st), xc = x + h.x * k, xs = xc + (.42 + h.s * 1.6) * k, t = h.cc + h.pe, hh = p ? 34 : 50, ink = K.INK; line(c, [[x, y - hh * 2.4], [x, y + hh * 1.6]], ink, 7); line(c, [[xc, y - hh * 1.6], [xc, y + hh * .6]], ink, 4); zig(c, x, xc, y - hh * 1.6, p ? 9 : 13, 14, Q.p, h.pe > .02 ? (p ? 4 : 6) : (p ? 2.4 : 3.4)); c.save(); c.fillStyle = tint('#b5483c', .25 + .7 * a); c.strokeStyle = Q.m; c.lineWidth = 2.5; c.beginPath(); c.roundRect(x + 4, y - hh * .6, xc - x - 8, hh * 1.2, 8); c.fill(); c.stroke(); c.restore(); zig(c, xc, xs, y - hh * .5, p ? 9 : 13, 9, '#d97706', p ? 3.5 : 5); dot(c, xs, y - hh * .5, p ? 6 : 9, ink); label(c, 'CC', (x + xc) / 2, y, { size: sz + 2, align: 'center', color: a > .5 ? '#fff' : K.INK }); label(c, 'PEC', (x + xc) / 2, y - hh * 1.6 - (p ? 24 : 34), { size: sz, align: 'center', color: Q.p }); label(c, 'SEC', (xc + xs) / 2, y - hh * .5 - (p ? 24 : 34), { size: sz, align: 'center', color: K.ORG }); if (t > .03) arrow(c, xs + 12, y - hh * .5, xs + 12 + t * (p ? 60 : 110), y - hh * .5, { color: Q.v, width: p ? 7 : 11 }); return h; }
D.register('hill', function (node) {
  var b = fig(node, 660, 520, 430, 400, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var z = still() ? 1.8 : s % 8, on_ = z < 4, u = on_ ? ease((z - .5) / 1) * (1 - ease((z - 3) / .8)) : ease((z - 4.4) / 1.2) * (1 - ease((z - 7) / .8)), h = hillD(c, p ? 26 : 40, H * .56, p ? 150 : 250, on_ ? u : 0, on_ ? 1.02 : 1.02 + .40 * u, Q, K, p, sz); void h; label(c, on_ ? 'switch it on: the CC shortens, the SEC is stretched' : 'stretch it without activation: the PEC resists', W / 2, H - (p ? 20 : 28), { size: p ? 15 : 20, align: 'center', color: on_ ? Q.m : Q.p }); }, 1.8);
});
D.register('ccpec', function (node) {
  var b = fig(node, 1180, 440, 430, 640), ax = b.ax, a = .8, st = 1;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var h = hillD(c, p ? 20 : 40, p ? 190 : 260, p ? 140 : 300, a, st, Q, K, p, sz), X = p ? 90 : 900, Y = p ? 380 : 90, dy = p ? 78 : 106, u = (p ? 180 : 170); [['CC', h.cc, Q.m], ['PEC', h.pe, Q.p], ['bone', h.cc + h.pe, Q.v]].forEach(function (r, i) { var y = Y + i * dy; label(c, r[0], X - 14, y, { size: sz, align: 'right', color: r[2] }); c.save(); c.fillStyle = r[2]; c.fillRect(X, y - (p ? 15 : 22), Math.max(2, r[1] * u), p ? 30 : 44); c.restore(); label(c, d0(r[1] * M.F0) + ' N', X + Math.max(2, r[1] * u) + 12, y, { size: sz, color: r[2] }); }); label(c, 'the bone feels CC + PEC, through the SEC', p ? 14 : 790, H - (p ? 18 : 22), { size: p ? 15 : 18, color: K.MUT }); }
  selfslide(node, b.ctl, 'Activation', 100, 80, function (v) { return d0(v) + ' %'; }, function (v) { a = v / 100; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .8 + 2.2); }); slider(b.ctl, 'Length of the muscle', .7, 1.5, .01, 1, function (v) { return d0(v * 100) + ' %'; }, function (v) { st = v; draw(); }); node._draw = draw; draw();
});
D.register('fl', function (node, d) {
  var sum = d.q === 'sum', b = fig(node, 660, 540, 430, 420, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); flAxes(ax, p ? 44 : 60, p ? (sum ? 40 : 110) : (sum ? 46 : 150), W - 12, H - (p ? 54 : 62), p, { top: sum ? 1.85 : 1.1 }); label(c, sum ? 'force (%)' : 'active force (%)', p ? 8 : 14, p ? (sum ? 16 : 88) : (sum ? 20 : 122), { size: p ? 14 : 17, color: K.MUT });
    if (!sum) { curve(ax, flA, .5, 1.8, { color: Q.l, width: 5 }); [[.70, 'too much'], [1.0, 'optimal'], [1.46, 'not enough']].forEach(function (r) { sarc(c, ax.X(r[0]) + (r[0] === 1.46 ? -6 : r[0] === .7 ? (p ? 8 : 6) : 0), p ? 34 : 48, r[0] * 2.2, p ? 34 : 54, p ? 32 : 46, { heads: 0, thin: 2.4, thick: p ? 5 : 7, z: 3 }); label(c, r[1], ax.X(r[0]) + (r[0] === 1.46 ? -6 : r[0] === .7 ? 6 : 0), p ? 68 : 96, { size: p ? 13 : 16, align: 'center', color: K.MUT }); }); var x = still() ? 1.35 : 1.14 + .54 * Math.sin(s * .8), F = flA(x); line(c, [[ax.X(x), ax.Y(0)], [ax.X(x), ax.Y(F)]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(x), ax.Y(F), 9, Q.v); return; }
    var z = still() ? 9 : s % 9, tot = function (x) { return flA(x) + flP(x); }; curve(ax, flA, .5, 1.7, { color: Q.l, width: 4 }); label(c, 'active', ax.X(.68) - 8, ax.Y(.62), { size: sz, color: Q.l, align: 'right', plate: true }); if (z > 1.4) { curve(ax, flP, 1, 1.68, { color: Q.p, width: 4 }); label(c, 'passive', ax.X(1.33) - 6, ax.Y(.10), { size: sz, color: Q.p, plate: true }); } if (z > 2.8) { curve(ax, tot, .5, 1.68, { color: Q.v, width: 5 }); label(c, 'total', ax.X(1.28), ax.Y(1.10), { size: sz + 1, color: Q.v, align: 'center' }); } if (z > 4) { var xx = still() ? 1.5 : .8 + .86 * ease((z - 4) / 4); line(c, [[ax.X(xx), ax.Y(0)], [ax.X(xx), ax.Y(tot(xx))]], K.MUT, 1.6, [5, 4]); [[flA, Q.l], [flP, Q.p], [tot, Q.v]].forEach(function (r) { dot(c, ax.X(xx), ax.Y(r[0](xx)), 7, r[1]); }); } }, 5);
});
D.register('flcurve', function (node) {
  var b = fig(node, 1180, 470, 430, 700), ax = b.ax, x = 1.3;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21, A = flA(x), P = flP(x); ax.clear(); belly(c, [p ? 16 : 26, p ? 66 : 110], [(p ? 16 : 26) + x * (p ? 136 : 270), p ? 66 : 110], p ? 24 : 44, { rest: p ? 98 : 190, t0: .10, t1: .14 }); sarc(c, p ? 330 : 220, p ? 66 : 290, x * 2.2, p ? 42 : 96, p ? 50 : 104, { thin: p ? 2.6 : 4, thick: p ? 5 : 10, heads: p ? 0 : 1, z: p ? 3 : 5 }); var X = p ? 14 : 30, Y = p ? 142 : 420; [['active', A, Q.l], ['passive', P, Q.p], ['total', A + P, Q.v]].forEach(function (r, i) { label(c, r[0] + ' ' + d0(r[1] * 100) + ' %', X + i * (p ? 138 : 160), Y, { size: p ? 17 : 20, color: r[2] }); }); flAxes(ax, p ? 46 : 590, p ? 200 : 50, W - (p ? 12 : 20), H - (p ? 54 : 62), p, { top: 1.85 }); label(c, 'force (%)', p ? 10 : 560, p ? 176 : 22, { size: p ? 14 : 17, color: K.MUT }); curve(ax, flA, .5, 1.7, { color: Q.l, width: 3.6 }); curve(ax, flP, 1, 1.68, { color: Q.p, width: 3.6 }); curve(ax, function (q) { return flA(q) + flP(q); }, .5, 1.68, { color: Q.v, width: 5 }); line(c, [[ax.X(x), ax.Y(0)], [ax.X(x), ax.Y(A + P)]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(x), ax.Y(A), 7, Q.l); dot(c, ax.X(x), ax.Y(P), 7, Q.p); dot(c, ax.X(x), ax.Y(A + P), 9, Q.v); }
  selfslide(node, b.ctl, 'Muscle length', 110, 70, function (v) { return d0(60 + v) + ' %'; }, function (v) { x = .6 + v / 100; draw(); }, function (q) { return 55 - 54 * Math.cos(q * .6 + 1.9); }); node._draw = draw; x = 1.3; draw();
});
D.register('act3', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, N = [['concentric', 'shortens', '−'], ['isometric', 'same length', ''], ['eccentric', 'lengthens', '']];
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21, S = p ? 250 : 385, z = still() ? 1.2 : s % 3.4, u = ease((z - .4) / 2.2); ax.clear(); N.forEach(function (r, i) { var x = W * (i + .24) / 3, y = H * .46, f = i === 1 ? 70 : i === 0 ? 25 + 95 * u : 120 - 95 * u, q = arm(c, f, x, y, S), g = [q.h[0], q.h[1] + (p ? 34 : 48)], e = p ? 40 : 56; if (i !== 1) { var a = (f - 90) * DEG, R = Math.hypot(q.h[0] - q.e[0], q.h[1] - q.e[1]) + (p ? 22 : 34); bow(c, q.e[0], q.e[1], R, a - (i ? -.30 : .30), a + (i ? -.30 : .30), Q.v, p ? 5 : 7, true); } label(c, r[0], W * (i + .5) / 3, H - (p ? 92 : 110), { size: sz, align: 'center', color: Q.m }); label(c, r[1], W * (i + .5) / 3, H - (p ? 70 : 82), { size: sz - 3, align: 'center', color: K.MUT }); void g; void e; var F = [.45, 1, 1.5][i], w = p ? 100 : 160, x0 = W * (i + .5) / 3 - w / 2; c.save(); c.fillStyle = K.GRID; c.fillRect(x0, H - (p ? 48 : 54), w, p ? 16 : 22); c.fillStyle = Q.v; c.fillRect(x0, H - (p ? 48 : 54), w * F / 1.8, p ? 16 : 22); c.restore(); }); label(c, 'largest possible force', W / 2, H - (p ? 14 : 14), { size: p ? 14 : 17, align: 'center', color: K.MUT }); }, 1.2);
});
D.register('fvcurve', function (node) {
  var b = fig(node, 1180, 500, 430, 720), ax = b.ax, v = .32, af = .3, f = 70;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, F = fvA(v, af), P = F * v; ax.clear(); arm(c, f, p ? 120 : 150, p ? 130 : 224, p ? 330 : 560); label(c, v > .02 ? 'concentric' : v < -.02 ? 'eccentric' : 'isometric', p ? 14 : 30, p ? 282 : H - 60, { size: p ? sz + 1 : sz + 4, color: Q.m }); label(c, 'force ' + d0(F * 100) + ' %', p ? 142 : 30, p ? 282 : H - 26, { size: sz + 1, color: Q.v }); if (p) label(c, P >= 0 ? 'power ' + num(P * 100, 0) : 'absorbs power', 268, 282, { size: sz + 1, color: Q.t }); else label(c, P >= 0 ? 'power out' : 'power in', 190, H - 26, { size: sz + 1, color: Q.t });
    part(ax, p ? 46 : 480, p ? 340 : 60, W - (p ? 12 : 24), H - (p ? 54 : 62), -.5, 1, -.75, 1.75); ax.frame({ grid: true, xticks: [-.5, 0, .5, 1], yticks: [0, .5, 1, 1.5], xlabel: 'Velocity (part of the maximum)', yfmt: function (q) { return d0(q * 100); }, xfmt: function (q) { return num(q, 1); } }); label(c, 'force (%)', p ? 10 : 450, p ? 314 : 26, { size: sz, color: Q.v }); label(c, 'power', p ? 110 : 570, p ? 314 : 26, { size: sz, color: Q.t }); c.save(); c.fillStyle = tint(Q.p, .10); c.fillRect(ax.X(-.5), ax.Y(1.75), ax.X(0) - ax.X(-.5), ax.Y(-.75) - ax.Y(1.75)); c.restore(); label(c, 'lengthening', ax.X(-.25), ax.Y(-.62), { size: p ? 14 : 17, align: 'center', color: K.MUT }); label(c, 'shortening', ax.X(.5), ax.Y(-.62), { size: p ? 14 : 17, align: 'center', color: K.MUT }); line(c, [[ax.X(-.5), ax.Y(0)], [ax.X(1), ax.Y(0)]], K.INK, 1.8); line(c, [[ax.X(0), ax.Y(-.75)], [ax.X(0), ax.Y(1.75)]], K.INK, 1.6); var pk = 0, i; for (i = 1; i < 200; i++) pk = Math.max(pk, fvA(i / 200, af) * i / 200); curve(ax, function (q) { return Math.max(-.75, fvA(q, af) * q); }, -.5, 1, { color: Q.t, width: 3.4 }); curve(ax, function (q) { return fvA(q, af); }, -.5, 1, { color: Q.v, width: 5 }); line(c, [[ax.X(v), ax.Y(0)], [ax.X(v), ax.Y(F)]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(v), ax.Y(F), 9, Q.v); dot(c, ax.X(v), ax.Y(Math.max(-.75, P)), 7, Q.t); }
  selfslide(node, b.ctl, 'Velocity', 150, 82, function (q) { return num((q - 50) / 100, 2); }, function (q, s) { v = (q - 50) / 100; draw(); }, function (q) { return 75 - 74 * Math.cos(q * .55 + 1.6); }); slider(b.ctl, 'Curvature', .1, .8, .01, .3, function (q) { return fmt(q, 2); }, function (q) { af = q; draw(); });
  var st = node._start, sp = node._stop, raf, l; function lp(ts) { if (l) { f += v * (ts - l) / 1000 * 230; if (f > 128) f = 16; if (f < 16) f = 128; } l = ts; draw(); raf = requestAnimationFrame(lp); } node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; l = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); f = 70; sp(); }; node._draw = draw; v = .32; draw();
});
D.register('types', function (node) {
  var b = fig(node, 660, 580, 430, 620, false), ax = b.ax, VF = 40, VS = 14;
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, u = still() ? .3 : .5 - .5 * Math.cos(s * .7), hh = H / 2; ax.clear(); [0, 1].forEach(function (n) { var y0 = n * hh + (p ? 38 : 40); part(ax, p ? 44 : 60, y0, W - 14, (n + 1) * hh - (n ? (p ? 52 : 58) : (p ? 30 : 34)), 0, 42, 0, n ? 1.1 : 44); ax.frame({ grid: true, xticks: [0, 10, 20, 30, 40], yticks: n ? [0, .5, 1] : [0, 20, 40], xlabel: n ? 'Shortening velocity (cm/s)' : '', yfmt: function (q) { return n ? d0(q * 100) : d0(q); } }); label(c, n ? 'power (% of the fast fibre)' : 'force (N/cm²)', p ? 10 : 14, y0 - (p ? 20 : 22), { size: p ? 14 : 17, color: K.MUT }); [[VF, Q.v, 'fast twitch'], [VS, Q.l, 'slow twitch']].forEach(function (r, i) { var pk = VF * .1032, g = function (v) { var q = fvA(v / r[0]); return n ? q * v / (VF * .1005) : 40 * q; }; curve(ax, g, 0, r[0], { color: r[1], width: 4.5 }); var v = u * r[0]; dot(c, ax.X(v), ax.Y(g(v)), 7, r[1]); void pk; if (!n) label(c, r[2], W - 18, y0 + 18 + i * (p ? 22 : 28), { size: sz, color: r[1], align: 'right', plate: true }); }); }); }, 1);
});

/* ============================================================
   FORCE AND TIME
   ============================================================ */
D.register('twitch', function (node, d) {
  var one = d.q === 'one', b = one ? fig(node, 660, 520, 430, 420, false) : fig(node, 1180, 470, 430, 560, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = one ? 140 : 260, t = still() ? T : Math.min(T, Math.max(0, (s % (one ? 5 : 7)) - .5) / (one ? 3.4 : 5) * T), m = [4, 26]; ax.clear(); part(ax, p ? 44 : 60, p ? (one ? 74 : 92) : 84, W - 14, H - (p ? 54 : 62), 0, T, 0, 1.08); if (one) { [[0, 4, Q.v, .30], [4, 30, Q.a, .16], [30, 140, Q.l, .10]].forEach(function (r) { c.save(); c.fillStyle = tint(r[2], r[3]); c.fillRect(ax.X(r[0]), ax.Y(1.08), ax.X(r[1]) - ax.X(r[0]), ax.Y(0) - ax.Y(1.08)); c.restore(); }); label(c, 'latent', ax.X(0) - 4, ax.Y(1.08) - (p ? 38 : 46), { size: p ? 14 : 17, color: Q.v }); label(c, 'contraction', ax.X(17), ax.Y(1.08) - (p ? 14 : 18), { size: p ? 14 : 18, color: Q.a, align: 'center' }); label(c, 'relaxation', ax.X(84), ax.Y(1.08) - (p ? 14 : 18), { size: p ? 14 : 18, color: Q.l, align: 'center' }); }
    ax.frame({ grid: !one, xticks: one ? [0, 40, 80, 120] : [0, 50, 100, 150, 200, 250], yticks: [0, .5, 1], xlabel: 'Time after the stimulus (ms)', yfmt: function (q) { return d0(q * 100); } }); if (!one) label(c, 'force (% of the largest)', p ? 10 : 30, p ? 68 : 56, { size: p ? 14 : 17, color: K.MUT }); (one ? [[4, 26, '', 'BLUE']] : [TW.eye, TW.gas, TW.sol]).forEach(function (r, i) { var col = K[r[3]], L = [], j; for (j = 0; j <= 160; j++) { var q = t * j / 160; L.push([q, twi(r, q)]); } curve(ax, function (q) { return twi(r, q); }, 0, T, { color: tint(col, .28), width: 3 }); ax.poly(L, { color: col, width: 5 }); if (t > 0 && t < T) dot(c, ax.X(t), ax.Y(twi(r, t)), 8, col); if (!one) { label(c, r[2], p ? 14 + i * 134 : W - 560 + i * 190, 20, { size: p ? 15 : 20, color: col }); label(c, 'peak at ' + d0(r[0] + r[1]) + ' ms', p ? 14 + i * 134 : W - 560 + i * 190, p ? 40 : 46, { size: p ? 13 : 16, color: K.MUT }); } }); if (one) arrow(c, ax.X(0), ax.Y(0) + (p ? 0 : 0) - 1, ax.X(0), ax.Y(.30), { color: Q.v, width: 5 }); }, 9);
});
function actrun(sig, ta, td, T) { var E = [], i, n = 800; for (i = 0; i <= n; i++) { var t = i / n * T; E.push(t >= 40 && t < 40 + sig ? 1 : 0); } return { E: E, A: activate(E, T / n, ta, td), n: n, T: T }; }
D.register('actdyn', function (node, d) {
  var pic = d.q === 'pic', b = pic ? fig(node, 660, 500, 430, 400, false) : fig(node, 1180, 460, 430, 500), ax = b.ax, sig = 140, td = 40, T = 420, now = 1;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, r = actrun(sig, 10, td, T); ax.clear(); part(ax, p ? 44 : 60, p ? 80 : 84, W - 14, H - (p ? 54 : 62), 0, T, 0, 1.1); ax.frame({ grid: true, xticks: [0, 100, 200, 300, 400], yticks: [0, .5, 1], xlabel: 'Time (ms)', yfmt: function (q) { return d0(q * 100); } }); label(c, 'the signal (what is asked for)', p ? 10 : 30, p ? 18 : 22, { size: sz, color: K.MUT }); label(c, 'the activation (what the muscle has)', p ? 10 : 30, p ? 44 : 52, { size: sz, color: Q.t }); var on_ = ax.X(40), of = ax.X(40 + sig); line(c, [[ax.X(0), ax.Y(0)], [on_, ax.Y(0)], [on_, ax.Y(1)], [of, ax.Y(1)], [of, ax.Y(0)], [ax.X(T), ax.Y(0)]], K.MUT, 3, [8, 6]); var N = Math.round(now * r.n), L = [], i; for (i = 0; i <= N; i += 2) L.push([i / r.n * T, r.A[i]]); ax.poly(r.A.map(function (a, i) { return [i / r.n * T, a]; }), { color: tint(Q.t, .3), width: 3 }); if (L.length > 1) ax.poly(L, { color: Q.t, width: 5 }); if (now < 1) dot(c, ax.X(now * T), ax.Y(r.A[N]), 8, Q.t); [[40, 10, Q.a, 'on: ' + 10 + ' ms', .632], [40 + sig, td, Q.v, 'off: ' + d0(td) + ' ms', .368]].forEach(function (q, i) { var x0 = ax.X(q[0]), x1 = ax.X(q[0] + q[1]), y = ax.Y(i ? .368 : .632); c.save(); c.fillStyle = tint(q[2], .22); c.fillRect(x0, ax.Y(1.1), x1 - x0, ax.Y(0) - ax.Y(1.1)); c.restore(); dot(c, x1, y, 6, q[2]); label(c, q[3], x1 + 10, i ? ax.Y(.62) : ax.Y(.30), { size: sz + 1, color: q[2], plate: true }); }); }
  if (!pic) { slider(b.ctl, 'Length of the signal', 20, 260, 5, 140, function (v) { return d0(v) + ' ms'; }, function (v) { sig = v; draw(); }); slider(b.ctl, 'Deactivation time', 10, 100, 1, 40, function (v) { return d0(v) + ' ms'; }, function (v) { td = v; draw(); }); } plays(node, function (s) { now = still() ? 1 : Math.min(1, Math.max(0, s % 5 - .4) / 3.4); draw(); }, 9);
});

/* ============================================================
   PUTTING THEM TOGETHER
   ============================================================ */
/* a figure in space that can be turned by hand: V holds the turn and the tilt. It turns by itself until somebody takes hold of it.
   On a phone a finger that goes sideways turns it, and up and down still moves the page */
function turnable(node, b, V, x0, y0, x1, y1, redraw) {
  var cv = b.cv, a0 = V.az, t0 = V.tl, hold = null, inside = function (e) { var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * b.W, y = (e.clientY - r.top) / r.height * b.H; return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
  cv.style.touchAction = 'pan-y'; cv.setAttribute('data-prevent-swipe', ''); cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A figure in space that turns: drag it, or use the arrow keys');
  cv.addEventListener('pointerdown', function (e) { if (!inside(e)) return; hold = [e.clientX, e.clientY, V.az, V.tl]; V.hand = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} cv.style.cursor = 'grabbing'; e.stopPropagation(); if (e.pointerType === 'mouse') e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) { if (!hold) { cv.style.cursor = inside(e) ? 'grab' : ''; return; } var w = cv.getBoundingClientRect().width / b.W; V.az = hold[2] - (e.clientX - hold[0]) / w * .009; if (e.pointerType === 'mouse') V.tl = Math.max(.05, Math.min(1.45, hold[3] + (e.clientY - hold[1]) / w * .007)); redraw(); e.stopPropagation(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, function () { hold = null; cv.style.cursor = ''; }); });
  cv.addEventListener('keydown', function (e) { var k = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (!k) return; V.hand = true; V.az += k[0]; V.tl = Math.max(.05, Math.min(1.45, V.tl + k[1])); redraw(); e.preventDefault(); e.stopPropagation(); });
  V.home = function () { V.hand = false; V.az = a0; V.tl = t0; };
}
function surfD(c, x, y, k, V, Lq, vq, Q, K, p, sz) {
  k *= 1 - .22 * Math.max(0, V.tl - .52); var ca = Math.cos(V.az), sa = Math.sin(V.az), tl = V.tl, ct = Math.cos(tl), st = Math.sin(tl), P = function (l, v, f) { var X = (l - 1.14) * 1.5, Y = (v - .25) * 1.15, u = X * ca + Y * sa, w = -X * sa + Y * ca; return [x + u * k, y - (f * .72 * ct + w * st) * k, w]; }, f = function (l, v) { return flA(l) * fvA(v); }, N = 22, i, j, cells = []; for (i = 0; i < N; i++) for (j = 0; j < N; j++) { var l0 = .55 + 1.18 * i / N, l1 = .55 + 1.18 * (i + 1) / N, v0 = -.5 + 1.5 * j / N, v1 = -.5 + 1.5 * (j + 1) / N, a = P(l0, v0, f(l0, v0)), b = P(l1, v0, f(l1, v0)), d = P(l1, v1, f(l1, v1)), e = P(l0, v1, f(l0, v1)); cells.push({ q: [a, b, d, e], z: a[2] + b[2] + d[2] + e[2], f: f((l0 + l1) / 2, (v0 + v1) / 2) }); } cells.sort(function (a, b) { return b.z - a.z; }); cells.forEach(function (g) { var t = Math.min(1, g.f / 1.6), H = light(); c.fillStyle = H ? 'rgb(' + d3(232 - 150 * t) + ',' + d3(238 - 108 * t) + ',' + d3(245 - 70 * t) + ')' : 'rgb(' + d3(30 + 40 * t) + ',' + d3(50 + 130 * t) + ',' + d3(78 + 160 * t) + ')'; c.strokeStyle = H ? 'rgba(20,50,90,.35)' : 'rgba(10,20,40,.55)'; c.lineWidth = 1; c.beginPath(); g.q.forEach(function (r, n) { n ? c.lineTo(r[0], r[1]) : c.moveTo(r[0], r[1]); }); c.closePath(); c.fill(); c.stroke(); });
  var A = [], B = []; for (i = 0; i <= 60; i++) { var l = .55 + 1.18 * i / 60, v = -.5 + 1.5 * i / 60; A.push(P(l, vq, f(l, vq))); B.push(P(Lq, v, f(Lq, v))); } line(c, A, Q.l, p ? 4 : 6); line(c, B, Q.v, p ? 4 : 6); var o = P(Lq, vq, f(Lq, vq)); dot(c, o[0], o[1], p ? 7 : 10, K.INK); var e1 = P(1.14, 1.16, 0), e2 = P(1.86, .25, 0); if (Math.abs(ca) > .2) label(c, 'length', e1[2] < e2[2] || 1 ? P(1.14, ca > 0 ? -.66 : 1.16, 0)[0] : 0, P(1.14, ca > 0 ? -.66 : 1.16, 0)[1] + 8, { size: sz, align: 'center', color: Q.l, plate: true }); if (Math.abs(sa) > .2) label(c, 'velocity', P(sa > 0 ? 1.86 : .42, .25, 0)[0], P(sa > 0 ? 1.86 : .42, .25, 0)[1] + 8, { size: sz, align: 'center', color: Q.v, plate: true }); return f(Lq, vq);
}
function d3(v) { return Math.max(0, Math.min(255, Math.round(v))); }
D.register('surf', function (node) {
  var b = fig(node, 660, 540, 430, 420, false), ax = b.ax, V = { az: .72, tl: .52 }; turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); }); plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, q = still() ? 0 : s; if (!s) V.home(); if (!V.hand) V.az = .72 + .34 * Math.sin(q * .45); ax.clear(); label(c, 'drag to turn', b.W - 14, 20, { size: p ? 14 : 17, color: K.MUT, align: 'right' }); surfD(c, b.W / 2, b.H * .62, p ? 176 : 272, V, 1.0 + .28 * Math.sin(q * .8), .25 + .30 * Math.sin(q * .55), Q, K, p, p ? 16 : 20); }, 0);
});
D.register('flvsurface', function (node) {
  var b = fig(node, 1180, 520, 430, 780), ax = b.ax, L = 1, v = .32, V = { az: .72, tl: .52 }; turnable(node, b, V, 0, 0, b.port ? b.W : 670, b.port ? 320 : b.H, function () { draw(); });
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var F = surfD(c, p ? W / 2 : 330, p ? 190 : 330, p ? 150 : 246, V, L, v, Q, K, p, sz), n = [[p ? 330 : 40, 'length', Q.l, .55, 1.73, function (x) { return flA(x) * fvA(v); }, L, [.6, 1, 1.4]], [p ? 520 : 288, 'velocity', Q.v, -.5, 1, function (x) { return flA(L) * fvA(x); }, v, [-.5, 0, .5, 1]]]; n.forEach(function (r) { part(ax, p ? 46 : 730, r[0], W - (p ? 12 : 24), r[0] + (p ? 118 : 158), r[3], r[4], 0, 1.7); ax.frame({ grid: true, xticks: r[7], yticks: [0, 1], xlabel: '', yfmt: function (q) { return d0(q * 100); }, xfmt: function (q) { return r[1] === 'length' ? d0(q * 100) + '%' : num(q, 1); } }); curve(ax, r[5], r[3], r[4], { color: r[2], width: 4 }); dot(c, ax.X(r[6]), ax.Y(r[5](r[6])), 8, K.INK); label(c, 'cut along ' + r[1], p ? 50 : 736, r[0] - 14, { size: p ? 15 : 18, color: r[2] }); }); label(c, 'drag to turn', p ? W - 14 : 660, 20, { size: p ? 14 : 17, color: K.MUT, align: 'right' }); label(c, 'force ' + d0(F * 100) + ' %  =  ' + d0(F * M.F0) + ' N', p ? 14 : 30, p ? H - 26 : H - 20, { size: sz + 3, color: K.INK, plate: true }); }
  selfslide(node, b.ctl, 'Length', 100, 35, function (q) { return d0(65 + q) + ' %'; }, function (q, s) { L = .65 + q / 100; if (s === 0) V.home(); if (!V.hand && s < 9 && s) V.az = .72 + .3 * Math.sin(s * .4); draw(); }, function (q) { return 42 - 34 * Math.cos(q * .5 + 1.36); }); slider(b.ctl, 'Velocity', -.45, .95, .01, .32, function (q) { return num(q, 2); }, function (q) { v = q; draw(); }); node._draw = draw; draw();
});
D.register('musclemodel', function (node) {
  var b = fig(node, 1180, 420, 430, 600), ax = b.ax, a = 1, L = 1, v = 0;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, fl = flA(L), fv = fvA(v), F = M.F0 * a * fl * fv; ax.clear(); [['F', '0', 'F₀', 1, K.INK, '1871 N'], ['a', '', 'activation', a, Q.a, fmt(a, 2)], ['F', 'L', 'force–length', fl, Q.l, fmt(fl, 2)], ['F', 'V', 'force–velocity', fv, Q.v, fmt(fv, 2)]].forEach(function (r, i) { var w = p ? 82 : 170, g = p ? 104 : 280, x = (p ? 14 : 70) + i * g, y0 = p ? 50 : 60, h = p ? 210 : 190, top = 1.8; subt(c, [r[0], r[1]], x + w / 2, p ? 20 : 26, { size: sz + 5, color: r[4], align: 'center' }); c.save(); c.fillStyle = tint(r[4], .10); c.fillRect(x, y0, w, h); c.fillStyle = tint(r[4], .75); c.fillRect(x, y0 + h - h * r[3] / top, w, h * r[3] / top); c.restore(); line(c, [[x - 6, y0 + h - h / top], [x + w + 6, y0 + h - h / top]], K.INK, 1.8, [5, 4]); label(c, r[5], x + w / 2, y0 + h + (p ? 20 : 26), { size: p ? 16 : 22, align: 'center' }); if (i < 3) label(c, '×', x + w + (g - w) / 2, y0 + h / 2, { size: p ? 20 : 34, align: 'center' }); }); var y = p ? 380 : 340, x0 = p ? 14 : 70, W2 = p ? W - 28 : 1010; label(c, 'F = ' + d0(F) + ' N', x0, y - (p ? 28 : 8), { size: p ? 24 : 30, color: Q.v }); y += p ? 0 : 16; c.save(); c.fillStyle = tint(Q.v, .12); c.fillRect(x0, y, W2, p ? 40 : 40); c.fillStyle = Q.v; c.fillRect(x0, y, W2 * F / M.F0 / 1.8, 40); c.restore(); line(c, [[x0 + W2 / 1.8, y - 8], [x0 + W2 / 1.8, y + 48]], K.INK, 2, [5, 4]); subt(c, ['F', '0'], x0 + W2 / 1.8 + 8, y - 12, { size: p ? 15 : 18 }); }
  slider(b.ctl, 'Activation a', 0, 1, .01, 1, function (q) { return fmt(q, 2); }, function (q) { a = q; draw(); }); slider(b.ctl, 'Length L', .6, 1.7, .01, 1, function (q) { return d0(q * 100) + ' %'; }, function (q) { L = q; draw(); }); slider(b.ctl, 'Velocity v', -.4, 1, .01, 0, function (q) { return num(q, 2); }, function (q) { v = q; draw(); }); node._draw = draw; draw();
});

/* ============================================================
   THE WORK LOOP
   ============================================================ */
function loopr(on_, off, fr, exc) { var n = 400, dt = 1000 / fr / n, E = [], i, k; for (k = 0; k < 2; k++) for (i = 0; i < n; i++) { var pc = i / n * 100; E.push(off > 100 ? (pc >= on_ || pc <= off - 100 ? 1 : 0) : pc >= on_ && pc <= off ? 1 : 0); } E.push(E[0]); var A = activate(E, dt, M.TAU_A, M.TAU_D).slice(n), am = exc / 1000 / M.L0, L = [], F = [], W = 0; for (i = 0; i <= n; i++) { var ph = TAU * i / n, V = -TAU * fr * am * Math.cos(ph) / M.VX; L.push(1 + am * Math.sin(ph)); F.push(A[i] * M.F0 * flA(L[i]) * fvA(V)); if (i) W += F[i] * V * M.VX * M.L0 * dt / 1000; } return { n: n, L: L, F: F, A: A, W: W, am: am }; }
D.register('phases', function (node) {
  var b = fig(node, 1180, 300, 430, 330, false), ax = b.ax, r = loopr(22, 66, 2, 20);
  plays(node, function (s) { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? .38 : (s / 5) % 1, i; ax.clear(); part(ax, p ? 14 : 250, 40, W - 14, H - (p ? 34 : 40), 0, 100, .68, 1.32); [[0, 25, Q.p, 'lengthens'], [25, 75, Q.t, 'shortens'], [75, 100, Q.p, 'lengthens']].forEach(function (g, n) { c.save(); c.fillStyle = tint(g[2], .10); c.fillRect(ax.X(g[0]), 40, ax.X(g[1]) - ax.X(g[0]), H - (p ? 74 : 80)); c.restore(); label(c, g[3], (ax.X(g[0]) + ax.X(g[1])) / 2, 20, { size: p ? 14 : 18, align: 'center', color: g[2] }); }); for (i = 0; i < 400; i += 4) { c.fillStyle = tint(Q.a, .95 * r.A[i]); c.fillRect(ax.X(i / 4), H - (p ? 32 : 38), (ax.X(1) - ax.X(0)) + .6, p ? 14 : 18); } label(c, 'activation', ax.X(p ? 50 : 40), H - (p ? 8 : 10), { size: p ? 13 : 15, color: Q.a, align: 'center' }); ax.poly(r.L.map(function (l, i) { return [i / 4, l]; }), { color: Q.l, width: 4.5 }); var L = r.L[Math.round(u * 400)]; line(c, [[ax.X(u * 100), 40], [ax.X(u * 100), H - 38]], K.MUT, 1.6, [5, 4]); dot(c, ax.X(u * 100), ax.Y(L), 9, Q.v); if (!p) belly(c, [116, H / 2 - L * 104], [116, H / 2 + L * 104], 34, { rest: 150, t0: .12, t1: .12, tw: 8 }); }, 1.9);
});
D.register('workloop', function (node) {
  var b = fig(node, 1180, 500, 430, 760), ax = b.ax, on_ = 22, off = 66, fr = 2, r = loopr(22, 66, 2, 20), u = .4;
  function draw() { var c = ax.c, K = C(), Q = MC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, i = Math.round(u * 400) % 400, n; ax.clear(); part(ax, p ? 14 : 200, p ? 34 : 40, p ? W - 14 : 560, p ? 170 : 230, 0, 100, .7, 1.3); label(c, 'length', ax.X(0) + 4, p ? 16 : 20, { size: sz, color: Q.l }); [[25, 75]].forEach(function (g) { c.save(); c.fillStyle = tint(Q.t, .10); c.fillRect(ax.X(g[0]), p ? 34 : 40, ax.X(g[1]) - ax.X(g[0]), (p ? 260 : 360)); c.restore(); }); ax.poly(r.L.map(function (l, j) { return [j / 4, l]; }), { color: Q.l, width: 4 }); dot(c, ax.X(u * 100), ax.Y(r.L[i]), 7, Q.l); part(ax, p ? 14 : 200, p ? 200 : 270, p ? W - 14 : 560, p ? 294 : 400, 0, 100, 0, 1.05); label(c, 'activation', ax.X(0) + 4, (p ? 186 : 256), { size: sz, color: Q.a }); ax.poly(r.A.map(function (l, j) { return [j / 4, l]; }), { color: Q.a, width: 4 }); line(c, [[ax.X(0), ax.Y(0)], [ax.X(100), ax.Y(0)]], K.INK, 1.6); dot(c, ax.X(u * 100), ax.Y(r.A[i]), 7, Q.a); label(c, 'one cycle: ' + d0(1000 / fr) + ' ms', (ax.X(0) + ax.X(100)) / 2, p ? 314 : 428, { size: p ? 14 : 17, align: 'center', color: K.MUT }); if (!p) belly(c, [92, 220 - r.L[i] * 130], [92, 220 + r.L[i] * 130], 36, { rest: 180, t0: .12, t1: .12, tw: 9 });
    part(ax, p ? 54 : 700, p ? 390 : 70, W - (p ? 12 : 24), H - (p ? 54 : 62), .7, 1.3, 0, 2000); ax.frame({ grid: true, xticks: [.8, 1, 1.2], yticks: [0, 500, 1000, 1500, 2000], xlabel: 'Length (part of optimal)', yfmt: d0, xfmt: function (q) { return d0(q * 100) + '%'; } }); label(c, 'force (N)', p ? 10 : 660, p ? 364 : 26, { size: p ? 14 : 17, color: K.MUT }); label(c, 'work ' + num(r.W, 1) + ' J', p ? 120 : 780, p ? 364 : 26, { size: sz + 3, color: r.W >= 0 ? Q.t : Q.v }); label(c, 'power ' + num(r.W * fr, 0) + ' W', p ? 270 : 950, p ? 364 : 26, { size: sz + 3, color: Q.m }); c.save(); c.fillStyle = tint(r.W >= 0 ? Q.t : Q.v, .18); c.beginPath(); r.L.forEach(function (l, j) { var X = ax.X(l), Y = ax.Y(r.F[j]); j ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); c.fill(); c.restore(); var P = []; for (n = 0; n <= 400; n += 2) P.push([r.L[n], r.F[n]]); ax.poly(P, { color: Q.m, width: 4.5 }); [60, 180, 250].forEach(function (j) { var a = [ax.X(r.L[j]), ax.Y(r.F[j])], d = [ax.X(r.L[j + 10]), ax.Y(r.F[j + 10])]; if (Math.hypot(a[0] - d[0], a[1] - d[1]) > 7) arrow(c, a[0], a[1], d[0], d[1], { color: Q.m, width: 5 }); }); dot(c, ax.X(r.L[i]), ax.Y(r.F[i]), 9, Q.v); }
  function go() { r = loopr(on_, off, fr, 20); draw(); } slider(b.ctl, 'Switch on', 0, 40, 1, 22, function (q) { return d0(q) + ' %'; }, function (q) { on_ = q; go(); }); slider(b.ctl, 'Switch off', 41, 90, 1, 66, function (q) { return d0(q) + ' %'; }, function (q) { off = q; go(); }); slider(b.ctl, 'Cycles per second', .5, 5, .5, 2, function (q) { return fmt(q, 1); }, function (q) { fr = q; go(); }); plays(node, function (s) { u = still() ? .4 : (s / 4.5) % 1; draw(); }, 1.8);
});


D.boot();

})();
