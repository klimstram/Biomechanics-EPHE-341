/* ============================================================
   EPHE 341 — Angular kinematics
   Interactive figures. Needs deck-core.js. No other dependencies.
   One colour for each quantity: angle and distance blue, velocity green,
   acceleration red, radius orange. Measured data: one stride of walking and one
   of running (SUSU youth motion dataset), and the signal of a sensor on the
   wheel of a racing wheelchair. The rest is calculated from the numbers of the
   problems on the slides.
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
var PM = {"walk":{"n":30,"w":344,"h":540,"r":7,"s":300,"x0":-0.5533,"z1":1.7687,"p":[{"com":[0.03,1.005]},{"com":[0.033,1.006]},{"com":[0.034,1.01]},{"com":[0.034,1.015]},{"com":[0.033,1.022]},{"com":[0.029,1.031]},{"com":[0.025,1.037]},{"com":[0.022,1.04]},{"com":[0.019,1.039]},{"com":[0.017,1.035]},{"com":[0.016,1.028]},{"com":[0.016,1.021]},{"com":[0.009,1.011]},{"com":[0.015,1.008]},{"com":[0.017,1.005]},{"com":[0.021,1.005]},{"com":[0.026,1.007]},{"com":[0.032,1.011]},{"com":[0.035,1.015]},{"com":[0.035,1.021]},{"com":[0.034,1.028]},{"com":[0.032,1.035]},{"com":[0.029,1.038]},{"com":[0.026,1.038]},{"com":[0.024,1.035]},{"com":[0.022,1.031]},{"com":[0.022,1.025]},{"com":[0.024,1.018]},{"com":[0.025,1.012]},{"com":[0.026,1.008]}],"alt":1},"run":{"n":24,"w":256,"h":444,"r":7,"s":240,"x0":-0.5811,"z1":1.8022,"p":[{"com":[0.028,1.033]},{"com":[0.03,1.009]},{"com":[0.027,0.988]},{"com":[0.023,0.973]},{"com":[0.021,0.97]},{"com":[0.017,0.978]},{"com":[0.012,0.995]},{"com":[0.01,1.016]},{"com":[0.011,1.037]},{"com":[0.011,1.051]},{"com":[0.013,1.054]},{"com":[0.018,1.049]},{"com":[0.02,1.036]},{"com":[0.023,1.015]},{"com":[0.025,0.996]},{"com":[0.026,0.984]},{"com":[0.025,0.982]},{"com":[0.021,0.991]},{"com":[0.016,1.01]},{"com":[0.011,1.034]},{"com":[0.012,1.053]},{"com":[0.015,1.064]},{"com":[0.02,1.063]},{"com":[0.024,1.053]}],"alt":1},"fast":{"n":24,"w":292,"h":444,"r":7,"s":240,"x0":-0.6251,"z1":1.8053,"p":[{"com":[0.047,1.048]},{"com":[0.054,1.026]},{"com":[0.057,1.01]},{"com":[0.056,0.998]},{"com":[0.054,0.997]},{"com":[0.049,1.008]},{"com":[0.041,1.027]},{"com":[0.037,1.045]},{"com":[0.032,1.063]},{"com":[0.029,1.073]},{"com":[0.029,1.073]},{"com":[0.032,1.067]},{"com":[0.044,1.052]},{"com":[0.049,1.033]},{"com":[0.057,1.02]},{"com":[0.059,1.011]},{"com":[0.057,1.011]},{"com":[0.05,1.023]},{"com":[0.038,1.044]},{"com":[0.035,1.065]},{"com":[0.032,1.082]},{"com":[0.033,1.088]},{"com":[0.032,1.084]},{"com":[0.034,1.07]}],"alt":1},"knee":{"n":22,"w":680,"h":532,"r":5,"s":640,"x0":-0.1055,"z1":0.1005,"p":[{"ar":[0.76,-0.339],"kr":[0.371,-0.138]},{"ar":[0.746,-0.364],"kr":[0.371,-0.138]},{"ar":[0.731,-0.389],"kr":[0.371,-0.138]},{"ar":[0.714,-0.413],"kr":[0.371,-0.138]},{"ar":[0.695,-0.435],"kr":[0.371,-0.138]},{"ar":[0.675,-0.457],"kr":[0.371,-0.138]},{"ar":[0.654,-0.476],"kr":[0.371,-0.138]},{"ar":[0.632,-0.494],"kr":[0.371,-0.138]},{"ar":[0.608,-0.511],"kr":[0.371,-0.138]},{"ar":[0.584,-0.526],"kr":[0.371,-0.138]},{"ar":[0.558,-0.539],"kr":[0.371,-0.138]},{"ar":[0.531,-0.551],"kr":[0.371,-0.138]},{"ar":[0.504,-0.561],"kr":[0.371,-0.138]},{"ar":[0.477,-0.568],"kr":[0.371,-0.138]},{"ar":[0.448,-0.574],"kr":[0.371,-0.138]},{"ar":[0.42,-0.578],"kr":[0.371,-0.138]},{"ar":[0.391,-0.58],"kr":[0.371,-0.138]},{"ar":[0.362,-0.58],"kr":[0.371,-0.138]},{"ar":[0.333,-0.578],"kr":[0.371,-0.138]},{"ar":[0.305,-0.574],"kr":[0.371,-0.138]},{"ar":[0.276,-0.569],"kr":[0.371,-0.138]},{"ar":[0.248,-0.561],"kr":[0.371,-0.138]}]},"curl":{"n":22,"w":456,"h":488,"r":5,"s":520,"x0":-0.26,"z1":1.8,"p":[{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.081,0.78]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.111,0.788]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.141,0.799]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.169,0.813]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.196,0.829]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.222,0.848]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.245,0.869]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.267,0.892]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.286,0.918]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.303,0.945]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.318,0.973]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.33,1.003]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.339,1.034]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.345,1.065]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.349,1.097]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.349,1.129]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.347,1.161]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.342,1.193]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.334,1.224]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.323,1.255]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.309,1.284]},{"e":[0.007,1.124],"s":[-0.012,1.371],"h":[0.293,1.312]}]},"giant":{"n":1,"w":184,"h":708,"r":1,"s":300,"x0":-0.3,"z1":2.161394238755872,"p":[{"g":[0.026,2.061],"com":[0.014,1.09],"a":[0.0,0.069]}]},"top":{"n":1,"w":520,"h":420,"r":1,"s":420,"x0":-0.62,"z1":0.5,"p":[{"g":[0.386,0.0]}]},"hand":{"n":1,"w":480,"h":480,"r":1,"s":1411.764705882353,"x0":-0.17,"z1":0.17,"p":[{"c":[0,0]}]}};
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
var PNM = {}; window.CAST = {"walk": "kenji", "run": "amara", "fast": "mateo", "curl": "marcus", "giant": "liam", "knee": "samuel", "top": "joseph"};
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
var DEG = Math.PI / 180, TAU = 2 * Math.PI, SP = {"walk":{"th":[21.6,21.0,20.4,19.7,18.6,17.3,15.7,14.0,12.2,10.3,8.4,6.5,4.5,2.6,0.9,-0.8,-2.3,-3.8,-5.2,-6.7,-8.2,-9.7,-11.1,-12.4,-13.5,-14.4,-15.2,-15.9,-16.1,-15.8,-14.6,-12.7,-10.2,-7.5,-4.5,-1.4,1.9,5.3,8.7,12.0,15.1,18.1,20.9,23.4,25.7,27.6,29.1,30.1,30.7,30.6,29.9,28.9,27.5,26.1,24.9,24.3,24.1,24.0,23.4,22.6,21.6],"sh":[-0.3,-2.8,-5.3,-7.7,-9.7,-11.4,-12.7,-13.7,-14.5,-15.3,-16.0,-16.6,-17.2,-17.8,-18.5,-19.4,-20.3,-21.4,-22.5,-23.6,-24.8,-26.2,-27.8,-29.6,-31.5,-33.5,-35.7,-38.2,-41.0,-44.2,-47.8,-51.7,-55.8,-59.6,-62.9,-65.6,-67.4,-68.3,-68.2,-67.2,-65.3,-62.6,-59.3,-55.4,-51.1,-46.2,-40.7,-34.7,-28.1,-21.1,-13.7,-6.2,0.8,6.9,11.0,12.0,10.6,8.0,5.4,3.0,-0.3],"ft":[96.5,95.3,94.7,94.4,94.1,93.7,93.4,93.1,92.9,92.7,92.4,92.1,91.8,91.3,90.7,90.1,89.3,88.5,87.7,86.9,86.2,85.3,84.4,83.2,81.7,80.0,78.0,75.5,72.0,67.2,60.6,51.9,41.7,31.5,23.7,19.8,19.8,22.2,25.1,28.4,32.4,37.0,42.2,47.7,53.5,59.7,66.1,72.9,79.9,87.0,94.0,100.8,107.2,112.6,116.6,117.5,114.9,109.7,104.2,99.8,96.5],"p":[{"t":[0.0292,1.4476],"h":[0.006,0.8809],"k":[0.2212,0.5168],"a":[0.1674,0.078],"e":[0.1195,0.029],"o":[0.3456,0.047]},{"t":[0.0271,1.4504],"h":[0.0069,0.8878],"k":[0.2075,0.5156],"a":[0.1267,0.0804],"e":[0.0775,0.033],"o":[0.3039,0.0439]},{"t":[0.0254,1.4544],"h":[0.0027,0.8965],"k":[0.1818,0.5134],"a":[0.0805,0.0827],"e":[0.0307,0.0359],"o":[0.257,0.0438]},{"t":[0.0225,1.4587],"h":[-0.0027,0.9022],"k":[0.1567,0.5106],"a":[0.035,0.0855],"e":[-0.0152,0.0395],"o":[0.2109,0.0443]},{"t":[0.0183,1.4658],"h":[-0.0093,0.9079],"k":[0.1286,0.5084],"a":[-0.0096,0.0887],"e":[-0.0602,0.0432],"o":[0.1657,0.0454]},{"t":[0.0132,1.4748],"h":[-0.017,0.9155],"k":[0.0923,0.5074],"a":[-0.0557,0.0913],"e":[-0.1067,0.0465],"o":[0.1189,0.0461]},{"t":[0.0079,1.4819],"h":[-0.0242,0.9213],"k":[0.0552,0.5069],"a":[-0.1011,0.0941],"e":[-0.1526,0.05],"o":[0.0721,0.046]},{"t":[0.0046,1.485],"h":[-0.0314,0.9235],"k":[0.0234,0.5057],"a":[-0.1454,0.0979],"e":[-0.1974,0.0551],"o":[0.0262,0.046]},{"t":[0.0039,1.484],"h":[-0.039,0.9221],"k":[-0.0026,0.5031],"a":[-0.1883,0.1031],"e":[-0.2413,0.0619],"o":[-0.0189,0.046]},{"t":[0.0065,1.48],"h":[-0.0463,0.919],"k":[-0.0273,0.4998],"a":[-0.2303,0.1085],"e":[-0.2842,0.0692],"o":[-0.0631,0.0456]},{"t":[0.0106,1.4734],"h":[-0.0517,0.9141],"k":[-0.0526,0.4955],"a":[-0.2725,0.1136],"e":[-0.3274,0.0763],"o":[-0.1077,0.045]},{"t":[0.0129,1.4656],"h":[-0.0534,0.9076],"k":[-0.0775,0.49],"a":[-0.3152,0.1194],"e":[-0.3714,0.0842],"o":[-0.1526,0.0442]},{"t":[0.0156,1.4576],"h":[-0.0526,0.9012],"k":[-0.1013,0.4852],"a":[-0.3562,0.127],"e":[-0.4143,0.0954],"o":[-0.1972,0.0422]},{"t":[0.019,1.4518],"h":[-0.0483,0.8951],"k":[-0.1207,0.4818],"a":[-0.3935,0.1378],"e":[-0.4543,0.1116],"o":[-0.2409,0.0389]},{"t":[0.0247,1.4494],"h":[-0.0384,0.8901],"k":[-0.132,0.4801],"a":[-0.4236,0.1523],"e":[-0.4876,0.1352],"o":[-0.2835,0.0326]},{"t":[0.0304,1.4498],"h":[-0.0257,0.8875],"k":[-0.1242,0.4776],"a":[-0.4388,0.1733],"e":[-0.5048,0.1717],"o":[-0.3265,0.024]},{"t":[0.0359,1.4529],"h":[-0.0165,0.8872],"k":[-0.0884,0.4707],"a":[-0.4333,0.2046],"e":[-0.495,0.2241],"o":[-0.3682,0.0271]},{"t":[0.0434,1.4566],"h":[-0.0102,0.888],"k":[-0.0335,0.4658],"a":[-0.4061,0.2423],"e":[-0.4592,0.2775],"o":[-0.3812,0.0536]},{"t":[0.0468,1.4603],"h":[-0.0077,0.8908],"k":[0.0221,0.4694],"a":[-0.3653,0.2738],"e":[-0.4176,0.3107],"o":[-0.3448,0.0845]},{"t":[0.045,1.4663],"h":[-0.0093,0.8974],"k":[0.0721,0.4836],"a":[-0.3165,0.2902],"e":[-0.3708,0.3225],"o":[-0.2841,0.1028]},{"t":[0.0419,1.4744],"h":[-0.0112,0.9063],"k":[0.1163,0.5052],"a":[-0.2609,0.2891],"e":[-0.3202,0.3145],"o":[-0.2102,0.1064]},{"t":[0.038,1.4812],"h":[-0.0137,0.9141],"k":[0.1521,0.5277],"a":[-0.2003,0.2713],"e":[-0.2653,0.2855],"o":[-0.121,0.0997]},{"t":[0.0335,1.4842],"h":[-0.0169,0.9179],"k":[0.1789,0.5459],"a":[-0.1356,0.2412],"e":[-0.2024,0.2411],"o":[-0.0251,0.0895]},{"t":[0.0292,1.4839],"h":[-0.0197,0.918],"k":[0.1958,0.557],"a":[-0.0635,0.2013],"e":[-0.1284,0.1855],"o":[0.0754,0.0787]},{"t":[0.0274,1.4811],"h":[-0.0223,0.9148],"k":[0.2013,0.5585],"a":[0.017,0.1569],"e":[-0.0422,0.1254],"o":[0.1782,0.0716]},{"t":[0.0284,1.4766],"h":[-0.0237,0.9092],"k":[0.1969,0.5508],"a":[0.1034,0.1181],"e":[0.0532,0.0722],"o":[0.2787,0.0764]},{"t":[0.0305,1.4699],"h":[-0.0218,0.9014],"k":[0.1927,0.5384],"a":[0.1835,0.097],"e":[0.1447,0.0399],"o":[0.3631,0.0992]},{"t":[0.0324,1.4616],"h":[-0.0163,0.8919],"k":[0.2008,0.5293],"a":[0.2346,0.0919],"e":[0.2054,0.0287],"o":[0.4101,0.125]},{"t":[0.0326,1.4542],"h":[-0.0102,0.8841],"k":[0.2101,0.5232],"a":[0.2321,0.0843],"e":[0.201,0.0223],"o":[0.4077,0.1107]},{"t":[0.0316,1.4492],"h":[-0.0017,0.8802],"k":[0.2173,0.5186],"a":[0.2017,0.0775],"e":[0.16,0.0227],"o":[0.381,0.0695]}]},"run":{"th":[22.3,22.0,22.2,22.8,23.5,23.9,23.5,22.3,20.5,18.3,15.8,13.2,10.3,7.4,4.3,1.4,-1.5,-4.3,-7.0,-9.5,-12.0,-14.1,-15.9,-17.2,-17.9,-18.1,-17.9,-17.3,-16.4,-15.3,-13.7,-11.8,-9.7,-7.2,-4.4,-1.2,2.3,6.2,10.2,14.2,18.0,21.5,24.5,27.0,29.0,30.5,31.5,32.2,32.4,32.2,31.6,30.7,29.6,28.4,27.2,26.1,25.2,24.3,23.5,22.8,22.3],"sh":[8.1,5.8,2.7,-1.2,-5.5,-9.7,-13.4,-16.7,-19.5,-22.0,-24.3,-26.1,-27.5,-28.6,-29.5,-30.2,-30.7,-31.2,-31.5,-31.6,-31.9,-32.4,-33.3,-34.7,-36.7,-39.2,-41.9,-44.7,-47.5,-50.1,-55.3,-58.5,-61.5,-64.3,-66.6,-68.4,-69.4,-69.6,-68.9,-67.2,-64.8,-61.6,-57.8,-53.5,-48.8,-43.8,-38.6,-33.3,-27.9,-22.5,-17.1,-11.8,-6.7,-1.9,2.2,5.6,8.1,9.5,9.9,9.4,8.1],"ft":[106.4,101.7,96.6,92.0,88.7,86.7,85.6,85.1,84.8,84.6,84.4,83.9,83.0,81.6,79.4,76.5,72.8,68.2,62.7,56.3,49.3,42.1,35.3,29.5,25.3,22.7,21.5,20.9,20.5,20.1,15.5,14.4,13.3,12.7,12.8,13.7,15.6,18.2,21.5,25.5,29.9,34.8,40.1,45.7,51.6,57.6,63.5,69.4,75.0,80.4,85.4,90.2,94.8,99.1,103.1,106.5,109.1,110.8,111.0,109.6,106.4],"p":[{"t":[0.0489,1.4696],"h":[0.0095,0.9038],"k":[0.2069,0.5309],"a":[0.2378,0.0906],"e":[0.204,0.0311],"o":[0.4095,0.1039]},{"t":[0.0511,1.4436],"h":[0.001,0.8837],"k":[0.2123,0.5185],"a":[0.1821,0.0805],"e":[0.1369,0.0301],"o":[0.3566,0.0551]},{"t":[0.0476,1.4208],"h":[-0.0166,0.8697],"k":[0.2024,0.5092],"a":[0.1072,0.0843],"e":[0.057,0.0396],"o":[0.2787,0.0386]},{"t":[0.0423,1.4055],"h":[-0.0306,0.8585],"k":[0.1782,0.4925],"a":[0.025,0.0879],"e":[-0.0258,0.0441],"o":[0.1955,0.039]},{"t":[0.0395,1.4016],"h":[-0.0376,0.8555],"k":[0.1354,0.4721],"a":[-0.0591,0.088],"e":[-0.1101,0.0447],"o":[0.1109,0.0376]},{"t":[0.0337,1.4112],"h":[-0.043,0.862],"k":[0.0746,0.4595],"a":[-0.1418,0.0886],"e":[-0.1946,0.0478],"o":[0.0265,0.0304]},{"t":[0.0266,1.4306],"h":[-0.045,0.8746],"k":[0.0106,0.4605],"a":[-0.2183,0.0965],"e":[-0.276,0.0636],"o":[-0.0573,0.0151]},{"t":[0.0248,1.4546],"h":[-0.0422,0.8923],"k":[-0.0502,0.4757],"a":[-0.283,0.1134],"e":[-0.3466,0.0962],"o":[-0.1437,-0.0062]},{"t":[0.0264,1.4776],"h":[-0.0349,0.9119],"k":[-0.1009,0.5013],"a":[-0.3325,0.1373],"e":[-0.3975,0.141],"o":[-0.232,-0.0203]},{"t":[0.0269,1.4934],"h":[-0.0254,0.9269],"k":[-0.1277,0.5252],"a":[-0.371,0.1682],"e":[-0.4317,0.1896],"o":[-0.3107,-0.0111]},{"t":[0.0295,1.4965],"h":[-0.0168,0.9312],"k":[-0.1324,0.5341],"a":[-0.4033,0.1985],"e":[-0.4587,0.2281],"o":[-0.3644,0.0127]},{"t":[0.0352,1.4906],"h":[-0.0099,0.9264],"k":[-0.1189,0.527],"a":[-0.4249,0.2251],"e":[-0.4793,0.2572],"o":[-0.392,0.0378]},{"t":[0.0383,1.4776],"h":[-0.0055,0.9139],"k":[-0.0866,0.5057],"a":[-0.4283,0.2483],"e":[-0.4827,0.2806],"o":[-0.3959,0.061]},{"t":[0.038,1.4568],"h":[-0.0034,0.8908],"k":[-0.0364,0.4725],"a":[-0.4082,0.2663],"e":[-0.4632,0.297],"o":[-0.3718,0.0799]},{"t":[0.0398,1.435],"h":[-0.0045,0.8648],"k":[0.031,0.4443],"a":[-0.3625,0.284],"e":[-0.4183,0.3124],"o":[-0.3206,0.099]},{"t":[0.0446,1.4212],"h":[-0.0097,0.8511],"k":[0.106,0.4445],"a":[-0.2944,0.2932],"e":[-0.3509,0.3195],"o":[-0.2475,0.1098]},{"t":[0.0455,1.4182],"h":[-0.0167,0.8507],"k":[0.1705,0.4716],"a":[-0.2177,0.2832],"e":[-0.2761,0.3022],"o":[-0.1542,0.1063]},{"t":[0.0419,1.4271],"h":[-0.0183,0.8619],"k":[0.2182,0.5113],"a":[-0.1378,0.2628],"e":[-0.1981,0.2681],"o":[-0.0465,0.103]},{"t":[0.0341,1.4466],"h":[-0.0139,0.8832],"k":[0.2472,0.5505],"a":[-0.0549,0.2361],"e":[-0.1154,0.224],"o":[0.0688,0.1061]},{"t":[0.0276,1.47],"h":[-0.0075,0.9072],"k":[0.2583,0.5784],"a":[0.0306,0.2049],"e":[-0.026,0.1761],"o":[0.1796,0.1126]},{"t":[0.0261,1.4901],"h":[0.0008,0.9268],"k":[0.2544,0.5884],"a":[0.1165,0.1721],"e":[0.0662,0.1298],"o":[0.281,0.1182]},{"t":[0.029,1.5015],"h":[0.0074,0.9371],"k":[0.2374,0.5823],"a":[0.1945,0.1445],"e":[0.1526,0.0919],"o":[0.3654,0.1273]},{"t":[0.0358,1.5015],"h":[0.0097,0.9352],"k":[0.2162,0.5664],"a":[0.2476,0.1264],"e":[0.2145,0.0668],"o":[0.4166,0.1403]},{"t":[0.0431,1.4904],"h":[0.0102,0.923],"k":[0.2058,0.5486],"a":[0.2621,0.1104],"e":[0.2336,0.0479],"o":[0.4283,0.1393]}]},"fast":{"p":[{"t":[0.0881,1.4749],"h":[0.0095,0.9158],"k":[0.1726,0.5259],"a":[0.2378,0.0906],"kl":[-0.0409,0.5177],"al":[-0.4435,0.3462],"hl":[0.0278,0.9349]},{"t":[0.09,1.448],"h":[0.001,0.8957],"k":[0.1891,0.5172],"a":[0.1821,0.0805],"kl":[0.0686,0.485],"al":[-0.3637,0.4237],"hl":[0.0263,0.9056]},{"t":[0.0863,1.4244],"h":[-0.0166,0.8816],"k":[0.1842,0.5098],"a":[0.1072,0.0843],"kl":[0.1761,0.4854],"al":[-0.2578,0.5352],"hl":[0.0196,0.8776]},{"t":[0.0809,1.4083],"h":[-0.0306,0.8705],"k":[0.1619,0.4946],"a":[0.025,0.0879],"kl":[0.2634,0.5243],"al":[-0.1737,0.5283],"hl":[0.0103,0.8623]},{"t":[0.0779,1.4039],"h":[-0.0376,0.8674],"k":[0.1197,0.4763],"a":[-0.0591,0.088],"kl":[0.32,0.5843],"al":[-0.1069,0.4937],"hl":[0.0011,0.8605]},{"t":[0.0721,1.4137],"h":[-0.043,0.874],"k":[0.0583,0.4661],"a":[-0.1418,0.0886],"kl":[0.3512,0.6417],"al":[-0.0583,0.492],"hl":[-0.0022,0.8713]},{"t":[0.0653,1.4339],"h":[-0.045,0.8866],"k":[-0.0081,0.4694],"a":[-0.2183,0.0965],"kl":[0.364,0.6791],"al":[-0.0384,0.5112],"hl":[0.0014,0.8931]},{"t":[0.0636,1.4586],"h":[-0.0422,0.9043],"k":[-0.0729,0.4881],"a":[-0.283,0.1134],"kl":[0.357,0.6849],"al":[0.0351,0.3885],"hl":[0.0086,0.9206]},{"t":[0.0653,1.4822],"h":[-0.0349,0.9238],"k":[-0.1775,0.5351],"a":[-0.3986,0.1658],"kl":[0.326,0.6595],"al":[0.1809,0.2429],"hl":[0.0172,0.9454]},{"t":[0.066,1.4987],"h":[-0.0254,0.9389],"k":[-0.2175,0.5737],"a":[-0.4455,0.2082],"kl":[0.246,0.6008],"al":[0.2989,0.1613],"hl":[0.0238,0.9594]},{"t":[0.0686,1.5024],"h":[-0.0168,0.9431],"k":[-0.1777,0.562],"a":[-0.4755,0.2548],"kl":[0.1639,0.559],"al":[0.2794,0.1318],"hl":[0.0283,0.9593]},{"t":[0.0743,1.4966],"h":[-0.0099,0.9383],"k":[-0.1277,0.5402],"a":[-0.4804,0.3012],"kl":[0.135,0.5418],"al":[0.2153,0.1065],"hl":[0.0324,0.9519]},{"t":[0.0774,1.4835],"h":[-0.0055,0.9259],"k":[-0.0304,0.5081],"a":[-0.4079,0.3114],"kl":[0.1334,0.5278],"al":[0.2094,0.0918],"hl":[0.035,0.9387]},{"t":[0.0771,1.4624],"h":[-0.0034,0.9028],"k":[0.078,0.4893],"a":[-0.335,0.3835],"kl":[0.099,0.5047],"al":[0.1418,0.0642],"hl":[0.032,0.922]},{"t":[0.0788,1.4396],"h":[-0.0045,0.8768],"k":[0.1874,0.5001],"a":[-0.2421,0.511],"kl":[0.1301,0.5016],"al":[0.0521,0.0658],"hl":[0.0185,0.9086]},{"t":[0.0833,1.4245],"h":[-0.0097,0.8631],"k":[0.2706,0.5479],"a":[-0.1562,0.5157],"kl":[0.1042,0.4899],"al":[-0.0378,0.0709],"hl":[0.0037,0.8999]},{"t":[0.084,1.4209],"h":[-0.0167,0.8627],"k":[0.3211,0.6151],"a":[-0.0857,0.4876],"kl":[0.0561,0.4777],"al":[-0.1222,0.0732],"hl":[-0.0044,0.8958]},{"t":[0.0806,1.43],"h":[-0.0183,0.8739],"k":[0.3487,0.676],"a":[-0.0351,0.491],"kl":[-0.0163,0.4773],"al":[-0.205,0.0779],"hl":[-0.007,0.9001]},{"t":[0.0731,1.4508],"h":[-0.0139,0.8951],"k":[0.3614,0.7137],"a":[-0.013,0.5117],"kl":[-0.1255,0.5073],"al":[-0.2818,0.094],"hl":[-0.0051,0.9121]},{"t":[0.0668,1.4756],"h":[-0.0075,0.9192],"k":[0.3597,0.7196],"a":[0.0286,0.4521],"kl":[-0.1522,0.5366],"al":[-0.3371,0.1359],"hl":[0.0001,0.9299]},{"t":[0.0655,1.4967],"h":[0.0008,0.9388],"k":[0.3406,0.6924],"a":[0.137,0.3134],"kl":[-0.1991,0.5815],"al":[-0.439,0.2125],"hl":[0.0075,0.9481]},{"t":[0.0684,1.5087],"h":[0.0074,0.9491],"k":[0.2974,0.6428],"a":[0.2301,0.212],"kl":[-0.2159,0.6084],"al":[-0.4798,0.2568],"hl":[0.0147,0.9599]},{"t":[0.0752,1.5084],"h":[0.0097,0.9472],"k":[0.2313,0.5871],"a":[0.2426,0.1483],"kl":[-0.2059,0.6076],"al":[-0.5104,0.291],"hl":[0.0205,0.9624]},{"t":[0.0824,1.4965],"h":[0.0102,0.9349],"k":[0.1693,0.5434],"a":[0.2144,0.1055],"kl":[-0.1417,0.5668],"al":[-0.5147,0.3366],"hl":[0.0251,0.9544]}]}};
/* one colour for each quantity: angle and distance blue, velocity green, acceleration red, radius orange */
function QC() { var K = C(); return { d: K.BLUE, v: K.GRN, a: K.ACC, r: K.ORG, t: K.VIO }; }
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
   THE FOREARM TURNS ABOUT THE ELBOW
   ============================================================ */
D.register('curl', function (node, d) {
  var disp = d.q === 'disp', b = fig(node, 660, 560, 430, 430, false), ax = b.ax, m = PM.curl;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var z = s % 5.4, u = still() ? .8 : z < .7 ? 0 : z < 2.4 ? ease((z - .7) / 1.7) : z < 4 ? 1 : 1 - ease((z - 4) / 1.2), i = pri(u * (m.n - 1), 'curl'), S = H / 1.12, x = W * .36 - .10 * S, y = H + .70 * S, q = pat('curl', u), P = function (a) { return [x + a[0] * S, y - a[1] * S]; }, e = P(q.e), h = P(q.h), h0 = P(pat('curl', 0).h);
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); turned(c, 'curl', i, 0, 0, x, y, S, 0); c.restore();
    var a0 = Math.atan2(e[1] - h0[1], h0[0] - e[0]), a1 = Math.atan2(e[1] - h[1], h[0] - e[0]), L = Math.hypot(h[0] - e[0], h[1] - e[1]), R = L * 1.14, down = -Math.PI / 2;
    if (a1 < a0 - 1) a1 += TAU; pie(c, e[0], e[1], R * .92, a0, a1, tint(Q.d, .16)); line(c, [e, on(e[0], e[1], R, a0)], K.INK, 2, [7, 6]); line(c, [e, on(e[0], e[1], R, a1)], Q.d, 4); bow(c, e[0], e[1], R * .92, a0, a1, Q.d, p ? 5 : 7, true); dot(c, e[0], e[1], p ? 6 : 8, K.INK); label(c, 'axis', e[0] - (p ? 14 : 20), e[1] + 4, { size: sz, align: 'right', plate: true });
    var tx = W - (p ? 126 : 206), A0 = (a0 - down) / DEG, A1 = (a1 - down) / DEG; if (disp) { subt(c, ['angle', '1', ' = ' + deg(A0)], tx, p ? 26 : 40, { size: sz }); subt(c, ['angle', '2', ' = ' + deg(A1)], tx, p ? 56 : 78, { size: sz, color: Q.d }); label(c, 'θ = ' + deg(Math.round(A1) - Math.round(A0)), tx, p ? 94 : 130, { size: sz * 1.4, color: Q.d }); }
    else { label(c, 'angular', tx, p ? 26 : 40, { size: sz, color: Q.d }); label(c, 'displacement', tx, p ? 48 : 68, { size: sz, color: Q.d }); label(c, deg(A1 - A0), tx, p ? 80 : 110, { size: sz * 1.4, color: Q.d }); }
  }, 3);
});

/* ============================================================
   ANGLES OF ONE LEG: from the vertical, and between the segments
   ============================================================ */
/* the picture has the thigh 17.7 degrees under the horizontal and the knee bent by F0 to F1 */
var F0 = .15 / DEG, F1 = 1.55 / DEG, LK = [.3714, -.1383];
function legs(c, x, y, S, thigh, knee) {
  var m = PM.knee, i = Math.max(0, Math.min(m.n - 1, pri((knee - F0) / (F1 - F0) * (m.n - 1), 'knee'))), t0 = Math.atan2(LK[0], -LK[1]) / DEG, r = (thigh - t0) * DEG; turned(c, 'knee', i, 0, 0, x, y, S, r); var A = pat('knee', i / (m.n - 1)).ar, R = function (a) { return [x + (a[0] * Math.cos(r) - a[1] * Math.sin(r)) * S, y - (a[0] * Math.sin(r) + a[1] * Math.cos(r)) * S]; }; return { k: R(LK), a: R(A) };
}
function wedge(c, x, y, r, a0, a1, col, txt, sz) { pie(c, x, y, r, a0, a1, tint(col, .22)); bow(c, x, y, r, a0, a1, col, 3.5, Math.abs(a1 - a0) > .12); if (txt) { var m = (a0 + a1) / 2, q = on(x, y, r + sz * 1.35, m); label(c, txt, q[0], q[1], { size: sz, color: col, align: 'center', plate: true }); } }
var DN = -Math.PI / 2;
function legabs(c, x, y, S, th, kn, K, Q, sz) { var J = legs(c, x, y, S, th, kn), r = .2 * S, sh = th - kn; [[x, y, J.k, th, Q.d], [J.k[0], J.k[1], J.a, sh, Q.r]].forEach(function (s) { line(c, [[s[0], s[1]], [s[0], s[1] + .40 * S]], K.INK, 1.8, [6, 5]); line(c, [[s[0], s[1]], s[2]], s[4], 4); wedge(c, s[0], s[1], r, DN, DN + s[3] * DEG, s[4], null, sz); dot(c, s[0], s[1], 6, s[4]); }); return J; }
function legrel(c, x, y, S, th, kn, K, Q, sz) { var J = legs(c, x, y, S, th, kn), a = DN + th * DEG, k = J.k; line(c, [[x, y], k], Q.t, 4); line(c, [k, J.a], Q.t, 4); line(c, [k, on(k[0], k[1], .34 * S, a)], K.INK, 1.8, [6, 5]); wedge(c, k[0], k[1], .2 * S, a, a - kn * DEG, Q.t, null, sz); dot(c, k[0], k[1], 6, Q.t); return J; }
D.register('legtwo', function (node) {
  var b = fig(node, 660, 570, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21; ax.clear(); var q = still() ? 1.4 : s, th = 26 + 20 * Math.sin(q * .9), kn = 40 + 24 * Math.sin(q * .9 + 1.1), S = p ? 270 : 430, y = p ? 74 : 92, hw = W / 2;
    line(c, [[hw, 14], [hw, H - 14]], K.EDGE || K.GRID, 1.5); label(c, 'absolute', hw / 2, 24, { size: sz + 2, align: 'center' }); label(c, 'relative', hw * 1.5, 24, { size: sz + 2, align: 'center' });
    legabs(c, p ? 40 : 70, y, S, th, kn, K, Q, sz); legrel(c, hw + (p ? 40 : 70), y, S, th, kn, K, Q, sz);
    label(c, 'thigh ' + deg(th), 14, H - (p ? 40 : 54), { size: sz, color: Q.d }); label(c, 'shank ' + deg(th - kn), 14, H - (p ? 16 : 22), { size: sz, color: Q.r }); label(c, 'knee ' + deg(kn), hw + 14, H - (p ? 16 : 22), { size: sz, color: Q.t });
  }, 1.4);
});
D.register('angles', function (node) {
  var b = fig(node, 1180, 470, 430, 560), ax = b.ax, th = 40, kn = 40;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var S = p ? 300 : 440, x = p ? 110 : 210, y = p ? 40 : 44, J = legabs(c, x, y, S, th, kn, K, Q, sz), a = DN + th * DEG, k = J.k; line(c, [k, on(k[0], k[1], .30 * S, a)], K.INK, 1.8, [6, 5]); wedge(c, k[0], k[1], .28 * S, a, a - kn * DEG, Q.t, null, sz);
    var X = p ? 96 : 760, w = p ? 236 : 300, y0 = p ? H - 172 : 90, dy = p ? 56 : 112, z = X + w * .4, k1 = w * .6 / 90; line(c, [[z, y0 - 26], [z, y0 + 2 * dy + 26]], K.INK, 1.6);
    [['thigh', th, Q.d, 'absolute'], ['shank', th - kn, Q.r, 'absolute'], ['knee', kn, Q.t, 'relative']].forEach(function (r, i) { var yy = y0 + i * dy, h = p ? 24 : 40; label(c, r[0], X - 12, yy - (p ? 8 : 12), { size: sz, align: 'right', color: r[2] }); label(c, r[3], X - 12, yy + (p ? 10 : 14), { size: p ? 13 : 16, align: 'right', color: K.MUT }); c.save(); c.fillStyle = r[2]; c.fillRect(Math.min(z, z + r[1] * k1), yy - h / 2, Math.abs(r[1] * k1), h); c.restore(); label(c, deg(r[1]), X + w + (p ? 78 : 90), yy, { size: sz * 1.2, align: 'right', color: r[2] }); });
  }
  var A = selfslide(node, b.ctl, 'Whole leg', 90, 50, function (v) { return num(v - 20, 0) + '°'; }, function (v) { th = v - 20; draw(); }, function (q) { return 45 - 30 * Math.cos(Math.min(q, 60) * 1.05) * (q % 12 < 6 ? 1 : 0) - (q % 12 < 6 ? 0 : 30 * Math.cos(6 * 1.05)); }), st = node._start, sp = node._stop, live = false, raf, t0;
  var B = slider(b.ctl, 'Knee', 10, 88, 1, 40, function (v) { return d0(v) + '°'; }, function (v) { kn = v; draw(); });
  function lp(ts) { if (!live) return; t0 = t0 || ts; var q = ((ts - t0) / 1000) % 12; if (q > 6) { kn = 40 + 28 * Math.sin((q - 6) * 1.047); B.quiet(Math.round(kn)); } raf = requestAnimationFrame(lp); } function off() { live = false; cancelAnimationFrame(raf); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { A.input.addEventListener(e, off, { passive: true }); B.input.addEventListener(e, function () { off(); sp0(); }, { passive: true }); });
  function sp0() { A.input.dispatchEvent(new Event('pointerdown')); }
  node._start = function () { off(); if (still()) return; live = true; t0 = 0; st(); raf = requestAnimationFrame(lp); }; node._stop = function () { off(); kn = 40; B.quiet(40); sp(); }; node._draw = draw; draw();
});

/* ============================================================
   ELEVATION ANGLES of a measured stride, and the plane they stay on
   ============================================================ */
function spt(name, u) { var P = SP[name].p, n = P.length; return P[Math.floor(((u % 1) + 1) % 1 * n) % n]; }
function sat(a, u) { var x = ((u % 1) + 1) % 1 * 60, i = Math.floor(x), f = x - i; return a[i] + (a[i + 1] - a[i]) * f; }
function elev(c, name, u, x, gy, S, K, Q, w, plumb) { who(c, name, u, x, gy, S, { floor: gy }); var P = spt(name, u), A = SP[name], f = function (a) { return [x + a[0] * S, gy - a[1] * S]; }; [['h', 'k', A.th, Q.d], ['k', 'a', A.sh, Q.r], ['e', 'o', A.ft, Q.t]].forEach(function (s) { var a = f(P[s[0]]), z = f(P[s[1]]); if (plumb) { line(c, [a, [a[0], a[1] + (s[0] === 'e' ? .10 : .30) * S]], K.INK, 1.6, [5, 4]); pie(c, a[0], a[1], (s[0] === 'e' ? .09 : .15) * S, DN, DN + sat(s[2], u) * DEG, tint(s[3], .3)); } line(c, [a, z], s[3], w); dot(c, a[0], a[1], w * .95, s[3]); }); }
D.register('elev', function (node) {
  var b = fig(node, 660, 560, 430, 470, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var u = s / 2.6, S = p ? 236 : 286, x = p ? 150 : 210, gy = H - 24, A = SP.walk; ground(c, 0, W, gy, K); elev(c, 'walk', u, x, gy, S, K, Q, p ? 4 : 5, true);
    [['θ', 'thigh', A.th, Q.d, 'hip to knee'], ['θ', 'shank', A.sh, Q.r, 'knee to ankle'], ['θ', 'foot', A.ft, Q.t, 'heel to toe']].forEach(function (r, i) { var X = p ? 280 : 420, y = (p ? 60 : 78) + i * (p ? 100 : 130); subt(c, [r[0], r[1], ' = ' + deg(sat(r[2], u))], X, y, { size: sz + 3, color: r[3] }); label(c, r[4], X, y + (p ? 24 : 32), { size: p ? 15 : 18, color: K.MUT }); });
  }, .4);
});
/* --- symmetric 3x3 eigen-decomposition, cyclic Jacobi ------------------
   Small enough to be exact for our purposes and short enough to read.
   Returns { val: [l0>=l1>=l2], vec: [v0, v1, v2] } with vectors as rows. */
function eig3(A) {
  var a = [[A[0][0], A[0][1], A[0][2]],
           [A[1][0], A[1][1], A[1][2]],
           [A[2][0], A[2][1], A[2][2]]];
  var v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (var sweep = 0; sweep < 24; sweep++) {
    var off = a[0][1] * a[0][1] + a[0][2] * a[0][2] + a[1][2] * a[1][2];
    if (off < 1e-14) break;
    [[0, 1], [0, 2], [1, 2]].forEach(function (pq) {
      var p = pq[0], q = pq[1];
      if (Math.abs(a[p][q]) < 1e-18) return;
      var theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      var t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      var c = 1 / Math.sqrt(t * t + 1), s = t * c;
      var i;
      for (i = 0; i < 3; i++) {
        var aip = a[i][p], aiq = a[i][q];
        a[i][p] = c * aip - s * aiq; a[i][q] = s * aip + c * aiq;
      }
      for (i = 0; i < 3; i++) {
        var api = a[p][i], aqi = a[q][i];
        a[p][i] = c * api - s * aqi; a[q][i] = s * api + c * aqi;
        var vip = v[i][p], viq = v[i][q];
        v[i][p] = c * vip - s * viq; v[i][q] = s * vip + c * viq;
      }
    });
  }
  var ord = [0, 1, 2].sort(function (i, j) { return a[j][j] - a[i][i]; });
  return { val: ord.map(function (i) { return Math.max(0, a[i][i]); }),
           vec: ord.map(function (i) { return [v[0][i], v[1][i], v[2][i]]; }) };
}

/* fit a plane to an n x 3 point cloud */
function planeFit(P) {
  var n = P.length, i, k, m = [0, 0, 0];
  for (i = 0; i < n; i++) for (k = 0; k < 3; k++) m[k] += P[i][k] / n;
  var C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (i = 0; i < n; i++) {
    var d = [P[i][0] - m[0], P[i][1] - m[1], P[i][2] - m[2]];
    for (k = 0; k < 3; k++) for (var j = 0; j < 3; j++) C[k][j] += d[k] * d[j] / n;
  }
  var e = eig3(C);
  var tot = e.val[0] + e.val[1] + e.val[2] || 1;
  /* rms distance from the fitted plane, in degrees */
  var ss = 0;
  for (i = 0; i < n; i++) {
    var dd = (P[i][0] - m[0]) * e.vec[2][0] + (P[i][1] - m[1]) * e.vec[2][1] +
             (P[i][2] - m[2]) * e.vec[2][2];
    ss += dd * dd;
  }
  var nn = e.vec[2];
  if (nn[2] < 0) nn = [-nn[0], -nn[1], -nn[2]];
  return { mean: m, u: e.vec[0], v: e.vec[1], n: nn,
           pct: [e.val[0] / tot, e.val[1] / tot, e.val[2] / tot],
           rms: Math.sqrt(ss / n) };
}


var FIT = {}; function fitOf(n) { if (!FIT[n]) { var A = SP[n]; FIT[n] = planeFit(A.th.slice(0, 60).map(function (v, i) { return [v, A.sh[i], A.ft[i]]; })); } return FIT[n]; }
/* the loop of the three angles, seen along a direction between the face of the plane (0) and its edge (1) */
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
function loop3(c, name, x, y, k, turn, u, K, Q, sz, o) {
  o = o || {}; var A = SP[name], F = fitOf(name), q = turn * Math.PI / 2, n = F.n, e = F.u, D3 = [0, 1, 2].map(function (i) { return n[i] * Math.cos(q) + e[i] * Math.sin(q); }), V = o.V, up = [0, 0, 1], dt = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, cr = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }, nm = function (a) { var l = Math.sqrt(dt(a, a)); return a.map(function (v) { return v / l; }); }, rt = nm(cr(up, D3)), vu = cr(D3, rt), mid = F.mean; if (V) { if (V.hand) { D3 = [Math.cos(V.tl) * Math.cos(V.az), Math.cos(V.tl) * Math.sin(V.az), Math.sin(V.tl)]; rt = nm(cr(up, D3)); vu = cr(D3, rt); } else { var l3 = Math.sqrt(dt(D3, D3)); V.az = Math.atan2(D3[1], D3[0]); V.tl = Math.asin(D3[2] / l3); } }
  var P = function (a, b, d) { var g = [a - mid[0], b - mid[1], d - mid[2]]; return [x + k * dt(g, rt), y - k * dt(g, vu)]; }, L = 62, o0 = [mid[0] - L, mid[1] - L, mid[2] - L];
  /* the box */
  var cn = function (i, j, l) { return P(o0[0] + 2 * L * i, o0[1] + 2 * L * j, o0[2] + 2 * L * l); }; [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0], [0, 1, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [0, 0, 1, 1, 0, 1], [0, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1], [1, 0, 1, 1, 1, 1], [0, 1, 1, 1, 1, 1]].forEach(function (g) { line(c, [cn(g[0], g[1], g[2]), cn(g[3], g[4], g[5])], K.GRID, 1.6); });
  if (o.plane !== 0) { var a = 74, b = 46, pl = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(function (s) { return P(mid[0] + F.u[0] * a * s[0] + F.v[0] * b * s[1], mid[1] + F.u[1] * a * s[0] + F.v[1] * b * s[1], mid[2] + F.u[2] * a * s[0] + F.v[2] * b * s[1]); }); c.save(); c.globalAlpha = o.plane == null ? 1 : o.plane; c.fillStyle = tint(Q.v, .17); c.strokeStyle = Q.v; c.lineWidth = 2; c.beginPath(); pl.forEach(function (v, i) { i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  var N = o.part == null ? 60 : Math.round(o.part * 60), pt = []; for (var i = 0; i <= N; i++) pt.push(P(A.th[i], A.sh[i], A.ft[i])); if (N > 0) line(c, pt, K.INK, 4); var w = P(sat(A.th, u), sat(A.sh, u), sat(A.ft, u)); dot(c, w[0], w[1], 8, Q.a);
  [['thigh', cn(1, 0, 0), cn(0, 0, 0), Q.d], ['shank', cn(0, 1, 0), cn(0, 0, 0), Q.r], ['foot', cn(0, 0, 1), cn(0, 0, 0), Q.t]].forEach(function (g) { var m = [(g[1][0] + g[2][0]) / 2, (g[1][1] + g[2][1]) / 2]; if (Math.hypot(g[1][0] - g[2][0], g[1][1] - g[2][1]) < 40) return; label(c, g[0], m[0], m[1], { size: sz, align: 'center', color: g[3], plate: true }); }); return F;
}
D.register('cov', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax, V = { az: 0, tl: 0 }; turnable(node, b, V, 0, 0, b.W, b.H, function () { node._draw(); });
  plays(node, function (s) { var c = ax.c, K = C(), p = b.port, z = still() ? 6 : s % 14, u = z < 4 ? z / 4 : (z - 4) / 2.6; if (!s) V.hand = false; ax.clear(); label(c, 'drag to turn', b.W - 14, 18, { size: p ? 14 : 17, color: K.MUT, align: 'right' }); loop3(c, 'walk', b.W / 2, b.H / 2, p ? 2.1 : 2.75, .28 + (z < 6 ? 0 : .72 * ease((z - 6) / 2.4) * (z > 11 ? 1 - ease((z - 11) / 2) : 1)), u, K, QC(), p ? 17 : 21, { V: V, part: z < 4 ? z / 4 : 1, plane: z < 4 ? 0 : Math.min(1, (z - 4) / 1) }); }, 6);
});
D.register('covar', function (node) {
  var b = fig(node, 1180, 480, 430, 800), ax = b.ax, name = 'walk', turn = 35, ph = 0, V = { az: 0, tl: 0 }; turnable(node, b, V, b.port ? 0 : 730, b.port ? 330 : 0, b.W, b.port ? 760 : b.H, function () { draw(); });
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 18; ax.clear(); var u = still() ? .1 : ph, S = p ? 150 : 236, gy = p ? 300 : H - 30, x = p ? 86 : 130; ground(c, 0, p ? 176 : 290, gy, K); elev(c, name, u, x, gy, S, K, Q, p ? 3.5 : 4.5, false);
    part(ax, p ? 226 : 368, p ? 34 : 36, p ? W - 10 : 700, p ? 276 : H - 62, 0, 100, -80, 125); ax.frame({ grid: true, xticks: p ? [0, 50, 100] : [0, 25, 50, 75, 100], yticks: [-50, 0, 50, 100], xlabel: p ? '' : 'part of the stride (%)', yfmt: d0 }); if (p) xname(ax, 'stride (%)'); label(c, 'angle from the vertical (°)', p ? 188 : 330, p ? 14 : 14, { size: p ? 14 : 16, color: K.MUT }); var A = SP[name];
    [[A.th, Q.d, 'thigh'], [A.sh, Q.r, 'shank'], [A.ft, Q.t, 'foot']].forEach(function (r) { ax.poly(r[0].map(function (v, i) { return [i / .6, v]; }), { color: r[1], width: 3.4 }); dot(c, ax.X((u % 1) * 100), ax.Y(sat(r[0], u)), 6, r[1]); });
    var F = loop3(c, name, p ? W / 2 : 950, p ? 560 : H / 2 - 14, p ? 1.75 : 2.05, turn / 100, u, K, Q, p ? 16 : 18, { V: V }); label(c, 'drag to turn', W - 12, p ? 350 : 14, { size: p ? 14 : 16, color: K.MUT, align: 'right' }); label(c, d0(F.pct[0] * 100 + F.pct[1] * 100) + ' % of the change is on the plane', p ? W / 2 : 950, H - (p ? 16 : 12), { size: p ? 17 : 19, align: 'center', color: Q.v });
  }
  var s = selfslide(node, b.ctl, 'Turn the view', 100, 35, function (v) { return v > 97 ? 'edge' : v < 3 ? 'face' : ''; }, function (v, q) { turn = v; if (q === 0 || q === 9 || !q) V.hand = false; draw(); }, function (q) { return 50 - 50 * Math.cos(q * .42 + 1.26); }); void s;
  keepOut(seg(ctlRow(b.ctl), [['walk', 'walking'], ['run', 'running']], 'walk', function (v) { name = v; draw(); })); var st = node._start, sp = node._stop, raf, t0; function lp(ts) { t0 = t0 || ts; ph = (ts - t0) / (name === 'walk' ? 2200 : 1700); draw(); raf = requestAnimationFrame(lp); }
  node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); ph = .1; sp(); }; node._draw = draw; draw();
});

/* ============================================================
   ONE TURN ON THE HIGH BAR
   ============================================================ */
/* a swing from the handstand once round: angle from the start against time, from the energy of a body on a bar */
var GI = (function () { var a = [0], th = .02, w = 1.3, dt = .002, t = 0; while (th < TAU) { w += 11.2 * Math.sin(th) * dt; th += w * dt; t += dt; if (a.length <= t / .02) a.push(th); } a.push(TAU); return { a: a, T: t }; })();
function gi(t) { var i = Math.max(0, Math.min(GI.a.length - 2, Math.floor(t / .02))), f = Math.min(1, Math.max(0, t / .02 - i)); return t >= GI.T ? TAU : GI.a[i] + (GI.a[i + 1] - GI.a[i]) * f; }
D.register('giant', function (node, d) {
  var rate = d.q === 'rate', b = fig(node, 660, 560, 430, 520, false), ax = b.ax, g = PM.giant.p[0].g;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 20; ax.clear(); var z = s % 7, t = still() ? GI.T : Math.max(0, Math.min(GI.T, (z - .8) / 1.9)), f = gi(t), x = p ? W / 2 : 244, y = p ? 200 : H / 2, S = p ? 86 : 102, a = Math.PI / 2 + f, R = 2.16 * S;
    line(c, [[x, y], [x, H - (p ? 112 : 6)]], K.GRID, 7); var st = Math.PI / 2; bow(c, x, y, R + 12, st, st + f, Q.d, p ? 6 : 8, true); line(c, [[x, y], on(x, y, R + 4, st)], K.INK, 2, [7, 6]); turned(c, 'giant', 0, g[0], g[1], x, y, S, a - DN); dot(c, x, y, 7, K.INK);
    var th = f > Math.PI ? TAU - f : f; if (t >= GI.T) th = 0; if (!rate && th > .02) { pie(c, x, y, .62 * S, st, f > Math.PI ? st - th : st + th, tint(Q.r, .3)); line(c, [[x, y], on(x, y, R, a)], Q.r, 2.4); }
    var X = p ? 22 : 508, Y = p ? H - 64 : 0, r2 = function (v) { return fmt(v, 1); };
    if (!rate) { if (p) { label(c, 'distance φ = ' + r2(f) + ' rad', W / 2, H - 66, { size: sz + 2, color: Q.d, align: 'center' }); label(c, 'displacement θ = ' + r2(th) + ' rad', W / 2, H - 30, { size: sz + 2, color: Q.r, align: 'center' }); } else { text2(c, 'distance φ', r2(f) + ' rad', X, 200, Q.d, sz); text2(c, 'displacement θ', r2(th) + ' rad', X, 310, Q.r, sz); } }
    else { var done = t >= GI.T; if (p) { label(c, 'time ' + fmt(t, 1) + ' s', W / 2, H - 92, { size: sz, align: 'center' }); label(c, done ? 'σ = 2π / ' + fmt(GI.T, 1) + ' s = ' + r2(TAU / GI.T) + ' rad/s' : 'σ = Δφ / Δt', W / 2, H - 58, { size: sz + 1, color: Q.v, align: 'center' }); label(c, done ? 'ω = 0 / ' + fmt(GI.T, 1) + ' s = 0 rad/s' : 'ω = Δθ / Δt', W / 2, H - 26, { size: sz + 1, color: Q.r, align: 'center' }); } else { text2(c, 'time', fmt(t, 1) + ' s', X, 130, K.INK, sz); text2(c, 'speed σ', done ? r2(TAU / GI.T) + ' rad/s' : '…', X, 240, Q.v, sz); text2(c, 'velocity ω', done ? '0 rad/s' : '…', X, 350, Q.r, sz); } }
  }, 6);
});

/* ============================================================
   WHEELS: units, the radian, conversions
   ============================================================ */
function bike(c, x, y, R, th, K, o) {
  o = o || {}; var i, ink = light() ? '#1f2937' : '#0b1220', sp = light() ? '#94a3b8' : '#8fa3bd', q; c.save(); c.strokeStyle = sp; c.lineWidth = Math.max(1, R * .008); for (i = 0; i < 32; i++) { q = th + i / 32 * TAU; var h = q + (i % 4 < 2 ? 1.15 : -1.15) * (i % 2 ? 1 : .9); c.beginPath(); c.moveTo(x + .07 * R * Math.cos(h), y - .07 * R * Math.sin(h)); c.lineTo(x + .88 * R * Math.cos(q), y - .88 * R * Math.sin(q)); c.stroke(); } c.restore();
  ring(c, x, y, R * .895, light() ? '#aab4c0' : '#64748b', R * .045); ring(c, x, y, R * .955, ink, R * .09); if (!light()) ring(c, x, y, R, '#64748b', 1.5); sphere(c, x, y, R * .075, '#7b8794');
  [.6, .6 + Math.PI].forEach(function (a) { c.save(); c.translate(x, y); c.rotate(-(th + a)); c.fillStyle = '#f59e0b'; c.strokeStyle = '#b45309'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, R * .72, -.13, .13); c.arc(0, 0, R * .58, .13, -.13, true); c.closePath(); c.fill(); c.stroke(); c.restore(); });
}
D.register('units', function (node) {
  var b = fig(node, 660, 520, 430, 500, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var z = s % 7, u = still() ? 1 : ease((z - .5) / 4.6), a = u * TAU, x = p ? W / 2 : 226, y = p ? 172 : H / 2, R = p ? 140 : 188; bike(c, x, y, R, a, K); line(c, [[x, y], [x + R + 18, y]], K.INK, 2, [7, 6]); bow(c, x, y, R + 14, 0, a, Q.d, p ? 6 : 8, true); line(c, [[x, y], on(x, y, R, a)], Q.d, 4); dot(c, x, y, 7, Q.d); var e = on(x, y, R * .955, a); dot(c, e[0], e[1], 9, Q.d);
    [['revolutions', fmt(u, 2)], ['degrees', d0(u * 360) + '°'], ['radians', fmt(a, 2)]].forEach(function (r, i) { if (p) { label(c, r[0], W * (i + .5) / 3, H - 86, { size: 16, color: K.MUT, align: 'center' }); label(c, r[1], W * (i + .5) / 3, H - 48, { size: 27, color: i === 2 ? Q.d : K.INK, align: 'center' }); } else text2(c, r[0], r[1], 484, 118 + i * 118, i === 2 ? Q.d : K.INK, 22); });
  }, 6);
});
D.register('onerad', function (node) {
  var b = fig(node, 660, 540, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var z = still() ? 6 : s % 8, x = W * .42, y = H * .56, R = p ? 160 : 218, m = ease((z - .8) / 1.3), k = ease((z - 2.3) / 1.7), w = ease((z - 4) / .6), i, L = []; ring(c, x, y, R, K.INK, 2.6); line(c, [[x, y], [x + R, y]], Q.r, 5); label(c, 'r', x + R / 2, y + sz * 1.1, { size: sz + 2, color: Q.r, align: 'center' });
    /* a copy of the radius: it stands up at the rim and then bends round it */
    var t0 = m * Math.PI / 2, px = x + R * m, py = y; if (m < 1) { L = [[px, py], [px + R * Math.cos(t0) * (1 - 0), py - R * Math.sin(t0)]]; if (z < .8) L = []; } else for (i = 0; i <= 30; i++) { var q = i / 30, f = Math.max(1e-4, k); L.push([x + R - (R / f) * (1 - Math.cos(q * f)), y - (R / f) * Math.sin(q * f)]); } if (L.length) line(c, L, Q.r, 7);
    if (w > 0) { c.save(); c.globalAlpha = w; pie(c, x, y, R, 0, 1, tint(Q.d, .20)); line(c, [[x, y], on(x, y, R, 1)], Q.r, 5); bow(c, x, y, R * .30, 0, 1, Q.d, 4, true); var a = on(x, y, R * .30 + (p ? 38 : 52), .5); label(c, '1 rad', a[0], a[1], { size: sz + 3, color: Q.d, align: 'center' }); a = on(x, y, R + 20, .5); label(c, 'l = r', a[0], a[1], { size: sz + 2, color: Q.r }); label(c, '1 rad ≈ 57.3°', x, y + R * .5, { size: sz + 2, color: Q.d, align: 'center' }); c.restore(); } dot(c, x, y, 7, K.INK);
  }, 6);
});
D.register('radian', function (node) {
  var b = fig(node, 1180, 470, 430, 520), ax = b.ax, g = 200;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 24; ax.clear(); var x = p ? W / 2 : 330, y = p ? 186 : H / 2, R = p ? 146 : 186, a = g * DEG, i; ring(c, x, y, R, K.INK, 2.4); pie(c, x, y, R, 0, a, tint(Q.d, .13)); for (i = 0; i < a; i++) { bow(c, x, y, R, i, Math.min(a, i + 1), i % 2 ? Q.d : Q.r, p ? 9 : 12); if (i + 1 <= a) { var n = on(x, y, R + (p ? 22 : 28), i + .5); label(c, String(i + 1), n[0], n[1], { size: sz, align: 'center', color: i % 2 ? Q.d : Q.r }); } }
    line(c, [[x, y], [x + R, y]], Q.r, 5); line(c, [[x, y], on(x, y, R, a)], K.INK, 3); label(c, 'r', x + R / 2, y + (g > 325 ? -sz : sz), { size: sz, color: Q.r, align: 'center' }); dot(c, x, y, 6, K.INK);
    /* the same arc, straightened, against a ruler in radii */
    var X = p ? 26 : 640, w = (p ? W - 52 : 470) / 7, Y = p ? 400 : 300; for (i = 0; i < a; i++) { c.save(); c.strokeStyle = i % 2 ? Q.d : Q.r; c.lineWidth = p ? 11 : 15; c.beginPath(); c.moveTo(X + i * w, Y); c.lineTo(X + Math.min(a, i + 1) * w, Y); c.stroke(); c.restore(); } line(c, [[X, Y + 22], [X + 7 * w, Y + 22]], K.INK, 2); for (i = 0; i <= 7; i++) { line(c, [[X + i * w, Y + 15], [X + i * w, Y + 29]], K.INK, 2); label(c, String(i), X + i * w, Y + 46, { size: p ? 15 : 19, align: 'center' }); } line(c, [[X + TAU * w, Y - 24], [X + TAU * w, Y + 29]], K.MUT, 2, [5, 4]); label(c, '2π', X + TAU * w, Y - 38, { size: p ? 16 : 20, align: 'center', color: K.MUT }); label(c, 'radii along the rim', X + 3.5 * w, Y + (p ? 76 : 84), { size: p ? 16 : 19, align: 'center', color: K.MUT }); if (!p) { label(c, 'θ = ' + fmt(a, 2) + ' rad', X, 130, { size: 36, color: Q.d }); label(c, '= ' + d0(g) + '°', X + 250, 130, { size: 36 }); }
    else label(c, 'θ = ' + fmt(a, 2) + ' rad = ' + d0(g) + '°', W / 2, 366 - 8, { size: 20, color: Q.d, align: 'center' });
  }
  selfslide(node, b.ctl, 'Angle', 360, 200, function (v) { return d0(v) + '°'; }, function (v) { g = v; draw(); }, function (q) { var z = q % 11; return z < 7 ? 360 * ease(z / 7) : z < 9 ? 360 : 360 * (1 - ease((z - 9) / 2)); }); node._draw = draw; draw();
});
D.register('conv', function (node) {
  var b = fig(node, 660, 540, 430, 440, false), ax = b.ax, M = [[0, '0°', '2π'], [45, '45°', '0.785'], [90, '90°', 'π/2'], [180, '180°', 'π'], [270, '270°', '3π/2']];
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); var x = W / 2, y = H / 2, R = p ? 128 : 186, st = [45, 57.3, 90, 180, 270, 360], z = still() ? 1 : s % 13.2, j = Math.floor(z / 2.2), a0 = j ? st[j - 1] : 0, g = a0 + (st[j] - a0) * ease((z % 2.2) / 1.1), a = g * DEG; if (still()) { g = 45; a = g * DEG; } ring(c, x, y, R, K.INK, 2.6); pie(c, x, y, R, 0, a, tint(Q.d, .18)); bow(c, x, y, R, 0, a, Q.d, p ? 7 : 9, true); line(c, [[x, y], [x + R, y]], K.INK, 2.4); line(c, [[x, y], on(x, y, R, a)], Q.d, 4);
    M.forEach(function (m) { var q = on(x, y, R, m[0] * DEG), e = on(x, y, R + (p ? 30 : 42), m[0] * DEG), hot = Math.abs(g - (m[0] || 360)) < 2; dot(c, q[0], q[1], 5, K.INK); label(c, m[0] ? m[1] : '360°', e[0], e[1] - sz * .62, { size: sz, align: 'center', color: hot ? K.INK : K.MUT }); label(c, m[2] + (m[0] === 45 ? '' : ''), e[0], e[1] + sz * .62, { size: sz, align: 'center', color: hot ? Q.d : K.MUT }); });
    label(c, d0(g) + '°', x, y + (p ? 34 : 44), { size: sz * 1.5, align: 'center', plate: true }); label(c, '= ' + fmt(a, 3) + ' rad', x, y + (p ? 64 : 82), { size: sz * 1.3, align: 'center', color: Q.d, plate: true }); dot(c, x, y, 6, K.INK);
  }, 1);
});
D.register('hand', function (node) {
  var b = fig(node, 660, 560, 430, 620, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 22; ax.clear(); var t = still() ? .3 : s * 1.3, hh = H / 2, m = PM.hand;
    [[1, 'counterclockwise', 'positive', '+', Q.v], [-1, 'clockwise', 'negative', '−', Q.a]].forEach(function (r, i) {
      var y = hh * i, dx = p ? 96 : 150, cy = y + hh * .61, rr = p ? 74 : 86, k; if (i) line(c, [[10, y], [W - 10, y]], K.GRID, 1.6);
      label(c, r[1] + ': ' + r[2], 14, y + (p ? 22 : 26), { size: sz, color: r[4] }); ring(c, dx, cy, rr, K.INK, 2.4); [0, 1, 2].forEach(function (n) { var a = r[0] * t + n * TAU / 3, q = on(dx, cy, rr, a); line(c, [[dx, cy], q], K.MUT, 2); }); bow(c, dx, cy, rr + (p ? 12 : 16), r[0] > 0 ? -.4 : Math.PI + .4, r[0] > 0 ? 1.9 : Math.PI - 1.9 + .0, r[4], p ? 6 : 8, true); label(c, r[3], dx, cy + 1, { size: p ? 34 : 44, align: 'center', color: r[4], plate: true });
      /* the right hand: the thumb gives the direction */
      var S = p ? 720 : 800, hy = y + hh * (i ? .46 : .66), x = p ? 306 : 470, w = m.w * S / m.s; k = w; { c.save(); c.translate(x, hy); if (i) c.rotate(Math.PI); pblit(c, 'hand', 0, -k / 2, -k / 2, k, k); c.restore(); }
      var tx = x + (i ? -1 : 1) * .028 * S, ty = hy + (i ? 1 : -1) * .108 * S; arrow(c, tx, ty, tx, ty + (i ? 1 : -1) * (p ? 34 : 44), { color: r[4], width: p ? 5 : 7 });
    });
  }, .2);
});


/* ============================================================
   SPRINTING
   ============================================================ */
/* ==================================================================
   SPRINT KINEMATICS — Miyashiro, Nagahara, Yamamoto & Nishijima (2019),
   Front. Sports Act. Living 1:37.  Seventy-nine male sprinters, 60 m at
   maximal effort; leg kinematics regressed on running speed, leg length,
   step frequency and swing/support ratio.

   The two coefficients below are read off the predicted-value plots in the
   lecture, which were produced from the published regression. They are a
   two-predictor slice of a four-predictor model, so the widget says so on
   the figure rather than pretending otherwise.
   ================================================================== */
var MY = {
  v0: 9.90, L0: 0.812,            /* the centre the plots were drawn about */
  thigh0: 4.1, thigh_v: 7.33, thigh_L: 27.8,
  knee0: 17.0, knee_v: -2.47, knee_L: -19.9
};
function myThigh(v, L) { return MY.thigh0 + MY.thigh_v * (v - MY.v0) + MY.thigh_L * (L - MY.L0); }
function myKnee(v, L) { return MY.knee0 + MY.knee_v * (v - MY.v0) + MY.knee_L * (L - MY.L0); }


D.register('sprint', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var S = p ? 206 : 278, x = p ? 180 : 270, gy = H - 24, u = still() ? .02 : s * .45, P = spt('fast', u), f = function (a) { return [x + a[0] * S, gy - a[1] * S]; }; ground(c, 0, W, gy, K); who(c, 'fast', u, x, gy, S, { floor: gy });
    [[P.h, P.k, P.a, Q.d]].forEach(function (r) { var h = f(r[0]), k = f(r[1]), a = f(r[2]), th = Math.atan2(k[0] - h[0], k[1] - h[1]); line(c, [h, [h[0], h[1] + .42 * S]], K.INK, 1.8, [6, 5]); pie(c, h[0], h[1], .26 * S, DN, DN + th, tint(Q.d, .35)); line(c, [h, k], Q.d, 5); line(c, [k, a], Q.t, 5); [h, k, a].forEach(function (q, i) { dot(c, q[0], q[1], 6, i ? Q.t : Q.d); }); });
    label(c, 'thigh angle', W - 14, 34, { size: sz, color: Q.d, align: 'right' }); label(c, 'from the vertical', W - 14, 34 + sz * 1.3, { size: sz - 3, color: K.MUT, align: 'right' }); label(c, 'knee angle', W - 14, 34 + sz * 3.4, { size: sz, color: Q.t, align: 'right' }); label(c, 'between the segments', W - 14, 34 + sz * 4.7, { size: sz - 3, color: K.MUT, align: 'right' });
  }, .1);
});
D.register('sprintkin', function (node) {
  var b = fig(node, 1180, 440, 430, 660), ax = b.ax, v = 9.9, L = .812;
  function one(x0, y0, x1, y1, a, z, now, ft, fk, xl, tk, dg) {
    var c = ax.c, K = C(), Q = QC(), p = b.port; part(ax, x0, y0, x1, y1, a, z, -8, 28); ax.frame({ grid: true, xticks: tk, yticks: [0, 10, 20], xlabel: p ? '' : xl, yfmt: d0, xfmt: function (q) { return fmt(q, dg); } }); if (p) xname(ax, xl);
    [[ft, Q.d], [fk, Q.t]].forEach(function (r) { ax.poly([[a, r[0](a)], [z, r[0](z)]], { color: r[1], width: 4 }); var X = ax.X(now), Y = ax.Y(r[0](now)); line(c, [[X, ax.Y(-8)], [X, Y]], K.MUT, 1.5, [5, 4]); dot(c, X, Y, 8, r[1]); label(c, num(r[0](now), 1) + '°', X + (now > a + (z - a) * .75 ? -14 : 14), Y - 18, { size: p ? 18 : 22, color: r[1], align: now > a + (z - a) * .75 ? 'right' : 'left', plate: true }); });
  }
  function draw() {
    var c = ax.c, Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); label(c, 'thigh angle at contralateral foot strike', p ? 10 : 60, p ? 16 : 20, { size: sz, color: Q.d }); label(c, 'knee extension during support', p ? 10 : 560, p ? 40 : 20, { size: sz, color: Q.t });
    if (p) { one(46, 66, W - 14, 286, 8.8, 11, v, function (q) { return myThigh(q, L); }, function (q) { return myKnee(q, L); }, 'Running speed (m/s)', [9, 10, 11], 0); one(46, 366, W - 14, 600, .72, .9, L, function (q) { return myThigh(v, q); }, function (q) { return myKnee(v, q); }, 'Leg length (m)', [.75, .8, .85, .9], 2); }
    else { one(60, 48, 560, H - 62, 8.8, 11, v, function (q) { return myThigh(q, L); }, function (q) { return myKnee(q, L); }, 'Running speed (m/s)', [9, 9.5, 10, 10.5, 11], 1); one(660, 48, W - 20, H - 62, .72, .9, L, function (q) { return myThigh(v, q); }, function (q) { return myKnee(v, q); }, 'Leg length (m)', [.75, .8, .85, .9], 2); }
  }
  selfslide(node, b.ctl, 'Running speed', 220, 110, function (q) { return fmt(8.8 + q / 100, 2) + ' m/s'; }, function (q) { v = 8.8 + q / 100; draw(); }, function (q) { return 110 - 100 * Math.sin(q * .7); }); slider(b.ctl, 'Leg length', .72, .90, .002, .812, function (q) { return fmt(q, 2) + ' m'; }, function (q) { L = q; draw(); }); node._draw = draw; draw();
});

/* ============================================================
   HANDS AND BAT: one angle, two radii
   ============================================================ */
var RB = .55, RA = 1.25; /* a point near the hands and the tip of the bat, metres from the axis */
function swing(z) { var a0 = -.9, a1 = 1.6; return z < .8 ? a0 : z < 2.6 ? a0 + (a1 - a0) * ease((z - .8) / 1.8) : z < 4.6 ? a1 : a1 + (a0 - a1) * ease((z - 4.6) / 1.1); }
D.register('bat', function (node, d) {
  var vt = d.q === 'vt', b = d.q === 'pic' ? fig(node, 430, 560, 430, 440, false) : fig(node, 660, 560, 430, 450, false), ax = b.ax, a0 = -.9;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var S = Math.min((H - 40) / 2.75, (W - 60) / 1.72), x = .42 * S + 12, y = H * .52, th;
    if (vt) { th = still() ? .5 : a0 + (s * 1.1 % (TAU)); x = W / 2; y = H / 2; S = Math.min(W, H) / 2 / 1.72; ring(c, x, y, RA * S, K.MUT, 1.8, [6, 6]); ring(c, x, y, RB * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, th, RA, true); [[RA, 'A', .62], [RB, 'B', .62 * RB / RA]].forEach(function (r) { var q = on(x, y, r[0] * S, th), e = on(q[0], q[1], r[2] * S * 1.15, th + Math.PI / 2); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: p ? 6 : 8 }); dot(c, q[0], q[1], p ? 7 : 8, Q.d); }); var q1 = on(x, y, RA * S, th), e1 = on(q1[0], q1[1], .62 * S * 1.15, th + Math.PI / 2), l1 = on(e1[0], e1[1], p ? 20 : 26, th); subt(c, ['v', 't'], l1[0], l1[1], { size: sz + 2, color: Q.v, align: 'center' }); var r1 = on(x, y, .9 * S, th); r1 = on(r1[0], r1[1], p ? 17 : 22, th - Math.PI / 2); label(c, 'r', r1[0], r1[1], { size: sz, color: Q.r, align: 'center' }); line(c, [[x, y], q1], Q.r, 2.6); dot(c, x, y, 6, K.INK); bow(c, x, y, .30 * S, th - 1.5, th - .25, Q.d, 4, true); return; }
    th = still() ? 1.6 : swing(s % 6); [[RB, 'B'], [RA, 'A']].forEach(function (r) { var q = on(x, y, r[0] * S, a0); dot(c, q[0], q[1], 5, K.MUT); }); line(c, [[x, y], on(x, y, (RA + .12) * S, a0)], K.INK, 2, [7, 6]); pie(c, x, y, RA * S, a0, th, tint(Q.d, .10)); above(c, x, y, S, th, RA, true);
    [[RB, 'B'], [RA, 'A']].forEach(function (r) { bow(c, x, y, r[0] * S, a0, th, Q.d, p ? 5 : 7, true); var q = on(x, y, r[0] * S, th); dot(c, q[0], q[1], p ? 7 : 8, Q.d); q = on(x, y, (r[0] + (r[1] === 'A' ? .13 : .1)) * S, th + (r[1] === 'A' ? 0 : .22)); if (r[1] === 'A') label(c, 'A', q[0], q[1], { size: sz, align: 'center' }); else label(c, 'B', q[0], q[1], { size: sz, align: 'center' }); var m = (a0 + th) / 2, e = on(x, y, (r[0] + .13) * S, m); if (th - a0 > .9) subt(c, ['l', r[1]], e[0], e[1], { size: sz + 1, color: Q.d, align: 'center' }); });
    bow(c, x, y, .32 * S, a0, th, Q.r, 4, true); if (th - a0 > .5) { var t = on(x, y, .42 * S, (a0 + th) / 2 - .25); label(c, 'θ', t[0], t[1], { size: sz + 2, color: Q.r, align: 'center', plate: true }); } dot(c, x, y, 6, K.INK);
  }, 3);
});
D.register('arclen', function (node) {
  var b = fig(node, 1180, 480, 430, 620), ax = b.ax, r = .55, th = 1, a0 = -.9;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var S = p ? 154 : 196, x = p ? 96 : 150, y = p ? 200 : H * .53, w = th - a0; line(c, [[x, y], on(x, y, (RA + .12) * S, a0)], K.INK, 2, [7, 6]); pie(c, x, y, RA * S, a0, th, tint(Q.d, .10)); above(c, x, y, S, th, RA, true); [[r, 'B', Q.v], [RA, 'A', Q.d]].forEach(function (q) { bow(c, x, y, q[0] * S, a0, th, q[2], p ? 6 : 8); var e = on(x, y, q[0] * S, th); dot(c, e[0], e[1], 8, q[2]); }); bow(c, x, y, .30 * S, a0, th, Q.r, 4, true); dot(c, x, y, 6, K.INK);
    var X = p ? 40 : 600, k = (p ? W - 60 : 540) / 3.4, Y = p ? 470 : 200; label(c, 'θ = ' + deg(w / DEG) + ' = ' + fmt(w, 2) + ' rad', X, p ? 418 : 74, { size: sz + 5, color: Q.r }); label(c, 'the same for A and B', X, p ? 444 : 108, { size: sz - 3, color: K.MUT });
    [['A', RA, Q.d], ['B', r, Q.v]].forEach(function (q, i) { var yy = Y + i * (p ? 76 : 126); c.save(); c.fillStyle = q[2]; c.fillRect(X, yy, Math.max(1, q[1] * w * k), p ? 18 : 26); c.restore(); label(c, q[0] + ':  l = ' + fmt(q[1], 2) + ' m × ' + fmt(w, 2) + ' = ' + fmt(q[1] * w, 2) + ' m', X, yy + (p ? 36 : 52), { size: sz, color: q[2] }); });
  }
  selfslide(node, b.ctl, 'Swing', 250, 190, function (v) { return d0((v / 100) / DEG) + '°'; }, function (v) { th = a0 + v / 100; draw(); }, function (q) { return (swing(q % 6) - a0) * 100; }); slider(b.ctl, 'Radius of B', .45, 1.25, .01, .55, function (v) { return fmt(v, 2) + ' m'; }, function (v) { r = v; draw(); }); node._draw = draw; draw();
});
D.register('tangential', function (node) {
  var b = fig(node, 1180, 480, 430, 700), ax = b.ax, w = 20, th = 0;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var S = p ? 104 : 146, x = p ? W / 2 : 270, y = p ? 214 : H / 2; [RA, RB].forEach(function (r) { ring(c, x, y, r * S, K.MUT, 1.6, [6, 6]); }); above(c, x, y, S, th, RA, true); [[RA, Q.d], [RB, Q.r]].forEach(function (r) { var q = on(x, y, r[0] * S, th), e = on(q[0], q[1], r[0] * w * (p ? 2.9 : 3.5), th + Math.PI / 2); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: p ? 6 : 8 }); dot(c, q[0], q[1], 8, r[1]); });
    part(ax, p ? 60 : 640, p ? 440 : 50, W - 24, H - (p ? 54 : 64), 0, 1.4, 0, 45); ax.frame({ grid: true, xticks: [0, .5, 1], yticks: [0, 20, 40], xlabel: 'Radius (m)', yfmt: d0 }); label(c, 'tangential velocity (m/s)', p ? 20 : 610, p ? 418 : 26, { size: p ? 16 : 18, color: K.MUT }); ax.poly([[0, 0], [1.4, 1.4 * w]], { color: Q.v, width: 4 }); [[RA, Q.d, 'A'], [RB, Q.r, 'B']].forEach(function (r) { var X = ax.X(r[0]), Y = ax.Y(r[0] * w); line(c, [[X, ax.Y(0)], [X, Y]], K.MUT, 1.6, [5, 4]); dot(c, X, Y, 9, r[1]); label(c, r[2] + ': ' + fmt(r[0] * w, 1) + ' m/s', X - 14, Y - 20, { size: sz, color: r[1], align: 'right', plate: true }); });
  }
  selfslide(node, b.ctl, 'Angular velocity', 30, 20, function (v) { return d0(v) + ' rad/s'; }, function (v, q) { w = v; draw(); }, function (q) { return 17 - 12 * Math.cos(q * .6 + 1.8); }); var st = node._start, sp = node._stop, raf, l; function lp(ts) { if (l) th += w * (ts - l) / 1000 * .09; l = ts; draw(); raf = requestAnimationFrame(lp); }
  node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; l = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); th = 0; sp(); }; node._draw = draw; draw();
});

/* ============================================================
   THE BICYCLE WHEEL OF THE PROBLEMS: r = 34 cm, 30 degrees, 0.2 s
   ============================================================ */
D.register('wheel', function (node, d) {
  var q = d.q, small = q === 'acc', b = fig(node, 660, small ? 440 : 540, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var R = p ? 156 : small ? 176 : 212, x = W * (p ? .43 : .42), y = H / 2 + 6, z = still() ? 3 : s % 5, g = 30 * DEG;
    if (small) { var w = still() ? 2.6 : 2.6 * Math.min(1, Math.max(0, z - .6) / 2.4), a = still() ? .7 : z < .6 ? 0 : z < 3 ? .5 * 1.0833 * (z - .6) * (z - .6) : 3.12 + 2.6 * (z - 3); bike(c, x, y, R, a, K); var e = on(x, y, R, a + .3), f = on(e[0], e[1], w * (p ? 26 : 32), a + .3 + Math.PI / 2); arrow(c, e[0], e[1], f[0], f[1], { color: Q.v, width: 7 }); if (w > 0 && w < 2.6 || still()) { var h = on(x, y, R * .82, a + .3), k = on(h[0], h[1], p ? 62 : 84, a + .3 + Math.PI / 2); arrow(c, h[0], h[1], k[0], k[1], { color: Q.a, width: 7 }); } dot(c, e[0], e[1], 7, Q.v); subt(c, ['v', 't'], W - (p ? 52 : 76), 40, { size: sz + 2, color: Q.v }); subt(c, ['a', 't'], W - (p ? 52 : 76), 40 + sz * 1.8, { size: sz + 2, color: Q.a }); label(c, 'ω = ' + fmt(w, 1) + ' rad/s', W - 12, H - 24, { size: sz, align: 'right', plate: true }); return; }
    var dur = q === 'time' ? 1.6 : 1.2, u = ease((z - .7) / dur), m = u * g; bike(c, x, y, R, m, K); line(c, [[x, y], [x + R + 26, y]], K.INK, 2, [7, 6]); pie(c, x, y, R, 0, m, tint(Q.d, .24)); line(c, [[x, y], on(x, y, R, m)], Q.r, 5); bow(c, x, y, R + 12, 0, m, Q.d, p ? 7 : 9, true); var e = on(x, y, R, m); dot(c, e[0], e[1], 9, Q.d); var t = on(x, y, R * .5, m + .2); label(c, 'r = 34 cm', t[0], t[1] - 4, { size: sz - 1, color: Q.r, align: 'center', plate: true }); t = on(x, y, R + 32, 15 * DEG); if (u > .9) label(c, q === 'len' ? 'l = 0.1768 m' : 'l = ?', q === 'len' ? W - 8 : t[0], t[1] - (q === 'len' ? (p ? 74 : 84) : 0), { size: sz + 1, color: Q.d, align: q === 'len' ? 'right' : 'left', plate: true }); t = on(x, y, R * .72, 13 * DEG); if (u > .7) label(c, '30°', t[0], t[1], { size: sz, color: Q.d, align: 'center', plate: true });
    if (q === 'time' || q === 'vel') { var v = on(e[0], e[1], p ? 84 : 116, m + Math.PI / 2); if (u > .02) { arrow(c, e[0], e[1], v[0], v[1], { color: Q.v, width: 7 }); } if (q === 'vel') subt(c, ['v', 't', ' = 0.884 m/s'], W - 8, 30, { size: sz, color: Q.v, align: 'right', plate: true }); else subt(c, ['v', 't', ' = ?'], W - 8, 30, { size: sz, color: Q.v, align: 'right', plate: true }); label(c, 'time ' + fmt(.2 * u, 2) + ' s', W - 12, H - 24, { size: sz, align: 'right', plate: true }); }
  }, 3);
});

/* ============================================================
   THE HAMMER: seen from above
   ============================================================ */
D.register('hammerv', function (node) {
  var b = fig(node, 1180, 480, 430, 640), ax = b.ax, w = 17, r = 1.7, t = 0, TT = 4.4; /* released after two turns */
  function range(v) { var a = 44 * DEG, h = 1.6, g = 9.81; return v * Math.cos(a) * (v * Math.sin(a) + Math.sqrt(v * v * Math.sin(a) * Math.sin(a) + 2 * g * h)) / g; }
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var S = p ? 78 : 108, x = p ? 180 : 250, y = p ? 224 : 236, v = w * r, z = still() ? .5 : t % TT, sl = .16, T1 = 2.2, end = DN, a = end - w * sl * (T1 - z), fly = z > T1; if (fly) a = end + .5 * w * sl * (1 - Math.exp(-(z - T1) * 2)); if (still()) { fly = true; a = end; z = T1 + .35; }
    ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, a, r, false, { free: fly }); var P = on(x, y, r * S, end); if (!fly) { var q = on(x, y, r * S, a), e = on(q[0], q[1], v * (p ? 2.4 : 2.8), a + Math.PI / 2); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: p ? 6 : 8 }); subt(c, ['v', 't'], e[0] + 8, e[1] - 6, { size: sz, color: Q.v, plate: true }); }
    else { var X = P[0] + v * sl * (z - T1) * S; line(c, [P, [W, P[1]]], K.MUT, 1.8, [6, 6]); line(c, [on(x, y, HAND * S, a), on(x, y, HAND * S, a)], K.INK, 1); if (X < W - (p ? 40 : 90)) { line(c, [[X, P[1]], [X - (r - HAND) * S * .8, P[1] + 5]], light() ? '#475569' : '#cbd5e1', 2.4); sphere(c, X, P[1], Math.max(8, .062 * S), '#59626f'); arrow(c, X + 10, P[1], X + 10 + v * (p ? 1.8 : 2.8), P[1], { color: Q.v, width: p ? 6 : 8 }); } }
    label(c, 'seen from above', p ? 10 : 20, 20, { size: p ? 15 : 17, color: K.MUT }); var X0 = p ? 20 : 660, Y0 = p ? 432 : 80; subt(c, ['v', 't', ' = rω'], X0, Y0, { size: sz + 4, color: Q.v }); subt(c, ['v', 't', ' = (' + fmt(r, 2) + ' m)(' + d0(w) + ' rad/s) = ' + fmt(v, 1) + ' m/s'], X0, Y0 + sz * 1.9, { size: p ? 18 : sz + 2, color: Q.v });
    var Rg = range(v), YY = p ? H - 56 : 330, x1 = p ? 24 : 660, k = (W - x1 - 40) / 100, i, L = []; if (p) { label(c, 'range at 44°: ' + d0(Rg) + ' m', X0, 516, { size: sz + 1, color: Q.d }); } else label(c, 'range at 44°: ' + d0(Rg) + ' m', X0, 196, { size: sz + 4, color: Q.d }); var hs = k * (p ? .62 : 1); for (i = 0; i <= 40; i++) { var xx = Rg * i / 40, tt = xx / (v * Math.cos(44 * DEG)); L.push([x1 + xx * k, YY - (1.6 + v * Math.sin(44 * DEG) * tt - 4.905 * tt * tt) * hs]); } line(c, L, Q.d, 3.5); line(c, [[x1, YY], [W - 10, YY]], K.INK, 2.2); (p ? [0, 25, 50, 75, 100] : [0, 20, 40, 60, 80, 100]).forEach(function (m) { line(c, [[x1 + m * k, YY], [x1 + m * k, YY + 7]], K.INK, 2); label(c, m + (m === 100 || p ? '' : ''), x1 + m * k, YY + 22, { size: p ? 14 : 17, align: 'center', color: K.MUT }); }); label(c, 'metres', x1 + 50 * k, YY + (p ? 42 : 50), { size: p ? 14 : 17, align: 'center', color: K.MUT });
  }
  slider(b.ctl, 'Angular velocity ω', 5, 18, .5, 17, function (v) { return fmt(v, 1) + ' rad/s'; }, function (v) { w = v; draw(); }); slider(b.ctl, 'Radius r', 1.2, 1.9, .05, 1.7, function (v) { return fmt(v, 2) + ' m'; }, function (v) { r = v; draw(); });
  plays(node, function (s) { t = s; draw(); }, .5);
});
D.register('whirl', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var S = Math.min(W, H) / 2 / 1.62, x = W / 2, y = H / 2, r = 1.3, th = still() ? .6 : .6 + s * 1.25; ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, th, r); var q = on(x, y, r * S, th), i = on(q[0], q[1], .62 * S, th + Math.PI), e = on(q[0], q[1], .72 * S, th + Math.PI / 2); arrow(c, q[0], q[1], i[0], i[1], { color: Q.a, width: p ? 7 : 10 }); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: p ? 5 : 7 }); sphere(c, q[0], q[1], Math.max(8, .062 * S), '#59626f'); var l = on(i[0], i[1], p ? 24 : 32, th - Math.PI / 2); subt(c, ['a', 'r'], l[0], l[1], { size: sz + 3, color: Q.a, align: 'center', plate: true }); l = on(e[0], e[1], p ? 18 : 24, th); subt(c, ['v', 't'], l[0], l[1], { size: sz, color: Q.v, align: 'center' });
  }, 1);
});
D.register('centripetal', function (node) {
  var b = fig(node, 1180, 480, 430, 700), ax = b.ax, w = 12, r = 1.2, th = .3, cut = -1, clock = 0, sl = .12, TF = 3;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var S = p ? 96 : 118, x = p ? W / 2 : 280, y = p ? 200 : H / 2, a = r * w * w, off = cut >= 0; ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, off ? cut + (th - cut) * .25 : th, r, false, { free: off });
    if (!off) { var q = on(x, y, r * S, th), i = on(q[0], q[1], Math.min(r * S * .62, 10 + a * .27), th + Math.PI), e = on(q[0], q[1], r * w * 5, th + Math.PI / 2); arrow(c, q[0], q[1], i[0], i[1], { color: Q.a, width: p ? 7 : 9 }); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: p ? 5 : 7 }); sphere(c, q[0], q[1], 9, '#59626f'); }
    else { var P = on(x, y, r * S, cut), D1 = (th - cut) * r * S, e2 = on(P[0], P[1], D1, cut + Math.PI / 2), far = on(P[0], P[1], 900, cut + Math.PI / 2); c.save(); c.beginPath(); c.rect(0, 0, p ? W : 600, p ? 410 : H); c.clip(); line(c, [P, far], K.MUT, 1.8, [6, 6]); sphere(c, e2[0], e2[1], 9, '#59626f'); var e3 = on(e2[0], e2[1], r * w * 5, cut + Math.PI / 2); arrow(c, e2[0], e2[1], e3[0], e3[1], { color: Q.v, width: p ? 5 : 7 }); c.restore(); dot(c, P[0], P[1], 5, K.INK); }
    part(ax, p ? 64 : 690, p ? 448 : 86, W - 20, H - (p ? 54 : 64), 0, 16, 0, 320); ax.frame({ grid: true, xticks: [0, 4, 8, 12, 16], yticks: [0, 100, 200, 300], xlabel: 'Angular velocity (rad/s)', yfmt: d0 }); var L = []; for (var v = 0; v <= 16; v += .5) L.push([v, r * v * v]); ax.poly(L, { color: Q.a, width: 4 }); var X = ax.X(w), Y = ax.Y(off ? 0 : a); line(c, [[X, ax.Y(0)], [X, Y]], K.MUT, 1.6, [5, 4]); dot(c, X, Y, 9, Q.a); subt(c, ['a', 'r', off ? ' = 0: no force, straight line' : ' = ω²r = ' + d0(a) + ' m/s²'], p ? 24 : 660, p ? 424 : 40, { size: p ? 18 : 24, color: Q.a });
  }
  selfslide(node, b.ctl, 'Angular velocity', 16, 12, function (v) { return d0(v) + ' rad/s'; }, function (v) { w = Math.max(1, v); draw(); }, function (q) { return 9.5 - 5.5 * Math.cos(q * .5 + 2.1); });
  var row = ctlRow(b.ctl), bt = el('button', 'iseg-b cutb'); bt.type = 'button'; bt.textContent = 'Cut the wire'; bt.setAttribute('data-unsafe', '1'); bt.addEventListener('click', function () { if (cut < 0) { cut = th; clock = 0; draw(); if (still()) { th = cut + 1; draw(); } } }); row.appendChild(bt);
  var st = node._start, sp = node._stop, raf, l; function lp(ts) { if (l) { var dt = Math.min(.05, (ts - l) / 1000); th += w * dt * sl; if (cut >= 0) { clock += dt; if (clock > TF) cut = -1; } } l = ts; draw(); raf = requestAnimationFrame(lp); }
  node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; l = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); cut = -1; th = .3; sp(); }; node._draw = draw; draw();
});

/* ============================================================
   ANGULAR ACCELERATION, and the two linear accelerations
   ============================================================ */
function vec(c, q, th, at, ar, k, Q, w, sz, names) { var t = on(q[0], q[1], at * k, th + (at < 0 ? -1 : 1) * 0 + Math.PI / 2), r = on(q[0], q[1], ar * k, th + Math.PI), e = [t[0] + r[0] - q[0], t[1] + r[1] - q[1]]; line(c, [t, e], C().MUT, 1.8, [6, 5]); line(c, [r, e], C().MUT, 1.8, [6, 5]); arrow(c, q[0], q[1], r[0], r[1], { color: Q.a, width: w }); arrow(c, q[0], q[1], t[0], t[1], { color: Q.t, width: w }); arrow(c, q[0], q[1], e[0], e[1], { color: C().INK, width: w + 1 }); if (names) { var a = on(r[0], r[1], sz * .95, th - Math.PI / 2 + Math.PI * 0); subt(c, ['a', 'r'], a[0], a[1], { size: sz, color: Q.a, align: 'center', plate: true }); a = on(t[0], t[1], sz * .95, th); if (Math.abs(at * k) > 12) subt(c, ['a', 't'], a[0], a[1], { size: sz, color: Q.t, align: 'center', plate: true }); a = on(e[0], e[1], sz * 1.3, th + Math.PI * .72); subt(c, ['a', 'total'], a[0], a[1], { size: sz, align: 'center', plate: true }); } return e; }
D.register('acc', function (node) {
  var b = fig(node, 660, 560, 430, 620, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 21; ax.clear(); var T = 4.2, z = still() ? 2.6 : Math.min(T, s % 5.4), al = .85, w = al * z, th = .5 * al * z * z - .5, S = p ? 100 : 104, x = p ? W / 2 : 178, y = p ? 176 : 170, r = 1.25, q = on(x, y, r * S, th), e = on(q[0], q[1], w * 24, th + Math.PI / 2); ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, th, r, true); arrow(c, q[0], q[1], e[0], e[1], { color: Q.v, width: 6 }); var h = on(x, y, (r - .17) * S, th), g = on(h[0], h[1], 46, th + Math.PI / 2); if (z < T || still()) { arrow(c, h[0], h[1], g[0], g[1], { color: Q.a, width: 6 }); } dot(c, q[0], q[1], 7, Q.v);
    if (!p) { subt(c, ['v', 't', ' = rω'], 440, 92, { size: sz + 5, color: Q.v }); label(c, 'grows', 440, 126, { size: sz - 2, color: K.MUT }); subt(c, ['a', 't', ' = αr'], 440, 196, { size: sz + 5, color: Q.a }); label(c, 'stays the same', 440, 230, { size: sz - 2, color: K.MUT }); }
    part(ax, p ? 54 : 66, p ? 392 : 372, W - 20, H - (p ? 54 : 58), 0, T, 0, 4); ax.frame({ grid: true, xticks: [], yticks: [0, 2, 4], xlabel: 'Time', yfmt: d0 }); label(c, 'angular velocity ω (rad/s)', p ? 14 : 30, p ? 370 : 348, { size: p ? 15 : 18, color: Q.v }); ax.poly([[0, 0], [z, al * z]], { color: Q.v, width: 4 }); dot(c, ax.X(z), ax.Y(al * z), 8, Q.v); if (z > 2) { var X0 = ax.X(1), X1 = ax.X(2), Y0 = ax.Y(al), Y1 = ax.Y(2 * al); line(c, [[X0, Y0], [X1, Y0], [X1, Y1]], Q.a, 3); label(c, 'slope = α', X1 + 10, (Y0 + Y1) / 2 + 6, { size: sz, color: Q.a }); }
  }, 2.6);
});
D.register('totals', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23, S = Math.min(W, H) / 2 / 1.62, x = W / 2, y = H / 2, r = 1.3, z = still() ? 2.6 : s % 6, w = .35 + .42 * z, th = .35 * z + .21 * z * z - 1.2; ax.clear(); ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, th, r); var q = on(x, y, r * S, th); vec(c, q, th, .42, w * w * .23, S * .95, Q, p ? 6 : 8, sz, true); sphere(c, q[0], q[1], Math.max(8, .062 * S), '#59626f'); }, 2.6);
});
D.register('atotal', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, w = 6, al = 8, r = 1.2;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 17 : 22; ax.clear(); var S = p ? 116 : 146, x = p ? 150 : 220, y = p ? 220 : H / 2 + 20, th = .55, at = al * r, ar = w * w * r, tot = Math.hypot(at, ar), k = (r * S * .94) / 175 * 1; k = Math.min(3.6, r * S * .92 / Math.max(48, ar)); ring(c, x, y, r * S, K.MUT, 1.8, [6, 6]); above(c, x, y, S, th, r); var q = on(x, y, r * S, th); vec(c, q, th, at, ar, k, Q, p ? 6 : 8, sz, true); sphere(c, q[0], q[1], 9, '#59626f');
    var X = p ? 74 : 700, k1 = (p ? W - 170 : 330) / 270, Y = p ? 440 : 110, dy = p ? 64 : 116; [['t', at, Q.t, 'αr'], ['r', ar, Q.a, 'ω²r'], ['total', tot, K.INK, '']].forEach(function (g, i) { var yy = Y + i * dy; subt(c, ['a', g[0]], X - 12, yy, { size: sz + 2, color: g[2], align: 'right' }); c.save(); c.fillStyle = g[2]; c.fillRect(X, yy - (p ? 13 : 20), Math.max(2, g[1] * k1), p ? 26 : 40); c.restore(); label(c, fmt(g[1], 1) + ' m/s²', X + g[1] * k1 + 12, yy, { size: sz, color: g[2] }); });
  }
  selfslide(node, b.ctl, 'Angular velocity ω', 30, 12, function (v) { return fmt(v / 2, 1) + ' rad/s'; }, function (v) { w = v / 2; draw(); }, function (q) { return 14 - 12 * Math.cos(q * .5 + 1.4); }); slider(b.ctl, 'Angular acceleration α', 0, 30, 1, 8, function (v) { return d0(v) + ' rad/s²'; }, function (v) { al = v; draw(); }); node._draw = draw; draw();
});
D.register('tri', function (node) {
  var b = fig(node, 660, 150, 430, 130, false), ax = b.ax; plays(node, function () { var c = ax.c, Q = QC(), K = C(), p = b.port, W = b.W, sz = p ? 16 : 20, x = p ? 50 : 70, y = p ? 78 : 88, k = (W - x - (p ? 26 : 40)) / 172.8; ax.clear(); arrow(c, x, y, x + 172.8 * k, y, { color: Q.a, width: 7 }); arrow(c, x, y, x, y - 9.6 * k - 6, { color: Q.t, width: 5 }); arrow(c, x, y, x + 172.8 * k, y - 9.6 * k, { color: K.INK, width: 5 }); subt(c, ['a', 'r', ' = 172.8'], x + 90 * k, y + (p ? 28 : 34), { size: sz, color: Q.a, align: 'center' }); subt(c, ['a', 't', ' = 9.6'], x - 30, y - 9.6 * k - (p ? 22 : 26), { size: sz, color: Q.t }); subt(c, ['a', 'total', ' ≈ 173'], x + 110 * k, y - 9.6 * k - (p ? 14 : 18), { size: sz, align: 'center' }); }, 0);
});
/* every step is either times r or divided by time */
D.register('bikewheel', function (node) {
  var b = fig(node, 1180, 450, 430, 640), ax = b.ax, r = .34, z = 9;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 21; ax.clear(); var g = .52, w = 2.6, a = 13, on1 = Math.floor(z / 1.1) % 8, V = [['θ', '', '0.52 rad', Q.d], ['ω', '', '2.6 rad/s', Q.v], ['α', '', '13 rad/s²', Q.a], ['l', '', fmt(g * r, p ? 3 : 4) + ' m', Q.d], ['v', 't', fmt(w * r, 3) + ' m/s', Q.v], ['a', 't', fmt(a * r, 2) + ' m/s²', Q.a]], bw = p ? 158 : 230, bh = p ? 86 : 100;
    var P = function (i) { return p ? [i < 3 ? 18 : W - 18 - bw, 50 + (i % 3) * 202] : [90 + (i % 3) * 395, i < 3 ? 48 : H - 48 - bh]; }, box = function (i, hot) { var q = P(i), v = V[i]; c.save(); c.fillStyle = tint(v[3], hot ? .24 : .10); c.strokeStyle = v[3]; c.lineWidth = hot ? 4 : 2; c.beginPath(); c.roundRect(q[0], q[1], bw, bh, 12); c.fill(); c.stroke(); c.restore(); subt(c, [v[0], v[1]], q[0] + bw / 2, q[1] + bh * .30, { size: sz + 5, color: v[3], align: 'center' }); label(c, v[2], q[0] + bw / 2, q[1] + bh * .70, { size: sz + 1, align: 'center' }); }, go = function (i, j, t, hot, col) { var A = P(i), B = P(j), h = (A[1] === B[1]), x0 = h ? A[0] + bw + 8 : A[0] + bw / 2, y0 = h ? A[1] + bh / 2 : A[1] + bh + 6, x1 = h ? B[0] - 8 : x0, y1 = h ? y0 : B[1] - 6; arrow(c, x0, y0, x1, y1, { color: hot ? col : K.MUT, width: hot ? 7 : 4 }); if (h) label(c, t, (x0 + x1) / 2, y0 - (p ? 16 : 22), { size: sz + (hot ? 2 : 0), color: hot ? col : K.INK, align: 'center' }); else label(c, t, x0 + 16, (y0 + y1) / 2 - 2, { size: sz + (hot ? 2 : 0), color: hot ? col : K.INK }); };
    var seq = [[0], [0, 3], [0, 1], [1, 4], [1, 2], [2, 5]], cur = seq[Math.min(5, Math.floor(z / 1.3))] || []; for (var i = 0; i < 6; i++) box(i, cur.indexOf(i) >= 0); [[0, 1, '÷ 0.2 s'], [1, 2, '÷ 0.2 s'], [0, 3, '× r'], [1, 4, '× r'], [2, 5, '× r']].forEach(function (q) { var hot = cur[0] === q[0] && cur[1] === q[1]; go(q[0], q[1], q[2], hot, q[2] === '× r' ? Q.r : Q.t); });
    label(c, 'angular', p ? 18 + bw / 2 : 78, p ? 24 : 48 + bh / 2, { size: p ? 17 : 19, color: K.MUT, align: p ? 'center' : 'right' }); label(c, 'linear', p ? W - 18 - bw / 2 : 78, p ? 24 : H - 48 - bh / 2, { size: p ? 17 : 19, color: K.MUT, align: p ? 'center' : 'right' });
  }
  slider(b.ctl, 'Wheel radius r', .20, .50, .01, .34, function (v) { return fmt(v, 2) + ' m'; }, function (v) { r = v; draw(); }); plays(node, function (s) { z = still() ? 0 : s % 9.2; draw(); }, 0);
});

/* ============================================================
   THE GYROSCOPE
   ============================================================ */
D.register('coriolis', function (node) {
  var b = fig(node, 660, 560, 430, 430, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 18 : 23; ax.clear(); var z = still() ? 2.2 : s, x = W / 2, y = H / 2 + 6, R = Math.min(W, H) * .43, th = z * .55, q = Math.sin(z * 1.9), v = Math.cos(z * 1.9), L = R * .46, d = -v * R * .16; /* pushed to the right of its velocity */
    c.save(); c.fillStyle = flat('g'); c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.restore(); ring(c, x, y, R, K.INK, 2); c.save(); c.translate(x, y); c.rotate(-th); line(c, [[-R * .86, 0], [R * .86, 0]], K.MUT, 2, [7, 6]); var X = q * L, Y = -d, bs = R * .13;
    line(c, [[X, Y - bs], [X, -R * .42]], K.MUT, 2); line(c, [[X, Y + bs], [X, R * .42]], K.MUT, 2); line(c, [[-R * .7, -R * .42], [R * .7, -R * .42]], K.INK, 4); line(c, [[-R * .7, R * .42], [R * .7, R * .42]], K.INK, 4); c.save(); c.fillStyle = Q.d; c.beginPath(); c.roundRect(X - bs, Y - bs, 2 * bs, 2 * bs, 6); c.fill(); c.restore(); if (Math.abs(v) > .12) { arrow(c, X + Math.sign(v) * bs, Y, X + Math.sign(v) * bs + v * R * .34, Y, { color: Q.v, width: p ? 6 : 8 }); arrow(c, X, Y + Math.sign(v) * bs, X, Y + Math.sign(v) * bs + v * R * .30, { color: Q.r, width: p ? 6 : 8 }); } c.restore();
    var m = on(x, y, Math.hypot(X, Y), th - Math.atan2(Y, X)); label(c, 'm', m[0], m[1], { size: sz, color: '#fff', align: 'center' }); bow(c, x, y, R * .93, th + .9, th + 1.75, Q.t, p ? 5 : 7, true); var o = on(x, y, R * .77, th + 1.4); label(c, 'Ω', o[0], o[1], { size: sz + 3, color: Q.t, align: 'center' }); label(c, 'v', p ? 14 : 20, 26, { size: sz + 3, color: Q.v }); label(c, 'velocity', p ? 34 : 48, 27, { size: sz - 4, color: K.MUT }); subt(c, ['F', 'Coriolis'], W - (p ? 12 : 20), 26, { size: sz + 1, color: Q.r, align: 'right' }); label(c, 'seen from above', W / 2, H - 14, { size: p ? 14 : 17, color: K.MUT, align: 'center' });
  }, 2.2);
});
/* the four masses in a view from the side and above. M1 +y, M3 −y, M2 −x, M4 +x; a = −2 Ω × v */
var MS = [['M1', 0, 1], ['M4', 1, 0], ['M3', 0, -1], ['M2', -1, 0]];
function chip(c, x, y, S, mode, om, t, K, Q, sz, o) {
  o = o || {}; var P = function (a, b, h) { return [x + (a * .87 - b * .50) * S, y + (-a * .34 - b * .46) * S - h * S]; }, v = Math.cos(t), q = .12 * Math.sin(t), k = om * .20, face = function (a, b, h, e, col, al) { var T = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (g) { return P(a + g[0] * e, b + g[1] * e, h); }), B = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (g) { return P(a + g[0] * e, b + g[1] * e, h - .10); }); c.save(); c.globalAlpha = al || 1; [[0, 1], [1, 2], [3, 0]].forEach(function (g) { c.fillStyle = shade(col, -.34); c.beginPath(); c.moveTo(T[g[0]][0], T[g[0]][1]); c.lineTo(T[g[1]][0], T[g[1]][1]); c.lineTo(B[g[1]][0], B[g[1]][1]); c.lineTo(B[g[0]][0], B[g[0]][1]); c.closePath(); c.fill(); }); c.fillStyle = col; c.strokeStyle = shade(col, -.45); c.lineWidth = 1.2; c.beginPath(); T.forEach(function (r, i) { i ? c.lineTo(r[0], r[1]) : c.moveTo(r[0], r[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore(); };
  c.save(); c.fillStyle = flat('g'); c.strokeStyle = K.MUT; c.lineWidth = 1.6; c.beginPath(); [[-1.12, -1.12], [1.12, -1.12], [1.12, 1.12], [-1.12, 1.12]].forEach(function (g, i) { var r = P(g[0], g[1], -.16); i ? c.lineTo(r[0], r[1]) : c.moveTo(r[0], r[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore();
  var ax3 = { roll: [1, 0, 0, 'X'], pitch: [0, 1, 0, 'Y'], yaw: [0, 0, 1, 'Z'] }[mode]; if (ax3) { var e0 = P(ax3[0] * -1.35, ax3[1] * -1.35, ax3[2] * -.1), e1 = P(ax3[0] * 1.42, ax3[1] * 1.42, ax3[2] * 1.05); line(c, [e0, e1], Q.t, 2.4, [8, 6]); }
  MS.slice().sort(function (a, b) { return b[2] - a[2] || a[1] - b[1]; }).forEach(function (m) {
    var r = .66 + q, vx = m[1] * v, vy = m[2] * v, dz = mode === 'roll' ? -k * vy : mode === 'pitch' ? k * vx : 0, dy = mode === 'yaw' ? -k * vx : 0, a = m[1] * r, bb = m[2] * r + dy, act = mode && (mode === 'roll' ? m[1] === 0 : m[2] === 0), g0 = P(a, bb, dz); face(a, bb, dz, .24, act ? '#d97a1e' : '#4a86c5'); label(c, m[0], g0[0], g0[1], { size: sz, color: '#fff', align: 'center' });
    var s1 = Math.sign(v) || 1; if (Math.abs(v) > .2) { var A = P(a + m[1] * s1 * .26, bb + m[2] * s1 * .26, dz), B = P(a + m[1] * s1 * (.26 + .26 * Math.abs(v)), bb + m[2] * s1 * (.26 + .26 * Math.abs(v)), dz); if (!o.nov) arrow(c, A[0], A[1], B[0], B[1], { color: Q.v, width: o.w || 4 }); if (act && om > .02) { var F = mode === 'yaw' ? [P(a, bb + Math.sign(dy) * .26, dz), P(a, bb + Math.sign(dy) * (.26 + 1.6 * Math.abs(dy)), dz)] : [P(a, bb, dz + (dz > 0 ? .06 : -.16)), P(a, bb, dz + (dz > 0 ? .06 : -.16) + dz * 1.7)]; arrow(c, F[0][0], F[0][1], F[1][0], F[1][1], { color: Q.a, width: o.w || 5 }); } }
  });
  if (ax3) { label(c, ax3[3], e1[0] + (mode === 'yaw' ? 16 : mode === 'roll' ? 12 : -14), e1[1] - 6, { size: sz + 3, color: Q.t, align: 'center' }); }
}
D.register('mems', function (node, d) {
  var three = d.q === 'three', b = three ? fig(node, 1180, 300, 430, 760, false) : fig(node, 660, 520, 430, 400, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, t = (still() ? .08 : s) * 4; ax.clear();
    if (three) ['roll', 'pitch', 'yaw'].forEach(function (m, i) { var x = p ? W / 2 : W * (i + .5) / 3, y = p ? 150 + i * 250 : 172; chip(c, x, y, p ? 116 : 118, m, 1, t, K, Q, 15, { w: 4 }); label(c, m, p ? 14 : x - 180, p ? 34 + i * 250 : 24, { size: p ? 21 : 23, color: Q.t }); });
    else { chip(c, W / 2, H / 2 - (p ? 6 : 12), p ? 142 : 218, '', 0, t, K, Q, p ? 18 : 24, { w: p ? 5 : 7 }); label(c, 'driven in and out all the time', W / 2, H - 18, { size: p ? 16 : 20, color: Q.v, align: 'center' }); } }, .3);
});
D.register('gyromems', function (node) {
  var b = fig(node, 1180, 470, 430, 640), ax = b.ax, mode = 'yaw', om = 400, z = .08;
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20; ax.clear(); chip(c, p ? W / 2 : 300, p ? 190 : H / 2 + 26, p ? 146 : 196, mode, om / 500, z * 4, K, Q, p ? 17 : 21, { w: p ? 5 : 6 });
    part(ax, p ? 24 : 680, p ? 420 : 70, W - 20, H - (p ? 46 : 56), 0, 8, -1.15, 1.15); line(c, [[ax.X(0), ax.Y(0)], [ax.X(8), ax.Y(0)]], K.INK, 1.8); label(c, 'movement of the drive', p ? 24 : 680, p ? 370 : 24, { size: sz, color: Q.v }); label(c, 'signal: how far the masses are pushed', p ? 24 : 680, p ? 396 : 52, { size: sz, color: Q.a }); var A = [], B = [], off = still() ? 0 : z % (TAU / 4); for (var i = 0; i <= 160; i++) { var x = i / 20, q = (x + z) * 4 * .5; A.push([x, .95 * Math.sin(q)]); B.push([x, om / 500 * .9 * Math.cos(q)]); } ax.poly(A, { color: Q.v, width: 2 }); ax.poly(B, { color: Q.a, width: 4.5 }); void off; label(c, 'time', W - 20, ax.Y(-1.15) + (p ? 18 : 24), { size: sz - 2, color: K.MUT, align: 'right' });
  }
  selfslide(node, b.ctl, 'Rotation rate', 500, 400, function (v) { return d0(v) + ' °/s'; }, function (v) { om = v; draw(); }, function (q) { return 250 - 250 * Math.cos(q * .6 + 2.2); }); keepOut(seg(ctlRow(b.ctl), [['roll', 'roll (X)'], ['pitch', 'pitch (Y)'], ['yaw', 'yaw (Z)']], 'yaw', function (v) { mode = v; draw(); }));
  var st = node._start, sp = node._stop, raf, t0; function lp(ts) { t0 = t0 || ts; z = (ts - t0) / 1000 + .3; draw(); raf = requestAnimationFrame(lp); } node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); z = .08; sp(); }; node._draw = draw; draw();
});

/* ============================================================
   THE WHEEL OF THE RACING WHEELCHAIR (66 cm)
   ============================================================ */
/* ------------------------------------------------------------------
   The wheel-mounted gyroscope trace from the lecture, digitised from the
   figure on the conversion slides: angular velocity of the wheel in deg/s,
   sampled every 0.1278 s for 52 s. The ripple on the way up is the pushes.

   Everything else on these two figures is computed from this array --
   the unit conversions, the exponential fit and the force-velocity
   profile -- so the numbers on the slides are the athlete's own.
   ------------------------------------------------------------------ */
var WC_DT = 0.12776;
var WC_W = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3.3, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 3.3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3.3, 26.7, 63.3, 100, 140, 173.3,
  200, 216.7, 216.7, 210, 206.7, 203.3, 203.3, 226.7, 253.3, 276.7, 283.3, 276.7, 273.3, 270,
  263.3, 290, 313.3, 336.7, 343.3, 340, 330, 326.7, 333.3, 376.7, 406.7, 416.7, 416.7, 403.3,
  403.3, 400, 426.7, 443.3, 443.3, 436.7, 430, 430, 423.3, 453.3, 463.3, 463.3, 456.7, 453.3,
  443.3, 463.3, 503.3, 533.3, 523.3, 523.3, 526.7, 623.3, 696.7, 696.7, 700, 706.7, 796.7, 853.3,
  846.7, 843.3, 866.7, 963.3, 950, 960, 956.7, 1016.7, 1066.7, 1056.7, 1056.7, 1080, 1166.7,
  1133.3, 1140, 1150, 1220, 1206.7, 1220, 1206.7, 1263.3, 1280, 1283.3, 1276.7, 1290, 1350,
  1336.7, 1336.7, 1336.7, 1403.3, 1380, 1390, 1376.7, 1430, 1423.3, 1436.7, 1420, 1450, 1466.7,
  1456.7, 1456.7, 1463.3, 1516.7, 1490, 1493.3, 1483.3, 1546.7, 1523.3, 1530, 1516.7, 1570,
  1553.3, 1566.7, 1553.3, 1593.3, 1583.3, 1596.7, 1583.3, 1620, 1613.3, 1616.7, 1606.7, 1636.7,
  1646.7, 1643.3, 1636.7, 1646.7, 1670, 1660, 1656.7, 1673.3, 1690, 1680, 1673.3, 1683.3, 1710,
  1696.7, 1693.3, 1703.3, 1730, 1710, 1710, 1703.3, 1736.7, 1726.7, 1726.7, 1733.3, 1746.7,
  1743.3, 1736.7, 1746.7, 1760, 1756.7, 1750, 1766.7, 1776.7, 1773.3, 1766.7, 1783.3, 1780, 1790,
  1776.7, 1803.3, 1796.7, 1800, 1790, 1813.3, 1813.3, 1813.3, 1796.7, 1820, 1813.3, 1816.7,
  1803.3, 1826.7, 1816.7, 1823.3, 1813.3, 1833.3, 1826.7, 1833.3, 1823.3, 1850, 1836.7, 1846.7,
  1830, 1863.3, 1850, 1853.3, 1840, 1873.3, 1843.3, 1863.3, 1846.7, 1880, 1843.3, 1863.3, 1846.7,
  1880, 1860, 1866.7, 1853.3, 1880, 1876.7, 1870, 1860, 1886.7, 1873.3, 1876.7, 1863.3, 1890,
  1880, 1883.3, 1870, 1896.7, 1886.7, 1886.7, 1873.3, 1903.3, 1886.7, 1890, 1880, 1903.3, 1896.7,
  1896.7, 1883.3, 1913.3, 1896.7, 1896.7, 1883.3, 1913.3, 1903.3, 1900, 1890, 1913.3, 1900, 1900,
  1886.7, 1913.3, 1900, 1903.3, 1893.3, 1910, 1903.3, 1906.7, 1886.7, 1913.3, 1903.3, 1896.7,
  1883.3, 1910, 1890, 1896.7, 1880, 1903.3, 1890, 1890, 1876.7, 1893.3, 1893.3, 1893.3, 1880,
  1906.7, 1893.3, 1893.3, 1883.3, 1906.7, 1890, 1890, 1883.3, 1903.3, 1890, 1893.3, 1880, 1913.3,
  1890, 1893.3, 1880, 1896.7, 1893.3, 1886.7, 1880, 1900, 1883.3, 1886.7, 1876.7, 1910, 1886.7,
  1886.7, 1876.7, 1906.7, 1873.3, 1880, 1870, 1893.3, 1873.3, 1883.3, 1866.7, 1886.7, 1873.3,
  1873.3, 1866.7, 1880, 1876.7, 1876.7, 1866.7, 1873.3, 1870, 1870, 1863.3, 1860, 1876.7, 1860,
  1860, 1860, 1860, 1860, 1860, 1860, 1860, 1860, 1860, 1860];

var WR = .33, WT = (WC_W.length - 1) * WC_DT, UN = { deg: [1, 'deg/s', 2000, [0, 500, 1000, 1500, 2000], 0], rad: [DEG, 'rad/s', 36, [0, 10, 20, 30], 1], ms: [DEG * WR, 'm/s', 12, [0, 4, 8, 12], 1], km: [DEG * WR * 3.6, 'km/h', 44, [0, 10, 20, 30, 40], 1] };
function wcat(t) { return WC_W[Math.max(0, Math.min(WC_W.length - 1, Math.round(t / WC_DT)))]; }
function trace(ax, unit, till, K, Q, p) { var U = UN[unit]; ax.frame({ grid: true, xticks: p ? [0, 20, 40] : [0, 10, 20, 30, 40, 50], yticks: U[3], xlabel: 'Time (s)', yfmt: d0 }); var L = []; WC_W.forEach(function (v, i) { if (i * WC_DT <= till) L.push([i * WC_DT, v * U[0]]); }); ax.poly(L, { color: Q.v, width: 3 }); return U; }
D.register('wtrace', function (node) {
  var b = fig(node, 660, 280, 430, 300, false), ax = b.ax;
  plays(node, function (s) { var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, t = still() ? WT : Math.min(WT, (s % 9) / 7.5 * WT); ax.clear(); part(ax, 66, 40, W - 16, H - 54, 0, 52, 0, 2000); trace(ax, 'deg', t, K, Q, p); label(c, 'angular velocity of the wheel (deg/s)', 14, 18, { size: p ? 15 : 18, color: Q.v }); dot(c, ax.X(t), ax.Y(wcat(t)), 7, Q.v); }, 9);
});
function chain(c, x, y, w, h, v, K, Q, p) { var R = [['gyroscope', v, 'deg/s', K.INK, 0, '× π / 180'], ['wheel', v * DEG, 'rad/s', Q.t, 1, '× r  (0.33 m)'], ['wheelchair', v * DEG * WR, 'm/s', Q.v, 2, '× 3.6'], ['', v * DEG * WR * 3.6, 'km/h', Q.d, 1, '']]; R.forEach(function (r, i) { var X = p ? x : x + i * (w + (p ? 0 : 98)), Y = p ? y + i * (h + 40) : y; c.save(); c.fillStyle = tint(r[3], .10); c.strokeStyle = r[3]; c.lineWidth = 2.4; c.beginPath(); c.roundRect(X, Y, w, h, 12); c.fill(); c.stroke(); c.restore(); label(c, fmt(r[1], r[4]), X + (p ? w * .56 : w / 2), Y + h * (p ? .5 : .40), { size: p ? 25 : 34, color: r[3], align: p ? 'right' : 'center' }); label(c, r[2], X + (p ? w * .60 : w / 2), Y + h * (p ? .5 : .76), { size: p ? 18 : 20, color: K.MUT, align: p ? 'left' : 'center' }); if (i < 3) { if (p) { arrow(c, x + w * .22, Y + h + 4, x + w * .22, Y + h + 36, { color: K.MUT, width: 4 }); label(c, r[5], x + w * .30, Y + h + 20, { size: 17, color: i === 1 ? Q.r : K.INK }); } else { arrow(c, X + w + 8, Y + h / 2, X + w + 90, Y + h / 2, { color: i === 1 ? Q.r : K.MUT, width: 5 }); label(c, r[5].replace('  (0.33 m)', ''), X + w + 49, Y + h / 2 - 24, { size: 17, color: i === 1 ? Q.r : K.INK, align: 'center' }); if (i === 1) label(c, '0.33 m', X + w + 49, Y + h / 2 + 24, { size: 17, color: Q.r, align: 'center' }); } } }); }
D.register('gyroconv', function (node) {
  var b = fig(node, 1180, 460, 430, 700), ax = b.ax, v = 1000, th = .4;
  function draw() { var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H; ax.clear(); var R = p ? 92 : 108, x = p ? W / 2 : 180, y = p ? 112 : 126, w = v * DEG; bike(c, x, y, R, th, K); ring(c, x, y, R * .84, light() ? '#1f2937' : '#94a3b8', 4); var q = on(x, y, R * .36, th); c.save(); c.translate(q[0], q[1]); c.rotate(-th); c.fillStyle = Q.a; c.beginPath(); c.roundRect(-13, -9, 26, 18, 5); c.fill(); c.restore(); line(c, [[x - R - 20, y + R + 2], [p ? W - 10 : W - 40, y + R + 2]], K.INK, 2.2); if (w > .5) { arrow(c, x + R + 24, y, x + R + 24 + w * WR * (p ? 8 : 26), y, { color: Q.v, width: p ? 6 : 9 }); if (!p) label(c, 'speed of the wheelchair', x + R + 24, y - 30, { size: 18, color: Q.v }); } if (p) chain(c, 24, 250, W - 48, 72, v, K, Q, true); else chain(c, 32, 290, 206, 124, v, K, Q, false); }
  selfslide(node, b.ctl, 'Gyroscope reading', 1900, 1000, function (q) { return d0(q) + ' deg/s'; }, function (q) { v = q; draw(); }, function (q) { return 950 - 950 * Math.cos(q * .45); }); var st = node._start, sp = node._stop, raf, l; function lp(ts) { if (l) th -= v * DEG * (ts - l) / 1000 * .22; l = ts; draw(); raf = requestAnimationFrame(lp); } node._start = function () { st(); cancelAnimationFrame(raf); if (still()) return; l = 0; raf = requestAnimationFrame(lp); }; node._stop = function () { cancelAnimationFrame(raf); th = .4; sp(); }; node._draw = draw; draw();
});
D.register('wcdata', function (node) {
  var b = fig(node, 1180, 470, 430, 520), ax = b.ax, u = 'deg', t = 42;
  function draw() { var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H; ax.clear(); part(ax, p ? 62 : 80, p ? 86 : 46, p ? W - 14 : 800, H - (p ? 54 : 62), 0, 52, 0, UN[u][2]); var U = trace(ax, u, 60, K, Q, p), v = wcat(t), X = ax.X(t); line(c, [[X, ax.Y(0)], [X, ax.Y(v * U[0])]], K.MUT, 1.8, [5, 4]); dot(c, X, ax.Y(v * U[0]), 9, Q.a); if (p) { label(c, 'at ' + fmt(t, 0) + ' s: ' + fmt(v * U[0], U[4]) + ' ' + U[1], W / 2, 28, { size: 22, align: 'center', color: Q.v }); label(c, u === 'deg' ? 'the gyroscope' : u === 'rad' ? '× π / 180' : u === 'ms' ? '× π / 180 × 0.33 m' : '× π / 180 × 0.33 m × 3.6', W / 2, 58, { size: 17, align: 'center', color: K.MUT }); } else { label(c, U[1], 80, 22, { size: 19, color: Q.v }); label(c, 'at ' + fmt(t, 0) + ' s', 850, 40, { size: 22, color: K.MUT }); [['deg', ''], ['rad', '× π / 180'], ['ms', '× 0.33 m'], ['km', '× 3.6']].forEach(function (r, i) { var V = UN[r[0]], y = 100 + i * 96, hot = r[0] === u; label(c, fmt(v * V[0], V[4]) + ' ' + V[1], 850, y, { size: hot ? 31 : 24, color: hot ? Q.v : K.INK }); if (i) { label(c, r[1], 884, y - 48, { size: 18, color: i === 2 ? Q.r : K.MUT }); arrow(c, 864, y - 66, 864, y - 28, { color: i === 2 ? Q.r : K.MUT, width: 3 }); } }); } }
  selfslide(node, b.ctl, 'Time', 52, 42, function (v) { return d0(v) + ' s'; }, function (v) { t = v; draw(); }, function (q) { return Math.min(52, (q % 13) / 11 * 52); }); keepOut(seg(ctlRow(b.ctl), [['deg', 'deg/s'], ['rad', 'rad/s'], ['ms', 'm/s'], ['km', 'km/h']], 'deg', function (v) { u = v; draw(); })); node._draw = draw; draw();
});
D.register('wcfv', function (node) {
  var b = fig(node, 1180, 470, 430, 760), ax = b.ax, m = 75, F = null, h = 0;
  (function () { var i0 = Math.ceil(18 / WC_DT), i1 = Math.floor(50 / WC_DT); for (var tau = 1; tau <= 14; tau += .05) for (var t0 = 5; t0 <= 18; t0 += .25) { var a = 0, d = 0, i, t, q, ss = 0; for (i = i0; i <= i1; i++) { t = i * WC_DT; q = 1 - Math.exp(-(t - t0) / tau); a += q * WC_W[i] * DEG * WR; d += q * q; } var V = a / d; for (i = i0; i <= i1; i++) { q = WC_W[i] * DEG * WR - V * (1 - Math.exp(-(i * WC_DT - t0) / tau)); ss += q * q; } if (!F || ss < F.ss) F = { v: V, tau: tau, t0: t0, ss: ss }; } })();
  function draw() {
    var c = ax.c, K = C(), Q = QC(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 19; ax.clear(); part(ax, p ? 48 : 62, p ? 60 : 58, p ? W - 12 : 540, p ? 306 : H - 62, 0, 52, 0, 12); ax.frame({ grid: true, xticks: p ? [0, 20, 40] : [0, 10, 20, 30, 40, 50], yticks: [0, 4, 8, 12], xlabel: p ? '' : 'Time (s)', yfmt: d0 }); if (p) xname(ax, 'Time (s)'); label(c, 'velocity (m/s)', p ? 10 : 30, 18, { size: sz, color: Q.v }); label(c, 'fitted curve', p ? 150 : 190, 18, { size: sz, color: Q.a }); ax.poly(WC_W.map(function (v, i) { return [i * WC_DT, v * DEG * WR]; }), { color: Q.v, width: 3.4 }); var L = [], f = function (t) { return F.v * (1 - Math.exp(-(t - F.t0) / F.tau)); }, i; for (i = 0; i <= 80; i++) { var t = F.t0 + (52 - F.t0) * i / 80; L.push([t, f(t)]); } ax.poly(L, { color: Q.a, width: 2.6, dash: [8, 6] }); var tn = F.t0 + (h % 1) * 22, vn = f(tn); dot(c, ax.X(tn), ax.Y(vn), 8, Q.a);
    var F0 = m * F.v / F.tau, P = F0 * F.v / 4; part(ax, p ? 54 : 680, p ? 442 : 58, W - (p ? 14 : 24), H - (p ? 54 : 62), 0, 12, 0, 240); ax.frame({ grid: true, xticks: [0, 4, 8, 12], yticks: [0, 100, 200], xlabel: 'Velocity (m/s)', yfmt: d0 }); label(c, 'force (N)', p ? 10 : 650, p ? 398 : 18, { size: sz, color: Q.d }); label(c, 'power, up to ' + d0(P) + ' W', p ? 110 : 760, p ? 398 : 18, { size: sz, color: Q.r }); ax.poly([[0, F0], [F.v, 0]], { color: Q.d, width: 4.5 }); L = []; for (i = 0; i <= 50; i++) { var v = F.v * i / 50; L.push([v, F0 * (1 - v / F.v) * v / P * 100]); } ax.poly(L, { color: Q.r, width: 3.4 }); dot(c, ax.X(vn), ax.Y(F0 * (1 - vn / F.v)), 8, Q.a); subt(c, ['F', '0', ' = ' + d0(F0) + ' N'], ax.X(0) + 14, ax.Y(F0) - 18, { size: sz + 1, color: Q.d, plate: true }); subt(c, ['v', '0', ' = ' + fmt(F.v, 1) + ' m/s'], ax.X(F.v) + 22, ax.Y(0) - (p ? 58 : 76), { size: sz + 1, color: Q.d, align: 'right', plate: true });
  }
  slider(b.ctl, 'Athlete and chair', 50, 110, 1, 75, function (v) { return d0(v) + ' kg'; }, function (v) { m = v; draw(); }); plays(node, function (s) { h = still() ? .3 : (s % 7) / 7; draw(); }, 2.1);
});


D.boot();

})();
