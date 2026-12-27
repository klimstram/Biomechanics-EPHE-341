/* ============================================================
   EPHE 341 — Linear Kinetics II: impulse and friction
   Interactive figures. Needs deck-core.js. No other dependencies.

   The jump figure is built to reproduce the lecture's own impulse numbers
   (−86.6, +204.1, −15.0 N·s) exactly: each phase of the trace is a shape
   whose integral is known in closed form, so the amplitude that carries the
   published area is solved for rather than fitted. Every number the slide
   quotes therefore comes out of the figure rather than being written on it.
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

/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"jump": "marcus", "stand": "joseph"};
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
/* a body that sways about its ankles by the angle a (forwards is positive), the feet stay on the ground */
function sway(c, name, x, gy, S, a, o) { o = o || {}; var ad = [{ b: 'pelvis', ax: [0, 1, 0], a: a }, { b: 'foot_l', ax: [0, 1, 0], a: -a }, { b: 'foot_r', ax: [0, 1, 0], a: -a }], A, B; o.add = ad.concat(o.more || []); if (!window.P3 || !P3.body || !(A = P3.body(name, 0, { who: o.who }))) return guy(c, name, 0, x, gy, S, o); B = P3.body(name, 0, o); var k = B.j.ankR, q = A.j.ankR; return guy(c, name, 0, x + (q[0] - k[0]) * S * (o.flip ? -1 : 1), gy + (k[1] - q[1]) * S, S, o); }

/* a measured movement drawn on the 3D body. P is a projector, P(x, y, z) in metres (x forwards, y to the left, z up) gives a point of the canvas;
   the hips stand above the point px, py of the floor. k makes the body larger */
function bodyP(c, name, u, P, px, py, k, o) {
  o = o || {}; if (!window.P3 || !P3.body) return null; var a = P(0, 0, 0), x = P(1, 0, 0), y = P(0, 1, 0), z = P(0, 0, 1), S = Math.sqrt(Math.pow(x.x - a.x, 2) + Math.pow(y.x - a.x, 2) + Math.pow(z.x - a.x, 2)), ri = [(x.x - a.x) / S, (y.x - a.x) / S, (z.x - a.x) / S], up = [-(x.y - a.y) / S, -(y.y - a.y) / S, -(z.y - a.y) / S], B = P3.body(name, u, { who: o.who, ri: ri, up: up }); if (!B) return null;
  var h = B.v.hips, q = P(px, py, 0), gx = h[0] * ri[0] + h[1] * ri[1], gz = h[0] * up[0] + h[1] * up[1]; S *= k || 1; return guy(c, name, u, q.x - gx * S, q.y + gz * S, S, { who: o.who, ri: ri, up: up, alpha: o.alpha, shirt: o.shirt });
}
/* a pose seen from the side. J(name) gives a joint on the canvas, S pixels per metre: the 3D body takes the angles of the thighs, the legs,
   the feet, the arms and the trunk, and its feet stand where the feet of the pose stand */
function hang(a, b) { return Math.atan2(b[0] - a[0], a[1] - b[1]); }
function poseSag(c, J, S, o) {
  o = o || {}; var W = o.who || castOf_('stand'), B0 = window.P3 && P3.body ? P3.body('stand', 0, { who: W, ri: [1, 0, 0], up: [0, 0, 1] }) : null; if (!B0) return null; var f = J('toeR')[0] + J('toeL')[0] >= J('heelR')[0] + J('heelL')[0] ? 1 : -1; if (o.dir) f = o.dir; var T = function (n) { var p = J(n); return [f * p[0] / S, -p[1] / S]; }, N = B0.j, nz = function (v) { while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; }, D_ = function (a, b) { return -nz(hang(T(a), T(b)) - hang(N[a], N[b])); }, hm = function (F) { var a = F('hipR'), b = F('hipL'); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, F0 = function (n) { return N[n]; }, up_ = function (F) { var h = hm(F), s = F('neck'); return Math.atan2(s[0] - h[0], s[1] - h[1]); }, dT = nz(up_(T) - up_(F0)), pe = .6 * dT, ad = [['pelvis', pe], ['spine_01', .2 * dT], ['spine_02', .2 * dT]], hd = nz(Math.atan2(T('head')[0] - T('neck')[0], T('head')[1] - T('neck')[1]) - Math.atan2(N.head[0] - N.neck[0], N.head[1] - N.neck[1])); ad.push(['neck_01', Math.max(-.7, Math.min(.7, .7 * nz(hd - dT)))]);
  ['R', 'L'].forEach(function (s) { var l = s.toLowerCase(), th = D_('hip' + s, 'knee' + s), ca = D_('knee' + s, 'ank' + s), ft = D_('heel' + s, 'toe' + s), ua = D_('sh' + s, 'el' + s), fa = D_('el' + s, 'wr' + s); ad.push(['thigh_' + l, nz(th - pe)], ['calf_' + l, nz(ca - th)], ['foot_' + l, nz(ft - ca)], ['upperarm_' + l, ua - dT], ['lowerarm_' + l, nz(fa - ua)]); });
  ad = ad.map(function (q) { return { b: q[0], ax: [0, 1, 0], a: q[1] }; }); var B = P3.body('stand', 0, { who: W, add: ad, ri: [1, 0, 0], up: [0, 0, 1] }), low = function (F) { return Math.min(F('heelR')[1], F('toeR')[1], F('heelL')[1], F('toeL')[1]); }, FB = function (n) { return B.j[n]; }, z0 = low(F0), t = low(T), bl = low(FB), ht = hm(T), hb = hm(FB), k = o.k || Math.max(.90, Math.min(1.12, (ht[1] - t) / Math.max(.2, hb[1] - bl))), fl = t - (o.sole == null ? .035 : o.sole), Sk = S * k; if (o.big) Sk *= o.big;
  /* placed by its centre of mass; tall is the height of the centre of mass above the soles, in metres */
  if (o.tall) Sk = S * o.tall / (B.com[1] - bl + z0); if (o.com) return guy(c, 'stand', 0, o.com[0] - f * B.com[0] * Sk, o.com[1] + B.com[1] * Sk, Sk, { who: W, add: ad, ri: [1, 0, 0], up: [0, 0, 1], flip: f < 0, alpha: o.alpha, shirt: o.shirt });
  return guy(c, 'stand', 0, f * ht[0] * S - f * hb[0] * Sk, -fl * S + (bl - z0) * Sk, Sk, { who: W, add: ad, ri: [1, 0, 0], up: [0, 0, 1], flip: f < 0, alpha: o.alpha, shirt: o.shirt });
}
function castOf_(n) { return window.CAST[n] || 'mateo'; }
/* pictures that do not change while something else moves: drawn once, then copied */
function keep3(c, store, key, x, y, w, h, alpha, fn) {
  var id = key + (light() ? 'l' : 'd'), q = store[id]; if (!window.P3 || !P3.body || P3.wait || !PON) { c.save(); c.globalAlpha *= alpha; fn(c, x, y); c.restore(); return; }
  if (!q) { q = document.createElement('canvas'); q.width = Math.ceil(w * 3); q.height = Math.ceil(h * 3); var k = q.getContext('2d'); k.scale(3, 3); fn(k, 0, 0); store[id] = q; } c.save(); c.imageSmoothingQuality = 'high'; c.globalAlpha *= alpha; c.drawImage(q, x, y, w, h); c.restore();
}
/* the measured jump (SUSU-46) at the time t; the clip of the 3D body is the same trial */
function jump3(c, t, P, o) { if (!window.P3 || !P3.body) return null; var a = s46('hipR', t), b = s46('hipL', t); return bodyP(c, 'jump', Math.max(0, Math.min(1, .565 + (t - .96) * .6)), P, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .945, o); }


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


/* ============================================================
   A MEASURED COUNTERMOVEMENT JUMP
   SUSU youth motion dataset (UVic), subject SUSU-46,
   trial "SUSU-46-Vertical Jump(Single)1". Two force plates at 450 Hz, one foot on each,
   resampled here to 200 Hz over the 1.76 s around the jump.

   Body weight is the mean of the first quiet second of the record
   (595.9 N, sd 2.2 N -> 60.74 kg). That matters: a window
   chosen closer to the movement is already contaminated by the subject
   settling, and a 12 N error in body weight is worth 0.16 m/s at take-off.

   FZ is the total vertical force in newtons. Velocity and displacement are
   NOT stored - the widgets integrate FZ, which is the point. The window
   starts in quiet standing (residual velocity 4 mm/s), so integrating from
   the first sample with v = 0 reproduces the full-record numbers.

   COM is the centre of mass measured independently from 83 markers at 90 Hz
   (12-segment Winter model), in millimetres relative to standing, aligned to
   the force clock. The two agree to r = 0.9999, RMS 14 mm - they are separate
   instruments measuring the same thing.
   ============================================================ */
var J46 = {
  subject: 'SUSU-46', rate: 200, mass: 60.74, bw: 595.9,
  tOnset: 0.4489, tBottom: 0.6422, tTo: 0.96, tLand: 1.4133,
  vto: 2.2717, hFromV: 0.263, hFromFlight: 0.252, flight: 0.4533,
  dip: -0.3475, peakF: 1225.1, peakP: 2658.3,
  FZ: [
  587,585,583,580,575,573,572,570,569,564,563,561,556,555,550,548,541,540,530,521,515,508,502,
  494,489,484,477,472,463,457,451,449,441,441,437,434,430,430,427,425,419,411,401,387,376,366,
  357,351,346,346,346,343,340,339,335,335,333,329,328,325,321,317,311,310,305,308,317,332,349,
  367,381,394,406,413,418,426,435,443,450,459,468,476,489,499,517,533,554,568,587,598,614,632,
  645,659,673,690,705,722,742,762,775,796,817,843,870,896,922,944,967,983,1003,1021,1036,1050,
  1062,1073,1084,1092,1100,1105,1113,1123,1133,1140,1146,1152,1155,1160,1167,1174,1178,1181,
  1183,1183,1180,1172,1167,1163,1159,1154,1146,1139,1133,1125,1118,1111,1105,1101,1098,1096,
  1096,1096,1100,1101,1105,1109,1118,1122,1124,1129,1133,1136,1140,1141,1144,1150,1155,1167,
  1173,1187,1197,1209,1217,1219,1222,1223,1217,1202,1172,1133,1078,1007,918,816,702,581,468,
  360,255,163,94,54,23,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
  0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
  0,0,0,0,0,0,0,0,0,66,191,302,409,697,1222,680,679,839,771,852,874,946,1082,1355,1909,2249,
  2188,1768,1467,1241,1172,1185,1154,1085,1037,1010,992,978,962,955,948,949,946,928,903,879,
  860,837,819,798,776,757,746,743,735,736,740,749,758,770,776,780,787,791,791,793,791,788,782,
  777,775,777,782,790,797,802,809,810
  ],
  COM: [
  10,10,10,10,10,10,10,9,9,9,9,8,8,8,8,7,7,7,6,6,6,5,5,4,4,3,3,2,1,0,0,-1,-2,-3,-5,-6,-7,-9,
  -10,-12,-13,-15,-17,-19,-21,-23,-25,-27,-30,-32,-35,-37,-40,-43,-46,-49,-53,-56,-59,-63,-67,
  -71,-75,-79,-83,-88,-92,-97,-101,-106,-111,-116,-122,-127,-132,-137,-143,-148,-154,-160,
  -165,-171,-177,-183,-189,-195,-200,-206,-212,-218,-224,-230,-236,-242,-247,-253,-259,-264,
  -270,-275,-281,-286,-291,-296,-301,-306,-311,-315,-320,-324,-328,-332,-336,-339,-342,-346,
  -348,-351,-354,-356,-358,-360,-361,-363,-364,-365,-365,-366,-366,-366,-366,-365,-364,-363,
  -362,-361,-359,-357,-354,-352,-349,-346,-343,-339,-336,-332,-328,-323,-319,-314,-309,-303,
  -298,-292,-286,-280,-274,-267,-260,-253,-246,-238,-231,-223,-214,-206,-197,-188,-179,-169,
  -160,-150,-139,-129,-118,-107,-96,-84,-72,-60,-47,-35,-22,-9,3,17,30,42,55,68,81,93,105,117,
  129,140,150,161,170,180,189,198,206,215,223,231,239,246,253,261,268,274,281,287,293,299,304,
  309,314,319,323,327,331,335,339,342,345,348,351,353,355,357,358,360,361,362,362,363,363,363,
  362,362,361,360,358,357,355,353,350,347,345,341,338,335,331,327,322,318,313,308,302,297,291,
  285,279,272,265,258,251,243,236,227,219,211,202,193,183,174,164,154,144,133,122,111,100,89,
  77,66,54,42,30,18,6,-5,-17,-28,-39,-50,-60,-70,-80,-89,-97,-105,-113,-120,-127,-133,-140,
  -145,-151,-156,-162,-167,-172,-177,-182,-187,-191,-196,-200,-204,-208,-212,-216,-220,-224,
  -228,-232,-236,-239,-243,-247,-250,-254,-257,-260,-264,-267,-270,-273,-276,-279,-281,-284,
  -286,-289,-291,-294,-296,-298,-300
  ]
};

/* Velocity and displacement, by integrating the measured force twice. This is
   done here rather than stored so the figures can show the integration being
   done, and so there is exactly one copy of the arithmetic. */
var J46K = (function () {
  var n = J46.FZ.length, dt = 1 / J46.rate, m = J46.mass, bw = J46.bw;
  var v = new Array(n), s = new Array(n), i, a0, a1;
  v[0] = 0; s[0] = 0;
  for (i = 1; i < n; i++) {
    a0 = (J46.FZ[i - 1] - bw) / m;
    a1 = (J46.FZ[i] - bw) / m;
    v[i] = v[i - 1] + (a0 + a1) / 2 * dt;
    s[i] = s[i - 1] + (v[i - 1] + v[i]) / 2 * dt;
  }
  function at(t) {
    var x = Math.max(0, Math.min(n - 1, t * J46.rate));
    var i0 = Math.floor(x), i1 = Math.min(n - 1, i0 + 1), f = x - i0;
    return { t: t,
             f: J46.FZ[i0] + (J46.FZ[i1] - J46.FZ[i0]) * f,
             v: v[i0] + (v[i1] - v[i0]) * f,
             s: s[i0] + (s[i1] - s[i0]) * f,
             c: (J46.COM[i0] + (J46.COM[i1] - J46.COM[i0]) * f) / 1000 };
  }
  return { n: n, dt: dt, dur: (n - 1) / J46.rate, v: v, s: s, at: at,
           tAt: function (i) { return i / J46.rate; } };
})();


/* ============================================================
   THE SAME JUMP, AS A MEASURED SKELETON

   Twenty-two joint centres built from SUSU-46's 83 markers, resampled to
   40 Hz and put on the FORCE clock (the two systems in this dataset are
   not synchronised — this trial's markers run 133 ms ahead of the plate,
   and that offset is baked out here).

   Millimetres, in a body frame taken from quiet standing: +x is the way
   he faces, +y is to his left, +z is up from the floor, origin under the
   ankles. Standing head top is 1706 mm; in flight it reaches 2047 mm.
   ============================================================ */
var S46_J = ['head', 'neck', 'trunk', 'pelvis', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'hipL', 'kneeL', 'ankL', 'heelL', 'mtL', 'toeL', 'hipR', 'kneeR', 'ankR', 'heelR', 'mtR', 'toeR'];
var S46_RATE = 40, S46_N = 70;
var S46_P = [
  140,-7,1708,96,20,1454,61,-1,1228,40,1,957,64,195,1423,-44,326,1213,33,216,1053,67,-212,1398,
  -37,-338,1218,39,-221,1056,108,91,859,34,142,426,-16,144,50,-114,66,-1,87,136,2,144,154,10,108,
  -95,866,81,-143,439,15,-146,37,-79,-86,-8,133,-141,10,199,-149,5,144,-8,1707,98,20,1453,61,-2,
  1227,38,1,956,66,195,1422,-42,326,1212,32,216,1051,70,-212,1398,-35,-337,1216,39,-219,1052,105,
  90,859,38,142,426,-15,144,50,-114,66,-1,87,136,2,144,154,10,105,-95,865,84,-143,439,16,-146,37,
  -80,-86,-8,133,-141,10,199,-149,5,148,-8,1706,101,19,1452,61,-2,1227,35,0,955,68,195,1422,-38,
  327,1211,31,216,1048,74,-213,1396,-32,-337,1214,39,-218,1049,102,90,857,45,143,426,-13,144,50,
  -114,66,-1,87,136,2,144,154,10,103,-96,864,88,-144,439,17,-146,37,-80,-86,-8,133,-141,10,199,
  -149,5,152,-8,1704,104,19,1450,61,-3,1226,31,-1,955,71,194,1420,-36,327,1210,29,215,1045,77,
  -214,1395,-29,-338,1213,38,-219,1046,98,89,857,55,145,426,-9,144,51,-114,66,0,87,136,2,144,154,
  10,99,-97,862,92,-144,439,18,-146,37,-80,-86,-8,133,-141,10,200,-149,5,158,-9,1701,108,19,1448,
  62,-3,1224,27,-1,953,75,194,1418,-33,327,1208,27,214,1042,81,-214,1392,-27,-340,1211,37,-220,
  1044,93,89,855,66,146,424,-5,145,51,-113,66,0,87,136,2,144,154,9,95,-97,860,97,-145,438,20,-146,
  37,-80,-86,-8,133,-141,10,200,-149,6,164,-10,1696,112,18,1444,64,-4,1221,22,-1,951,79,194,1416,
  -30,328,1206,24,213,1039,86,-215,1389,-24,-341,1210,36,-220,1041,87,88,852,78,148,423,-1,146,51,
  -113,66,1,88,136,2,145,154,9,91,-97,858,104,-146,437,22,-147,38,-80,-86,-8,133,-141,10,200,-148,
  6,171,-11,1690,117,18,1439,64,-4,1217,16,-2,947,83,193,1411,-27,329,1203,19,212,1034,92,-216,
  1385,-21,-342,1207,33,-219,1038,81,87,848,89,151,420,2,146,51,-113,66,1,88,136,2,145,153,8,85,
  -97,854,112,-148,436,25,-148,38,-80,-86,-8,133,-141,10,199,-148,6,179,-12,1682,122,17,1432,64,
  -4,1210,10,-3,942,88,193,1405,-24,329,1198,14,212,1027,97,-216,1378,-18,-343,1203,30,-219,1032,
  74,87,841,98,154,417,5,147,51,-113,66,1,88,136,2,145,154,9,79,-98,849,121,-150,434,28,-149,38,
  -80,-86,-8,133,-141,10,199,-149,6,187,-13,1671,128,17,1421,65,-4,1201,3,-3,934,94,193,1396,-21,
  329,1190,9,211,1018,104,-216,1368,-16,-344,1196,25,-219,1025,67,86,833,107,157,413,8,148,51,
  -113,66,1,87,136,2,145,154,9,72,-99,841,131,-155,431,31,-150,38,-80,-86,-8,133,-141,10,199,-149,
  6,196,-14,1657,135,17,1409,65,-3,1190,-4,-4,924,101,193,1384,-19,329,1180,3,210,1007,111,-216,
  1356,-13,-345,1187,19,-220,1015,59,86,822,116,160,409,11,149,52,-113,66,1,87,136,2,144,154,10,
  64,-99,831,143,-159,428,35,-152,38,-80,-87,-8,133,-142,10,199,-150,7,206,-15,1639,143,17,1392,
  67,-4,1176,-12,-4,912,107,192,1369,-17,329,1168,-2,209,994,118,-216,1340,-11,-346,1176,13,-219,
  1003,51,85,809,126,164,404,14,150,52,-113,66,1,87,136,2,144,154,10,56,-99,818,156,-163,424,39,
  -154,38,-80,-86,-8,133,-143,11,199,-151,7,215,-16,1617,150,17,1372,68,-4,1158,-20,-5,897,114,
  192,1350,-15,329,1152,-8,208,978,125,-217,1322,-9,-346,1162,8,-220,987,42,85,794,137,168,398,17,
  151,52,-113,66,1,87,136,2,144,154,10,48,-100,801,169,-168,418,43,-155,38,-80,-86,-8,132,-143,11,
  199,-151,8,225,-16,1592,157,17,1348,69,-5,1137,-28,-6,878,122,192,1327,-13,329,1134,-14,207,959,
  132,-217,1299,-7,-347,1144,2,-220,969,33,84,774,149,173,391,21,152,52,-113,66,1,87,137,2,144,
  154,10,40,-101,782,182,-170,412,48,-156,38,-80,-86,-8,132,-144,11,198,-152,8,235,-16,1563,165,
  17,1320,70,-5,1112,-36,-7,856,129,192,1301,-12,328,1111,-20,206,937,138,-217,1273,-6,-347,1122,
  -2,-220,947,25,84,751,160,176,384,25,152,52,-113,65,1,87,137,2,144,154,10,32,-102,759,196,-172,
  405,52,-156,38,-80,-86,-8,132,-144,11,198,-153,9,245,-16,1530,171,15,1287,71,-5,1083,-44,-7,831,
  135,191,1270,-11,328,1085,-25,206,912,145,-217,1242,-4,-348,1096,-8,-221,922,16,84,725,173,180,
  375,29,153,53,-113,65,0,87,137,2,144,154,10,24,-102,732,210,-173,397,57,-156,38,-80,-86,-8,132,
  -144,11,198,-152,8,254,-15,1494,179,16,1252,71,-7,1051,-51,-8,803,142,191,1236,-10,327,1056,-31,
  205,883,151,-218,1208,-2,-349,1067,-11,-221,893,8,84,696,185,183,365,33,154,53,-113,65,0,87,137,
  2,143,154,10,17,-103,702,223,-173,389,61,-156,38,-80,-86,-8,132,-143,11,198,-152,8,262,-15,1456,
  186,15,1215,71,-8,1018,-57,-8,773,148,190,1200,-10,326,1024,-36,205,852,158,-218,1172,1,-349,
  1035,-15,-221,862,1,84,665,197,185,355,37,154,53,-113,65,1,87,137,2,144,154,10,11,-103,671,236,
  -172,380,66,-156,39,-80,-86,-8,132,-143,10,199,-151,7,270,-14,1416,191,15,1176,73,-8,982,-61,-8,
  741,154,190,1162,-9,326,991,-40,205,820,163,-219,1133,3,-349,1001,-17,-221,828,-4,85,633,210,
  186,345,42,154,53,-113,65,1,88,137,2,144,155,9,6,-103,639,249,-170,372,70,-155,38,-79,-86,-8,
  133,-143,10,199,-151,6,278,-13,1376,197,15,1137,74,-8,946,-66,-8,710,159,189,1124,-8,325,958,
  -42,205,787,169,-219,1094,5,-349,966,-20,-221,794,-9,86,601,222,186,335,46,154,53,-113,65,1,88,
  136,2,144,154,9,2,-103,606,260,-168,363,74,-154,39,-79,-86,-8,133,-143,10,199,-151,6,284,-12,
  1337,203,15,1099,75,-8,910,-69,-8,677,164,189,1087,-6,325,925,-44,205,754,174,-220,1056,9,-349,
  930,-21,-221,759,-12,87,568,234,185,324,50,153,53,-112,64,2,88,136,1,145,154,8,-1,-103,574,271,
  -166,354,78,-153,39,-80,-86,-7,133,-143,9,199,-150,5,290,-11,1300,207,15,1063,76,-8,876,-70,-7,
  647,168,188,1052,-5,325,893,-45,205,722,178,-220,1021,12,-349,895,-21,-221,725,-13,87,538,246,
  183,314,55,152,53,-112,64,2,89,136,1,145,154,7,-2,-101,542,282,-163,346,82,-151,40,-80,-86,-7,
  133,-142,9,200,-151,3,295,-10,1266,211,15,1030,78,-8,845,-70,-7,618,171,188,1020,-5,324,864,-45,
  205,693,181,-220,988,14,-349,863,-21,-220,694,-13,88,510,256,182,304,59,152,53,-111,64,2,89,136,
  1,146,154,6,-3,-101,514,291,-160,337,85,-150,40,-79,-86,-7,134,-142,9,200,-151,3,299,-9,1238,
  215,16,1002,79,-9,818,-69,-7,594,174,188,992,-4,324,838,-44,205,667,184,-220,960,17,-349,835,
  -19,-221,665,-11,88,486,265,181,294,62,151,54,-111,64,2,90,136,0,146,155,6,-2,-101,489,298,-157,
  330,88,-148,40,-79,-85,-6,134,-142,9,201,-150,2,301,-8,1216,218,15,980,82,-9,796,-68,-7,574,176,
  188,969,-2,323,816,-43,204,646,188,-220,937,21,-349,811,-18,-221,642,-9,88,467,273,179,288,65,
  149,54,-111,64,4,90,136,0,146,155,5,0,-101,470,304,-155,324,90,-147,41,-79,-85,-5,134,-142,9,
  201,-150,2,303,-7,1200,221,15,964,85,-9,781,-66,-7,560,179,188,954,1,323,801,-41,205,630,192,
  -221,920,25,-349,794,-15,-221,626,-7,88,454,279,176,282,68,148,56,-110,63,5,91,135,0,147,155,5,
  2,-101,456,309,-152,320,92,-146,41,-79,-85,-6,134,-142,9,201,-150,1,304,-6,1192,224,15,956,88,
  -9,773,-65,-7,552,182,188,945,4,323,792,-39,206,621,196,-221,911,30,-350,784,-12,-220,617,-5,88,
  447,282,172,279,69,146,57,-110,62,5,90,135,1,147,154,4,4,-100,449,312,-148,317,93,-144,41,-79,
  -85,-6,134,-142,9,201,-150,1,306,-6,1191,226,15,955,91,-9,772,-62,-7,552,184,188,944,8,323,790,
  -35,206,619,199,-221,910,34,-351,782,-9,-220,615,-3,88,446,285,169,277,71,145,57,-109,62,5,91,
  135,1,147,154,4,6,-100,449,314,-145,315,94,-143,41,-79,-85,-6,134,-141,9,201,-150,1,307,-6,1198,
  229,16,962,94,-10,779,-59,-7,558,187,188,951,11,323,796,-32,205,625,202,-221,916,39,-351,786,-6,
  -221,620,0,88,453,286,167,277,72,144,57,-109,62,6,91,135,1,148,154,4,9,-100,455,315,-142,314,94,
  -142,41,-79,-85,-6,134,-141,9,201,-150,1,307,-6,1214,231,16,978,97,-9,794,-56,-8,572,189,188,
  966,14,323,809,-29,205,639,205,-221,931,44,-351,799,-2,-221,633,3,87,466,285,166,280,72,143,58,
  -109,61,6,91,135,1,148,154,4,12,-101,469,315,-141,316,94,-142,41,-79,-85,-6,134,-141,9,201,-151,
  1,307,-6,1237,232,16,1000,100,-9,815,-52,-8,592,190,189,988,16,323,830,-26,205,659,208,-221,953,
  48,-351,820,3,-222,653,7,87,486,282,164,285,71,142,58,-109,61,6,91,135,1,148,154,4,16,-101,489,
  314,-138,319,93,-142,41,-79,-86,-5,134,-142,9,201,-151,0,306,-6,1268,233,16,1030,103,-10,844,
  -48,-8,619,191,189,1017,18,323,857,-23,205,686,210,-221,983,53,-352,847,8,-222,680,10,87,513,
  277,161,291,69,141,56,-109,61,5,91,135,1,148,154,4,20,-101,515,311,-135,325,92,-142,41,-79,-87,
  -4,135,-142,9,202,-151,0,304,-5,1305,234,17,1067,105,-10,879,-43,-8,652,191,189,1053,19,323,891,
  -19,205,720,212,-220,1019,57,-352,881,14,-222,714,16,88,546,269,159,300,65,141,56,-109,62,5,90,
  135,1,148,155,4,26,-101,548,306,-133,332,91,-141,41,-79,-87,-3,135,-142,9,202,-151,0,301,-3,
  1350,233,18,1111,107,-9,922,-36,-8,690,190,190,1096,21,323,931,-15,205,760,214,-220,1063,61,
  -351,922,21,-222,753,22,88,585,260,156,311,62,141,55,-110,62,5,90,135,1,147,155,4,33,-101,587,
  299,-132,343,89,-141,42,-78,-87,-2,135,-143,8,202,-151,-1,298,-2,1402,228,9,1162,109,-10,970,
  -29,-8,735,187,190,1147,22,323,978,-10,205,806,214,-220,1114,65,-351,968,27,-222,799,31,89,631,
  248,153,327,58,141,55,-110,63,5,90,136,1,148,155,4,41,-100,632,288,-132,357,87,-142,43,-77,-87,
  0,136,-143,8,203,-152,-1,294,-1,1461,224,9,1221,111,-10,1025,-20,-6,786,184,190,1205,22,323,
  1032,-3,205,858,212,-220,1172,68,-350,1021,35,-222,850,41,90,683,231,150,346,53,140,56,-110,63,
  6,90,136,1,148,156,3,51,-99,684,273,-133,375,83,-144,46,-76,-89,5,137,-144,8,203,-152,-2,289,0,
  1528,219,9,1288,113,-10,1088,-8,-5,843,178,189,1270,23,323,1092,5,207,917,209,-221,1237,69,-349,
  1079,44,-221,908,53,91,743,205,149,372,46,142,57,-109,64,10,91,137,0,148,156,3,64,-97,742,253,
  -138,399,79,-147,54,-74,-88,16,139,-145,7,204,-153,-3,283,0,1602,213,10,1362,114,-10,1156,6,-4,
  906,172,189,1342,24,323,1158,14,208,981,203,-222,1309,69,-349,1144,53,-220,971,68,92,808,171,
  151,408,39,146,65,-104,65,27,94,138,0,149,156,2,78,-96,807,225,-144,432,74,-150,65,-67,-87,36,
  143,-146,7,203,-153,-4,277,0,1678,206,11,1439,116,-9,1229,20,-3,972,167,189,1417,26,324,1228,24,
  209,1049,196,-222,1385,69,-348,1213,61,-220,1038,82,92,875,132,152,455,38,153,83,-91,71,63,99,
  141,1,151,157,1,93,-95,875,189,-148,474,73,-154,83,-53,-92,67,149,-145,6,206,-153,-4,269,0,1750,
  198,10,1511,119,-8,1299,33,-3,1037,161,189,1489,28,325,1295,32,209,1117,189,-221,1458,68,-347,
  1283,70,-222,1105,94,93,941,92,150,512,45,161,115,-65,81,120,111,145,15,161,161,1,106,-94,940,
  150,-151,524,77,-162,113,-29,-99,116,160,-149,15,213,-156,-6,259,0,1813,192,10,1576,121,-8,1361,
  45,-2,1094,154,188,1553,28,327,1355,38,209,1178,182,-220,1523,67,-349,1346,76,-224,1168,106,94,
  1002,62,152,568,48,165,163,-39,80,181,124,146,59,174,166,27,118,-91,998,120,-157,572,77,-170,
  158,-10,-103,172,168,-153,53,220,-157,9,249,0,1861,185,9,1627,123,-8,1411,50,-1,1142,147,186,
  1604,27,328,1405,42,211,1229,178,-221,1576,65,-352,1399,81,-225,1224,111,94,1050,61,160,615,39,
  164,206,-41,68,226,120,143,108,171,166,79,123,-88,1045,117,-160,619,68,-171,204,-22,-105,217,
  159,-153,102,213,-157,60,240,0,1903,180,10,1669,121,-9,1452,49,-1,1184,141,186,1646,26,328,1445,
  44,213,1268,174,-221,1618,64,-354,1442,83,-226,1269,109,95,1089,71,162,658,33,159,253,-48,58,
  279,96,141,144,141,167,110,122,-90,1087,126,-156,662,57,-169,255,-42,-105,269,130,-158,143,179,
  -163,95,229,-1,1948,176,9,1707,116,-10,1488,46,0,1218,137,187,1682,25,327,1477,40,212,1299,173,
  -222,1656,64,-353,1477,82,-225,1303,106,95,1124,87,161,694,29,153,297,-63,50,322,73,136,182,117,
  162,146,119,-90,1123,139,-152,698,46,-167,301,-66,-107,318,98,-159,181,144,-164,131,222,0,1980,
  173,10,1738,112,-10,1520,42,0,1247,133,187,1712,22,327,1506,37,210,1328,172,-221,1687,64,-351,
  1506,79,-223,1331,103,95,1154,101,160,724,27,150,333,-79,50,362,58,127,216,102,149,178,116,-90,
  1152,148,-152,728,37,-167,341,-86,-111,363,71,-154,215,114,-159,162,218,0,2004,170,11,1762,109,
  -9,1544,39,-1,1271,131,188,1736,19,327,1530,33,210,1353,172,-221,1710,62,-350,1529,76,-222,1355,
  101,95,1179,107,158,749,27,148,359,-87,56,394,48,115,239,91,132,199,113,-90,1176,152,-152,753,
  31,-167,372,-97,-114,399,52,-150,241,94,-153,186,213,1,2024,168,11,1780,106,-9,1562,38,-1,1289,
  128,188,1755,15,328,1551,30,210,1374,170,-221,1728,60,-350,1547,73,-221,1373,101,95,1199,109,
  154,766,29,147,375,-91,64,415,45,106,255,89,118,214,112,-89,1195,151,-151,771,27,-167,391,-102,
  -114,422,42,-147,259,82,-149,203,209,2,2038,167,13,1794,104,-9,1576,38,-1,1302,125,188,1770,12,
  328,1565,28,209,1389,168,-221,1742,58,-350,1561,70,-222,1387,101,95,1212,107,149,778,30,145,384,
  -94,68,423,49,102,267,94,111,226,111,-91,1208,146,-151,783,23,-168,401,-105,-114,431,42,-145,
  271,83,-147,216,206,3,2045,164,13,1802,103,-9,1583,39,-1,1309,121,188,1778,9,327,1573,29,209,
  1397,164,-221,1750,55,-351,1569,69,-222,1395,102,94,1218,103,146,783,30,143,389,-94,67,423,55,
  104,272,102,113,233,111,-91,1215,138,-150,788,21,-167,403,-107,-114,429,49,-145,276,94,-145,226,
  202,3,2047,161,13,1803,102,-9,1584,39,-1,1310,117,187,1780,8,327,1574,30,209,1398,160,-221,1752,
  51,-351,1571,69,-222,1398,102,93,1219,97,144,782,29,143,387,-91,62,417,62,110,272,109,122,235,
  111,-92,1215,130,-151,789,20,-167,399,-105,-112,420,57,-146,276,104,-148,227,199,4,2042,158,13,
  1798,101,-9,1579,39,-1,1304,115,188,1774,8,328,1567,31,209,1392,156,-221,1748,47,-350,1567,69,
  -222,1394,102,93,1212,90,144,775,27,143,379,-86,56,405,68,116,266,117,132,231,110,-92,1210,121,
  -153,783,19,-167,388,-102,-108,406,67,-150,271,115,-152,223,196,4,2031,156,13,1787,100,-10,1568,
  38,-1,1293,114,188,1762,9,328,1554,32,209,1379,153,-221,1738,44,-350,1556,67,-222,1383,102,92,
  1199,83,145,763,27,144,365,-80,53,388,76,120,254,124,139,221,109,-93,1198,114,-156,772,18,-167,
  372,-96,-104,387,77,-153,260,125,-158,212,193,4,2013,154,13,1770,99,-9,1550,37,-2,1274,113,189,
  1744,9,328,1536,32,209,1361,149,-221,1721,40,-349,1539,65,-222,1366,100,91,1180,75,146,745,27,
  146,345,-76,54,365,83,123,236,132,144,205,108,-93,1180,106,-160,754,18,-169,350,-89,-101,363,85,
  -158,241,136,-164,196,191,4,1989,150,11,1746,97,-9,1526,35,-2,1250,113,189,1720,10,329,1511,31,
  209,1337,146,-221,1697,36,-349,1516,63,-222,1342,99,90,1155,67,146,721,27,148,319,-73,57,337,90,
  127,213,140,148,182,105,-94,1156,98,-162,731,19,-171,324,-81,-101,335,94,-162,217,146,-172,175,
  189,5,1959,148,10,1716,96,-9,1495,33,-3,1220,113,189,1689,10,330,1481,30,209,1307,143,-221,1667,
  31,-348,1487,59,-222,1313,97,89,1125,61,147,690,26,151,288,-69,61,302,95,133,183,145,154,154,
  103,-95,1126,92,-165,703,22,-174,292,-74,-103,301,104,-166,189,157,-177,148,188,5,1921,147,10,
  1679,95,-9,1459,30,-3,1184,113,189,1652,10,330,1444,28,209,1270,140,-221,1631,26,-348,1451,55,
  -222,1277,94,88,1087,57,148,653,26,155,252,-68,66,263,96,140,147,146,162,119,99,-97,1090,86,
  -169,668,24,-177,256,-68,-106,262,113,-169,155,168,-180,117,186,4,1878,146,11,1636,92,-9,1415,
  26,-4,1141,113,190,1609,11,331,1401,26,208,1227,136,-221,1587,20,-347,1409,50,-222,1235,89,87,
  1044,58,150,611,24,159,211,-70,71,222,90,148,103,140,171,74,95,-98,1048,84,-174,628,26,-180,213,
  -63,-107,219,118,-174,115,173,-186,78,186,5,1828,146,11,1586,90,-8,1366,20,-5,1093,114,190,1558,
  11,332,1351,23,208,1178,133,-220,1537,15,-347,1362,44,-223,1186,83,85,994,66,152,562,22,163,164,
  -75,75,180,78,153,52,125,176,20,88,-99,1000,87,-178,580,27,-182,167,-60,-105,174,116,-180,66,
  169,-195,28,186,5,1771,146,11,1529,88,-8,1310,11,-6,1037,115,191,1502,11,333,1295,19,208,1123,
  132,-220,1481,11,-348,1309,36,-225,1132,74,84,938,83,154,510,18,164,117,-93,78,135,59,151,5,102,
  169,-1,79,-101,944,98,-182,527,27,-186,117,-64,-109,127,106,-181,13,158,-196,-8,187,5,1708,146,
  11,1466,85,-8,1247,0,-7,978,116,191,1439,11,334,1235,13,207,1065,130,-219,1420,7,-349,1250,29,
  -225,1074,62,83,878,107,155,456,-9,158,80,-142,71,65,43,146,-1,91,163,3,69,-101,884,117,-186,
  471,6,-187,70,-108,-113,52,94,-177,6,153,-186,-1,188,4,1646,147,11,1401,80,-9,1184,-14,-7,918,
  116,190,1376,7,333,1174,6,207,1003,130,-220,1356,4,-349,1189,22,-225,1013,49,84,816,123,157,406,
  -20,157,59,-162,73,23,37,147,0,91,164,4,53,-102,822,139,-187,423,-1,-185,44,-131,-118,1,83,-174,
  9,147,-180,6,192,4,1590,149,11,1342,75,-9,1127,-28,-5,864,117,191,1316,2,330,1116,-2,207,943,
  128,-221,1296,1,-347,1129,15,-223,952,36,84,758,129,157,362,-26,149,49,-172,72,-2,28,143,2,84,
  161,9,38,-104,766,157,-189,387,1,-179,36,-135,-112,-11,75,-171,10,141,-180,9,197,4,1542,153,12,
  1294,71,-10,1081,-39,-5,820,117,191,1267,-3,328,1068,-11,208,893,128,-221,1246,-2,-343,1078,9,
  -221,900,22,85,712,157,153,339,-20,146,52,-179,70,1,22,143,2,78,161,7,26,-103,721,192,-183,372,
  12,-176,41,-136,-110,-6,74,-174,10,140,-183,5,203,3,1500,155,12,1253,67,-9,1043,-48,-6,784,119,
  192,1228,-6,328,1031,-22,208,857,130,-221,1206,-4,-342,1040,2,-220,861,12,86,677,182,154,330,-9,
  145,54,-175,68,5,24,142,1,81,162,5,19,-103,685,216,-175,364,22,-172,42,-135,-110,-4,76,-173,10,
  142,-182,3,210,3,1465,157,12,1219,64,-8,1011,-54,-8,754,120,192,1197,-10,329,1003,-29,207,830,
  133,-220,1173,-5,-345,1012,-4,-222,833,6,85,648,192,158,316,-5,145,54,-175,67,5,24,142,1,80,162,
  5,14,-104,656,231,-164,348,27,-167,43,-135,-109,-4,76,-171,10,142,-182,3,217,1,1435,158,12,1189,
  63,-9,983,-59,-9,728,120,192,1169,-14,329,979,-35,205,807,136,-220,1146,-4,-347,988,-7,-225,810,
  1,84,623,199,162,302,-3,147,55,-176,67,5,24,142,1,80,162,5,10,-105,630,243,-156,338,32,-164,43,
  -135,-109,-4,76,-171,10,143,-181,3,223,1,1407,159,13,1164,62,-9,958,-63,-10,705,119,192,1144,
  -18,328,955,-39,205,783,140,-220,1120,-2,-348,966,-9,-225,787,-4,83,600,208,165,295,1,147,56,
  -174,66,7,25,142,1,81,162,5,7,-105,606,254,-150,329,35,-161,44,-134,-108,-3,77,-170,10,143,-181,
  3,227,0,1382,160,13,1139,61,-10,934,-66,-10,683,119,192,1120,-22,327,932,-44,205,760,143,-219,
  1096,1,-348,942,-8,-225,765,-8,84,578,216,166,289,5,146,58,-173,64,9,25,142,2,82,162,4,5,-104,
  584,262,-145,323,39,-159,46,-133,-108,-1,78,-170,11,144,-181,2,232,-1,1359,162,14,1116,60,-11,
  913,-70,-11,664,118,192,1097,-24,326,910,-49,203,738,147,-219,1073,5,-348,920,-8,-225,743,-12,
  85,559,222,167,283,7,146,60,-172,63,10,26,141,1,82,162,4,2,-104,564,268,-141,317,41,-156,46,
  -132,-107,-1,78,-169,11,144,-180,2,237,-2,1338,165,15,1096,60,-11,895,-73,-12,646,118,192,1077,
  -26,325,891,-54,202,719,152,-218,1052,10,-349,899,-8,-225,722,-16,85,542,226,167,278,9,146,60,
  -172,62,11,26,141,1,82,162,4,-2,-104,545,271,-137,312,42,-155,47,-133,-106,-2,78,-169,11,144,
  -180,2,242,-3,1319,167,16,1078,59,-12,878,-76,-12,632,120,192,1060,-27,324,875,-56,202,704,157,
  -218,1033,15,-350,881,-9,-226,705,-20,84,528,229,166,275,11,146,60,-171,62,12,26,142,1,82,162,4,
  -5,-105,530,274,-135,308,43,-154,47,-133,-106,-2,78,-168,11,144,-180,2
];
var S46_IX = (function () { var o = {}; S46_J.forEach(function (n, i) { o[n] = i; }); return o; })();

/* joint n at time t seconds into the window, in metres */
function s46(n, t) {
  var i = S46_IX[n], f = Math.max(0, Math.min(S46_N - 1, t * S46_RATE));
  var a = Math.floor(f), u = f - a, b = Math.min(S46_N - 1, a + 1);
  var ia = (a * S46_J.length + i) * 3, ib = (b * S46_J.length + i) * 3;
  return [(S46_P[ia]     + (S46_P[ib]     - S46_P[ia])     * u) / 1000,
          (S46_P[ia + 1] + (S46_P[ib + 1] - S46_P[ia + 1]) * u) / 1000,
          (S46_P[ia + 2] + (S46_P[ib + 2] - S46_P[ia + 2]) * u) / 1000];
}

/* ---- the shared 3D layer, same as the Forces deck ---- */
function view3(az, tilt, S, cx, cy) {
  var ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt);
  return function (x, y, z) {
    var u = x * ca - y * sa, v = x * sa + y * ca;
    return { x: cx + u * S, y: cy + (v * st - z * ct) * S, d: v };
  };
}
var S46_LINKS = [
  ['head', 'neck', 'c'], ['neck', 'trunk', 'c'], ['trunk', 'pelvis', 'c'],
  ['neck', 'shL', 'l'], ['shL', 'elL', 'l'], ['elL', 'wrL', 'l'],
  ['neck', 'shR', 'r'], ['shR', 'elR', 'r'], ['elR', 'wrR', 'r'],
  ['pelvis', 'hipL', 'l'], ['hipL', 'kneeL', 'l'], ['kneeL', 'ankL', 'l'],
  ['ankL', 'heelL', 'l'], ['heelL', 'mtL', 'l'], ['mtL', 'toeL', 'l'], ['ankL', 'mtL', 'l'],
  ['pelvis', 'hipR', 'r'], ['hipR', 'kneeR', 'r'], ['kneeR', 'ankR', 'r'],
  ['ankR', 'heelR', 'r'], ['heelR', 'mtR', 'r'], ['mtR', 'toeR', 'r'], ['ankR', 'mtR', 'r']
];
function s46Floor(c, P, K, half, step) {
  var i;
  c.save(); c.strokeStyle = K.SOFT; c.globalAlpha = 0.4; c.lineWidth = 1;
  for (i = -3; i <= 3; i++) {
    var a = P(i * step, -half, 0), b = P(i * step, half, 0);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    var e = P(-3 * step, i * step, 0), f2 = P(3 * step, i * step, 0);
    c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(f2.x, f2.y); c.stroke();
  }
  c.restore();
}
/* drag anywhere on the figure to turn it; data-prevent-swipe stops reveal
   eating the gesture and turning the slide instead */
function dragRotate(cv, st, redraw) {
  cv.setAttribute('data-prevent-swipe', '');
  cv.style.cursor = 'grab'; cv.style.touchAction = 'none';
  var down = false, lx = 0, ly = 0;
  cv.addEventListener('pointerdown', function (e) {
    down = true; lx = e.clientX; ly = e.clientY; cv.style.cursor = 'grabbing';
    if (cv.setPointerCapture && e.pointerId != null) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!down) return;
    st.az -= (e.clientX - lx) * 0.011;
    st.tilt = Math.max(-0.05, Math.min(1.15, st.tilt + (e.clientY - ly) * 0.006));
    lx = e.clientX; ly = e.clientY; e.preventDefault(); redraw();
  });
  function up() { down = false; cv.style.cursor = 'grab'; }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', up);
}



/* the whole-body centre of mass, from the segments (Dempster) */
function com46(t) {
  var o = [0, 0, 0]; function add(m, a, b, u) { var p = s46(a, t), q = s46(b, t); for (var i = 0; i < 3; i++) o[i] += m * (p[i] + (q[i] - p[i]) * u); }
  add(.081, 'neck', 'head', .5); add(.497, 'neck', 'pelvis', .5); ['L', 'R'].forEach(function (s) { add(.028, 'sh' + s, 'el' + s, .436); add(.022, 'el' + s, 'wr' + s, .68); add(.1, 'hip' + s, 'knee' + s, .433); add(.0465, 'knee' + s, 'ank' + s, .433); add(.0145, 'heel' + s, 'toe' + s, .5); });
  return o;
}


/* text with small letters, at the left, the right or the middle */
function subw(c, parts, size) { var w = 0; parts.forEach(function (p, i) { w += wtext(c, p, i % 2 ? size * .75 : size) + 1; }); return w; }
function subt(c, parts, x, y, o) { var w = subw(c, parts, o.size); x = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x; if (o.plate) { c.save(); c.fillStyle = C().PLATE; c.globalAlpha = .88; c.fillRect(x - 4, y - o.size * .7, w + 8, o.size * 1.5); c.restore(); } return sub(c, parts, x, y, o); }
function dot(c, x, y, r, col) { c.save(); c.fillStyle = '#fff'; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); }
function tint(col, a) { var n = parseInt(col.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function key2(c, rows, x, y, size) { rows.forEach(function (r) { c.save(); c.strokeStyle = r[1]; c.lineWidth = 4; if (r[2]) c.setLineDash(r[2]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y); c.stroke(); c.restore(); label(c, r[0], x + 33, y, { color: r[1], size: size }); y += size * 1.5; }); }


/* ============================================================
   THE AREA UNDER A GRAPH: acceleration and time give a change in velocity,
   and with the mass, force and time give a change in momentum
   ============================================================ */
D.register('area', function (node, d) {
  var b = fig(node, 660, 560, 430, 520, false), ax = b.ax, F = d.q === 'F', a = 2, m = 70, T = 3, top = F ? 140 : 2, end = F ? 420 : 6;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, t = Math.min(4, (s % 6.4) * .8), tt = Math.min(t, T), h = H / 2, L = 64, R = W - 14, sz = p ? 16 : 19; ax.clear();
    part(ax, L, 40, R, h - 26, 0, 4, 0, top * 1.25); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4], yticks: F ? [0, 70, 140] : [0, 1, 2] });
    ax.rect(0, 0, tt, top, { fill: tint(K.ORG, .24) }); ax.poly([[0, top], [Math.min(t, T), top]].concat(t > T ? [[T, 0], [t, 0]] : []), { color: K.ORG, width: 4 });
    label(c, F ? 'force (N)' : 'acceleration (m/s²)', L + 2, 20, { color: K.ORG, size: sz }); if (tt > .9) label(c, F ? 'area = 140 N × ' + fmt(tt, 1) + ' s' : 'area = 2 m/s² × ' + fmt(tt, 1) + ' s', ax.X(tt / 2), ax.Y(top * .5), { size: sz, align: 'center' });
    part(ax, L, h + 40, R, H - 48, 0, 4, 0, end * 1.2); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4], yticks: F ? [0, 140, 280, 420] : [0, 2, 4, 6], xlabel: 'Time (s)' });
    ax.poly([[0, 0], [tt, end * tt / T]].concat(t > T ? [[t, end]] : []), { color: K.BLUE, width: 4 }); ax.dots([[t, end * tt / T]], { color: K.BLUE, r: 7 });
    label(c, F ? 'momentum (kg·m/s)' : 'velocity (m/s)', L + 2, h + 20, { color: K.BLUE, size: sz }); label(c, F ? 'ΔP = ' + fmt(end * tt / T, 0) + ' kg·m/s' : 'Δv = ' + fmt(end * tt / T, 1) + ' m/s', R, h + 20, { color: K.BLUE, size: sz, align: 'right' });
  }, 3.1);
});


/* ============================================================
   IMPULSE AS AN AREA YOU CAN RESHAPE
   ============================================================ */
D.register('impulse', function (node) {
  var b = fig(node, 1180, 440, 430, 640), ax = b.ax, F = 200, t = 3, m = 80, auto = true, raf, t0 = 0, x = 0, last = 0;
  function draw() {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, J = F * t, v = J / m, gx = p ? W - 12 : 640, gy = p ? 370 : H - 50, pts = [], i; ax.clear();
    part(ax, 62, 38, gx, gy, 0, 6.4, 0, 640); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [0, 200, 400, 600] }); label(c, 'Force (N)', 62, 16, { size: 17 }); label(c, 'Time (s)', (62 + gx) / 2, gy + 38, { size: 17, align: 'center' });
    for (i = .2; i <= 6.4; i += .05) if (J / i <= 640) pts.push([i, J / i]); if (J > 20) { ax.poly(pts, { color: K.MUT, width: 2, dash: [5, 6] }); }
    ax.rect(0, 0, t, F, { fill: tint(K.ORG, .26), stroke: K.ORG, width: 3 }); ax.dots([[t, F]], { color: K.ORG, r: 7 });
    var wide = ax.X(t) - ax.X(0), tall = ax.Y(0) - ax.Y(F); if (wide > 150 && tall > 34) { label(c, d0(F) + ' N × ' + fmt(t, 1) + ' s', (ax.X(0) + ax.X(t)) / 2, (ax.Y(0) + ax.Y(F)) / 2, { size: p ? 17 : 21, align: 'center' }); }
    label(c, 'the same impulse', ax.X(6.35), ax.Y(Math.min(560, J / 5) + 44), { color: K.MUT, size: 16, align: 'right', plate: true });
    var rx = p ? 6 : 700, ry = p ? 440 : 30, rw = W - rx - 8; label(c, 'impulse = ' + d0(J) + ' N·s', rx, ry, { color: K.ORG, size: p ? 21 : 27 });
    label(c, 'change in momentum = ' + d0(J) + ' kg·m/s', rx, ry + (p ? 32 : 44), { color: K.BLUE, size: p ? 17 : 21 }); label(c, 'Δv = ' + d0(J) + ' / ' + m + ' = ' + fmt(v, 1) + ' m/s', rx, ry + (p ? 60 : 80), { color: K.BLUE, size: p ? 17 : 21 });
    var fy = p ? H - 34 : H - 62, bx = rx + (p ? 90 : 130), bw = p ? 74 : 104; floorline(c, rx, rx + rw, fy, K); c.save(); c.beginPath(); c.rect(rx, fy, rw, 40); c.clip(); for (i = -1; i < 12; i++) { c.fillStyle = K.MUT; c.fillRect(rx + i * 70 + (((-x * 26) % 70) + 70) % 70, fy + 14, 6, 9); } c.restore();
    c.save(); c.fillStyle = BA; c.strokeStyle = shade(BA, -.4); c.lineWidth = 2; c.beginPath(); c.rect(bx - bw / 2, fy - bw * .62, bw, bw * .62 - 1); c.fill(); c.stroke(); c.restore(); label(c, m + ' kg', bx, fy - bw * .31, { color: '#fff', size: p ? 17 : 21, align: 'center' });
    var L = Math.min(rw - (bx - rx) - bw / 2 - 12, 26 + v * (p ? 9 : 12)); if (v > .05) arrow(c, bx + bw / 2 + 5, fy - bw * .31, bx + bw / 2 + 5 + L, fy - bw * .31, { color: K.BLUE, width: 7 }); label(c, 'after the push', bx - bw / 2, fy - bw * .62 - 18, { color: K.MUT, size: 16 });
  }
  function off() { auto = false; }
  var sF = slider(b.ctl, 'Force', 0, 600, 10, F, function (q) { return d0(q) + ' N'; }, function (q) { if (!auto) { F = q; draw(); } }), sT = slider(b.ctl, 'Time', 0, 6, .1, t, function (q) { return fmt(q, 1) + ' s'; }, function (q) { if (!auto) { t = q; draw(); } });
  [sF, sT].forEach(function (s) { ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { s.input.addEventListener(e, off, { passive: true }); }); });
  function loop(ts) { if (!t0) { t0 = ts; last = ts; } var q = (ts - t0) / 1000, dt = Math.min(.05, (ts - last) / 1000); last = ts; x += F * t / m * dt; if (auto) { var u = .5 - .5 * Math.cos(q * Math.PI / 5 + 1.6); t = Math.exp(Math.log(1) + u * Math.log(6)); F = 600 / t; sF.quiet(Math.round(F / 10) * 10); sT.quiet(Math.round(t * 10) / 10); } draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; auto = true; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { cancelAnimationFrame(raf); F = 200; t = 3; sF.quiet(F); sT.quiet(t); draw(); };
  node._draw = draw; draw();
});


/* ============================================================
   THE BOBSLED: 100 N for 7 s on 90 kg
   ============================================================ */
function sledge(c, x, y, S) {
  c.save(); c.lineJoin = 'round'; c.strokeStyle = light() ? '#59647a' : '#aab7c8'; c.lineWidth = .045 * S; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 1.2 * S, y - .03 * S); c.lineTo(x + 1.15 * S, y - .03 * S); c.quadraticCurveTo(x + 1.32 * S, y - .04 * S, x + 1.36 * S, y - .16 * S); c.stroke();
  [-.8, .85].forEach(function (u) { c.beginPath(); c.moveTo(x + u * S, y - .04 * S); c.lineTo(x + u * S, y - .24 * S); c.stroke(); });
  var g = c.createLinearGradient(0, y - .95 * S, 0, y - .15 * S); g.addColorStop(0, shade(BA, .35)); g.addColorStop(1, shade(BA, -.25)); c.fillStyle = g; c.strokeStyle = shade(BA, -.45); c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 1.3 * S, y - .22 * S); c.lineTo(x - 1.34 * S, y - .72 * S); c.lineTo(x - .35 * S, y - .78 * S); c.lineTo(x - .2 * S, y - .93 * S); c.quadraticCurveTo(x + .7 * S, y - .92 * S, x + 1.42 * S, y - .42 * S); c.quadraticCurveTo(x + 1.5 * S, y - .26 * S, x + 1.3 * S, y - .22 * S); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = '#fff'; c.globalAlpha = .85; c.lineWidth = .05 * S; c.beginPath(); c.moveTo(x - 1.3 * S, y - .45 * S); c.lineTo(x + 1.12 * S, y - .42 * S); c.stroke(); c.restore();
}
D.register('sled', function (node) {
  var b = fig(node, 660, 560, 430, 560, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, q = s % 9.2, t = Math.min(7, q), v = 100 * t / 90, dist = 50 / 90 * t * t + (q > 7 ? v * (q - 7) : 0), S = p ? 62 : 84, x = p ? 236 : 372, gy = p ? 178 : 196, i, on = q < 7; ax.clear();
    c.save(); c.fillStyle = light() ? '#dfeaf5' : '#24364f'; c.fillRect(0, gy, W, 34); c.restore(); line(c, [[0, gy], [W, gy]], K.INK, 2.4); for (i = -1; i < 14; i++) { c.fillStyle = K.MUT; c.fillRect((((i * 60 - dist * S * .5) % 780) + 780) % 780 - 60, gy + 14, 6, 9); }
    sledge(c, x, gy, S); label(c, '90 kg', x - .5 * S, gy - .58 * S, { color: '#fff', size: p ? 16 : 18, align: 'center' }); if (on) { arrow(c, x - 1.38 * S - (p ? 104 : 130), gy - .5 * S, x - 1.38 * S, gy - .5 * S, { color: K.ORG, width: 9 }); label(c, '100 N', x - 1.38 * S - (p ? 54 : 70), gy - .5 * S - 22, { color: K.ORG, size: p ? 17 : 20, align: 'center' }); }
    if (v > .1) arrow(c, x - .4 * S, gy - 1.18 * S, x - .4 * S + v * (p ? 15 : 20), gy - 1.18 * S, { color: K.BLUE, width: 6 }); label(c, 'v = ' + fmt(v, 2) + ' m/s', x - .4 * S, gy - 1.18 * S - 24, { color: K.BLUE, size: p ? 19 : 24 });
    part(ax, 58, gy + 86, W - 14, H - 50, 0, 9, 0, 130); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], yticks: [0, 50, 100], xlabel: 'Time (s)' }); label(c, 'Force (N)', 60, gy + 64, { color: K.ORG, size: 17 });
    ax.rect(0, 0, t, 100, { fill: tint(K.ORG, .26) }); ax.poly([[0, 100], [t, 100]].concat(on ? [] : [[7, 0], [Math.min(9, q), 0]]), { color: K.ORG, width: 4 }); if (t > 2.6) label(c, 'Ft = ' + d0(100 * t) + ' N·s', ax.X(t / 2), ax.Y(50), { size: p ? 17 : 21, align: 'center' });
  }, 7.0001);
});


/* ============================================================
   A MEASURED JUMP, with the letters used for the positions
   a standing still · b smallest force · c fastest downward · d lowest point
   e fastest upward · f take-off · g highest point · h landing
   ============================================================ */
var CP = [['a', .10, 'standing'], ['b', 0.32, 'smallest force'], ['c', .4489, 'fastest down'], ['d', .6422, 'lowest point'], ['e', .9075, 'fastest up'], ['f', .96, 'take-off'], ['g', 1.187, 'highest point'], ['h', 1.4133, 'landing']];
function atcp(t) { var i = 0; while (i < 7 && t >= CP[i + 1][1] - .012) i++; return i; }
function jumper(c, x, gy, S, t, o) { o = o || {}; var P = view3(.0, .05, S, x, gy), m, G3 = jump3(c, t, P, o); if (G3 && G3.B) return { x: G3.com[0], y: G3.com[1] }; if (G3) { m = com46(t); return P(m[0], 0, m[2]); } person3(c, function (n) { var v = s46(n, t), r = P(v[0], v[1], v[2]); return [r.x, r.y, r.d]; }, S, o); m = com46(t); return P(m[0], 0, m[2]); }
function plate(c, x, y, w, K) { c.save(); c.fillStyle = light() ? '#8a94a3' : '#aab7c8'; c.fillRect(x - w / 2, y, w, 9); c.restore(); line(c, [[x - w / 2 - 30, y + 10], [x + w / 2 + 30, y + 10]], K.INK, 2.4); }
D.register('cmj', function (node, d) {
  var SM = {}, q = d.q, TE = 1.70, size = { pos: [1180, 420, 430, 620], F: [1180, 520, 430, 640], vs: [1180, 540, 430, 720], body: [560, 520, 430, 440], ends: [660, 480, 430, 420] }[q], b = fig(node, size[0], size[1], size[2], size[3], false), ax = b.ax, RT = { pos: 3.7, F: .5422 / .45, vs: .96 / .45, body: 1.8, ends: 1 }[q];
  function tm(s) { return Math.min(TE, (s % (TE / .45 + .9)) * .45); }
  function letters(y, t, K, sz) { CP.forEach(function (p, i) { var x = p[1], v = y(x), on = atcp(t) === i, X = ax.X(x), Y = ax.Y(v), up = 'cdfh'.indexOf(p[0]) < 0; ax.dots([[x, v]], { color: on ? K.ACC : K.INK, r: on ? 7 : 4.5 }); label(ax.c, p[0], X + (p[0] === 'f' || p[0] === 'h' ? 13 : p[0] === 'e' ? -4 : 0), Y + (up ? -17 : 17) * (p[0] === 'h' ? -.2 : 1), { color: on ? K.ACC : K.INK, size: on ? sz + 4 : sz, align: 'center' }); }); }
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, t = tm(s), i; ax.clear();
    if (q === 'pos') {
      var n = p ? 4 : 8, cw = W / n, S = p ? 84 : 130, now = Math.floor((s % 9.6) / 1.2);
      CP.forEach(function (a, i) { var x = (i % n + .5) * cw, gy = p ? (i < 4 ? 226 : 536) : 300, on = i === now; plate(c, x, gy, cw * .5, K); keep3(c, SM, i + (p ? 'p' : 'w'), x - S * .8, gy - S * 2.2, S * 1.6, S * 2.35, on ? 1 : .42, function (k, u, v) { jumper(k, u + S * .8, v + S * 2.2, S, a[1], {}); }); label(c, a[0], x, gy + (p ? 36 : 44), { color: on ? K.ACC : K.INK, size: p ? 21 : 26, align: 'center' }); if (p) { var u = a[2].split(' '); label(c, u[0], x, gy + 58, { color: on ? K.INK : K.MUT, size: 15, align: 'center' }); if (u[1]) label(c, u[1], x, gy + 75, { color: on ? K.INK : K.MUT, size: 15, align: 'center' }); } else label(c, a[2], x, gy + 76, { color: on ? K.INK : K.MUT, size: 17, align: 'center' }); });
      return;
    }
    if (q === 'ends') {
      [[.05, W * .27, 0], [.955, W * .70, 1]].forEach(function (e) { var S = p ? 118 : 172, gy = H - (p ? 52 : 62), g; plate(c, e[1], gy, S * .8, K); g = jumper(c, e[1], gy, S, e[0], { alpha: .85 }); dot(c, g.x, g.y, 6, K.BLUE); if (e[2]) { arrow(c, g.x, g.y, g.x, g.y - S * .74, { color: K.BLUE, width: 8 }); } subt(c, e[2] ? ['v', '2'] : ['v', '1', ' = 0'], e[2] ? g.x - S * .09 : g.x, g.y - (e[2] ? S * .5 : S * .98), { color: K.BLUE, size: p ? 21 : 27, align: e[2] ? 'right' : 'center' }); label(c, e[2] ? 'take-off' : 'at rest', e[1], gy + (p ? 32 : 38), { color: K.MUT, size: p ? 17 : 20, align: 'center' }); });
      label(c, 'Ft', W * .485, H * .52, { color: K.ORG, size: p ? 22 : 28, align: 'center' }); arrow(c, W * .43, H * .52 + 24, W * .55, H * .52 + 24, { color: K.ORG, width: 6 }); return;
    }
    var bx = q === 'body' ? W / 2 : p ? 108 : 150, S = q === 'body' ? (p ? 160 : 205) : p ? 98 : 176, gy = q === 'body' ? H - 40 : p ? 236 : H - 62; plate(c, bx, gy, S * .75, K); jumper(c, bx, gy, S, t); if (q === 'body') return;
    var k = CP[atcp(t)]; if (p) { label(c, k[0], 236, 116, { color: K.ACC, size: 40 }); label(c, k[2], 236, 152, { size: 18 }); } else { label(c, k[0], bx - 104, 40, { color: K.ACC, size: 40 }); label(c, k[2], bx - 72, 42, { size: 20 }); }
    var L = p ? 60 : 420, R = W - 12, sz = p ? 16 : 19, G1 = [], pt = function (f) { var a = []; for (i = 0; i <= t * 200; i++) a.push([i / 200, f(i / 200)]); return a; }, all = function (f) { var a = []; for (i = 0; i <= TE * 200; i++) a.push([i / 200, f(i / 200)]); return a; };
    function graph(y0, y1, lo, hi, f, col, yt, name, yf, last) { part(ax, L, y0, R, y1, 0, TE, lo, hi); ax.frame({ grid: true, xticks: last ? [0, .4, .8, 1.2, 1.6] : [], yticks: yt, yfmt: yf, xlabel: last ? 'Time (s)' : '' }); if (lo < 0) ax.poly([[0, 0], [TE, 0]], { color: K.MUT, width: 1.6 }); label(c, name, L + 2, y0 - 18, { color: col, size: p ? 16 : 18 }); ax.poly(all(f), { color: tint(col, .28), width: 3 }); ax.poly(pt(f), { color: col, width: 4 }); line(c, [[ax.X(t), y0], [ax.X(t), y1]], K.ACC, 2, [5, 5]); letters(f, t, K, sz); }
    if (q === 'F') { graph(p ? 300 : 40, H - 50, 0, 2400, function (x) { return J46K.at(x).f; }, K.BLUE, [0, 600, 1200, 1800, 2400], 'ground reaction force (N)', d0, true); ax.poly([[0, J46.bw], [TE, J46.bw]], { color: K.MUT, width: 2, dash: [6, 5] }); label(c, 'body weight', p ? ax.X(1.38) : ax.X(1.30), ax.Y(J46.bw) - 14, { color: K.MUT, size: 16, align: 'right' }); }
    else { var y0 = p ? 294 : 34, h = (H - y0 - 50 - 40) / 2; graph(y0, y0 + h, -2.6, 2.8, function (x) { return J46K.at(x).v; }, K.GRN, [-2, 0, 2], 'velocity (m/s)', d0); graph(y0 + h + 40, H - 50, -.45, .36, function (x) { return J46K.at(x).s; }, K.VIO, [-.4, -.2, 0, .2], 'vertical height (m)', function (v) { return num(v, 1); }, true); }
  }, RT);
});


/* ============================================================
   THE JUMP OF THE EXAMPLE PROBLEM
   The force trace is the one drawn on the original slides, read off point by
   point (200 values a second, 66.6 kg). Each phase is scaled by less than
   3 percent so that its area is the impulse in the table: -86.6, 204.1 and
   -15.0 N s. It ends at take-off, because the landing is not part of the
   calculation.
   ============================================================ */
var JP = { m: 66.6, bw: 66.6 * G, rate: 200, z: [0, 0.4311, 0.8468, 0.8862], J: [-86.6, 204.1, -15.0], net: 102.5, v: 1.54, h: 0.12,
  F: [
    653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,653,
    653,653,650,645,640,634,628,623,617,612,607,600,592,583,571,558,543,525,505,485,465,442,415,385,
    354,326,299,273,248,224,201,178,157,140,129,119,111,107,106,106,105,107,111,117,124,132,143,162,
    188,218,245,271,302,342,376,408,438,471,504,539,574,609,645,680,711,737,763,794,827,856,882,907,
    932,956,980,1004,1028,1050,1071,1089,1106,1123,1140,1157,1175,1193,1210,1226,1242,1257,1271,1285,1299,1313,1327,1340,
    1352,1360,1367,1370,1369,1365,1360,1355,1347,1337,1325,1312,1299,1285,1273,1261,1251,1242,1233,1227,1221,1218,1216,1215,
    1218,1222,1225,1224,1224,1224,1223,1219,1215,1209,1204,1197,1189,1181,1174,1163,1148,1129,1104,1072,1023,983,909,834,
    763,684,599,502,382,290,179,79,27,1,0
  ] };
function jpF(t) { var f = Math.max(0, Math.min(JP.F.length - 1.001, t * JP.rate)), a = Math.floor(f); if (t > JP.z[3] - .003) return 0; return JP.F[a] + (JP.F[a + 1] - JP.F[a]) * (f - a); }
/* the impulse so far, with the three phases at exactly the values of the table */
var jpI = (function () {
  var n = 900, dt = JP.z[3] / n, raw = [0], S = [0, 0, 0], i, k, out = [0]; function ph(t) { return t < JP.z[1] ? 0 : t < JP.z[2] ? 1 : 2; }
  for (i = 0; i < n; i++) { k = (i + .5) * dt; raw[i] = (jpF(k) - JP.bw) * dt; S[ph(k)] += raw[i]; }
  for (i = 0; i < n; i++) { k = ph((i + .5) * dt); out[i + 1] = out[i] + raw[i] * JP.J[k] / S[k]; }
  return function (t) { var f = Math.max(0, Math.min(n - .001, t / dt)), a = Math.floor(f); return out[a] + (out[a + 1] - out[a]) * (f - a); };
})();

/* ============================================================
   THE EXAMPLE PROBLEM, one step for each slide (data-q)
   ============================================================ */
D.register('jump', function (node, d) {
  var q = d.q, wide = node.classList.contains('wide'), two = q === 'v', b = fig(node, wide ? 1180 : 660, wide ? (q === 'three' ? 330 : q === 'strips' ? 400 : 480) : (two ? 560 : 480), 430, two ? 560 : q === 'all' ? 700 : 400, false), ax = b.ax;
  var RT = { raw: 0, net: 6, three: 0, strips: 1, areas: 0, v: 3.55, all: 7.4 }[q], TE = b.port ? 1.16 : wide ? 1.0 : 1.08, z = JP.z;
  function net(t) { return jpF(t) - JP.bw; }
  function pts(a, e, off) { var o = [], i, n = Math.max(2, Math.ceil((e - a) * 300)); for (i = 0; i <= n; i++) { var t = a + (e - a) * i / n; o.push([t, jpF(t) - off]); } return o; }
  function frame(x0, y0, x1, y1, off, K, o) { part(ax, x0, y0, x1, y1, 0, TE, o.lo, o.hi); ax.frame({ xticks: o.x ? [.2, .4, .6, .8, 1] : [], xfmt: function (v) { return v.toFixed(1); }, yticks: o.yt, yfmt: d0, grid: true, xlabel: o.x ? 'Time (s)' : '' }); line(ax.c, [[x0, ax.Y(0)], [x1, ax.Y(0)]], K.INK, 1.8); }
  function phase(i, a, K, upto) { var e = Math.min(upto == null ? 9 : upto, z[i + 1]); if (e <= z[i]) return; ax.c.save(); fillTo(ax, pts(z[i], e, JP.bw), 0, tint(i === 1 ? K.BLUE : K.ORG, a)); ax.c.restore(); }
  function trace(off, K, e) { var c = ax.c, p = b.port, X = ax.X(z[3]), Y = ax.Y(-off); ax.poly(pts(0, z[3], off), { color: K.INK, width: 3.4 }); ax.dots([[z[3], -off]], { color: K.INK, r: 6 }); if (e !== 0) label(c, 'take-off', X + 11, Y - (off > 1 && off < JP.bw * .98 ? 0 : 14), { color: K.INK, size: p ? 15 : 17 }); }
  function badge(i, K, on) { var c = ax.c, P = [[.31, -270], [.63, 330], [.905, -330]][i], x = ax.X(P[0]), y = ax.Y(P[1]), col = i === 1 ? K.BLUE : K.ORG; if (i === 2) { x += 14; } c.save(); c.fillStyle = on ? col : light() ? '#fff' : '#16233a'; c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.stroke(); c.restore(); label(c, String(i + 1), x, y + 1, { color: on ? (light() ? '#fff' : '#0f1a2c') : col, size: 18, align: 'center' }); }
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, L = 66, R = W - 14, sz = p ? 16 : 19, i; ax.clear();
    if (q === 'raw') {
      frame(L, 40, R, H - 50, 0, K, { lo: 0, hi: 1450, x: 1, yt: [0, 400, 800, 1200] }); label(c, 'Force (N)', L + 2, 18, { size: 17 }); ax.poly([[0, JP.bw], [TE, JP.bw]], { color: K.ACC, width: 2, dash: [6, 5] }); trace(0, K);
      var X = ax.X(.075); arrow(c, X, ax.Y(330), X, ax.Y(JP.bw), { color: K.ACC, width: 4 }); arrow(c, X, ax.Y(330), X, ax.Y(0), { color: K.ACC, width: 4 }); ['this distance is', 'equal to the', 'jumper’s body', 'weight'].forEach(function (q, i) { label(c, q, ax.X(.02), ax.Y(1360) + i * (p ? 19 : 23), { color: K.ACC, size: p ? 15 : 18 }); }); line(c, [[ax.X(.075), ax.Y(1360) + (p ? 69 : 84)], [X, ax.Y(JP.bw) - 8]], K.ACC, 1.6); label(c, '653 N', R, ax.Y(JP.bw) - 16, { color: K.ACC, size: sz, align: 'right' }); return;
    }
    if (q === 'net') {
      var e = ease(((s % 8) - 1.4) / 2.2), off = JP.bw * e; frame(L, 40, R, H - 50, 0, K, { lo: -750, hi: 1450, x: 1, yt: [-600, 0, 600, 1200] }); label(c, e > .98 ? 'Force − body weight (N)' : 'Force (N)', L + 2, 18, { size: 17 });
      trace(off, K); ax.poly([[0, JP.bw - off], [TE, JP.bw - off]], { color: K.ACC, width: 2.4, dash: [6, 5] }); label(c, p ? 'BW' : 'body weight', R, ax.Y(JP.bw - off) - 15, { color: K.ACC, size: sz, align: 'right' }); if (e < .99) arrow(c, ax.X(.05), ax.Y(JP.bw - off), ax.X(.05), ax.Y(0), { color: K.ACC, width: 5 }); return;
    }
    if (q === 'three' || q === 'areas') {
      var on = q === 'three' && !still() ? Math.floor((s % 7.2) / 1.8) : 9; frame(L, 34, R, H - 48, JP.bw, K, { lo: -720, hi: 860, x: 1, yt: [-600, -200, 200, 600] }); label(c, 'Force − body weight (N)', L + 2, 14, { size: 17 }); for (i = 0; i < 3; i++) phase(i, on === i ? .62 : .3, K); trace(JP.bw, K);
      if (q === 'three') for (i = 0; i < 3; i++) badge(i, K, on === i); else { label(c, '−86.6', ax.X(.315), ax.Y(-645), { color: K.ORG, size: p ? 17 : 22, align: 'center' }); label(c, '204.1 N·s', ax.X(.64), ax.Y(290), { color: K.BLUE, size: p ? 18 : 24, align: 'center' }); label(c, '−15.0', ax.X(.915), ax.Y(-330) , { color: K.ORG, size: p ? 17 : 22, plate: true }); } return;
    }
    if (q === 'strips') {
      var dt = [.05, .04, .02, .01, .005][still() ? 2 : Math.floor((s % 11) / 2.2)], S = [0, 0, 0]; frame(L, 34, R, H - 48, JP.bw, K, { lo: -720, hi: 860, x: 1, yt: [-600, -200, 200, 600] }); label(c, 'Force − body weight (N)', L + 2, 14, { size: 17 });
      for (i = 0; i < 3; i++) { var n = Math.max(1, Math.round((z[i + 1] - z[i]) / dt)), h = (z[i + 1] - z[i]) / n, j, a0 = i ? 0 : .1; for (j = 0; j < n; j++) { var t = z[i] + (j + .5) * h, f = net(t); S[i] += f * h; if (Math.abs(f) > 2) ax.rect(t - h / 2, 0, t + h / 2, f, { fill: tint(i === 1 ? K.BLUE : K.ORG, .3), stroke: dt > .006 ? (i === 1 ? K.BLUE : K.ORG) : null, width: 1.4 }); } }
      trace(JP.bw, K); label(c, p ? 'strips of ' + d0(dt * 1000) + ' ms' : 'force × ' + d0(dt * 1000) + ' ms, all added up', R, 14, { color: K.INK, size: p ? 15 : 20, align: 'right' }); label(c, num(S[0], 1), ax.X(.31), ax.Y(-640), { color: K.ORG, size: p ? 16 : 20, align: 'center' }); label(c, num(S[1], 1) + ' N·s', ax.X(.63), ax.Y(-90), { color: K.BLUE, size: p ? 16 : 20, align: 'center' }); label(c, num(S[2], 1), ax.X(.925), ax.Y(-330), { color: K.ORG, size: p ? 16 : 20, plate: true }); return;
    }
    /* the running total, and the velocity it gives */
    var T = s % (q === 'all' ? 9 : 5.6), t = Math.min(z[3], T / 4 * 1.0), right = q === 'all' && !p ? 700 : R, h0 = q === 'all' && p ? 230 : H / 2, bot = q === 'all' && p ? 470 : H, J = t >= z[3] - 1e-6 ? JP.net : jpI(t), v; if (Math.abs(J) < .3) J = 0; v = J / JP.m;
    frame(L, 34, right, h0 - 16, JP.bw, K, { lo: -720, hi: 860, yt: [-600, 0, 600] }); label(c, 'Force − body weight (N)', L + 2, 14, { size: 17 }); for (i = 0; i < 3; i++) phase(i, .34, K, t); trace(JP.bw, K, 0); line(c, [[ax.X(t), 34], [ax.X(t), h0 - 16]], K.ACC, 2, [5, 5]);
    part(ax, L, h0 + 34, right, bot - 48, 0, TE, -1.6, 2.0); ax.frame({ grid: true, xticks: [.2, .4, .6, .8, 1], xfmt: function (x) { return x.toFixed(1); }, yticks: [-1, 0, 1, 2], yfmt: d0 }); label(c, 'Time (s)', (L + right) / 2, bot - 11, { size: 16.5, align: 'center' }); line(c, [[L, ax.Y(0)], [right, ax.Y(0)]], K.INK, 1.8); label(c, 'velocity (m/s)', L + 2, h0 + 14, { color: K.GRN, size: 17 });
    var o = []; for (i = 0; i <= t; i += .004) o.push([i, jpI(i) / JP.m]); o.push([t, v]); ax.poly(o, { color: K.GRN, width: 4 }); ax.dots([[t, v]], { color: K.GRN, r: 7 });
    if (q === 'v') { if (d.name) subt(c, t >= z[3] - 1e-6 ? ['v', '2', ' = 1.54 m/s'] : ['v = ' + num(v, 2) + ' m/s', ''], right, h0 + 14, { color: K.GRN, size: sz, align: 'right' }); else label(c, 'v = ' + num(v, 2) + ' m/s', right, h0 + 14, { color: K.GRN, size: sz, align: 'right' }); if (t > .43) label(c, p ? 'downward' : 'moving downward', ax.X(.415), ax.Y(.32), { color: K.MUT, size: 16, align: 'center' }); return; }
    var rx = p ? 8 : 750, ry = p ? 500 : 44, st = p ? 46 : 104, big = p ? 19 : 26, sm = p ? 15 : 18, dn = t >= z[3] - 1e-6, A = [['net impulse', num(J, 1) + ' N·s', K.INK, true], ['÷ 66.6 kg = velocity at take-off', num(v, 2) + ' m/s', K.GRN, true], ['maximum height', '0.12 m', K.VIO, T > 5.4]];
    A.forEach(function (a, i) { var y = ry + i * st * (p ? 1.35 : 1.25); c.save(); if (!a[3]) c.globalAlpha = .15; label(c, i < 2 && !dn ? ['impulse so far', '÷ 66.6 kg = velocity'][i] : a[0], rx, y, { color: K.MUT, size: sm }); label(c, a[1], rx, y + (p ? 26 : 38), { color: a[2], size: big + 6 }); c.restore(); if (i) line(c, [[rx, y - (p ? 21 : 38)], [W - 8, y - (p ? 21 : 38)]], K.GRID, 2); });
  }, RT);
});


/* ============================================================
   FROM TAKE-OFF TO THE TOP: 1.54 m/s, 0.157 s, 0.12 m
   ============================================================ */
D.register('flight', function (node) {
  var b = fig(node, 560, 520, 430, 440, false), ax = b.ax, v0 = 1.54, tp = v0 / G;
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, t = Math.min(2 * tp, (s % 5) / 3.4 * 2 * tp), f = function (x) { return v0 * x - G / 2 * x * x; }, v = v0 - G * t; ax.clear();
    part(ax, 66, 50, W - 14, H - 50, 0, .34, 0, .15); ax.frame({ grid: true, xticks: [0, .1, .2, .3], yticks: [0, .04, .08, .12], yfmt: function (y) { return y.toFixed(2); }, xlabel: 'Time after take-off (s)' }); label(c, 'height after take-off (m)', 68, 22, { color: K.VIO, size: 17 });
    ax.fn(f, { from: 0, to: 2 * tp, color: tint(K.VIO, .3), width: 3 }); ax.fn(f, { from: 0, to: t, color: K.VIO, width: 4.5 }); line(c, [[ax.X(tp), ax.Y(0)], [ax.X(tp), ax.Y(f(tp))], [ax.X(0), ax.Y(f(tp))]], K.MUT, 2, [5, 5]);
    subt(c, ['v', 'f', ' = 0'], ax.X(tp), ax.Y(f(tp)) - 24, { size: p ? 17 : 20, align: 'center' }); label(c, '0.157 s', ax.X(tp) + 8, ax.Y(.008), { color: K.MUT, size: p ? 16 : 18 }); label(c, '0.12 m', ax.X(.006), ax.Y(f(tp)) - 15, { color: K.VIO, size: p ? 16 : 18 });
    var x = ax.X(t), y = ax.Y(f(t)); if (Math.abs(v) > .1) arrow(c, x, y, x, y - v * (p ? 42 : 52), { color: K.GRN, width: 6 }); dot(c, x, y, 8, K.VIO);
  }, tp / (2 * tp) * 3.4);
});


/* ============================================================
   THE MEASURED JUMP: integrate the force twice
   ============================================================ */
D.register('jumpkin', function (node) {
  var b = fig(node, 1180, 560, 430, 800), ax = b.ax, TE = 1.7, N = 170, cur = 96;
  function draw(t) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, S = p ? 88 : 168, bx = p ? 92 : 150, gy = p ? 208 : H - 50, L = p ? 62 : 420, R = W - 12, y0 = p ? 262 : 30, gap = 38, h = (H - y0 - 50 - 2 * gap) / 3, k = J46K.at(t), i; ax.clear(); plate(c, bx, gy, S * .75, K); var g = jumper(c, bx, gy, S, t); dot(c, g.x, g.y, 5, K.VIO);
    if (p) { label(c, t > J46.tTo && t < J46.tLand ? 'in the air' : 'on the plate', 212, 82, { size: 18 }); label(c, 'F = ' + fmt(k.f, 0) + ' N', 212, 110, { color: K.BLUE, size: 18 }); label(c, 'v = ' + num(k.v, 2) + ' m/s', 212, 136, { color: K.GRN, size: 18 }); label(c, 'height ' + num(k.s, 2) + ' m', 212, 162, { color: K.VIO, size: 18 }); }
    function G3(n, lo, hi, f, col, yt, name, yf, last) { var a = y0 + n * (h + gap), pt = [], al = []; part(ax, L, a, R, a + h, 0, TE, lo, hi); for (i = 0; i <= TE * 200; i++) { var x = i / 200; al.push([x, f(x)]); if (x <= t) pt.push([x, f(x)]); }
      if (n < 2) fillTo(ax, pt, n ? 0 : J46.bw, tint(col, .22)); ax.frame({ grid: true, xticks: last ? [0, .4, .8, 1.2, 1.6] : [], yticks: yt, yfmt: yf, xlabel: last ? 'Time (s)' : '' }); line(c, [[L, ax.Y(n ? 0 : J46.bw)], [R, ax.Y(n ? 0 : J46.bw)]], K.MUT, 1.8, n ? null : [6, 5]); label(c, name, L + 2, a - 16, { color: col, size: p ? 16 : 17 }); ax.poly(al, { color: tint(col, .28), width: 3 }); ax.poly(pt, { color: col, width: 4 }); line(c, [[ax.X(t), a], [ax.X(t), a + h]], K.ACC, 2, [5, 5]); }
    G3(0, 0, 2400, function (x) { return J46K.at(x).f; }, K.BLUE, [0, 1200, 2400], 'force (N)', d0); if (!p) label(c, 'area ÷ mass = ' + num(k.v, 2) + ' m/s', R, y0 - 16, { color: K.GRN, size: 18, align: 'right' });
    G3(1, -2.6, 2.8, function (x) { return J46K.at(x).v; }, K.GRN, [-2, 0, 2], 'velocity (m/s)', d0); if (!p) label(c, 'area = ' + num(k.s, 2) + ' m', R, y0 + h + gap - 16, { color: K.VIO, size: 18, align: 'right' });
    G3(2, -.45, .36, function (x) { return J46K.at(x).s; }, K.VIO, [-.4, 0, .3], p ? 'centre of mass (m)' : 'height of the centre of mass (m)', function (v) { return num(v, 1); }, true); var m = []; for (i = 0; i <= t * 200; i++) m.push([i / 200, J46K.at(i / 200).c]); ax.poly(m, { color: K.ORG, width: 3, dash: [3, 7] }); label(c, 'measured with markers', R, y0 + 2 * (h + gap) - 16, { color: K.ORG, size: p ? 15 : 18, align: 'right' });
  }
  selfslide(node, b.ctl, 'Through the jump', N, 96, function (v) { return fmt(v / 100, 2) + ' s'; }, function (v) { cur = v; draw(v / 100); }, function (q) { return Math.min(N, (q % 5.6) / 4.6 * N); });
  node._draw = function () { draw(cur / 100); }; draw(cur / 100);
});


/* ============================================================
   HOW HIGH: from the impulse, and from the time in the air
   ============================================================ */
D.register('jumpcheck', function (node) {
  var b = fig(node, 1180, 560, 430, 720, false), ax = b.ax, vt = J46K.at(J46.tTo).v, hV = vt * vt / 2 / G, T = J46.tLand - J46.tTo, hT = G * T * T / 8;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, q = s % 9, i, a = [], g1 = p ? 262 : 270, L = 62, R = W - 12, one = Math.min(1, q / 2.4), two = Math.max(0, Math.min(1, (q - 3.4) / 1.4)); ax.clear();
    part(ax, L, 36, R, g1, 0, 1.7, 0, 2400); var e = one * J46.tTo; for (i = 0; i <= e * 200; i++) a.push([i / 200, J46K.at(i / 200).f]); fillTo(ax, a, J46.bw, tint(K.BLUE, .3)); if (two) ax.rect(J46.tTo, 0, J46.tTo + T * two, 1500, { fill: tint(K.ORG, .22) });
    ax.frame({ grid: true, xticks: [0, .4, .8, 1.2, 1.6], yticks: [0, 600, 1200, 1800, 2400], yfmt: d0 }); label(c, 'force (N)', L + 2, 16, { size: 17 }); label(c, 'Time (s)', R, g1 + (p ? 40 : 42), { size: 16, align: 'right' }); ax.poly([[0, J46.bw], [1.7, J46.bw]], { color: K.MUT, width: 2, dash: [6, 5] }); a = []; for (i = 0; i <= 340; i++) a.push([i / 200, J46K.at(i / 200).f]); ax.poly(a, { color: K.INK, width: 3.2 });
    if (two === 1) { var y = ax.Y(1000); arrow(c, ax.X(J46.tTo + T / 2), y, ax.X(J46.tTo), y, { color: K.ORG, width: 3 }); arrow(c, ax.X(J46.tTo + T / 2), y, ax.X(J46.tLand), y, { color: K.ORG, width: 3 }); label(c, fmt(T, 3) + ' s', ax.X(J46.tTo + T / 2), y - 20, { color: K.ORG, size: p ? 16 : 20, align: 'center' }); }
    [[0, 'from the impulse', 'v = area ÷ mass = ' + fmt(vt, 2) + ' m/s', 'h = v² / 2g', hV, K.BLUE, one === 1], [1, 'from the flight time', 'T = ' + fmt(T, 3) + ' s', 'h = gT² / 8', hT, K.ORG, two === 1]].forEach(function (r) {
      var x = p ? 8 : r[0] ? 640 : 62, y = p ? g1 + 76 + r[0] * 196 : g1 + 74, k = p ? 460 : 640, sz = p ? 18 : 22; c.save(); if (!r[6]) c.globalAlpha = .15; label(c, r[1], x, y, { color: r[5], size: sz + 1 }); label(c, r[2], x, y + (p ? 30 : 36), { size: sz - 1 }); label(c, r[3], x, y + (p ? 58 : 68), { size: sz - 1 }); label(c, fmt(r[4] * 100, 1) + ' cm', x, y + (p ? 98 : 122), { color: r[5], size: p ? 32 : 44 });
      var bx = p ? 340 : x + 400, by = p ? y + 126 : H - 30; c.fillStyle = tint(r[5], .3); c.fillRect(bx - 38, by - r[4] * k, 76, r[4] * k); line(c, [[bx - 38, by - r[4] * k], [bx + 38, by - r[4] * k]], r[5], 4); line(c, [[bx - 60, by], [bx + 60, by]], K.INK, 2); c.restore();
    });
  }, 8);
});


/* ============================================================
   THE MEASURED JUMP IN THREE DIMENSIONS, drag to turn it
   ============================================================ */
D.register('jump3d', function (node) {
  var b = fig(node, 1180, 520, 430, 680), ax = b.ax, st = { az: -.75, tilt: .22 }, TE = 1.7, N = 170, cur = 60;
  function draw(t) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, S = p ? 168 : 205, P = view3(st.az, st.tilt, S, p ? W / 2 : 300, p ? 372 : 452), i, a = [], bpt; ax.clear(); s46Floor(c, P, K, 1.2, .4);
    var F = J46K.at(t).f, m = com46(t); bpt = P(m[0], m[1], 0); if (!jump3(c, t, P, { who: 'kenji' })) person3(c, function (n) { var v = s46(n, t), r = P(v[0], v[1], v[2]); return [r.x, r.y, r.d]; }, S, {}); if (F > 20) { c.save(); c.globalAlpha = .85; arrow(c, bpt.x, bpt.y, bpt.x, bpt.y - F / J46.bw * S * .42, { color: K.ACC, width: 8 }); c.restore(); } label(c, 'drag to turn', p ? W / 2 : 300, p ? 452 : H - 12, { color: K.MUT, size: 16, align: 'center' });
    part(ax, p ? 62 : 640, p ? 492 : 60, W - 12, H - (p ? 46 : 56), 0, TE, 0, 2400); ax.frame({ grid: true, xticks: [0, .4, .8, 1.2, 1.6], yticks: p ? [0, 1200, 2400] : [0, 600, 1200, 1800, 2400], yfmt: d0, xlabel: 'Time (s)' }); label(c, 'ground reaction force (N)', p ? 64 : 642, p ? 474 : 38, { color: K.BLUE, size: 17 }); for (i = 0; i <= 340; i++) a.push([i / 200, J46K.at(i / 200).f]); ax.poly([[0, J46.bw], [TE, J46.bw]], { color: K.MUT, width: 2, dash: [6, 5] }); ax.poly(a, { color: tint(K.BLUE, .3), width: 3 }); ax.poly(a.slice(0, Math.floor(t * 200) + 1), { color: K.BLUE, width: 4 }); ax.dots([[t, F]], { color: K.ACC, r: 7 }); label(c, F > 5 ? fmt(F, 0) + ' N' : 'in the air', W - 14, p ? 474 : 38, { color: K.ACC, size: 18, align: 'right' });
  }
  function re() { draw(cur / 100); }
  selfslide(node, b.ctl, 'Through the jump', N, 60, function (v) { return fmt(v / 100, 2) + ' s'; }, function (v) { cur = v; re(); }, function (q) { return Math.min(N, (q % 5.2) / 4.2 * N); });
  keepOut(seg(ctlRow(b.ctl), [['s', 'from the side'], ['f', 'from the front'], ['q', 'three-quarter']], 'q', function (k) { st.az = { s: 0, f: -Math.PI / 2, q: -.75 }[k]; st.tilt = k === 'q' ? .22 : .05; re(); })); dragRotate(b.cv, st, re);
  node._draw = re; re();
});


/* ============================================================
   TEN ACTIVITIES ON ONE FORCE PLATE
   The record of Headon & Curwen (2001), read off the figure on the original
   slide, 50 values a second in body weights, and turned the right way up.
   ============================================================ */
var ACT = { rate: 50, at: [0, .78, 2.26, 4.79, 5.14, 6.23, 6.54, 7.38, 9.4, 10.66, 11.48],
  name: ['Static (feet only)', 'Rise to stand', 'Static (stand)', 'Crouch', 'Jump', 'Static (no load)', 'Drop-landing', 'Static (stand)', 'Sit', 'Static (feet only)'],
  F: [
    0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.28,0.27,0.27,0.28,0.27,0.27,0.27,0.27,0.27,0.27,
    0.27,0.27,0.27,0.27,0.27,0.28,0.28,0.28,0.28,0.28,0.27,0.27,0.26,0.26,0.25,0.24,0.24,0.23,0.21,0.2,0.19,0.18,0.16,0.15,
    0.14,0.14,0.13,0.12,0.12,0.11,0.12,0.13,0.14,0.15,0.17,0.22,0.26,0.35,0.46,0.49,0.74,0.91,0.97,1.04,1.06,1.08,1.11,1.11,
    1.12,1.12,1.11,1.11,1.1,1.09,1.08,1.07,1.06,1.05,1.05,1.04,1.04,1.03,1.03,1.02,1.03,1.03,1,1,0.97,0.92,0.86,0.82,
    0.77,0.71,0.67,0.63,0.64,0.66,0.71,0.73,0.75,0.77,0.81,0.85,0.87,0.89,0.89,0.92,0.94,0.95,0.95,0.96,0.97,0.98,0.99,0.99,
    1,1.01,1.01,1.01,1.01,1.02,1.01,1.01,1.01,1,1,1,1,1,1.01,1.01,1.02,1.02,1.02,1.02,1.02,1.02,1.02,1.01,
    1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1,1,1,0.99,0.99,0.99,0.99,0.99,0.99,0.99,1,1,1,1.01,1.01,1.01,
    1.01,1.01,1.01,1,1,1,1,1,1,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1,1.01,1.01,1.01,1,1,1,
    1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0.99,0.99,0.99,0.99,0.99,0.99,0.99,
    0.99,0.99,1,1,1,1,1,1,1,1,1,0.99,0.99,0.99,0.99,0.99,0.99,1,1,1,1,1.02,1,1,
    0.99,0.99,0.96,0.95,0.92,0.74,0.74,0.61,0.53,0.47,0.45,0.5,0.58,0.61,0.63,0.66,0.74,0.82,0.9,0.93,0.97,1.02,1.07,1.09,
    1.13,1.13,1.13,1.16,1.15,1.16,1.17,1.17,1.18,1.18,1.19,1.17,1.19,1.2,1.22,1.23,1.26,1.29,1.32,1.36,1.39,1.41,1.41,1.43,
    1.45,1.47,1.46,1.47,1.46,1.47,1.48,1.49,1.51,1.53,1.57,1.63,1.67,1.73,1.79,1.79,1.44,0.74,0.1,0,0,0,0,0,
    0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.09,1.16,1.19,2.19,2.4,
    2.46,2.3,2.05,1.92,1.89,1.85,1.59,1.39,1.33,1.25,1.06,1.02,0.93,0.91,0.93,0.92,0.91,0.9,0.9,0.89,0.88,0.88,0.87,0.85,
    0.84,0.85,0.87,0.88,0.92,0.98,1.03,1.03,1.03,1.03,1.02,1.01,1,1,1,0.99,0.99,0.99,0.99,0.99,0.99,0.99,0.99,1,
    1,1,1,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,
    1.01,1.01,1.01,1.01,1.02,1.01,1.01,1.02,1.01,1.01,1.01,1.01,1.01,1,1,1,1,1,1.01,1.01,1.01,1.01,1.01,1.01,
    1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.02,1.02,1.02,1.02,1.01,1.02,1.02,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,
    1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1.01,1,1,0.99,0.98,0.97,0.96,0.94,0.94,0.93,0.91,0.88,0.85,
    0.82,0.78,0.75,0.74,0.74,0.74,0.78,0.79,0.81,0.83,0.85,0.86,0.88,0.89,0.91,0.92,0.93,0.94,0.94,0.96,0.96,0.99,1.01,1.02,
    1.06,1.11,1.15,1.16,1.17,1.21,1.22,1.16,1.08,0.96,0.88,0.82,0.78,0.76,0.71,0.59,0.32,0.25,0.25,0.23,0.22,0.21,0.19,0.17,
    0.16,0.15,0.14,0.13,0.12,0.11,0.11,0.11,0.1,0.1,0.1,0.09,0.09,0.09,0.08,0.08,0.08,0.08,0.09,0.09,0.09,0.09,0.1,0.1,
    0.1,0.11,0.11,0.11,0.12,0.12,0.12,0.12,0.12,0.12,0.12,0.12,0.12,0.12,0.12,0.13,0.13,0.13,0.13,0.14,0.14,0.15,0.15
  ] };

function actF(t) { var f = Math.max(0, Math.min(ACT.F.length - 1.001, t * ACT.rate)), a = Math.floor(f); return ACT.F[a] + (ACT.F[a + 1] - ACT.F[a]) * (f - a); }
/* a body that sits, stands, crouches and jumps, from the side: hip height z and
   position x behind the ankle, trunk lean, height of the feet and arm angle */
function actPose(t) {
  function mix(a, b, u) { var o = {}, e = ease(u); for (var k in a) o[k] = a[k] + (b[k] - a[k]) * e; return o; }
  var sit = { x: -.40, z: .50, l: .10, f: 0, a: .5 }, lean = { x: -.30, z: .56, l: .75, f: 0, a: .7 }, st = { x: -.01, z: .93, l: .02, f: 0, a: .06 }, cr = { x: -.22, z: .64, l: .62, f: 0, a: -.7 }, to = { x: .02, z: .945, l: .06, f: 0, a: 2.2 }, ld = { x: -.20, z: .68, l: .5, f: 0, a: .8 }, q;
  if (t < .78) return sit; if (t < 1.25) return mix(sit, lean, (t - .78) / .47); if (t < 2.15) return mix(lean, st, (t - 1.25) / .85); if (t < 4.75) return st;
  if (t < 5.30) return mix(st, cr, (t - 4.75) / .55); if (t < 6.10) return mix(cr, to, (t - 5.45) / .65); if (t < 6.64) { q = (t - 6.10) / .54; var o = mix(to, { x: -.02, z: .92, l: .12, f: 0, a: 1.4 }, q); o.f = 9.81 / 2 * .54 * .54 * q * (1 - q); return o; }
  if (t < 6.88) return mix({ x: -.02, z: .92, l: .12, f: 0, a: 1.4 }, ld, (t - 6.64) / .24); if (t < 7.5) return mix(ld, st, (t - 6.88) / .6); if (t < 9.4) return st; if (t < 10.1) return mix(st, lean, (t - 9.4) / .85); if (t < 10.66) return mix(mix(st, lean, .82), sit, (t - 10.1) / .5); return sit;
}
function actBody(c, x, gy, S, t, o) {
  var q = actPose(t), J = {}, L1 = .435, L2 = .435, an = [-.06, .09 + q.f], hp = [q.x, q.z + q.f], dx = hp[0] - an[0], dz = hp[1] - an[1], r = Math.min(.868, Math.hypot(dx, dz)), th = Math.atan2(dz, dx), be = Math.acos(Math.min(1, r / 2 / L1)), kn = [an[0] + L2 * Math.cos(th - be), an[1] + L2 * Math.sin(th - be)], sh = [hp[0] + .50 * Math.sin(q.l), hp[1] + .50 * Math.cos(q.l)], hd = [sh[0] + .27 * Math.sin(q.l * .6), sh[1] + .27 * Math.cos(q.l * .6)], el2 = [sh[0] + .29 * Math.sin(q.a), sh[1] - .29 * Math.cos(q.a)], wr = [el2[0] + .25 * Math.sin(q.a + .45), el2[1] - .25 * Math.cos(q.a + .45)], drop = q.f > .02 ? Math.min(.09, q.f) : 0;
  [['L', 1, .02], ['R', -1, -.02]].forEach(function (s) { function pt(p, e) { return [x + (p[0] + (e || 0)) * S, gy - p[1] * S, s[1]]; } J['hip' + s[0]] = pt(hp, s[2]); J['knee' + s[0]] = pt(kn, s[2]); J['ank' + s[0]] = pt(an, s[2]); J['heel' + s[0]] = pt([-.12, .035 + q.f], s[2]); J['mt' + s[0]] = pt([.07, .035 + q.f - drop * .6], s[2]); J['toe' + s[0]] = pt([.13, .03 + q.f - drop], s[2]); J['sh' + s[0]] = pt(sh, s[2] * 2); J['el' + s[0]] = pt(el2, s[2] * 2); J['wr' + s[0]] = pt(wr, s[2] * 2); });
  J.neck = [x + (sh[0] + .03 * Math.sin(q.l)) * S, gy - (sh[1] + .06) * S, 0]; J.head = [x + hd[0] * S, gy - hd[1] * S, 0]; if (!poseSag(c, function (n) { return J[n]; }, S, { who: 'joseph', k: 1.03, dir: 1 })) person3(c, function (n) { return J[n]; }, S, o);
}
D.register('activity', function (node, d) {
  var quiz = d.q === 'quiz', b = quiz ? fig(node, 1180, 500, 430, 620) : fig(node, 1180, 440, 430, 380, false), ax = b.ax, TE = 11.48, show = still(), cur = 5.6;
  function draw(s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, g1 = quiz ? (p ? 330 : 296) : H - 50, L = p ? 48 : 62, t = still() ? 5.75 : Math.min(TE, (s % 25) / 23 * TE), i, a = [], k = 0; while (k < 9 && t >= ACT.at[k + 1]) k++; ax.clear(); part(ax, L, 58, W - 12, g1, 0, 11.6, -.1, 3);
    ACT.at.slice(0, 10).forEach(function (x, i) { var e = ACT.at[i + 1], on = quiz && i === k; if (on) ax.rect(x, -.1, e, 3, { fill: tint(K.ACC, .13) }); if (i) line(c, [[ax.X(x), 58], [ax.X(x), g1]], K.MUT, 1.3, [3, 5]); label(c, String(i + 1), ax.X((x + e) / 2), 74, { color: on ? K.ACC : K.INK, size: p ? 15 : 19, align: 'center' }); });
    ax.frame({ grid: false, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 1, 2], xlabel: quiz ? '' : 'Time (s)' }); label(c, 'force (body weights)', L + 2, 34, { size: 17 }); if (quiz) label(c, 'Time (s)', W - 12, 34, { color: K.MUT, size: 16, align: 'right' }); ax.poly([[0, 1], [11.6, 1]], { color: K.BLUE, width: 2, dash: [6, 5] });
    for (i = 0; i < ACT.F.length; i++) a.push([i / ACT.rate, ACT.F[i]]); ax.poly(a, { color: K.INK, width: 3 }); if (!quiz) return;
    line(c, [[ax.X(t), 58], [ax.X(t), g1]], K.ACC, 2.4); ax.dots([[t, actF(t)]], { color: K.ACC, r: 7 });
    var S = p ? 108 : 74, gy = H - (p ? 14 : 14), x = p ? 130 : Math.max(170, Math.min(W - 330, ax.X(t) + 12)); line(c, [[p ? 20 : 40, gy], [p ? 240 : W - 12, gy]], K.INK, 2.4);
    if (show) { if (t < 2.0 || t > 9.4) { c.save(); c.fillStyle = light() ? '#b9a48c' : '#7a6a55'; c.fillRect(x - .62 * S, gy - .44 * S, .42 * S, .06 * S); c.fillRect(x - .60 * S, gy - .40 * S, .05 * S, .40 * S); c.fillRect(x - .27 * S, gy - .40 * S, .05 * S, .40 * S); c.restore(); } actBody(c, x, gy, S, t, {}); }
    else { c.save(); c.strokeStyle = K.MUT; c.lineWidth = 2.4; c.setLineDash([6, 6]); c.beginPath(); c.arc(x, gy - S * .95, S * .6, 0, 7); c.stroke(); c.restore(); label(c, '?', x, gy - S * .95, { color: K.ACC, size: S * .7, align: 'center' }); }
    label(c, String(k + 1), p ? 250 : x + S * .95, gy - S * (p ? 1.45 : 1.18), { color: K.ACC, size: p ? 26 : 30 }); label(c, show ? ACT.name[k] : 'which activity?', p ? 250 : x + S * .95 + (k > 8 ? 46 : 28), gy - S * (p ? 1.45 : 1.18) + (p ? 28 : 0), { size: p ? 17 : 24 }); label(c, num(Math.max(0, actF(t)), 2) + ' body weights', p ? 250 : x + S * .95, gy - S * (p ? 1.45 : 1.18) + (p ? 54 : 34), { color: K.MUT, size: p ? 16 : 19 });
  }
  if (!quiz) { node._draw = function () { draw(0); }; draw(0); return; }
  var btn = el('button', 'ibtn'); btn.innerHTML = show ? 'Hide the activities' : 'Show the activities'; btn.setAttribute('data-unsafe', '1'); btn.addEventListener('click', function () { show = !show; btn.innerHTML = show ? 'Hide the activities' : 'Show the activities'; node._draw(); }); ctlRow(b.ctl).appendChild(btn);
  plays(node, draw, 11.5);
});


/* ============================================================
   FRICTION: two rough surfaces, and what happens where they touch
   ============================================================ */
D.register('rough', function (node) {
  var b = fig(node, 660, 520, 430, 480, false), ax = b.ax;
  function lo(u) { return 3 * Math.sin(u * .061) + 5 * Math.sin(u * .137 + 1) + 4 * Math.sin(u * .29 + 2) + 1.6 * Math.sin(u * .61); }
  function up(u) { return 2.6 * Math.sin(u * .053 + 2) + 5 * Math.sin(u * .121 + .4) + 3.6 * Math.sin(u * .33) + 1.6 * Math.sin(u * .57 + 1); }
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, g = light() ? 1 : .82, move = 60 * (1 - Math.cos(s * .45)), bw = p ? 150 : 220, bh = p ? 84 : 118, gy = H - (p ? 74 : 86), bx = (p ? 18 : 26) + move * (p ? .5 : .8), R = p ? 128 : 162, cx = W - R - (p ? 8 : 14), cy = R + 10, i, U = [], Lw = [], lift = -99, z = p ? 1.55 : 1.9; ax.clear();
    var A = light() ? '#6d86a6' : '#7f98b8', B = light() ? '#b9925f' : '#9a7a50'; c.fillStyle = B; c.fillRect(0, gy, W, H - gy); c.fillStyle = A; c.fillRect(bx, gy - bh, bw, bh); line(c, [[0, gy], [W, gy]], shade(B, -.35), 2.4);
    if (Math.abs(Math.sin(s * .45)) > .15) { var dr = Math.sin(s * .45) > 0 ? 1 : -1, mx = bx + bw / 2; arrow(c, mx - dr * 34, gy - bh / 2, mx + dr * 34, gy - bh / 2, { color: '#ffffff', width: 6 }); }
    var fx = bx + bw * .72, fr = p ? 11 : 14; c.save(); c.strokeStyle = K.ACC; c.lineWidth = 2.4; c.beginPath(); c.arc(fx, gy, fr, 0, 7); c.stroke(); var an = Math.atan2(cy - gy, cx - fx), of = Math.acos((R - fr) / Math.hypot(cx - fx, cy - gy)); [1, -1].forEach(function (g) { var q = an + g * (Math.PI - of) ; c.beginPath(); c.moveTo(fx + fr * Math.cos(q), gy + fr * Math.sin(q)); c.lineTo(cx + R * Math.cos(q), cy + R * Math.sin(q)); c.stroke(); }); c.restore();
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = light() ? '#eef3f8' : '#0f1a2c'; c.fill(); c.clip(); var sh = move * 3.2; for (i = -R - 4; i <= R + 4; i += 2) { Lw.push([i, lo((i + move * 0) / z) * z]); U.push([i, up((i - sh) / z) * z]); if (Math.abs(i) < R * .84) lift = Math.max(lift, lo(i / z) * z + up((i - sh) / z) * z); }
    /* lower surface: height lo above the middle; upper surface hangs down by up from its own middle, resting where they first touch */
    c.fillStyle = B; c.beginPath(); c.moveTo(cx - R - 6, cy + R + 6); Lw.forEach(function (q) { c.lineTo(cx + q[0], cy + 14 - q[1]); }); c.lineTo(cx + R + 6, cy + R + 6); c.fill(); c.fillStyle = A; c.beginPath(); c.moveTo(cx - R - 6, cy - R - 6); U.forEach(function (q) { c.lineTo(cx + q[0], cy + 14 - lift + q[1]); }); c.lineTo(cx + R + 6, cy - R - 6); c.fill();
    var last = -999; Lw.forEach(function (q, i) { if (lift - q[1] - U[i][1] < 4.5 * z / 1.9 && Math.abs(q[0]) < R * .86 && q[0] - last > 18) { last = q[0]; c.fillStyle = K.ACC; c.beginPath(); c.arc(cx + q[0], cy + 14 - q[1], p ? 6 : 7.5, 0, 7); c.fill(); } }); c.restore(); c.save(); c.strokeStyle = K.ACC; c.lineWidth = 3.4; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke(); c.restore();
    c.fillStyle = K.ACC; c.beginPath(); c.arc(p ? 18 : 24, p ? 24 : 32, 7, 0, 7); c.fill(); label(c, 'contact', p ? 32 : 40, p ? 24 : 32, { color: K.ACC, size: p ? 16 : 19 });
  }, 2.4);
});


/* ============================================================
   STATIC AND KINETIC FRICTION: one push, one friction force
   data-q: static, grow, max, kin (no numbers), rock (the example), free
   ============================================================ */
function crateBox(c, x, y, w, h) {
  var A = light() ? '#c99a62' : '#a87f4f', Dk = shade(A, -.38); c.save(); c.fillStyle = A; c.fillRect(x, y - h, w, h); c.strokeStyle = shade(A, -.2); c.lineWidth = 1.6; for (var i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x, y - h * i / 6); c.lineTo(x + w, y - h * i / 6); c.stroke(); }
  var t = w * .11; c.strokeStyle = shade(A, -.24); c.lineWidth = t; c.beginPath(); c.moveTo(x + t * .8, y - h + t * .8); c.lineTo(x + w - t * .8, y - t * .8); c.stroke(); c.strokeStyle = shade(A, .1); c.lineWidth = t; c.strokeRect(x + t / 2, y - h + t / 2, w - t, h - t); c.strokeStyle = Dk; c.lineWidth = 1.6; c.strokeRect(x, y - h, w, h); c.strokeRect(x + t, y - h + t, w - 2 * t, h - 2 * t); c.fillStyle = Dk; [[.055, .055], [.945, .055], [.055, .945], [.945, .945]].forEach(function (q) { c.beginPath(); c.arc(x + w * q[0], y - h * q[1], 2.4, 0, 7); c.fill(); }); c.restore();
}
function rock(c, x, y, S) { /* a curling stone, x in the middle, y the ice */
  c.save(); c.lineJoin = 'round'; var g = c.createLinearGradient(0, y - .5 * S, 0, y); g.addColorStop(0, '#a9b0ba'); g.addColorStop(1, '#5a616d'); c.fillStyle = g; c.strokeStyle = '#3c424c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - .42 * S, y - 1); c.bezierCurveTo(x - .78 * S, y - .02 * S, x - .78 * S, y - .46 * S, x - .42 * S, y - .48 * S); c.lineTo(x + .42 * S, y - .48 * S); c.bezierCurveTo(x + .78 * S, y - .46 * S, x + .78 * S, y - .02 * S, x + .42 * S, y - 1); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - .67 * S, y - .28 * S, 1.34 * S, .07 * S); c.strokeStyle = c.fillStyle = '#c0392b'; c.lineWidth = .11 * S; c.lineCap = 'round'; c.beginPath(); c.ellipse(x, y - .5 * S, .36 * S, .06 * S, 0, Math.PI, 0); c.fill(); c.beginPath(); c.moveTo(x - .16 * S, y - .55 * S); c.lineTo(x - .12 * S, y - .72 * S); c.lineTo(x + .22 * S, y - .72 * S); c.stroke(); c.restore();
}
var FRI = { curl: [.3, .05], rub: [1, .8], ice: [.005, .003], box: [.5, .32] };
D.register('crate', function (node, d) {
  var q = d.q, free = q === 'free', num2 = free || q === 'rock', solo = q === 'static', b = free ? fig(node, 1180, 440, 430, 620) : fig(node, 660, solo ? 440 : 560, 430, solo ? 340 : 520, false), ax = b.ax, k = q === 'free' || q === 'rock' ? 'curl' : 'box', N = num2 ? 90 : 100, Fa = 0, sl = 0, vs = 0, last = 0, raf, auto = true, t0 = 0, X0;
  function fr(F) { var m = FRI[k], M = m[0] * N; return F > M + 1e-9 ? m[1] * N : F; }
  function draw() {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, m = FRI[k], M = m[0] * N, Mk = m[1] * N, f = fr(Fa), mv = Fa > M + 1e-9, sw = free && !p ? 560 : W, gy = solo ? H - (p ? 92 : 120) : free && !p ? H - 118 : p ? 158 : 196, S = p ? 92 : solo ? 205 : 126, ice = k === 'curl' || k === 'ice', x = sw * (p ? .5 : .48) - S / 2 + Math.min(sl, p ? 60 : 110), kf = (p ? 1.05 : solo ? 3 : 1.5) * (free ? (p ? .85 : 1.12) : num2 ? (p ? 2.2 : 3.2) : 1), sz = p ? 16 : 20; ax.clear();
    c.save(); c.beginPath(); c.rect(0, 0, sw, H); c.clip(); c.fillStyle = ice ? (light() ? '#dcebf7' : '#22405f') : (light() ? '#e4e8e2' : '#24364f'); c.fillRect(0, gy, sw, 26); line(c, [[0, gy], [sw, gy]], K.INK, 2.4); for (var i = 0; i < 16; i++) { c.fillStyle = K.MUT; c.fillRect(i * 52 + 14, gy + 9, 5, 8); }
    if (k === 'curl') rock(c, x + S / 2, gy, S * .95); else if (k === 'ice') { c.fillStyle = light() ? '#8a94a3' : '#aab7c8'; c.strokeStyle = K.INK; c.lineWidth = 1.8; c.fillRect(x, gy - S * .62, S, S * .62); c.strokeRect(x, gy - S * .62, S, S * .62); label(c, 'steel', x + S / 2, gy - S * .31, { color: light() ? '#fff' : '#0f1a2c', size: sz, align: 'center' }); } else if (k === 'rub') { c.fillStyle = '#2f3642'; c.fillRect(x, gy - S * .62, S, S * .62); label(c, 'rubber', x + S / 2, gy - S * .31, { color: '#fff', size: sz, align: 'center' }); } else crateBox(c, x, gy, S, S);
    /* the push and the friction are drawn on one line, close to the ground */
    var y = gy - (solo ? 26 : 17), e = k === 'curl' ? S * .16 : 0, a0 = x - e - 4, a1 = x + S + e + 4; if (Fa > .4) { arrow(c, a0 - Math.max(16, Fa * kf), y, a0, y, { color: K.BLUE, width: p ? 7 : 9 }); if (num2) label(c, d0(Fa) + ' N', a0 - Math.max(16, Fa * kf) / 2, y - 22, { color: K.BLUE, size: sz, align: 'center', plate: true }); else subt(c, ['F', 'applied'], a0 - Math.max(p ? 34 : 50, Fa * kf / 2), y - (p ? 20 : 26), { color: K.BLUE, size: sz + 1, align: 'center' }); }
    if (f > .2 && Fa > .4) { arrow(c, a1 + Math.max(10, f * kf), y, a1, y, { color: K.ACC, width: p ? 7 : 9 }); if (num2) label(c, (f < 1 && mv ? fmt(f, 2) : mv ? d1(f) : d0(f)) + ' N', a1 + Math.max(p ? 26 : 34, f * kf / 2), y - 22, { color: K.ACC, size: sz, align: 'center', plate: true }); else subt(c, ['F', mv ? 'kfr' : q === 'max' && Fa > M - .5 ? 'msfr' : 'sfr'], a1 + Math.max(p ? 26 : 38, f * kf / 2), y - (p ? 20 : 26), { color: K.ACC, size: sz + 1, align: 'center' }); }
    if (q === 'max' || q === 'kin') { var cx = x + S / 2; arrow(c, cx, gy, cx, gy - S - (p ? 26 : 40), { color: K.GRN, width: p ? 5 : 7 }); label(c, 'N', cx + (p ? 13 : 18), gy - S - (p ? 14 : 24), { color: K.GRN, size: sz + 2 }); }
    c.restore(); label(c, mv ? 'sliding' : Fa > .4 ? 'not moving' : 'at rest', solo ? sw / 2 : 6, solo ? H - 34 : 20, { color: mv ? K.ACC : K.GRN, size: sz + 1, align: solo ? 'center' : 'left' }); if (solo) return;
    /* the graph */
    var gx0 = free && !p ? 640 : num2 ? 66 : 54, gy0 = free && !p ? 34 : gy + (p ? 66 : 66), gy1 = H - 50, top = free ? 100 : num2 ? 34 : 62, end = free ? 110 : num2 ? 46 : 90; part(ax, gx0, gy0, W - 14, gy1, 0, end, 0, top); ax.frame({ grid: num2, xticks: num2 ? (free ? [0, 20, 40, 60, 80, 100] : [0, 10, 20, 30, 40]) : [], yticks: num2 ? (free ? [0, 20, 40, 60, 80, 100] : [0, 10, 20, 30]) : [], xlabel: 'Applied external force (N)' });
    label(c, 'Friction (N)', gx0 + 2, gy0 - 18, { size: 17 }); if (!num2) { ax.rect(0, 0, M, top, { fill: tint(K.GRN, .08) }); ax.rect(M, 0, end, top, { fill: tint(K.ACC, .08) }); label(c, 'Static', ax.X(M / 2), gy0 + 18, { color: K.GRN, size: sz, align: 'center' }); label(c, 'Kinetic', ax.X((M + end) / 2), gy0 + 18, { color: K.ACC, size: sz, align: 'center' }); }
    var all = [[0, 0], [M, M]], al2 = [[M, Mk], [end, Mk]]; ax.poly(all, { color: tint(K.INK === '#fff' ? '#ffffff' : light() ? '#1f2937' : '#e5e7eb', .28), width: 3 }); ax.poly(al2, { color: tint(light() ? '#1f2937' : '#e5e7eb', .28), width: 3 }); line(c, [[ax.X(M), gy0], [ax.X(M), gy1]], K.MUT, 1.8, [4, 5]);
    ax.poly([[0, 0], [Math.min(Fa, M), Math.min(Fa, M)]], { color: K.GRN, width: 5 }); if (mv) { ax.poly([[M, M], [M, Mk]], { color: K.MUT, width: 2.4, dash: [4, 4] }); ax.poly([[M, Mk], [Fa, Mk]], { color: K.ACC, width: 5 }); }
    if (!num2) { label(c, 'Critical Point', ax.X(M), gy0 - 18, { color: K.BLUE, size: p ? 15 : 17, align: 'center' }); if (q === 'max') subt(c, ['F', 'msfr', ' = μ', 's', 'N'], ax.X(M) + 14, ax.Y(M) + 4, { color: K.INK, size: p ? 18 : 23, plate: true }); if (q === 'kin') subt(c, ['F', 'kfr', ' = μ', 'k', 'N'], ax.X((M + end) / 2) , ax.Y(Mk) + 24, { color: K.INK, size: p ? 18 : 23, align: 'center' }); }
    else { var up = M / top > .8; if (M > 1) subt(c, ['F', 'msfr', ' = ' + d0(M) + ' N'], ax.X(M) + (up ? -14 : 10), ax.Y(M) + (up ? 0 : 0), { color: K.GRN, size: p ? 16 : 20, align: up ? 'right' : 'left', plate: true }); subt(c, ['F', 'kfr', ' = ' + (Mk < 1 ? fmt(Mk, 2) : d1(Mk)) + ' N'], W - 18, ax.Y(Mk) - 18, { color: K.ACC, size: p ? 16 : 20, align: 'right', plate: true }); if (M < 1) subt(c, ['F', 'msfr', ' = ' + fmt(M, 2) + ' N'], W - 18, ax.Y(Mk) - 48, { color: K.GRN, size: p ? 16 : 20, align: 'right', plate: true }); }
    ax.dots([[Fa, f]], { color: mv ? K.ACC : K.GRN, r: 8 });
  }
  var S1; if (free) { S1 = slider(b.ctl, 'Applied force', 0, 110, 1, 12, function (v) { return d0(v) + ' N'; }, function (v) { if (!auto) { Fa = v; if (fr(Fa) === Fa) { sl = 0; vs = 0; } draw(); } }); ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { S1.input.addEventListener(e, function () { auto = false; }, { passive: true }); }); keepOut(seg(ctlRow(b.ctl), [['curl', 'curling rock on ice'], ['rub', 'rubber on concrete'], ['ice', 'steel on ice']], k, function (v) { k = v; sl = vs = 0; t0 = 0; draw(); })); }
  function push(t) { var M = FRI[k][0] * N, end = free ? 110 : num2 ? 44 : 84; if (solo) return t < 1 ? 0 : t < 4 ? 40 * (t - 1) / 3 : 40; var u = t < .8 ? 0 : t < 3.6 ? M * (t - .8) / 2.8 : t < 5 ? M : M + (end - M) * Math.min(1, (t - 5) / 2.6); return u; }
  var CY = solo ? 6.5 : 9, RT = { static: 3.4, grow: 7.2, max: 4.4, kin: 7.2, rock: 7.4, free: 5.42 }[q];
  function rest() { Fa = push(RT); sl = Fa > FRI[k][0] * N + 1e-9 ? 60 : 0; if (S1) S1.quiet(Math.round(Fa)); }
  function loop(ts) { if (!t0) { t0 = ts; last = ts; sl = vs = 0; } var t = ((ts - t0) / 1000), dt = Math.min(.05, (ts - last) / 1000); last = ts; if (auto) { if (t > CY) { t0 = ts; t = 0; sl = vs = 0; } Fa = push(t); if (S1) S1.quiet(Math.round(Fa)); } if (Fa > FRI[k][0] * N + 1e-9) { vs = Math.min(70, vs + 26 * dt); sl += vs * dt; if (!auto && sl > 118) sl = 0; } else { vs = 0; } draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; auto = true; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); rest(); draw(); }; node._draw = draw; rest(); draw();
});
function d1(v) { return minus(Math.abs(v - Math.round(v)) < .05 ? v.toFixed(0) : v.toFixed(1)); }


/* ============================================================
   A BLOCK ON AN INCLINE. All forces are drawn from the centre of mass.
   data-q: tilt, split, any, setup, comp
   ============================================================ */
D.register('incline', function (node, d) {
  var q = d.q, any = q === 'any', b = fig(node, 660, any ? 500 : 480, 430, any ? 440 : 400, any ? undefined : false), ax = b.ax, W4 = 39.24, cur = 30;
  function draw(th, st) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, a = th * Math.PI / 180, L = p ? 330 : 520, bx = p ? 66 : 84, by = H - (any ? (p ? 60 : 62) : p ? 72 : 88), S = p ? 82 : 126, ux = Math.cos(a), uy = -Math.sin(a), nx = -Math.sin(a), ny = -Math.cos(a), dd = L * (any ? .56 : .58), hy = by - L * Math.sin(a), k = any ? (p ? 118 : 172) : (p ? 132 : 200), sz = p ? 16 : 20, i; ax.clear();
    /* the slope goes down to the right, as in the drawing on the slide */
    var X = function (s, n) { return [W - (p ? 40 : 60) - s * ux + n * Math.sin(a), by - s * Math.sin(a) - n * Math.cos(a)]; }; /* s up the slope from its foot, n away from it */
    var foot = X(0, 0), top = X(L, 0), g = X(dd, S * .32), P = function (t, n) { return [g[0] + t * Math.cos(a) + n * Math.sin(a), g[1] + t * Math.sin(a) - n * Math.cos(a)]; }; /* t down the slope, n away from it */
    c.fillStyle = light() ? '#e4e8e2' : '#24364f'; c.beginPath(); c.moveTo(foot[0], foot[1]); c.lineTo(top[0], top[1]); c.lineTo(top[0], by + 16); c.lineTo(foot[0], by + 16); c.closePath(); c.fill(); line(c, [foot, top], K.INK, 2.8); if (th > 2) { line(c, [[top[0], by], [foot[0], by]], K.MUT, 1.6, [5, 5]); var r = p ? 62 : 86; c.save(); c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.arc(foot[0], foot[1], r, Math.PI, Math.PI + a); c.stroke(); c.restore(); label(c, any || q === 'split' ? 'θ' : d0(th) + '°', foot[0] - r - 10, foot[1] - Math.max(13, r * Math.sin(a) * .5), { size: sz, align: 'right', plate: true }); }
    var B = [P(-S * .62, S * .32), P(S * .62, S * .32), P(S * .62, -S * .32), P(-S * .62, -S * .32)]; c.save(); c.globalAlpha = .8; c.fillStyle = light() ? '#9db8d6' : '#3f5f86'; c.strokeStyle = shade(BA, -.2); c.lineWidth = 2; c.beginPath(); B.forEach(function (z, i) { c[i ? 'lineTo' : 'moveTo'](z[0], z[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore();
    var ax1 = q !== 'tilt'; if (ax1 && st.axes !== 0) { c.save(); c.globalAlpha = st.axes == null ? 1 : st.axes; line(c, [P(-(p ? 150 : 230), 0), P(p ? 150 : 214, 0)], K.MUT, 1.8, [4, 5]); line(c, [P(0, k * 1.16), P(0, -k * 1.12)], K.MUT, 1.8, [4, 5]); if (st.names !== 0 && !p) { var e = P(-230, 0), h = P(0, k * 1.16); label(c, 'Parallel axis', e[0] - 6, e[1] - 34, { color: K.MUT, size: 16, align: 'center', plate: true }); label(c, '(shear axis)', e[0] - 6, e[1] - 14, { color: K.MUT, size: 16, align: 'center', plate: true }); label(c, 'Perpendicular axis', h[0] + 12, h[1] + 4, { color: K.MUT, size: 16, plate: true }); label(c, '(compression axis)', h[0] + 12, h[1] + 24, { color: K.MUT, size: 16, plate: true }); } c.restore(); }
    var pl = k * Math.sin(a), pd = k * Math.cos(a), ends = { W: [g[0], g[1] + k], pl: P(pl, 0), pd: P(0, -pd), N: P(0, pd), fr: P(-pl, 0) };
    function V(id, col, txt, al, dx, dy, u, dash) { if (!(u > 0)) return; var z = ends[id], f = [g[0] + (z[0] - g[0]) * Math.min(1, u), g[1] + (z[1] - g[1]) * Math.min(1, u)]; arrow(c, g[0], g[1], f[0], f[1], { color: col, width: p ? 5.5 : 7 }); if (u >= 1) (typeof txt === 'string' ? [txt] : txt).forEach(function (t, i) { if (Array.isArray(t)) subt(c, t, z[0] + dx, z[1] + dy + i * (sz + 5), { color: col, size: sz, align: al, plate: true }); else label(c, t, z[0] + dx, z[1] + dy + i * (sz + 5), { color: col, size: sz, align: al, plate: true }); }); }
    if (st.pl > 0 && th > 2) { c.save(); c.globalAlpha = .7; line(c, [ends.pd, ends.W, ends.pl], K.ACC, 1.6, [4, 4]); c.restore(); }
    V('pd', K.ACC, st.t.pd, 'right', -10, 4, st.pd); if (th > 3) V('pl', K.ACC, st.t.pl, 'left', 10, p ? -14 : -12, st.pl); V('W', K.INK, st.t.W, 'left', 12, -6, st.W); V('N', K.BLUE, st.t.N, 'left', 12, 6, st.N); if (th > 3) V('fr', K.VIO, st.t.fr, 'right', -8, p ? -16 : -16, st.fr);
    if (st.pd > 0 && th > 9) { c.save(); c.strokeStyle = K.ACC; c.lineWidth = 2; c.beginPath(); c.arc(g[0], g[1], k * .42, Math.PI / 2, Math.PI / 2 + a); c.stroke(); c.restore(); label(c, q === 'setup' || q === 'comp' ? '20°' : 'θ', g[0] - k * .52 * Math.sin(a / 2), g[1] + k * .54 * Math.cos(a / 2), { color: K.ACC, size: 15, align: 'center' }); }
    dot(c, g[0], g[1], 6, K.INK);
  }
  function seq(s, n, d) { var o = []; for (var i = 0; i < n; i++) o.push(Math.max(0, Math.min(1, (s - .5 - i * d) / .7))); return o; }
  if (any) { selfslide(node, b.ctl, 'Angle θ', 50, 30, function (v) { return d0(v) + '°'; }, function (v) { cur = v; go(); }, function (t) { return 28 - 22 * Math.cos(t * .55 + 1.65); }); }
  function go() { draw(cur, { W: 1, pd: 1, pl: 1, N: 1, fr: 1, names: 0, t: { W: 'mg', pd: 'mg·cos θ', pl: 'mg·sin θ', N: '−mg·cos θ', fr: '−mg·sin θ' } }); }
  if (any) { node._draw = go; go(); return; }
  plays(node, function (s) {
    var o, t = s % 12, p = b.port;
    if (q === 'tilt') { var e = ease((t - 2) / 2.5) * (1 - ease((t - 9) / 2.5)), th = 25 * e; return draw(th, { W: 1, N: 1, pd: th > 1 ? 1 : 0, pl: th > 4 ? 1 : 0, fr: th > 4 ? 1 : 0, t: { W: 'mg', N: 'N', pd: [['F', 'pd']], pl: [['F', 'pl']], fr: [['F', 'fr']] } }); }
    if (q === 'split') { o = seq(t, 5, 1.5); return draw(20, { W: o[0], pd: o[1], pl: o[2], N: o[3], fr: o[4], names: 0, t: { W: 'Gravity force', pd: p ? 'perpendicular' : 'Perpendicular', pl: p ? ['parallel'] : ['Parallel', 'force'], N: 'Normal force', fr: p ? ['Friction'] : ['Friction', 'force'] } }); }
    if (q === 'setup') { o = seq(t, 3, 2.2); return draw(20, { axes: o[1], W: 1, pd: o[2], pl: o[2], N: o[2], fr: o[2], t: { W: o[1] > 0 || o[0] >= 1 ? '−39.24 N' : 'W', pd: '?', pl: '?', N: '?', fr: '?' } }); }
    o = seq(t, 4, 1.6); draw(20, { names: 0, W: 1, pl: o[0], pd: o[1], N: o[3], fr: o[2], t: { W: '−39.24 N', pl: '13.42 N', pd: '−36.87 N', N: '36.87 N', fr: '−13.42 N' } });
  }, q === 'tilt' ? 6 : 11);
});


/* ============================================================
   THE HIKER'S BOOT ON A 35 DEGREE SLOPE, one step for each slide
   ============================================================ */
var BOOT = new Image();
function bootScene(c, K, o) { /* o: W, H, x, y foot of the slope, L, S size of the boot, th, slip */
  var a = o.th * Math.PI / 180, top = [o.x - o.L * Math.cos(a), o.y - o.L * Math.sin(a)], s = o.at - (o.slip || 0), q = [o.x - s * Math.cos(a), o.y - s * Math.sin(a)];
  c.fillStyle = light() ? '#dcd6c8' : '#2d3b4f'; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(top[0], top[1]); c.lineTo(top[0], o.y + 14); c.lineTo(o.x, o.y + 14); c.closePath(); c.fill(); line(c, [[o.x, o.y], top], light() ? '#6b6255' : '#93a2b5', 6);
  if (o.th > 2) { line(c, [[top[0], o.y], [o.x, o.y]], K.MUT, 1.6, [5, 5]); c.save(); c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.arc(o.x, o.y, o.r, Math.PI, Math.PI + a); c.stroke(); c.restore(); label(c, d0(o.th) + '°', o.x - o.r - 9, o.y - Math.max(14, o.r * Math.sin(a) * .5), { size: o.sz, align: 'right', plate: true }); }
  if (BOOT.complete && BOOT.naturalWidth) { var w = o.S, h = w * BOOT.naturalHeight / BOOT.naturalWidth; c.save(); c.translate(q[0], q[1]); c.rotate(a); c.globalAlpha = o.alpha || 1; c.imageSmoothingQuality = 'high'; c.drawImage(BOOT, -w * .5, -h + 3, w, h); c.restore(); }
  return { q: q, P: function (t, n) { return [q[0] + t * Math.cos(a) + n * Math.sin(a), q[1] + t * Math.sin(a) - n * Math.cos(a)]; } };
}
D.register('boot', function (node, d) {
  var q = +d.q, b = fig(node, 660, 580, 430, 470, false), ax = b.ax, V0 = { W: 784.8, pd: 642.9, pl: 450.1, N: 642.9, fr: 450.1, ms: 533.6 };
  function draw(s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, k = (p ? .185 : .275), z = bootScene(c0(), K, { th: 35, x: W - (p ? 20 : 40), y: H - (p ? 70 : 92), L: p ? 440 : 640, at: p ? 236 : 352, S: p ? 170 : 262, r: p ? 62 : 86, sz: sz, alpha: q ? .7 : 1 }), P = z.P, g = z.q;
    function c0() { ax.clear(); return c; }
    if (q === 0) { label(c, '80 kg', p ? 8 : W - 20, p ? 24 : 40, { size: p ? 22 : 28, align: p ? 'left' : 'right' }); subt(c, ['μ', 's', ' = 0.83'], p ? 8 : W - 20, p ? 54 : 78, { size: p ? 22 : 28, align: p ? 'left' : 'right' }); return; }
    var E = { W: [g[0], g[1] + V0.W * k * .62], pl: P(V0.pl * k, 0), pd: P(0, -V0.pd * k * .62), N: P(0, V0.N * k), fr: P(-V0.fr * k, 0), ms: P(-V0.ms * k, 0) };
    /* below the slope there is less room, so the weight and its two parts share a smaller scale */
    var u = .62; E.W = [g[0], g[1] + V0.W * k * u]; E.pd = P(0, -V0.pd * k * u); E.pl = P(V0.pl * k * u, 0); E.N = P(0, V0.N * k * u); E.fr = P(-V0.fr * k * u, 0); E.ms = P(-V0.ms * k * u, 0);
    var list = [['W', K.INK, ['F', 'w'], '−784.8 N', 'left', 12, -8, 2], ['pd', K.ACC, ['F', 'pd'], '−642.9 N', 'right', -12, 6, 2], ['pl', K.ACC, ['F', 'pl'], '450.1 N', 'left', 12, -8, 2], ['N', K.BLUE, ['N', ''], '642.9 N', 'left', 14, 4, 3], ['fr', K.VIO, ['F', 'fr'], '−450.1 N', 'right', p ? 6 : -4, p ? 26 : 34, 3], ['ms', K.GRN, ['F', 'msfr'], '533.6 N', 'right', p ? 4 : -4, p ? -36 : -46, 4]];
    var n = q === 1 ? Math.min(6, (still() ? 9 : (s % 9) / 1.1)) : 6; line(c, [E.pd, E.W, E.pl], K.ACC, 1.6, [4, 4]);
    list.forEach(function (v, i) {
      if (i >= n) return; var on = q === 1 || v[7] === q || q === 5, seen = q === 1 || v[7] <= q; if (q === 5 && (v[0] !== 'fr' && v[0] !== 'ms')) on = false; c.save(); if (!on) c.globalAlpha = .45; var e = E[v[0]], o = v[0] === 'ms' ? [13 * Math.sin(35 * Math.PI / 180), -13 * Math.cos(35 * Math.PI / 180)] : [0, 0], m = v[0] === 'fr' ? 0 : 1; if (!seen && v[0] === 'ms') { c.restore(); return; }
      if (v[0] === 'ms') { o = [o[0] * 1.6, o[1] * 1.6]; arrow(c, g[0] + o[0], g[1] + o[1], e[0] + o[0], e[1] + o[1], { color: v[1], width: p ? 5 : 6.5 }); } else arrow(c, g[0], g[1], e[0], e[1], { color: v[1], width: p ? 5 : 6.5 });
      var showN = q > 1 && seen, tx = e[0] + v[5], ty = e[1] + v[6]; subt(c, v[2], tx, ty, { color: v[1], size: sz + 1, align: v[4], plate: true }); if (showN && on) { var w = subw(c, v[2], sz + 1); if (v[0] === 'W' || v[0] === 'pd') label(c, v[3], tx, ty + sz + 10, { color: v[1], size: sz, align: v[4], plate: true }); else label(c, v[3], v[4] === 'right' ? tx - w - 8 : tx + w + 8, ty, { color: v[1], size: sz, align: v[4], plate: true }); } c.restore();
    });
    dot(c, g[0], g[1], 6, K.INK);
  }
  plays(node, draw, 8); BOOT.addEventListener('load', function () { node._draw(); }); if (!BOOT.src) BOOT.src = 'assets/boot-cut.png';
});


/* ============================================================
   THE SAME BOOT ON ANY SLOPE: friction needed against friction available
   ============================================================ */
D.register('slope', function (node) {
  var b = fig(node, 1180, 480, 430, 720), ax = b.ax, mu = .83, th = 35, W0 = 784.8, slip = 0, raf2;
  function draw() {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, a = th * Math.PI / 180, need = W0 * Math.sin(a), can = mu * W0 * Math.cos(a), cr = Math.atan(mu) * 180 / Math.PI, bad = need > can + .01, sz = p ? 16 : 20, w = p ? W : 540, k = p ? .15 : .19; ax.clear();
    c.save(); c.beginPath(); c.rect(0, 0, w, p ? 356 : H); c.clip(); var z = bootScene(c, K, { th: th, x: w - (p ? 20 : 30), y: p ? 318 : H - 40, L: p ? 390 : 500, at: p ? 190 : 250, S: p ? 128 : 176, r: p ? 56 : 74, sz: sz, slip: bad ? Math.min(p ? 60 : 90, (th - cr) * 7 + 12) : 0 }), P = z.P, g = z.q, e = P(-need * k, 0), m0 = P(0, p ? 16 : 20), m1 = P(-can * k, p ? 16 : 20), l = P(need * k, 0);
    arrow(c, g[0], g[1], l[0], l[1], { color: K.ACC, width: p ? 6 : 7 }); arrow(c, m0[0], m0[1], m1[0], m1[1], { color: K.GRN, width: p ? 6 : 7 }); dot(c, g[0], g[1], 6, K.INK); c.restore(); label(c, bad ? 'the boot slips' : 'the boot does not slip', p ? 6 : 14, 24, { color: bad ? K.ACC : K.GRN, size: p ? 20 : 26 });
    part(ax, p ? 60 : 640, p ? 424 : 78, W - 14, H - 50, 0, 60, 0, 850); ax.frame({ grid: true, xticks: [0, 10, 20, 30, 40, 50, 60], yticks: [0, 200, 400, 600, 800], xfmt: function (v) { return v + '°'; }, xlabel: 'Slope' }); var tx = p ? 60 : 640, ty = p ? 380 : 24;
    label(c, 'friction needed: mg·sin θ = ' + fmt(need, 0) + ' N', tx, ty, { color: K.ACC, size: p ? 16 : 20 }); subt(c, ['most friction: μ', 's', 'mg·cos θ = ' + fmt(can, 0) + ' N', ''], tx, ty + (p ? 24 : 30), { color: K.GRN, size: p ? 16 : 20 });
    ax.fn(function (x) { return W0 * Math.sin(x * Math.PI / 180); }, { color: K.ACC, width: 4 }); ax.fn(function (x) { return mu * W0 * Math.cos(x * Math.PI / 180); }, { color: K.GRN, width: 4 }); line(c, [[ax.X(cr), ax.Y(0)], [ax.X(cr), ax.Y(W0 * Math.sin(cr * Math.PI / 180))]], K.MUT, 2, [4, 5]); label(c, 'slips at ' + fmt(cr, 1) + '°', ax.X(cr) + (cr > 30 ? 8 : 10), ax.Y(60), { color: K.INK, size: p ? 16 : 19, plate: true });
    line(c, [[ax.X(th), ax.Y(0)], [ax.X(th), ax.Y(850)]], K.INK, 2); ax.dots([[th, need]], { color: K.ACC, r: 8 }); ax.dots([[th, can]], { color: K.GRN, r: 8 });
  }
  selfslide(node, b.ctl, 'Slope', 60, 35, function (v) { return d0(v) + '°'; }, function (v) { th = v; draw(); }, function (t) { return 27 - 23 * Math.cos(t * .5 + .55); });
  keepOut(seg(ctlRow(b.ctl), [[.83, 'boot on the trail, μ<sub>s</sub> 0.83'], [.35, 'boot on wet rock, μ<sub>s</sub> 0.35']], .83, function (v) { mu = v; draw(); }));
  node._draw = draw; draw(); BOOT.addEventListener('load', draw); if (!BOOT.src) BOOT.src = 'assets/boot-cut.png';
});


D.boot();

})();
