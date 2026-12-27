/* ============================================================
   EPHE 341 — General kinematics
   Interactive figures. Needs deck-core.js. No other dependencies.
   Blue: the velocity about the joint. Green: the joint. Red: the sum. Violet:
   the second segment. Measured data: one stride of walking (SUSU youth motion
   dataset). The throw has the numbers of the pitcher problem: 0.58 m, 4.2 rad/s
   and 1.8 m/s. The kick is modelled.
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
var PM = {"walk":{"n":30,"w":344,"h":540,"r":7,"s":300,"x0":-0.5533,"z1":1.7687,"p":[{"com":[0.03,1.005]},{"com":[0.033,1.006]},{"com":[0.034,1.01]},{"com":[0.034,1.015]},{"com":[0.033,1.022]},{"com":[0.029,1.031]},{"com":[0.025,1.037]},{"com":[0.022,1.04]},{"com":[0.019,1.039]},{"com":[0.017,1.035]},{"com":[0.016,1.028]},{"com":[0.016,1.021]},{"com":[0.009,1.011]},{"com":[0.015,1.008]},{"com":[0.017,1.005]},{"com":[0.021,1.005]},{"com":[0.026,1.007]},{"com":[0.032,1.011]},{"com":[0.035,1.015]},{"com":[0.035,1.021]},{"com":[0.034,1.028]},{"com":[0.032,1.035]},{"com":[0.029,1.038]},{"com":[0.026,1.038]},{"com":[0.024,1.035]},{"com":[0.022,1.031]},{"com":[0.022,1.025]},{"com":[0.024,1.018]},{"com":[0.025,1.012]},{"com":[0.026,1.008]}],"alt":1},"run":{"n":24,"w":256,"h":444,"r":7,"s":240,"x0":-0.5811,"z1":1.8022,"p":[{"com":[0.028,1.033]},{"com":[0.03,1.009]},{"com":[0.027,0.988]},{"com":[0.023,0.973]},{"com":[0.021,0.97]},{"com":[0.017,0.978]},{"com":[0.012,0.995]},{"com":[0.01,1.016]},{"com":[0.011,1.037]},{"com":[0.011,1.051]},{"com":[0.013,1.054]},{"com":[0.018,1.049]},{"com":[0.02,1.036]},{"com":[0.023,1.015]},{"com":[0.025,0.996]},{"com":[0.026,0.984]},{"com":[0.025,0.982]},{"com":[0.021,0.991]},{"com":[0.016,1.01]},{"com":[0.011,1.034]},{"com":[0.012,1.053]},{"com":[0.015,1.064]},{"com":[0.02,1.063]},{"com":[0.024,1.053]}],"alt":1},"knee":{"n":22,"w":680,"h":532,"r":5,"s":640,"x0":-0.1055,"z1":0.1005,"p":[{"ar":[0.76,-0.339],"kr":[0.371,-0.138]},{"ar":[0.746,-0.364],"kr":[0.371,-0.138]},{"ar":[0.731,-0.389],"kr":[0.371,-0.138]},{"ar":[0.714,-0.413],"kr":[0.371,-0.138]},{"ar":[0.695,-0.435],"kr":[0.371,-0.138]},{"ar":[0.675,-0.457],"kr":[0.371,-0.138]},{"ar":[0.654,-0.476],"kr":[0.371,-0.138]},{"ar":[0.632,-0.494],"kr":[0.371,-0.138]},{"ar":[0.608,-0.511],"kr":[0.371,-0.138]},{"ar":[0.584,-0.526],"kr":[0.371,-0.138]},{"ar":[0.558,-0.539],"kr":[0.371,-0.138]},{"ar":[0.531,-0.551],"kr":[0.371,-0.138]},{"ar":[0.504,-0.561],"kr":[0.371,-0.138]},{"ar":[0.477,-0.568],"kr":[0.371,-0.138]},{"ar":[0.448,-0.574],"kr":[0.371,-0.138]},{"ar":[0.42,-0.578],"kr":[0.371,-0.138]},{"ar":[0.391,-0.58],"kr":[0.371,-0.138]},{"ar":[0.362,-0.58],"kr":[0.371,-0.138]},{"ar":[0.333,-0.578],"kr":[0.371,-0.138]},{"ar":[0.305,-0.574],"kr":[0.371,-0.138]},{"ar":[0.276,-0.569],"kr":[0.371,-0.138]},{"ar":[0.248,-0.561],"kr":[0.371,-0.138]}]},"throw":{"n":38,"w":800,"h":620,"r":6,"s":270,"x0":-0.8535,"z1":2.1796,"p":[{"s":[-0.026,1.362],"h":[-0.56,1.169],"com":[0.182,1.048]},{"s":[0.009,1.361],"h":[-0.538,1.216],"com":[0.213,1.045]},{"s":[0.044,1.361],"h":[-0.514,1.264],"com":[0.246,1.042]},{"s":[0.08,1.36],"h":[-0.485,1.312],"com":[0.281,1.039]},{"s":[0.115,1.36],"h":[-0.452,1.361],"com":[0.316,1.037]},{"s":[0.15,1.359],"h":[-0.416,1.409],"com":[0.351,1.036]},{"s":[0.185,1.359],"h":[-0.375,1.457],"com":[0.387,1.034]},{"s":[0.22,1.358],"h":[-0.33,1.505],"com":[0.421,1.033]},{"s":[0.255,1.357],"h":[-0.282,1.551],"com":[0.455,1.032]},{"s":[0.29,1.357],"h":[-0.23,1.596],"com":[0.488,1.031]},{"s":[0.324,1.356],"h":[-0.173,1.64],"com":[0.521,1.028]},{"s":[0.359,1.356],"h":[-0.114,1.681],"com":[0.552,1.024]},{"s":[0.394,1.355],"h":[-0.051,1.72],"com":[0.581,1.02]},{"s":[0.429,1.355],"h":[0.015,1.756],"com":[0.61,1.014]},{"s":[0.463,1.354],"h":[0.085,1.789],"com":[0.637,1.007]},{"s":[0.498,1.353],"h":[0.156,1.819],"com":[0.661,1.001]},{"s":[0.532,1.353],"h":[0.23,1.846],"com":[0.682,0.995]},{"s":[0.567,1.352],"h":[0.306,1.869],"com":[0.702,0.99]},{"s":[0.601,1.351],"h":[0.385,1.889],"com":[0.721,0.986]},{"s":[0.636,1.351],"h":[0.465,1.905],"com":[0.738,0.982]},{"s":[0.671,1.35],"h":[0.546,1.917],"com":[0.755,0.979]},{"s":[0.706,1.35],"h":[0.628,1.924],"com":[0.772,0.976]},{"s":[0.741,1.349],"h":[0.712,1.928],"com":[0.792,0.971]},{"s":[0.777,1.349],"h":[0.796,1.927],"com":[0.815,0.967]},{"s":[0.813,1.348],"h":[0.879,1.923],"com":[0.838,0.966]},{"s":[0.848,1.348],"h":[0.963,1.914],"com":[0.862,0.968]},{"s":[0.884,1.348],"h":[1.045,1.901],"com":[0.886,0.971]},{"s":[0.92,1.347],"h":[1.126,1.884],"com":[0.911,0.973]},{"s":[0.955,1.347],"h":[1.206,1.864],"com":[0.936,0.977]},{"s":[0.991,1.347],"h":[1.284,1.839],"com":[0.961,0.98]},{"s":[1.027,1.346],"h":[1.36,1.812],"com":[0.986,0.984]},{"s":[1.063,1.346],"h":[1.434,1.78],"com":[1.011,0.988]},{"s":[1.1,1.346],"h":[1.505,1.746],"com":[1.036,0.992]},{"s":[1.136,1.345],"h":[1.574,1.709],"com":[1.06,0.996]},{"s":[1.172,1.345],"h":[1.639,1.669],"com":[1.085,1.0]},{"s":[1.208,1.345],"h":[1.701,1.627],"com":[1.11,1.005]},{"s":[1.244,1.345],"h":[1.759,1.583],"com":[1.134,1.009]},{"s":[1.28,1.344],"h":[1.813,1.537],"com":[1.158,1.014]}]}};
var PI = {}, PCYC = { run: 1, fast: 1, walk: 1, carry: 1, haul: 1, up: 1, down: 1, upfast: 1, bound: 1, climb: 1, hop: 1 };
/* the sheets are only fetched for the slides around the one that is shown, and the others are let go again */
var PLOAD = {}, PUSE = {}, PON = false, PALL = /print-pdf/i.test(location.search);
function pnear() { var all = window.Reveal && Reveal.getSlides ? Reveal.getSlides() : [], i = all.indexOf(window.Reveal && Reveal.getCurrentSlide ? Reveal.getCurrentSlide() : null), q = PALL || i < 0 ? all : all.slice(Math.max(0, i - 1), i + 3), o = []; q.forEach(function (s) { Array.prototype.push.apply(o, s.querySelectorAll('.iplot')); }); return o; }
function pdraw() { pnear().forEach(function (n) { if (n._draw) { try { n._draw(); } catch (e) {} } }); }
var pagain = (function () { var w = 0; return function () { clearTimeout(w); w = setTimeout(pdraw, 30); }; })();
function pimg(f) { PUSE[f] = 1; if (PI[f] || PLOAD[f] || !PON) return PI[f]; var im = PLOAD[f] = new Image(); im.onload = function () { delete PLOAD[f]; PI[f] = im; pagain(); }; im.onerror = function () { delete PLOAD[f]; }; im.src = 'assets/people/' + f + '.webp?v=20261226b'; }
function pslide() { PON = true; PUSE = {}; pdraw(); if (!PALL) setTimeout(function () { Object.keys(PI).forEach(function (f) { if (!PUSE[f] && Object.keys(PI).length > 9) delete PI[f]; }); }, 1500); }
if (window.Reveal) { Reveal.on('ready', pslide); Reveal.on('slidechanged', pslide); if (Reveal.isReady && Reveal.isReady()) setTimeout(pslide, 0); } window.addEventListener('load', function () { setTimeout(pslide, 60); });
function pframe(name, u) { var m = PM[name]; return PCYC[name] ? Math.floor(((u % 1) + 1) % 1 * m.n) % m.n : Math.max(0, Math.min(m.n - 1, Math.round(u * (m.n - 1)))); }
/* a moment between two pictures: everything that has a number goes smoothly from one to the next */
function pmix(a, b, t) { if (typeof a === 'number') return typeof b === 'number' ? a + (b - a) * t : a; if (Array.isArray(a)) return Array.isArray(b) && b.length === a.length ? a.map(function (v, i) { return pmix(v, b[i], t); }) : a; if (a && typeof a === 'object') { var o = {}; Object.keys(a).forEach(function (k) { o[k] = b && b[k] != null ? pmix(a[k], b[k], t) : a[k]; }); return o; } return a; }
/* the 3D bodies of ../../hub/people.js; where they cannot be drawn, the pictures in assets/people take over */
var PNM = {}; window.CAST = {"walk": "nia", "run": "liam", "knee": "marcus", "throw": "joseph"};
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
var DEG = Math.PI / 180, TAU = 2 * Math.PI, SP = {"walk":{"p":[{"t":[0.0292,1.4476],"h":[0.006,0.8809],"k":[0.2212,0.5168],"a":[0.1674,0.078],"e":[0.1195,0.029],"o":[0.3456,0.047]},{"t":[0.0271,1.4504],"h":[0.0069,0.8878],"k":[0.2075,0.5156],"a":[0.1267,0.0804],"e":[0.0775,0.033],"o":[0.3039,0.0439]},{"t":[0.0254,1.4544],"h":[0.0027,0.8965],"k":[0.1818,0.5134],"a":[0.0805,0.0827],"e":[0.0307,0.0359],"o":[0.257,0.0438]},{"t":[0.0225,1.4587],"h":[-0.0027,0.9022],"k":[0.1567,0.5106],"a":[0.035,0.0855],"e":[-0.0152,0.0395],"o":[0.2109,0.0443]},{"t":[0.0183,1.4658],"h":[-0.0093,0.9079],"k":[0.1286,0.5084],"a":[-0.0096,0.0887],"e":[-0.0602,0.0432],"o":[0.1657,0.0454]},{"t":[0.0132,1.4748],"h":[-0.017,0.9155],"k":[0.0923,0.5074],"a":[-0.0557,0.0913],"e":[-0.1067,0.0465],"o":[0.1189,0.0461]},{"t":[0.0079,1.4819],"h":[-0.0242,0.9213],"k":[0.0552,0.5069],"a":[-0.1011,0.0941],"e":[-0.1526,0.05],"o":[0.0721,0.046]},{"t":[0.0046,1.485],"h":[-0.0314,0.9235],"k":[0.0234,0.5057],"a":[-0.1454,0.0979],"e":[-0.1974,0.0551],"o":[0.0262,0.046]},{"t":[0.0039,1.484],"h":[-0.039,0.9221],"k":[-0.0026,0.5031],"a":[-0.1883,0.1031],"e":[-0.2413,0.0619],"o":[-0.0189,0.046]},{"t":[0.0065,1.48],"h":[-0.0463,0.919],"k":[-0.0273,0.4998],"a":[-0.2303,0.1085],"e":[-0.2842,0.0692],"o":[-0.0631,0.0456]},{"t":[0.0106,1.4734],"h":[-0.0517,0.9141],"k":[-0.0526,0.4955],"a":[-0.2725,0.1136],"e":[-0.3274,0.0763],"o":[-0.1077,0.045]},{"t":[0.0129,1.4656],"h":[-0.0534,0.9076],"k":[-0.0775,0.49],"a":[-0.3152,0.1194],"e":[-0.3714,0.0842],"o":[-0.1526,0.0442]},{"t":[0.0156,1.4576],"h":[-0.0526,0.9012],"k":[-0.1013,0.4852],"a":[-0.3562,0.127],"e":[-0.4143,0.0954],"o":[-0.1972,0.0422]},{"t":[0.019,1.4518],"h":[-0.0483,0.8951],"k":[-0.1207,0.4818],"a":[-0.3935,0.1378],"e":[-0.4543,0.1116],"o":[-0.2409,0.0389]},{"t":[0.0247,1.4494],"h":[-0.0384,0.8901],"k":[-0.132,0.4801],"a":[-0.4236,0.1523],"e":[-0.4876,0.1352],"o":[-0.2835,0.0326]},{"t":[0.0304,1.4498],"h":[-0.0257,0.8875],"k":[-0.1242,0.4776],"a":[-0.4388,0.1733],"e":[-0.5048,0.1717],"o":[-0.3265,0.024]},{"t":[0.0359,1.4529],"h":[-0.0165,0.8872],"k":[-0.0884,0.4707],"a":[-0.4333,0.2046],"e":[-0.495,0.2241],"o":[-0.3682,0.0271]},{"t":[0.0434,1.4566],"h":[-0.0102,0.888],"k":[-0.0335,0.4658],"a":[-0.4061,0.2423],"e":[-0.4592,0.2775],"o":[-0.3812,0.0536]},{"t":[0.0468,1.4603],"h":[-0.0077,0.8908],"k":[0.0221,0.4694],"a":[-0.3653,0.2738],"e":[-0.4176,0.3107],"o":[-0.3448,0.0845]},{"t":[0.045,1.4663],"h":[-0.0093,0.8974],"k":[0.0721,0.4836],"a":[-0.3165,0.2902],"e":[-0.3708,0.3225],"o":[-0.2841,0.1028]},{"t":[0.0419,1.4744],"h":[-0.0112,0.9063],"k":[0.1163,0.5052],"a":[-0.2609,0.2891],"e":[-0.3202,0.3145],"o":[-0.2102,0.1064]},{"t":[0.038,1.4812],"h":[-0.0137,0.9141],"k":[0.1521,0.5277],"a":[-0.2003,0.2713],"e":[-0.2653,0.2855],"o":[-0.121,0.0997]},{"t":[0.0335,1.4842],"h":[-0.0169,0.9179],"k":[0.1789,0.5459],"a":[-0.1356,0.2412],"e":[-0.2024,0.2411],"o":[-0.0251,0.0895]},{"t":[0.0292,1.4839],"h":[-0.0197,0.918],"k":[0.1958,0.557],"a":[-0.0635,0.2013],"e":[-0.1284,0.1855],"o":[0.0754,0.0787]},{"t":[0.0274,1.4811],"h":[-0.0223,0.9148],"k":[0.2013,0.5585],"a":[0.017,0.1569],"e":[-0.0422,0.1254],"o":[0.1782,0.0716]},{"t":[0.0284,1.4766],"h":[-0.0237,0.9092],"k":[0.1969,0.5508],"a":[0.1034,0.1181],"e":[0.0532,0.0722],"o":[0.2787,0.0764]},{"t":[0.0305,1.4699],"h":[-0.0218,0.9014],"k":[0.1927,0.5384],"a":[0.1835,0.097],"e":[0.1447,0.0399],"o":[0.3631,0.0992]},{"t":[0.0324,1.4616],"h":[-0.0163,0.8919],"k":[0.2008,0.5293],"a":[0.2346,0.0919],"e":[0.2054,0.0287],"o":[0.4101,0.125]},{"t":[0.0326,1.4542],"h":[-0.0102,0.8841],"k":[0.2101,0.5232],"a":[0.2321,0.0843],"e":[0.201,0.0223],"o":[0.4077,0.1107]},{"t":[0.0316,1.4492],"h":[-0.0017,0.8802],"k":[0.2173,0.5186],"a":[0.2017,0.0775],"e":[0.16,0.0227],"o":[0.381,0.0695]}]}};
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

/* the picture has the thigh 17.7 degrees under the horizontal and the knee bent by F0 to F1 */
var F0 = .15 / DEG, F1 = 1.55 / DEG, LK = [.3714, -.1383];
function legs(c, x, y, S, thigh, knee) {
  var m = PM.knee, i = Math.max(0, Math.min(m.n - 1, pri((knee - F0) / (F1 - F0) * (m.n - 1), 'knee'))), t0 = Math.atan2(LK[0], -LK[1]) / DEG, r = (thigh - t0) * DEG; turned(c, 'knee', i, 0, 0, x, y, S, r); var A = pat('knee', i / (m.n - 1)).ar, R = function (a) { return [x + (a[0] * Math.cos(r) - a[1] * Math.sin(r)) * S, y - (a[0] * Math.sin(r) + a[1] * Math.cos(r)) * S]; }; return { k: R(LK), a: R(A) };
}
function wedge(c, x, y, r, a0, a1, col, txt, sz) { pie(c, x, y, r, a0, a1, tint(col, .22)); bow(c, x, y, r, a0, a1, col, 3.5, Math.abs(a1 - a0) > .12); if (txt) { var m = (a0 + a1) / 2, q = on(x, y, r + sz * 1.35, m); label(c, txt, q[0], q[1], { size: sz, color: col, align: 'center', plate: true }); } }
var DN = -Math.PI / 2;
function spt(name, u) { var P = SP[name].p, n = P.length; return P[Math.floor(((u % 1) + 1) % 1 * n) % n]; }
function bike(c, x, y, R, th, K, o) {
  o = o || {}; var i, ink = light() ? '#1f2937' : '#0b1220', sp = light() ? '#94a3b8' : '#8fa3bd', q; c.save(); c.strokeStyle = sp; c.lineWidth = Math.max(1, R * .008); for (i = 0; i < 32; i++) { q = th + i / 32 * TAU; var h = q + (i % 4 < 2 ? 1.15 : -1.15) * (i % 2 ? 1 : .9); c.beginPath(); c.moveTo(x + .07 * R * Math.cos(h), y - .07 * R * Math.sin(h)); c.lineTo(x + .88 * R * Math.cos(q), y - .88 * R * Math.sin(q)); c.stroke(); } c.restore();
  ring(c, x, y, R * .895, light() ? '#aab4c0' : '#64748b', R * .045); ring(c, x, y, R * .955, ink, R * .09); if (!light()) ring(c, x, y, R, '#64748b', 1.5); sphere(c, x, y, R * .075, '#7b8794');
  [.6, .6 + Math.PI].forEach(function (a) { c.save(); c.translate(x, y); c.rotate(-(th + a)); c.fillStyle = '#f59e0b'; c.strokeStyle = '#b45309'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, R * .72, -.13, .13); c.arc(0, 0, R * .58, .13, -.13, true); c.closePath(); c.fill(); c.stroke(); c.restore(); });
}
/* ============================================================
   GENERAL KINEMATICS
   blue: the rotation about the joint. green: the joint itself. red: the sum.
   ============================================================ */
var WD = {"T":1.111,"v":{"pel":[[1.54,0.02],[1.47,0.06],[1.4,0.08],[1.33,0.09],[1.28,0.1],[1.25,0.13],[1.23,0.17],[1.22,0.21],[1.22,0.24],[1.21,0.25],[1.21,0.23],[1.21,0.19],[1.21,0.14],[1.21,0.09],[1.2,0.03],[1.2,-0.02],[1.2,-0.06],[1.22,-0.1],[1.24,-0.13],[1.28,-0.17],[1.31,-0.2],[1.35,-0.22],[1.38,-0.23],[1.4,-0.23],[1.42,-0.2],[1.45,-0.17],[1.49,-0.12],[1.54,-0.07],[1.59,-0.03],[1.6,0.01],[1.57,0.05],[1.5,0.09],[1.43,0.12],[1.37,0.13],[1.32,0.14],[1.28,0.15],[1.25,0.17],[1.23,0.19],[1.22,0.22],[1.21,0.23],[1.21,0.23],[1.2,0.2],[1.19,0.15],[1.19,0.1],[1.18,0.05],[1.18,0.01],[1.19,-0.02],[1.21,-0.05],[1.23,-0.08],[1.27,-0.1],[1.31,-0.12],[1.35,-0.15],[1.39,-0.18],[1.42,-0.2],[1.45,-0.21],[1.47,-0.2],[1.51,-0.19],[1.55,-0.16],[1.58,-0.11],[1.58,-0.05],[1.54,0.02]],"hipR":[[1.47,0.11],[1.37,0.15],[1.28,0.18],[1.23,0.18],[1.21,0.16],[1.21,0.15],[1.2,0.14],[1.17,0.16],[1.15,0.18],[1.13,0.2],[1.13,0.19],[1.14,0.15],[1.14,0.1],[1.13,0.05],[1.12,0.0],[1.12,-0.04],[1.12,-0.07],[1.14,-0.09],[1.16,-0.12],[1.2,-0.14],[1.24,-0.16],[1.28,-0.17],[1.31,-0.18],[1.34,-0.18],[1.37,-0.17],[1.42,-0.16],[1.5,-0.15],[1.58,-0.13],[1.62,-0.1],[1.62,-0.07],[1.58,-0.03],[1.53,0.0],[1.49,0.02],[1.45,0.04],[1.41,0.06],[1.35,0.1],[1.3,0.15],[1.26,0.2],[1.24,0.24],[1.24,0.26],[1.23,0.25],[1.23,0.22],[1.22,0.18],[1.21,0.12],[1.21,0.07],[1.21,0.01],[1.21,-0.04],[1.22,-0.08],[1.22,-0.13],[1.25,-0.16],[1.29,-0.19],[1.33,-0.22],[1.38,-0.25],[1.42,-0.27],[1.44,-0.26],[1.46,-0.24],[1.48,-0.19],[1.52,-0.13],[1.54,-0.06],[1.53,0.02],[1.47,0.11]],"kneeR":[[1.17,-0.03],[1.11,0.02],[0.99,0.03],[0.85,0.01],[0.71,-0.02],[0.57,-0.03],[0.46,-0.03],[0.38,-0.01],[0.33,0.02],[0.29,0.05],[0.27,0.06],[0.26,0.06],[0.27,0.05],[0.31,0.04],[0.35,0.02],[0.4,0.01],[0.44,-0.01],[0.48,-0.02],[0.5,-0.03],[0.53,-0.04],[0.58,-0.05],[0.64,-0.06],[0.73,-0.06],[0.82,-0.06],[0.93,-0.07],[1.04,-0.08],[1.2,-0.11],[1.39,-0.15],[1.65,-0.22],[1.94,-0.28],[2.22,-0.33],[2.46,-0.33],[2.64,-0.27],[2.76,-0.18],[2.82,-0.05],[2.85,0.09],[2.85,0.23],[2.83,0.36],[2.78,0.46],[2.71,0.53],[2.62,0.57],[2.52,0.59],[2.39,0.57],[2.25,0.53],[2.09,0.47],[1.92,0.38],[1.73,0.26],[1.52,0.11],[1.32,-0.06],[1.12,-0.22],[0.96,-0.36],[0.85,-0.45],[0.81,-0.45],[0.88,-0.4],[1.03,-0.31],[1.22,-0.23],[1.34,-0.18],[1.35,-0.16],[1.28,-0.15],[1.22,-0.11],[1.17,-0.03]],"ankR":[[0.27,0.04],[0.19,0.05],[0.09,0.03],[0.03,0.03],[0.01,0.03],[0.02,0.04],[0.03,0.05],[0.04,0.06],[0.03,0.06],[0.02,0.06],[0.02,0.07],[0.04,0.07],[0.05,0.08],[0.07,0.1],[0.08,0.12],[0.09,0.14],[0.11,0.14],[0.13,0.15],[0.13,0.14],[0.13,0.15],[0.13,0.16],[0.14,0.17],[0.17,0.19],[0.2,0.23],[0.26,0.27],[0.33,0.32],[0.42,0.37],[0.55,0.44],[0.74,0.52],[0.97,0.63],[1.24,0.76],[1.54,0.9],[1.85,1.02],[2.15,1.07],[2.38,1.03],[2.54,0.91],[2.66,0.73],[2.78,0.5],[2.89,0.26],[2.99,0.01],[3.07,-0.23],[3.13,-0.45],[3.2,-0.65],[3.28,-0.8],[3.37,-0.94],[3.49,-1.07],[3.62,-1.15],[3.74,-1.18],[3.85,-1.14],[3.9,-1.01],[3.87,-0.8],[3.7,-0.54],[3.33,-0.3],[2.77,-0.16],[2.07,-0.14],[1.37,-0.19],[0.84,-0.22],[0.54,-0.18],[0.42,-0.1],[0.35,-0.01],[0.27,0.04]],"ankL":[[1.39,0.66],[1.7,0.81],[1.96,0.93],[2.19,1.0],[2.38,0.99],[2.56,0.9],[2.74,0.73],[2.9,0.49],[3.03,0.25],[3.13,0.01],[3.2,-0.2],[3.27,-0.39],[3.34,-0.57],[3.43,-0.73],[3.53,-0.85],[3.63,-0.94],[3.73,-0.97],[3.82,-0.94],[3.88,-0.83],[3.86,-0.64],[3.71,-0.39],[3.4,-0.15],[2.89,-0.01],[2.22,-0.03],[1.47,-0.18],[0.82,-0.34],[0.42,-0.41],[0.3,-0.36],[0.37,-0.24],[0.4,-0.12],[0.32,-0.05],[0.19,-0.01],[0.12,0.01],[0.11,0.03],[0.12,0.04],[0.12,0.05],[0.11,0.06],[0.11,0.07],[0.11,0.1],[0.12,0.12],[0.13,0.14],[0.13,0.16],[0.13,0.17],[0.14,0.18],[0.15,0.18],[0.16,0.18],[0.16,0.18],[0.17,0.18],[0.17,0.2],[0.18,0.21],[0.19,0.22],[0.21,0.23],[0.24,0.25],[0.29,0.27],[0.35,0.3],[0.42,0.33],[0.51,0.36],[0.64,0.4],[0.84,0.46],[1.1,0.55],[1.39,0.66]]},"L":[0.489,0.417]};
function VC() { var K = C(); return { ab: K.BLUE, bg: K.GRN, ag: K.ACC, r: K.ORG, w: K.VIO }; }
function pol(x, y, r, a) { return [x + r * Math.cos(a), y - r * Math.sin(a)]; }
function v2(m, a) { return [m * Math.cos(a), m * Math.sin(a)]; }
function add(p, v, k) { return [p[0] + v[0] * k, p[1] - v[1] * k]; }
function square(c, p, a, s, col) { var u = pol(p[0], p[1], s, a), v = pol(p[0], p[1], s, a + Math.PI / 2), w = [u[0] + v[0] - p[0], u[1] + v[1] - p[1]]; line(c, [u, w, v], col, 2); }
/* a rigid segment from B to A */
function rod(c, b, a, w, al) { var dx = a[0] - b[0], dy = a[1] - b[1], L = Math.hypot(dx, dy) || 1, g = c.createLinearGradient(b[0] - dy / L * w / 2, b[1] + dx / L * w / 2, b[0] + dy / L * w / 2, b[1] - dx / L * w / 2); g.addColorStop(0, '#7d8896'); g.addColorStop(.45, '#d5dbe3'); g.addColorStop(1, '#7d8896'); c.save(); if (al != null) c.globalAlpha = al; c.strokeStyle = g; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(a[0], a[1]); c.stroke(); c.restore(); }
function vlab(c, t, p, col, sz, al) { subt(c, ['V', t], p[0], p[1], { size: sz, color: col, align: al || 'center', plate: true }); }
/* a number of the end of an arrow: the place next to its middle */
function beside(p, q, d) { var L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(p[0] + q[0]) / 2 - (q[1] - p[1]) / L * d, (p[1] + q[1]) / 2 + (q[0] - p[0]) / L * d]; }

/* ---------------- the throw of the problem: 4.2 rad/s, 1.8 m/s, 0.58 m ---- */
var TH = { r: .58, w: 4.2, v: 1.8, T: Math.PI / 4.2, a0: 200 * DEG };
function tha(t) { return TH.a0 - TH.w * t; }
function thrower(c, t, x, gy, S, o) { var m = PM.throw, i = Math.max(0, Math.min(m.n - 1, pri(t / TH.T * (m.n - 1), 'throw'))); return who(c, 'throw', i / (m.n - 1), x, gy, S, o); }
function balls(c, p, S) { sphere(c, p[0], p[1], Math.max(5, .038 * S), '#e8e6df'); }
D.register('frames', function (node) {
  var b = fig(node, 1180, 540, 430, 720, false), ax = b.ax, sx = PM.throw.p.map(function (p) { return p.s[0]; });
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var z = still() ? 2.05 : s % 6, t = Math.max(0, Math.min(TH.T, (z - .8) / 4.3)), S = p ? 132 : 194, hs = p ? 352 : H, i, a = tha(t);
    [0, 1].forEach(function (g) {
      var x0 = p ? 0 : g * 480, y0 = p ? g * hs + (g ? 8 : 0) : 0, w = p ? W : g ? W - 480 : 460, gy = y0 + hs - (p ? 64 : 74), x = g ? x0 + (p ? 104 : 150) : x0 + w * .46 - pat('throw', t / TH.T).s[0] * S; if (g) line(c, p ? [[8, y0 - 4], [W - 8, y0 - 4]] : [[x0 - 14, 14], [x0 - 14, H - 14]], K.GRID, 1.6);
      c.save(); c.beginPath(); c.rect(x0, y0, w, hs); c.clip(); if (g) ground(c, x0, x0 + w, gy, K); else { ground(c, x0, x0 + w, gy, K); for (i = -8; i < 14; i++) { var mx = x + i * .4 * S; c.fillStyle = K.MUT; c.fillRect(mx, gy + 4, 3, 9); } } if (g) for (i = 0; i < 9; i++) { c.fillStyle = K.MUT; c.fillRect(x + (i * .4 - .4) * S, gy + 4, 3, 9); }
      var sh = function (u) { return [x + (g ? sx[0] + (sx[sx.length - 1] - sx[0]) * u / TH.T : pat('throw', t / TH.T).s[0]) * S, gy - PM.throw.p[0].s[1] * S]; }, hd = function (u) { var q = sh(u); return pol(q[0], q[1], TH.r * S, tha(u)); }, L = [], M = []; thrower(c, t, x, gy, S, { floor: gy }); for (i = 0; i <= 60; i++) { M.push(hd(TH.T * i / 60)); if (i / 60 <= t / TH.T) L.push(hd(TH.T * i / 60)); } line(c, M, K.MUT, 1.8, [5, 6]); if (L.length > 1) line(c, L, g ? Q.ag : Q.ab, p ? 4 : 5);
      var P = hd(t), B = sh(t), va = v2(TH.w * TH.r, a - Math.PI / 2), tot = [va[0] + TH.v, va[1]], k = p ? 26 : 38, e = add(P, g ? tot : va, k); dot(c, B[0], B[1], p ? 5 : 7, K.INK); balls(c, P, S); arrow(c, P[0], P[1], e[0], e[1], { color: g ? Q.ag : Q.ab, width: p ? 6 : 8 }); if (g) { var f = [B[0] + TH.v * k, B[1]]; arrow(c, B[0], B[1], f[0], f[1], { color: Q.bg, width: p ? 5 : 7 }); } c.restore();
      label(c, g ? 'camera on the ground' : 'camera on the shoulder', x0 + 14, y0 + (p ? 16 : 24), { size: sz + 1 }); label(c, 'speed of the hand: ' + fmt(g ? Math.hypot(tot[0], tot[1]) : TH.w * TH.r, 1) + ' m/s', x0 + 14, y0 + hs - (p ? 24 : 28), { size: sz + 2, color: g ? Q.ag : Q.ab });
    });
  }, 2.05);
});

/* ---------------- one segment, from B to A ------------------------------- */
D.register('seg', function (node, d) {
  var q = d.q, b = fig(node, 660, q === 'add' ? 500 : 540, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 24; ax.clear(); var z = still() ? 1.3 : s % 5.4, u = Math.max(0, Math.min(1, (z - .6) / 3.6)), a = (q === 'xy' ? 146 - 44 * u : 128 - 76 * u) * DEG, mv = q === 'ask' || q === 'add', r = (p ? 214 : 320) * (q === 'xy' ? (p ? .8 : .9) : q === 'add' ? .92 : 1), x0 = mv ? W * .30 : W * (q === 'xy' && p ? .56 : .42), B = [x0 + (mv ? (p ? 90 : 170) * u : 0), H - (p ? 62 : 74)], A = pol(B[0], B[1], r, a), k = p ? 78 : 108, vb = 1, w = Math.PI / 2, tv = v2(1.15, a - w);
    if (q === 'ask' && (Math.floor(s / 5.4) % 2 === 0) && !still()) { B = [W * .5, B[1]]; A = pol(B[0], B[1], r, a); }
    var fixed = q === 'ask' && B[0] === W * .5; if (mv && !fixed) { line(c, [[x0, B[1]], [W - 20, B[1]]], K.GRID, 3); } if (q === 'ask' || q === 'tan') { var L = [], i; for (i = 0; i <= 30; i++) { var uu = u * i / 30, bb = [fixed || !mv ? B[0] : x0 + (p ? 90 : 170) * uu, B[1]]; L.push(pol(bb[0], bb[1], r, (128 - 76 * uu) * DEG)); } if (u > .02) line(c, L, K.MUT, 2, [6, 6]); }
    rod(c, B, A, p ? 13 : 18); bow(c, B[0], B[1], r * .30, a + .55, a - .55, Q.w, p ? 5 : 7, true); var o = pol(B[0], B[1], r * .30 + (p ? 20 : 28), a - .62); label(c, 'ω', o[0], o[1], { size: sz, color: Q.w, align: 'center' });
    var T = add(A, tv, k), S1 = add(T, [vb, 0], k), G = [B[0] + vb * k, B[1]], wd = p ? 6 : 9; if (q !== 'ask') { arrow(c, A[0], A[1], T[0], T[1], { color: Q.ab, width: wd }); } if (mv && !fixed) arrow(c, B[0], B[1], G[0], G[1], { color: Q.bg, width: wd });
    if (q === 'tan') { square(c, A, a - Math.PI, p ? 14 : 19, K.INK); var m = beside(B, A, -(p ? 22 : 30)); label(c, 'r', m[0], m[1], { size: sz + 2, color: Q.r, align: 'center' }); line(c, [B, A], Q.r, 3); vlab(c, 'A/B', [T[0], T[1] + (T[1] > A[1] ? 1 : -1) * (p ? 22 : 28)], Q.ab, sz); subt(c, ['V', 'A/B', ' = ωr'], p ? 14 : 20, p ? 24 : 32, { size: sz + 3, color: Q.ab }); }
    if (q === 'add') { arrow(c, T[0], T[1], S1[0], S1[1], { color: Q.bg, width: wd }); arrow(c, A[0], A[1], S1[0], S1[1], { color: Q.ag, width: wd }); [['A/B', Q.ab], ['B/G', Q.bg], ['A/G', Q.ag]].forEach(function (r, i) { vlab(c, r[0], [p ? 14 : 20, (p ? 22 : 30) + i * sz * 1.45], r[1], sz, 'left'); }); }
    if (q === 'xy') { B; arrow(c, B[0], B[1], G[0], G[1], { color: Q.bg, width: wd }); var X = [T[0], A[1]]; line(c, [T, X], K.MUT, 1.6, [6, 5]); line(c, [T, [A[0], T[1]]], K.MUT, 1.6, [6, 5]); arrow(c, A[0], A[1], X[0], X[1], { color: Q.ab, width: wd - 2 }); if (Math.abs(T[1] - A[1]) > 6) arrow(c, A[0], A[1], A[0], T[1], { color: Q.ab, width: wd - 2 }); vlab(c, 'A/Bx', [(A[0] + X[0]) / 2 + 8, A[1] + (T[1] < A[1] ? 1 : -1) * (p ? 20 : 26)], Q.ab, sz - 3); vlab(c, 'A/By', [A[0] - (p ? 34 : 46), (A[1] + T[1]) / 2], Q.ab, sz - 3); vlab(c, 'B/Gx', [G[0] + (p ? 34 : 46), G[1]], Q.bg, sz - 3); subt(c, ['V', 'B/Gy', ' = 0'], W - (p ? 14 : 20), p ? 24 : 32, { size: sz - 2, color: Q.bg, align: 'right' }); }
    dot(c, B[0], B[1], p ? 8 : 11, K.INK); dot(c, A[0], A[1], p ? 7 : 9, K.INK); label(c, 'B', B[0], B[1] + (p ? 28 : 36), { size: sz + 1, align: 'center' }); var la = pol(A[0], A[1], p ? 24 : 32, a + (q === 'xy' ? .5 : .15)); if (q === 'xy') la = pol(A[0], A[1], p ? 24 : 32, Math.PI * 1.2); label(c, 'A', la[0], la[1], { size: sz + 1, align: 'center' }); if (q === 'ask') label(c, fixed ? 'B stands still' : 'and if B is moving?', W / 2, p ? 20 : 28, { size: sz, align: 'center', color: fixed ? K.MUT : Q.bg });
  }, 2.1);
});
/* two figures side by side: the segment with its arrows, and the arrows tip to tail */
function triangle(c, o, v1, v2_, k, Q, w, names, sz) { var t = add(o, v1, k), g = add(t, v2_, k), q; arrow(c, o[0], o[1], t[0], t[1], { color: Q.ab, width: w }); arrow(c, t[0], t[1], g[0], g[1], { color: Q.bg, width: w }); arrow(c, o[0], o[1], g[0], g[1], { color: Q.ag, width: w + 1 }); if (names) { q = beside(o, t, -(sz * 1.5)); vlab(c, names[0], q, Q.ab, sz); q = beside(t, g, -(sz * 1.1)); vlab(c, names[1], q, Q.bg, sz); q = beside(o, g, sz * 1.4); vlab(c, names[2], q, Q.ag, sz); } return g; }
D.register('vsum', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, g = 130, v = 1.8;
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var a = g * DEG, r = p ? 150 : 210, B = [p ? 150 : 250, p ? 262 : H - 70], A = pol(B[0], B[1], r, a), t = v2(2.436, a - Math.PI / 2), k = p ? 30 : 46, T = add(A, t, k), G = [B[0] + v * k, B[1]], s = [t[0] + v, t[1]], m = Math.hypot(s[0], s[1]);
    line(c, [[B[0] - r * .8, B[1]], [B[0] + r * 1.1, B[1]]], K.GRID, 2); ring(c, B[0], B[1], r, K.GRID, 1.6, [6, 6]); rod(c, B, A, p ? 12 : 17); arrow(c, A[0], A[1], T[0], T[1], { color: Q.ab, width: p ? 6 : 8 }); if (v > .02) arrow(c, B[0], B[1], G[0], G[1], { color: Q.bg, width: p ? 6 : 8 }); square(c, A, a - Math.PI, p ? 12 : 17, K.INK); dot(c, B[0], B[1], p ? 7 : 10, K.INK); dot(c, A[0], A[1], p ? 6 : 8, K.INK); label(c, 'B', B[0], B[1] + (p ? 26 : 34), { size: sz, align: 'center' }); var la = pol(A[0], A[1], p ? 20 : 26, a + .9); label(c, 'A', la[0], la[1], { size: sz, align: 'center' });
    var k2 = p ? 74 : 104, o = p ? [90, 520] : [650, 270], gg = triangle(c, o, t, [v, 0], k2 * .92, Q, p ? 7 : 9, null, sz); void gg; var X = p ? 14 : 640, Y = p ? 318 : 26; [['A/B', ' = 2.44 m/s', Q.ab], ['B/G', ' = ' + fmt(v, 2) + ' m/s', Q.bg], ['A/G', ' = ' + fmt(m, 2) + ' m/s', Q.ag]].forEach(function (q, i) { subt(c, ['V', q[0], q[1]], p ? X : X + i * 180, p ? Y + i * 25 : Y, { size: p ? 17 : 20, color: q[2] }); });
  }
  selfslide(node, b.ctl, 'Angle of the segment', 180, 130, function (q) { return d0(q) + '°'; }, function (q) { g = q; draw(); }, function (q) { return 90 + 78 * Math.sin(q * .7 + .54); }); slider(b.ctl, 'Velocity of B', 0, 3, .1, 1.8, function (q) { return fmt(q, 1) + ' m/s'; }, function (q) { v = q; draw(); }); node._draw = draw; draw();
});
D.register('comps', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, g = 40, v = 1.8;
  function bars(c, x, y, w, h, u, a, bb, K, Q, sz, nm) { var X = function (q) { return x + q * u; }, s = a + bb; label(c, nm, x - 16, y + h / 2, { size: sz + 4, align: 'right' }); c.save(); c.globalAlpha = .85; c.fillStyle = Q.ab; c.fillRect(Math.min(X(0), X(a)), y, Math.abs(a) * u, h); c.fillStyle = Q.bg; if (Math.abs(bb) > .01) c.fillRect(X(a), y, bb * u, h); c.restore(); line(c, [[x, y - 8], [x, y + h * 2 + 20]], K.INK, 1.6); c.fillStyle = Q.ag; c.fillRect(Math.min(X(0), X(s)), y + h + 8, Math.max(2, Math.abs(s) * u), h); label(c, fmt(a, 2) + (bb ? ' + ' + fmt(bb, 2) : ' + 0'), X(Math.max(a, s, 0)) + 10, y + h / 2, { size: sz }); label(c, num(s, 2) + ' m/s', X(Math.max(s, 0)) + 10, y + h * 1.5 + 8, { size: sz + 1, color: Q.ag }); }
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var t = v2(2.436, g * DEG), k = p ? 74 : 100, o = p ? [40, 236] : [60, H - 110], T = add(o, t, k), X = [T[0], o[1]], s = [t[0] + v, t[1]], G = add(o, s, k), w = p ? 6 : 8; line(c, [[o[0] - 16, o[1]], [o[0] + (p ? 370 : 480), o[1]]], K.INK, 1.6); line(c, [[o[0], o[1] + 16], [o[0], o[1] - (p ? 200 : 290)]], K.INK, 1.6); label(c, 'x', o[0] + (p ? 378 : 494), o[1], { size: sz }); label(c, 'y', o[0], o[1] - (p ? 212 : 306), { size: sz, align: 'center' });
    line(c, [T, X], Q.ab, 1.8, [6, 5]); line(c, [G, [G[0], o[1]]], Q.ag, 1.8, [6, 5]); line(c, [[o[0], T[1]], G], K.MUT, 1.4, [4, 5]); triangle(c, o, t, [v, 0], k, Q, w, null, sz); arrow(c, o[0], o[1] + (p ? 14 : 18), X[0], o[1] + (p ? 14 : 18), { color: Q.ab, width: w - 2 }); if (v > .02) arrow(c, X[0], o[1] + (p ? 14 : 18), G[0], o[1] + (p ? 14 : 18), { color: Q.bg, width: w - 2 }); if (Math.abs(t[1]) > .1) arrow(c, o[0] - (p ? 12 : 16), o[1], o[0] - (p ? 12 : 16), T[1], { color: Q.ab, width: w - 2 });
    var x = p ? 50 : 660, u = p ? 58 : 84, h = p ? 26 : 36; bars(c, x, p ? 306 : 60, 0, h, u, t[0], v, K, Q, sz, 'x'); bars(c, x, p ? 410 : 200, 0, h, u, t[1], 0, K, Q, sz, 'y'); var m = Math.hypot(s[0], s[1]); subt(c, ['V', 'A/G', ' = √(' + fmt(s[0], 2) + '² + ' + fmt(s[1], 2) + '²) = ' + fmt(m, 2) + ' m/s'], p ? 14 : 630, p ? 540 : 350, { size: p ? 18 : 23, color: Q.ag }); label(c, 'at ' + fmt(Math.atan2(s[1], s[0]) / DEG, 1) + '° above the horizontal', p ? 14 : 630, p ? 572 : 390, { size: p ? 17 : 20, color: Q.ag });
  }
  selfslide(node, b.ctl, 'Angle of V A/B', 85, 40, function (q) { return d0(q) + '°'; }, function (q) { g = q; draw(); }, function (q) { return 42 - 38 * Math.cos(q * .7 + 1.5); }); slider(b.ctl, 'Velocity of B', 0, 3, .1, 1.8, function (q) { return fmt(q, 1) + ' m/s'; }, function (q) { v = q; draw(); }); node._draw = draw; draw();
});

/* ============================================================
   THE BICYCLE WHEEL: r = 0.34 m, 2 rad/s, 10 m/s
   ============================================================ */
D.register('roll', function (node, d) {
  var q = d.q, b = fig(node, 660, 520, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var R = p ? 124 : 164, x = p ? 142 : 206, y = H - R - (p ? 26 : 34), t = still() ? .4 : s, w = p ? 6 : 9; ground(c, 0, W, y + R, K); bike(c, x, y, R, -t * 2, K); bow(c, x, y, R * .42, 2.3, .85, Q.w, p ? 7 : 9, true); label(c, 'ω = 2 rad/s', x, y + R * .42, { size: sz - 2, color: Q.w, align: 'center', plate: true });
    if (!still()) for (var i = 0; i < 5; i++) { var yy = y - R * .7 + i * R * .35, L = (s * 190 + i * 67) % 150; line(c, [[x - R - 22 - L * .4, yy], [x - R - 48 - L * .4, yy]], K.GRID, 3); }
    var A = [x, y - R * .955], e = [x + (p ? 176 : 270), y]; arrow(c, x, y, e[0], y, { color: Q.bg, width: w }); label(c, '10 m/s', e[0] + 8, y, { size: sz, color: Q.bg, plate: true });
    line(c, [[x, y], A], Q.r, 4); label(c, '0.34 m', x - 10, y - R * .55, { size: sz - 1, color: Q.r, align: 'right', plate: true });
    if (q === 'ask') { label(c, '?', x + 34, A[1] - (p ? 22 : 30), { size: sz + 10, color: Q.ag }); } else { var f = [A[0] + (q === 'tan' ? (p ? 60 : 84) : (p ? 26 : 34)), A[1]]; if (q === 'tan') { arrow(c, A[0], A[1], f[0], f[1], { color: Q.ab, width: w }); subt(c, ['V', 'A/B', ' = 0.68 m/s'], f[0] + 8, f[1], { size: sz, color: Q.ab }); } else { arrow(c, A[0], A[1], f[0], f[1], { color: Q.ab, width: w }); arrow(c, f[0], f[1], f[0] + (p ? 176 : 270), f[1], { color: Q.bg, width: w }); var yy = A[1] - (p ? 20 : 26); arrow(c, A[0], yy, f[0] + (p ? 176 : 270), yy, { color: Q.ag, width: w + 1 }); subt(c, ['V', 'A/G', ' = 10.68 m/s'], A[0] + 20, yy - (p ? 20 : 26), { size: sz, color: Q.ag }); } }
    dot(c, A[0], A[1], p ? 7 : 9, K.INK); dot(c, x, y, p ? 6 : 8, K.INK); label(c, 'A', A[0] - (p ? 20 : 26), A[1] - (p ? 14 : 18), { size: sz + 1, align: 'center' }); label(c, 'B', x + (p ? 16 : 20), y + (p ? 18 : 24), { size: sz + 1, align: 'center', plate: true });
  }, .4);
});
D.register('wheel', function (node) {
  var b = fig(node, 1180, 480, 430, 660), ax = b.ax, g = 90, roll = false;
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var R = p ? 104 : 140, x = p ? 170 : 236, y = p ? 200 : 264, w = roll ? 10 / .34 : 2, r = .34, k = p ? 8.2 : 11.5, a = g * DEG, A = pol(x, y, R * .955, a), t = v2(w * r, a - Math.PI / 2), s = [t[0] + 10, t[1]], wd = p ? 5 : 7; ground(c, 0, p ? W : 560, y + R, K); bike(c, x, y, R, a - .6, K); line(c, [[x, y], A], Q.r, 3); arrow(c, x, y, x + 10 * k, y, { color: Q.bg, width: wd }); var T = add(A, t, k), G = add(T, [10, 0], k); arrow(c, A[0], A[1], T[0], T[1], { color: Q.ab, width: wd }); arrow(c, T[0], T[1], G[0], G[1], { color: Q.bg, width: wd }); if (Math.hypot(s[0], s[1]) > .2) arrow(c, A[0], A[1], G[0], G[1], { color: Q.ag, width: wd + 2 }); dot(c, A[0], A[1], p ? 7 : 9, K.INK); dot(c, x, y, p ? 5 : 7, K.INK);
    part(ax, p ? 46 : 680, p ? 404 : 74, W - (p ? 14 : 24), H - (p ? 54 : 62), 0, 360, 0, 22); ax.frame({ grid: true, xticks: [0, 90, 180, 270, 360], yticks: [0, 10, 20], xlabel: 'Position of the point (°)', yfmt: d0 }); label(c, 'speed over the ground: ' + fmt(Math.hypot(s[0], s[1]), 2) + ' m/s', p ? 14 : 650, p ? 372 : 30, { size: p ? 18 : 23, color: Q.ag }); var L = []; for (var i = 0; i <= 360; i += 5) { var z = v2(w * r, i * DEG - Math.PI / 2); L.push([i, Math.hypot(z[0] + 10, z[1])]); } ax.poly([[0, 10], [360, 10]], { color: Q.bg, width: 2, dash: [7, 6] }); ax.poly(L, { color: Q.ag, width: 4 }); dot(c, ax.X(g), ax.Y(Math.hypot(s[0], s[1])), 8, Q.ag); [[90, 'top'], [270, 'bottom']].forEach(function (q) { label(c, q[1], ax.X(q[0]), ax.Y(22) + 12, { size: p ? 14 : 16, align: 'center', color: K.MUT }); });
  }
  selfslide(node, b.ctl, 'Point on the rim', 360, 90, function (q) { return d0(q) + '°'; }, function (q) { g = q; draw(); }, function (q) { return 360 - (q * 48 + 270) % 360; }); keepOut(seg(ctlRow(b.ctl), [['ex', 'the example: 2 rad/s'], ['roll', 'rolling without slipping']], 'ex', function (q) { roll = q === 'roll'; draw(); })); node._draw = draw; draw();
});

/* ============================================================
   THE PITCHER: r = 0.58 m, 50 degrees, 4.2 rad/s, 1.8 m/s
   ============================================================ */
var TP = (200 - 130) * DEG / 4.2; /* the arm at 50 degrees */
D.register('pitch', function (node) {
  var b = fig(node, 660, 330, 430, 280, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H; ax.clear(); var z = still() ? .7 : s % 4.6, t = Math.max(0, Math.min(TH.T, (z - .5) / 2.6)), S = p ? 122 : 146, gy = H - 22, x = W * .5 - .75 * S, m = PM.throw, i = pri(t / TH.T * (m.n - 1), 'throw'), P; if (still()) t = TP; ground(c, 0, W, gy, K); P = thrower(c, t, x, gy, S, { floor: gy }); var sh = P('s'), rel = 100 * DEG, tr = (TH.a0 - rel) / TH.w, h = t < tr ? pol(sh[0], sh[1], TH.r * S, tha(t)) : null; if (!h) { var q = pat('throw', tr / TH.T).s, h0 = pol(x + q[0] * S, gy - q[1] * S, TH.r * S, rel), v = v2(TH.w * TH.r, rel - Math.PI / 2), dt = t - tr + Math.max(0, (z - .5) / 2.6 - TH.T); h = [h0[0] + (v[0] + TH.v) * dt * S, h0[1] - v[1] * dt * S + 4.9 * dt * dt * S]; } if (h[1] < gy) balls(c, h, S); arrow(c, sh[0], sh[1], sh[0] + (p ? 44 : 58), sh[1], { color: Q.bg, width: 6 }); }, .7);
});
/* the arm as a rigid segment, step by step */
D.register('arm', function (node, d) {
  var q = d.q, b = fig(node, 660, q === 'num' || q === 'res' ? 540 : 520, 430, 420, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22, z = still() ? 9 : s % 9; ax.clear(); var S = p ? 290 : 430, sh = [W * (p ? .50 : .48), H * .80], a = 130 * DEG, R = TH.r * S, h = pol(sh[0], sh[1], R, a), kv = p ? 50 : 76, t = v2(TH.w * TH.r, 40 * DEG), wd = p ? 6 : 9, m = PM.throw, i = Math.round(TP / TH.T * (m.n - 1)), al = q === 'fade' ? (z < 1.4 ? 1 : z < 3 ? 1 - .82 * (z - 1.4) / 1.6 : .18) : .14; if (still()) al = .18;
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); who(c, 'throw', i / (m.n - 1), sh[0] - pat('throw', i / (m.n - 1)).s[0] * S, sh[1] + pat('throw', i / (m.n - 1)).s[1] * S, S, { alpha: al }); c.restore(); var on = function (t0) { return z > t0 || q !== 'fade' ? 1 : 0; };
    if (on(2.2)) { line(c, [[sh[0] - R * .95, sh[1]], [sh[0] + 20, sh[1]]], K.INK, 1.8, [7, 6]); rod(c, sh, h, p ? 12 : 17); wedge(c, sh[0], sh[1], R * .30, Math.PI, a, Q.r, null, sz); label(c, 'θ = 50°', sh[0] - R * .36, sh[1] - (p ? 20 : 26), { size: sz - 1, color: Q.r, align: 'right', plate: true }); }
    if ((q === 'fade' || q === 'sum') && on(3.2)) { label(c, 'r = 0.58 m', sh[0] + (h[0] - sh[0]) * .62 - (p ? 14 : 20), sh[1] + (h[1] - sh[1]) * .62 + (p ? 6 : 8), { size: sz - 1, plate: true, align: 'right' }); bow(c, sh[0], sh[1], R * .52, a + .22, a - .42, Q.w, p ? 5 : 7, true); var o = pol(sh[0], sh[1], R * .52 + (p ? 12 : 16), a - .5); label(c, 'ω = 4.2 rad/s', o[0], o[1] + 4, { size: sz - 1, color: Q.w, plate: true }); }
    var T = add(h, t, kv), G = add(T, [TH.v, 0], kv), F = [sh[0] + TH.v * kv, sh[1]]; if (q !== 'z' && on(3.8)) { arrow(c, sh[0], sh[1], F[0], F[1], { color: Q.bg, width: wd }); subt(c, ['V', 'S/G', q === 'xy' ? '' : ' = 1.8 m/s'], sh[0] + 6, sh[1] + (p ? 26 : 34), { size: sz, color: Q.bg, plate: true }); }
    if (on(4.4)) { var seq = q === 'sum' && !still(); if (!seq || z > .8) { arrow(c, h[0], h[1], T[0], T[1], { color: Q.ab, width: wd }); square(c, h, a - Math.PI, p ? 12 : 17, K.INK); } if (q !== 'res' && q !== 'num' && (!seq || z > .8)) { if (q === 'sum') { var l = beside(h, T, -(p ? 24 : 30)); vlab(c, 'H/S', [l[0] - 6, l[1]], Q.ab, sz); } else vlab(c, 'H/S', [T[0] + 8, T[1] - (p ? 10 : 14)], Q.ab, sz, 'left'); }
      if (q === 'sum' || q === 'res') { if (!seq || z > 2.4) arrow(c, T[0], T[1], G[0], G[1], { color: Q.bg, width: wd }); if (!seq || z > 3.8) { arrow(c, h[0], h[1], G[0], G[1], { color: Q.ag, width: wd + 1 }); if (q === 'sum') vlab(c, 'H/G', [G[0] + (p ? 4 : 6), G[1] + (p ? 24 : 30)], Q.ag, sz); } }
      if (q === 'xy') { var X = [T[0], h[1]]; line(c, [T, X], K.MUT, 1.8, [6, 5]); line(c, [T, [h[0], T[1]]], K.MUT, 1.8, [6, 5]); arrow(c, h[0], h[1], X[0], X[1], { color: Q.ab, width: wd - 2 }); arrow(c, h[0], h[1], h[0], T[1], { color: Q.ab, width: wd - 2 }); vlab(c, 'H/Sx', [X[0] + (p ? 34 : 44), X[1]], Q.ab, sz - 2); vlab(c, 'H/Sy', [h[0] - (p ? 34 : 44), (h[1] + T[1]) / 2], Q.ab, sz - 2); }
      if (q === 'z') { line(c, [[h[0] - R * .3, h[1]], [h[0] + R * 1.05, h[1]]], K.INK, 1.8, [7, 6]); wedge(c, h[0], h[1], R * .42, 0, 40 * DEG, Q.ab, null, sz); label(c, '40°', h[0] + R * .55, h[1] - R * .17, { size: sz + 2, color: Q.ab }); wedge(c, h[0], h[1], R * .30, 0, -50 * DEG, Q.r, null, sz); label(c, '50°', h[0] + R * .38, h[1] + R * .20, { size: sz, color: Q.r }); line(c, [[h[0] + R * .95, h[1]], h, sh, [sh[0] - R * .9, sh[1]]], Q.r, 3); }
      if (q === 'num') { var X2 = [T[0], h[1]], G2 = [G[0], h[1]]; line(c, [T, X2], K.MUT, 1.8, [6, 5]); arrow(c, h[0], h[1], X2[0], h[1], { color: Q.ab, width: wd - 1 }); arrow(c, X2[0], h[1], G2[0], h[1], { color: Q.bg, width: wd - 1 }); arrow(c, h[0], h[1], h[0], T[1], { color: Q.ab, width: wd - 1 }); label(c, '1.87', (h[0] + X2[0]) / 2, h[1] + (p ? 20 : 26), { size: sz, color: Q.ab, align: 'center', plate: true }); label(c, '+ 1.8', (X2[0] + G2[0]) / 2, h[1] + (p ? 20 : 26), { size: sz, color: Q.bg, align: 'center', plate: true }); label(c, '1.566', h[0] - 12, (h[1] + T[1]) / 2, { size: sz, color: Q.ab, align: 'right', plate: true }); label(c, 'rω = 2.436', T[0] + 10, T[1] - (p ? 8 : 12), { size: sz - 1, color: Q.ab }); }
      if (q === 'res') { line(c, [h, [G[0] + 14, h[1]]], K.INK, 1.8, [7, 6]); line(c, [G, [G[0], h[1]]], K.MUT, 1.8, [6, 5]); wedge(c, h[0], h[1], R * .52, 0, 23.1 * DEG, Q.ag, null, sz); label(c, '23.1°', h[0] + R * .60, h[1] + (p ? 18 : 24), { size: sz, color: Q.ag, plate: true }); subt(c, ['V', 'H/G', ' = 3.99 m/s'], W - 12, p ? 22 : 30, { size: sz + 1, color: Q.ag, align: 'right' }); label(c, '1.566', G[0] + 8, (G[1] + h[1]) / 2, { size: sz - 2, color: K.MUT, plate: true }); } }
    if (on(2.2)) { dot(c, sh[0], sh[1], p ? 7 : 9, K.INK); dot(c, h[0], h[1], p ? 6 : 8, K.INK); label(c, 'Shoulder', sh[0] - (p ? 12 : 16), sh[1] + (p ? 24 : 32), { size: sz - 2, align: 'right', plate: true }); label(c, 'Hand', h[0] - (p ? 14 : 18), h[1] + (p ? 14 : 18), { size: sz - 2, align: 'right', plate: true }); }
  }, 9);
});
D.register('zpat', function (node) {
  var b = fig(node, 1180, 460, 430, 640), ax = b.ax, g = 50;
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var R = p ? 150 : 220, a = (180 - g) * DEG, sh = p ? [190, 300] : [300, H - 60], h = pol(sh[0], sh[1], R, a), k = p ? 44 : 62, vv = (90 - g) * DEG, T = add(h, v2(2.436, vv), k); line(c, [[sh[0] - R, sh[1]], [sh[0] + 30, sh[1]]], K.INK, 1.8, [7, 6]); line(c, [[h[0] - 24, h[1]], [h[0] + R * 1.05, h[1]]], K.INK, 1.8, [7, 6]); rod(c, sh, h, p ? 12 : 17); wedge(c, sh[0], sh[1], R * .32, Math.PI, a, Q.r, null, sz); label(c, d0(g) + '°', sh[0] - R * .38, sh[1] - (p ? 14 : 20), { size: sz + 2, color: Q.r, align: 'right', plate: true }); if (g < 88) wedge(c, h[0], h[1], R * .44, 0, vv, Q.ab, null, sz); arrow(c, h[0], h[1], T[0], T[1], { color: Q.ab, width: p ? 6 : 9 }); square(c, h, a - Math.PI, p ? 12 : 17, K.INK); label(c, d0(90 - g) + '°', h[0] + R * .52, h[1] + (p ? 18 : 22), { size: sz + 2, color: Q.ab, plate: true }); dot(c, sh[0], sh[1], p ? 7 : 9, K.INK); dot(c, h[0], h[1], p ? 6 : 8, K.INK); label(c, 'Shoulder', sh[0] + 14, sh[1] + (p ? 16 : 4), { size: sz - 2 }); label(c, 'Hand', h[0] - (p ? 12 : 16), h[1] + 4, { size: sz - 2, align: 'right', plate: true });
    [[90 - g, 'right: ' + d0(90 - g) + '°', Q.ab], [g, 'wrong: ' + d0(g) + '°', K.MUT]].forEach(function (r, i) { var x0 = p ? 14 + i * 208 : 600 + i * 300, y0 = p ? 372 : 70, t = v2(2.436, r[0] * DEG), s = [t[0] + 1.8, t[1]], k2 = p ? 42 : 64, o = [x0 + 8, y0 + (p ? 160 : 210)], col = i ? K.MUT : Q.ag; label(c, r[1], x0, y0, { size: sz + 1, color: i ? K.MUT : Q.ab }); var t1 = add(o, t, k2), g1 = add(t1, [1.8, 0], k2); arrow(c, o[0], o[1], t1[0], t1[1], { color: i ? K.MUT : Q.ab, width: p ? 5 : 7 }); arrow(c, t1[0], t1[1], g1[0], g1[1], { color: i ? K.MUT : Q.bg, width: p ? 5 : 7 }); arrow(c, o[0], o[1], g1[0], g1[1], { color: col, width: p ? 6 : 8 }); label(c, fmt(Math.hypot(s[0], s[1]), 2) + ' m/s', x0, o[1] + (p ? 28 : 40), { size: sz + 1, color: col }); label(c, 'at ' + fmt(Math.atan2(s[1], s[0]) / DEG, 1) + '°', x0, o[1] + (p ? 54 : 74), { size: sz + 1, color: col }); });
  }
  selfslide(node, b.ctl, 'Angle of the arm θ', 85, 50, function (q) { return d0(q) + '°'; }, function (q) { g = q; draw(); }, function (q) { return 50 + 33 * Math.sin(q * .7); }); node._draw = draw; draw();
});
D.register('pitcher', function (node) {
  var b = fig(node, 1180, 490, 430, 700), ax = b.ax, w = 4.2, v = 1.8, t = TP;
  function sp(a) { var q = v2(w * TH.r, a - Math.PI / 2); return Math.hypot(q[0] + v, q[1]); }
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var S = p ? 138 : 196, gy = p ? 330 : H - 20, x = p ? 122 : 120, a = tha(t), k = p ? 22 : 30, P; ground(c, 0, p ? W : 640, gy, K); P = thrower(c, t, x, gy, S, { floor: gy }); var sh = P('s'), h = pol(sh[0], sh[1], TH.r * S, a), q = v2(w * TH.r, a - Math.PI / 2), T = add(h, q, k), G = add(T, [v, 0], k); balls(c, h, S); if (v > .02) arrow(c, sh[0], sh[1], sh[0] + v * k, sh[1], { color: Q.bg, width: p ? 5 : 7 }); if (w > .05) arrow(c, h[0], h[1], T[0], T[1], { color: Q.ab, width: p ? 5 : 7 }); if (v > .02) arrow(c, T[0], T[1], G[0], G[1], { color: Q.bg, width: p ? 5 : 7 }); arrow(c, h[0], h[1], G[0], G[1], { color: Q.ag, width: p ? 6 : 9 });
    var th = 180 - a / DEG; part(ax, p ? 46 : 730, p ? 446 : 96, W - (p ? 14 : 24), H - (p ? 54 : 62), -20, 160, 0, 9); ax.frame({ grid: true, xticks: [0, 50, 90, 150], yticks: [0, 2, 4, 6, 8], xlabel: 'Angle of the arm θ (°)', yfmt: d0 }); subt(c, ['V', 'H/G', ' = ' + fmt(sp(a), 2) + ' m/s at ' + num(Math.atan2(q[1], q[0] + v) / DEG, 1) + '°'], p ? 14 : 690, p ? 376 : 28, { size: p ? 18 : 23, color: Q.ag }); subt(c, ['V', 'H/S', ' = rω = ' + fmt(w * TH.r, 2) + ' m/s'], p ? 14 : 690, p ? 404 : 62, { size: p ? 16 : 19, color: Q.ab }); var L = []; for (var i = -20; i <= 160; i += 4) L.push([i, sp((180 - i) * DEG)]); ax.poly([[-20, w * TH.r], [160, w * TH.r]], { color: Q.ab, width: 2, dash: [7, 6] }); ax.poly(L, { color: Q.ag, width: 4 }); dot(c, ax.X(th), ax.Y(sp(a)), 8, Q.ag);
  }
  slider(b.ctl, 'Angular velocity ω', 0, 8, .1, 4.2, function (q) { return fmt(q, 1) + ' rad/s'; }, function (q) { w = q; draw(); }); slider(b.ctl, 'Velocity of the shoulder', 0, 4, .1, 1.8, function (q) { return fmt(q, 1) + ' m/s'; }, function (q) { v = q; draw(); });
  plays(node, function (s) { t = still() ? TP : Math.max(0, Math.min(TH.T, (s % 6 - .7) / 4.6 * TH.T)); draw(); }, 2);
});

/* ============================================================
   A CHAIN OF SEGMENTS: a kick, and a walking leg
   ============================================================ */
var KK = (function () { var o = [], N = 60, T = .5, L1 = .396, L2 = .437, i, e5 = function (q) { q = Math.max(0, Math.min(1, q)); return q * q * q * (q * (6 * q - 15) + 10); }, th = function (u) { return -28 + 74 * e5(u / .80); }, kn = function (u) { return 86 - 73 * e5((u - .16) / .82); }; for (i = 0; i <= N; i++) { var u = i / N, e = 1e-3, a = th(u), k = kn(u), w1 = (th(u + e) - th(u - e)) / (2 * e * T) * DEG, w2 = ((th(u + e) - kn(u + e)) - (th(u - e) - kn(u - e))) / (2 * e * T) * DEG, s = (a - k) * DEG; o.push({ th: a, kn: k, w1: w1, w2: w2, b: [w1 * L1 * Math.cos(a * DEG), w1 * L1 * Math.sin(a * DEG)], a: [w2 * L2 * Math.cos(s), w2 * L2 * Math.sin(s)] }); } return { p: o, T: T, L1: L1, L2: L2 }; })();
D.register('two', function (node) {
  var b = fig(node, 660, 560, 430, 450, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var z = still() ? 1.1 : s % 5, u = Math.max(0, Math.min(1, (z - .4) / 3.6)), k = p ? 1 : 1.3, a2 = (112 - 60 * u) * DEG, a1 = (118 - 38 * u) * DEG, CC = [W * .34 + 60 * u * k, H - (p ? 58 : 70)], B = pol(CC[0], CC[1], 150 * k, a1), A = pol(B[0], B[1], 140 * k, a2), w = p ? 6 : 8, kv = p ? 52 : 70; line(c, [[10, CC[1]], [W - 10, CC[1]]], K.GRID, 3); rod(c, CC, B, p ? 14 : 19); rod(c, B, A, p ? 12 : 17); bow(c, CC[0], CC[1], 48 * k, a1 + .5, a1 - .5, Q.w, p ? 4 : 6, true); bow(c, B[0], B[1], 44 * k, a2 + .5, a2 - .5, Q.w, p ? 4 : 6, true);
    var f = add(CC, [1, 0], kv), vb = v2(1.0, a1 - Math.PI / 2), va = v2(1.1, a2 - Math.PI / 2), e = add(B, vb, kv), g = add(A, va, kv); arrow(c, CC[0], CC[1], f[0], f[1], { color: Q.bg, width: w }); arrow(c, B[0], B[1], e[0], e[1], { color: Q.w, width: w }); arrow(c, A[0], A[1], g[0], g[1], { color: Q.ab, width: w }); vlab(c, 'C/G', [f[0] + 8, f[1]], Q.bg, sz, 'left'); vlab(c, 'B/C', [e[0] + 8, e[1]], Q.w, sz, 'left'); vlab(c, 'A/B', [g[0] + 8, g[1]], Q.ab, sz, 'left'); [[CC, 'C', 1], [B, 'B', 0], [A, 'A', 0]].forEach(function (r) { dot(c, r[0][0], r[0][1], p ? 7 : 10, K.INK); label(c, r[1], r[0][0] - (r[2] ? 0 : p ? 22 : 30), r[0][1] + (r[2] ? (p ? 28 : 36) : -4), { size: sz + 1, align: 'center' }); });
  }, 1.1);
});
D.register('chain', function (node) {
  var b = fig(node, 1180, 500, 430, 740), ax = b.ax, v = 2, u = .72;
  function tot(i) { var q = KK.p[i]; return Math.hypot(v + q.b[0] + q.a[0], q.b[1] + q.a[1]); }
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var i = Math.round(u * 60), q = KK.p[i], S = p ? 262 : 440, x = p ? 196 : 250, y = p ? 40 : 46, J = legs(c, x, y, S, q.th, q.kn), k = p ? 12 : 17, w = p ? 5 : 7, h = [x, y]; line(c, [h, J.k, J.a], K.INK, 2, [6, 5]); var a1 = add(J.a, [v, 0], k), a2 = add(a1, q.b, k), a3 = add(a2, q.a, k); if (v > .02) { arrow(c, h[0], h[1], h[0] + v * k, h[1], { color: Q.bg, width: w }); arrow(c, J.a[0], J.a[1], a1[0], a1[1], { color: Q.bg, width: w }); } arrow(c, a1[0], a1[1], a2[0], a2[1], { color: Q.w, width: w }); arrow(c, a2[0], a2[1], a3[0], a3[1], { color: Q.ab, width: w }); arrow(c, J.a[0], J.a[1], a3[0], a3[1], { color: Q.ag, width: w + 2 }); [[h, 'C  hip'], [J.k, 'B  knee'], [J.a, 'A  ankle']].forEach(function (r) { dot(c, r[0][0], r[0][1], p ? 5 : 7, K.INK); label(c, r[1], Math.max(p ? 62 : 76, r[0][0] - (p ? 12 : 18)), r[0][1] + (r[1][0] === 'C' ? -4 : r[0][0] < 74 ? -26 : 6), { size: sz - 3, align: 'right', plate: true }); });
    part(ax, p ? 40 : 700, p ? 462 : 120, W - (p ? 14 : 24), H - (p ? 54 : 62), 0, KK.T, 0, 14); ax.frame({ grid: true, xticks: [0, .1, .2, .3, .4, .5], yticks: [0, 5, 10], xlabel: 'Time (s)', yfmt: d0 }); label(c, 'speed over the ground (m/s)', p ? 14 : 660, p ? 376 : 24, { size: p ? 16 : 19, color: K.MUT }); [['hip ' + fmt(v, 1), Q.bg, function () { return v; }], ['knee ' + fmt(Math.hypot(v + q.b[0], q.b[1]), 1), Q.w, function (j) { var g = KK.p[j]; return Math.hypot(v + g.b[0], g.b[1]); }], ['ankle ' + fmt(tot(i), 1), Q.ag, tot]].forEach(function (r, n) { label(c, r[0], p ? 14 + n * 128 : 660 + n * 160, p ? 406 : 64, { size: sz + 1, color: r[1] }); ax.poly(KK.p.map(function (g, j) { return [j / 60 * KK.T, r[2](j)]; }), { color: r[1], width: 4 }); dot(c, ax.X(u * KK.T), ax.Y(r[2](i)), 7, r[1]); });
  }
  slider(b.ctl, 'Velocity of the hip', 0, 5, .1, 2, function (q) { return fmt(q, 1) + ' m/s'; }, function (q) { v = q; draw(); }); plays(node, function (s) { u = still() ? .72 : Math.max(0, Math.min(1, (s % 5.4 - .6) / 3.8)); draw(); }, .72);
});
D.register('trio', function (node) {
  var b = fig(node, 660, 330, 430, 290, false), ax = b.ax; plays(node, function (s) { var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, S = p ? 116 : 142, gy = H - 22, u = s || 0; ax.clear(); ground(c, 0, W, gy, K); who(c, 'walk', u / 1.6, W * .15, gy, S, { floor: gy }); who(c, 'run', u / 1.1, W * .40, gy, S, { floor: gy, alt: 0 }); thrower(c, Math.max(0, Math.min(TH.T, (u % 4 - .5) / 2.4)), W * .64, gy, S, { floor: gy }); }, .4);
});
function wat(a, u) { var x = ((u % 1) + 1) % 1 * 60, i = Math.floor(x), f = x - i; return [a[i][0] + (a[i + 1][0] - a[i][0]) * f, a[i][1] + (a[i + 1][1] - a[i][1]) * f]; }
function mg(v) { return Math.hypot(v[0], v[1]); }
D.register('feet', function (node) {
  var b = fig(node, 660, 570, 430, 600, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 15 : 17; ax.clear(); var u = still() ? .8 : s / 3.2, S = p ? 124 : 232, gy = p ? 262 : H - 26, x = p ? 110 : 122; if (p) S = 140; ground(c, 0, p ? W : 236, gy, K); who(c, 'walk', u, x, gy, S, { floor: gy }); var P = spt('walk', u), f = function (a, d, e) { return [x + (a[0] + (e[0] - a[0]) * d) * S, gy - (a[1] + (e[1] - a[1]) * d) * S]; }; [[f(P.h, -.12, P.k), 'pelvis'], [f(P.h, .55, P.k), 'thigh'], [f(P.k, .45, P.a), 'shank']].forEach(function (r) { c.save(); c.fillStyle = Q.r; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(r[0][0] - 8, r[0][1] - 6, 16, 12, 3); c.fill(); c.stroke(); c.restore(); if (p) label(c, r[1], r[0][0] + 60, r[0][1], { size: 15, color: Q.r }); });
    [['relative to the ground (m/s)', 0], ['relative to the pelvis (m/s)', 1]].forEach(function (r) { var y0 = p ? 300 + r[1] * 160 : 40 + r[1] * 276, y1 = y0 + (p ? 104 : 186), lo = r[1] ? -2.4 : 0, hi = r[1] ? 3.2 : 4.6; part(ax, p ? 40 : 292, y0, W - 10, y1, 0, 3, lo, hi); ax.frame({ grid: true, xticks: [], yticks: r[1] ? [-2, 0, 2] : [0, 2, 4], yfmt: d0 }); label(c, r[0], p ? 40 : 292, y0 - (p ? 13 : 16), { size: sz, color: K.MUT }); [['ankR', Q.ag], ['ankL', Q.ab], ['pel', Q.bg]].forEach(function (g) { var L = [], i; for (i = 0; i <= 90; i++) { var t = i / 30, a = wat(WD.v[g[0]], t), z = wat(WD.v.pel, t); L.push([t, r[1] ? a[0] - z[0] : a[0]]); } ax.poly(L, { color: g[1], width: 3 }); var tu = (u % 3 + 3) % 3, aa = wat(WD.v[g[0]], tu)[0] - (r[1] ? wat(WD.v.pel, tu)[0] : 0); dot(c, ax.X(tu), ax.Y(aa), 5, g[1]); }); });
    [['right foot', Q.ag], ['left foot', Q.ab], ['pelvis', Q.bg]].forEach(function (r, i) { label(c, r[0], p ? 40 + i * 120 : 292 + i * 120, H - (p ? 14 : 36), { size: sz + 1, color: r[1] }); });
  }, .8);
});
D.register('gait', function (node) {
  var b = fig(node, 1180, 500, 430, 760), ax = b.ax, u = .22;
  function draw() {
    var c = ax.c, K = C(), Q = VC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var S = p ? 206 : 268, gy = p ? 386 : H - 24, x = p ? 150 : 200; ground(c, 0, p ? W : 620, gy, K); who(c, 'walk', u, x, gy, S, { floor: gy }); var P = spt('walk', u), f = function (a) { return [x + a[0] * S, gy - a[1] * S]; }, h = f(P.h), kn = f(P.k), a = f(P.a), vh = wat(WD.v.hipR, u), vk = wat(WD.v.kneeR, u), va = wat(WD.v.ankR, u), k = p ? 42 : 66, w = p ? 5 : 7; line(c, [h, kn, a], K.INK, 3); [h, kn, a].forEach(function (q) { dot(c, q[0], q[1], p ? 4 : 6, K.INK); });
    var o = [a[0], a[1] - (p ? 16 : 24)], o1 = add(o, vh, k), o2 = add(o1, [vk[0] - vh[0], vk[1] - vh[1]], k), o3 = add(o2, [va[0] - vk[0], va[1] - vk[1]], k); arrow(c, o[0], o[1], o1[0], o1[1], { color: Q.bg, width: w }); arrow(c, o1[0], o1[1], o2[0], o2[1], { color: Q.w, width: w }); arrow(c, o2[0], o2[1], o3[0], o3[1], { color: Q.ab, width: w }); if (mg(va) > .12) arrow(c, a[0], a[1], a[0] + o3[0] - o[0], a[1] + o3[1] - o[1], { color: Q.ag, width: w + 2 });
    var X = p ? 14 : 380, Y = p ? 20 : 28; [['F/G', Q.ag, ''], ['F/K', Q.ab, 'foot about knee'], ['K/H', Q.w, 'knee about hip'], ['H/G', Q.bg, 'hip over the ground']].forEach(function (r, i) { var yy = p ? 22 + i * 24 : Y + i * 32, xx = p ? 218 : X; subt(c, [i ? (i === 1 ? '= V' : '+ V') : 'V', r[0]], xx, yy, { size: sz, color: r[1] }); if (!p && r[2]) label(c, r[2], xx + 92, yy, { size: 16, color: K.MUT }); });
    part(ax, p ? 40 : 720, p ? 474 : 74, W - (p ? 14 : 24), H - (p ? 54 : 62), 0, 100, 0, 4.4); ax.frame({ grid: true, xticks: [0, 25, 50, 75, 100], yticks: [0, 1, 2, 3, 4], xlabel: 'Part of the stride (%)', yfmt: d0 }); label(c, 'foot ' + fmt(mg(va), 1) + ' m/s', p ? 14 : 690, p ? 444 : 32, { size: sz + 3, color: Q.ag }); label(c, 'hip ' + fmt(mg(vh), 1) + ' m/s', p ? 180 : 880, p ? 444 : 32, { size: sz + 3, color: Q.bg }); [['ankR', Q.ag, 4], ['hipR', Q.bg, 3]].forEach(function (r) { ax.poly(WD.v[r[0]].map(function (v, i) { return [i / .6, mg(v)]; }), { color: r[1], width: r[2] }); dot(c, ax.X(u % 1 * 100), ax.Y(mg(wat(WD.v[r[0]], u))), 7, r[1]); });
  }
  selfslide(node, b.ctl, 'Part of the stride', 100, 82, function (q) { return d0(q) + ' %'; }, function (q) { u = Math.min(.999, q / 100); draw(); }, function (q) { return q * 21 % 100; }); node._draw = draw; u = .82; draw();
});


D.boot();

})();
