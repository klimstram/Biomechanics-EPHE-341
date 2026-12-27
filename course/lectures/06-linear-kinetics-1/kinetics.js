/* ============================================================
   EPHE 341 — Linear Kinetics
   Interactive figures. Needs deck-core.js. No other dependencies.

   The collision figures all solve the same pair of equations — conservation
   of momentum and the coefficient of restitution — so every worked example
   in the lecture is the same widget with different numbers in it.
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
  host.appendChild(s);
  return s;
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
  host.appendChild(row);
  return { light: function (k) {
    btns.forEach(function (b, i) { b.classList.toggle('on', items[i][0] === k); }); } };
}
function ctlRow(host) { var r = el('div', 'ictl-row'); host.appendChild(r); return r; }
function fmt(v, n) { n = n == null ? 2 : n; return v.toFixed(n); }
function minus(s) { return String(s).replace(/-/g, '−'); }
function num(v, n) { return minus(fmt(v, n)); }


function label(c, s, x, y, o) {
  o = o || {};
  c.save();
  c.font = (o.weight || '700') + ' ' + (o.size || 14) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  if (o.plate) {
    var w = c.measureText(s).width, p = 4;
    var ox = o.align === 'right' ? -w - p : (o.align === 'center' ? -w / 2 - p : -p);
    c.fillStyle = C().PLATE; c.globalAlpha = 0.86;
    c.fillRect(x + ox, y - (o.size || 14) * 0.75, w + p * 2, (o.size || 14) * 1.5);
    c.globalAlpha = 1;
  }
  c.fillStyle = o.color || C().INK;
  c.fillText(s, x, y); c.restore();
}

/* ---------------- the physics ----------------
   Two equations, two unknowns, every time:
     conservation of momentum   mA·vAi + mB·vBi = mA·vAf + mB·vBf
     coefficient of restitution e = (vBf − vAf) / (vAi − vBi)
   Solved once here, used by every collision figure in the lecture. */
function solve(mA, mB, vAi, vBi, e) {
  var M = mA + mB;
  var p = mA * vAi + mB * vBi;
  return {
    vAf: (p + mB * e * (vBi - vAi)) / M,
    vBf: (p + mA * e * (vAi - vBi)) / M,
    pBefore: p
  };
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
function sub(c, parts, x, y, o) { parts.forEach(function (p, i) { var s = i % 2 ? o.size * .68 : o.size; label(c, p, x, i % 2 ? y + o.size * .3 : y, { color: o.color, size: s }); x += wtext(c, p, s) + 1; }); return x; }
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
window.CAST = {"jump": "emma", "run": "samuel", "stand": "mateo"};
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

/* the two wrestlers: they walk towards each other, and hold on to each other once they have met */
function wrest(c, x, gy, S, dr, ph, met, w) {
  var o = { who: w[0], shirt: w[1], flip: dr < 0 }; if (!met) { guy(c, 'walk', ph, x, gy, S * w[2], o); return; }
  o.add = [['pelvis', .22], ['spine_01', .06], ['thigh_r', -.72], ['calf_r', .62], ['foot_r', -.12], ['thigh_l', .22], ['calf_l', .26], ['foot_l', -.70], ['upperarm_r', w[1] === 'blue' ? -1.35 : -1.22], ['upperarm_l', -1.45], ['lowerarm_r', -.35], ['lowerarm_l', -.45], ['neck_01', -.15]].map(function (q) { return { b: q[0], ax: [0, 1, 0], a: q[1] }; }); var a = P3.body('stand', 0, { who: w[0], add: o.add, ri: [1, 0, 0], up: [0, 0, 1] }); if (!a) return; var low = Math.min(a.j.toeR[1], a.j.heelR[1], a.j.toeL[1]) - .012; o.ri = [1, 0, 0]; o.up = [0, 0, 1]; guy(c, 'stand', 0, x - dr * (a.j.hipR[0] + .10) * S * w[2], gy + low * S * w[2], S * w[2], o);
}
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
/* a rider in 3D on the drawn bicycle: the legs are solved from the pedals, the arms from the handlebar. hip, bb, r, hand in the units of the bicycle (metres), pt gives the canvas */
function ik2(a, b, l1, l2, s) { var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(l1 + l2 - .004, Math.hypot(dx, dy)), t = Math.atan2(dy, dx) + s * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / 2 / l1 / d))), k = [a[0] + l1 * Math.cos(t), a[1] + l1 * Math.sin(t)]; return [hang(a, k), hang(k, [a[0] + dx * d / Math.hypot(dx, dy), a[1] + dy * d / Math.hypot(dx, dy)])]; }
function rider3(c, W, pt, S, dir, hip, bb, r, hand, cr, o) {
  o = o || {}; var V = { who: W, ri: [1, 0, 0], up: [0, 0, 1] }, B0 = P3.body('stand', 0, V); if (!B0) return {}; var N = B0.j, k = 1.03, len = function (a, b) { return Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]) * k; }, lean = o.lean || .74, pe = .55 * lean, ad = [['pelvis', pe], ['spine_01', .15 * lean], ['spine_02', .15 * lean], ['spine_03', .15 * lean], ['neck_01', -.42]], mk = function () { return ad.map(function (q) { return { b: q[0], ax: [0, 1, 0], a: q[1] }; }); };
  [['R', 0], ['L', Math.PI]].forEach(function (s) { var l = s[0].toLowerCase(), a = -cr + s[1], pd = [bb[0] + r * Math.cos(a), bb[1] + r * Math.sin(a)], tilt = .10 - .16 * Math.sin(a + .6), an = [pd[0] - .105 * Math.cos(tilt) + .02, pd[1] + .105 + .10 * tilt], q = ik2(hip, an, len('hip' + s[0], 'knee' + s[0]), len('knee' + s[0], 'ank' + s[0]), 1), th = -(q[0] - hang(N['hip' + s[0]], N['knee' + s[0]])), ca = -(q[1] - hang(N['knee' + s[0]], N['ank' + s[0]])); ad.push(['thigh_' + l, th - pe], ['calf_' + l, ca - th], ['foot_' + l, tilt - ca]); });
  V.add = mk(); var B = P3.body('stand', 0, V), h = [(B.j.hipR[0] + B.j.hipL[0]) / 2, (B.j.hipR[1] + B.j.hipL[1]) / 2], T = function (n) { return [hip[0] + (B.j[n][0] - h[0]) * k, hip[1] + (B.j[n][1] - h[1]) * k]; };
  ['R', 'L'].forEach(function (s) { var l = s.toLowerCase(), q = ik2(T('sh' + s), hand, len('sh' + s, 'el' + s), len('el' + s, 'wr' + s), -1), ua = -(q[0] - hang(N['sh' + s], N['el' + s])), fa = -(q[1] - hang(N['el' + s], N['wr' + s])); ad.push(['upperarm_' + l, ua - lean], ['lowerarm_' + l, fa - ua]); });
  V.add = mk(); V.flip = dir < 0; V.shirt = o.shirt; var H = pt(hip); B = P3.body('stand', 0, V); h = [(B.j.hipR[0] + B.j.hipL[0]) / 2, (B.j.hipR[1] + B.j.hipL[1]) / 2]; return guy(c, 'stand', 0, H[0] - dir * h[0] * S * k, H[1] + h[1] * S * k, S * k, V);
}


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


/* One stride of walking, measured. SUSU youth motion dataset (UVic), subject
   SUSU-30, trial Walking1-2: 119 markers at 90 Hz over force plates at 450 Hz.
   Right heel strike to right heel strike, resampled to 61 frames. Coordinates
   are millimetres in a path frame: +x is the direction of travel, +y is to the
   subject's left, +z is up, origin on the floor under the pelvis at heel
   strike. MO_G holds the right-foot ground reaction force (N) and its centre
   of pressure (mm) in the same frame; the plate's own coordinate frame was
   registered to the marker frame at heel strike. */
var MO_J = ['head','neck','trunk','pelvis','shL','elL','wrL','shR','elR','wrR','hipL','kneeL','ankL','heelL','mtL','toeL','hipR','kneeR','ankR','heelR','mtR','toeR'];
var MO_N = 61, MO_STRIDE = 1.11, MO_MASS = 70.3, MO_HT = 1.87;
var MO_RTO = 0.594, MO_LHS = 0.506;   /* right toe-off, left heel strike, 0..1 */
var MO_P = [60,-4,1841,46,-11,1504,47,-11,1279,14,-1,1016,55,194,1463,119,246,1169,323,247,1021,40,-219,1471,-72,-231,1174,-133,-289,918,7,75,934,-78,148,471,-379,78,151,-478,66,139,-299,67,18,-243,50,18,21,-77,927,225,-90,475,243,-74,68,180,-59,7,410,-88,36,464,-93,39,85,-10,1841,73,-16,1504,76,-15,1280,42,-3,1017,82,189,1465,138,242,1170,337,248,1013,67,-224,1468,-40,-233,1170,-93,-288,912,37,73,934,-29,155,463,-349,79,164,-449,68,170,-297,61,26,-236,55,13,48,-79,930,250,-89,475,245,-73,69,181,-58,8,411,-87,32,465,-90,36,111,-15,1841,100,-21,1505,103,-17,1280,69,-5,1019,108,185,1467,155,239,1170,347,249,1005,94,-228,1466,-7,-236,1166,-51,-288,906,64,72,934,23,162,457,-316,80,181,-413,70,204,-283,64,35,-226,57,7,74,-82,934,269,-90,477,246,-73,69,182,-58,8,412,-88,31,466,-90,33,136,-21,1842,126,-25,1506,130,-18,1281,94,-6,1020,134,182,1470,171,235,1171,354,252,996,122,-231,1465,27,-238,1162,-8,-287,900,91,71,933,77,166,453,-277,82,200,-368,71,238,-260,69,46,-217,59,0,97,-83,937,287,-96,477,247,-73,69,182,-59,9,413,-88,30,466,-91,31,161,-25,1844,153,-27,1508,155,-19,1282,118,-6,1021,159,180,1473,187,231,1173,359,254,987,150,-234,1463,62,-239,1158,38,-285,894,117,71,932,131,168,452,-235,84,218,-313,75,268,-232,74,62,-204,62,-4,119,-83,940,301,-102,477,247,-74,69,182,-59,10,413,-89,29,467,-91,30,185,-30,1846,179,-30,1510,179,-20,1284,141,-7,1023,183,178,1476,200,227,1175,361,256,979,177,-235,1463,97,-240,1155,86,-284,891,141,70,933,186,171,456,-190,85,236,-262,73,289,-194,81,78,-171,70,9,141,-83,942,314,-107,476,248,-74,70,183,-59,10,413,-89,28,468,-91,29,210,-33,1849,205,-32,1513,203,-21,1287,164,-8,1025,206,176,1480,213,224,1178,361,257,972,204,-237,1464,133,-240,1154,135,-282,889,166,68,936,240,172,462,-143,85,253,-218,71,300,-137,90,93,-113,81,26,163,-85,944,323,-107,476,248,-74,70,182,-59,11,414,-89,28,468,-92,28,234,-35,1853,229,-33,1517,226,-22,1290,187,-11,1028,228,175,1484,225,220,1181,358,259,966,230,-238,1467,169,-239,1154,185,-279,889,189,66,940,292,173,471,-91,85,265,-172,72,306,-77,95,105,-49,87,40,185,-87,947,330,-106,475,249,-75,71,182,-59,12,414,-89,27,468,-92,28,259,-37,1857,253,-35,1521,249,-23,1294,210,-12,1033,249,174,1488,236,218,1186,355,261,962,255,-239,1470,205,-239,1155,235,-276,891,213,64,945,342,172,481,-37,85,271,-121,76,308,-15,98,113,16,89,49,208,-89,950,338,-105,475,250,-74,72,183,-59,13,414,-89,27,468,-92,27,284,-38,1861,276,-35,1526,272,-24,1299,233,-13,1038,270,174,1492,248,215,1190,350,262,959,280,-239,1475,241,-239,1157,285,-273,895,236,63,951,392,171,494,19,86,273,-69,80,304,49,100,116,85,90,55,230,-90,955,343,-106,476,251,-74,72,183,-58,14,414,-89,27,468,-92,27,309,-38,1865,299,-36,1530,295,-25,1303,256,-14,1043,291,173,1496,259,214,1194,345,264,958,304,-240,1479,278,-238,1160,335,-270,900,260,62,956,440,170,507,76,87,270,-16,84,295,117,101,117,157,91,58,251,-90,959,349,-106,477,251,-75,73,184,-58,15,415,-89,27,468,-93,27,333,-38,1869,322,-36,1533,318,-25,1307,278,-14,1047,312,173,1500,269,212,1199,339,265,958,327,-240,1483,314,-238,1162,385,-266,907,283,62,961,485,167,519,134,88,264,39,88,280,187,102,115,231,92,59,273,-90,963,353,-106,478,251,-74,74,184,-57,16,415,-90,27,469,-92,27,356,-36,1871,344,-36,1536,341,-25,1310,301,-15,1050,333,173,1502,279,210,1203,334,265,958,350,-240,1487,349,-238,1165,436,-263,914,306,61,964,529,163,530,194,89,253,96,91,261,260,103,110,309,92,59,295,-91,966,359,-105,479,252,-74,75,184,-56,18,414,-91,26,469,-93,27,379,-34,1873,367,-36,1538,364,-25,1312,323,-16,1052,354,174,1504,289,209,1207,329,266,960,373,-239,1490,380,-238,1169,485,-260,923,329,60,967,570,159,541,255,89,239,156,94,237,335,105,104,389,94,59,317,-92,968,364,-104,480,253,-74,76,185,-55,20,414,-91,26,469,-93,26,402,-32,1874,390,-35,1539,387,-26,1313,346,-16,1053,375,175,1505,300,208,1211,325,266,962,397,-238,1493,414,-238,1171,533,-257,932,352,60,968,608,155,550,318,90,223,219,96,209,412,107,97,470,95,58,339,-92,968,370,-104,481,254,-73,77,186,-54,22,415,-90,26,469,-94,26,425,-30,1874,413,-34,1540,410,-25,1314,368,-17,1053,396,176,1505,311,207,1214,322,266,964,421,-237,1494,449,-238,1174,580,-254,941,375,60,968,643,151,558,383,91,205,286,98,179,490,108,90,552,97,57,360,-93,968,377,-102,481,256,-73,79,187,-51,25,416,-90,26,468,-95,26,447,-27,1873,437,-32,1539,433,-24,1313,390,-17,1052,418,177,1504,322,206,1217,320,266,966,446,-236,1495,482,-239,1175,626,-251,951,399,60,967,674,147,562,450,91,185,356,100,148,569,110,83,634,99,57,381,-93,967,385,-101,481,258,-71,81,188,-50,28,418,-89,25,470,-95,25,470,-24,1871,461,-30,1537,455,-23,1311,413,-17,1050,439,179,1502,334,205,1219,320,266,969,471,-234,1494,516,-238,1176,670,-248,959,422,60,965,701,144,563,519,92,165,429,102,117,649,113,78,717,102,59,403,-94,965,394,-100,481,259,-70,84,189,-48,31,418,-89,25,471,-92,23,493,-20,1868,487,-28,1536,479,-21,1308,435,-17,1048,462,181,1500,347,205,1220,322,267,971,496,-232,1492,548,-238,1175,713,-245,968,445,59,963,724,140,561,589,93,145,506,104,86,729,115,75,798,105,65,424,-93,964,404,-98,480,261,-69,86,191,-47,34,419,-89,24,471,-93,23,516,-17,1865,511,-26,1533,502,-20,1305,459,-17,1045,483,183,1497,361,204,1221,324,267,973,522,-229,1490,578,-237,1175,753,-243,976,470,59,959,743,137,556,661,94,128,585,107,60,808,117,74,878,107,73,447,-93,962,414,-97,480,263,-68,88,192,-46,37,419,-88,24,471,-93,23,541,-14,1861,536,-23,1529,525,-18,1301,483,-17,1042,506,186,1494,377,204,1221,330,268,975,548,-227,1487,610,-237,1173,791,-241,982,495,59,955,758,134,547,732,96,115,665,110,38,885,118,77,955,107,84,471,-93,959,424,-96,479,265,-68,91,193,-45,41,420,-88,24,471,-93,23,565,-10,1857,561,-20,1526,550,-16,1297,508,-17,1038,528,188,1490,393,204,1220,338,270,976,574,-224,1484,639,-236,1171,828,-239,987,520,59,950,772,130,536,799,97,108,742,111,23,956,119,87,1026,108,102,495,-92,956,435,-97,478,267,-68,93,194,-45,45,420,-89,23,471,-94,22,590,-6,1853,586,-17,1521,575,-14,1293,533,-15,1033,551,191,1486,412,204,1219,348,272,977,600,-221,1481,669,-234,1168,862,-238,990,547,60,945,784,125,524,860,98,107,812,111,16,1018,119,102,1086,108,125,520,-91,952,448,-98,476,269,-69,96,195,-46,49,420,-89,23,471,-94,22,615,-1,1849,611,-14,1517,600,-11,1288,560,-14,1029,574,193,1482,431,205,1216,360,272,978,626,-217,1477,698,-233,1166,895,-236,992,574,62,939,797,122,513,910,98,108,872,109,14,1070,119,118,1135,108,146,546,-90,948,463,-100,475,272,-70,99,196,-48,54,421,-89,23,471,-94,22,640,4,1845,636,-10,1513,627,-9,1284,587,-12,1024,598,197,1477,453,206,1214,375,274,977,652,-214,1474,726,-231,1163,925,-236,993,601,63,934,813,121,506,947,95,107,917,100,12,1107,118,128,1171,110,162,572,-88,945,480,-102,474,275,-70,102,198,-49,60,421,-90,22,471,-94,21,666,10,1841,662,-6,1509,653,-6,1280,613,-10,1020,622,200,1473,477,208,1210,393,276,975,679,-210,1471,754,-229,1161,954,-235,992,629,66,929,838,119,503,966,91,100,938,88,5,1127,117,124,1189,112,158,598,-86,941,498,-105,473,280,-71,107,201,-51,68,423,-91,21,471,-94,21,692,17,1838,689,-1,1506,680,-2,1276,640,-8,1017,647,204,1470,502,209,1206,415,279,973,706,-205,1469,780,-227,1159,980,-235,990,655,69,926,868,117,501,973,87,90,940,78,-2,1135,112,103,1200,108,133,625,-84,938,519,-108,471,286,-73,112,205,-54,77,423,-93,21,471,-94,21,718,24,1836,716,4,1504,707,2,1274,668,-5,1015,672,209,1466,530,212,1201,440,281,969,735,-201,1468,805,-225,1158,1004,-234,988,682,71,926,896,115,501,972,81,79,931,71,-7,1136,102,78,1204,98,101,655,-80,935,542,-110,469,293,-75,119,210,-58,87,424,-94,19,472,-94,21,744,30,1834,743,9,1503,736,5,1273,697,-4,1014,698,213,1464,559,215,1196,468,284,965,764,-196,1467,829,-223,1157,1025,-234,984,712,72,926,921,115,499,974,76,72,927,67,-8,1138,89,61,1208,82,79,683,-80,933,570,-112,466,303,-77,126,218,-61,102,425,-94,18,471,-95,21,771,37,1833,771,15,1502,766,9,1272,728,-2,1014,725,219,1461,590,218,1192,499,286,960,792,-189,1468,851,-221,1156,1044,-234,980,742,74,926,941,114,494,988,76,70,932,68,-3,1147,79,49,1218,71,61,715,-78,931,602,-115,461,317,-79,135,230,-63,119,428,-93,17,473,-95,21,798,45,1834,799,21,1502,796,12,1273,760,0,1014,754,224,1459,622,222,1187,535,289,954,819,-183,1469,873,-218,1157,1060,-234,975,772,77,927,964,113,493,998,77,68,934,68,1,1156,80,34,1228,71,37,747,-77,930,641,-119,455,336,-79,147,249,-63,141,432,-94,17,476,-96,19,826,52,1836,827,26,1503,825,15,1274,789,2,1014,784,229,1457,656,226,1183,574,291,947,846,-178,1473,893,-215,1159,1074,-234,970,801,79,929,991,113,494,1001,77,68,935,68,2,1157,81,30,1228,72,32,777,-75,930,686,-124,448,361,-79,160,276,-63,169,438,-94,19,481,-97,16,852,59,1837,855,32,1505,853,18,1276,816,4,1017,814,234,1455,692,230,1179,617,294,941,874,-174,1477,912,-212,1163,1085,-234,965,826,80,933,1015,115,496,1002,78,68,935,68,2,1158,81,29,1229,71,30,805,-73,930,734,-129,442,391,-78,177,310,-61,200,448,-95,25,490,-99,12,879,65,1838,883,37,1507,880,21,1279,842,6,1019,845,239,1453,728,234,1174,662,296,933,900,-170,1481,929,-210,1166,1093,-234,961,852,82,936,1033,120,497,1003,79,68,935,69,2,1159,82,28,1229,72,28,832,-71,931,786,-132,437,426,-78,198,353,-60,233,467,-95,36,501,-98,9,907,72,1840,910,40,1509,906,22,1282,868,7,1021,876,242,1452,765,238,1170,712,299,925,926,-166,1486,945,-208,1170,1099,-234,958,876,83,941,1046,127,497,1003,80,68,936,69,3,1159,82,27,1230,72,28,861,-68,931,838,-133,434,470,-78,219,405,-59,262,492,-98,51,515,-102,6,934,78,1842,937,44,1511,930,23,1285,893,8,1023,906,245,1451,803,242,1166,764,301,918,951,-163,1491,959,-207,1174,1103,-234,954,899,84,944,1057,132,496,1004,81,68,936,69,4,1159,82,27,1230,72,26,886,-68,933,892,-133,434,517,-77,236,456,-56,284,528,-100,67,544,-105,17,961,82,1844,962,46,1513,955,23,1288,917,9,1026,934,247,1451,841,246,1163,817,303,913,975,-161,1495,973,-207,1179,1106,-234,952,923,86,948,1066,135,495,1005,81,68,936,69,4,1160,83,26,1230,72,26,911,-68,935,946,-133,437,562,-75,253,499,-52,298,576,-101,84,595,-109,34,989,85,1847,987,48,1517,980,23,1291,940,10,1029,962,249,1452,879,249,1160,872,304,908,997,-160,1499,985,-207,1184,1106,-235,951,946,87,951,1074,135,494,1005,82,68,936,69,5,1160,83,26,1230,72,25,935,-66,937,1000,-132,442,611,-73,266,545,-52,307,632,-101,97,653,-108,49,1017,87,1851,1011,49,1520,1003,24,1295,963,12,1032,989,250,1454,917,252,1158,928,305,906,1019,-159,1504,997,-206,1188,1106,-236,950,969,89,954,1082,135,494,1006,82,69,936,69,5,1160,83,26,1231,72,25,958,-64,941,1053,-131,450,664,-72,273,596,-52,312,691,-99,105,714,-105,58,1044,89,1855,1035,50,1524,1027,25,1299,987,13,1037,1015,250,1457,957,254,1156,985,306,906,1040,-159,1508,1008,-206,1194,1105,-237,950,991,90,958,1088,136,494,1008,82,70,936,69,6,1160,82,25,1231,73,24,982,-63,946,1105,-130,459,720,-72,276,648,-55,312,753,-95,109,779,-100,63,1070,90,1858,1058,50,1528,1051,25,1303,1010,14,1041,1040,250,1460,997,255,1156,1042,305,908,1062,-159,1512,1017,-206,1199,1104,-239,951,1013,91,962,1094,136,495,1009,82,72,937,69,8,1160,83,25,1231,72,24,1006,-62,951,1155,-129,469,775,-72,274,699,-57,306,820,-92,110,848,-95,66,1096,89,1861,1081,50,1531,1074,25,1306,1033,14,1045,1064,250,1463,1038,256,1157,1099,305,912,1085,-159,1515,1028,-206,1205,1101,-240,952,1034,89,965,1100,136,496,1010,81,74,937,68,9,1161,82,25,1231,72,23,1031,-61,955,1205,-127,480,834,-71,268,753,-59,295,889,-88,109,921,-91,67,1120,88,1864,1105,49,1534,1097,25,1309,1056,14,1048,1087,249,1467,1078,256,1159,1156,303,919,1108,-160,1518,1039,-206,1211,1099,-242,954,1056,90,967,1107,134,497,1011,80,76,938,67,11,1161,82,24,1232,72,23,1055,-61,959,1252,-124,491,892,-70,258,808,-61,278,960,-87,105,996,-88,66,1145,86,1866,1128,49,1535,1120,25,1311,1078,15,1050,1111,249,1470,1118,255,1161,1212,302,927,1131,-160,1520,1050,-206,1216,1096,-245,957,1078,90,969,1115,131,497,1013,79,79,939,66,14,1161,82,24,1232,71,21,1079,-61,961,1296,-120,502,952,-69,243,865,-61,257,1033,-86,99,1073,-85,65,1170,83,1867,1151,48,1537,1143,25,1313,1101,15,1051,1136,248,1472,1158,254,1163,1268,299,936,1154,-161,1521,1063,-206,1220,1095,-247,958,1100,91,969,1123,128,498,1015,78,81,940,64,17,1163,81,23,1233,71,20,1102,-60,963,1338,-117,511,1012,-70,231,926,-61,232,1110,-86,92,1151,-86,61,1195,81,1867,1174,47,1537,1166,25,1313,1124,16,1051,1160,247,1473,1197,254,1164,1322,296,946,1178,-163,1521,1077,-206,1223,1094,-250,960,1122,91,969,1131,126,498,1017,77,84,941,63,21,1163,80,23,1233,71,19,1125,-60,963,1377,-113,520,1075,-71,211,989,-61,203,1187,-89,85,1232,-88,57,1220,78,1867,1198,45,1536,1189,24,1312,1146,16,1051,1185,246,1473,1235,253,1167,1375,291,956,1201,-164,1520,1092,-206,1225,1094,-253,962,1144,91,969,1139,125,498,1019,76,86,942,63,25,1164,80,23,1234,71,19,1148,-60,963,1412,-110,526,1141,-71,190,1055,-62,173,1266,-91,77,1313,-91,54,1244,75,1866,1222,43,1535,1213,23,1311,1169,16,1050,1211,244,1473,1272,252,1168,1427,287,967,1225,-166,1519,1108,-206,1226,1096,-257,964,1166,91,968,1148,125,499,1021,76,89,943,62,29,1164,80,22,1234,71,18,1172,-60,962,1444,-107,530,1209,-72,168,1126,-63,140,1346,-94,70,1396,-95,53,1269,72,1865,1246,41,1534,1236,22,1309,1192,15,1048,1237,242,1472,1309,251,1170,1476,281,979,1248,-168,1516,1126,-206,1226,1099,-260,965,1189,91,966,1156,125,500,1023,76,92,944,62,33,1165,80,23,1234,71,18,1196,-60,959,1472,-105,531,1279,-73,146,1200,-65,108,1426,-96,64,1478,-99,54,1294,69,1863,1270,39,1532,1260,20,1307,1216,15,1046,1264,240,1472,1344,250,1172,1524,276,991,1272,-170,1514,1145,-206,1225,1104,-263,966,1212,90,965,1164,125,500,1025,76,95,946,62,37,1166,80,22,1234,71,18,1220,-61,957,1496,-104,529,1351,-75,125,1277,-67,77,1507,-101,61,1559,-102,58,1319,65,1860,1295,37,1529,1284,18,1305,1241,15,1043,1291,237,1471,1378,249,1173,1568,270,1004,1296,-173,1511,1165,-206,1223,1112,-267,967,1237,92,963,1173,125,501,1027,76,98,947,62,41,1166,80,22,1234,71,18,1246,-61,954,1516,-103,523,1424,-77,105,1357,-72,49,1588,-104,62,1639,-104,65,1345,61,1857,1321,34,1526,1309,17,1302,1266,15,1041,1318,234,1470,1411,248,1174,1610,264,1015,1320,-176,1507,1187,-206,1220,1122,-271,967,1261,91,961,1184,126,501,1030,76,100,949,62,46,1167,81,21,1235,71,18,1272,-61,951,1534,-102,515,1498,-81,92,1437,-77,28,1665,-107,68,1716,-108,76,1370,55,1854,1346,30,1522,1334,15,1298,1292,14,1037,1346,231,1468,1444,247,1175,1648,259,1024,1345,-179,1503,1209,-207,1217,1135,-275,966,1286,90,958,1196,127,501,1033,77,104,950,62,50,1167,80,21,1235,71,18,1299,-62,946,1550,-98,505,1565,-84,84,1511,-81,13,1734,-109,79,1784,-110,93,1395,50,1850,1372,26,1518,1360,13,1294,1320,12,1033,1374,227,1466,1475,246,1175,1685,254,1032,1370,-182,1498,1232,-208,1212,1150,-278,965,1312,89,954,1211,127,500,1036,77,107,953,63,56,1168,80,20,1235,71,17,1327,-64,942,1566,-95,496,1625,-86,81,1579,-85,5,1794,-111,93,1843,-111,112,1420,43,1846,1398,22,1514,1386,10,1290,1347,11,1028,1403,223,1464,1505,245,1174,1719,249,1037,1395,-187,1493,1256,-210,1207,1168,-280,962,1338,87,951,1228,127,499,1040,77,111,955,63,62,1169,81,19,1235,72,17,1356,-66,936,1581,-93,488,1676,-88,82,1634,-85,3,1843,-112,106,1891,-113,127,1446,37,1842,1425,17,1510,1413,7,1285,1375,9,1024,1430,218,1462,1535,244,1173,1750,245,1040,1420,-191,1487,1282,-213,1202,1189,-283,958,1366,85,946,1247,129,497,1046,78,116,959,64,70,1170,81,18,1235,72,18,1384,-68,932,1602,-92,484,1708,-86,79,1672,-80,-2,1875,-112,111,1921,-114,135,1472,30,1839,1452,12,1506,1441,4,1281,1403,6,1020,1458,213,1460,1563,243,1173,1779,242,1041,1446,-196,1481,1307,-216,1196,1214,-285,953,1395,83,942,1269,131,496,1053,78,121,964,66,79,1171,81,17,1235,72,18,1411,-71,927,1631,-92,481,1724,-84,72,1683,-75,-4,1890,-110,100,1937,-113,123,1498,22,1836,1480,6,1503,1470,1,1277,1432,4,1016,1486,208,1458,1590,242,1171,1805,240,1039,1472,-201,1475,1334,-220,1190,1242,-287,946,1424,81,938,1295,133,493,1062,80,127,970,68,89,1172,80,16,1236,72,17,1440,-72,923,1660,-92,477,1732,-81,67,1682,-72,-4,1899,-105,76,1950,-106,92,1525,14,1834,1508,0,1500,1498,-4,1275,1462,3,1012,1515,203,1458,1614,241,1170,1829,239,1036,1498,-207,1471,1362,-223,1184,1272,-288,939,1455,80,933,1326,135,488,1073,82,133,978,71,101,1173,80,16,1237,73,16,1470,-74,921,1685,-92,476,1741,-81,65,1684,-71,-3,1908,-99,57,1960,-100,68,1552,5,1832,1535,-6,1498,1528,-8,1273,1493,1,1010,1543,198,1457,1637,239,1169,1849,239,1030,1524,-213,1466,1392,-226,1179,1307,-289,931,1487,78,930,1363,138,482,1087,84,141,990,73,117,1175,80,16,1239,73,15,1499,-75,920,1708,-93,471,1750,-80,63,1689,-70,1,1917,-95,42,1970,-97,49,1579,-3,1832,1563,-12,1498,1558,-12,1272,1524,-1,1009,1571,192,1457,1659,238,1168,1866,239,1022,1551,-218,1463,1423,-230,1173,1344,-290,923,1518,75,928,1406,142,473,1108,85,150,1009,75,138,1180,80,17,1242,73,13,1529,-78,920,1732,-94,468,1754,-79,63,1691,-69,2,1922,-96,32,1974,-97,37];
var MO_G = [3,-5,45,183,-84,0,-4,-12,173,209,-48,0,-33,-11,351,226,-54,0,-87,5,598,244,-60,0,-102,-7,722,252,-58,0,-116,7,808,262,-59,0,-120,22,846,273,-63,0,-117,46,860,284,-68,0,-106,49,863,295,-72,0,-92,42,838,304,-76,0,-78,36,807,313,-76,0,-66,27,750,322,-78,0,-53,22,686,332,-80,0,-40,22,627,341,-83,0,-30,20,583,351,-85,0,-22,18,546,357,-85,0,-14,17,525,364,-85,0,-8,14,520,369,-84,0,-2,11,520,372,-83,0,4,11,530,376,-80,0,9,13,541,380,-78,0,13,11,567,383,-76,0,21,9,604,386,-73,0,33,9,640,388,-72,0,49,11,688,389,-72,0,66,17,747,391,-72,0,83,22,798,391,-73,0,101,26,826,393,-73,0,118,27,834,394,-73,0,134,29,817,394,-73,0,156,32,757,395,-74,0,180,32,653,397,-74,0,149,26,496,402,-75,0,105,11,314,413,-76,0,45,2,172,433,-73,0,22,5,75,449,-73,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var MO_IX = (function () { var o = {}; MO_J.forEach(function (n, i) { o[n] = i; }); return o; })();
/* joint n at phase p (0..1) of the stride, in metres */
function mo(n, p) {
  var i = MO_IX[n], f = p * (MO_N - 1), a = Math.floor(f), t = f - a, b = Math.min(MO_N - 1, a + 1);
  var ia = (a * MO_J.length + i) * 3, ib = (b * MO_J.length + i) * 3;
  return [(MO_P[ia] + (MO_P[ib] - MO_P[ia]) * t) / 1000,
          (MO_P[ia + 1] + (MO_P[ib + 1] - MO_P[ia + 1]) * t) / 1000,
          (MO_P[ia + 2] + (MO_P[ib + 2] - MO_P[ia + 2]) * t) / 1000];
}
/* the right-foot ground reaction force at phase p: {F:[x,y,z] N, C:[x,y,z] m, on} */
function moG(p) {
  var f = p * (MO_N - 1), a = Math.floor(f), t = f - a, b = Math.min(MO_N - 1, a + 1);
  var ia = a * 6, ib = b * 6, i, F = [], Cc = [];
  if (MO_G[ia + 2] === 0 || MO_G[ib + 2] === 0) t = MO_G[ia + 2] === 0 ? 1 : 0;
  for (i = 0; i < 3; i++) F.push(MO_G[ia + i] + (MO_G[ib + i] - MO_G[ia + i]) * t);
  for (i = 3; i < 6; i++) Cc.push((MO_G[ia + i] + (MO_G[ib + i] - MO_G[ia + i]) * t) / 1000);
  return { F: F, C: Cc, on: F[2] > 25 };
}
/* the sagittal ankle moment the plantarflexors must be producing, straight from
   the measured force and the measured ankle position: M = (COP - ankle) x F */
function moAnkleM(p) {
  var g = moG(p); if (!g.on) return 0;
  var a = mo('ankR', p);
  var rx = g.C[0] - a[0], rz = g.C[2] - a[2];
  return -(rz * g.F[0] - rx * g.F[2]);
}

/* a tiny isometric projector: body coordinates in, canvas pixels out */
function view3(az, tilt, S, cx, cy) {
  var ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt);
  return function (x, y, z) {
    var u = x * ca - y * sa, v = x * sa + y * ca;
    return { x: cx + u * S, y: cy + (v * st - z * ct) * S, d: v };
  };
}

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

/* the whole-body centre of mass, from the segments (Dempster) */
function com46(t) {
  var o = [0, 0, 0]; function add(m, a, b, u) { var p = s46(a, t), q = s46(b, t); for (var i = 0; i < 3; i++) o[i] += m * (p[i] + (q[i] - p[i]) * u); }
  add(.081, 'neck', 'head', .5); add(.497, 'neck', 'pelvis', .5); ['L', 'R'].forEach(function (s) { add(.028, 'sh' + s, 'el' + s, .436); add(.022, 'el' + s, 'wr' + s, .68); add(.1, 'hip' + s, 'knee' + s, .433); add(.0465, 'knee' + s, 'ank' + s, .433); add(.0145, 'heel' + s, 'toe' + s, .5); });
  return o;
}

/* ---------------- sport balls, drawn as themselves ----------------
   The drop-test figure names a specific ball, so it should look like that
   ball: a basketball has its seams, a tennis ball its curve, a golf ball its
   dimples. Rotation is carried through so a bouncing ball visibly spins. */
function sportBall(c, x, y, r, kind, spin) {
  spin = spin || 0;
  c.save();
  c.translate(x, y); c.rotate(spin);
  var body = { basket: '#d1752b', tennis: '#d8e63c', golf: '#f4f4f0',
               squash: '#2b2b30', baseb: '#f6f2e8' }[kind] || '#888';
  var line = { basket: '#4a2a12', tennis: '#ffffff', golf: '#b9b9ad',
               squash: '#6a6a72', baseb: '#c3362f' }[kind] || '#444';
  var g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, body); g.addColorStop(1, body);
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
  c.strokeStyle = line; c.lineWidth = Math.max(1, r * 0.075); c.lineCap = 'round';
  if (kind === 'basket') {
    c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
    c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke();
    c.beginPath(); c.ellipse(-r * 0.98, 0, r * 0.62, r, 0, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(r * 0.98, 0, r * 0.62, r, 0, 0, 7); c.stroke();
  } else if (kind === 'tennis') {
    c.beginPath(); c.ellipse(-r * 1.05, 0, r * 0.72, r * 1.02, 0, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(r * 1.05, 0, r * 0.72, r * 1.02, 0, 0, 7); c.stroke();
  } else if (kind === 'golf') {
    c.fillStyle = line; c.globalAlpha = 0.55;
    for (var i = -3; i <= 3; i++) {
      for (var j = -3; j <= 3; j++) {
        var dx = i * r * 0.30 + (j % 2 ? r * 0.15 : 0), dy = j * r * 0.28;
        if (dx * dx + dy * dy > r * r * 0.82) continue;
        c.beginPath(); c.arc(dx, dy, r * 0.085, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
  } else if (kind === 'squash') {
    c.fillStyle = '#e8c93a';
    c.beginPath(); c.arc(r * 0.30, -r * 0.24, r * 0.16, 0, 7); c.fill();
  } else if (kind === 'baseb') {
    c.lineWidth = Math.max(1, r * 0.055);
    [-1, 1].forEach(function (s) {
      c.beginPath();
      c.ellipse(s * r * 1.02, 0, r * 0.62, r * 0.98, 0, 0, 7);
      c.stroke();
      for (var k = -3; k <= 3; k++) {
        var yy = k * r * 0.22, xx = s * (r * 0.40 + Math.abs(yy) * 0.18);
        c.beginPath(); c.moveTo(xx - s * r * 0.10, yy - r * 0.05);
        c.lineTo(xx + s * r * 0.10, yy + r * 0.05); c.stroke();
      }
    });
  }
  c.restore();
  c.strokeStyle = 'rgba(0,0,0,.30)'; c.lineWidth = Math.max(1, r * 0.06);
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
  c.restore();
}


/* ============================================================
   KINETICS, KINEMATICS AND HUMAN MOVEMENT, one after the other in a ring
   ============================================================ */
D.register('ring', function (node) {
  var b = fig(node, 330, 330, 330, 330, false), ax = b.ax;
  function draw() {
    var c = ax.c, K = C(), cx = 165, cy = 168, R = 118, w = 54, T = [['Human', 'Movement', -30, K.BLUE], ['Kinematics', '', 90, K.GRN], ['Kinetics', '', 210, K.ORG]]; ax.clear();
    T.forEach(function (t) {
      var a0 = (t[2] - 55) * Math.PI / 180, a1 = (t[2] + 49) * Math.PI / 180, tip = a1 + .27; c.fillStyle = t[3]; c.beginPath(); c.arc(cx, cy, R + w / 2, a0, a1);
      c.lineTo(cx + (R + w / 2 + 13) * Math.cos(a1), cy + (R + w / 2 + 13) * Math.sin(a1)); c.lineTo(cx + R * Math.cos(tip), cy + R * Math.sin(tip)); c.lineTo(cx + (R - w / 2 - 13) * Math.cos(a1), cy + (R - w / 2 - 13) * Math.sin(a1));
      c.arc(cx, cy, R - w / 2, a1, a0, true); c.closePath(); c.fill();
      var m = t[2] - 3, flip = m > 0 && m < 180; [t[0], t[1]].forEach(function (s, i) {
        if (!s) return; var r = t[1] ? R + (i ? -11 : 10) : R + (flip ? 1 : 0), sz = 18, tot = wtext(c, s, sz), a = m * Math.PI / 180 + (flip ? 1 : -1) * tot / 2 / r;
        for (var k = 0; k < s.length; k++) { var cw = wtext(c, s[k], sz); a += (flip ? -1 : 1) * cw / 2 / r; c.save(); c.translate(cx + r * Math.cos(a), cy + r * Math.sin(a)); c.rotate(a + (flip ? -1 : 1) * Math.PI / 2); label(c, s[k], 0, 0, { color: light() ? '#fff' : '#0f1a2c', size: sz, align: 'center' }); c.restore(); a += (flip ? -1 : 1) * cw / 2 / r; }
      });
    });
  }
  node._draw = draw; draw();
});


/* ============================================================
   STATIC EQUILIBRIUM: three sums, one for each axis
   The weight and the ground contact force are on one line through the centre
   of mass; otherwise the person would turn.
   ============================================================ */
D.register('equilibrium', function (node) {
  var b = fig(node, 660, 540, 430, 440), ax = b.ax, m = 70, mode = 0;
  function draw() {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, S = p ? 168 : 205, gx = p ? 128 : 205, gy = p ? 352 : 440, P = view3(-1.12, .10, S, gx, gy), Wt = m * G, A = S * .44; ax.clear();
    c.save(); var R = 1500, g = c.createRadialGradient(gx, gy + R, R * .9, gx, gy + R, R); g.addColorStop(0, light() ? '#bcd3ea' : '#1c3557'); g.addColorStop(1, light() ? '#dfeaf5' : '#2a4a72'); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.fillStyle = g; c.beginPath(); c.arc(gx, gy + 6 + R, R, 0, 7); c.fill(); c.strokeStyle = K.BLUE; c.lineWidth = 2.4; c.stroke(); c.restore();
    label(c, 'the Earth', gx, gy + 48, { color: K.MUT, size: 16, align: 'center' });
    var cm = com46(0), q = P(cm[0], cm[1], cm[2]), f = P(cm[0], cm[1], 0); var G3 = bodyP(c, 'stand', 0, P, cm[0] - .03, cm[1], 1.0, { who: 'mateo', alpha: .92 }); if (!G3) person3(c, function (n) { var v = s46(n, 0), r = P(v[0], v[1], v[2]); return [r.x, r.y, r.d]; }, S, { alpha: .8 }); else if (G3.B) { q = { x: G3.com[0], y: G3.com[1] }; f = { x: q.x, y: f.y }; }
    arrow(c, q.x, q.y, q.x, q.y + A, { color: K.ACC, width: 6.5 }); arrow(c, f.x, f.y, f.x, f.y - A, { color: K.BLUE, width: 6.5 });
    c.fillStyle = '#fff'; c.strokeStyle = K.ACC; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, 6.5, 0, 7); c.fill(); c.stroke();
    var lx = gx - (p ? 38 : 52); label(c, 'gravity', lx, q.y + A * .42, { color: K.ACC, size: 16, align: 'right' }); label(c, fmt(Wt, 0) + ' N', lx, q.y + A * .42 + 20, { color: K.ACC, size: 16, align: 'right' });
    label(c, 'ground', lx, f.y - A * .62 - 10, { color: K.BLUE, size: 16, align: 'right' }); label(c, fmt(Wt, 0) + ' N', lx, f.y - A * .62 + 10, { color: K.BLUE, size: 16, align: 'right' });
    var L = .52; if (mode) { var e = mode === 1 ? P(cm[0], cm[1] + L, cm[2]) : P(cm[0] + L * 2.3, cm[1], cm[2]); arrow(c, q.x, q.y, e.x, e.y, { color: K.VIO, width: 6.5 }); label(c, 'push 100 N', e.x + (mode === 1 ? 6 : -4), e.y - 20, { color: K.VIO, size: 16, align: 'left', plate: true }); }
    /* the three axes */
    var ox = p ? 46 : 56, oy = p ? 62 : 92, V = view3(-1.12, .34, 46, ox, oy), o = V(0, 0, 0); [['x', V(0, 1, 0), 13, 4], ['y', V(1, 0, 0), 11, -8], ['z', V(0, 0, 1), 0, -12]].forEach(function (a) { arrow(c, o.x, o.y, a[1].x, a[1].y, { color: K.MUT, width: 3 }); label(c, a[0], a[1].x + a[2], a[1].y + a[3], { color: K.MUT, size: 17, align: 'center' }); });
    /* the sums */
    var F = [mode === 1 ? 100 : 0, mode === 2 ? 100 : 0, 0], sx = p ? 222 : 410, sy = p ? 90 : 150, lh = p ? 46 : 54;
    ['x', 'y', 'z'].forEach(function (a, i) { var ok = !F[i], col = ok ? K.GRN : K.ACC; sub(c, ['ΣF', a, ' = ' + F[i] + ' N'], sx + 34, sy + i * lh, { color: col, size: p ? 21 : 25 }); label(c, ok ? '✓' : '✗', sx, sy + i * lh, { color: col, size: p ? 22 : 27 }); });
    var ty = sy + 3 * lh + 8; label(c, mode ? 'not in equilibrium' : 'static equilibrium', sx, ty, { color: mode ? K.ACC : K.GRN, size: p ? 18 : 22 }); label(c, mode ? 'it accelerates' : 'at rest, no motion', sx, ty + 27, { color: K.MUT, size: p ? 16 : 18 }); if (mode) label(c, 'along ' + ' xy'[mode], sx, ty + 51, { color: K.MUT, size: p ? 16 : 18 });
  }
  seg(ctlRow(b.ctl), [[0, 'no push'], [1, 'push along x'], [2, 'push along y']], mode, function (v) { mode = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   DYNAMIC EQUILIBRIUM: a cyclist, two forces and the velocity
   ============================================================ */
function cyclist(c, x, gy, S, cr, wh, o) {
  o = o || {}; var B = bodyCols(), K = C(), dir = o.dir || 1, X = function (u) { return x + dir * (u - .5) * S; }, Y = function (v) { return gy - v * S; }, pt = function (a) { return [X(a[0]), Y(a[1])]; };
  function wheel(u) { c.save(); c.strokeStyle = light() ? '#2f3642' : '#aab7c8'; c.lineWidth = .036 * S; c.beginPath(); c.arc(X(u), Y(.34), .32 * S, 0, 7); c.stroke(); c.lineWidth = 1; c.globalAlpha = .55; for (var i = 0; i < 8; i++) { var a = dir * wh + i * Math.PI / 4; c.beginPath(); c.moveTo(X(u), Y(.34)); c.lineTo(X(u) + Math.cos(a) * .31 * S, Y(.34) + Math.sin(a) * .31 * S); c.stroke(); } c.restore(); }
  var bb = [.42, .29], hip = [.25, .97], sh = [.70, 1.33], hand = [.90, 1.0], r = .165;
  function leg(ph, far) { var a = -cr + ph, pd = [bb[0] + r * Math.cos(a), bb[1] + r * Math.sin(a)], an = [pd[0] - .07, pd[1] + .09], dx = an[0] - hip[0], dy = an[1] - hip[1], d = Math.min(.859, Math.hypot(dx, dy)), t = Math.acos(d / 2 / .43), q = Math.atan2(dy, dx) + t, kn = [hip[0] + .43 * Math.cos(q), hip[1] + .43 * Math.sin(q)];
    limb(c, pt(bb), pt(pd), .028 * S, far ? '#7b8794' : '#4b5563'); limb(c, pt([pd[0] - .10, pd[1] + .03]), pt([pd[0] + .09, pd[1] + .02]), .06 * S, B.shoe); limb(c, pt(kn), pt(an), .085 * S, far ? B.skin2 : B.skin); limb(c, pt(hip), pt(kn), .13 * S, far ? B.leg2 : B.leg); }
  var fr = o.color || BA, D3 = window.P3 && P3.body, W3 = o.who || 'raven'; c.save(); wheel(0); wheel(1); if (!D3) leg(Math.PI, true); else { var pq = [bb[0] - r * Math.cos(-cr), bb[1] - r * Math.sin(-cr)]; limb(c, pt(bb), pt(pq), .028 * S, '#7b8794'); limb(c, pt([pq[0] - .05, pq[1]]), pt([pq[0] + .05, pq[1]]), .03 * S, '#7b8794'); }
  [[[0, .34], bb], [bb, [.29, .84]], [[0, .34], [.31, .76]], [[.31, .76], [.84, .84]], [bb, [.86, .78]], [[1, .34], [.86, .78]], [[.86, .78], [.83, .92]], [[.83, .92], [.93, .98]]].forEach(function (l) { limb(c, pt(l[0]), pt(l[1]), .034 * S, fr); }); limb(c, pt([.20, .86]), pt([.38, .87]), .05 * S, '#2f3642');
  if (D3) {
    var G3 = rider3(c, W3, pt, S, dir, [.27, .985], bb, r, [.915, 1.0], cr, { lean: .74, shirt: o.shirt }), pn = [bb[0] + r * Math.cos(-cr), bb[1] + r * Math.sin(-cr)]; limb(c, pt(bb), pt(pn), .028 * S, '#4b5563'); limb(c, pt([pn[0] - .05, pn[1]]), pt([pn[0] + .05, pn[1]]), .03 * S, '#4b5563');
    if (G3 && G3.B) { var hd = G3('head'), tp = G3('top'), hx = (tp[0] - hd[0]), hy = tp[1] - hd[1], hl = Math.hypot(hx, hy) || 1, an_ = Math.atan2(hy, hx) + Math.PI / 2; c.save(); c.translate(hd[0] + hx / hl * .035 * S, hd[1] + hy / hl * .035 * S); c.rotate(an_ - dir * .10); c.fillStyle = fr; c.beginPath(); c.ellipse(0, 0, .135 * S, .115 * S, 0, Math.PI, 2 * Math.PI); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .014 * S; [-.05, .02, .09].forEach(function (z) { c.beginPath(); c.moveTo(-dir * (z - .03) * S, -.02 * S); c.lineTo(-dir * (z + .02) * S, -.075 * S); c.stroke(); }); c.restore(); }
    c.restore(); return;
  }
  limb(c, pt([.72, 1.22]), pt([.80, 1.05]), .075 * S, B.skin); limb(c, pt([.80, 1.05]), pt(hand), .06 * S, B.skin); leg(0, false);
  limb(c, pt([.28, 1.03]), pt([.66, 1.28]), .19 * S, B.shirt); limb(c, pt(sh), pt([.80, 1.05]), .08 * S, B.shirt2); limb(c, pt([.78, 1.05]), pt(hand), .06 * S, B.skin);
  limb(c, pt([.72, 1.38]), pt([.79, 1.46]), .09 * S, B.skin); c.fillStyle = B.skin; c.beginPath(); c.arc(X(.83), Y(1.51), .098 * S, 0, 7); c.fill(); c.fillStyle = fr; c.beginPath(); c.arc(X(.82), Y(1.535), .115 * S, dir > 0 ? Math.PI * .95 : Math.PI * 1.1, dir > 0 ? Math.PI * 1.9 : Math.PI * 2.05); c.closePath(); c.fill(); c.restore();
}
D.register('dyneq', function (node) {
  var b = fig(node, 660, 500, 430, 560), ax = b.ax, m = 80, R = 60, F = 60, v = 6, t = 12, s = 3.2, cr = .6, wh = 0, tr = [], raf, last = 0, i;
  function reset() { v = 6; t = 12; s = 3.2; cr = .6; wh = 0; tr = []; for (i = 0; i <= 120; i++) tr.push([i / 10, 6]); }
  function draw() {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, net = F - R, ok = Math.abs(net) < .5, S = p ? 92 : 116, x = p ? 212 : 330, gy = p ? 236 : 246, y = gy - 1.13 * S; ax.clear();
    sub(c, ['ΣF', '', ' = ' + F + ' N − ' + R + ' N = ' + d0(net) + ' N'], p ? 8 : 14, 18, { color: ok ? K.GRN : K.ACC, size: p ? 17 : 20 }); label(c, ok ? 'dynamic equilibrium' : 'not in equilibrium', p ? 8 : W - 10, p ? 44 : 18, { color: ok ? K.GRN : K.ACC, size: p ? 17 : 20, align: p ? 'left' : 'right' });
    floorline(c, 0, W, gy + 2, K); for (i = -8; i < 12; i++) { var mx = x + (i * 1.5 - s % 1.5) * S * .8; c.fillStyle = K.MUT; c.fillRect(mx, gy + 15, 5, 9); }
    cyclist(c, x, gy, S, cr, wh); var k = (p ? .95 : 1.5); arrow(c, x + .50 * S, y, x + .50 * S + F * k, y, { color: K.GRN, width: 7 }); arrow(c, x - .42 * S, y, x - .42 * S - R * k, y, { color: K.ACC, width: 7 });
    label(c, 'drive ' + F + ' N', x + .50 * S + 4, y - 20, { color: K.GRN, size: p ? 15 : 17 }); label(c, 'resistance ' + R + ' N', x - .42 * S - 4, y - 20, { color: K.ACC, size: p ? 15 : 17, align: 'right' });
    part(ax, 50, p ? 308 : 304, W - 14, H - 50, Math.max(0, t - 12), Math.max(12, t), 0, 12.5); ax.frame({ grid: true, xticks: [], yticks: [0, 4, 8, 12], xlabel: 'Time (s)', yfmt: d0 }); label(c, 'velocity (m/s)', 56, p ? 298 : 294, { color: K.BLUE, size: 16 });
    ax.poly(tr, { color: K.BLUE, width: 4 }); var e = tr[tr.length - 1]; ax.dots([e], { color: K.BLUE, r: 6 }); label(c, fmt(v, 1) + ' m/s', ax.X(e[0]) - 10, ax.Y(e[1]) - 18, { color: K.BLUE, size: 17, align: 'right' });
  }
  var sl = slider(b.ctl, 'Drive force', 30, 90, 1, F, function (q) { return fmt(q, 0) + ' N'; }, function (q) { F = q; if (!last) draw(); });
  function loop(ts) { if (last) { var dt = Math.min(.05, (ts - last) / 1000); v += (F - R) / m * dt; if (v > 11.8 || v < .6) { v = Math.max(.6, Math.min(11.8, v)); F = R; sl.quiet(R); } t += dt; s += v * dt; wh += v * dt / .34; cr += v * dt / .34 / 2.6; tr.push([t, v]); while (tr[1][0] < t - 12) tr.shift(); } last = ts; draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); last = 0; if (!still()) raf = requestAnimationFrame(loop); };
  node._stop = function () { cancelAnimationFrame(raf); last = 0; F = R; sl.quiet(R); reset(); draw(); };
  reset(); node._draw = draw; draw();
});


/* ============================================================
   MOMENTUM: P = mv, an arrow for each of them
   ============================================================ */
D.register('momentum', function (node) {
  var b = fig(node, 660, 470, 430, 520), ax = b.ax, A = { m: 110, v: 7, n: 'football player' }, B = { m: 78, v: 12, n: 'cyclist' };
  function draw() {
    var c = ax.c, K = C(), W = b.W, p = b.port, x0 = W / 2, k = (W / 2 - 14) / 1000, h = b.H / 2; ax.clear();
    [[A, K.BLUE], [B, K.ORG]].forEach(function (q, i) {
      var o = q[0], y0 = i * h, P = o.m * o.v, gy = y0 + (p ? 172 : 146), d = o.v < 0 ? -1 : 1; if (i) line(c, [[0, y0 + 2], [W, y0 + 2]], K.GRID, 2);
      label(c, o.n, 4, y0 + 22, { color: q[1], size: p ? 17 : 20 }); label(c, o.m + ' kg × ' + num(o.v, 1) + ' m/s = ' + d0(P) + ' kg·m/s', p ? 4 : W - 4, y0 + (p ? 46 : 22), { color: q[1], size: p ? 17 : 20, align: p ? 'left' : 'right' });
      var S = p ? 58 : 62; shadow(c, x0, gy + 2, S * .5); if (i) cyclist(c, x0, gy, S, .7, .3, { dir: d, color: BB, who: 'kenji' }); else if (window.P3 && P3.body) guy(c, Math.abs(o.v) < .25 ? 'stand' : 'run', .30, x0, gy, S * 1.08, { flip: d < 0, who: 'samuel', shirt: 'blue' }); else { var pv = mo('pelvis', .30); person3(c, function (n) { var j = mo(n, .30); return [x0 + d * (j[0] - pv[0]) * S, gy - j[2] * S, d * -j[1]]; }, S, { shirt: BA, fat: 1.25 }); }
      line(c, [[14, gy + 34], [W - 14, gy + 34]], K.GRID, 2); line(c, [[x0, gy + 14], [x0, gy + 54]], K.MUT, 2); if (Math.abs(P) > 4) arrow(c, x0, gy + 34, x0 + P * k, gy + 34, { color: q[1], width: 15 }); label(c, 'momentum', 4, gy + 64, { color: K.MUT, size: 15 }); label(c, '0', x0, gy + 66, { color: K.MUT, size: 15, align: 'center' });
    });
  }
  slider(b.ctl, 'Player’s velocity', -8, 8, .5, A.v, function (v) { return num(v, 1) + ' m/s'; }, function (v) { A.v = v; draw(); });
  slider(b.ctl, 'Cyclist’s velocity', -12, 12, .5, B.v, function (v) { return num(v, 1) + ' m/s'; }, function (v) { B.v = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   A COLLISION ON A STRAIGHT LINE, with the momentum under it
   data-ma, mb, va, vb, e   the case
   data-shape               block (default), ball, bowl, people
   data-reveal="0"          the velocities after the collision are still "?"
   data-ctl                 e | vb | cases: one slider, for the slides that ask for it
   ============================================================ */
function drawPin(c, x, gy, h, tilt) {
  var P = [[0, .07], [.05, .085], [.16, .135], [.30, .159], [.42, .142], [.55, .088], [.64, .062], [.70, .060], [.78, .074], [.88, .085], [.95, .070], [1, 0]];
  c.save(); c.translate(x, gy); if (tilt) c.rotate(tilt); function path() { c.beginPath(); c.moveTo(-P[0][1] * h, 0); for (var s = -1; s < 2; s += 2) { var a = s < 0 ? P : P.slice().reverse(); for (var i = s < 0 ? 1 : 0; i < a.length; i++) { var q = a[i], pr = a[Math.max(0, i - 1)], my = (pr[0] + q[0]) / 2; c.bezierCurveTo(s * pr[1] * h, -my * h, s * q[1] * h, -my * h, s * q[1] * h, -q[0] * h); } } c.closePath(); }
  path(); var g = c.createLinearGradient(-.16 * h, 0, .16 * h, 0); g.addColorStop(0, '#c9c4ba'); g.addColorStop(.35, '#ffffff'); g.addColorStop(.7, '#f1eee7'); g.addColorStop(1, '#b3ada1'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(40,40,40,.45)'; c.lineWidth = 1.4; c.stroke();
  c.save(); path(); c.clip(); c.fillStyle = '#c8252c'; c.fillRect(-h, -.735 * h, 2 * h, .035 * h); c.fillRect(-h, -.675 * h, 2 * h, .035 * h); c.restore(); c.restore();
}
function drawBowl(c, x, gy, r, rot) { sphere(c, x, gy - r, r, '#24416b'); c.save(); c.translate(x, gy - r); c.rotate(rot || 0); c.fillStyle = 'rgba(5,10,20,.85)'; [[-.12, -.42], [.14, -.46], [.03, -.16]].forEach(function (q) { c.beginPath(); c.arc(q[0] * r, q[1] * r, r * .085, 0, 7); c.fill(); }); c.restore(); }
var CASES = [['a', 'Equal masses, B at rest', 1, 1, 1, 0, 1], ['b', 'Equal masses, head on', 1, 1, 1, -.5, 1], ['c', 'Different masses', 2, 1, 1, -1, 1], ['d', 'Inelastic', 1, 1, 1, 0, 0]];
D.register('coll', function (node, d) {
  var wideF = node.classList.contains('wide'), b = wideF ? fig(node, 1120, d.shape === 'people' ? 450 : 410, 430, 560, 'read') : fig(node, 640, 500, 430, 500, false), ax = b.ax, p = b.port;
  var mA = +d.ma, mB = +d.mb, vA = +d.va, vB = +d.vb, e = +d.e, rev = d.reveal !== '0', shape = d.shape || 'block', nA = d.na || 'A', nB = d.nb || 'B', S;
  function step(q) {
    S = solve(mA, mB, vA, vB, e); var c = ax.c, K = C(), W = b.W, H = b.H, T0 = 1.7, T1 = 1.7, t = Math.min(T1, q % 4.6 - T0), aft = t > 0, tall = wideF && !p; ax.clear();
    var big = shape === 'people', gy = big ? (tall ? 232 : 258) : tall ? 196 : 206, cx = W * .5, r3 = function (m, o) { return Math.pow(m / o, 1 / 3); };
    var hA = shape === 'bowl' ? 46 : big ? 26 : shape === 'ball' ? 36 * r3(mA, Math.max(mA, mB)) : 38 * r3(mA, 1.4), hB = shape === 'bowl' ? 18 : big ? 26 : shape === 'ball' ? 36 * r3(mB, Math.max(mA, mB)) : 38 * r3(mB, 1.4);
    var out = Math.max(hA, hB) + 14, PX = 1e9; [[-vA * T0, hA * 1], [vB * T0, hB], [S.vAf * T1, hA], [S.vBf * T1, hB]].forEach(function (z) { if (Math.abs(z[0]) > .02) PX = Math.min(PX, (W / 2 - out - z[1]) / Math.abs(z[0])); });
    var u = aft ? [S.vAf, S.vBf] : [vA, vB], xA = cx - hA + u[0] * t * PX, xB = cx + hB + u[1] * t * PX, show = !aft || rev;
    if (shape === 'bowl') { xA = cx - hA + u[0] * t * PX; xB = cx + hB + u[1] * t * PX; }
    label(c, aft ? 'after the collision' : 'before the collision', 6, 16, { color: aft ? K.GRN : K.MUT, size: 18 }); label(c, 'e = ' + String(+e.toFixed(2)), W - 6, 16, { color: K.MUT, size: 18, align: 'right' });
    floorline(c, 0, W, gy, K);
    /* the two bodies */
    var top = gy - 2 * Math.max(hA, hB);
    if (shape === 'ball') { shadow(c, xA, gy + 1, hA * .8); shadow(c, xB, gy + 1, hB * .8); sphere(c, xA, gy - hA, hA, BA, nA); sphere(c, xB, gy - hB, hB, BB, nB); }
    else if (shape === 'bowl') { shadow(c, xA, gy + 1, hA * .8); shadow(c, xB, gy + 1, hB); drawBowl(c, xA, gy, hA, (xA - cx) / hA); drawPin(c, xB, gy, 104); top = gy - 104; }
    else if (big) {
      var Sz = 82; [[xA, vA, u[0], Sz * 1.1, 1.38, BA], [xB, vB, u[1], Sz * .98, 1.12, BB]].forEach(function (z) { var dr = z[1] < 0 ? -1 : 1, ph = ((z[0] - cx) * dr / z[3] / 1.45 + 5.3) % 1, pv = mo('pelvis', ph); if (aft) ph = .30; pv = mo('pelvis', ph); shadow(c, z[0], gy + 2, 26); if (window.P3 && P3.body) { wrest(c, z[0], gy, z[3], dr, ph, aft, z[5] === BA ? ['samuel', 'blue', 1.10] : ['liam', 'orange', 1.04]); return; } person3(c, function (n) { var j = mo(n, ph); return [z[0] + dr * (j[0] - pv[0]) * z[3], gy - j[2] * z[3], dr * -j[1]]; }, z[3], { shirt: z[5], fat: z[4] }); }); top = gy - 156;
    } else [[xA, hA, BA, nA, mA], [xB, hB, BB, nB, mB]].forEach(function (z) { c.save(); var g = c.createLinearGradient(0, gy - 2 * z[1], 0, gy); g.addColorStop(0, shade(z[2], .22)); g.addColorStop(1, shade(z[2], -.12)); c.fillStyle = g; c.strokeStyle = shade(z[2], -.35); c.lineWidth = 2; c.beginPath(); c.roundRect(z[0] - z[1], gy - 2 * z[1], 2 * z[1], 2 * z[1] - 1, 5); c.fill(); c.stroke(); c.restore(); label(c, z[3], z[0], gy - z[1], { color: '#fff', size: 22, align: 'center' }); });
    [[xA, mA, nA, K.BLUE, hA, u[0], -1], [xB, mB, nB, K.ORG, hB, u[1], 1]].forEach(function (z) {
      var lx = z[0]; if (Math.abs(xA - xB) < 118) lx += z[6] * Math.max(0, (118 - Math.abs(xA - xB)) / 2); lx = Math.max(38, Math.min(W - 38, lx)); label(c, (shape === 'bowl' || big ? (big ? z[2] + ' ' : '') : '') + fmt(z[1], z[1] % 1 ? 1 : 0) + ' kg', lx, gy + 25, { color: z[3], size: 17, align: 'center' });
      var vm = Math.max(Math.abs(vA), Math.abs(vB), Math.abs(S.vAf), Math.abs(S.vBf)), L = z[5] / vm * (p ? 58 : 84), y = top - 20;
      if (!show) label(c, '?', lx, y - 8, { color: z[3], size: 28, align: 'center' }); else { if (Math.abs(z[5]) > .004) arrow(c, lx - L / 2, y, lx + L / 2, y, { color: z[3], width: 5.5 }); label(c, num(z[5], 2) + ' m/s', Math.max(42, Math.min(W - 42, lx)), y - 20, { color: z[3], size: 17, align: 'center' }); }
    });
    /* the momentum of A, then of B, put end to end */
    var pa = mA * vA, pb = mB * vB, pa1 = mA * S.vAf, pb1 = mB * S.vBf, tot = pa + pb, lo = Math.min(0, pa, tot, pa1), hi = Math.max(0, pa, tot, pa1), y0 = gy + (tall ? 62 : 76), M = p ? 118 : 126, MR = p ? 62 : 104, k = (W - M - MR - (tall ? 260 : 0)) / (hi - lo || 1), X = function (v) { return M + (tall ? 130 : 0) + (v - lo) * k; }, rh = tall ? 50 : 86;
    label(c, 'momentum (kg·m/s)', 6, y0 - 14, { color: K.INK, size: 17 }); line(c, [[X(0), y0 + 2], [X(0), y0 + 2 * rh + (tall ? 6 : 0)]], K.MUT, 1.6); label(c, '0', X(0), y0 + 2 * rh + (tall ? 20 : 14), { color: K.MUT, size: 16, align: 'center' });
    if (Math.abs(tot) * k > 14) { line(c, [[X(tot), y0 + 2], [X(tot), y0 + 2 * rh + (tall ? 6 : 0)]], K.GRN, 3, [7, 5]); label(c, 'total ' + num(tot, tot % 1 ? 1 : 0), X(tot), y0 + 2 * rh + (tall ? 20 : 14), { color: K.GRN, size: 17, align: 'center' }); } else label(c, 'total ' + num(tot, 1), X(0) + 14, y0 + 2 * rh + (tall ? 20 : 14), { color: K.GRN, size: 17 });
    [['before', pa, pb, 1, true], ['after', pa1, pb1, aft ? 1 : .28, rev]].forEach(function (z, i) {
      var y = y0 + (tall ? 24 : 30) + i * rh, g = tall ? 9 : 13; label(c, z[0], 6, y, { color: K.MUT, size: 17 }); if (!z[4]) { label(c, '?', (X(0) + X(tot)) / 2, y, { color: K.MUT, size: 28, align: 'center' }); return; }
      c.save(); c.globalAlpha = z[3]; [[0, z[1], K.BLUE, -g], [z[1], z[1] + z[2], K.ORG, g]].forEach(function (a, j) {
        var x0 = X(a[0]), x1 = X(a[1]), v = a[1] - a[0], zero = Math.abs(v) < 1e-9, dp = Math.abs(mA) > 20 ? 0 : 2; if (zero) { c.fillStyle = a[2]; c.beginPath(); c.arc(x0, y + a[3], 5, 0, 7); c.fill(); } else arrow(c, x0, y + a[3], x1, y + a[3], { color: a[2], width: tall ? 10 : 12 });
        var ex = j ? Math.max(x0, x1) + 8 : Math.min(x0, x1) - 8; label(c, num(v, dp), ex, y + a[3], { color: a[2], size: 16, align: j ? 'left' : 'right', plate: true });
      }); c.restore();
    });
    if (b.out) { var kb = mA * vA * vA + mB * vB * vB, ka = mA * S.vAf * S.vAf + mB * S.vBf * S.vBf; b.out.innerHTML = 'after the collision: ' + nA + ' <b class="b">' + num(S.vAf, 2) + ' m/s</b>, ' + nB + ' <b class="o">' + num(S.vBf, 2) + ' m/s</b> &nbsp;·&nbsp; kinetic energy kept: <b>' + fmt(ka / kb * 100, 0) + ' %</b>'; }
  }
  var sE; if (d.ctl === 'cases') seg(ctlRow(b.ctl), CASES.map(function (q) { return [q[0], q[1]]; }), 'a', function (v) { var q = CASES.filter(function (z) { return z[0] === v; })[0]; mA = q[2]; mB = q[3]; vA = q[4]; vB = q[5]; e = q[6]; sE.quiet(e); node._draw(); });
  if (d.ctl === 'e' || d.ctl === 'cases') sE = slider(b.ctl, 'Coefficient of restitution', 0, 1, .05, e, function (v) { return fmt(v, 2); }, function (v) { e = v; node._draw(); });
  if (d.ctl === 'vb') slider(b.ctl, 'Velocity of ' + nB, -6, 0, .1, vB, function (v) { return num(v, 1) + ' m/s'; }, function (v) { vB = v; node._draw(); });
  plays(node, step, rev ? 2.9 : .5);
});


/* ============================================================
   ELASTIC, INELASTIC AND IN BETWEEN: the same collision three times
   ============================================================ */
D.register('kinds', function (node) {
  var b = fig(node, 640, 540, 430, 520, false), ax = b.ax, R = [['perfectly elastic', 1], ['somewhere in between', .5], ['perfectly inelastic', 0]];
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, h = b.H / 3, t = Math.min(1.9, s % 4.6 - 1.4), r = b.port ? 25 : 32, PX = (W / 2 - r * 3) / 1.9 / 1.0; ax.clear();
    R.forEach(function (q, i) {
      var y = (i + 1) * h - 26, S = solve(1, 1, 1.35, 0, q[1]), u = t > 0 ? [S.vAf, S.vBf] : [1.35, 0], cx = W * .44, xA = cx - r + u[0] * t * PX * .98, xB = cx + r + u[1] * t * PX * .98; if (i) line(c, [[0, i * h], [W, i * h]], K.GRID, 2);
      label(c, q[0], 4, i * h + 24, { color: K.BLUE, size: b.port ? 17 : 20 }); label(c, 'e = ' + q[1], W - 4, i * h + 24, { color: K.INK, size: b.port ? 17 : 20, align: 'right' }); floorline(c, 0, W, y, K); shadow(c, xA, y + 1, r * .8); shadow(c, xB, y + 1, r * .8); sphere(c, xA, y - r, r, BA, 'A'); sphere(c, xB, y - r, r, BB, 'B');
    });
  }, 2.6);
});


/* ============================================================
   VELOCITY OF APPROACH, VELOCITY OF SEPARATION
   ============================================================ */
D.register('approach', function (node) {
  var b = fig(node, 1120, 370, 430, 700), ax = b.ax, vA = 3, vB = -1, e = .6;
  function step(s) {
    var c = ax.c, K = C(), p = b.port, S = solve(1, 1, vA, vB, e), q = s % 4.4, gap = p ? 0 : 60, w = p ? b.W : (b.W - gap) / 2, r = p ? 30 : 36, k = p ? 24 : 34; ax.clear();
    [['just before', vA, vB, K.ACC, 'velocity of approach', q < 2 ? Math.min(1, q / 1.7) : 0], ['just after', S.vAf, S.vBf, K.GRN, 'velocity of separation', q >= 2 ? Math.min(1, (q - 2) / 1.7) : 0]].forEach(function (z, i) {
      var x0 = p ? 0 : i * (w + gap), y0 = p ? i * 268 : 0, gy = y0 + 168, mx = x0 + w / 2, g0 = i ? r : r + 62, dx = i ? z[5] : z[5] - 1, f = i ? 26 : 22, xA = i ? mx - r + (z[1] - (z[1] + z[2]) / 2) * z[5] * 34 : mx - r - 2.0 * 31 * (1 - z[5]), xB = i ? mx + r + (z[2] - (z[1] + z[2]) / 2) * z[5] * 34 : mx + r + 2.0 * 31 * (1 - z[5]);
      label(c, z[0], x0 + 4, y0 + 18, { color: K.MUT, size: 18 }); floorline(c, x0, x0 + w, gy, K); shadow(c, xA, gy + 1, r * .8); shadow(c, xB, gy + 1, r * .8); sphere(c, xA, gy - r, r, BA, 'A'); sphere(c, xB, gy - r, r, BB, 'B');
      [[xA, z[1], K.BLUE, -1], [xB, z[2], K.ORG, 1]].forEach(function (a) { var L = a[1] * k, y = gy - 2 * r - 18, o = a[3] * 18; if (Math.abs(L) > 1.5) arrow(c, a[0] + o - L / 2, y, a[0] + o + L / 2, y, { color: a[2], width: 5.5 }); label(c, num(a[1], 1) + ' m/s', a[0] + o * 1.5, y - 20, { color: a[2], size: 17, align: 'center' }); });
      var dv = i ? z[2] - z[1] : z[1] - z[2], L = dv * k * 1.35, y = gy + 48, one = i ? z[2] : z[1], two = i ? z[1] : z[2];
      if (L > 3) { if (i) { arrow(c, mx, y, mx - L / 2, y, { color: z[3], width: 8 }); arrow(c, mx, y, mx + L / 2, y, { color: z[3], width: 8 }); } else { arrow(c, mx - L / 2 - 6, y, mx - 3, y, { color: z[3], width: 8 }); arrow(c, mx + L / 2 + 6, y, mx + 3, y, { color: z[3], width: 8 }); } }
      label(c, z[4] + ' ' + fmt(dv, 1) + ' m/s', mx, y + 28, { color: z[3], size: p ? 18 : 20, align: 'center' }); label(c, '= ' + num(one, 1) + ' − ' + (two < 0 ? '(' + num(two, 1) + ')' : num(two, 1)), mx, y + 53, { color: K.MUT, size: 16, align: 'center' });
    });
    var y = p ? 590 : 332, cx = b.W / 2, sp = (vA - vB) * e, sz = p ? 21 : 25, t1 = 'e = ', fr = p ? 74 : 110; label(c, t1, cx - fr - (p ? 4 : 22), y, { size: sz, align: 'right' }); label(c, (p ? '' : 'separation ') + fmt(sp, 1), cx - fr / 2 + 14, y - 17, { color: K.GRN, size: sz * .84, align: 'center' }); label(c, (p ? '' : 'approach ') + '4.0', cx - fr / 2 + 14, y + 19, { color: K.ACC, size: sz * .84, align: 'center' }); line(c, [[cx - fr + (p ? 24 : -14), y], [cx + (p ? 28 : 40), y]], K.INK, 2); label(c, '= ' + fmt(e, 2), cx + (p ? 40 : 54), y, { size: sz });
  }
  slider(b.ctl, 'Coefficient of restitution', 0, 1, .05, e, function (v) { return fmt(v, 2); }, function (v) { e = v; node._draw(); });
  plays(node, step, 2.9);
});


/* ============================================================
   FIVE BALLS DROPPED FROM ONE HEIGHT
   ============================================================ */
var BALLS = [['golf', 'golf ball', .86], ['basket', 'basketball', .81], ['tennis', 'tennis ball', .75], ['baseb', 'baseball', .55], ['squash', 'squash ball (cold)', .30]];
D.register('drop', function (node) {
  var b = fig(node, 1120, 390, 430, 520), ax = b.ax, h = 1.8, HM = 2.5;
  function at(t, e) { var tf = Math.sqrt(2 * h / G), v = Math.sqrt(2 * G * h); if (t < 0) return [h, 0]; if (t < tf) return [h - G * t * t / 2, 0]; t -= tf; for (var i = 1; i < 14; i++) { v *= e; var T = 2 * v / G; if (T < .03) return [0, i]; if (t < T) return [v * t - G * t * t / 2, i]; t -= T; } return [0, 14]; }
  function step(s) {
    var c = ax.c, K = C(), W = b.W, p = b.port, gy = p ? 408 : 306, top = p ? 60 : 34, k = (gy - top) / HM, w = (W - (p ? 0 : 230)) / 5, x0 = p ? 0 : 70, t = s % 4.4 - .5; ax.clear(); floorline(c, x0, W - (p ? 0 : 160), gy, K);
    line(c, [[x0, gy - h * k], [W - (p ? 0 : 160), gy - h * k]], K.BLUE, 2.2, [8, 6]); label(c, 'drop height ' + fmt(h, 1) + ' m', p ? 4 : W - 150, p ? 16 : gy - h * k, { color: K.BLUE, size: 17 }); if (!p) [0, 1, 2].forEach(function (m) { label(c, m + ' m', 52, gy - m * k, { color: K.MUT, size: 16, align: 'right' }); if (m) line(c, [[x0, gy - m * k], [W - 160, gy - m * k]], K.GRID, 1.5); });
    BALLS.forEach(function (q, i) {
      var x = x0 + (i + .5) * w, r = p ? 16 : 19, e = q[2], hb = h * e * e, a = at(t, e), y = gy - a[0] * k - r; line(c, [[x - w * .34, gy - hb * k], [x + w * .34, gy - hb * k]], K.ACC, 3.4); if (hb * k > 34) arrow(c, x + w * .27, gy - 2, x + w * .27, gy - hb * k + 1, { color: K.ACC, width: 3 });
      label(c, fmt(hb, 2) + ' m', x + (p ? 0 : w * .30 + 8), p ? gy - hb * k - 14 : Math.min(gy - hb * k / 2, gy - 14), { color: K.ACC, size: 16, align: p ? 'center' : 'left', plate: p }); shadow(c, x, gy + 1, r * (1 - .3 * a[0] / HM)); sportBall(c, x, y, r, q[0], t * 1.6);
      var nm = q[1].split(' '); if (p) { label(c, nm[0].replace('basketball', 'basket-'), x, gy + 30, { size: 14, align: 'center' }); label(c, i === 1 ? 'ball' : nm[1] || '', x, gy + 47, { size: 14, align: 'center' }); label(c, nm[2] || '', x, gy + 64, { size: 14, align: 'center' }); } else label(c, q[1], x, gy + 30, { size: 18, align: 'center' }); label(c, (p ? '' : 'e = ') + fmt(e, 2), x, gy + (p ? 88 : 58), { color: K.ACC, size: p ? 18 : 20, align: 'center' });
    });
  }
  slider(b.ctl, 'Drop height', .5, 2.4, .1, h, function (v) { return fmt(v, 1) + ' m'; }, function (v) { h = v; node._draw(); });
  plays(node, step, .5);
});


/* ============================================================
   THE BOWLING QUESTION, before and after
   ============================================================ */
D.register('bowl', function (node) {
  var b = fig(node, 1120, 540, 430, 640, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, p = b.port, h = b.H / 2, q = s % 6.4, a = ease((q - 1) / 1.6), z = s === 0 ? .6 : Math.max(0, Math.min(1, (q - 3) / 2)), r = p ? 44 : 60, ph = p ? 100 : 136; ax.clear();
    [0, 1].forEach(function (i) {
      var gy = i * h + h - (p ? 52 : 44), cx = W * (p ? .60 : .55), xB = i ? cx + r + (p ? 26 : 60) * z * 1.9 : cx + (p ? 74 : 250), xA = i ? cx - r + (p ? 10 : 34) * z * 1.9 : cx - (p ? 140 : 280) + a * (p ? 145 : 445), hot = i ? q >= 2.8 || s === 0 : 1; if (i) line(c, [[0, h], [W, h]], K.GRID, 2);
      if (!i && xA > xB - r - ph * .16) xA = xB - r - ph * .16; if (i) xB += ph * .16; c.save(); c.globalAlpha = hot ? 1 : .35;
      label(c, i ? 'After Collision' : 'Before Collision', 6, i * h + 24, { color: K.BLUE, size: p ? 18 : 22 }); floorline(c, 0, W, gy, K); shadow(c, xA, gy + 2, r * .85); shadow(c, xB, gy + 2, ph * .15); drawBowl(c, xA, gy, r, xA / r); drawPin(c, xB, gy, ph);
      label(c, '6 kg', xA - (p ? 0 : r + 12), p ? gy + 27 : gy - r, { color: K.BLUE, size: p ? 17 : 22, align: p ? 'center' : 'right' }); label(c, '1 kg', xB + (p ? 0 : ph * .16 + 12), p ? gy + 27 : gy - ph * .4, { color: K.ORG, size: p ? 17 : 22, align: p ? 'center' : 'left' });
      var ya = gy - 2 * r - 20, yb = gy - ph - 18, L = p ? 15 : 22; arrow(c, xA - L * (i ? 2 : 2.5), ya, xA + L * (i ? 2 : 2.5), ya, { color: K.BLUE, width: 6 }); label(c, (i ? 4 : 5) + ' m/s', xA, ya - 21, { color: K.BLUE, size: p ? 18 : 22, align: 'center' });
      if (i) { arrow(c, xB - L * 1.5, yb, xB + L * 1.5, yb, { color: K.ORG, width: 6 }); label(c, '? m/s', xB, yb - 21, { color: K.ORG, size: p ? 20 : 26, align: 'center' }); } else label(c, '0 m/s', xB, yb - 8, { color: K.ORG, size: p ? 18 : 22, align: 'center' }); c.restore();
    });
  }, 0);
});


/* ============================================================
   TWO BALLS THAT MEET OFF CENTRE
   Smooth balls push each other only along the line joining their centres
   (the normal). At right angles to it (the tangent) nothing changes.
   ============================================================ */
function clash(phi, A, B) {           /* equal masses, perfectly elastic: the normal parts change places */
  var n = [Math.cos(phi), Math.sin(phi)], t = [-n[1], n[0]], dot = function (a, b) { return a[0] * b[0] + a[1] * b[1]; }, An = dot(A, n), At = dot(A, t), Bn = dot(B, n), Bt = dot(B, t);
  return { phi: phi, n: n, t: t, A: A, B: B, An: An, At: At, Bn: Bn, Bt: Bt, mix: function (q) { var a = An + (Bn - An) * q, b = Bn + (An - Bn) * q; return { An: a, Bn: b, A: [n[0] * a + t[0] * At, n[1] * a + t[1] * At], B: [n[0] * b + t[0] * Bt, n[1] * b + t[1] * Bt] }; } };
}
function ray(c, x, y, dx, dy, L, col, txt, side, size) { line(c, [[x - dx * L, y - dy * L], [x + dx * L, y + dy * L]], col, 2.6, [9, 6]); if (txt) label(c, txt, x + side * dx * (L - 6) - dy * 17, y + side * dy * (L - 6) + dx * 17, { color: col, size: size || 17, align: 'center', plate: true }); }
D.register('strike2d', function (node) {
  var b = fig(node, 660, 510, 430, 460), ax = b.ax, off = .6;
  function step(s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, r = p ? 28 : 40, v = 3, T0 = 1.5, T1 = 1.5, t = Math.min(T1, s % 4.4 - T0), PX = p ? 27 : 44, z = clash(Math.asin(off), [v, 0], [0, 0]), m = z.mix(1), bx = W * .42, by = H * .5, ax0 = bx - 2 * r * z.n[0], ay0 = by + 2 * r * z.n[1], u = t > 0 ? [m.A, m.B] : [z.A, z.B]; ax.clear();
    var xA = ax0 + u[0][0] * t * PX, yA = ay0 - u[0][1] * t * PX, xB = bx + u[1][0] * t * PX, yB = by - u[1][1] * t * PX, px = (ax0 + bx) / 2, py = (ay0 + by) / 2, on = Math.max(0, Math.min(1, (t + .35) / .35)); label(c, t > 0 ? 'after the collision' : 'before the collision', 6, 16, { color: t > 0 ? K.GRN : K.MUT, size: 18 });
    if (on > 0) { c.save(); c.globalAlpha = on; ray(c, px, py, z.n[0], -z.n[1], p ? 150 : 205, K.ACC, 'normal', -1); ray(c, px, py, z.t[0], -z.t[1], p ? 150 : 205, K.GRN, 'tangent', off > .2 ? -1 : 1); c.restore(); }
    if (t > 0) { c.save(); c.globalAlpha = .5; [[ax0, ay0, K.BLUE], [bx, by, K.ORG]].forEach(function (q) { c.strokeStyle = q[2]; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); c.arc(q[0], q[1], r, 0, 7); c.stroke(); }); c.restore(); }
    sphere(c, xA, yA, r, BA, 'A'); sphere(c, xB, yB, r, BB, 'B');
    [[xA, yA, u[0], K.BLUE], [xB, yB, u[1], K.ORG]].forEach(function (q) { var L = Math.hypot(q[2][0], q[2][1]); if (L < .05) return; var ux = q[2][0] / L, uy = -q[2][1] / L, k = p ? 20 : 30; arrow(c, q[0] + ux * r, q[1] + uy * r, q[0] + ux * (r + L * k), q[1] + uy * (r + L * k), { color: q[3], width: 6 }); });
  }
  slider(b.ctl, 'How far off centre', 0, .9, .05, off, function (v) { return v ? fmt(v * 100, 0) + ' %' : 'head on'; }, function (v) { off = v; node._draw(); });
  plays(node, step, 2.35);
});


/* ============================================================
   THE COLLISION PROBLEM IN TWO DIMENSIONS, one step on each slide
   The numbers are rounded where the working on the slides rounds them:
   Vx = 3.3, Vy = −1, so 3.45 m/s at 16.85°.
   ============================================================ */
D.register('collide2d', function (node, d) {
  var stp = +d.step || 1, b = fig(node, 660, stp === 1 ? 500 : 520, 430, 470, false), ax = b.ax, a1 = [2 * Math.cos(Math.PI / 6), 1], b1 = [3.3, -1];
  function draw(s) {
    var c = ax.c, K = C(), W = b.W, p = b.port, k = p ? 34 : 54, ox = p ? 196 : 306, oy = p ? 190 : 214, r = p ? 15 : 21, sz = p ? 16 : 18, D2 = stp > 1; ax.clear();
    line(c, [[8, oy], [W - 8, oy]], K.SOFT, 2, [7, 6]); line(c, [[ox, 8], [ox, oy + (p ? 110 : 140)]], K.SOFT, 2, [7, 6]); label(c, 'x', W - 14, oy - 16, { color: K.MUT, size: 19 }); label(c, 'y', ox + 16, 16, { color: K.MUT, size: 19 });
    function v(vec, col, w) { arrow(c, ox, oy, ox + vec[0] * k, oy - vec[1] * k, { color: col, width: w || 6 }); }
    function arcs(a, R, col, txt) { c.save(); c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.arc(ox, oy, R, Math.min(0, -a), Math.max(0, -a)); c.stroke(); c.restore(); label(c, txt, ox + (R + (p ? 18 : 24)) * Math.cos(a / 2), oy - (R + (p ? 18 : 24)) * Math.sin(a / 2) , { color: col, size: sz, align: 'center' }); }
    var dim = stp === 4 ? .15 : 1, th = Math.atan2(b1[1], b1[0]);
    c.save(); c.globalAlpha = dim; arrow(c, ox - 5 * k, oy, ox - r - 3, oy, { color: K.BLUE, width: 6 }); label(c, 'A  5 m/s', ox - 5 * k + 4, oy - 22, { color: K.BLUE, size: sz }); v(a1, K.BLUE); label(c, 'A  2 m/s', ox + a1[0] * k + (stp === 1 ? r + 20 : 10), oy - a1[1] * k - (stp === 1 ? 22 : 12), { color: K.BLUE, size: sz }); if (stp === 1) arcs(Math.PI / 6, p ? 44 : 62, K.BLUE, '30°'); c.restore();
    if (stp === 1) {
      var t = s % 4.6 - 1.7, T = Math.min(1.75, t); v(b1, K.ORG); label(c, 'B  ? m/s', ox + b1[0] * k + (p ? -60 : 8), oy - b1[1] * k + (p ? 34 : 40), { color: K.ORG, size: sz, align: 'left' }); arcs(th, p ? 80 : 112, K.ORG, '?');
      if (T < 0) { sphere(c, ox + 5 * T * k * .55 - 2 * r * .7, oy, r, BA, 'A'); sphere(c, ox, oy, r, BB, 'B'); } else { sphere(c, ox + a1[0] * T * k * .62, oy - a1[1] * T * k * .62, r, BA, 'A'); sphere(c, ox + b1[0] * T * k * .55, oy - b1[1] * T * k * .55, r, BB, 'B'); }
      label(c, 'each ball has a mass of 0.1 kg', p ? 8 : 10, b.H - 18, { color: K.MUT, size: sz }); return;
    }
    v(b1, K.ORG); label(c, stp === 4 ? 'B  3.45 m/s' : 'B', ox + b1[0] * k + (p && stp === 4 ? -40 : 10), oy - b1[1] * k + (stp === 4 ? 24 : 14), { color: K.ORG, size: sz });
    if (stp === 4) {
      line(c, [[ox + b1[0] * k, oy], [ox + b1[0] * k, oy - b1[1] * k]], K.VIO, 1); arrow(c, ox, oy, ox + b1[0] * k, oy, { color: K.ACC, width: 6 }); arrow(c, ox + b1[0] * k, oy, ox + b1[0] * k, oy - b1[1] * k, { color: K.VIO, width: 6 });
      label(c, 'Vx = 3.3 m/s', ox + b1[0] * k * .55, oy - 20, { color: K.ACC, size: sz, align: 'center' }); label(c, p ? '−1' : 'Vy = −1 m/s', ox + b1[0] * k + 12, oy + k * .5, { color: K.VIO, size: sz }); arcs(th, p ? 58 : 84, K.ORG, 'θ'); sphere(c, ox, oy, r, BB, 'B'); label(c, 'θ = 16.85° below the x axis', p ? 8 : ox, b.H - (p ? 90 : 96), { color: K.ORG, size: p ? 19 : 24, align: p ? 'left' : 'center' }); return;
    }
    /* the parts along one axis, and the same parts put end to end below */
    var x = stp === 2, col = x ? K.ACC : K.VIO, pa = x ? a1[0] : a1[1], pb = x ? b1[0] : b1[1];
    if (x) { [a1, b1].forEach(function (q, i) { line(c, [[ox + q[0] * k, oy - q[1] * k], [ox + q[0] * k, oy]], K.MUT, 1.8, [4, 4]); }); arrow(c, ox, oy - 6, ox + pa * k, oy - 6, { color: K.BLUE, width: 6 }); arrow(c, ox, oy + 6, ox + pb * k, oy + 6, { color: K.ORG, width: 6 }); }
    else { [a1, b1].forEach(function (q) { line(c, [[ox + q[0] * k, oy - q[1] * k], [ox, oy - q[1] * k]], K.MUT, 1.8, [4, 4]); }); arrow(c, ox, oy, ox, oy - pa * k, { color: K.BLUE, width: 6 }); arrow(c, ox, oy, ox, oy - pb * k, { color: K.ORG, width: 6 }); }
    sphere(c, ox, oy, r * .8, BB, 'B'); var y0 = p ? 340 : 386, K2 = p ? 58 : 82, m = p ? 90 : 124; line(c, [[0, y0 - 34], [W, y0 - 34]], K.GRID, 2); label(c, 'momentum in ' + (x ? 'x' : 'y') + ' (kg·m/s)', 4, y0 - 14, { size: sz });
    [['before', x ? .5 : 0, 0], ['after', x ? .17 : .1, x ? .33 : -.1]].forEach(function (q, i) {
      var y = y0 + 24 + i * (p ? 42 : 48), kk = x ? (W - m - 60) / .5 : (W - m - 60) / .28, X0 = m + (x ? 0 : 60); label(c, q[0], 4, y, { color: K.MUT, size: sz }); line(c, [[X0, y - 18], [X0, y + 18]], K.MUT, 1.8);
      if (!q[1]) { label(c, '0', X0 + 14, y, { color: K.BLUE, size: sz }); return; } arrow(c, X0, y - (x ? 0 : 8), X0 + q[1] * kk, y - (x ? 0 : 8), { color: K.BLUE, width: 12 }); label(c, String(q[1]), X0 + q[1] * kk / 2, y - (x ? 0 : 8) - 17, { color: K.BLUE, size: 16, align: 'center' });
      if (q[2]) { arrow(c, X0 + q[1] * kk, y + (x ? 0 : 8), X0 + (q[1] + q[2]) * kk, y + (x ? 0 : 8), { color: K.ORG, width: 12 }); label(c, minus(String(q[2])), X0 + (q[1] + q[2] / 2) * kk, y + (x ? -17 : 25), { color: K.ORG, size: 16, align: 'center' }); }
    });
  }
  if (stp === 1) plays(node, draw, 3.6); else { node._draw = function () { draw(0); }; draw(0); }
});


/* ============================================================
   NORMAL AND TANGENT: one collision through seven slides
   The speeds and headings are those of the simulator picture on the original
   slide (160 at 8° and 100 at 180°), as 3.2 and 2.0 m/s.
   ============================================================ */
var NT = clash(-28 * Math.PI / 180, [3.2 * Math.cos(8 * Math.PI / 180), 3.2 * Math.sin(8 * Math.PI / 180)], [-2, 0]);
D.register('frame', function (node, d) {
  var mode = d.mode, half = mode === 'before' || mode === 'axes' || mode === 'steps', b = half ? fig(node, 660, 520, 430, 480, false) : fig(node, 1120, 440, 430, 800), ax = b.ax, p = b.port, view = 'go', TURN = 28 * Math.PI / 180;
  if (mode === 'comp' || mode === 'after') b.ctl.parentNode.removeChild(b.ctl);
  /* o: th turn 0..1, t time (0 contact), q how much of the normal parts has changed hands,
     grid, xy, nt 0..1, comp 'xy'|'nt', ca how much of the parts is drawn, vel */
  function scene(cx, cy, k, HW, HH, o) {
    var c = ax.c, K = C(), th = (o.th || 0) * TURN, co = Math.cos(th), si = Math.sin(th), r = p ? 24 : 33, rw = r / k, VS = p ? 26 : 38, z = NT, m = z.mix(o.q == null ? (o.t > 0 ? 1 : 0) : o.q), t = o.t || 0;
    function dir(v) { return [v[0] * co - v[1] * si, -(v[0] * si + v[1] * co)]; } function P(x, y) { var q = dir([x, y]); return [cx + q[0] * k, cy + q[1] * k]; }
    c.save(); c.beginPath(); c.rect(cx - HW, cy - HH, 2 * HW, 2 * HH); c.clip(); for (var g = -12; g <= 12; g++) { line(c, [P(g, -12), P(g, 12)], K.GRID, 1.6); line(c, [P(-12, g), P(12, g)], K.GRID, 1.6); } c.restore();
    if (o.nt) { c.save(); c.globalAlpha = o.nt; var dn = dir(z.n), dt = dir(z.t), L = Math.min(HW, HH) - 8; ray(c, cx, cy, dn[0], dn[1], L + (HW > HH ? 26 : 0), K.ACC, 'normal', 1); ray(c, cx, cy, dt[0], dt[1], L, K.GRN, 'tangent', p ? -1 : 1); c.restore(); }
    if (o.axes) [[1, 0, 'x'], [0, 1, 'y']].forEach(function (q) { var e = dir(q), L = Math.min(HW, HH) - 24; line(c, [[cx - e[0] * L, cy - e[1] * L], [cx + e[0] * L, cy + e[1] * L]], K.VIO, 2.6, [9, 6]); label(c, q[2], cx + e[0] * (L + 12), cy + e[1] * (L + 12), { color: K.VIO, size: 19, align: 'center' }); });
    /* x and y in the corner turn with the frame */
    var gx = cx - HW + 44, gy = cy + HH - 44; [[1, 0, 'x'], [0, 1, 'y']].forEach(function (q) { var e = dir(q); arrow(c, gx, gy, gx + e[0] * 36, gy + e[1] * 36, { color: K.VIO, width: 4 }); label(c, q[2], gx + e[0] * 49, gy + e[1] * 49, { color: K.VIO, size: 18, align: 'center' }); });
    var A0 = [-z.n[0] * rw, -z.n[1] * rw], B0 = [z.n[0] * rw, z.n[1] * rw], u = o.t == null ? 0 : .62, a = P(A0[0] + m.A[0] * t * u, A0[1] + m.A[1] * t * u), e = P(B0[0] + m.B[0] * t * u, B0[1] + m.B[1] * t * u);
    if (t > .02) { c.save(); c.globalAlpha = .55; [[P(A0[0], A0[1]), K.BLUE], [P(B0[0], B0[1]), K.ORG]].forEach(function (q) { c.strokeStyle = q[1]; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); c.arc(q[0][0], q[0][1], r, 0, 7); c.stroke(); }); c.restore(); }
    sphere(c, a[0], a[1], r, BA, o.comp ? '' : 'A'); sphere(c, e[0], e[1], r, BB, o.comp ? '' : 'B');
    [[a, m.A, m.An, z.At, K.BLUE, 'A', -1], [e, m.B, m.Bn, z.Bt, K.ORG, 'B', 1]].forEach(function (q) {
      if (o.comp) { var w = o.ca == null ? 1 : o.ca, pr = o.comp === 'xy' ? [[[q[1][0], 0], K.VIO], [[0, q[1][1]], K.VIO]] : [[[z.n[0] * q[2], z.n[1] * q[2]], K.ACC], [[z.t[0] * q[3], z.t[1] * q[3]], K.GRN]], end = dir(q[1]); pr.forEach(function (s) { var g = dir(s[0]); line(c, [[q[0][0] + g[0] * VS * w, q[0][1] + g[1] * VS * w], [q[0][0] + end[0] * VS, q[0][1] + end[1] * VS]], K.MUT, 1.4, [4, 4]); }); arrow(c, q[0][0], q[0][1], q[0][0] + end[0] * VS, q[0][1] + end[1] * VS, { color: q[4], width: 6 }); pr.forEach(function (s) { var g = dir(s[0]); arrow(c, q[0][0], q[0][1], q[0][0] + g[0] * VS * w, q[0][1] + g[1] * VS * w, { color: s[1], width: 5 }); }); label(c, q[5], q[0][0] + (o.th ? 0 : 0), q[0][1] + r + 15, { color: q[4], size: 18, align: 'center', plate: true }); return; }
      var L = Math.hypot(q[1][0], q[1][1]), g = dir(q[1]), ux = g[0] / L, uy = g[1] / L; arrow(c, q[0][0] + ux * r, q[0][1] + uy * r, q[0][0] + ux * r + g[0] * VS, q[0][1] + uy * r + g[1] * VS, { color: q[4], width: 6 }); if (o.num !== false) label(c, fmt(L, 1) + ' m/s', q[0][0] + ux * (r + L * VS * .5) + (Math.abs(uy) > .6 ? 44 : 0), q[0][1] + uy * (r + L * VS * .5) - (Math.abs(uy) > .6 ? 0 : 22), { color: q[4], size: p ? 15 : 17, align: 'center', plate: true });
    });
  }
  /* the four parts, before and after, as on the original slide: a circle for each ball */
  function panel(x, y, w, ttl, q, on, hot) {
    var c = ax.c, K = C(), z = NT, m = z.mix(q), r = p ? 16 : 22, k = p ? 17 : 22; c.save(); c.globalAlpha = on; label(c, ttl, x, y - (p ? 58 : 76), { size: p ? 17 : 20 });
    [[x + w * .25, m.An, z.At, K.BLUE, 'A'], [x + w * .77, m.Bn, z.Bt, K.ORG, 'B']].forEach(function (s) {
      c.strokeStyle = s[3]; c.lineWidth = 2.6; c.beginPath(); c.arc(s[0], y, r, 0, 7); c.stroke(); arrow(c, s[0], y, s[0] + s[1] * k, y, { color: K.ACC, width: 6 }); arrow(c, s[0], y, s[0], y - s[2] * k, { color: K.GRN, width: 6 });
      label(c, s[4], s[0] - Math.sign(s[1]) * (r + 14), y, { color: s[3], size: 18, align: 'center' }); label(c, num(s[1], 1), s[0] + s[1] * k + Math.sign(s[1]) * 8, y, { color: K.ACC, size: p ? 16 : 18, align: s[1] > 0 ? 'left' : 'right' }); label(c, num(s[2], 1), s[0] + 10, y - s[2] * k * .86 , { color: K.GRN, size: p ? 16 : 18 });
    }); c.restore();
  }
  function table(x, y, w) {
    var c = ax.c, K = C(), z = NT, m = z.mix(1), xy = view === 'xy', rows = xy ? [['A along x', z.A[0], m.A[0]], ['A along y', z.A[1], m.A[1]], ['B along x', z.B[0], m.B[0]], ['B along y', z.B[1], m.B[1]]] : [['A normal', z.An, m.An], ['A tangent', z.At, z.At], ['B normal', z.Bn, m.Bn], ['B tangent', z.Bt, z.Bt]], lh = p ? 40 : 50;
    label(c, 'before', x + w * .56, y, { color: K.MUT, size: 17, align: 'right' }); label(c, 'after', x + w * .84, y, { color: K.MUT, size: 17, align: 'right' }); rows.forEach(function (r, i) { var Y = y + (i + 1) * lh, same = Math.abs(r[1] - r[2]) < .01, col = same ? K.GRN : xy ? K.VIO : K.ACC; line(c, [[x, Y - lh / 2], [x + w, Y - lh / 2]], K.GRID, 1.6); label(c, r[0], x, Y, { color: i < 2 ? K.BLUE : K.ORG, size: p ? 17 : 20 }); label(c, num(r[1] || 0, 2), x + w * .56, Y, { color: col, size: p ? 18 : 22, align: 'right' }); label(c, num(r[2], 2), x + w * .84, Y, { color: col, size: p ? 18 : 22, align: 'right' }); label(c, same ? '=' : '≠', x + w * .97, Y, { color: col, size: 22, align: 'right' }); });
    label(c, xy ? 'all four change' : 'the tangent parts stay the same', x, y + 5 * lh + 6, { color: xy ? K.VIO : K.GRN, size: p ? 18 : 21 });
  }
  function draw(s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, k = p ? 47 : 66; ax.clear();
    if (mode === 'before') { var t = Math.min(0, s % 3.6 - 2); scene(W / 2, H / 2, k, W / 2, H / 2, { t: t }); return; }
    if (mode === 'axes') { var t = Math.min(1.0, s % 5 - 1.6); scene(W / 2, H / 2, k, W / 2, H / 2, { t: t, nt: Math.max(0, Math.min(1, (t + .4) / .4)) }); return; }
    if (mode === 'steps') {
      var q = s % 13.5, n = Math.min(4, Math.floor(q / 2.7)), f = q / 2.7 - n, T = ['1  Map to a normal–tangent system', '2  Find the component vectors', '3  Tangential components: unchanged', '4  Momentum on the normal components', '5  Find the resultant'], o = [{ th: ease(f * 1.5), nt: 1, q: 0, num: false }, { th: 1, nt: 1, q: 0, comp: 'nt', ca: ease(f * 1.6) }, { th: 1, nt: 1, q: 0, comp: 'nt' }, { th: 1, nt: 1, q: ease(f * 1.5), comp: 'nt' }, { th: 1, nt: 1, q: 1, num: true }][n];
      scene(W / 2, H / 2 + 20, k, W / 2, H / 2 - 24, o); label(c, T[n], 4, 16, { color: n === 2 ? K.GRN : n === 3 ? K.ACC : K.BLUE, size: p ? 18 : 23 }); return;
    }
    var sw = p ? W / 2 : 330, sh = p ? 206 : H / 2, scx = p ? W / 2 : 330, scy = p ? 206 : H / 2, rx = p ? 8 : 724, rw = p ? W - 16 : W - 730;
    if (mode === 'twice') { if (view === 'go') { var t = Math.min(p ? .7 : .62, s % 5 - 1.6); scene(scx, scy, k, sw, sh, { t: t }); var L = t > 0 ? 'after the collision' : 'before the collision'; label(c, L, rx, p ? 448 : 120, { color: t > 0 ? K.GRN : K.MUT, size: 22 }); var m = NT.mix(t > 0 ? 1 : 0); label(c, 'A  ' + fmt(Math.hypot(m.A[0], m.A[1]), 2) + ' m/s', rx, p ? 490 : 172, { color: K.BLUE, size: 26 }); label(c, 'B  ' + fmt(Math.hypot(m.B[0], m.B[1]), 2) + ' m/s', rx, p ? 530 : 214, { color: K.ORG, size: 26 }); label(c, t > 0 ? 'each ball leaves along a new line' : 'they will meet off centre', rx, p ? 572 : 264, { color: K.MUT, size: 18 }); } else { scene(scx, scy, k, sw, sh, { q: 0, comp: view, nt: view === 'nt' ? 1 : 0, axes: view === 'xy' }); table(rx, p ? 446 : 58, rw); } return; }
    var o, qa, on;
    if (mode === 'turn') { o = { th: th1, nt: 1, q: q1, num: false }; if (th1 > .97) { o.comp = 'nt'; } qa = q1; on = th1 > .97; }
    else if (mode === 'comp') { var f = s % 4.6; o = { th: 1, nt: 1, q: 0, comp: 'nt', ca: ease((f - .5) / 1.3) }; qa = 0; on = f > 1; }
    else { var f = s % 6; qa = ease((f - 1.6) / 1.6); o = { th: 1, nt: 1, q: qa, comp: 'nt' }; on = true; }
    scene(scx, scy, k, sw, sh, o); var y0 = p ? 500 : 118, y1 = p ? 660 : 320;
    if (mode === 'comp') { panel(rx, p ? 520 : 170, rw, 'before the collision', 0, on ? 1 : .25); label(c, 'normal →', rx, p ? 620 : 300, { color: K.ACC, size: 19 }); label(c, 'tangent ↑', rx + 130, p ? 620 : 300, { color: K.GRN, size: 19 }); }
    else { panel(rx, y0, rw, 'before', 0, on ? 1 : .22); panel(rx, y1, rw, 'after', mode === 'after' && qa === 0 ? 0 : qa, on && qa > 0 ? 1 : .22); }
  }
  var th1 = 0, q1 = 0;
  if (mode === 'turn') {
    selfslide(node, b.ctl, 'Turn the frame', 100, 0, function (v) { return fmt(v / 100 * 28, 0) + '°'; }, function (v, q) { th1 = v / 100; q = q % 11; q1 = v > 97 && q !== 9 ? ease((q - 5.4) / 1.8) : 0; draw(0); }, function (q) { q %= 11; return 100 * ease((q - 1) / 3.2); });
    node._draw = function () { draw(0); }; draw(0); return;
  }
  if (mode === 'twice') seg(ctlRow(b.ctl), [['go', 'the collision'], ['xy', 'on x, y'], ['nt', 'on normal, tangent']], view, function (v) { view = v; node._draw(); });
  plays(node, draw, { before: 1.0, axes: 2.75, twice: 2.75, comp: 3, after: 5, steps: 9 }[mode]);
});


/* ============================================================
   MOMENTUM FROM THE FREE LIMBS TO THE WHOLE BODY
   An example of the shape, redrawn from the original slide; no numbers.
   ============================================================ */
D.register('transfer', function (node) {
  var b = fig(node, 640, 230, 430, 300, false), ax = b.ax, R = [[-1, 0], [-.8, .40], [-.6, .82], [-.42, .96], [-.2, .80], [0, .48], [.2, .21], [.5, .05], [.75, 0], [1, 0]];
  function red(x) { for (var i = 1; i < R.length - 1 && x > R[i][0]; i++); var a = R[Math.max(0, i - 2)], p = R[i - 1], q = R[i], z = R[Math.min(R.length - 1, i + 1)], h = q[0] - p[0], u = (x - p[0]) / h, m0 = (q[1] - a[1]) / (q[0] - a[0] || 1) * h, m1 = (z[1] - p[1]) / (z[0] - p[0]) * h; return (1 + 2 * u) * (1 - u) * (1 - u) * p[1] + u * (1 - u) * (1 - u) * m0 + u * u * (3 - 2 * u) * q[1] + u * u * (u - 1) * m1; }
  function blue(x) { return 1 / (1 + Math.exp(-5.2 * x)) - .0055 * (1 - x) / 2; }
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, e = -1 + 2 * Math.min(1, (s % 6) / 4); ax.clear(); part(ax, 46, 34, W - 14, H - 26, -1, 1, -.06, 1.12); ax.frame({ ylabel: 'Momentum', ylabelx: 14, ysize: 16 }); label(c, 'Time', W - 14, H - 11, { size: 16, align: 'right' });
    [['TD', -.9], ['TO', .47]].forEach(function (q) { line(c, [[ax.X(q[1]), 26], [ax.X(q[1]), H - 26]], K.MUT, 2, [4, 4]); label(c, q[0], ax.X(q[1]), 14, { color: K.MUT, size: 16, align: 'center' }); });
    ax.fn(red, { color: K.ACC, width: 4, from: -1, to: e }); ax.fn(blue, { color: K.BLUE, width: 4, from: -1, to: e }); label(c, 'free limbs', ax.X(-.66), ax.Y(1.03), { color: K.ACC, size: 16, align: 'center' }); label(c, 'whole body', ax.X(.76), ax.Y(.80), { color: K.BLUE, size: 16, align: 'center' });
  }, 5);
});


/* ============================================================
   F = ma, three carts side by side
   ============================================================ */
D.register('fma3', function (node) {
  var b = fig(node, 660, 520, 430, 540, false), ax = b.ax, R = [[100, 50], [200, 50], [100, 100]];
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, p = b.port, h = b.H / 3, t = Math.max(0, Math.min(2.05, s % 4 - .7)); ax.clear();
    R.forEach(function (q, i) {
      var a = q[0] / q[1], k = (W - (p ? 170 : 240)) / 8.4, y = (i + 1) * h - 22, w = p ? 44 : 58, bh = p ? 25 : 31, x = (p ? 76 : 118) + a * t * t / 2 * k, bx = q[1] / 50; if (i) line(c, [[0, i * h], [W, i * h]], K.GRID, 2);
      label(c, 'F = ' + q[0] + ' N', 4, i * h + 23, { color: K.GRN, size: p ? 16 : 19 }); label(c, 'm = ' + q[1] + ' kg', p ? 122 : 168, i * h + 23, { color: K.BLUE, size: p ? 16 : 19 }); label(c, 'a = ' + a + ' m/s²', W - 4, i * h + 23, { color: K.ACC, size: p ? 17 : 21, align: 'right' }); floorline(c, 0, W, y, K);
      for (var n = 0; n < 4; n++) { var T = n * .5; if (T <= t - .02) { c.save(); c.globalAlpha = .5; c.fillStyle = K.ACC; c.beginPath(); c.arc((p ? 76 : 118) + w / 2 + a * T * T / 2 * k, y + 15, 4, 0, 7); c.fill(); c.restore(); } }
      c.fillStyle = light() ? '#59647a' : '#93a2b5'; c.fillRect(x, y - 17, w, 7); [.22, .78].forEach(function (u) { c.fillStyle = light() ? '#2f3642' : '#0f1a2c'; c.strokeStyle = light() ? '#8a94a3' : '#aab7c8'; c.lineWidth = 2; c.beginPath(); c.arc(x + w * u, y - 7, 6.5, 0, 7); c.fill(); c.stroke(); });
      for (var n = 0; n < bx; n++) { c.fillStyle = BA; c.strokeStyle = shade(BA, -.4); c.lineWidth = 1.6; c.fillRect(x + 6, y - 18 - (n + 1) * bh, w - 12, bh - 2); c.strokeRect(x + 6, y - 18 - (n + 1) * bh, w - 12, bh - 2); label(c, '50', x + w / 2, y - 18 - (n + .5) * bh - 1, { color: '#fff', size: 15, align: 'center' }); }
      var L = q[0] * (p ? .33 : .5); arrow(c, x - L - 3, y - 27, x - 3, y - 27, { color: K.GRN, width: 9 });
    });
  }, 2.75);
});


/* ============================================================
   ACTION AND REACTION: a measured jump, the jumper and the ground apart
   ============================================================ */
D.register('reaction', function (node) {
  var b = fig(node, 660, 570, 430, 640), ax = b.ax, DUR = Math.min((S46_N - 1) / S46_RATE, (J46.FZ.length - 1) / J46.rate), TE = Math.min(DUR, J46.tLand - .02), N = 120, i, PK = 0; for (i = 0; i < J46.tTo * J46.rate; i++) PK = Math.max(PK, J46.FZ[i]);
  function force(t) { var f = t * J46.rate, a = Math.floor(f), F = J46.FZ[a] + ((J46.FZ[a + 1] == null ? J46.FZ[a] : J46.FZ[a + 1]) - J46.FZ[a]) * (f - a); return t > J46.tTo ? 0 : Math.max(0, F); }
  function draw(t) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, S = p ? 142 : 168, x = p ? 150 : 250, fy = p ? 366 : 352, gy = fy + 40, F = force(t), bw = J46.mass * G, k = (H - gy - 26) / PK, P = view3(.10, .06, S, x, fy), air = t > J46.tTo; ax.clear();
    c.save(); c.fillStyle = light() ? '#e4e8e2' : '#24364f'; c.fillRect(0, gy, W, H - gy); c.restore(); line(c, [[0, gy], [W, gy]], K.INK, 3); label(c, 'the ground', p ? W - 8 : W - 12, gy + 22, { color: K.MUT, size: 17, align: 'right' }); label(c, 'the jumper', 6, 18, { color: K.MUT, size: 17 });
    var G3 = jump3(c, t, P, { alpha: .9 }); if (!G3) person3(c, function (n) { var v = s46(n, t), r = P(v[0], v[1], v[2]); return [r.x, r.y, r.d]; }, S, { alpha: .8 }); var m = com46(t), q = P(m[0], 0, m[2]); if (G3 && G3.B) q = { x: G3.com[0], y: G3.com[1] };
    arrow(c, q.x, q.y, q.x, q.y + bw * k, { color: K.INK, width: 5 }); c.fillStyle = '#fff'; c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, 6, 0, 7); c.fill(); c.stroke();
    if (F > 8) { arrow(c, q.x, fy + 4, q.x, fy + 4 - F * k, { color: K.BLUE, width: 9 }); arrow(c, q.x, gy, q.x, gy + F * k, { color: K.ACC, width: 9 }); }
    var tx = p ? 232 : 400, sz = p ? 16 : 19; label(c, 'force on the jumper', tx, p ? 150 : 178, { color: K.BLUE, size: sz }); label(c, F > 8 ? fmt(F, 0) + ' N up' : 'none: in the air', tx, p ? 176 : 207, { color: K.BLUE, size: p ? 20 : 26 }); label(c, 'weight ' + fmt(bw, 0) + ' N down', tx, p ? 206 : 242, { size: sz }); var net = F - bw; label(c, air ? 'only gravity acts' : net > 25 ? 'accelerates upward' : net < -25 ? 'accelerates downward' : 'no acceleration', tx, p ? 232 : 270, { color: K.GRN, size: sz });
    label(c, 'force on the ground', tx, gy + (p ? 96 : 78), { color: K.ACC, size: sz }); label(c, F > 8 ? fmt(F, 0) + ' N down' : 'none', tx, gy + (p ? 122 : 107), { color: K.ACC, size: p ? 20 : 26 });
  }
  selfslide(node, b.ctl, 'Through the jump', N, 62, function (v) { return fmt(v / N * TE, 2) + ' s'; }, function (v) { draw(v / N * TE); cur = v; }, function (q) { return Math.min(N, (q % 5.2) / 4.4 * N); });
  var cur = Math.round((J46.tBottom + .10) / TE * N); node._draw = function () { draw(cur / N * TE); }; draw(cur / N * TE);
});


D.boot();

})();
