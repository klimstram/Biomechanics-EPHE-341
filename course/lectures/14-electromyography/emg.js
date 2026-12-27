/* ============================================================
   EPHE 341: Electromyography
   Interactive figures. Needs deck-core.js, emgdata.js and gaitdata.js.
   Electrode 1 blue, electrode 2 red, the difference green, noise orange.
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
var PM = {"arm":{"n":30,"w":520,"h":720,"r":7,"s":900,"x0":-0.1247,"z1":1.4826,"p":[{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0316,0.859],"h":[0.0432,0.7748]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0516,0.8624],"h":[0.0696,0.7794]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0712,0.8675],"h":[0.0955,0.786]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.0904,0.8741],"h":[0.1208,0.7947]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.109,0.8822],"h":[0.1453,0.8054]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1269,0.8917],"h":[0.1689,0.818]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.144,0.9027],"h":[0.1914,0.8325]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1602,0.915],"h":[0.2128,0.8487]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1754,0.9286],"h":[0.2329,0.8666]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1895,0.9433],"h":[0.2515,0.886]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2024,0.9591],"h":[0.2685,0.9069]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2141,0.9759],"h":[0.2839,0.9291]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2244,0.9937],"h":[0.2975,0.9525]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2333,1.0121],"h":[0.3093,0.9769]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2408,1.0313],"h":[0.3192,1.0022]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2469,1.051],"h":[0.3272,1.0282]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2513,1.0712],"h":[0.3331,1.0547]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2543,1.0916],"h":[0.3369,1.0817]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2556,1.1123],"h":[0.3387,1.109]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2554,1.133],"h":[0.3384,1.1363]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2536,1.1537],"h":[0.3361,1.1636]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2502,1.1741],"h":[0.3316,1.1906]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2453,1.1943],"h":[0.3251,1.2172]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2389,1.214],"h":[0.3166,1.2432]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.231,1.2332],"h":[0.3062,1.2684]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2216,1.2517],"h":[0.2939,1.2928]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.2109,1.2694],"h":[0.2797,1.3162]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1989,1.2862],"h":[0.2639,1.3384]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1856,1.302],"h":[0.2464,1.3593]},{"s":[-0.0134,1.3712],"e":[-0.0047,1.1226],"w":[0.1712,1.3167],"h":[0.2274,1.3787]}]},"s16":{"n":36,"w":280,"h":492,"r":8,"s":300,"x0":-0.5133,"z1":1.6167,"len":1.292,"p":[]},"s15":{"n":36,"w":292,"h":492,"r":8,"s":300,"x0":-0.4733,"z1":1.62,"len":1.277,"p":[]},"front":{"n":1,"w":344,"h":744,"r":1,"s":420,"x0":-0.4071,"z1":1.7552},"back":{"n":1,"w":312,"h":744,"r":2,"s":420,"x0":-0.3714,"z1":1.7552}};
var PI = {}, PCYC = { run: 1, fast: 1, walk: 1, carry: 1, haul: 1, up: 1, down: 1, upfast: 1, bound: 1, climb: 1, hop: 1, s16: 1, s15: 1 };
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
var PNM = {}; window.CAST = {"arm": "arjun", "front": "mateo", "back": "mateo"};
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


function bend(s) { return 72 - 58 * Math.cos(s * .9); }
/* ============================================================
   THE SIGNAL MODEL
   muap(): one potential as an electrode sees it go past. A pool of 120 motor
   units makes the interference pattern: small units first, each with its own
   rate and a little irregularity.
   ============================================================ */

function muap(t, dur, amp) {
  dur = dur || 0.008; amp = amp == null ? 1 : amp;
  var s = dur / 6, x = t / s;
  return amp * (1 - x * x) * Math.exp(-0.5 * x * x);
}

function combGain(f, d_mm, cv) {
  return 2 * Math.abs(Math.sin(Math.PI * f * (d_mm * 1e-3) / cv));
}
function combZeros(d_mm, cv, fmax) {
  var z = [], f0 = cv / (d_mm * 1e-3);
  for (var k = 1; k * f0 <= fmax; k++) z.push(k * f0);
  return z;
}

function biquads(order, wc, type) {
    var n = Math.max(1, Math.round(order / 2)), out = [];
  var k = Math.tan(Math.PI * wc / 2);
  for (var i = 0; i < n; i++) {
    var th = Math.PI * (2 * i + 1) / (2 * n * 1) + Math.PI / 2;      var q = 1 / (2 * Math.cos(Math.PI * (2 * i + 1) / (4 * n)));
    var norm = 1 / (1 + k / q + k * k);
    var b0, b1, b2;
    if (type === 'low') { b0 = k * k * norm; b1 = 2 * b0; b2 = b0; }
    else                { b0 = norm;         b1 = -2 * b0; b2 = b0; }
    out.push({ b0: b0, b1: b1, b2: b2,
               a1: 2 * (k * k - 1) * norm,
               a2: (1 - k / q + k * k) * norm });
  }
  return out;
}
function runBiquad(x, s) {
  var y = new Float64Array(x.length), z1 = 0, z2 = 0;
  for (var i = 0; i < x.length; i++) {
    var v = s.b0 * x[i] + z1;
    z1 = s.b1 * x[i] - s.a1 * v + z2;
    z2 = s.b2 * x[i] - s.a2 * v;
    y[i] = v;
  }
  return y;
}
function rev(x) {
  var y = new Float64Array(x.length);
  for (var i = 0; i < x.length; i++) y[i] = x[x.length - 1 - i];
  return y;
}
function pad(x, n) {
  var y = new Float64Array(x.length + 2 * n), i;
  for (i = 0; i < n; i++) y[i] = 2 * x[0] - x[n - i];
  for (i = 0; i < x.length; i++) y[n + i] = x[i];
  for (i = 0; i < n; i++) y[n + x.length + i] = 2 * x[x.length - 1] - x[x.length - 2 - i];
  return y;
}
function sosOnce(x, sos) {
  var y = x;
  for (var i = 0; i < sos.length; i++) y = runBiquad(y, sos[i]);
  return y;
}
function filtfilt(x, sos) {
  var n = Math.min(Math.floor(x.length / 3), 600);
  var p = pad(x, n);
  var y = rev(sosOnce(rev(sosOnce(p, sos)), sos));
  return y.slice(n, n + x.length);
}
function bandpass(x, fs, lo, hi) {
  var y = filtfilt(x, biquads(4, lo / (fs / 2), 'high'));
  return filtfilt(y, biquads(4, hi / (fs / 2), 'low'));
}
function lowpass(x, fs, fc, zeroPhase, order) {
    var sos = biquads(order || 2, fc / (fs / 2), 'low');
  return zeroPhase === false ? sosOnce(x, sos) : filtfilt(x, sos);
}
function rectify(x) {
  var y = new Float64Array(x.length);
  for (var i = 0; i < x.length; i++) y[i] = Math.abs(x[i]);
  return y;
}
function movingRMS(x, fs, winMs) {
  var w = Math.max(2, Math.round(winMs / 1000 * fs));
  var y = new Float64Array(x.length), acc = 0, i;
  var half = Math.floor(w / 2);
  for (i = 0; i < x.length; i++) {
    acc += x[i] * x[i];
    if (i >= w) acc -= x[i - w] * x[i - w];
    var k = Math.min(i + 1, w);
    y[Math.max(0, i - half)] = Math.sqrt(acc / k);
  }
  for (i = Math.max(0, x.length - half); i < x.length; i++) y[i] = y[Math.max(0, x.length - half - 1)];
  return y;
}
function rms(x) {
  var s = 0; for (var i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

function spectrum(x, fs) {
  var n = 1; while (n * 2 <= x.length) n *= 2;
  var re = new Float64Array(n), im = new Float64Array(n), i;
  for (i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
    for (i = 1, j = 0; i < n; i++) {
    var bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr;
                 var ti = im[i]; im[i] = im[j]; im[j] = ti; }
  }
  var j;
  for (var len = 2; len <= n; len <<= 1) {
    var ang = -2 * Math.PI / len;
    var wr = Math.cos(ang), wi = Math.sin(ang);
    for (i = 0; i < n; i += len) {
      var cr = 1, ci = 0;
      for (var k = 0; k < len / 2; k++) {
        var ur = re[i + k], ui = im[i + k];
        var vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        var vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  var m = n / 2, f = new Float64Array(m), P = new Float64Array(m);
  for (i = 0; i < m; i++) { f[i] = i * fs / n; P[i] = (re[i] * re[i] + im[i] * im[i]) / n; }
  return { f: f, P: P };
}
function medianFreq(x, fs, lo, hi) {
  lo = lo == null ? 20 : lo; hi = hi == null ? 450 : hi;
  var s = spectrum(x, fs), tot = 0, i;
  for (i = 0; i < s.f.length; i++) if (s.f[i] >= lo && s.f[i] <= hi) tot += s.P[i];
  var acc = 0;
  for (i = 0; i < s.f.length; i++) {
    if (s.f[i] < lo || s.f[i] > hi) continue;
    acc += s.P[i];
    if (acc >= tot / 2) return s.f[i];
  }
  return hi;
}

var DEG = Math.PI / 180;
var EMG = (typeof window !== 'undefined' && window.EMG14) || {};


var EMG = window.EMG14 || {}, FS = 2000;
function QE() { var K = C(); return { a: K.BLUE, b: K.ACC, o: K.GRN, n: K.ORG, v: K.VIO, m: light() ? '#a63d33' : '#d9695d' }; }
var CACHE = {}; function once(k, f) { return CACHE[k] || (CACHE[k] = f()); }
function rnd0(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }
var NU = 120, POOL = (function () { var p = [], i, f; for (i = 0; i < NU; i++) { f = i / (NU - 1); p.push({ th: Math.exp(f * Math.log(70)) / 70 * .85, P: Math.exp(f * Math.log(100)), peak: 40 - 15 * f, ty: f < .5 ? 0 : f < .85 ? 1 : 2 }); } return p; })();
function rateOf(u, e) { return e < u.th ? 0 : 8 + (u.peak - 8) * Math.min(1, (e - u.th) / (1 - u.th)); }
function addTo(y, i0, dur, a, fs) { fs = fs || FS; var w = Math.round(dur * 1.1 * fs), i; for (i = Math.max(0, i0 - w); i < Math.min(y.length, i0 + w); i++) y[i] += muap((i - i0) / fs, dur, a); }
/* a recording of T seconds for an effort e(t), 0 to 1 */
function emgOf(eff, T, seed) {
  var y = new Float64Array(Math.round(T * FS)), r = rnd0(seed || 11); POOL.forEach(function (u, k) { var t = r() * .1; while (t < T) { var f = rateOf(u, eff(t)); if (!f) { t += .02; continue; } addTo(y, Math.round(t * FS), .008, Math.sqrt(u.P) * (k % 2 ? 1 : -1)); t += (.8 + .4 * r()) / f; } }); return y;
}
/* draw a part of a recording, from t0 to t1, between x0 and x1. Every pixel column gets its lowest and highest value */
function wave(c, y, fs, t0, t1, x0, x1, yc, sc, col, lw, upto) {
  var n = Math.max(2, Math.round(x1 - x0)), i, k, per = (t1 - t0) * fs / n; c.save(); c.strokeStyle = col; c.lineWidth = lw || 1.4; c.lineJoin = 'round'; c.beginPath();
  if (per < 2.2) { var a = Math.max(0, Math.ceil(t0 * fs)), b = Math.min(y.length - 1, Math.floor(Math.min(t1, upto == null ? t1 : upto) * fs)); for (i = a; i <= b; i++) { var X = x0 + (i / fs - t0) / (t1 - t0) * (x1 - x0), Y = yc - y[i] * sc; i === a ? c.moveTo(X, Y) : c.lineTo(X, Y); } }
  else for (i = 0; i < n; i++) { var s0 = Math.floor((t0 * fs) + i * per), s1 = Math.min(y.length, Math.floor(s0 + per) + 1), lo = 1e9, hi = -1e9; if (upto != null && s0 / fs > upto) break; for (k = Math.max(0, s0); k < s1; k++) { if (y[k] < lo) lo = y[k]; if (y[k] > hi) hi = y[k]; } if (hi < lo) continue; if (i % 2) { c.lineTo(x0 + i, yc - lo * sc); c.lineTo(x0 + i, yc - hi * sc); } else { c.lineTo(x0 + i, yc - hi * sc); c.lineTo(x0 + i, yc - lo * sc); } }
  c.stroke(); c.restore();
}
function peakOf(y) { var m = 1e-9, i; for (i = 0; i < y.length; i++) m = Math.max(m, Math.abs(y[i])); return m; }
function gx(ax) { return function (v) { return ax.X(v); }; } function gy_(ax) { return function (v) { return ax.Y(v); }; }
function fnline(c, f, a, b, X, Y, col, w, n, dash) { var L = [], i; n = n || 160; for (i = 0; i <= n; i++) { var t = a + (b - a) * i / n; L.push([X(t), Y(f(t))]); } line(c, L, col, w || 3, dash); }
function tubeH(c, x, y, w, r, col, al) { c.save(); if (al != null) c.globalAlpha *= al; var g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, shade(col, .34)); g.addColorStop(.45, shade(col, .05)); g.addColorStop(1, shade(col, -.30)); c.fillStyle = g; c.beginPath(); c.roundRect(x, y - r, w, 2 * r, r * .7); c.fill(); c.restore(); }
/* one contact of an electrode, sitting on the line y */
function pad1(c, x, y, s, col, txt_, sz) { c.save(); c.fillStyle = col; c.beginPath(); c.roundRect(x - s, y - s * 1.1, 2 * s, s * 1.1, [s * .4, s * .4, 0, 0]); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - s * .7, y - s * .95, s * 1.4, s * .22); c.restore(); if (txt_) label(c, txt_, x, y - s * 1.1 - (sz || 16) * .8, { size: sz || 16, align: 'center', color: col }); }
function amp3(c, x, y, s, col) { c.save(); c.fillStyle = tint(col, .16); c.strokeStyle = col; c.lineWidth = Math.max(2.5, s * .07); c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * .8, y - s); c.lineTo(x + s, y); c.lineTo(x - s * .8, y + s); c.closePath(); c.fill(); c.stroke(); c.restore(); }
function curveTo(c, a, b, m, col, w) { c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.bezierCurveTo(m[0], m[1], m[2], m[3], b[0], b[1]); c.stroke(); c.restore(); }
function screen(c, x, y, w, h, K) { c.save(); c.fillStyle = light() ? '#f3f6f9' : '#101d31'; c.strokeStyle = K.GRID; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke(); c.restore(); }
function ink3() { return light() ? '#5b6675' : '#9fb0c6'; }

/* ============================================================
   THE WORD, THE PLAN, THE MUSCLE
   ============================================================ */
/* a curl of the elbow: up, hold, down, rest */
function curlP(t) { t %= 4.6; return t < 1.4 ? ease(t / 1.4) : t < 2.2 ? 1 : t < 3.6 ? 1 - ease((t - 2.2) / 1.4) : 0; }
function curlE(t) { t %= 4.6; return t < 1.4 ? .06 + .60 * Math.sin(Math.PI * Math.min(1, t / 1.5)) + .18 * t : t < 2.2 ? .34 : t < 3.6 ? .24 : .012; }
D.register('hook', function (node) {
  var b = fig(node, 660, 580, 430, 540, false), ax = b.ax; function sg() { return once('curl', function () { return emgOf(curlE, 4.6); }); }
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var t = still() ? 4.55 : s % 4.6, tp = still() ? 1.8 : t, f = 14 + 104 * curlP(tp), S = p ? 520 : 610, h = p ? 150 : 170, y0 = H - h - 8, q = arm(c, f, W * (p ? .30 : .27), p ? 236 : 248, S), u = Math.hypot(q.I[0] - q.O[0], q.I[1] - q.O[1]), d = [(q.I[0] - q.O[0]) / u, (q.I[1] - q.O[1]) / u], n = [-d[1], d[0]]; if (n[0] < 0) n = [-n[0], -n[1]];
    var r = .021 * S * Math.sqrt(.165 * S / (u * .72)) * .92, m = [q.O[0] + d[0] * u * .42 + n[0] * r, q.O[1] + d[1] * u * .42 + n[1] * r], g = p ? 11 : 13, ex = W * (p ? .78 : .74), ey = p ? 96 : 104; [-1, 1].forEach(function (k) { var e = [m[0] + d[0] * k * g, m[1] + d[1] * k * g]; curveTo(c, e, [ex - 46, ey + k * 9], [e[0] + 70, e[1] - 30, ex - 120, ey + k * 9], k < 0 ? Q.a : Q.b, 3); c.save(); c.translate(e[0], e[1]); c.rotate(Math.atan2(d[1], d[0])); c.fillStyle = k < 0 ? Q.a : Q.b; c.beginPath(); c.roundRect(-7, -5, 14, 10, 3); c.fill(); c.restore(); });
    amp3(c, ex - 10, ey, p ? 30 : 38, Q.o); curveTo(c, [ex + (p ? 20 : 28), ey], [W - 30, y0 + 4], [W - 14, ey, W - 30, ey + 60], Q.o, 3); label(c, 'amplifier', ex - 14, ey - (p ? 46 : 56), { size: sz - 1, align: 'center', color: K.MUT });
    screen(c, 4, y0, W - 8, h, K); wave(c, sg(), FS, 0, 4.6, 14, W - 14, y0 + h * .47, h * .36 / peakOf(sg()), Q.o, 1.4, t); label(c, 'EMG (volts)', 16, y0 + 18, { size: p ? 14 : 17, color: K.MUT }); label(c, 'time (s)', W - 18, y0 + h - 15, { size: p ? 14 : 17, color: K.MUT, align: 'right' }); if (!still()) line(c, [[14 + (W - 28) * t / 4.6, y0 + 8], [14 + (W - 28) * t / 4.6, y0 + h - 8]], K.MUT, 1.5);
  }, 1.8);
});
/* three pictures side by side: what we need to know */
D.register('road', function (node) {
  var b = fig(node, 1180, 330, 430, 560, false), ax = b.ax; function sg() { return once('road', function () { return emgOf(function (t) { return t < .4 ? .01 : t < 2.4 ? .5 : .01; }, 3); }); }
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, t = still() ? 2.9 : s % 3.6; ax.clear(); var cw = p ? W : W / 3, ch = p ? H / 3 : H;
    for (var i = 0; i < 3; i++) { var x = p ? 0 : i * cw, y = p ? i * ch : 0, cx = x + cw / 2 + (p ? 20 : 0), cy = y + ch * .5; label(c, String(i + 1), x + (p ? 16 : 26), y + (p ? 24 : 28), { size: p ? 26 : 34, color: Q.m }); if (i < 2 && !p) arrow(c, x + cw - 22, cy, x + cw + 26, cy, { color: K.MUT, width: 5 });
      if (i === 0) poolPic(c, cx, cy + (p ? 0 : 8), p ? .52 : .86, t > .4 && t < 2.5 ? [1, 1, 0] : [0, 0, 0]);
      else if (i === 1) { var w = p ? 290 : 300; [-1, 0, 1].forEach(function (k) { var yy = cy + k * (p ? 36 : 62) + 6, xx = cx - w / 2; tubeH(c, xx, yy, w, p ? 13 : 22, '#b5483c'); var X = ((t * 1.1 + .35 * (k + 1)) % 1.3) / 1.2 * w; c.save(); c.beginPath(); c.rect(xx, yy - 80, w, 160); c.clip(); fnline(c, function (q) { return muap(q / 1000, .009, 1); }, -9, 9, function (q) { return xx + X + q * (p ? 3 : 4); }, function (v) { return yy - (p ? 13 : 22) - v * (p ? 14 : 24); }, Q.o, 3.5, 60); c.restore(); }); }
      else { var w2 = p ? 300 : 330; screen(c, cx - w2 / 2, cy - ch * .30, w2, ch * .66, K); wave(c, sg(), FS, 0, 3, cx - w2 / 2 + 8, cx + w2 / 2 - 8, cy + 6, ch * .26 / peakOf(sg()), Q.o, 1.4, Math.min(3, t)); } }
  }, 2.9);
});
/* the cross-section: three motor units mixed through each other. Fibre size follows the type */
var UNIT = [{ n: 10, r: 4.6, th: 10, name: 'unit 1', ty: 'type I' }, { n: 18, r: 6.4, th: 38, name: 'unit 2', ty: 'type IIa' }, { n: 28, r: 8.6, th: 72, name: 'unit 3', ty: 'type IIb' }]; UNIT.forEach(function (q) { q.tw = q.n * q.r * q.r; }); var UTOT = UNIT[0].tw + UNIT[1].tw + UNIT[2].tw;
function ucol(i) { var K = C(); return [K.BLUE, K.ORG, K.ACC][i]; }
var FIB = (function () {
  var pts = [], i, j, k = 0, sp = 21; for (j = 0; j < 11; j++) for (i = 0; i < 12; i++) { var x = i * sp + (j % 2 ? sp / 2 : 0) - (11 * sp / 2 + sp / 4), y = (j - 5) * sp * .87, ex = x / (12 * sp * .48), ey = y / (11 * sp * .87 * .52); if (ex * ex + ey * ey > .92 + .1 * Math.sin(i * 2.1 + j * 1.7)) continue; pts.push({ x: x, y: y, u: -1 }); }
  var o = pts.map(function (q, n) { return n; }), seed = 7; for (i = o.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; j = seed % (i + 1); var t = o[i]; o[i] = o[j]; o[j] = t; } UNIT.forEach(function (q, u) { for (var m = 0; m < q.n && k < o.length; m++, k++) pts[o[k]].u = u; }); return pts;
})();
function poolPic(c, x, y, k, on) { var K = C(); c.save(); c.fillStyle = tint(light() ? '#a63d33' : '#d9695d', .07); c.strokeStyle = tint(light() ? '#a63d33' : '#d9695d', .5); c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, 138 * k, 112 * k, 0, 0, 7); c.fill(); c.stroke(); c.restore(); FIB.forEach(function (f) { c.save(); c.beginPath(); c.arc(x + f.x * k, y + f.y * k, (f.u < 0 ? 6 : UNIT[f.u].r) * k, 0, 7); if (f.u < 0) { c.fillStyle = K.MUT; c.globalAlpha = .18; } else { c.fillStyle = ucol(f.u); c.globalAlpha = on[f.u] ? 1 : .20; } c.fill(); if (f.u >= 0 && on[f.u]) { c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.4; c.stroke(); } c.restore(); }); }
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

/* fibre types under the microscope */
D.register('fibres', function (node) {
  var b = fig(node, 480, 540, 430, 380, false), ax = b.ax, N = [['type I', 'slow, red, small'], ['type IIa', 'fast, red to pink'], ['type IIb', 'fast, white, large']];
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, cur = still() ? -1 : Math.floor(s / 1.8) % 4 - 1, r0 = rnd0(5), sp = p ? 58 : 66, i, j, col = ['#8f2f2a', '#c9736a', '#ecc9c0'], top = p ? 8 : 10, hh = p ? 220 : 340; ax.clear(); c.save(); c.beginPath(); c.roundRect(4, top, W - 8, hh, 14); c.clip(); c.fillStyle = light() ? '#f7e9e3' : '#3a2523'; c.fillRect(0, 0, W, H);
    for (j = -1; j < 8; j++) for (i = -1; i < 10; i++) { var q = r0(), ty = q < .42 ? 0 : q < .72 ? 1 : 2, x = i * sp + (j % 2 ? sp / 2 : 0) + (r0() - .5) * 6, y = top + j * sp * .86 + 16 + (r0() - .5) * 6, r = sp * [.43, .47, .53][ty], k, m = 7, ph = r0() * 6; c.save(); c.globalAlpha = cur < 0 || cur === ty ? 1 : .28; c.beginPath(); for (k = 0; k <= m; k++) { var a = ph + k / m * TAU, rr = r * (1 + .10 * Math.sin(k * 2.7 + i + j)); if (k === m) c.closePath(); else k ? c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)) : c.moveTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } c.fillStyle = col[ty]; c.strokeStyle = light() ? '#fff' : '#2a1614'; c.lineWidth = 4; c.lineJoin = 'round'; c.fill(); c.stroke(); c.restore(); } c.restore();
    N.forEach(function (n, i) { var y = top + hh + (p ? 32 : 44) + i * (p ? 42 : 52); c.save(); c.globalAlpha = cur < 0 || cur === i ? 1 : .4; c.fillStyle = col[i]; c.strokeStyle = K.MUT; c.lineWidth = 1; c.beginPath(); c.arc(p ? 26 : 34, y, [11, 13, 15][i], 0, 7); c.fill(); c.stroke(); c.restore(); label(c, n[0], p ? 52 : 64, y, { size: p ? 18 : 23 }); label(c, n[1], p ? 150 : 176, y, { size: p ? 16 : 20, color: K.MUT }); });
  }, 0);
});
/* Johnson et al. 1973: mean per cent of type I fibres, surface and deep */
var JOHN = [['soleus', 86.4, 89.0], ['tibialis anterior', 73.4, 72.7], ['biceps femoris', 66.9, null], ['deltoid', 53.3, 61.0], ['gastrocnemius lat.', 43.5, 50.3], ['vastus medialis', 43.7, 61.5], ['biceps brachii', 42.3, 50.5], ['vastus lateralis', 37.8, 46.9], ['triceps', 32.5, 32.7], ['rectus femoris lat.', 29.5, 42.0]];
D.register('ftype', function (node) {
  var b = fig(node, 1180, 520, 430, 690, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, u = still() ? 1 : ease(s / 1.6), cur = still() || s < 2.2 ? -1 : Math.floor((s - 2.2) / 1.5) % 11 - 1 + 0; ax.clear(); if (cur === 10) cur = -1; var x0 = p ? 14 : 230, x1 = W - (p ? 60 : 90), y0 = p ? 40 : 44, rh = (H - y0 - (p ? 34 : 40)) / 10, X = function (v) { return x0 + (x1 - x0) * v / 100; };
    [0, 25, 50, 75, 100].forEach(function (v) { line(c, [[X(v), y0 - 6], [X(v), H - (p ? 32 : 36)]], K.GRID, v === 50 ? 2.2 : 1.2); label(c, v + ' %', X(v), H - (p ? 14 : 16), { size: p ? 14 : 16, color: K.MUT, align: 'center' }); });
    JOHN.forEach(function (m, i) { var y = y0 + rh * i, on_ = cur < 0 || cur === i, h = p ? rh * .27 : rh * .34; c.save(); c.globalAlpha = on_ ? 1 : .32; label(c, m[0], p ? x0 : x0 - 16, p ? y + 9 : y + rh * .46, { size: sz, align: p ? 'left' : 'right' }); [m[1], m[2]].forEach(function (v, k) { if (v == null) return; var yy = (p ? y + 20 : y + rh * .10) + k * h, w = (X(v) - x0) * u; c.fillStyle = k ? tint(Q.m, .95) : tint(Q.m, .5); c.beginPath(); c.roundRect(x0, yy, w, h - 2, 4); c.fill(); label(c, fmt(v, 0), x0 + w + 6, yy + h / 2 - 1, { size: p ? 14 : 17, color: Q.m }); }); c.restore(); });
    label(c, 'type I fibres (%)', p ? 14 : x0, 16, { size: sz }); c.fillStyle = tint(Q.m, .5); c.fillRect(W - (p ? 210 : 270), 9, 18, 14); label(c, 'surface', W - (p ? 186 : 244), 16, { size: p ? 15 : 18 }); c.fillStyle = tint(Q.m, .95); c.fillRect(W - (p ? 96 : 120), 9, 18, 14); label(c, 'deep', W - (p ? 72 : 94), 16, { size: p ? 15 : 18 });
  }, 9);
});

/* ============================================================
   MOTOR UNITS
   ============================================================ */
D.register('unit', function (node) {
  var b = fig(node, 660, 560, 430, 450, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, k = W / 660, sz = p ? 16 : 20, z = still() ? 1.9 : s % 3.2, n = still() ? 0 : Math.floor(s / 3.2) % 2, Y0 = p ? 22 : 0; ax.clear(); var P = function (x, y) { return [x * k, y * k * (p ? .98 : 1) + Y0]; }, U = [Q.a, K.ORG];
    /* the spinal cord, cut across */ var o = P(130, 118); c.save(); c.fillStyle = light() ? '#f2ead8' : '#4a4436'; c.strokeStyle = light() ? '#cdbf9d' : '#786f57'; c.lineWidth = 2; c.beginPath(); c.ellipse(o[0], o[1], 112 * k, 84 * k, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = light() ? '#d9b9ab' : '#7d5a4e'; [-1, 1].forEach(function (d) { c.beginPath(); c.ellipse(o[0] + d * 34 * k, o[1] + 18 * k, 30 * k, 38 * k, d * .35, 0, 7); c.fill(); c.beginPath(); c.ellipse(o[0] + d * 32 * k, o[1] - 32 * k, 12 * k, 32 * k, -d * .35, 0, 7); c.fill(); }); c.fillRect(o[0] - 34 * k, o[1] - 12 * k, 68 * k, 18 * k); c.restore(); label(c, 'spinal cord', o[0], o[1] + 104 * k, { size: sz, align: 'center', color: K.MUT });
    var F = [0, 1, 0, 1, 1, 0, 1, 0], yF = function (i) { return 262 + i * 36; }, nb = [[162, 124], [176, 150]], j = [[330, 168], [352, 190]], act = z > 1.35 && z < 2.6 ? Math.sin(Math.PI * Math.min(1, (z - 1.35) / 1.25)) : 0;
    F.forEach(function (u, i) { var on_ = u === n, sh = on_ ? 40 * act : 0, a = P(430 + sh, yF(i)), w = (212 - sh) * k; tubeH(c, a[0], a[1], w, 15 * k * (1 + .22 * (on_ ? act : 0)), U[u], on_ ? 1 : .42); });
    [1, 0].forEach(function (u) { var col = U[u], on_ = u === n, A = P(nb[u][0], nb[u][1]), B = P(j[u][0], j[u][1]); c.save(); c.globalAlpha = on_ ? 1 : .42; curveTo(c, A, B, [A[0] + 60 * k, A[1] - 6 * k, B[0] - 50 * k, B[1] - 26 * k], col, p ? 4 : 6); F.forEach(function (v, i) { if (v !== u) return; var e = P(432 + (on_ ? 40 * act : 0) + 40, yF(i) - 13); curveTo(c, B, e, [B[0] + 40 * k, B[1] + 20 * k, e[0] - 60 * k, e[1] - 6 * k], col, p ? 2.4 : 3.4); dot(c, e[0], e[1], p ? 3.5 : 5, col); }); for (var q = 0; q < 7; q++) line(c, [A, [A[0] + 17 * k * Math.cos(q * .9), A[1] + 17 * k * Math.sin(q * .9)]], col, p ? 2 : 3); sphere(c, A[0], A[1], 11 * k + 2, col); c.restore(); });
    var A = P(nb[n][0], nb[n][1]), B = P(j[n][0], j[n][1]), bz = function (a, m, q, d, t) { var r = 1 - t; return [0, 1].map(function (i) { return r * r * r * a[i] + 3 * r * r * t * m[i] + 3 * r * t * t * m[i + 2] + t * t * t * d[i]; }).slice(0, 2); }; if (z > .3 && z < 1.35) { if (z < .85) { var g = bz(A, [A[0] + 60 * k, A[1] - 6 * k, B[0] - 50 * k, B[1] - 26 * k], 0, B, (z - .3) / .55); sphere(c, g[0], g[1], p ? 7 : 10, '#fbbf24'); } else F.forEach(function (v, i) { if (v !== n) return; var e = P(472, yF(i) - 13), g = bz(B, [B[0] + 40 * k, B[1] + 20 * k, e[0] - 60 * k, e[1] - 6 * k], 0, e, (z - .85) / .5); sphere(c, g[0], g[1], p ? 6 : 8, '#fbbf24'); }); }
    label(c, 'motor unit ' + (n + 1), W - 14, 24 * k + Y0, { size: sz + 4, align: 'right', color: U[n] }); label(c, act > .05 ? 'all its fibres, together' : 'one nerve, ' + F.filter(function (v) { return v === n; }).length + ' fibres', W - 14, 24 * k + Y0 + (p ? 24 : 32), { size: sz, align: 'right', color: K.MUT }); label(c, 'muscle fibres', P(540, 0)[0], H - (p ? 10 : 8), { size: sz, align: 'center', color: K.MUT });
  }, 1.9);
});
function stairs2(c, ax, x0, y0, x1, y1, dr, p, K) { part(ax, x0, y0, x1, y1, 0, 100, 0, 1.05); ax.frame({ grid: false, xticks: [0, 25, 50, 75, 100], yticks: [], xlabel: 'Drive to the muscle (%)', xfmt: d0 }); var s = 0; UNIT.forEach(function (u, i) { var a = s / UTOT, b = (s + u.tw) / UTOT, X = ax.X(u.th), top = ax.Y(b), bot = ax.Y(a), col = ucol(i); c.fillStyle = tint(col, .14); c.fillRect(X, top, ax.X(100) - X, bot - top); if (dr > u.th) { c.fillStyle = tint(col, .85); c.fillRect(X, top, ax.X(dr) - X, bot - top); } label(c, i ? u.name : u.name, ax.X(100) - 10, (top + bot) / 2 - (i ? 0 : 12) - (i === 0 ? 4 : 0), { size: p ? 15 : 19, align: 'right', color: col, plate: true }); s += u.tw; }); line(c, [[ax.X(dr), y0], [ax.X(dr), y1]], K.INK, 2.4); }
D.register('mu', function (node, d) {
  var wide_ = !d.q, sizes = d.q === 'sizes', b = wide_ ? fig(node, 1180, 470, 430, 640) : fig(node, 660, 560, 430, 470, false), ax = b.ax, dr = 45;
  function draw(s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, on_ = UNIT.map(function (u) { return dr >= u.th; }); ax.clear();
    if (sizes) { var n = still() ? -1 : Math.floor(s / 1.9) % 4; if (n === 3) n = -1; poolPic(c, W / 2, p ? 176 : 232, p ? 1.36 : 1.92, [0, 1, 2].map(function (i) { return n < 0 || n === i; })); UNIT.forEach(function (u, i) { var x = W * (i + .5) / 3, y = H - (p ? 74 : 72), col = ucol(i); c.save(); c.globalAlpha = n < 0 || n === i ? 1 : .4; c.fillStyle = col; c.beginPath(); c.arc(x - (p ? 48 : 70), y, u.r * (p ? 1.1 : 1.7), 0, 7); c.fill(); label(c, u.name, x - (p ? 34 : 48), y, { size: sz + 2, color: col }); label(c, u.n + ' fibres', x, y + (p ? 24 : 28), { size: sz - 1, align: 'center' }); label(c, u.ty, x, y + (p ? 46 : 54), { size: sz - 1, align: 'center', color: K.MUT }); c.restore(); }); return; }
    if (d.q === 'steps') { dr = still() ? 90 : 104 * ease((s % 5) / 3.6); dr = Math.min(100, dr); on_ = UNIT.map(function (u) { return dr >= u.th; }); poolPic(c, p ? 92 : 130, p ? 90 : 122, p ? .58 : .86, on_); UNIT.forEach(function (u, i) { label(c, u.name + ': ' + u.ty, p ? 206 : 300, (p ? 44 : 60) + i * (p ? 30 : 40), { size: sz + 1, color: on_[i] ? ucol(i) : K.MUT }); }); label(c, 'whole muscle tension', 14, p ? 188 : 256, { size: p ? 15 : 18, color: K.MUT }); stairs2(c, ax, 14, p ? 204 : 278, W - 12, H - (p ? 52 : 60), dr, p, K); return; }
    poolPic(c, p ? W / 2 : 250, p ? 150 : 210, p ? 1.12 : 1.62, on_); label(c, 'one cross-section: each circle is a fibre', p ? W / 2 : 250, p ? 292 : H - 34, { size: p ? 15 : 18, align: 'center', color: K.MUT }); label(c, 'whole muscle tension', p ? 14 : 560, p ? 326 : 22, { size: p ? 15 : 19, color: K.MUT }); var T = 0, nf = 0; UNIT.forEach(function (u, i) { if (on_[i]) { T += u.tw; nf += u.n; } }); label(c, d0(100 * T / UTOT) + ' %', W - 14, p ? 326 : 22, { size: sz + 6, align: 'right' }); stairs2(c, ax, p ? 14 : 560, p ? 344 : 46, W - 14, H - (p ? 54 : 62), dr, p, K);
  }
  if (wide_) { selfslide(node, b.ctl, 'Drive to the muscle', 100, 45, function (v) { return d0(v) + ' %'; }, function (v) { dr = v; draw(0); }, function (q) { return 50 - 50 * Math.cos(q * .55); }); node._draw = function () { draw(0); }; draw(0); } else plays(node, draw, 4);
});
/* the pool of 120 units, firing now. The recording runs from right to left */
D.register('recruit', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, ef = 30, WIN = 1, N0 = Math.round((WIN + .03) * FS), BUF = new Float64Array(N0), NX = [], r = rnd0(77), glow = []; var YM = 1;
  function run(dt) { var m = Math.round(dt * FS), k, i; if (m <= 0) return; if (m >= N0) m = N0 - 1; BUF.copyWithin(0, m); BUF.fill(0, N0 - m); var front = N0 - 1 - Math.round(.012 * FS); POOL.forEach(function (u, k) { var f = rateOf(u, ef / 100); glow[k] = Math.max(0, (glow[k] || 0) - dt * 6); if (!f) { NX[k] = null; return; } if (NX[k] == null) NX[k] = r() / f; NX[k] -= dt; var g = 0; while (NX[k] <= 0 && g++ < 50) { addTo(BUF, front + Math.round(NX[k] * FS), .008, Math.sqrt(u.P) * (k % 2 ? 1 : -1)); glow[k] = 1; NX[k] += (.8 + .4 * r()) / f; } }); }
  function fill() { BUF.fill(0); NX = []; for (var i = 0; i < 60; i++) run(.02); } (function () { var e = ef; ef = 100; fill(); YM = peakOf(BUF) * 1.05; ef = e; fill(); })();
  function draw() {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, tc_ = [K.BLUE, K.ORG, K.ACC], i, n = [0, 0, 0]; ax.clear(); var x0 = p ? 14 : 20, x1 = p ? W - 14 : 470, y1 = p ? 232 : H - 66, h = p ? 180 : H - 130, w = (x1 - x0) / NU; POOL.forEach(function (u, i) { var on_ = rateOf(u, ef / 100) > 0, hh = h * Math.sqrt(u.P) / 10; if (on_) n[u.ty]++; c.fillStyle = on_ ? tint(tc_[u.ty], .55 + .45 * (glow[i] || 0)) : tint(tc_[u.ty], .13); c.fillRect(x0 + i * w, y1 - hh, w * .8, hh); }); line(c, [[x0, y1], [x1, y1]], K.INK, 2); label(c, 'small units', x0, y1 + 20, { size: sz - 2, color: K.MUT }); label(c, 'large units', x1, y1 + 20, { size: sz - 2, color: K.MUT, align: 'right' }); label(c, 'units firing: ' + (n[0] + n[1] + n[2]) + ' of 120', x0, p ? 18 : 22, { size: sz + 1 }); ['type I', 'type IIa', 'type IIb'].forEach(function (t, i) { label(c, t + ': ' + n[i], x0 + (p ? 0 : 0), (p ? 44 : 54) + i * (p ? 22 : 27), { size: sz - 1, color: tc_[i] }); });
    var X0 = p ? 6 : 520, Y0 = p ? 290 : 40, HH = p ? H - 330 : H - 90; screen(c, X0, Y0, W - X0 - 6, HH, K); wave(c, BUF, FS, 0, WIN, X0 + 10, W - 14, Y0 + HH / 2, HH * .46 / YM, Q.o, 1.7); label(c, 'what the electrode records', X0 + 4, Y0 - 16, { size: sz, color: Q.o }); label(c, '1 second', W - 14, Y0 + HH + 18, { size: sz - 2, color: K.MUT, align: 'right' });
  }
  var raf, last, on = false, man = false; function loop(t) { if (!on) return; if (!last) last = t; var dt = Math.min(.05, (t - last) / 1000); last = t; clock += dt; if (!man) { ef = Math.round(38 - 36 * Math.cos(clock * .5)); sl.quiet(ef); } run(dt * .6); draw(); raf = requestAnimationFrame(loop); } var clock = 0;
  var sl = slider(b.ctl, 'Effort', 0, 100, 1, ef, function (v) { return d0(v) + ' %'; }, function (v) { ef = v; if (!on) { fill(); draw(); } }); ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { sl.input.addEventListener(e, function () { man = true; }, { passive: true }); });
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; on = true; man = false; last = 0; clock = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { on = false; cancelAnimationFrame(raf); ef = 30; sl.quiet(30); fill(); draw(); }; node._draw = draw; draw();
});

/* ============================================================
   FROM THE NERVE TO THE FORCE
   ============================================================ */
/* the membrane potential of one action potential, t in ms */
function apv(t) { if (t < 1) return -70 + (t > .55 ? 15 * ease((t - .55) / .45) : 0); if (t < 1.5) return -55 + 85 * ease((t - 1) / .5); if (t < 2.5) return 30 - 110 * ease((t - 1.5) / 1); if (t < 4.6) return -80 + 10 * ease((t - 2.7) / 1.9); return -70; }
D.register('channels', function (node) {
  var b = fig(node, 660, 570, 430, 450, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, z = still() ? 2.6 : s % 6, i; ax.clear();
    /* above: the nerve and three fibres */ var j = [W * .36, p ? 60 : 78], u = Math.min(1, z / 1.4), F = [0, 1, 2].map(function (k) { return (p ? 26 : 34) + k * (p ? 36 : 46); }); curveTo(c, [6, j[1]], j, [W * .12, j[1], W * .24, j[1]], Q.a, p ? 5 : 7); F.forEach(function (y) { tubeH(c, W * .60, y, W * .38, p ? 11 : 15, '#b5483c'); curveTo(c, j, [W * .66, y - (p ? 10 : 14)], [W * .46, j[1], W * .50, y - 12], Q.a, p ? 3 : 4); dot(c, W * .66, y - (p ? 10 : 14), p ? 4 : 5, Q.a); }); if (z < .7) sphere(c, 6 + (j[0] - 6) * z / .7, j[1], p ? 7 : 9, '#fbbf24'); else if (z < 1.4) F.forEach(function (y) { var q = (z - .7) / .7; sphere(c, j[0] + (W * .66 - j[0]) * q, j[1] + (y - 12 - j[1]) * ease(q), p ? 6 : 8, '#fbbf24'); }); else F.forEach(function (y) { [-1, 1].forEach(function (d) { var X = W * .66 + d * (z - 1.4) * W * .30; if (X > W * .61 && X < W * .97) sphere(c, X, y, p ? 6 : 8, '#fbbf24'); }); }); label(c, 'motor nerve', 8, j[1] - (p ? 20 : 28), { size: sz - 1, color: Q.a });
    /* below: the membrane, large */ var y0 = p ? 270 : 340, th = p ? 50 : 70, n = p ? 5 : 6, cw = W / n, front = still() ? W * .62 : -60 + (z % 3) / 3 * (W + 260), lip = light() ? '#d9b36a' : '#b08d4c'; for (i = 0; i < W / (p ? 13 : 16) + 1; i++) { var x = i * (p ? 13 : 16) + 5; [-1, 1].forEach(function (d) { line(c, [[x, y0 + d * 4], [x, y0 + d * (th / 2 - 5)]], tint(lip, .7), 2.4); c.fillStyle = lip; c.beginPath(); c.arc(x, y0 + d * (th / 2 - 4), p ? 5.4 : 6.6, 0, 7); c.fill(); }); }
    var wd = p ? 95 : 150; for (i = 0; i < n; i++) { var X = cw * (i + .5), q = (front - X) / wd, op = q > 0 && q < 1, g = p ? 22 : 30; c.save(); c.fillStyle = light() ? '#fff' : '#1b2b42'; c.fillRect(X - g / 2 - 3, y0 - th / 2 - 10, g + 6, th + 20); c.fillStyle = op ? Q.o : ink3(); [-1, 1].forEach(function (d) { c.beginPath(); c.roundRect(X + d * (op ? g * .52 : g * .27) - g * .25, y0 - th / 2 - 8, g * .5, th + 16, 6); c.fill(); }); c.restore(); if (op) for (var k = 0; k < 3; k++) { var v = (q * 1.5 + k * .28) % 1; sphere(c, X, y0 - th * 1.25 + v * th * 2.5, p ? 5.5 : 7.5, '#f59e0b'); } [-1, 1].forEach(function (d) { var xx = X + cw * .5, rev_ = front > xx && front < xx + wd * 1.2, out = d < 0; label(c, (out ? !rev_ : rev_) ? '+' : '−', xx, y0 + d * (th / 2 + (p ? 18 : 24)), { size: p ? 22 : 30, align: 'center', color: rev_ ? K.ACC : K.MUT }); }); }
    label(c, 'outside', 10, y0 - th / 2 - (p ? 54 : 74), { size: sz - 1, color: K.MUT }); label(c, 'inside', 10, y0 + th / 2 + (p ? 54 : 74), { size: sz - 1, color: K.MUT }); sphere(c, W * .30, y0 - th / 2 - (p ? 54 : 74), p ? 6 : 8, '#f59e0b'); subt(c, ['Na', ''], W * .30 + 14, y0 - th / 2 - (p ? 54 : 74), { size: sz, color: K.INK }); label(c, '+', W * .30 + 14 + wtext(c, 'Na', sz) + 1, y0 - th / 2 - (p ? 61 : 82), { size: sz * .75 }); label(c, 'voltage-gated sodium channels', W / 2, H - (p ? 14 : 18), { size: sz, align: 'center', color: Q.o }); arrow(c, W * .70, y0 - th / 2 - (p ? 54 : 74), W * .94, y0 - th / 2 - (p ? 54 : 74), { color: K.ACC, width: p ? 4 : 6 });
  }, 2.6);
});
D.register('ap', function (node) {
  var b = fig(node, 1180, 560, 430, 660, false), ax = b.ax, PH = [[0, 1, 'resting', 'the channels are closed'], [1, 1.5, 'depolarization', 'sodium goes in'], [1.5, 2.5, 'repolarization', 'potassium goes out'], [2.5, 4.6, 'hyperpolarization', 'below the resting potential'], [4.6, 6, 'resting', 'ready for the next one']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 1.42 : Math.min(6, (s % 9) * .72), n = 0; while (n < 4 && t > PH[n][1]) n++; ax.clear(); var x0 = p ? 56 : 90, x1 = p ? W - 10 : 740, y0 = p ? 60 : 66, y1 = p ? 360 : H - 62; part(ax, x0, y0, x1, y1, 0, 6, -95, 45); var cols = [ink3(), K.ORG, Q.a, Q.v, ink3()];
    PH.forEach(function (q, i) { c.fillStyle = tint(cols[i], i === n ? .16 : .05); c.fillRect(ax.X(q[0]), y0, ax.X(q[1]) - ax.X(q[0]), y1 - y0); }); ax.frame({ grid: false, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [-70, -55, 0, 30], xlabel: 'Time (ms)', yfmt: function (v) { return minus(d0(v)); } }); line(c, [[ax.X(0), ax.Y(-55)], [ax.X(6), ax.Y(-55)]], K.MUT, 1.6, [6, 5]); label(c, 'threshold', ax.X(6) - 8, ax.Y(-55) - 14, { size: p ? 14 : 17, align: 'right', color: K.MUT }); label(c, p ? 'mV' : 'membrane potential (mV)', p ? 8 : 20, 20, { size: p ? 15 : 18, color: K.MUT });
    fnline(c, apv, 0, 6, gx(ax), gy_(ax), tint(K.INK, .25), 3, 300); fnline(c, apv, 0, t, gx(ax), gy_(ax), K.ACC, 5, 300); dot(c, ax.X(t), ax.Y(apv(t)), p ? 7 : 10, K.ACC);
    var yr = p ? 44 : 46; [[1, 2.5, 'absolute refractory period', K.ACC], [2.5, 4.6, 'relative', Q.v]].forEach(function (r) { c.fillStyle = tint(r[3], .8); c.fillRect(ax.X(r[0]) + 1, yr, ax.X(r[1]) - ax.X(r[0]) - 2, p ? 8 : 10); }); label(c, p ? 'refractory: absolute, relative' : 'refractory period: absolute, then relative', ax.X(6), p ? 20 : 26, { size: p ? 14 : 17, align: 'right', color: K.INK });
    /* the membrane at this moment */ var X = p ? 10 : 800, Y = p ? 440 : 90, w = p ? W - 20 : 360, my = Y + (p ? 96 : 200), th = p ? 44 : 66, na = n === 1, k_ = n === 2 || n === 3; label(c, PH[n][2], X, Y - (p ? 14 : 34), { size: sz + 7, color: cols[n] === ink3() ? K.INK : cols[n] }); label(c, PH[n][3], X, Y + (p ? 10 : -2), { size: sz - 1, color: K.MUT }); c.fillStyle = tint(light() ? '#d9b36a' : '#b08d4c', .45); c.fillRect(X, my - th / 2, w, th);
    [[.28, na, '#f59e0b', 1, 'Na⁺'], [.72, k_, '#3b82f6', -1, 'K⁺']].forEach(function (r) { var gx = X + w * r[0], g = p ? 26 : 38; c.fillStyle = light() ? '#fff' : '#1b2b42'; c.fillRect(gx - g * .75, my - th / 2 - 1, g * 1.5, th + 2); c.fillStyle = r[1] ? Q.o : ink3(); [-1, 1].forEach(function (d) { c.beginPath(); c.roundRect(gx + d * (r[1] ? g * .56 : g * .27) - g * .25, my - th / 2 - 8, g * .5, th + 16, 6); c.fill(); }); for (var i = 0; i < 6; i++) { var q = r[1] ? (t * 2.4 + i / 6) % 1 : null, dx = [-34, 6, 30, -14, 44, -48][i] * (p ? .8 : 1.1); if (r[1] && i % 2 === 0) sphere(c, gx, my + r[3] * (q - .5) * th * 2.6, p ? 6 : 9, r[2]); else sphere(c, gx + dx, my - r[3] * (th * .5 + 22 + (i * 13) % 26), p ? 6 : 9, r[2]); } label(c, r[4], gx + (p ? 44 : 62), my - r[3] * (th / 2 + (p ? 62 : 74)), { size: sz + 2, color: r[2] }); }); label(c, 'outside', X + w, my - th / 2 - (p ? 14 : 20), { size: p ? 14 : 17, align: 'right', color: K.MUT }); label(c, 'inside', X, my + th / 2 + (p ? 14 : 20), { size: p ? 14 : 17, color: K.MUT });
  }, 1.42);
});
function twitch(t, t0, up) { if (t < t0) return 0; var s = (t - t0) / up; return Math.pow(s, 1.6) * Math.exp(1.6 * (1 - s)); }
D.register('ecc', function (node) {
  var b = fig(node, 660, 570, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? 34 : Math.min(130, (s % 6.4) / 5.4 * 130), F = function (x) { return twitch(x, 8, 34); }, ca = function (x) { return twitch(x, 3, 9); }; ax.clear(); var k = p ? 104 : 168, S = 2.5 - .5 * F(t), y = p ? 74 : 104, h = p ? 74 : 112; sarc(c, W / 2, y, S, k, h, { thin: p ? 3.5 : 5, thick: p ? 8 : 12, head: p ? 1.8 : 2.8, z: p ? 4 : 6, heads: 1 }); span(c, W / 2 - .8 * k, y + h / 2 + (p ? 18 : 24), W / 2 + .8 * k, y + h / 2 + (p ? 18 : 24), Q.m); label(c, 'A band: always the same', W / 2, y + h / 2 + (p ? 36 : 48), { size: sz - 1, align: 'center', color: Q.m }); label(c, F(t) > .12 ? 'contracted' : 'relaxed', W / 2, p ? 14 : 18, { size: sz, align: 'center' });
    part(ax, 14, p ? 202 : 268, W - 12, H - (p ? 50 : 58), 0, 130, 0, 1.28); ax.frame({ grid: false, xticks: [0, 20, 40, 60, 80, 100, 120], yticks: [], xlabel: 'Time (ms)' }); [[function (x) { return Math.exp(-Math.pow((x - 2) / 1.3, 2)); }, K.ORG, 'action potential', 5, 1.17], [ca, Q.a, 'calcium', 20, .92], [F, K.ACC, 'force', 60, 1.02]].forEach(function (r) { fnline(c, r[0], 0, 130, gx(ax), gy_(ax), tint(r[1], .28), 3, 400); fnline(c, r[0], 0, t, gx(ax), gy_(ax), r[1], 4.5, 400); label(c, r[2], ax.X(r[3]), ax.Y(r[4]), { size: sz, color: r[1] }); }); line(c, [[ax.X(t), ax.Y(0)], [ax.X(t), ax.Y(1.1)]], K.MUT, 1.5, [5, 4]);
  }, 34);
});
/* the end plate, the T-tubule, the reticulum and the filaments: drawn in a frame of 780 × 540. z runs from 0 to 9 */
function cell(ax, b, z, a, e) {
  var c = ax.c, K = C(), Q = QE(), p = b.port, k = b.W / 780, L = light(), mem = L ? '#8d93bd' : '#8f97c9', cy = L ? '#fdf3dc' : '#2b2a22', out = L ? '#fbdfd8' : '#40272a', red = K.ACC, lab = [], T = function (s, x, y, o) { lab.push([s, x, y, o || {}]); }, i; c.save(); c.scale(k, k);
  /* outside, inside, the membrane with its tubule and the folds of the end plate */ c.fillStyle = cy; c.fillRect(0, 0, 780, 540); var M = function () { c.moveTo(-10, 96); c.lineTo(112, 96); c.quadraticCurveTo(136, 96, 136, 122); c.lineTo(136, 318); c.quadraticCurveTo(136, 344, 160, 344); c.lineTo(190, 344); c.quadraticCurveTo(214, 344, 214, 318); c.lineTo(214, 122); c.quadraticCurveTo(214, 96, 238, 96); c.lineTo(400, 96); [0, 1, 2].forEach(function (n) { var x = 400 + n * 62; c.lineTo(x + 4, 108); c.lineTo(x + 4, 144); c.quadraticCurveTo(x + 4, 166, x + 26, 166); c.quadraticCurveTo(x + 50, 166, x + 50, 144); c.lineTo(x + 50, 108); c.lineTo(x + 62, 100); }); c.lineTo(790, 96); }; c.fillStyle = out; c.beginPath(); M(); c.lineTo(790, -10); c.lineTo(-10, -10); c.closePath(); c.fill(); c.strokeStyle = mem; c.lineWidth = 11; c.lineJoin = 'round'; c.beginPath(); M(); c.stroke();
  /* the nerve ending with its vesicles */ c.fillStyle = L ? '#cfe3f3' : '#29435c'; c.strokeStyle = L ? '#7fa4c4' : '#6f98bd'; c.lineWidth = 7; c.beginPath(); c.moveTo(466, -20); c.bezierCurveTo(466, 30, 400, 20, 398, 54); c.quadraticCurveTo(398, 76, 424, 76); c.lineTo(566, 76); c.quadraticCurveTo(592, 76, 592, 54); c.bezierCurveTo(590, 20, 524, 30, 524, -20); c.fill(); c.stroke(); var rel = ease((z - .7) / .5); [[430, 52], [462, 40], [496, 54], [530, 40], [560, 52]].forEach(function (v, n) { var open = n % 2 === 0 ? rel : 0; if (open < 1) { c.globalAlpha = 1 - open; c.fillStyle = L ? '#fff' : '#17293d'; c.strokeStyle = red; c.lineWidth = 2.5; c.beginPath(); c.arc(v[0], v[1] + open * 20, 10, 0, 7); c.fill(); c.stroke(); c.fillStyle = red; [[-3, -2], [3, -2], [0, 4]].forEach(function (q) { c.fillRect(v[0] + q[0] - 2, v[1] + open * 20 + q[1] - 2, 4, 4); }); c.globalAlpha = 1; } }); if (z > .8 && z < 4) for (i = 0; i < 18; i++) { var u = Math.min(1, (z - .8 - (i % 5) * .08) / .9); if (u <= 0) continue; c.globalAlpha = z > 2.8 ? Math.max(0, 1 - (z - 2.8)) : 1; c.fillStyle = red; c.fillRect(424 + (i * 53 % 146), 80 + u * (14 + i * 7 % 40), 7, 7); } c.globalAlpha = 1; if (z < .7) sphere(c, 495, -20 + z / .7 * 50, 10, '#fbbf24');
  /* sodium through the end plate */ if (z > 1.5 && z < 3.4) for (i = 0; i < 7; i++) { var q = ((z - 1.5) * .9 + i / 7) % 1, x = 410 + i * 27; sphere(c, x, 108 + q * 100, 7, '#f59e0b'); }
  /* the action potential along the membrane: s in pixels from the end plate */ var s = (z - 2) * 330; if (z > 2 && z < 5) { var at = function (d) { if (d < 160) return [398 - d, 96]; d -= 160; if (d < 26) return [238 - d, 96 + d * .9]; d -= 26; if (d < 210) return [214, 122 + d]; return null; }; c.strokeStyle = red; c.lineWidth = 13; [-1, 1].forEach(function (dr) { c.beginPath(); var st = false; for (i = 0; i <= 14; i++) { var d = s - 70 + i * 5, P = d < 0 ? null : dr < 0 ? at(d) : [586 + d, 96]; if (!P) continue; st ? c.lineTo(P[0], P[1]) : c.moveTo(P[0], P[1]); st = true; } c.stroke(); }); }
  /* the reticulum, its gate, and the receptor */ var gate = ease((z - 3.2) / .4) * (1 - ease((z - 7.8) / .6)); c.fillStyle = L ? '#e9ebfa' : '#2d3153'; c.strokeStyle = mem; c.lineWidth = 9; c.beginPath(); c.moveTo(800, 206); c.lineTo(356, 206); c.quadraticCurveTo(334, 206, 334, 226); c.lineTo(334, 238 - gate * 8); c.moveTo(334, 282 + gate * 8); c.lineTo(334, 292); c.quadraticCurveTo(334, 312, 356, 312); c.lineTo(800, 312); c.stroke(); c.fillRect(340, 211, 460, 97); c.save(); c.strokeStyle = gate > .5 ? Q.o : ink3(); c.lineWidth = 9; c.beginPath(); c.moveTo(334, 238 - gate * 8); c.lineTo(334 - gate * 34, 238 + (1 - gate) * 44); c.stroke(); c.restore(); var on_ = z > 2.95 && z < 7.8; c.fillStyle = on_ ? Q.o : Q.a; c.beginPath(); c.roundRect(200, 238, 30, 44, 6); c.fill(); c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(on_ ? 226 : 214, 260, 9, 0, 7); c.fill(); c.strokeStyle = K.INK; c.lineWidth = 2.5; c.beginPath(); for (i = 0; i <= 60; i++) { var X = 234 + (94 - gate * 30) * i / 60, Y = 258 - 14 * Math.sin(i * .7); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke();
  /* the filaments */ var bind = ease((z - 4.7) / .5) * (1 - ease((z - 8.3) / .5)), pull = ease((z - 5.6) / 1.4) * (1 - ease((z - 8.4) / .5)), dx = -44 * pull, act = L ? '#d9694f' : '#e07f66', myo = L ? '#8f86bb' : '#8d85c4'; c.fillStyle = myo; c.beginPath(); c.roundRect(40, 478, 560, 30, 6); c.fill(); c.fillStyle = act; c.fillRect(220 + dx, 408, 500, 15); c.strokeStyle = act; c.lineWidth = 10; c.beginPath(); c.moveTo(738 + dx, 370); c.lineTo(720 + dx, 415); c.lineTo(742 + dx, 460); c.stroke(); if (pull > .05) { c.strokeStyle = K.MUT; c.lineWidth = 3; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(738, 370); c.lineTo(720, 415); c.lineTo(742, 460); c.stroke(); c.setLineDash([]); }
  for (i = 0; i < 5; i++) { var tx = 262 + i * 76 + dx, up = bind * 9; c.strokeStyle = L ? '#3f8f8a' : '#6cc4bd'; c.lineWidth = 5; c.beginPath(); c.moveTo(tx - 30, 420 - up); c.quadraticCurveTo(tx, 404 - up * 1.4, tx + 30, 410 - up); c.stroke(); sphere(c, tx, 402 - up * .4, 9, '#e9c94e'); if (bind > .5) sphere(c, tx, 390 - up * .4, 6, '#2fa36b'); var hx = 272 + i * 76 - 26 * pull * (bind > .5 ? 1 : 0) - 6, hy = bind > .5 ? 440 : 452; c.strokeStyle = myo; c.lineWidth = 6; c.beginPath(); c.moveTo(300 + i * 76, 480); c.lineTo(hx, hy); c.stroke(); sphere(c, hx, hy - 6, 13, myo); }
  /* calcium */ for (i = 0; i < 26; i++) sphere(c, 372 + (i * 67 % 180), 226 + (i * 41 % 70), 5.5, '#2fa36b'); if (z > 3.4 && z < 8.2) for (i = 0; i < 14; i++) { var v = Math.min(1, (z - 3.4 - i * .07) / 1.5); if (v <= 0) continue; var ex = 236 + i * 25 + dx * (z > 5 ? 1 : 0), bx = 325 - 60 * Math.sin(Math.PI * Math.min(1, v)), yy = 262 + (128 - 0) * v; c.globalAlpha = z > 7.6 ? Math.max(0, (8.2 - z) / .6) : 1; sphere(c, (1 - v) * bx + v * ex, yy, 5.5, '#2fa36b'); } c.globalAlpha = 1; c.restore();
  var z_ = p ? 14 : 17; T('nerve ending', 604, 34); T('ACh', 380, 58, { align: 'right', color: red }); T('T-tubule', 175, 180, { align: 'center' }); T('DHP receptor', 228, 312); if (p) { T('reticulum: Ca²⁺', 768, 260, { align: 'right' }); } else T('sarcoplasmic reticulum: Ca²⁺', 768, 260, { align: 'right', plate: 1 }); T('actin', 646, 442, { align: 'right', color: act }); T('myosin', 56, 460, { color: myo }); T('Z disc', 772, 486, { align: 'right' }); T('troponin', 160, 390, { align: 'right' }); if (z > 1.5 && z < 3.4) T('Na⁺', 640, 170, { color: K.ORG }); lab.forEach(function (l) { label(c, l[0], l[1] * k, l[2] * k, { size: z_, align: l[3].align || 'left', color: l[3].color || K.INK, plate: !!l[3].plate }); }); return { k: k };
}
function mark(c, k, x, y, n, p, K) { c.save(); c.fillStyle = '#1d8a57'; c.beginPath(); c.arc(x * k, y * k, p ? 13 : 17, 0, 7); c.fill(); c.restore(); label(c, String(n), x * k, y * k + 1, { size: p ? 16 : 21, align: 'center', color: '#ffffff' }); }
D.register('junction', function (node) { var b = fig(node, 780, 540, 430, 298, false), ax = b.ax; plays(node, function (s) { var c = ax.c, p = b.port, z = still() ? 3.6 : Math.min(5.2, (s % 6.6) * .95); ax.clear(); var g = cell(ax, b, z); if (z > .7) mark(c, g.k, 632, 70, 1, p); if (z > 2) mark(c, g.k, 262, 62, 2, p); }, 3.6); });
D.register('release', function (node) { var b = fig(node, 780, 540, 430, 298, false), ax = b.ax; plays(node, function (s) { var c = ax.c, p = b.port, z = still() ? 7.3 : 2.4 + Math.min(6.6, s % 7.6); ax.clear(); var g = cell(ax, b, z), k = g.k; if (z > 2.9) mark(c, k, 110, 262, 3, p); if (z > 3.4) mark(c, k, 300, 206, 4, p); if (z > 4.7) mark(c, k, 640, 372, 5, p); if (z > 5.6) mark(c, k, 640, 494, 6, p); if (z > 6.4) mark(c, k, 762, 340, 7, p); }, 7.3); });

/* ============================================================
   RECORDING IT
   ============================================================ */
/* tissue from above to below: skin, fat, muscle. Gives the depths */
function tissue(c, x, y, w, h, fat, K) { var a = 14, f = fat; c.save(); c.beginPath(); c.roundRect(x, y, w, h, 10); c.clip(); c.fillStyle = light() ? '#e6b795' : '#a87556'; c.fillRect(x, y, w, a); c.fillStyle = light() ? '#f8e7ae' : '#8f7f49'; c.fillRect(x, y + a, w, f); c.fillStyle = '#b5483c'; c.fillRect(x, y + a + f, w, h); for (var i = 0; i < h / 17; i++) { line(c, [[x, y + a + f + 9 + i * 17], [x + w, y + a + f + 9 + i * 17]], 'rgba(255,225,215,.32)', 1.6); } c.restore(); return { m: y + a + f, f: y + a }; }
function unitTrain(T, f, a, seed) { var y = new Float64Array(Math.round(T * FS)), r = rnd0(seed), t = r() / f; while (t < T) { addTo(y, Math.round(t * FS), .008, a); t += (.85 + .3 * r()) / f; } return y; }
D.register('chainpic', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, k = W / 660, sz = p ? 16 : 20, q = still() ? 5 : s % 5.6; ax.clear(); var P = function (x, y) { return [x * k, y * k * (p ? 1.22 : 1)]; }, sg = once('cp', function () { return emgOf(function () { return .35; }, 1.2); }), pk = peakOf(sg), n = Math.min(4, Math.floor(q)), ph = still() ? 0 : (s * .22) % .6, col = function (i) { return n >= i ? K.INK : K.MUT; };
    var a = P(20, 120), e = P(300, 120); belly(c, a, e, 34 * k + 8, { rest: 210 * k }); [-1, 1].forEach(function (d) { var x = (a[0] + e[0]) / 2 - 10 * k + d * 14 * k, y = a[1] - 30 * k; pad1(c, x, y, p ? 7 : 9, d < 0 ? Q.a : Q.b); curveTo(c, [x, y - 8], P(440, 88 + d * 8), [x + 10, y - 60 * k, 330 * k, (p ? 90 : 60) * k + d * 6], d < 0 ? Q.a : Q.b, 2.6); }); label(c, 'muscle', P(160, 0)[0], a[1] + 62 * k, { size: sz, align: 'center', color: col(0) }); label(c, 'electrodes', P(30, 0)[0], a[1] - (p ? 72 : 84) * (p ? 1 : 1), { size: sz, color: col(1) });
    var am = P(486, 88); amp3(c, am[0], am[1], p ? 32 : 46, n >= 2 ? Q.o : K.MUT); label(c, 'amplifier', am[0], am[1] + (p ? 48 : 68), { size: sz, align: 'center', color: col(2) }); var ad = P(610, 260); line(c, [[am[0] + (p ? 32 : 46), am[1]], [ad[0], am[1]], [ad[0], ad[1] - (p ? 58 : 70)]], n >= 3 ? Q.o : K.MUT, 3); c.save(); c.fillStyle = tint(K.ORG, n >= 3 ? .22 : .08); c.strokeStyle = n >= 3 ? K.ORG : K.MUT; c.lineWidth = 3; c.beginPath(); c.roundRect(ad[0] - (p ? 28 : 42), ad[1] - (p ? 58 : 70), p ? 56 : 84, p ? 116 : 140, 10); c.fill(); c.stroke(); c.restore(); label(c, 'A/D', ad[0], ad[1] - 12, { size: sz + 2, align: 'center', color: col(3) }); label(c, p ? 'conv.' : 'converter', ad[0], ad[1] + 14, { size: p ? 14 : 16, align: 'center', color: col(3) });
    var x0 = 24 * k, y0 = p ? 292 : 296, w = 480 * k, h = p ? 140 : 208; line(c, [[ad[0], ad[1] + (p ? 58 : 70)], [ad[0], y0 + h * .6], [x0 + w + 8, y0 + h * .6]], n >= 4 ? Q.o : K.MUT, 3); c.save(); c.fillStyle = light() ? '#3b4656' : '#51607a'; c.beginPath(); c.roundRect(x0 - 8, y0 - 8, w + 16, h + 16, 12); c.fill(); c.fillRect(x0 + w / 2 - 26, y0 + h + 6, 52, 14); c.fillRect(x0 + w / 2 - 60, y0 + h + 18, 120, 8); c.restore(); screen(c, x0, y0, w, h, K); label(c, 'computer', x0 + 10, y0 + 18, { size: sz - 1, color: K.MUT }); if (n >= 4) wave(c, sg, FS, ph, ph + .5, x0 + 8, x0 + w - 8, y0 + h * .55, h * .36 / pk, Q.o, 1.8);
    /* the potential on its way */ if (!still()) { var way = [[P(160, 86), P(440, 88)], [P(440, 88), am], [am, [ad[0], am[1]]], [[ad[0], am[1]], ad], [[ad[0], ad[1] + 60], [x0 + w, y0 + h * .6]]], m = Math.min(4, Math.floor(q)), u = Math.min(1, q - m); if (q < 5) sphere(c, way[m][0][0] + (way[m][1][0] - way[m][0][0]) * u, way[m][0][1] + (way[m][1][1] - way[m][0][1]) * u, p ? 7 : 9, '#fbbf24'); }
  }, 5);
});
function indwell(c, x, y, w, h, s, K, Q, p) { var t = tissue(c, x, y, w, h, 34, K), tip = [x + w * .56, t.m + (h - (t.m - y)) * .52], top = [x + w * .22, y - (p ? 46 : 70)]; line(c, [top, tip], light() ? '#4b5563' : '#cbd5e1', p ? 3 : 4); line(c, [[top[0] - 14, top[1] - 20], [top[0] + 4, top[1] + 6]], Q.a, p ? 12 : 16); dot(c, tip[0], tip[1], p ? 4 : 6, Q.a); ring(c, tip[0], tip[1], p ? 18 : 26, Q.a, 2, [5, 4]); var g = Math.exp(-6 * ((s * 9) % 1)); tubeH(c, x + 8, tip[1] + 4, w - 16, p ? 5 : 7, '#fbbf24', .35 + .65 * g); }
function onskin(c, x, y, w, h, s, K, Q, p, fat) { var t = tissue(c, x, y, w, h, fat || 34, K); [-1, 1].forEach(function (d) { pad1(c, x + w / 2 + d * w * .10, y, p ? 9 : 14, d < 0 ? Q.a : Q.b); }); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); var g = c.createRadialGradient(x + w / 2, y, 10, x + w / 2, y, h * .95); g.addColorStop(0, 'rgba(251,191,36,.65)'); g.addColorStop(1, 'rgba(251,191,36,0)'); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); return t; }
D.register('two', function (node, d) {
  var one_ = !!d.q, b = one_ ? fig(node, 660, 500, 430, 430, false) : fig(node, 1180, 400, 430, 760, false), ax = b.ax;
  function side(k, X, Y, w, h, s) { var c = ax.c, K = C(), Q = QE(), p = b.port, sg = k ? once('sf', function () { return emgOf(function () { return .4; }, 3); }) : once('iw', function () { return unitTrain(3, 9, 1, 3); }), pt = h * .20, th = h * .42; (k ? onskin : indwell)(c, X + w * .06, Y + pt, w * .88, th, still() ? .02 : s, K, Q, p); label(c, 'skin', X + w * .92, Y + pt - 12, { size: p ? 14 : 16, align: 'right', color: K.MUT }); label(c, 'muscle', X + w * .92, Y + pt + th - 14, { size: p ? 14 : 17, align: 'right', color: '#fff' }); var y0 = Y + h * .68, hh = h * .30; screen(c, X + w * .06, y0, w * .88, hh, K); var T = still() ? 1 : (s % 3); wave(c, sg, FS, 0, 3, X + w * .07, X + w * .93, y0 + hh * (k ? .5 : .62), hh * (k ? .42 : .52) / peakOf(sg), k ? Q.o : Q.a, 1.5, still() ? 3 : T); }
  plays(node, function (s) { ax.clear(); var W = b.W, H = b.H; if (one_) side(d.q === 'on' ? 1 : 0, 0, 0, W, H, s); else if (b.port) { side(0, 0, 0, W, H * .48, s); side(1, 0, H * .51, W, H * .48, s); } else { side(0, 0, 0, W / 2, H, s); side(1, W / 2, 0, W / 2, H, s); } }, 2.9);
});
D.register('finewire', function (node) {
  var b = fig(node, 660, 300, 430, 270, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, z = still() ? 5 : s % 6.4; ax.clear(); var y = p ? 96 : 110, t = tissue(c, 6, y, W - 12, H - y - 6, p ? 22 : 26, K), tip = [W * .60, y + (H - y) * .66], a = [-.80, -.60], inn = ease(z / 1.4), out = ease((z - 2.2) / 1.5), L = p ? 190 : 270, d = (1 - inn) * 150 + out * 260, q = function (r) { return [tip[0] + a[0] * r, tip[1] + a[1] * r]; }; var wi = z < 1.4 ? d : 0; line(c, [q(wi), q(wi + L + 60)], '#c98b2a', p ? 2.6 : 3.4); if (z < 6) { var n0 = q(d + 8), n1 = q(d + L); line(c, [n0, n1], light() ? '#6b7686' : '#b9c4d4', p ? 7 : 9); var h1 = q(d + L + 40); line(c, [n1, h1], Q.a, p ? 16 : 22); } var hk = q(wi); [[.95, -.10], [.10, -.95]].forEach(function (v) { line(c, [hk, [hk[0] + v[0] * -(p ? 16 : 24), hk[1] + v[1] * (p ? 16 : 24)]], '#c98b2a', p ? 3 : 4); }); label(c, z < 2 ? 'the needle carries the wire in' : z < 3.8 ? 'the needle comes out' : 'the hook holds the wire in the muscle', W - 12, 18, { size: sz, align: 'right', color: Q.a }); label(c, 'muscle', 18, H - 24, { size: p ? 14 : 18, color: '#fff' });
  }, 5);
});
var SU = function () { return [[7, 1.0, 21], [9, .7, 5], [6, 1.5, 9], [11, .5, 31], [8, 1.2, 14]]; };
D.register('sumup', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, T = .6, tr = once('su', function () { var L = SU().map(function (u, i) { return unitTrain(.6, u[0] * 1.6, u[1] * (i % 2 ? -1 : 1), u[2]); }), m = new Float64Array(L[0].length); L.forEach(function (y) { for (var i = 0; i < m.length; i++) m[i] += y[i]; }); return { L: L, m: m }; }), u = still() ? 1 : Math.min(1, (s % 6) / 5), x0 = p ? 66 : 96, x1 = W - 8, rh = p ? 50 : 60, cl = [Q.a, K.ORG, Q.v, ink3(), Q.b]; ax.clear(); tr.L.forEach(function (y, i) { var yy = rh * (i + .55); label(c, 'unit ' + (i + 1), 8, yy, { size: sz, color: cl[i] }); line(c, [[x0, yy], [x1, yy]], K.GRID, 1); wave(c, y, FS, 0, T, x0, x1, yy, rh * .29, cl[i], 2.2, u * T); });
    var Y0 = rh * 5 + (p ? 30 : 40), h = H - Y0 - 8; label(c, '+', 20, Y0 - (p ? 14 : 18), { size: sz + 10 }); screen(c, x0 - 6, Y0, x1 - x0 + 10, h, K); label(c, 'the sum', 8, Y0 + h / 2, { size: sz, color: Q.o }); wave(c, tr.m, FS, 0, T, x0, x1, Y0 + h / 2, h * .45 / peakOf(tr.m), Q.o, 2.6, u * T); if (u < 1) line(c, [[x0 + (x1 - x0) * u, 6], [x0 + (x1 - x0) * u, H - 8]], K.MUT, 1.6);
  }, 5);
});
D.register('crosst', function (node) {
  var b = fig(node, 660, 500, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, A = once('xa', function () { return emgOf(function () { return .4; }, 2.4, 3); }), B = once('xb', function () { return emgOf(function () { return .5; }, 2.4, 9); }), z = still() ? 4.7 : s % 4.8, k = z < 2.4 ? 0 : 1, u = z - k * 2.4, y = p ? 60 : 74, h = p ? 170 : 200, ax_ = W * .33, bx = W * .73; ax.clear(); c.save(); c.fillStyle = light() ? '#f8e7ae' : '#8f7f49'; c.strokeStyle = light() ? '#e6b795' : '#a87556'; c.lineWidth = 12; c.beginPath(); c.roundRect(12, y, W - 24, h, 40); c.fill(); c.stroke(); c.restore(); [[ax_, 0, 'the muscle you want'], [bx, 1, 'its neighbour']].forEach(function (m) { var on_ = m[1] === k; c.save(); c.globalAlpha = on_ ? 1 : .42; c.fillStyle = '#b5483c'; c.beginPath(); c.ellipse(m[0], y + h * .56, W * .185, h * .32, 0, 0, 7); c.fill(); if (on_) { c.strokeStyle = '#fbbf24'; c.lineWidth = 5; c.stroke(); } c.restore(); label(c, on_ ? 'contracts' : 'at rest', m[0], y + h * .56, { size: sz, align: 'center', color: '#fff' }); label(c, m[2], m[0], y + h + (p ? 22 : 26), { size: p ? 15 : 19, align: 'center', color: on_ ? K.INK : K.MUT }); });
    [-1, 1].forEach(function (d) { pad1(c, ax_ + d * (p ? 16 : 24), y - 5, p ? 9 : 13, d < 0 ? Q.a : Q.b); }); var Y0 = y + h + (p ? 42 : 50), hh = H - Y0 - 6; screen(c, 12, Y0, W - 24, hh, K); wave(c, k ? B : A, FS, 0, 2.4, 20, W - 20, Y0 + hh * .55, hh * .40 * (k ? .25 : 1) / peakOf(k ? B : A), k ? K.ACC : Q.o, 1.5, u); label(c, k ? 'cross-talk' : 'signal', 24, Y0 + 16, { size: sz, color: k ? K.ACC : Q.o });
  }, 4.7);
});
/* the potential leaves the end plate in both directions */
D.register('both', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, z = still() ? 1.9 : s % 4.6, y = p ? 170 : 200, x0 = 60 * W / 660 + 16, x1 = W - x0, m = W * .5, T = light() ? '#cfc6b2' : '#d8d2c4', v = (x1 - m) / 2.2, E = [m + (x1 - m) * .42, m + (x1 - m) * .66], r = p ? 17 : 24; ax.clear(); line(c, [[4, y], [W - 4, y]], T, p ? 9 : 12); tubeH(c, x0, y, x1 - x0, r, '#b5483c'); var j = [m - 4, y - r]; curveTo(c, [W * .16, p ? 22 : 28], j, [W * .34, 16, W * .46, y - 120], Q.a, p ? 5 : 7); dot(c, j[0], j[1], p ? 6 : 8, Q.a); label(c, 'motor nerve', W * .14, p ? 50 : 62, { size: sz, color: Q.a }); label(c, 'motor end plate', m, y + r + (p ? 22 : 28), { size: sz - 1, align: 'center' }); label(c, 'tendon', 6, y - r - 8, { size: sz - 2, color: K.MUT }); label(c, 'tendon', W - 6, y - r - 8, { size: sz - 2, color: K.MUT, align: 'right' });
    if (z < .5) sphere(c, W * .16 + (j[0] - W * .16) * z / .5, 26 + (j[1] - 26) * Math.pow(z / .5, 1.6), p ? 7 : 9, '#fbbf24'); else { var X = (z - .5) * v; c.save(); c.beginPath(); c.rect(x0, y - 120, x1 - x0, 200); c.clip(); [-1, 1].forEach(function (d) { fnline(c, function (q) { return muap(q / 1000, .009, 1); }, -8, 8, function (q) { return m + d * X + q * (p ? 3.4 : 5); }, function (h) { return y - r - 4 - h * (p ? 26 : 38); }, Q.o, 4, 60); arrow(c, m + d * (X + 34), y, m + d * (X + (p ? 62 : 84)), y, { color: '#fff', width: p ? 4 : 5 }); }); c.restore(); }
    E.forEach(function (x, i) { var col = i ? Q.b : Q.a, Y = (p ? 280 : 326) + i * (p ? 92 : 112), t0 = .5 + (x - m) / v; pad1(c, x, y - r, p ? 8 : 11, col, String(i + 1), sz); line(c, [[x, y + r + 4], [x, Y - 24]], tint(col, .35), 1.5, [5, 4]); label(c, 'electrode ' + (i + 1), 8, Y - (p ? 22 : 28), { size: sz - 1, color: col }); line(c, [[8, Y + 24], [W - 8, Y + 24]], K.GRID, 1.2); fnline(c, function (t) { return muap((t - t0) * .022, .009, 1); }, 0, still() ? 3.4 : Math.min(3.4, z), function (t) { return 8 + (W - 16) * t / 3.4; }, function (h) { return Y + 24 - h * (p ? 30 : 40); }, col, 3.5, 300); }); label(c, 'time', W - 10, H - 10, { size: sz - 2, color: K.MUT, align: 'right' });
  }, 1.9);
});
/* one or two electrodes on a fibre, 120 mm long. t in ms, 4 mm per ms */
var TV = { L: 120, X: 50, cv: 4 };
function trv(c, b, K, Q, t, o) {
  var p = b.port, sz = p ? 16 : 20, x0 = o.x0, x1 = o.x1, X = function (mm) { return x0 + (x1 - x0) * mm / TV.L; }, r = o.r, y = o.y, E = o.uni ? [TV.X] : [TV.X - o.d / 2, TV.X + o.d / 2]; tubeH(c, x0 - 6, y, x1 - x0 + 12, r, '#b5483c'); c.save(); c.beginPath(); c.rect(x0 - 6, y - 160, x1 - x0 + 12, 170); c.clip(); fnline(c, function (mm) { return muap((mm - TV.cv * t) / TV.cv / 1000, .009, 1); }, TV.cv * t - 26, TV.cv * t + 26, X, function (h) { return y - r - 5 - h * o.h; }, Q.o, 4, 90); c.restore(); arrow(c, X(Math.min(112, Math.max(0, TV.cv * t + 8))), y, X(Math.min(120, Math.max(0, TV.cv * t + 20))), y, { color: '#fff', width: p ? 4 : 5 }); E.forEach(function (e, i) { pad1(c, X(e), y + r + (p ? 9 : 12) * 1.1 + 2, p ? 9 : 12, i ? Q.b : Q.a); label(c, o.uni ? 'electrode' : String(i + 1), X(e), y + r + (p ? 26 : 34), { size: sz, align: 'center', color: i ? Q.b : Q.a }); }); if (!o.uni && o.gap !== false && X(E[1]) - X(E[0]) > (p ? 40 : 60)) label(c, d0(o.d) + ' mm', (X(E[0]) + X(E[1])) / 2, y + r + (p ? 26 : 34), { size: sz - 2, align: 'center', color: K.MUT }); return E;
}
function sees(e, t, hum) { return 100 * muap((t - e / TV.cv) / 1000, .009, 1) + (hum || 0) * Math.sin(2 * Math.PI * 60 * t / 1000 + .6); }
function strip(c, K, x0, x1, y, h, name, col, f, t, TM, sz, p) { line(c, [[x0, y], [x1, y]], K.GRID, 1.3); fnline(c, f, 0, Math.min(t, TM), function (q) { return x0 + (x1 - x0) * q / TM; }, function (v) { return y - v / 130 * h; }, col, p ? 3 : 4, 260); label(c, name, x0, y - h * (p ? 1.02 : .92), { size: sz, color: col }); }
D.register('travel', function (node, dd) {
  var q = dd.q, b = q ? fig(node, 660, 560, 430, 480, false) : fig(node, 1180, 500, 430, 660), ax = b.ax, dst = 20, hum = 0, T = 24;
  var step = function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? (q ? 12.5 : 24) : Math.min(T, (s % 6.4) / 5 * T); T = 24; ax.clear();
    if (q === 'uni') { trv(c, b, K, Q, t, { uni: 1, x0: 20, x1: W - 20, y: p ? 128 : 158, r: p ? 15 : 21, h: p ? 46 : 66 }); var tE = TV.X / 4; [[2, 't = 0'], [tE, 't = 1'], [23, 't = 2']].forEach(function (m) { var on_ = Math.abs(t - m[0]) < 2.4, X = 20 + (W - 40) * Math.max(4, Math.min(116, m[0] * 4)) / 120; label(c, m[1], X, 16, { size: sz + (on_ ? 2 : 0), align: 'center', color: on_ ? K.ACC : K.MUT }); }); var y = p ? 370 : 430; label(c, 'EMG recording', 20, p ? 232 : 270, { size: sz, color: Q.a }); strip(c, K, 20, W - 20, y, p ? 90 : 110, '', Q.a, function (x) { return sees(TV.X, x); }, still() ? T : t, T, sz, p); dot(c, 20 + (W - 40) * t / T, y - sees(TV.X, t) / 130 * (p ? 90 : 110), p ? 7 : 9, Q.a); label(c, 'time', W - 20, H - 14, { size: sz - 2, align: 'right', color: K.MUT }); return; }
    if (q) { var E = trv(c, b, K, Q, t, { d: 20, x0: 20, x1: W - 20, y: p ? 100 : 122, r: p ? 14 : 19, h: p ? 36 : 50 }), yy = p ? [216, 316, 420] : [262, 372, 486], h = p ? 44 : 52; [0, 1].forEach(function (i) { strip(c, K, 20, W - 20, yy[i], h, 'electrode ' + (i + 1), i ? Q.b : Q.a, function (x) { return sees(E[i], x); }, still() ? T : t, T, sz - 1, p); }); strip(c, K, 20, W - 20, yy[2], h, 'electrode 1 − electrode 2', Q.o, function (x) { return sees(E[0], x) - sees(E[1], x); }, still() ? T : t, T, sz - 1, p); [0, 1].forEach(function (i) { var X = 20 + (W - 40) * E[i] / 4 / T; line(c, [[X, yy[0] - h * .8], [X, yy[2]]], tint(i ? Q.b : Q.a, .4), 1.5, [5, 4]); }); return; }
    var Ex = trv(c, b, K, Q, t, { d: dst, x0: p ? 20 : 40, x1: p ? W - 20 : 520, y: p ? 92 : 220, r: p ? 13 : 24, h: p ? 32 : 70 }), X0 = p ? 16 : 600, X1 = W - 12, Y = p ? [214, 336, 470] : [96, 250, 414], hh = p ? 52 : 70; [0, 1].forEach(function (i) { strip(c, K, X0, X1, Y[i], hh, 'electrode ' + (i + 1), i ? Q.b : Q.a, function (x) { return sees(Ex[i], x, hum); }, t, T, sz, p); }); var f = function (x) { return sees(Ex[0], x) - sees(Ex[1], x); }, pk = 0, x; for (x = 0; x < 24; x += .1) pk = Math.max(pk, Math.abs(f(x))); strip(c, K, X0, X1, Y[2], hh, 'amplifier: 1 − 2', Q.o, f, t, T, sz, p); [0, 1].forEach(function (i) { var X = X0 + (X1 - X0) * Ex[i] / 4 / T; line(c, [[X, Y[0] - hh * .9], [X, Y[2]]], tint(i ? Q.b : Q.a, .4), 1.5, [5, 4]); }); label(c, 'time (ms): 0 to 24', X1, H - (p ? 60 : 12), { size: p ? 14 : 16, align: 'right', color: K.MUT }); var ly = p ? H - 32 : H - 60; label(c, 'delay = d / v = ' + fmt(dst / 4, 2) + ' ms', p ? 16 : 40, p ? ly : H - 96, { size: sz + 1 }); label(c, hum ? 'the hum is the same at both, so it goes' : 'the same wave, read twice', p ? 16 : 40, p ? ly + 24 : H - 62, { size: sz - 1, color: hum ? K.ORG : K.MUT });
  };
  plays(node, step, 5); if (!q) { slider(b.ctl, 'Distance d', 5, 40, 1, 20, function (v) { return d0(v) + ' mm'; }, function (v) { dst = v; if (node._draw) node._draw(); }); slider(b.ctl, 'Mains hum', 0, 60, 5, 0, function (v) { return d0(v) + ' µV'; }, function (v) { hum = v; if (node._draw) node._draw(); }); }
});
D.register('noise', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, N = [['movement', 'of the electrode or the cable'], ['electronics', 'computer, lights, etc.'], ['other muscles', 'nearby']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, k = still() ? 1 : Math.floor(s / 3.2) % 3, u = still() ? 1 : Math.min(1, (s % 3.2) / 2.8), base = once('nz', function () { return emgOf(function (t) { return t > .5 && t < 1.3 ? .30 : .004; }, 2, 7); }), nb = once('nb', function () { return emgOf(function (t) { return t > .2 && t < .45 || t > 1.45 && t < 1.9 ? .6 : .004; }, 2, 19); }), pk = peakOf(base), full = once('nf' + k, function () { var y = new Float64Array(base.length); for (var i = 0; i < y.length; i++) { var t = i / FS; y[i] = base[i] + (k === 0 ? pk * (.8 * Math.sin(t * 9 + 1) * Math.exp(-Math.pow((t - .9) / .55, 2)) + .5 * Math.sin(t * 5)) : k === 1 ? pk * .5 * Math.sin(2 * Math.PI * 60 * t) : nb[i] * .45); } return y; }); ax.clear();
    var y0 = p ? 74 : 92; [0, 1, 2].forEach(function (i) { var x = W * (i + .5) / 3, on_ = i === k; c.save(); c.globalAlpha = on_ ? 1 : .35; if (i === 0) { var sw = on_ && !still() ? Math.sin(s * 5) * 16 : 0; curveTo(c, [x - 40, y0 + 34], [x + 46, y0 - 40], [x - 40, y0 - 40 + sw, x + 20, y0 + 40 + sw], ink3(), p ? 5 : 7); pad1(c, x - 40, y0 + 46, p ? 13 : 17, Q.a); } else if (i === 1) { c.fillStyle = light() ? '#3b4656' : '#7888a4'; c.beginPath(); c.roundRect(x - (p ? 50 : 72), y0 - 34, p ? 62 : 86, p ? 46 : 62, 6); c.fill(); c.fillStyle = light() ? '#cfe3f3' : '#17293d'; c.fillRect(x - (p ? 45 : 66), y0 - 29, p ? 52 : 74, p ? 35 : 48); c.fillStyle = light() ? '#3b4656' : '#7888a4'; c.fillRect(x - (p ? 28 : 40), y0 + (p ? 12 : 28), p ? 18 : 24, 10); c.fillRect(x - (p ? 38 : 54), y0 + (p ? 20 : 36), p ? 38 : 52, 6); var L = [x + (p ? 40 : 54), y0 - 6], g = c.createRadialGradient(L[0], L[1], 4, L[0], L[1], p ? 34 : 46); g.addColorStop(0, 'rgba(251,191,36,.85)'); g.addColorStop(1, 'rgba(251,191,36,0)'); c.fillStyle = g; c.fillRect(L[0] - 50, L[1] - 50, 100, 100); sphere(c, L[0], L[1], p ? 14 : 19, '#fde68a'); c.fillStyle = ink3(); c.fillRect(L[0] - 7, L[1] + (p ? 13 : 18), 14, 13); } else belly(c, [x - (p ? 60 : 86), y0 + 6], [x + (p ? 60 : 86), y0 + 6], p ? 22 : 30, { rest: p ? 82 : 118 }); label(c, N[i][0], x, y0 + (p ? 72 : 82), { size: sz, align: 'center', color: on_ ? K.ORG : K.INK }); c.restore(); });
    var Y1 = p ? 196 : 232, h = p ? 92 : 112; [[base, Q.o, 'the muscle'], [full, K.ORG, 'what one electrode records']].forEach(function (r, i) { var y = Y1 + i * (h + (p ? 42 : 52)); label(c, r[2], 10, y - 14, { size: sz - 1, color: r[1] }); screen(c, 6, y, W - 12, h, K); wave(c, r[0], FS, 0, 2, 14, W - 14, y + h / 2, h * .30 / pk, r[1], 1.5, u * 2); });
  }, 1);
});
D.register('damp', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, T = 24, t = still() ? 24 : Math.min(T, (s % 6) / 4.8 * T), hum = 38, E = [40, 60], w = W * .40, X0 = 12; ax.clear(); var mini = function (x, y, ww, h, f, col) { screen(c, x, y, ww, h, K); fnline(c, f, 0, t, function (q) { return x + 8 + (ww - 16) * q / T; }, function (v) { return y + h * .56 - v / 150 * h * .52; }, col, p ? 2.6 : 3.4, 220); };
    var h = p ? 110 : 140, y1 = p ? 44 : 50, y2 = p ? 216 : 256; [0, 1].forEach(function (i) { var y = i ? y2 : y1, col = i ? Q.b : Q.a; subt(c, ['m', String(i + 1), ' + n'], X0 + 4, y - 18, { size: sz, color: col }); mini(X0, y, w, h, function (q) { return sees(E[i], q, hum); }, col); }); var ay = (y1 + y2 + h) / 2, a = [W * .60, ay], S = p ? 52 : 74; line(c, [[X0 + w, y1 + h / 2], [W * .47, y1 + h / 2], [W * .47, ay - S * .45], [a[0] - S * .8, ay - S * .45]], Q.a, 3.5); line(c, [[X0 + w, y2 + h / 2], [W * .47, y2 + h / 2], [W * .47, ay + S * .45], [a[0] - S * .8, ay + S * .45]], Q.b, 3.5); amp3(c, a[0], ay, S, Q.o); label(c, '+', a[0] - S * .55, ay - S * .42, { size: sz + 6, align: 'center', color: Q.a }); label(c, '−', a[0] - S * .55, ay + S * .42, { size: sz + 6, align: 'center', color: Q.b }); line(c, [[a[0] + S, ay], [W - 20, ay], [W - 20, p ? 366 : 432]], Q.o, 3.5);
    var y3 = p ? 368 : 436, hh = H - y3 - 6; mini(X0, y3, W - 24, hh, function (q) { return sees(E[0], q) - sees(E[1], q); }, Q.o); subt(c, ['m', '1', ' − m', '2'], X0 + 14, y3 + 18, { size: sz, color: Q.o });
  }, 5);
});
D.register('minus', function (node) {
  var b = fig(node, 1180, 240, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 20 : 28, T = 24, t = still() ? T : Math.min(T, (s % 5.6) / 4.4 * T), R = [[['m', '1'], Q.a, function (q) { return sees(40, q); }], [['m', '2'], Q.b, function (q) { return sees(60, q); }], [['m', '1', ' − m', '2'], Q.o, function (q) { return sees(40, q) - sees(60, q); }]]; ax.clear(); R.forEach(function (r, i) { var w = p ? W - 24 : 330, x = p ? 12 : 6 + i * 419, h = p ? 124 : 190, y = p ? 6 + i * 158 : 44; if (p) x += 0; screen(c, x, y, w, h, K); subt(c, r[0], p ? x + 12 : x + w / 2, p ? y + 20 : 20, { size: sz, color: r[1], align: p ? 'left' : 'center' }); line(c, [[x + 8, y + h * .58], [x + w - 8, y + h * .58]], K.GRID, 1.3); fnline(c, r[2], 0, t, function (q) { return x + 10 + (w - 20) * q / T; }, function (v) { return y + h * .58 - v / 125 * h * .48; }, r[1], p ? 3.4 : 4.5, 240); if (i < 2) label(c, i ? '=' : '−', p ? W / 2 : x + w + 44, p ? y + h + 17 : y + h / 2, { size: p ? 30 : 50, align: 'center' }); });
  }, 5);
});
D.register('remains', function (node) {
  var b = fig(node, 1180, 260, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, u = still() ? 1 : Math.min(1, (s % 4.6) / 3.6), nb = once('rm', function () { return emgOf(function () { return .35; }, .25, 17); }), pk = peakOf(nb); ax.clear(); [0, 1].forEach(function (k) { var X = p ? 0 : k * 600, Y = p ? k * 218 : 0, w = p ? W : 580, bw = p ? 172 : 230, h = p ? 140 : 170, y = Y + (p ? 44 : 52), x1 = X + 4, x2 = X + w - bw - 4; [[x1, 'at each electrode', 1], [x2, 'after the subtraction', k ? .26 : 0]].forEach(function (r, i) { label(c, r[1], r[0] + bw / 2, y - 18, { size: p ? 15 : 19, align: 'center', color: K.MUT }); screen(c, r[0], y, bw, h, K); if (k) wave(c, nb, FS, 0, .25, r[0] + 8, r[0] + bw - 8, y + h / 2, h * .42 * r[2] / pk, K.ACC, 2.2, u * .25); else fnline(c, function (q) { return r[2] * Math.sin(q * TAU * 3); }, 0, u, function (q) { return r[0] + 8 + (bw - 16) * q; }, function (v) { return y + h / 2 - v * h * .40; }, K.ORG, 3, 160); }); arrow(c, x1 + bw + 8, y + h / 2, x2 - 8, y + h / 2, { color: K.INK, width: p ? 5 : 8 }); label(c, k ? 'neighbouring muscle: a quarter is left' : 'mains hum: nothing is left', X + w / 2, y + h + (p ? 18 : 22), { size: sz, align: 'center', color: k ? K.ACC : K.ORG }); });
  }, 4);
});
/* two motor units, five fibres, one electrode */
D.register('muaps', function (node) {
  var b = fig(node, 660, 570, 430, 520, false), ax = b.ax, FB = [[0, 1.0, 0], [1, .85, 1.1], [0, .62, -1.2], [1, .48, .5], [0, .34, -.4]];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, cl = [Q.a, K.ORG], z = still() ? 6 : s % 7, w = W * .44, y0 = p ? 66 : 78, dy = p ? 40 : 52, f = function (i, t) { return FB[i][1] * muap((t - 12 - FB[i][2]) / 1000, .009, 1); }, sm = function (u, t) { var v = 0; FB.forEach(function (q, i) { if (q[0] === u) v += f(i, t); }); return v; }; ax.clear(); pad1(c, w * .55 - 20, y0 - (p ? 20 : 26), p ? 10 : 14, ink3()); pad1(c, w * .55 + 20, y0 - (p ? 20 : 26), p ? 10 : 14, ink3()); line(c, [[6, y0 - (p ? 20 : 26)], [w, y0 - (p ? 20 : 26)]], light() ? '#e6b795' : '#a87556', 6); label(c, 'electrodes', 6, 16, { size: sz, color: K.MUT });
    FB.forEach(function (q, i) { var y = y0 + i * dy, g = z > .4 && z < 2.6 ? 1 : .8; tubeH(c, 6, y, w - 10, p ? 13 : 17, cl[q[0]], g); label(c, String(i + 1), 24, y, { size: sz + 1, align: 'center', color: '#fff' }); var X0 = w + 16, X1 = W - 10; line(c, [[X0, y], [X1, y]], K.GRID, 1.2); fnline(c, function (t) { return f(i, t); }, 0, Math.min(24, Math.max(0, (z - .3) / 1.8 * 24)), function (t) { return X0 + (X1 - X0) * t / 24; }, function (v) { return y - v * (p ? 24 : 32); }, cl[q[0]], 3, 160); });
    var ys = y0 + 5 * dy + (p ? 4 : 6); [0, 1].forEach(function (u) { var y = ys + u * (p ? 46 : 58) + (p ? 10 : 12), X0 = w + 16, X1 = W - 10; label(c, 'ΣMUAP ' + 'AB'[u] + '  =  fibres ' + (u ? '2 + 4' : '1 + 3 + 5'), 6, y, { size: sz, color: cl[u] }); if (z > 2.2) fnline(c, function (t) { return sm(u, t); }, 0, Math.min(24, (z - 2.2) / 1.2 * 24), function (t) { return X0 + (X1 - X0) * t / 24; }, function (v) { return y - v * (p ? 14 : 19); }, cl[u], 4, 160); });
    var tr = once('mm', function () { var y = new Float64Array(1.2 * FS), r = rnd0(4); [[0, 13, 1.96], [1, 19, 1.33]].forEach(function (u) { for (var t = r() * .05; t < 1.2; t += (.8 + .4 * r()) / u[1]) addTo(y, Math.round(t * FS), .009, u[2]); }); return y; }), yb = ys + (p ? 106 : 134), hh = H - yb - 6; label(c, 'ΣΣMUAP: all units, each firing at its own times', 6, yb - (p ? 12 : 16), { size: p ? 14 : sz, color: Q.o }); screen(c, 6, yb + 2, W - 12, hh, K); if (z > 3.6) wave(c, tr, FS, 0, 1.2, 14, W - 14, yb + hh * .62, hh * .24, Q.o, 2, Math.min(1.2, (z - 3.6) / 2.6 * 1.2));
  }, 6);
});
/* the interference pattern, Henneman on the electrode, and the force ramp */
D.register('ramp', function (node, dd) {
  var q = dd.q, b = fig(node, 660, 560, 430, 470, false), ax = b.ax, T = 6;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, t = still() ? T : Math.min(T, (s % 7.6) / 6.2 * T); ax.clear();
    if (q === 'two') {
      var a = once('r2a', function () { return unitTrain(2.4, 9, .42, 5); }), bb = once('r2b', function () { var y = unitTrain(2.4, 6, 1, 8), i; for (i = 0; i < 1.05 * FS; i++) y[i] = 0; return y; }), u = t / T * 2.4, X = function (v) { return 14 + (W - 28) * v / 2.4; }, h = p ? 170 : 210, y = p ? 40 : 46; label(c, 'EMG', 14, 18, { size: sz, color: K.MUT }); screen(c, 6, y, W - 12, h, K); wave(c, a, FS, 0, 2.4, 14, W - 14, y + h * .66, h * .55, Q.a, 2.2, u); if (u > 1.05) wave(c, bb, FS, 1.05, 2.4, X(1.05), W - 14, y + h * .66, h * .55, K.ORG, 2.4, u); label(c, 'motor unit 1', X(.08), y + 20, { size: sz, color: Q.a }); if (u > 1.05 || still()) label(c, 'motor unit 2 joins', X(1.1), y + 20, { size: sz, color: K.ORG, plate: true }); var Y0 = y + h + (p ? 40 : 50), Y1 = H - (p ? 34 : 40); label(c, 'tension', 14, Y0 - 14, { size: sz, color: K.MUT }); var f = function (v) { return (.22 * (1 - Math.exp(-v / .12)) + (v > 1.05 ? .62 * (1 - Math.exp(-(v - 1.05) / .12)) : 0)); }, YY = function (v) { return Y1 - v * (Y1 - Y0); }; c.fillStyle = tint(Q.a, .16); c.fillRect(X(0), YY(.22), X(u) - X(0), Y1 - YY(.22)); if (u > 1.05) { c.fillStyle = tint(K.ORG, .16); c.fillRect(X(1.05), YY(.84), X(u) - X(1.05), YY(.22) - YY(.84)); } fnline(c, f, 0, u, X, YY, K.ACC, 5, 200); line(c, [[X(0), Y1], [X(2.4), Y1]], K.INK, 2); label(c, 'time', W - 14, H - 12, { size: sz - 1, align: 'right', color: K.MUT }); return;
    }
    var ef = q === 'force' ? function (v) { return v < 4 ? .02 + .5 * v / 4 : .52; } : function (v) { return .013 + .72 * Math.pow(v / 6, 1.9); }, y_ = once('rp' + q, function () { return emgOf(ef, T, 23); }), X = function (v) { return 14 + (W - 28) * v / T; }, pk = peakOf(y_);
    if (q === 'force') { var a1 = p ? 170 : 210; label(c, 'force', 14, 18, { size: sz, color: K.ACC }); line(c, [[X(0), a1], [X(T), a1]], K.INK, 2); fnline(c, ef, 0, t, X, function (v) { return a1 - v / .56 * (a1 - 44); }, K.ACC, 5, 200); var y0 = a1 + (p ? 44 : 54), h2 = H - y0 - (p ? 32 : 38); label(c, 'EMG (volts)', 14, y0 - 16, { size: sz, color: Q.o }); screen(c, 6, y0, W - 12, h2, K); wave(c, y_, FS, 0, T, 14, W - 14, y0 + h2 / 2, h2 * .46 / pk, Q.o, 1.4, t); label(c, 'time (s)', W - 14, H - 12, { size: sz - 1, align: 'right', color: K.MUT }); dot(c, X(t), a1 - ef(t) / .56 * (a1 - 44), p ? 7 : 9, K.ACC); return; }
    var h = p ? 190 : 230, y1 = p ? 34 : 40; label(c, 'a contraction that gets stronger', 14, 16, { size: sz, color: K.MUT }); screen(c, 6, y1, W - 12, h, K); wave(c, y_, FS, 0, T, 14, W - 14, y1 + h / 2, h * .46 / pk, Q.o, 1.4, t); var Y = y1 + h + (p ? 56 : 70), hh = H - Y - 8, bw = (W - 24) / 2; [[.3, 'the start: single potentials'], [5.1, 'later: too many to count']].forEach(function (r, i) { var x = 6 + i * (bw + 12), on_ = t > r[0] + .6 || still(); c.save(); c.globalAlpha = on_ ? 1 : .25; c.strokeStyle = K.ACC; c.lineWidth = 3; c.beginPath(); c.roundRect(X(r[0]) - 2, y1 + 6, X(r[0] + .6) - X(r[0]) + 4, h - 12, 6); c.stroke(); line(c, [[X(r[0] + .3), y1 + h - 6], [x + bw / 2, Y - 2]], tint(K.ACC, .6), 2, [5, 4]); screen(c, x, Y, bw, hh, K); if (on_) wave(c, y_, FS, r[0], r[0] + .6, x + 8, x + bw - 8, Y + hh / 2, hh * .42 / (i ? pk : pk * .16), Q.o, 2); label(c, r[1], x + bw / 2, Y - (p ? 14 : 18) + (i ? 0 : 0), { size: p ? 14 : 18, align: 'center', color: K.ACC, plate: true }); c.restore(); });
  }, 7);
});

/* ============================================================
   WHERE THE ELECTRODES GO
   A muscle of 160 mm, the end plates in the middle. A fibre's potential runs
   both ways from its end plate and stops before the tendon.
   ============================================================ */
var MU2 = (function () { var r = rnd0(12345), f = [], i; for (i = 0; i < 40; i++) { var t = r() * .05, F = []; while (t < .4) { F.push(t); t += .055 + .03 * r(); } f.push({ z: 80 + (r() - .5) * 3, a: .55 + r() * .9, F: F }); } return f; })();
function fade2(x) { var e = Math.min(x, 160 - x); return Math.max(0, Math.min(1, (e - 25) / 18)); }
function contact(x) { return once('ct' + x.toFixed(1), function () { var y = new Float64Array(800), g = fade2(x); if (g > 0) MU2.forEach(function (f) { f.F.forEach(function (t) { addTo(y, Math.round((t + Math.abs(x - f.z) / 4000) * FS), .009, g * f.a); }); }); return y; }); }
function pairOf(a, b) { return once('pr' + a.toFixed(1) + '|' + b.toFixed(1), function () { var p = contact(a), q = contact(b), y = new Float64Array(p.length); for (var i = 0; i < y.length; i++) y[i] = p[i] - q[i]; return y; }); }
function rmsOf(y, a, b) { a = a || 0; b = b || y.length; var s = 0; for (var i = a; i < b; i++) s += y[i] * y[i]; return Math.sqrt(s / (b - a)); }
function spec(y, fs, top, n) { var f = spectrum(y, fs), L = [], i, k, bw = top / n; for (k = 0; k < n; k++) { var s = 0, m = 0; for (i = 0; i < f.f.length; i++) if (f.f[i] >= k * bw && f.f[i] < (k + 1) * bw) { s += f.P[i]; m++; } L.push(m ? s / m : 0); } return L; }
/* a muscle lying down, 160 mm between x0 and x1 */
function lying(c, x0, x1, y, r, K, p, o) { o = o || {}; var X = function (mm) { return x0 + (x1 - x0) * mm / 160; }, T = light() ? '#cfc6b2' : '#d8d2c4', g = c.createLinearGradient(0, y - r, 0, y + r), i; c.save(); line(c, [[x0, y], [X(26), y]], T, r * .5); line(c, [[X(134), y], [x1, y]], T, r * .5); g.addColorStop(0, shade('#b5483c', .22)); g.addColorStop(.45, '#b5483c'); g.addColorStop(1, shade('#b5483c', -.35)); var pa = function (k) { c.beginPath(); c.moveTo(X(18), y); c.bezierCurveTo(X(42), y - r * 1.33 * k, X(118), y - r * 1.33 * k, X(142), y); c.bezierCurveTo(X(118), y + r * 1.33 * k, X(42), y + r * 1.33 * k, X(18), y); }; c.fillStyle = g; pa(1); c.fill(); c.strokeStyle = 'rgba(255,235,225,.32)'; c.lineWidth = 1.4; for (i = 1; i < 5; i++) { pa(i / 5); c.stroke(); } if (o.iz !== false) { c.fillStyle = 'rgba(74,222,128,.55)'; c.beginPath(); c.ellipse(X(80), y, X(4) - X(0), r * .86, 0, 0, 7); c.fill(); } c.restore(); return X; }
function duo(c, x, y, g, s, th, K, Q) { c.save(); c.translate(x, y); c.rotate(th || 0); c.fillStyle = light() ? '#1f2937' : '#0b1424'; c.beginPath(); c.roundRect(-g - s * 1.5, -s * 1.5, 2 * g + s * 3, s * 3, s * .7); c.fill(); [-1, 1].forEach(function (d) { c.fillStyle = d < 0 ? (light() ? '#7fb2e5' : '#7fb2e5') : '#f28b7d'; c.fillRect(d * g - s * .45, -s, s * .9, 2 * s); }); c.restore(); }
D.register('three3', function (node, dd) {
  var uses = dd.q === 'uses', b = fig(node, 1180, uses ? 270 : 330, 430, uses ? 570 : 600, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 18, cw = p ? W : (W - 40) / 3, ch = p ? H / 3 : H, t = still() ? 4.4 : Math.min(4.4, s % 5.4), u = t / 4.4, i; ax.clear();
    for (i = 0; i < 3; i++) { var x = (p ? 6 : i * (cw + 20)), y = p ? i * ch : 0, w = p ? W - 12 : cw, y0 = y + (p ? 28 : 34), h = ch - (p ? 44 : 44); screen(c, x, y0, w, h, K); var X = function (v) { return x + 10 + (w - 20) * v; }, Y = function (v) { return y0 + h - 12 - v * (h - 28); };
      if (!uses) {
        label(c, ['electrode placement', 'signal processing', 'electromechanical delay'][i], x + w / 2, y + (p ? 14 : 16), { size: sz + 1, align: 'center', color: [Q.m, Q.o, K.ACC][i] });
        if (i === 0) { var XX = lying(c, x + 14, x + w - 14, y0 + h * .34, h * .20, K, p), pos = still() ? 55 : 80 - 44 * Math.cos(s * 1.17); duo(c, XX(pos), y0 + h * .34, p ? 7 : 9, p ? 6 : 8, 0, K, Q); var sg = pairOf(Math.round(pos) - 10, Math.round(pos) + 10); wave(c, sg, FS, .03, .37, x + 12, x + w - 12, y0 + h * .80, h * .15 / 7, Q.o, 1.8); }
        else if (i === 1) { var y_ = once('t3', function () { return emgOf(function (v) { return .02 + .5 * Math.pow(Math.sin(Math.PI * Math.min(1, v / 1.6)), 2); }, 1.6, 5); }), rc = once('t3r', function () { return rectify(y_); }), en = once('t3e', function () { return lowpass(rc, FS, 4, true); }), pk = peakOf(y_); if (u < .5) wave(c, y_, FS, 0, 1.6, X(0), X(1), y0 + h / 2, h * .42 / pk, Q.o, 1.4, u * 3.4); else { wave(c, rc, FS, 0, 1.6, X(0), X(1), Y(0), h * .80 / pk, tint(Q.o, .45), 1.4); wave(c, en, FS, 0, 1.6, X(0), X(1), Y(0), h * 1.9 / pk, K.ACC, 4.5, (u - .5) * 3.4); } }
        else { var e_ = function (v) { return v > .15 && v < .55 ? Math.sin((v - .15) / .4 * Math.PI) : 0; }, tr = once('t3d', function () { return emgOf(function (v) { return .006 + .6 * e_(v); }, 1, 3); }), F = function (v) { return Math.exp(-Math.pow((v - .5) / (v < .5 ? .14 : .19), 2)); }; wave(c, tr, FS, 0, 1, X(0), X(1), y0 + h * .68, h * .26 / peakOf(tr), Q.o, 1.4, u * 1.1); fnline(c, F, 0, Math.min(1, u * 1.1), X, function (v) { return y0 + h * .68 - v * h * .56; }, K.ACC, 4.5, 160); }
      } else {
        label(c, ['two muscles, one after the other', 'more EMG, more force: not a straight line', 'median frequency during a fatiguing hold'][i], x + w / 2, y + (p ? 14 : 16), { size: p ? 14 : 17, align: 'center', color: K.MUT });
        if (i === 0) [0, 1].forEach(function (k) { var y_ = once('us' + k, function () { return emgOf(function (v) { var z = (v * 1.25 + (k ? .5 : 0)) % 1; return z < .55 ? .015 + .45 * Math.sin(z / .55 * Math.PI) : .01; }, 3.2, 5 + k); }); wave(c, y_, FS, 0, 3.2, X(0), X(1), y0 + h * (k ? .74 : .28), h * .21 / peakOf(y_), k ? K.ORG : Q.a, 1.4, u * 3.3); });
        else if (i === 1) { var g = function (v) { return .55 * v + .40 * v * v * v; }; line(c, [[X(.03), Y(-.02)], [X(.98), Y(-.02)]], K.INK, 2); line(c, [[X(.03), Y(-.02)], [X(.03), Y(1)]], K.INK, 2); fnline(c, g, 0, Math.min(1, u * 1.15), function (v) { return X(.03 + v * .92); }, Y, Q.o, 5, 100); label(c, 'force', X(.98), Y(.09), { size: sz - 1, align: 'right', color: K.MUT }); label(c, 'EMG', X(.05), Y(.95), { size: sz - 1, color: K.MUT }); }
        else { line(c, [[X(.03), Y(-.02)], [X(.98), Y(-.02)]], K.INK, 2); line(c, [[X(.03), Y(-.02)], [X(.03), Y(1)]], K.INK, 2); for (var j = 0; j < 14; j++) { var v = j / 13; if (v < u * 1.15) dot(c, X(.08 + v * .84), Y(.86 - .5 * v + .035 * Math.sin(j * 2.4)), p ? 4 : 5, K.ACC); } label(c, 'time', X(.98), Y(.09), { size: sz - 1, align: 'right', color: K.MUT }); }
      } }
  }, 4.4);
});
D.register('orient', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, base = null;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, th = (still() ? .30 : .5 - .5 * Math.cos(s * .8)) * Math.PI / 2, y = p ? 118 : 146, r = p ? 74 : 98; ax.clear(); var X = lying(c, 6, W - 6, y, r, K, p); label(c, 'innervation zone', X(80), y - r - (p ? 14 : 18), { size: sz - 2, align: 'center', color: Q.o }); var pos = 104, g = p ? 15 : 22; duo(c, X(pos), y, g, p ? 9 : 13, -th, K, Q); arrow(c, X(86), y + r * .60, X(108), y + r * .60, { color: '#fff', width: p ? 4 : 5 }); label(c, 'tendon', 8, y + (p ? 28 : 36), { size: sz - 3, color: K.MUT }); label(c, 'tendon', W - 8, y + (p ? 28 : 36), { size: sz - 3, color: K.MUT, align: 'right' });
    var d = 20 * Math.cos(th) + .6, A = contact(pos), L = d / 4000 * FS, sg = new Float64Array(A.length), i; for (i = 0; i < sg.length; i++) { var j = i - L, k = Math.floor(j); sg[i] = A[i] - (k > 0 ? A[k] * (1 - j + k) + A[k + 1] * (j - k) : 0); } base = base || rmsOf((function () { var q = new Float64Array(A.length); for (var n = 20; n < q.length; n++) q[n] = A[n] - A[n - 10]; return q; })()); var Y0 = p ? 264 : 318, h = H - Y0 - (p ? 34 : 42), v = Math.min(100, 100 * rmsOf(sg, 20) / base); label(c, d0(th / DEG) + '° to the fibres', 10, Y0 - (p ? 18 : 22), { size: sz + 2 }); label(c, 'signal ' + d0(v) + ' %', W - 10, Y0 - (p ? 18 : 22), { size: sz + 2, align: 'right', color: Q.o }); screen(c, 6, Y0, W - 12, h, K); wave(c, sg, FS, .03, .38, 14, W - 14, Y0 + h / 2, h * .43 / 7.5, Q.o, 2.2); label(c, th < .35 ? 'along the fibres: the potential passes one contact, then the other' : th > 1.2 ? 'across the fibres: both contacts at the same time' : 'less and less delay between the contacts', W / 2, H - (p ? 13 : 16), { size: p ? 13.5 : 17, align: 'center', color: K.MUT });
  }, 1);
});
D.register('four', function (node) {
  var b = fig(node, 660, 570, 430, 500, false), ax = b.ax, PP = [[14, 'tendon'], [50, 'muscle belly'], [80, 'innervation zone'], [112, 'muscle belly']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 14 : 18, cur = still() ? -1 : Math.floor(s / 1.9) % 5 - 1, mw = p ? 96 : 150, y0 = p ? 28 : 34; ax.clear(); c.save(); c.translate(mw / 2, 6); c.rotate(Math.PI / 2); var X = lying(c, 0, H - 12, 0, mw * .42, K, p); c.restore(); var yM = function (mm) { return 6 + X(mm); }, rows = p ? [0, 1, 2, 3] : [0, 1, 2, 3], rh = (H - y0 - 6) / 4, x1 = mw + (p ? 22 : 30), xs = W - (p ? 112 : 160); label(c, 'EMG', x1, 14, { size: sz, color: K.MUT }); label(c, 'frequency', xs, 14, { size: sz, color: K.MUT });
    PP.forEach(function (q, i) { var on_ = cur < 0 || cur === i, y = yM(q[0]), Y = y0 + rh * i, sg = pairOf(q[0] - 10, q[0] + 10); c.save(); c.globalAlpha = on_ ? 1 : .35; duo(c, mw / 2, y, p ? 9 : 13, p ? 6 : 9, Math.PI / 2, K, Q); line(c, [[mw / 2 + (p ? 12 : 18), y], [x1 - 8, Y + rh * .5]], K.ACC, 1.8, [5, 4]); screen(c, x1 - 4, Y + 2, xs - x1 - 8, rh - 10, K); wave(c, sg, FS, .03, .37, x1 + 2, xs - 18, Y + rh * .55, rh * .34 / 7.5, Q.o, 1.7); label(c, q[1], x1 + 4, Y + (p ? 14 : 18), { size: sz, color: K.INK, plate: true }); screen(c, xs, Y + 2, W - xs - 4, rh - 10, K); var sp = spec(sg, FS, 400, 26), bw = (W - xs - 16) / 26; sp.forEach(function (v, k) { c.fillStyle = Q.v; var hh = Math.min(rh - 20, Math.sqrt(v) * (p ? 13 : 17)); c.fillRect(xs + 6 + k * bw, Y + rh - 14 - hh, bw * .82, hh); }); c.restore(); });
  }, 0);
});
D.register('place', function (node) {
  var b = fig(node, 1180, 470, 430, 660), ax = b.ax, pos = 50, d = 20;
  function curveR() { return once('cr' + d, function () { var L = [], x; for (x = 8 + d / 2; x <= 152 - d / 2; x += 2) L.push([x, rmsOf(pairOf(x - d / 2, x + d / 2))]); return L; }); }
  function draw() {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, x0 = p ? 10 : 20, x1 = p ? W - 10 : 600, y = p ? 84 : 112, r = p ? 54 : 78, A = pos - d / 2, B = pos + d / 2; ax.clear(); var X = lying(c, x0, x1, y, r, K, p); duo(c, X(pos), y, (X(d) - X(0)) / 2, p ? 7 : 10, 0, K, Q); label(c, 'innervation zone', X(80), y + r + (p ? 14 : 20), { size: sz - 2, align: 'center', color: Q.o }); label(c, 'tendon', x0, y - (p ? 26 : 34), { size: sz - 2, color: K.MUT }); label(c, 'tendon', x1, y - (p ? 26 : 34), { size: sz - 2, color: K.MUT, align: 'right' });
    var cr = curveR(), top = 0, y0 = p ? 194 : 262, y1 = p ? 316 : H - 34; cr.forEach(function (q) { top = Math.max(top, q[1]); }); var Y = function (v) { return y1 - v / 3.1 * (y1 - y0); }, me = rmsOf(pairOf(A, B)); line(c, [[x0, y1], [x1, y1]], K.INK, 2); line(c, cr.map(function (q) { return [X(q[0]), Y(q[1])]; }), tint(Q.o, .9), 4); line(c, [[X(pos), y + r * .5], [X(pos), Y(me)]], K.MUT, 1.6, [5, 4]); dot(c, X(pos), Y(me), p ? 7 : 9, K.ACC); label(c, 'size of the signal', x0, y0 - (p ? 10 : 4), { size: sz - 1, color: Q.o }); label(c, 'middle of the pair', x1, y1 + (p ? 16 : 20), { size: sz - 2, align: 'right', color: K.MUT });
    var X0 = p ? 10 : 660, w = W - X0 - 10, Ya = p ? 368 : 44, ha = p ? 110 : 160, sg = pairOf(A, B); label(c, 'what this pair records', X0, Ya - 16, { size: sz, color: Q.o }); screen(c, X0, Ya, w, ha, K); wave(c, sg, FS, .02, .39, X0 + 8, X0 + w - 8, Ya + ha / 2, ha * .46 / 11, Q.o, 1.8); var on = fade2(A) < .35 || fade2(B) < .35, st = (A - 80) * (B - 80) < 0; label(c, st ? 'over the innervation zone: it cancels' : on ? 'over the tendon: almost nothing' : 'on the belly: a good place', X0, Ya + ha + (p ? 18 : 24), { size: sz + 1, color: st || on ? K.ACC : Q.o });
    var Yb = p ? 540 : 290, hb = H - Yb - (p ? 28 : 34), f0 = 4000 / d; label(c, 'frequency content', X0, Yb - 12, { size: sz - 1, color: Q.v }); var sp = spec(sg, FS, 500, 50), bw = w / 50; sp.forEach(function (v, i) { c.fillStyle = Q.v; var h = Math.min(hb, Math.sqrt(v) * hb / 13); c.fillRect(X0 + i * bw, Yb + hb - h, bw * .84, h); }); line(c, [[X0, Yb + hb], [X0 + w, Yb + hb]], K.INK, 2); [0, 100, 200, 300, 400, 500].forEach(function (v) { label(c, d0(v), X0 + w * v / 500, Yb + hb + 16, { size: p ? 14 : 16, align: v ? v === 500 ? 'right' : 'center' : 'left', color: K.MUT }); }); if (f0 < 480 && !st) { line(c, [[X0 + w * f0 / 500, Yb + 6], [X0 + w * f0 / 500, Yb + hb]], K.ACC, 2, [5, 4]); label(c, 'v / d = ' + d0(f0) + ' Hz', X0 + w * f0 / 500 + 6, Yb + 14, { size: p ? 14 : 17, color: K.ACC }); }
  }
  selfslide(node, b.ctl, 'Where the pair is', 120, 30, function (v) { return d0(v + 20) + ' mm'; }, function (v) { pos = Math.round(v) + 20; draw(); }, function (q) { return 60 - 58 * Math.cos(q * .5 + 1.03); }); slider(b.ctl, 'Distance d', 10, 40, 2, 20, function (v) { return d0(v) + ' mm'; }, function (v) { d = v; draw(); }); node._draw = draw; draw();
});
/* the eight pairs of the array in the book, and the recordings that belong to them */
var ARR = [[4, 5], [5, 6], [6, 7], [5, 7], [4, 6], [4, 7], [3, 8], [1, 5]], ARW = [.055, .145, .235, .345, .485, .6, .7, .86];
D.register('array', function (node) {
  var b = fig(node, 1180, 520, 430, 830, false), ax = b.ax, im = new Image(); im.onload = function () { if (node._draw) node._draw(); }; im.src = 'assets/s36_0.png';
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, cur = still() ? -1 : Math.floor(s / 1.7) % 8; ax.clear(); var x0 = p ? 14 : 24, w = p ? W - 28 : 540, cx = function (n) { return x0 + w * (.06 + .88 * (n - 1) / 7); }, y0 = p ? 24 : 34, dy = p ? 25 : 32, ya = y0 + 8 * dy + 4, sy = function (i) { return ARR[i][0] + ARR[i][1] === 11; }; label(c, '(a)', x0, p ? 8 : 12, { size: sz, color: K.MUT }); ARR.forEach(function (q, i) { var y = ya - (i + 1) * dy + dy * .3, on_ = cur < 0 || cur === i, col = sy(i) ? K.ACC : Q.a; c.save(); c.globalAlpha = on_ ? 1 : .35; span(c, cx(q[0]), y, cx(q[1]), y, col); label(c, String(i + 1), cx(q[0]) - 16, y, { size: sz + (cur === i ? 3 : 0), align: 'center', color: col }); c.restore(); });
    c.save(); c.fillStyle = light() ? '#fff' : '#22324a'; c.strokeStyle = K.INK; c.lineWidth = 2; c.fillRect(x0, ya, w, p ? 20 : 28); c.strokeRect(x0, ya, w, p ? 20 : 28); c.restore(); for (var n = 1; n < 9; n++) { var hot = cur >= 0 && (ARR[cur][0] === n || ARR[cur][1] === n); c.fillStyle = hot ? (sy(cur) ? K.ACC : Q.a) : K.INK; c.fillRect(cx(n) - (hot ? 6 : 4), ya, hot ? 12 : 8, p ? 20 : 28); } label(c, 'electrode array', x0 + w, ya + (p ? 34 : 46), { size: sz - 2, align: 'right', color: K.MUT }); var yf = ya + (p ? 54 : 70), z = (cx(5) + cx(6)) / 2; [-9, 5, -3].forEach(function (o, i) { var y = yf + i * (p ? 24 : 32); tubeH(c, x0 - 8 + i * 4, y, w + 8, p ? 8 : 11, '#b5483c'); dot(c, z + o, y, p ? 5 : 7, Q.o); }); c.save(); c.strokeStyle = Q.o; c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeRect(z - 20, yf - 16, 40, p ? 80 : 98); c.restore(); label(c, 'innervation zone', z, yf + (p ? 80 : 102), { size: sz - 1, align: 'center', color: Q.o }); label(c, 'muscle fibres', x0, yf + (p ? 80 : 102), { size: sz - 1, color: K.MUT }); 
    var X = p ? 8 : 620, Y = p ? 420 : 8, ww = p ? W - 16 : W - X - 6, hh = p ? 330 : H - 60, k; c.save(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(X, Y, ww, hh, 10); c.fill(); c.strokeStyle = K.GRID; c.stroke(); c.restore(); if (im.width) { var sx = 210, sw = im.width - sx, sh = im.height * .985; k = Math.min((ww - 16) / sw, (hh - 12) / sh); var kx = (ww - 16) / sw, ky = (hh - 12) / sh; c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(im, sx, 0, sw, sh, X + 8, Y + 6, sw * kx, sh * ky); c.restore(); if (cur >= 0) { var yy = Y + 6 + sh * ky * ARW[cur]; c.save(); c.strokeStyle = sy(cur) ? '#b45309' : '#1d4ed8'; c.lineWidth = 4; c.beginPath(); var bh = (cur === 7 ? .20 : .115) * hh; c.roundRect(X + 4, yy - bh / 2, ww - 8, bh, 8); c.stroke(); c.restore(); } }
    var T = cur < 0 ? 'pairs 2, 6 and 7 have the innervation zone in their middle' : sy(cur) ? 'pair ' + (cur + 1) + ': the innervation zone is in the middle, small signal' : cur === 7 ? 'pair 8: far apart and all on one side, large signal' : 'pair ' + (cur + 1) + ': not centred on the innervation zone'; txt(c, T, p ? 14 : 620, p ? 782 : H - 26, p ? W - 24 : 560, { size: p ? 16 : 20, color: cur >= 0 && !sy(cur) ? Q.a : K.ACC });
  }, 0);
});
D.register('where', function (node) {
  var b = fig(node, 660, 560, 430, 440, false), ax = b.ax, PL = [[50, 0, 0, 1, 'on the muscle belly, along the fibres'], [16, 0, 0, 0, 'on the tendon'], [80, 0, 0, 0, 'on the innervation zone'], [108, .62, 0, 0, 'on the edge of the muscle'], [108, 0, 1, 0, 'across the fibres'], [112, 0, 0, 1, 'on the muscle belly, along the fibres']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, i = still() ? 0 : Math.floor(s / 2) % 6, q = PL[i], y = p ? 186 : 236, r = p ? 104 : 142; ax.clear(); var X = lying(c, 6, W - 6, y, r, K, p); [[34, 68], [92, 126]].forEach(function (z) { c.save(); c.strokeStyle = '#4ade80'; c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.roundRect(X(z[0]), y - r * .40, X(z[1]) - X(z[0]), r * .80, 18); c.stroke(); c.restore(); }); label(c, 'innervation zone', X(80), y - r - 16, { size: sz - 5, align: 'center', color: Q.o }); label(c, 'tendon', 8, y + r * .5, { size: sz - 5, color: K.MUT }); label(c, 'tendon', W - 8, y + r * .5, { size: sz - 5, color: K.MUT, align: 'right' }); duo(c, X(q[0]), y + q[1] * r, p ? 17 : 24, p ? 11 : 15, q[2] * Math.PI / 2, K, Q); label(c, q[3] ? '✓' : '✗', W / 2, H - (p ? 84 : 112), { size: p ? 40 : 54, align: 'center', color: q[3] ? Q.o : K.ACC }); label(c, q[4], W / 2, H - (p ? 38 : 50), { size: sz, align: 'center', color: q[3] ? Q.o : K.ACC });
  }, 0);
});
/* standard places on the body: a line between two landmarks and a part of that line. Metres from the middle and from the floor, right side of the person */
var SITES = [{"v":"front","n":"rectus|femoris","a":[-0.125,1.02],"b":[-0.119,0.56],"f":0.5,"t":"half way from the front of the hip bone to the top of the kneecap"},{"v":"front","n":"vastus|lateralis","a":[-0.125,1.02],"b":[-0.15,0.535],"f":0.667,"t":"two thirds of the way from the front of the hip bone to the outer side of the kneecap"},{"v":"front","n":"vastus|medialis","a":[-0.125,1.02],"b":[-0.082,0.5],"f":0.8,"t":"at 80 % of the line from the front of the hip bone to the inner side of the knee"},{"v":"front","n":"tibialis|anterior","a":[-0.15,0.47],"b":[-0.09,0.085],"f":0.333,"t":"one third of the way from the head of the fibula to the inner ankle"},{"v":"front","n":"biceps|brachii","a":[-0.2,1.41],"b":[-0.276,1.15],"f":0.667,"t":"one third of the way up from the elbow crease to the shoulder"},{"v":"back","n":"triceps|long head","a":[0.215,1.41],"b":[0.283,1.15],"f":0.5,"t":"half way from the shoulder to the elbow, two fingers to the inside","o":[-0.022,0]},{"v":"back","n":"gluteus|maximus","a":[0.018,0.99],"b":[0.165,0.9],"f":0.5,"t":"half way from the sacrum to the greater trochanter"},{"v":"back","n":"biceps|femoris","a":[0.072,0.87],"b":[0.15,0.49],"f":0.5,"t":"half way from the sitting bone to the outer side of the knee"},{"v":"back","n":"gastrocnemius|medial","a":[0.092,0.5],"b":[0.1,0.09],"f":0.27,"t":"on the thickest part of the inner calf","o":[-0.008,0]},{"v":"back","n":"soleus","a":[0.08,0.53],"b":[0.092,0.085],"f":0.667,"t":"two thirds of the way from the inner side of the knee to the inner ankle"}];
D.register('sites', function (node) {
  var b = fig(node, 660, 580, 430, 560, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, i = still() ? 1 : Math.floor(s / 2.2) % SITES.length, q = SITES[i], S = (H - (p ? 86 : 12)) / 1.90, HB = H - (p ? 78 : 4); ax.clear(); ['front', 'back'].forEach(function (n, k) { var cx = W * (p ? (k ? .62 : .22) : (k ? .59 : .215)), m = PM[n], on_ = q.v === n; { c.save(); c.globalAlpha = on_ ? 1 : .35; c.imageSmoothingQuality = 'high'; pblit(c, n, 0, cx + m.x0 * S, HB - m.z1 * S - .03 * S, m.w / m.s * S, m.h / m.s * S); c.restore(); } var P = function (a) { return [cx + a[0] * S, HB - a[1] * S - .03 * S]; }; SITES.forEach(function (z, j) { if (z.v !== n) return; var A = P(z.a), B = P(z.b), o = z.o || [0, 0], M_ = P([z.a[0] + (z.b[0] - z.a[0]) * z.f + o[0], z.a[1] + (z.b[1] - z.a[1]) * z.f + o[1]]), h = j === i; if (h) { line(c, [A, B], '#f59e0b', p ? 2.6 : 3.4, [7, 5]); dot(c, A[0], A[1], p ? 3.5 : 5, '#f59e0b'); dot(c, B[0], B[1], p ? 3.5 : 5, '#f59e0b'); } duo(c, M_[0], M_[1], h ? (p ? 5 : 7) : 4, h ? (p ? 4 : 5.5) : 3, Math.atan2(B[1] - A[1], B[0] - A[0]), K, Q); }); });
    var tx = W - 8; q.n.split('|').forEach(function (t, j) { label(c, t, tx, (p ? 26 : 34) + j * (p ? 22 : 28), { size: sz + 3, align: 'right', color: Q.m, plate: true }); }); txt3(c, q.t, p ? 14 : W - 158, p ? H - 48 : 118, p ? W - 28 : 150, { size: p ? 16 : 17, color: K.MUT });
  }, 2.5);
});
function txt3(c, s, x, y, w, o) { return txt(c, s, x, y, w, o); }
D.register('skin', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, u = still() ? .3 : .5 - .5 * Math.cos(s * .9), fat = (p ? 16 : 20) + u * (p ? 66 : 92), y = p ? 62 : 70, h = p ? 210 : 260; ax.clear(); var t = tissue(c, 8, y, W - 16, h, fat, K), m = W * .42; [-1, 1].forEach(function (d) { pad1(c, m + d * (p ? 18 : 26), y, p ? 10 : 14, d < 0 ? Q.a : Q.b); }); label(c, 'electrodes', m, y - (p ? 32 : 40), { size: sz - 1, align: 'center' }); label(c, 'skin', W - 18, y - 12, { size: sz - 2, align: 'right', color: K.MUT }); if (fat > 26) label(c, 'subcutaneous fat', W - 20, t.f + fat / 2, { size: sz - 1, align: 'right', color: light() ? '#5c4a10' : '#fff' }); label(c, 'muscle', W - 20, y + h - 18, { size: sz, align: 'right', color: '#fff' }); var src = [m, t.m + (p ? 24 : 32)]; c.save(); c.beginPath(); c.rect(8, y, W - 16, h); c.clip(); for (var i = 0; i < 5; i++) ring(c, src[0], src[1], (((s * .5 + i / 5) % 1) * (p ? 130 : 190)), 'rgba(251,191,36,' + (.7 - .13 * i) + ')', 2.5); c.restore(); sphere(c, src[0], src[1], p ? 9 : 12, '#fbbf24');
    var raw = once('sk', function () { return emgOf(function () { return .4; }, .5, 41); }), lv = Math.round(u * 8), fl = once('sk' + lv, function () { return lowpass(raw, FS, 330 - lv * 32, true); }), k = 1 / Math.pow(1 + u * 1.1, 1.6), Y0 = y + h + (p ? 42 : 50), hh = H - Y0 - 8; label(c, u < .35 ? 'little tissue: large and sharp' : u > .65 ? 'more tissue: smaller and smoother' : 'the tissue is a filter', 12, Y0 - (p ? 16 : 20), { size: sz, color: Q.o }); screen(c, 8, Y0, W - 16, hh, K); wave(c, fl, FS, 0, .5, 16, W - 16, Y0 + hh / 2, hh * .45 * k / peakOf(raw), Q.o, 2);
  }, 1);
});

/* ============================================================
   PROCESSING: two seconds of a real recording (vastus lateralis, cycling)
   ============================================================ */
var RC = (function () { var o = null; return function () { if (o) return o; var y = Float64Array.from((EMG.chain || {}).uv || [0, 0]), fs = (EMG.chain || {}).fs || 2148; var bp = bandpass(y, fs, 20, 450), r = rectify(bp); o = { fs: fs, T: y.length / fs, raw: y, bp: bp, r: r, pk: peakOf(bp), pr: peakOf(y) }; return o; }; })();
function envOf(fc, zero) { return once('en' + fc.toFixed(1) + (zero === false ? 'x' : ''), function () { var R = RC(); return lowpass(R.r, R.fs, fc, zero); }); }
function forceOf(emd, td) { return once('fo' + emd + '|' + td, function () { var R = RC(), e = envOf(6), m = peakOf(e), n = e.length, a = new Float64Array(n), v = 0, i, sh = Math.round(emd / 1000 * R.fs), base = 1e9; for (i = 0; i < n; i++) base = Math.min(base, e[i]); for (i = 0; i < n; i++) { var x = i - sh >= 0 ? Math.max(0, (e[i - sh] - base) / (m - base)) : 0, t = (x >= v ? 10 : td) / 1000; v = x + (v - x) * Math.exp(-1 / R.fs / t); a[i] = v; } var q = peakOf(a); for (i = 0; i < n; i++) a[i] /= q; return a; }); }
function timeline(c, X, y, T, K, sz, nm) { [0, .5, 1, 1.5, 2].forEach(function (t) { if (t <= T + .01) label(c, fmt(t, 1), X(t), y, { size: sz, align: t ? t > 1.9 ? 'right' : 'center' : 'left', color: K.MUT }); }); }
D.register('proc', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, N = [['timing', 'when is the muscle on?'], ['force', 'how large is the signal?'], ['fatigue', 'how does it change over minutes?']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), k = still() ? 1 : Math.floor(s / 3.6) % 3, u = still() ? 1 : Math.min(1, (s % 3.6) / 2.4), y0 = p ? 90 : 104, h = p ? 260 : 320, e = envOf(4), pe = peakOf(e), X = function (t) { return 16 + (W - 32) * t / R.T; }, i; ax.clear(); N.forEach(function (n, i) { var x = W * (i + .5) / 3, on_ = i === k; c.save(); c.fillStyle = on_ ? K.ACC : tint(ink3(), .16); c.beginPath(); c.roundRect(x - (p ? 58 : 84), 6, p ? 116 : 168, p ? 34 : 42, 21); c.fill(); c.restore(); label(c, n[0], x, p ? 23 : 28, { size: sz + 1, align: 'center', color: on_ ? '#fff' : K.INK }); }); label(c, N[k][1], W / 2, y0 - (p ? 20 : 26), { size: sz + 1, align: 'center', color: K.ACC }); screen(c, 6, y0, W - 12, h, K); var yc = y0 + h * .5, sc = h * .45 / R.pk, on = false, st = 0; if (k === 0) for (i = 0; i <= 400; i++) { var t = R.T * i / 400, o_ = e[Math.min(e.length - 1, Math.floor(t * R.fs))] > pe * .22 && i < 400; if (o_ && !on) { st = t; on = true; } if (!o_ && on) { on = false; if (t < u * R.T + .05 || still()) { c.fillStyle = tint(K.ORG, .26); c.fillRect(X(st), y0 + 4, X(t) - X(st), h - 8); } } }
    wave(c, k === 2 ? once('late', function () { var L = EMG.chain.late ? Float64Array.from(EMG.chain.late.uv) : R.raw; return bandpass(L, R.fs, 20, 450); }) : R.bp, R.fs, 0, R.T, 16, W - 16, yc, sc, Q.a, 1.3, k === 2 ? 9 : u * R.T); if (k === 1) wave(c, e, R.fs, 0, R.T, 16, W - 16, yc, h * .42 / pe, K.ACC, 5, u * R.T); if (k === 2) label(c, 'the same muscle, half a minute later', 18, y0 + 20, { size: sz - 2, color: K.MUT, plate: true }); timeline(c, X, y0 + h + (p ? 18 : 22), R.T, K, p ? 14 : 17); label(c, 'time (s)', W / 2, H - (p ? 40 : 54), { size: sz - 2, align: 'center', color: K.MUT }); label(c, 'vastus lateralis during cycling, measured', W / 2, H - (p ? 14 : 20), { size: p ? 14 : 17, align: 'center', color: K.MUT });
  }, 3);
});
D.register('onset', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), e = envOf(12), o = once('ons', function () { var i, a = Math.floor(.4 * R.fs), n = Math.floor(.09 * R.fs), best = 1e9, bi = 0, j; for (i = 0; i + n < e.length; i += 40) { var m = 0; for (j = 0; j < n; j++) m += e[i + j]; if (m < best) { best = m; bi = i; } } var mu = best / n, sd = 0; for (j = 0; j < n; j++) sd += Math.pow(R.r[bi + j] - mu, 2); sd = Math.sqrt(sd / n); var th = mu + 3 * sd, L = [], on = -1; for (i = 0; i < e.length; i++) { if (e[i] > th && on < 0) on = i; if (e[i] <= th && on >= 0) { if (i - on > .1 * R.fs) L.push([on / R.fs, i / R.fs]); on = -1; } } return { th: th, L: L }; }), B = o.L.filter(function (q) { return q[0] > .05; })[0] || [.7, 1.1], t0 = Math.max(0, B[0] - .22), t1 = Math.min(R.T, B[1] + .22), t = still() ? t1 : t0 + (t1 - t0) * Math.min(1, (s % 5.6) / 3.6), X = function (v) { return 16 + (W - 32) * (v - t0) / (t1 - t0); }, y0 = p ? 54 : 62, h = p ? 270 : 330, yc = y0 + h / 2, sc = h * .45 / R.pk; ax.clear(); screen(c, 6, y0, W - 12, h, K); if (t > B[0]) { c.fillStyle = tint(K.ORG, .16); c.fillRect(X(B[0]), y0 + 3, X(Math.min(t, B[1])) - X(B[0]), h - 6); } wave(c, R.bp, R.fs, t0, t1, 16, W - 16, yc, sc, Q.a, 1.5, t); [[B[0], 'onset'], [B[1], 'offset']].forEach(function (q) { if (t < q[0]) return; line(c, [[X(q[0]), y0 - 6], [X(q[0]), y0 + h + 34]], K.ACC, 3); label(c, q[1], X(q[0]), y0 - (p ? 20 : 24), { size: sz + 2, align: 'center', color: K.ACC }); }); if (t > B[1]) { var yd = y0 + h + 28; span(c, X(B[0]), yd, X(B[1]), yd, K.INK); label(c, 'duration ' + d0((B[1] - B[0]) * 1000) + ' ms', (X(B[0]) + X(B[1])) / 2, yd + (p ? 22 : 28), { size: sz + 2, align: 'center' }); } line(c, [[16, yc - o.th * sc], [W - 16, yc - o.th * sc]], Q.o, 2, [6, 5]); label(c, 'threshold: baseline + 3 SD, on the smoothed signal', W / 2, H - (p ? 14 : 20), { size: p ? 14 : 17, align: 'center', color: Q.o });
  }, 5);
});
D.register('fwr', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), z = still() ? 4 : s % 6, u = ease((z - 1.4) / 1) * (1 - ease((z - 5.4) / .5)), h = (H - (p ? 70 : 84)) / 2, i0 = Math.floor(.10 * R.fs), n = Math.floor(.5 * R.fs), sg = once('fw', function () { return R.bp.slice(i0, i0 + n); }); ax.clear(); [0, 1].forEach(function (k) { var y0 = (p ? 30 : 36) + k * (h + (p ? 38 : 46)), yc = y0 + h * .55, A = h * .40, f = function (x) { var v = k ? sg[Math.min(n - 1, Math.floor(x * n))] / peakOf(sg) : Math.sin(x * TAU * 2.5); return v < 0 ? v * (1 - 2 * u) : v; }, m = 0, i, X = function (x) { return 16 + (W - 32) * x; }; for (i = 0; i < 1000; i++) m += f((i + .5) / 1000) / 1000; if (!k) m = u * 2 / Math.PI * 1; screen(c, 6, y0, W - 12, h, K); if (!k) { c.save(); c.fillStyle = tint(Q.o, .28); c.beginPath(); c.moveTo(X(0), yc); for (i = 0; i <= 200; i++) c.lineTo(X(i / 200), yc - f(i / 200) * A); c.lineTo(X(1), yc); c.fill(); c.restore(); } line(c, [[X(0), yc], [X(1), yc]], K.MUT, 1.4); if (k) { var y2 = new Float64Array(n); for (i = 0; i < n; i++) y2[i] = f(i / n); wave(c, y2, R.fs, 0, n / R.fs, X(0), X(1), yc, A, Q.a, 1.6); } else fnline(c, f, 0, 1, X, function (v) { return yc - v * A; }, Q.o, 4, 300); line(c, [[X(0), yc - m * A], [X(1), yc - m * A]], K.ACC, 3.5, [9, 6]); label(c, k ? 'EMG' : 'a wave', 12, y0 - (p ? 13 : 16), { size: sz, color: k ? Q.a : Q.o }); label(c, u > .5 ? 'rectified: average above 0' : 'raw: average = 0', W - 12, y0 - (p ? 13 : 16), { size: sz, align: 'right', color: K.ACC }); });
  }, 4);
});
D.register('chain', function (node) {
  var b = fig(node, 1180, 540, 430, 690), ax = b.ax, fc = 4;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, R = RC(), t = still() ? R.T : Math.min(R.T, (s % 7) / 5.6 * R.T), e = envOf(fc), x0 = p ? 10 : 250, x1 = W - 10, rh = (H - 30) / 4, X = function (v) { return x0 + 8 + (x1 - x0 - 16) * v / R.T; }, i; ax.clear(); [['1  raw EMG', 'as it was recorded', ink3()], ['2  band-pass', '20 to 450 Hz', Q.a], ['3  rectify', 'the absolute value', Q.v], ['4  low-pass', 'the linear envelope', K.ACC]].forEach(function (r, k) { var y = 4 + k * rh, yb = p ? y + 26 : y, h = rh - (p ? 34 : 12), up = k > 1, yc = up ? yb + h - 8 : yb + h / 2, sc = up ? (h - 16) / R.pk : h * .46 / Math.max(R.pk, R.pr); label(c, r[0], p ? 10 : 10, p ? y + 12 : y + h * .36, { size: sz + (p ? 1 : 4), color: r[2] }); label(c, r[1], p ? x1 : 10, p ? y + 12 : y + h * .36 + 30, { size: p ? 14 : 16, align: p ? 'right' : 'left', color: K.MUT }); screen(c, x0, yb, x1 - x0, h, K); wave(c, [R.raw, R.bp, R.r, R.r][k], R.fs, 0, R.T, X(0), X(R.T), yc, sc, k === 3 ? tint(Q.v, .32) : r[2], 1.3, t); if (k === 3) wave(c, e, R.fs, 0, R.T, X(0), X(R.T), yc, sc * 2.2, K.ACC, 4.5, t); }); if (!still() && t < R.T) line(c, [[X(t), 4], [X(t), H - 28]], K.INK, 1.6); timeline(c, X, H - 12, R.T, K, p ? 14 : 16);
  }, 7);
  slider(b.ctl, 'Low-pass cut-off', 1, 20, .5, 4, function (v) { return fmt(v, 1) + ' Hz'; }, function (v) { fc = v; if (node._draw) node._draw(); });
});
D.register('rmsw', function (node) {
  var b = fig(node, 660, 480, 430, 420), ax = b.ax, win = 100;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), m = once('rw' + win, function () { return movingRMS(R.bp, R.fs, win); }), T = 1.25, t = still() ? .84 : .05 + (T - .1) * Math.min(1, (s % 6.4) / 5.6), X = function (v) { return 14 + (W - 28) * v / T; }, y0 = p ? 40 : 46, h = p ? 130 : 150, yc = y0 + h / 2, sc = h * .45 / R.pk, Y1 = y0 + h + (p ? 44 : 54), h2 = H - Y1 - 26, pm = peakOf(m) * 1.1; ax.clear(); label(c, 'EMG', 12, y0 - 18, { size: sz, color: Q.a }); screen(c, 6, y0, W - 12, h, K); c.fillStyle = tint(K.ORG, .30); c.fillRect(X(t - win / 2000), y0, X(win / 1000) - X(0), h); wave(c, R.bp, R.fs, 0, T, 14, W - 14, yc, sc, Q.a, 1.4); label(c, 'T = ' + d0(win) + ' ms', Math.min(W - 60, Math.max(p ? 118 : 130, X(t))), y0 - 18, { size: sz, align: 'center', color: K.ORG }); label(c, 'RMS', 12, Y1 - 18, { size: sz, color: K.ACC }); screen(c, 6, Y1, W - 12, h2, K); wave(c, m, R.fs, 0, T, 14, W - 14, Y1 + h2 - 8, (h2 - 18) / pm, K.ACC, 4.5, t); var v = m[Math.min(m.length - 1, Math.floor(t * R.fs))]; dot(c, X(t), Y1 + h2 - 8 - v * (h2 - 18) / pm, p ? 6 : 8, K.ACC); line(c, [[X(t), y0 + h], [X(t), Y1 + h2 - 8 - v * (h2 - 18) / pm]], K.MUT, 1.5, [5, 4]); label(c, d0(v) + ' µV', W - 14, Y1 - 18, { size: sz + 1, align: 'right', color: K.ACC }); label(c, 'time', W - 12, H - 11, { size: p ? 14 : 16, align: 'right', color: K.MUT });
  }, 4);
  slider(b.ctl, 'Window T', 20, 300, 10, 100, function (v) { return d0(v) + ' ms'; }, function (v) { win = v; if (node._draw) node._draw(); });
});
D.register('lenv', function (node) {
  var b = fig(node, 660, 480, 430, 420), ax = b.ax, fc = 3;
  function draw() { var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), e = envOf(fc), f1 = envOf(fc, false), y0 = p ? 50 : 60, h = H - y0 - 30, X = function (v) { return 14 + (W - 28) * v / R.T; }; ax.clear(); screen(c, 6, y0, W - 12, h, K); wave(c, R.r, R.fs, 0, R.T, 14, W - 14, y0 + h - 8, (h - 18) / R.pk, tint(Q.v, .34), 1.3); c.save(); c.setLineDash([9, 7]); wave(c, f1, R.fs, 0, R.T, 14, W - 14, y0 + h - 8, (h - 18) / R.pk * 2.4, K.MUT, 2.6); c.restore(); wave(c, e, R.fs, 0, R.T, 14, W - 14, y0 + h - 8, (h - 18) / R.pk * 2.4, K.ACC, 5); label(c, 'Butterworth 2nd order, cut-off = ' + fmt(fc, 1) + ' Hz', 12, p ? 14 : 18, { size: sz + 1, color: K.ACC }); label(c, 'dashed: filtered in one direction only, late', 12, p ? 36 : 43, { size: p ? 14 : 17, color: K.MUT }); timeline(c, X, H - 13, R.T, K, p ? 14 : 16); }
  selfslide(node, b.ctl, 'Cut-off', 100, 20, function (v) { return fmt(1 + v / 10, 1) + ' Hz'; }, function (v) { fc = Math.round(10 + v) / 10; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .6 + .93); }); node._draw = draw; draw();
});

/* ============================================================
   A MEASURED STRIDE. The body walks the way the markers of this person moved
   ============================================================ */
var GW = window.GAIT14 || { subs: [] }, GN = ['s16', 's15'], GPH = [[2, 'initial contact'], [12, 'loading response'], [31, 'midstance'], [50, 'terminal stance'], [62, 'preswing'], [75, 'initial swing'], [87, 'midswing'], [101, 'terminal swing']];
function gch(k, m) { return once('g' + k + m, function () { return GW.subs[k].ch.map(function (h) { var bp = bandpass(Float64Array.from(h.uv), GW.subs[k].fs, 20, 400); if (m === 'raw') return Float64Array.from(h.uv); var r = rectify(bp); return m === 'rect' ? r : lowpass(r, GW.subs[k].fs, 6, true, 2); }); }); }
function gflat(k, i) { return once('gf' + k + i, function () { var e = gch(k, 'env')[i], a = Array.prototype.slice.call(e).sort(function (x, y) { return x - y; }); return a[a.length - 1] / (a[a.length >> 1] || 1e-9) < 2.5; }); }
function walker(c, k, u, x, gy, S) { var n = GN[k], m = PM[n]; if (!m) return; who(c, n, u, x, gy, S); }
D.register('pattern', function (node) {
  var b = fig(node, 1180, 430, 430, 700, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? .15 : (s / 3.6) % 1, S = p ? 128 : 208, gy = p ? 236 : 372, x = p ? W / 2 : 172, ph = GPH.filter(function (q) { return u * 100 < q[0]; })[0][1], G = GW.subs[0], e = gch(0, 'env'), L = [0, 1, 2, 3, 4].filter(function (i) { return !gflat(0, i); }); ax.clear(); ground(c, p ? 60 : 12, p ? W - 60 : 340, gy, K); walker(c, 0, u, x, gy, S); label(c, ph, x, gy + (p ? 32 : 38), { size: sz + 3, align: 'center', color: K.ACC });
    var x0 = p ? 10 : 560, x1 = W - 12, y0 = p ? 300 : 34, rh = (H - y0 - 34) / L.length, X = function (v) { return x0 + (x1 - x0) * v; }, to = .588; c.fillStyle = tint(Q.a, .09); c.fillRect(X(0), y0 - 4, X(to) - X(0), rh * L.length + 4); label(c, 'stance', X(to / 2), y0 - 16, { size: sz - 2, align: 'center', color: Q.a }); label(c, 'swing', X((1 + to) / 2), y0 - 16, { size: sz - 2, align: 'center', color: K.MUT }); L.forEach(function (i, n) { var y = y0 + rh * (n + 1) - 6, pk = peakOf(e[i]), N = e[i].length; label(c, G.ch[i].n, p ? x0 + 2 : x0 - 14, p ? y - rh + 18 : y - rh * .35, { size: sz, align: p ? 'left' : 'right' }); c.save(); c.fillStyle = tint(Q.m, .35); c.strokeStyle = Q.m; c.lineWidth = 3; c.beginPath(); c.moveTo(X(0), y); for (var j = 0; j <= 200; j++) c.lineTo(X(j / 200), y - e[i][Math.min(N - 1, Math.floor(j / 200 * N))] / pk * rh * (p ? .62 : .74)); c.lineTo(X(1), y); c.fill(); c.stroke(); c.restore(); var v = e[i][Math.min(N - 1, Math.floor(u * N))] / pk; dot(c, X(u), y - v * rh * (p ? .62 : .74), p ? 5 : 7, K.ACC); }); line(c, [[X(u), y0 - 4], [X(u), H - 36]], K.ACC, 2); [0, .2, .4, .6, .8, 1].forEach(function (v) { label(c, d0(v * 100) + (v === 1 ? ' %' : ''), X(v), H - 16, { size: p ? 14 : 16, align: v ? v === 1 ? 'right' : 'center' : 'left', color: K.MUT }); });
  }, 1);
});
D.register('gait', function (node) {
  var b = fig(node, 1180, 500, 430, 740), ax = b.ax, k = 0, m = 'raw';
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, u = still() ? .13 : (s / 4.4) % 1, S = p ? 122 : 230, gy = p ? 226 : 420, x = p ? W / 2 : 180, G = GW.subs[k], d = gch(k, m), e = gch(k, 'env'), to = [.588, .561][k], ph = GPH.filter(function (q) { return u * 100 < q[0]; })[0][1]; ax.clear(); ground(c, p ? 60 : 12, p ? W - 60 : 350, gy, K); walker(c, k, u, x, gy, S); label(c, ph, x, gy + (p ? 30 : 38), { size: sz + 3, align: 'center', color: K.ACC }); if (!p) label(c, 'right leg, ' + fmt(G.speed, 2) + ' m/s', x, gy + 66, { size: 17, align: 'center', color: K.MUT }); var x0 = p ? 10 : 590, x1 = W - 12, y0 = p ? 282 : 28, rh = (H - y0 - 30) / 5, X = function (v) { return x0 + (x1 - x0) * v; }; c.fillStyle = tint(Q.a, .09); c.fillRect(X(0), y0 - 4, X(to) - X(0), rh * 5 + 4); label(c, 'stance', X(to / 2), y0 - 14, { size: sz - 2, align: 'center', color: Q.a }); label(c, 'swing', X((1 + to) / 2), y0 - 14, { size: sz - 2, align: 'center', color: K.MUT }); G.ch.forEach(function (h, i) { var y = y0 + rh * i, fl = gflat(k, i), T = h.uv.length / G.fs, yc = m === 'raw' ? y + rh * (p ? .62 : .5) : y + rh - 6, pk = peakOf(m === 'raw' ? d[i] : gch(k, 'rect')[i]), sc = (m === 'raw' ? rh * (p ? .32 : .44) : rh * (p ? .66 : .84)) / pk; label(c, h.n, p ? x0 + 2 : x0 - 14, p ? y + 12 : y + rh * .42, { size: sz, align: p ? 'left' : 'right', color: fl ? K.MUT : K.INK }); if (fl) label(c, 'poor recording', p ? x1 : x0 - 14, p ? y + 12 : y + rh * .42 + 22, { size: p ? 14 : 15, align: 'right', color: K.MUT }); if (m === 'env') { wave(c, gch(k, 'rect')[i], G.fs, 0, T, x0, x1, yc, sc, tint(Q.a, .28), 1.2); wave(c, d[i], G.fs, 0, T, x0, x1, yc, sc * 1.8, K.ACC, 4); } else wave(c, d[i], G.fs, 0, T, x0, x1, yc, sc, fl ? tint(ink3(), .8) : m === 'raw' ? Q.a : Q.v, 1.4); }); line(c, [[X(u), y0 - 4], [X(u), H - 30]], K.INK, 2.4); [0, .2, .4, .6, .8, 1].forEach(function (v) { label(c, d0(v * 100) + (v === 1 ? ' %' : ''), X(v), H - 14, { size: p ? 14 : 16, align: v ? v === 1 ? 'right' : 'center' : 'left', color: K.MUT }); });
  }, .6);
  var row = ctlRow(b.ctl); keepOut(seg(row, [['raw', 'Raw'], ['rect', 'Rectified'], ['env', 'Envelope']], 'raw', function (v) { m = v; if (node._draw) node._draw(); })); keepOut(seg(row, [['0', 'Person 1'], ['1', 'Person 2']], '0', function (v) { k = +v; if (node._draw) node._draw(); }));
});

/* ============================================================
   EMG AND FORCE
   ============================================================ */
D.register('hand', function (node) {
  var b = fig(node, 660, 560, 430, 570, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, f = still() ? 80 : bend(s); ax.clear(); var S = p ? 540 : 700, q = arm(c, f, W * (p ? .20 : .19), H * (p ? .39 : .47), S), a = f * DEG + .04, n = [Math.cos(a) * .98, -Math.sin(a)], r = q.g.r, F = r / .052, L = (p ? 92 : 128) * F, dv = [Math.sin(a), Math.cos(a)]; line(c, [q.O, q.I], Q.a, p ? 2.4 : 3.2, [9, 6]); line(c, [q.e, q.foot], '#f59e0b', p ? 5 : 8); dot(c, q.e[0], q.e[1], p ? 6 : 9, K.INK); arrow(c, q.h[0], q.h[1], q.h[0] + n[0] * L, q.h[1] + n[1] * L, { color: K.ACC, width: p ? 8 : 12 }); label(c, 'F', q.h[0] + n[0] * (L + 20), q.h[1] + n[1] * (L + 20), { size: sz + 6, align: 'center', color: K.ACC }); var o = p ? 26 : 38; span(c, q.e[0] - n[0] * o, q.e[1] - n[1] * o, q.h[0] - n[0] * o, q.h[1] - n[1] * o, K.MUT); label(c, 'd', (q.e[0] + q.h[0]) / 2 - n[0] * (o + 16), (q.e[1] + q.h[1]) / 2 - n[1] * (o + 16), { size: sz + 2, align: 'center', color: K.MUT }); label(c, 'r', q.foot[0] + (p ? 12 : 16), q.foot[1] - 14, { size: sz + 2, color: K.ORG });
    var X = p ? 14 : 372, w = W - X - 8, y = p ? 458 : 408; [['EMG', 1, Q.o], ['F', F, K.ACC]].forEach(function (r, i) { var yy = y + i * (p ? 62 : 72); label(c, r[0], X, yy, { size: sz + 1, color: r[2] }); if (!i) label(c, 'the same all the time', W - 8, yy, { size: p ? 14 : 17, align: 'right', color: K.MUT }); else label(c, d0(F * 100) + ' %', W - 8, yy, { size: sz + 1, align: 'right' }); c.fillStyle = tint(r[2], .14); c.fillRect(X, yy + 13, w, p ? 18 : 22); c.fillStyle = r[2]; c.fillRect(X, yy + 13, w * Math.min(1, r[1]), p ? 18 : 22); });
  }, 1);
});
D.register('delay', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax, A = .20, B = .60, D1 = .040, D2 = .085;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, T = 1, t = still() ? 1 : Math.min(1, (s % 6) / 4.8), sg = once('dl', function () { return emgOf(function (v) { return v > A && v < B ? .10 + .5 * Math.sin((v - A) / (B - A) * Math.PI) : .003; }, T, 3); }), F = function (v) { var a = A + D1, e = B + D2, m = .5; return v < a || v > e + .10 ? 0 : v < m ? ease((v - a) / (m - a)) : 1 - ease((v - m) / (e + .10 - m)); }, X = function (v) { return 14 + (W - 28) * v; }, y1 = p ? 190 : 232, y2 = p ? 330 : 400; ax.clear(); label(c, 'muscle force', 14, 66, { size: sz, color: K.ACC }); label(c, 'EMG', 14, y2 - (p ? 74 : 92), { size: sz, color: Q.o }); [[A, D1], [B, D2]].forEach(function (e) { if (t < e[0] && !still()) return; c.fillStyle = tint(K.ORG, .32); c.fillRect(X(e[0]), 46, X(e[1]) - X(0), y2 + (p ? 34 : 44) - 46); label(c, 'EMD', X(e[0] + e[1] / 2), 32, { size: sz, align: 'center', color: K.ORG }); }); line(c, [[14, y1], [W - 14, y1]], K.INK, 1.8); fnline(c, F, 0, t, X, function (v) { return y1 - v * (p ? 120 : 150); }, K.ACC, 5, 300); line(c, [[14, y2], [W - 14, y2]], K.GRID, 1.2); wave(c, sg, FS, 0, T, 14, W - 14, y2, (p ? 52 : 66) / peakOf(sg), Q.o, 1.6, t); var yd = y2 + (p ? 54 : 68); span(c, X(A), yd, X(B), yd, K.INK); label(c, '400 ms of EMG', (X(A) + X(B)) / 2, yd + (p ? 20 : 26), { size: sz, align: 'center' }); label(c, 'the EMG starts first and stops first', W / 2, H - 14, { size: p ? 14 : 18, align: 'center', color: K.MUT });
  }, 5);
});
D.register('emd', function (node) {
  var b = fig(node, 1180, 440, 430, 520), ax = b.ax, em = 30, td = 40;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, R = RC(), e = envOf(6), F = forceOf(em, td), pe = peakOf(e), mn = 1e9, i, t = still() ? R.T : Math.min(R.T, (s % 7) / 5.6 * R.T), y0 = p ? 76 : 56, y1 = H - 36, X = function (v) { return 14 + (W - 28) * v / R.T; }; for (i = 0; i < e.length; i++) mn = Math.min(mn, e[i]); var en = once('emn', function () { return e.map(function (v) { return (v - mn) / (pe - mn); }); }), h = y1 - y0 - 8; ax.clear(); screen(c, 6, y0 - 8, W - 12, y1 - y0 + 8, K); wave(c, en, R.fs, 0, R.T, 14, W - 14, y1, h * .96, Q.o, 4.5, t); wave(c, F, R.fs, 0, R.T, 14, W - 14, y1, h * .96, K.ACC, 4.5, t); label(c, 'EMG envelope, measured', 14, p ? 16 : 24, { size: sz, color: Q.o }); label(c, 'muscle force, from the model', p ? 14 : 330, p ? 42 : 24, { size: sz, color: K.ACC }); var on = function (a) { for (var i = Math.floor(.06 * R.fs), k = false; i < a.length; i++) { if (a[i] < .3) k = true; if (k && a[i] > .5) return i / R.fs; } return 0; }, of = function (a, from) { for (var i = Math.floor(from * R.fs), k = false; i < a.length; i++) { if (a[i] > .8) k = true; if (k && a[i] < .5) return i / R.fs; } return 0; }, a = on(en), f = on(F), a2 = of(en, a), f2 = of(F, f), ym = y1 - h * .48; [[a, f], [a2, f2]].forEach(function (q, n) { if (t < q[1] && !still()) return; line(c, [[X(q[0]), ym], [X(q[1]), ym]], K.ORG, p ? 6 : 8); label(c, d0((q[1] - q[0]) * 1000) + ' ms', n ? X(q[1]) + 10 : X(q[0]) - 10, ym, { size: sz + 3, align: n ? 'left' : 'right', color: K.ORG, plate: true }); }); timeline(c, X, H - 14, R.T, K, p ? 14 : 16); if (!p) label(c, 'time (s)', W / 2 + 80, H - 14, { size: 16, align: 'center', color: K.MUT });
  }, 7);
  slider(b.ctl, 'Electromechanical delay', 0, 80, 5, 30, function (v) { return d0(v) + ' ms'; }, function (v) { em = v; if (node._draw) node._draw(); }); slider(b.ctl, 'Time to switch off', 10, 120, 5, 40, function (v) { return d0(v) + ' ms'; }, function (v) { td = v; if (node._draw) node._draw(); });
});
D.register('nonlin', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, k = still() ? 2 : Math.min(2, Math.floor((s % 9) / 2.6)), u = still() ? 1 : Math.min(1, ((s % 9) - k * 2.6) / 1.9), f = [function (x) { return .50 * x + .42 * Math.pow(x, 3.2); }, function (x) { return .74 * x + .55 * Math.pow(x, 2.4); }, function (x) { return .30 + .46 * x + .52 * Math.pow(x, 2.2); }], cl = [Q.o, K.ORG, Q.v], nm = ['isometric, rested', 'isometric, fatigued', 'while the muscle shortens'], xe = [.98, .74, .66]; ax.clear(); part(ax, p ? 34 : 46, p ? 20 : 24, W - 12, H - (p ? 54 : 60), 0, 1, 0, 1.02); ax.frame({ grid: false, xticks: [], yticks: [], xlabel: '' }); label(c, 'Force', W - 14, H - (p ? 34 : 36), { size: sz + 1, align: 'right' }); c.save(); c.translate(p ? 14 : 20, H * .42); c.rotate(-Math.PI / 2); label(c, 'EMG amplitude', 0, 0, { size: sz + 1, align: 'center' }); c.restore(); line(c, [[ax.X(0), ax.Y(0)], [ax.X(.98), ax.Y(.92)]], K.MUT, 2, [7, 6]); label(c, 'dashed: a straight line', ax.X(.30), H - (p ? 34 : 36), { size: p ? 14 : 16, align: 'left', color: K.MUT }); for (var i = 0; i <= k; i++) { var q = i === k ? u : 1; fnline(c, f[i], 0, xe[i] * q, gx(ax), gy_(ax), cl[i], 5.5, 120); if (q > .6) label(c, nm[i], ax.X([.98, .60, .02][i]), ax.Y([.12, .93, .62][i]) + (i === 1 ? -6 : 0), { size: sz, align: i === 0 ? 'right' : i === 1 ? 'right' : 'left', color: cl[i], plate: true }); } if (k < 3) dot(c, ax.X(xe[k] * u), ax.Y(f[k](xe[k] * u)), p ? 7 : 9, cl[k]);
  }, 8);
});
D.register('tired', function (node) {
  var b = fig(node, 660, 570, 430, 490, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, u = still() ? 1 : Math.min(1, (s % 6.6) / 5.2), h = p ? 130 : 150, y0 = p ? 34 : 40, w = (W - 24) / 2, f = function (q, d, a) { return a * (muap((q - 9) / 1000, .009 * d, 1) - muap((q - 9 - 4 * d) / 1000, .009 * d, 1)); }; ax.clear(); [[1, 1, 'before fatigue', Q.a], [1.45, .55, 'after fatigue', K.ACC]].forEach(function (r, i) { var x = 6 + i * (w + 12); label(c, r[2], x + w / 2, y0 - 18, { size: sz, align: 'center', color: r[3] }); screen(c, x, y0, w, h, K); var X = function (q) { return x + 10 + (w - 20) * q / 26; }; if (i) fnline(c, function (q) { return f(q, 1, 1); }, 0, 26, X, function (v) { return y0 + h * .52 - v * h * .30; }, tint(Q.a, .30), 2.5, 200, [6, 5]); fnline(c, function (q) { return f(q, 1 + (r[0] - 1) * u, 1 + (r[1] - 1) * u); }, 0, 26, X, function (v) { return y0 + h * .52 - v * h * .30; }, r[3], 4.5, 200); }); label(c, 'a single MUAP', 8, y0 + h + (p ? 16 : 20), { size: sz - 2, color: K.MUT }); var Y0 = y0 + h + (p ? 58 : 72), hh = p ? 120 : 146, sg = once('td', function () { return emgOf(function (v) { return .16 + .55 * Math.pow(v / 5, 1.3); }, 5, 7); }); label(c, 'surface EMG: grows', 8, Y0 - 16, { size: sz, color: Q.o }); screen(c, 6, Y0, W - 12, hh, K); wave(c, sg, FS, 0, 5, 14, W - 14, Y0 + hh / 2, hh * .46 / peakOf(sg), Q.o, 1.3, u * 5); var yf = Y0 + hh + (p ? 36 : 44); label(c, 'force: held the same', 8, yf - 14, { size: sz, color: K.INK }); line(c, [[14, yf + 6], [14 + (W - 28) * u, yf + 6]], K.INK, 5); label(c, '10 min', W - 12, yf + (p ? 26 : 32), { size: sz - 1, align: 'right', color: K.MUT }); label(c, '0', 12, yf + (p ? 26 : 32), { size: sz - 1, color: K.MUT });
  }, 6);
});
/* conduction velocity and frequency: the same firing times, a slower wave */
var TRN = (function () { var r = rnd0(20261006), o = [], k, t; for (k = 0; k < 30; k++) { var i = 1 / (14 + 10 * r()), a = .5 + r(), L = []; for (t = r() * i; t < .5; t += i * (.8 + .4 * r())) L.push(t); o.push({ a: a * (k % 2 ? 1 : -1), L: L }); } return o; })();
function slow(cv) { return once('cv' + cv.toFixed(2), function () { var y = new Float64Array(1000); TRN.forEach(function (u) { u.L.forEach(function (t) { addTo(y, Math.round(t * FS), .036 / cv, u.a); }); }); return y; }); }
function mfOf(cv) { return once('mf' + cv.toFixed(2), function () { return medianFreq(slow(cv), FS, 10, 500); }); }
function specD(c, y, x0, y0, w, h, K, col, mf, p, top) { var L = spec(y, FS, 400, 40), bw = w / 40; L.forEach(function (v, i) { var hh = Math.min(h - 4, v / top * h); c.fillStyle = tint(col, .75); c.fillRect(x0 + i * bw, y0 + h - hh, bw * .84, hh); }); line(c, [[x0, y0 + h], [x0 + w, y0 + h]], K.INK, 2); var X = x0 + w * mf / 400; line(c, [[X, y0], [X, y0 + h]], K.ACC, 3); return X; }
D.register('spec3', function (node) {
  var b = fig(node, 660, 570, 430, 490, false), ax = b.ax, CV = [4, 3.2, 2.5], N = ['beginning', 'middle', 'end'];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 19, n = still() ? 3 : Math.min(3, 1 + Math.floor((s % 7) / 1.8)), w = (W - 28) / 3, h1 = p ? 74 : 92, h2 = p ? 110 : 134; ax.clear(); CV.forEach(function (v, i) { if (i >= n) return; var x = 6 + i * (w + 8), y = slow(v); label(c, N[i], x + w / 2, p ? 14 : 16, { size: sz + 1, align: 'center' }); screen(c, x, 32, w, h1, K); wave(c, y, FS, .1, .28, x + 6, x + w - 6, 32 + h1 / 2, h1 * .13, Q.o, 1.7); var X = specD(c, y, x + 4, 32 + h1 + (p ? 34 : 40), w - 8, h2, K, Q.v, mfOf(v), p, 14); label(c, d0(mfOf(v)) + ' Hz', Math.min(x + w - 30, X + 4), 32 + h1 + (p ? 20 : 24), { size: sz, align: 'center', color: K.ACC }); }); label(c, 'frequency (0 to 400 Hz)', 8, 32 + h1 + h2 + (p ? 50 : 60), { size: p ? 14 : 16, color: K.MUT }); var y0 = 32 + h1 + h2 + (p ? 92 : 112), y1 = H - (p ? 30 : 36), Y = function (f) { return y1 - (f - 60) / 120 * (y1 - y0); }, XX = function (i) { return 6 + i * (w + 8) + w / 2; }; label(c, 'median frequency', 8, y0 - 12, { size: sz, color: K.ACC }); line(c, [[8, y1], [W - 8, y1]], K.INK, 2); var P = CV.slice(0, n).map(function (v, i) { return [XX(i), Y(mfOf(v))]; }); line(c, P, K.ACC, 4); P.forEach(function (q) { dot(c, q[0], q[1], p ? 7 : 9, K.ACC); }); label(c, 'contraction time', W - 8, H - 14, { size: p ? 14 : 16, align: 'right', color: K.MUT });
  }, 6);
});
D.register('mf', function (node) {
  var b = fig(node, 1180, 480, 430, 740), ax = b.ax, cv = 3.1;
  function draw() { var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, y = slow(cv), mf = mfOf(cv), w = p ? W - 20 : 530, x0 = 10, h1 = p ? 150 : 190, y0 = p ? 34 : 40, f = function (d) { return function (q) { return muap((q - 15) / 1000, d, 1); }; }, X = function (q) { return x0 + 8 + (w - 16) * q / 30; }, Y = function (v) { return y0 + h1 * .62 - v * h1 * .5; }; ax.clear(); label(c, 'one MUAP: ' + fmt(36 / cv, 1) + ' ms wide', x0, 16, { size: sz + 1, color: Q.a }); screen(c, x0, y0, w, h1, K); fnline(c, f(.009), 0, 30, X, Y, K.MUT, 2.4, 200, [7, 5]); fnline(c, f(.036 / cv), 0, 30, X, Y, Q.a, 5, 200); label(c, 'dashed: at 4 m/s', x0 + w - 12, y0 + 18, { size: p ? 14 : 16, align: 'right', color: K.MUT }); var y2 = y0 + h1 + (p ? 34 : 44), h2 = p ? 120 : H - y2 - 12; label(c, 'the surface EMG', x0, y2 - (p ? 14 : 18), { size: sz, color: Q.o }); screen(c, x0, y2, w, h2, K); wave(c, y, FS, 0, .5, x0 + 8, x0 + w - 8, y2 + h2 / 2, h2 * .13, Q.o, 1.8);
    var X0 = p ? 10 : 600, w2 = W - X0 - 14, y3 = p ? y2 + h2 + 42 : 40, h3 = p ? 130 : 210; label(c, 'frequency content', X0, y3 - (p ? 18 : 24), { size: sz, color: Q.v }); var XM = specD(c, y, X0, y3, w2, h3, K, Q.v, mf, p, 14); label(c, 'median ' + d0(mf) + ' Hz', XM + 8, y3 + 12, { size: sz + 1, color: K.ACC, plate: true }); [0, 100, 200, 300, 400].forEach(function (v) { label(c, d0(v) + (v === 400 ? ' Hz' : ''), X0 + w2 * v / 400, y3 + h3 + 16, { size: p ? 14 : 16, align: v ? v === 400 ? 'right' : 'center' : 'left', color: K.MUT }); }); var y4 = y3 + h3 + (p ? 64 : 76), y5 = H - (p ? 34 : 36), A = function (v) { return X0 + 8 + (w2 - 16) * (4 - v) / 1.6; }, B = function (q) { return y5 - (q - 80) / 100 * (y5 - y4); }, L = [], i; for (i = 0; i <= 16; i++) L.push([A(4 - i * .1), B(mfOf(4 - i * .1))]); label(c, 'median frequency', X0, y4 - 18, { size: sz - 1, color: K.ACC }); line(c, [[X0, y5], [X0 + w2, y5]], K.INK, 2); line(c, L, tint(K.ACC, .5), 3.5); dot(c, A(cv), B(mf), p ? 7 : 9, K.ACC); label(c, '4 m/s', X0 + 4, y5 + 17, { size: p ? 14 : 16, color: K.MUT }); label(c, '2.4 m/s', X0 + w2, y5 + 17, { size: p ? 14 : 16, align: 'right', color: K.MUT }); label(c, 'slower', X0 + w2 / 2, y5 + 17, { size: p ? 14 : 16, align: 'center', color: K.MUT }); }
  selfslide(node, b.ctl, 'Conduction velocity', 32, 18, function (v) { return fmt(4 - v * .05, 2) + ' m/s'; }, function (v) { cv = 4 - Math.round(v) * .05; draw(); }, function (q) { return 16 - 16 * Math.cos(q * .6 + 1.7); }); node._draw = draw; draw();
});
function fitl(r, k) { var n = r.length, x = 0, y = 0, a = 0, b = 0, d = 0; r.forEach(function (q) { x += q[0] / n; y += q[k] / n; }); r.forEach(function (q) { a += (q[0] - x) * (q[k] - y); b += (q[0] - x) * (q[0] - x); d += (q[k] - y) * (q[k] - y); }); return { m: a / b, c: y - a / b * x, r: a / Math.sqrt(b * d) }; }
D.register('fatigue', function (node) {
  var R = (EMG.fatigue || { rows: {} }).rows, PS = Object.keys(R), b = fig(node, 1180, 470, 430, 700), ax = b.ax, sel = 0, man = false;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QE(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 19; if (!man && !still()) { var n = Math.floor(s / 3.2) % PS.length; if (n !== sel) { sel = n; if (set) set(PS[n]); } } var r = R[PS[sel]], u = man || still() ? 1 : Math.min(1, (s % 3.2) / 1.6); ax.clear(); [[1, 'median frequency (Hz)', K.ACC, 40, 140], [2, 'amplitude, RMS (µV)', Q.v, 0, 0]].forEach(function (q, i) { var x0 = p ? 46 : 60 + i * 400, x1 = p ? W - 12 : x0 + 320, y0 = p ? 44 + i * 218 : 60, y1 = p ? y0 + 124 : H - 56, v = r.map(function (z) { return z[q[0]]; }), hi = q[4] || Math.ceil(Math.max.apply(null, v) * 1.25 / 20) * 20, lo = q[3], f = fitl(r, q[0]); part(ax, x0, y0, x1, y1, 0, 30, lo, hi); ax.frame({ grid: true, xticks: [0, 10, 20, 30], yticks: [lo, (lo + hi) / 2, hi], yfmt: d0, xlabel: '' }); if (p) xname(ax, 'Time (s)'); else label(c, 'Time (s)', (x0 + x1) / 2, H - 12, { size: 16, align: 'center' }); label(c, q[1], p ? 10 : x0 - 44, y0 - (p ? 22 : 30), { size: sz, color: q[2] }); r.forEach(function (z) { if (z[0] > u * 30) return; c.fillStyle = tint(q[2], .6); c.beginPath(); c.arc(ax.X(z[0]), ax.Y(Math.min(hi, z[q[0]])), p ? 4 : 5.5, 0, 7); c.fill(); }); if (u === 1) { line(c, [[ax.X(0), ax.Y(f.c)], [ax.X(30), ax.Y(f.c + f.m * 30)]], K.INK, 3); label(c, 'r = ' + num(f.r, 2), x1 - 4, y0 - (p ? 22 : 30), { size: sz, align: 'right' }); } });
    var X0 = p ? 46 : 870, X1 = W - 8, y0 = p ? 498 : 60, y1 = p ? H - 34 : H - 56, ym = (y0 + y1) / 2, k = (y1 - y0) / 2 / .75; label(c, 'slope of the frequency (Hz/s)', p ? 10 : X0 - 30, y0 - (p ? 22 : 30), { size: p ? 16 : 18 }); PS.forEach(function (z, i) { var m = fitl(R[z], 1).m, w = (X1 - X0) / PS.length, x = X0 + w * (i + .5); c.fillStyle = tint(m < 0 ? K.ACC : Q.a, i === sel ? 1 : .4); c.fillRect(x - w * .32, Math.min(ym, ym - m * k), w * .64, Math.abs(m * k)); label(c, z.replace('P0', ''), x, y1 + 18, { size: p ? 15 : 17, align: 'center', color: i === sel ? K.INK : K.MUT }); }); line(c, [[X0, ym], [X1, ym]], K.INK, 2); [-.5, 0, .5].forEach(function (v) { label(c, num(v, 1), X0 - 8, ym - v * k, { size: p ? 14 : 15, align: 'right', color: K.MUT }); }); if (!p) label(c, 'person', (X0 + X1) / 2, H - 12, { size: 16, align: 'center' });
  }, 0);
  var row = ctlRow(b.ctl), sg = seg(row, PS.map(function (z) { return [z, 'Person ' + z.replace('P0', '')]; }), PS[0], function (v) { man = true; sel = PS.indexOf(v); if (node._draw) node._draw(); }), set = null; keepOut(sg); (function () { var B = row.querySelectorAll('button'); set = function (z) { Array.prototype.forEach.call(B, function (x, i) { var on = PS[i] === z; x.classList.toggle('on', on); if (x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }; })(); var st = node._start; node._start = function () { man = false; sel = 0; st(); };
});


D.boot();

})();
