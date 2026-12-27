/* ============================================================
   EPHE 341 — Projectile motion
   Interactive figures. Needs deck-core.js. No other dependencies.
   The numbers of the four example problems and of the platform jump are the
   rounded ones of the working on the slides.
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
window.CAST = {"stand": "marcus"};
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
/* The colours are the ones of the original drawings: vertical red, horizontal
   green, the resultant blue. Gravity is violet. */
function VV() { var K = C(); return { x: K.GRN, y: K.ACC, r: K.BLUE, g: K.VIO }; }
/* a measuring line with arrows at both ends */
function span(c, x0, y0, x1, y1, col) { var mx = (x0 + x1) / 2, my = (y0 + y1) / 2; arrow(c, mx, my, x0, y0, { color: col, width: 2.4 }); arrow(c, mx, my, x1, y1, { color: col, width: 2.4 }); }
function ground(c, x0, x1, y, K, kind) { c.save(); c.fillStyle = flat(kind || 'g'); c.fillRect(x0, y, x1 - x0, 12); c.restore(); line(c, [[x0, y], [x1, y]], K.INK, 2.4); }

/* ---------------- a body from joint angles, placed by its centre of mass ----
   l trunk lean, legs [hip, knee, foot], arms [shoulder, elbow]; near side first */
function manPts(q) {
  var J = {}, d = [Math.sin(q.l), Math.cos(q.l)], P = function (a, dx, dy) { return [a[0] + dx, a[1] + dy]; }, sh = [d[0] * .49, d[1] * .49], m = [0, 0], W = 0;
  function add(k, a, b) { m[0] += k * (a[0] + b[0]) / 2; m[1] += k * (a[1] + b[1]) / 2; W += k; }
  J.neck = [d[0] * .55, d[1] * .55]; J.head = P(J.neck, .24 * Math.sin(q.l * .55 + (q.n || 0)), .24 * Math.cos(q.l * .55 + (q.n || 0))); add(.497, [0, 0], J.neck); add(.081, J.head, J.head);
  [['L', q.leg[0], q.arm[0]], ['R', q.leg[1], q.arm[1]]].forEach(function (s) {
    var h = s[1][0], k = h - s[1][1], f = s[1][2] || 0, hp = [0, 0], kn = P(hp, .43 * Math.sin(h), -.43 * Math.cos(h)), an = P(kn, .43 * Math.sin(k), -.43 * Math.cos(k)), he = P(an, -.055 * Math.cos(f) + .05 * Math.sin(f), -.055 * Math.sin(f) - .05 * Math.cos(f)), to = P(he, .24 * Math.cos(f), .24 * Math.sin(f)), mt = P(he, .18 * Math.cos(f), .18 * Math.sin(f)), a = s[2][0], e = a + s[2][1], el = P(sh, .28 * Math.sin(a), -.28 * Math.cos(a)), wr = P(el, .25 * Math.sin(e), -.25 * Math.cos(e));
    J['hip' + s[0]] = hp; J['knee' + s[0]] = kn; J['ank' + s[0]] = an; J['heel' + s[0]] = he; J['toe' + s[0]] = to; J['mt' + s[0]] = mt; J['sh' + s[0]] = sh; J['el' + s[0]] = el; J['wr' + s[0]] = wr; add(.1, hp, kn); add(.061, kn, an); add(.028, sh, el); add(.022, el, wr);
  });
  J.com = [m[0] / W, m[1] / W]; J.sole = Math.min(J.heelL[1], J.toeL[1], J.heelR[1], J.toeR[1]) - .035; return J;
}
function man(c, x, y, S, q, o) { o = o || {}; var J = manPts(q), G3 = window.P3 && P3.body ? poseSag(c, function (n) { var p = J[n]; return [x + (p[0] - J.com[0]) * S, y - (p[1] - J.com[1]) * S]; }, S, { who: o.who, alpha: o.alpha, com: o.free ? null : [x, y], tall: o.free ? 0 : o.k ? 0 : J.com[1] - J.sole, k: o.k || 0, dir: 1, sole: .035 }) : null; if (G3) { J.G = G3; return J; } person3(c, function (n) { var p = J[n]; return [x + (p[0] - J.com[0]) * S, y - (p[1] - J.com[1]) * S, n.slice(-1) === 'L' ? .1 : n.slice(-1) === 'R' ? -.1 : 0]; }, S, o); return J; }
function mixq(a, b, u) { u = ease(u); function mx(p, q) { return Array.isArray(p) ? p.map(function (v, i) { return mx(v, q[i]); }) : p + (q - p) * u; } return { l: mx(a.l, b.l), n: mx(a.n || 0, b.n || 0), leg: mx(a.leg, b.leg), arm: mx(a.arm, b.arm) }; }


/* ============================================================
   ONE FLIGHT, seen in different ways (data-q)
   stamps, sym, why, feat, vec, ax
   ============================================================ */
D.register('throw', function (node, d) {
  var q = d.q, wide = q === 'vec', big = q === 'stamps', b = fig(node, wide ? 1180 : 660, wide ? 440 : big ? 520 : 440, 430, wide ? 330 : big ? 410 : 350, false), ax = b.ax, V = VV();
  var CY = q === 'sym' ? 5.2 : 6.2;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, sz = p ? 16 : 20, m = p ? 34 : wide ? 90 : 56, gy = H - (q === 'feat' ? (p ? 82 : 96) : big ? (p ? 84 : 116) : q === 'vec' ? (p ? 62 : 112) : p ? 44 : 60), x0 = big ? (p ? 92 : 126) : m, R = W - m - x0 - (big ? (p ? 6 : 16) : 0), h = big ? (p ? 200 : 268) : Math.min(gy - (p ? 62 : 76), R * (wide ? .27 : .42)), yb = big ? gy - (p ? 116 : 168) : gy, T = 1, i, u = Math.min(1, (s % CY) / (CY - 1.5)), uE = 1; V = VV(); ax.clear();
    function X(u) { return x0 + R * u; } function Y(u) { return yb - 4 * h0 * u * (1 - u); } var h0 = big ? (p ? 108 : 150) : h;
    if (big) { uE = (1 + Math.sqrt(1 + (gy - yb) / h0)) / 2; R = (W - x0 - (p ? 44 : 66)) / uE; }
    u *= uE; var P = []; for (i = 0; i <= 120; i++) P.push([X(uE * i / 120), Y(uE * i / 120)]);
    var kv = (wide ? .09 : big ? .125 : .16) * R, vx = kv, vy = function (u) { return kv * 4 * h0 / R * (1 - 2 * u); };
    ground(c, 0, W, gy, K, 'f'); line(c, P, tint(K.INK.length === 7 ? K.INK : light() ? '#1f2937' : '#e5e7eb', .35), 2.4, [6, 6]);
    function vec(u, on, res) { var x = X(u), y = Y(u), v = vy(u); if (on !== 'r') { arrow(c, x, y, x + vx, y, { color: V.x, width: p ? 4.5 : 6 }); if (Math.abs(v) > 3) arrow(c, x, y, x, y - v, { color: V.y, width: p ? 4.5 : 6 }); if (res) { line(c, [[x + vx, y], [x + vx, y - v], [x, y - v]], K.MUT, 1.4, [3, 4]); } } if (res || on === 'r') arrow(c, x, y, x + vx, y - v, { color: V.r, width: p ? 4.5 : 6 }); }
    if (q === 'stamps') {
      var U = [0, .24, .5, .74, .98, uE], N = 'ABCDEF', Q = { l: .12, leg: [[.24, .08, 0], [-.18, .10, 0]], arm: [[-.6, .4], [1.34, .12]] }, S = p ? 92 : 134, J = manPts(Q), com = J.com[1] - J.sole; man(c, x0 - (J.wrR[0] - J.com[0]) * S, gy - com * S, S, Q, { who: 'priya', free: 1, k: 1.02 }); U.forEach(function (a, i) { if (u < a - .001) return; vec(a, 'a', true); label(c, N[i], X(a) - (i > 4 ? (p ? 18 : 24) : p ? 11 : 15), Y(a) + (i > 3 ? 4 : i ? (p ? 14 : 18) : -16), { size: p ? 17 : 21, align: 'center' }); });
      dot(c, X(u), Y(u), p ? 7 : 9, V.r); var kx = p ? 210 : 330, ky = p ? 18 : 24; [[['v', 'x'], V.x], [['v', 'y'], V.y], [['v', ''], V.r]].forEach(function (k, i) { c.fillStyle = k[1]; c.fillRect(kx + i * (p ? 72 : 110), ky - 5, p ? 20 : 28, 10); subt(c, k[0], kx + i * (p ? 72 : 110) + (p ? 26 : 36), ky, { color: k[1], size: sz + 1 }); }); return;
    }
    if (q === 'sym') {
      line(c, [[X(.5), Y(.5) - 34], [X(.5), gy]], K.BLUE, 2.2, [7, 6]); label(c, 'apex', X(.5) + 12, Y(.5) - 24, { color: K.BLUE, size: sz + 2 }); var w = Math.min(.5, u / 2 * 1.0), L = [], M = []; w = .5 * Math.min(1, u); for (i = 0; i <= 60; i++) { L.push([X(w * i / 60), Y(w * i / 60)]); M.push([X(1 - w * i / 60), Y(1 - w * i / 60)]); } line(c, L, K.GRN, p ? 5 : 6); line(c, M, K.ACC, p ? 5 : 6);
      if (w < .485) { line(c, [[X(w), Y(w)], [X(1 - w), Y(w)]], K.MUT, 1.8, [4, 5]); } dot(c, X(w), Y(w), p ? 7 : 9, K.GRN); dot(c, X(1 - w), Y(1 - w), p ? 7 : 9, K.ACC); label(c, w > .485 ? '' : 'same height', X(.5), Y(w) - 14, { color: K.MUT, size: sz - 2, align: 'center', plate: true }); return;
    }
    if (q === 'why') {
      var sl = 4 * h0, line0 = function (u) { return yb - sl * u; }, um = Math.min(1, (yb - 22) / sl); c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); line(c, [[X(0), yb], [X(um), line0(um)]], K.BLUE, 2.4, [8, 6]); for (i = 1; i <= 9; i++) { var a = i / 9 * uE; if (a > u + .001 || a > um) break; line(c, [[X(a), line0(a)], [X(a), Y(a)]], tint(K.VIO, .55), p ? 3 : 4); } c.restore();
      label(c, 'without gravity', X(um) + 10, line0(um) + 10, { color: K.BLUE, size: sz - 2 }); label(c, 'the fall', X(.25), (line0(.23) + Y(.23)) / 2 + (p ? 4 : 6), { color: K.VIO, size: sz - 2 }); arrow(c, X(0), Y(0), X(0) + kv * 1.15, Y(0) - kv * 1.15 * sl / R, { color: V.r, width: p ? 6 : 8 }); label(c, 'initial velocity', X(0) + kv * (p ? .7 : .8), Y(0) - 16, { color: V.r, size: sz - 1 });
      arrow(c, X(u), Y(u), X(u), Y(u) + (p ? 46 : 62), { color: K.VIO, width: p ? 5.5 : 7 }); dot(c, X(u), Y(u), p ? 8 : 10, K.INK); label(c, 'gravity', X(u) + (u > .8 ? -12 : 12), Y(u) + (p ? 40 : 52), { color: K.VIO, size: sz - 1, plate: true, align: u > .8 ? 'right' : 'left' }); return;
    }
    if (q === 'ax') {
      for (i = 0; i <= 6; i++) { var a = i / 6; if (a > u + .001) break; line(c, [[X(a), Y(a)], [X(a), gy + 20]], K.GRN, 1.8, [4, 5]); dot(c, X(a), Y(a), p ? 5 : 6.5, K.GRN); if (i) label(c, i === 1 || !p ? 'same' : '', (X(a) + X(a - 1 / 6)) / 2, gy + (p ? 28 : 34), { color: K.GRN, size: sz - 2, align: 'center' }); }
      arrow(c, X(u), Y(u), X(u) + (p ? 52 : 76), Y(u), { color: V.x, width: p ? 6 : 8 }); arrow(c, X(u), Y(u), X(u), Y(u) + (p ? 44 : 60), { color: K.VIO, width: p ? 5.5 : 7 }); dot(c, X(u), Y(u), p ? 8 : 10, K.INK); subt(c, ['v', 'x'], X(u) + (p ? 26 : 38), Y(u) - 18, { color: V.x, size: sz + 1, align: 'center' }); label(c, 'g', X(u) - (p ? 20 : 26), Y(u) + (p ? 32 : 44), { color: K.VIO, size: sz + 1, align: 'center' }); subt(c, ['a', 'x', ' = 0'], p ? 10 : 20, p ? 24 : 32, { color: V.x, size: sz + 4 }); return;
    }
    if (q === 'feat') {
      line(c, [[X(.5), Y(.5) - 30], [X(.5), gy + (p ? 44 : 50)]], K.BLUE, 2.2, [7, 6]); label(c, 'apex: v', X(.5) + 12, Y(.5) - 24, { color: K.BLUE, size: sz }); var w0 = wtext(c, 'apex: v', sz); subt(c, ['', 'y', ' = 0'], X(.5) + 13 + w0, Y(.5) - 24, { color: K.BLUE, size: sz });
      var y2 = gy + (p ? 34 : 40); if (u > .02) { span(c, X(0), y2, X(Math.max(.06, Math.min(.5, u))), y2, K.GRN); if (u > .2) label(c, '½ time', X(.25), y2 + 20, { color: K.GRN, size: sz, align: 'center' }); } if (u > .56) { span(c, X(.5), y2, X(u), y2, K.ACC); if (u > .7) label(c, '½ time', X(.75), y2 + 20, { color: K.ACC, size: sz, align: 'center' }); }
      var v0 = vy(0) * .9; function up(x, s, t) { arrow(c, x, gy - (s < 0 ? v0 : 0), x, gy - (s < 0 ? 0 : v0), { color: V.y, width: p ? 5.5 : 7 }); subt(c, t, x + (s > 0 ? -10 : 10), gy - v0 * .62, { color: V.y, size: sz + 1, align: s > 0 ? 'right' : 'left' }); } up(X(0), 1, p ? ['v', 'y'] : ['v', 'y']); if (u > .98) up(X(1), -1, p ? ['−v', 'y'] : ['−v', 'y']);
      dot(c, X(u), Y(u), p ? 7 : 9, K.INK); return;
    }
    /* vec: the components and their sum, at five places, then the ball itself */
    [0, .25, .5, .75, 1].forEach(function (a) { if (u >= a) { c.save(); c.globalAlpha = Math.abs(u - a) < .12 && u < 1 ? .25 : .7; if (u >= 1) c.globalAlpha = 1; vec(a, 'a', true); c.restore(); } }); if (u < 1) vec(u, 'a', true); dot(c, X(u), Y(u), p ? 7 : 10, K.INK); label(c, 'apex', X(.5), Y(.5) - (p ? 22 : 28), { size: sz, align: 'center' });
    var ky = p ? 16 : 24; [['horizontal', V.x], ['vertical', V.y], ['resultant', V.r]].forEach(function (k, i) { var x = (p ? 4 : 20), y = ky + i * (p ? 21 : 30); c.fillStyle = k[1]; c.fillRect(x, y - 5, p ? 20 : 30, 10); label(c, k[0], x + (p ? 27 : 40), y, { color: k[1], size: p ? 15 : 19 }); });
  }, q === 'sym' ? .60 * (CY - 1.5) : q === 'why' ? .52 * 4.7 : q === 'ax' ? .67 * 4.7 : 4.7);
});


/* ============================================================
   THE TWO COMPONENTS SEPARATELY: shadows on the ground and on a wall
   ============================================================ */
D.register('parts', function (node) {
  var b = fig(node, 1180, 500, 430, 420), ax = b.ax, v = 20, a = 55, now = 1.9, raf, t0 = 0, hold = 0;
  function draw() {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, L = p ? 58 : 130, k = Math.min((W - L - 16) / 42.5, (H - (p ? 86 : 96)) / 21.2), gy = H - (p ? 58 : 66), th = a * Math.PI / 180, vx = v * Math.cos(th), vy = v * Math.sin(th), T = 2 * vy / G, t = Math.min(now, T), i, P = [], X = function (t) { return L + vx * t * k; }, Y = function (t) { return gy - (vy * t - G / 2 * t * t) * k; }, wx = p ? 26 : 62, fy = gy + (p ? 30 : 34), sz = p ? 16 : 19; ax.clear();
    ground(c, L - 14, W, gy, K, 'f'); line(c, [[L - 14, 10], [L - 14, gy]], K.INK, 2.4); for (i = 0; i <= 90; i++) P.push([X(T * i / 90), Y(T * i / 90)]); line(c, P, tint(light() ? '#1f2937' : '#e5e7eb', .35), 2.4, [6, 6]);
    for (i = 0; i * .5 <= t + 1e-6; i++) { var q = i * .5; c.save(); c.globalAlpha = .75; line(c, [[X(q), Y(q)], [X(q), fy]], V.x, 1.3, [3, 5]); line(c, [[X(q), Y(q)], [wx, Y(q)]], V.y, 1.3, [3, 5]); c.restore(); dot(c, X(q), fy, p ? 4.5 : 6, V.x); dot(c, wx, Y(q), p ? 4.5 : 6, V.y); dot(c, X(q), Y(q), p ? 4.5 : 6, K.MUT); }
    var x = X(t), y = Y(t), s = p ? 2.6 : 5.2, vv = vy - G * t; arrow(c, x, y, x + vx * s, y, { color: V.x, width: p ? 5 : 7 }); if (Math.abs(vv) > .5) arrow(c, x, y, x, y - vv * s, { color: V.y, width: p ? 5 : 7 }); dot(c, x, fy, p ? 7 : 9, V.x); dot(c, wx, y, p ? 7 : 9, V.y); dot(c, x, y, p ? 8 : 10, K.INK);
    label(c, p ? 'horizontal: even steps' : 'horizontal: the same distance every half second', p ? W - 4 : W - 6, fy + (p ? 18 : 21), { color: V.x, size: p ? 15 : 18, align: 'right' }); if (p) { label(c, 'vertical', L, 14, { color: V.y, size: 15 }); } else { label(c, 'vertical: slows down,', L + 6, 20, { color: V.y, size: 18 }); label(c, 'stops, and falls', L + 6, 43, { color: V.y, size: 18 }); }
    subt(c, ['v', 'x', ' = ' + fmt(vx, 1) + ' m/s'], W - 6, p ? 14 : 20, { color: V.x, size: sz, align: 'right' }); subt(c, ['v', 'y', ' = ' + num(Math.abs(vv) < .05 ? 0 : vv, 1) + ' m/s'], W - 6, p ? 38 : 50, { color: V.y, size: sz, align: 'right' }); label(c, 't = ' + fmt(t, 1) + ' s', W - 6, p ? 62 : 80, { size: sz, align: 'right' });
  }
  slider(b.ctl, 'Speed', 10, 20, 1, v, function (q) { return d0(q) + ' m/s'; }, function (q) { v = q; draw(); }); slider(b.ctl, 'Angle', 20, 85, 1, a, function (q) { return d0(q) + '°'; }, function (q) { a = q; draw(); });
  function loop(ts) { if (!t0) t0 = ts; var T = 2 * v * Math.sin(a * Math.PI / 180) / G; now = ((ts - t0) / 1000 * .7) % (T + .9); draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; t0 = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); now = 1.9; draw(); }; node._draw = draw; draw();
});


/* ============================================================
   STRAIGHT UP: 6 seconds in the air (data-q)
   ask, ball, three, which, pin, h
   ============================================================ */
D.register('toss', function (node, d) {
  var q = d.q, sl = q === 'h', b = fig(node, 660, q === 'three' ? 640 : sl ? 520 : 500, 430, q === 'three' ? 600 : 420, sl ? undefined : false), ax = b.ax, T0 = 6;
  function ballAt(c, x, yT, yB, t, T, K, V, top, p, arr) { var f = function (t) { return G / 2 * t * (T - t); }, y = yB - f(t) / top * (yB - yT), v = G * (T / 2 - t); line(c, [[x, yB], [x, yT]], K.GRID, 3); ground(c, x - (p ? 28 : 48), x + (p ? 28 : 48), yB + (p ? 9 : 12), K, 'f'); if (arr) { var k = (p ? 2.1 : 3); if (Math.abs(v) > 1) arrow(c, x, y, x, y - v * k, { color: V.y, width: p ? 5.5 : 7 }); } c.fillStyle = BB; c.strokeStyle = shade(BB, -.35); c.lineWidth = 2; c.beginPath(); c.arc(x, y, p ? 9 : 12, 0, 7); c.fill(); c.stroke(); return [y, v]; }
  function draw(s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, T = T0, t = Math.min(T, (s % (T * .75 + 1.2)) / .75), sz = p ? 16 : 19, i, vo = G * T / 2, h = vo * vo / 2 / G; ax.clear();
    if (q === 'ball') {
      var yT = p ? 60 : 76, yB = H - (p ? 34 : 44), x = W * .36, r = ballAt(c, x, yT, yB, t, T, K, V, h, p, true), ax2 = W * .60; arrow(c, ax2, r[0] - (p ? 26 : 34), ax2, r[0] + (p ? 26 : 34), { color: V.g, width: p ? 7 : 9 }); label(c, 'acceleration', ax2 + 16, r[0] - 10, { color: V.g, size: sz + 1 }); label(c, 'always the same', ax2 + 16, r[0] + (p ? 12 : 16), { color: K.MUT, size: sz - 1 }); var going = r[1] > 1 ? 'going up' : r[1] < -1 ? 'going down' : 'stops for an instant'; label(c, 'velocity', x - 18, r[0] - 10, { color: V.y, size: sz + 1, align: 'right' }); label(c, p ? (Math.abs(r[1]) > 1 ? going : 'stops') : (Math.abs(r[1]) > 1 ? going : 'zero'), x - 18, r[0] + (p ? 12 : 16), { color: K.MUT, size: sz - 1, align: 'right' }); return;
    }
    var bx = p ? 34 : 66, L = p ? 104 : 190, R = W - 14; function g(y0, y1, lo, hi, yt, name, col, last) { part(ax, L, y0, R, y1, 0, sl ? 8.4 : 6.4, lo, hi); ax.frame({ grid: true, xticks: last ? (sl ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 2, 3, 4, 5, 6]) : [], yticks: yt, yfmt: d0, xlabel: last ? 'Time (s)' : '' }); if (lo < 0) line(c, [[L, ax.Y(0)], [R, ax.Y(0)]], K.INK, 1.6); label(c, name, L + 2, y0 - 17, { color: col, size: p ? 16 : 18 }); }
    var fd = function (x) { return G / 2 * x * (T - x); }, fv = function (x) { return vo - G * x; };
    if (q === 'three') {
      var gp = p ? 40 : 44, hh = (H - 34 - 50 - 2 * gp) / 3, y = 34; g(y, y + hh, -14, 4, [-10, 0], 'acceleration (m/s²)', V.g); ax.fn(function () { return -G; }, { from: 0, to: T, color: tint(V.g, .3), width: 3 }); ax.fn(function () { return -G; }, { from: 0, to: t, color: V.g, width: 4.5 }); ax.dots([[t, -G]], { color: V.g, r: 7 }); label(c, '−9.81', R, y - 17, { color: V.g, size: sz, align: 'right' }); y += hh + gp;
      g(y, y + hh, -34, 34, [-30, 0, 30], 'velocity (m/s)', V.y); ax.fn(fv, { from: 0, to: T, color: tint(V.y, .3), width: 3 }); ax.fn(fv, { from: 0, to: t, color: V.y, width: 4.5 }); ax.dots([[t, fv(t)]], { color: V.y, r: 7 }); y += hh + gp;
      g(y, y + hh, 0, 48, [0, 20, 40], 'displacement (m)', K.BLUE, true); ax.fn(fd, { from: 0, to: T, color: tint(K.BLUE, .3), width: 3 }); ax.fn(fd, { from: 0, to: t, color: K.BLUE, width: 4.5 }); ax.dots([[t, fd(t)]], { color: K.BLUE, r: 7 }); ballAt(c, bx, 60, H - 60, t, T, K, V, h, p, true); return;
    }
    if (q === 'ask' || q === 'h') {
      var top = sl ? 80 : 50; g(40, H - 50, 0, top, sl ? [0, 20, 40, 60, 80] : [], sl ? 'displacement (m)' : 'Y displacement (m)', K.BLUE, true); ax.fn(fd, { from: 0, to: T, color: tint(K.BLUE, .35), width: 3 }); ax.fn(fd, { from: 0, to: t, color: K.BLUE, width: 4.5 }); ballAt(c, bx, 40, H - 50, t, T, K, V, top, p, false);
      if (!sl) { for (i = 0; i <= T; i++) if (i <= t + .01) dot(c, ax.X(i), ax.Y(fd(i)), p ? 6 : 8, K.BLUE); var x0 = bx, yy = H - 50; arrow(c, x0, yy, x0, yy - (p ? 70 : 96), { color: V.y, width: p ? 5.5 : 7 }); subt(c, ['v', 'oy', ' = ?'], p ? 6 : 16, 16, { color: V.y, size: p ? 17 : 21 }); }
      else { line(c, [[L, ax.Y(h)], [ax.X(T / 2), ax.Y(h)], [ax.X(T / 2), ax.Y(0)]], K.ACC, 2.2, [6, 5]); ax.dots([[t, fd(t)]], { color: K.BLUE, r: 7 }); dot(c, ax.X(T / 2), ax.Y(h), p ? 7 : 8, K.ACC); label(c, 'apex: ' + (T === 6 ? '44.145' : fmt(h, 1)) + ' m', ax.X(T / 2) + 14, Math.max(30, ax.Y(h) - 16), { color: K.ACC, size: p ? 17 : 21, plate: true }); label(c, 't = ' + fmt(T / 2, 1) + ' s', ax.X(T / 2) + 10, ax.Y(0) - 16, { color: K.ACC, size: sz, plate: true }); }
      return;
    }
    /* the velocity line: the slope is known, the place is not */
    g(40, H - 50, -50, 62, [-40, -20, 0, 20, 40, 60], 'velocity (m/s)', V.y, true); var e = q === 'pin' ? ease((s % 8 - .8) / 2.4) : 0, w = q === 'pin' ? (52 + (vo - 52) * e) : vo + 21 * Math.sin((s % 1000) * .8 + .9), F = function (x) { return w - G * x; }; line(c, [[ax.X(6), 40], [ax.X(6), H - 50]], K.MUT, 1.8, [4, 5]); ax.fn(F, { from: 0, to: 6, color: V.y, width: 5 });
    ax.dots([[0, w]], { color: V.y, r: 8 }); if (q === 'which') { subt(c, ['v', 'oy', ' = ?'], ax.X(0) + 14, ax.Y(w) - 8, { color: V.y, size: p ? 18 : 23 }); label(c, 'slope −9.81', ax.X(3.1) + 8, ax.Y(F(3.1)) - 20, { color: K.INK, size: sz, plate: true }); label(c, 'where does the line go?', R, 23, { color: K.MUT, size: p ? 15 : 18, align: 'right' }); return; }
    dot(c, ax.X(3), ax.Y(0), p ? 8 : 10, K.BLUE); subt(c, ['at the apex, v', 'y', ' = 0'], ax.X(3) + (p ? 6 : 14), ax.Y(0) - (p ? 52 : 46), { color: K.BLUE, size: sz, plate: true }); if (e > .98) subt(c, ['v', 'oy', ' = 29.43 m/s'], ax.X(0) + 14, ax.Y(vo) - 24, { color: V.y, size: p ? 18 : 23, plate: true });
  }
  if (sl) { var cur = 0, rf, t1 = 0, S1 = slider(b.ctl, 'Flight time', 2, 8, .5, 6, function (v) { return fmt(v, 1) + ' s'; }, function (v) { T0 = v; draw(cur); }); void S1; node._start = function () { cancelAnimationFrame(rf); if (still()) return; t1 = 0; (function f(ts) { if (!t1) t1 = ts || performance.now(); cur = ((ts || t1) - t1) / 1000; draw(cur); rf = requestAnimationFrame(f); })(); }; node._stop = function () { cancelAnimationFrame(rf); cur = 6; draw(4.5); }; node._draw = function () { draw(cur || 4.5); }; draw(4.5); return; }
  plays(node, draw, { ask: 4.5, ball: 1.1, three: 1.35, which: .02, pin: 5 }[q]);
});


/* ============================================================
   HORIZONTAL: no acceleration, one velocity, equal steps
   ============================================================ */
D.register('horiz', function (node) {
  var b = fig(node, 660, 600, 430, 580, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, t = Math.min(4, (s % 5.6) * .9), L = 64, R = W - 14, gp = p ? 40 : 44, y = 34, hh = (H - 34 - 50 - 2 * gp) / 3, vx = 10; ax.clear();
    [['acceleration (m/s²)', V.g, function () { return 0; }, -5, 5, [0], ['a', 'x', ' = 0']], ['velocity (m/s)', V.x, function () { return vx; }, 0, 15, [0, 10], ['v', 'x', ' = v'], 'ox'], ['displacement (m)', K.BLUE, function (t) { return vx * t; }, 0, 44, [0, 20, 40], ['d', 'x', ' = v'], 'ox', 't']].forEach(function (r, i) {
      part(ax, L, y, R, y + hh, 0, 4.2, r[3], r[4]); ax.frame({ grid: true, xticks: i === 2 ? [0, 1, 2, 3, 4] : [], yticks: r[5], yfmt: d0, xlabel: i === 2 ? 'Time (s)' : '' }); label(c, r[0], L + 2, y - 17, { color: r[1], size: p ? 16 : 18 }); subt(c, r[6].concat(r[7] ? [r[7]] : []).concat(r[8] ? [r[8]] : []), R, y - 17, { color: r[1], size: p ? 17 : 20, align: 'right' }); ax.fn(r[2], { from: 0, to: 4, color: tint(r[1], .3), width: 3 }); ax.fn(r[2], { from: 0, to: t, color: r[1], width: 4.5 }); ax.dots([[t, r[2](t)]], { color: r[1], r: 7 }); y += hh + gp;
    });
  }, 4.5);
});


/* ============================================================
   THE ANGLE OF RELEASE: 45 degrees for distance, 90 for height
   ============================================================ */
D.register('angle', function (node) {
  var b = fig(node, 1180, 500, 430, 700), ax = b.ax, v = 20, y0 = 0, cur = 45, FAN = [15, 30, 45, 60, 75];
  function fl(a) { var r = a * Math.PI / 180, vx = v * Math.cos(r), vy = v * Math.sin(r), T = (vy + Math.sqrt(vy * vy + 2 * G * y0)) / G; return { vx: vx, vy: vy, T: T, R: vx * T, H: y0 + vy * vy / 2 / G }; }
  function best() { var a, m = 0, k = 45; for (a = 30; a <= 60; a += .1) { var r = fl(a).R; if (r > m) { m = r; k = a; } } return k; }
  function draw() {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, x1 = p ? W - 12 : 690, k = (x1 - 58) / 45, gy = p ? 268 : 400, X = function (x) { return 58 + x * k; }, Y = function (y) { return gy - y * k; }, me = fl(cur), sz = p ? 16 : 19; ax.clear();
    function path(f, col, w, dash) { var P = [], i; for (i = 0; i <= 80; i++) { var t = f.T * i / 80; P.push([X(f.vx * t), Y(y0 + f.vy * t - G / 2 * t * t)]); } line(c, P, col, w, dash); return P; }
    FAN.forEach(function (a) { var f = fl(a), P = path(f, K.MUT, 1.8, [5, 5]), q = P[a > 50 ? 26 : 34]; if (Math.abs(a - cur) > 5) label(c, a + '°', q[0], q[1] - 10, { color: K.MUT, size: p ? 15 : 16, align: 'center', plate: true }); });
    ground(c, 40, x1, gy, K, 'f'); if (y0) { line(c, [[X(0), gy], [X(0), Y(y0)]], K.INK, 5); }
    path(me, K.BLUE, p ? 4.5 : 6); var r = cur * Math.PI / 180, al = p ? 62 : 96; arrow(c, X(0), Y(y0), X(0) + al * Math.cos(r), Y(y0) - al * Math.sin(r), { color: K.BLUE, width: p ? 6 : 8 }); if (me.R > 2) { span(c, X(0), gy + (p ? 28 : 34), X(me.R), gy + (p ? 28 : 34), K.ACC); } label(c, 'distance ' + fmt(me.R, 1) + ' m', p ? X(0) : X(Math.max(8, me.R / 2)), gy + (p ? 50 : 60), { color: K.ACC, size: sz, align: p ? 'left' : 'center' }); var ap = [X(me.vx * me.vy / G), Y(me.H)]; line(c, [[ap[0], ap[1]], [ap[0], gy]], K.GRN, 1.8, [4, 5]); dot(c, ap[0], ap[1], 6, K.GRN); label(c, 'height ' + fmt(me.H, 1) + ' m', p ? W - 10 : Math.min(ap[0] + 14, x1 - 110), p ? gy + 50 : Math.max(20, ap[1] - 16), { color: K.GRN, size: sz, align: p ? 'right' : 'left', plate: !p });
    part(ax, p ? 58 : 790, p ? 386 : 50, W - 12, H - 50, 0, 90, 0, 48); ax.frame({ grid: true, xticks: [0, 15, 30, 45, 60, 75, 90], yticks: [0, 10, 20, 30, 40], xfmt: function (v) { return v + '°'; }, xlabel: 'Angle of release' }); var lx = p ? 58 : 790, ly = p ? 366 : 26; label(c, 'distance (m)', lx + 2, ly, { color: K.ACC, size: 17 }); label(c, 'height (m)', W - 12, ly, { color: K.GRN, size: 17, align: 'right' });
    ax.fn(function (a) { return fl(a).R; }, { from: 0, to: 89.99, color: K.ACC, width: 4 }); ax.fn(function (a) { return fl(a).H; }, { from: 0, to: 90, color: K.GRN, width: 4 }); var bt = best(); line(c, [[ax.X(bt), ax.Y(0)], [ax.X(bt), ax.Y(fl(bt).R)]], K.ACC, 1.8, [4, 5]); label(c, 'best ' + (Math.abs(bt - 45) < .15 ? '45' : fmt(bt, 0)) + '°', ax.X(bt) + 7, ax.Y(3), { color: K.ACC, size: 16, plate: true }); ax.dots([[cur, me.R]], { color: K.ACC, r: 8 }); ax.dots([[cur, me.H]], { color: K.GRN, r: 8 });
  }
  selfslide(node, b.ctl, 'Angle', 90, 45, function (q) { return d0(q) + '°'; }, function (q) { cur = q; draw(); }, function (t) { return 47 - 40 * Math.cos(t * .42 + 1.52); });
  keepOut(seg(ctlRow(b.ctl), [[0, 'from the ground'], [2.1, 'from 2.1 m, like a shot put']], 0, function (q) { y0 = q; draw(); })); node._draw = draw; draw();
});


/* ============================================================
   d = ½(v0 + vf)t AS AN AREA: the trapezoid under the velocity line
   ============================================================ */
D.register('trap', function (node) {
  var b = fig(node, 600, 500, 430, 400, false), ax = b.ax;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, v0 = 3, vf = 9, T = 4, m = 6, e = ease((s % 7 - 1.6) / 1.8) * (1 - ease((s % 7 - 6.2) / .7)), sz = p ? 17 : 21, y = function (t) { var q = v0 + (vf - v0) * t / T; return q + (m - q) * e; }; ax.clear(); part(ax, 58, 34, W - (p ? 40 : 54), H - 50, 0, 4.0, 0, 10.5); ax.frame({ xticks: [], yticks: [] }); label(c, 'velocity', 60, 16, { size: 17 }); label(c, 'Time', (58 + W - 40) / 2, H - 14, { size: 17, align: 'center' });
    fillTo(ax, [[0, y(0)], [T, y(T)]], 0, tint(K.ORG, .28)); ax.poly([[0, v0], [T, vf]], { color: K.BLUE, width: 5 }); if (e > .02) ax.poly([[0, y(0)], [T, y(T)]], { color: K.ORG, width: 4, dash: [8, 6] }); line(c, [[ax.X(T), ax.Y(0)], [ax.X(T), ax.Y(vf)]], K.INK, 1.8, [4, 5]);
    subt(c, ['v', '0'], 48, ax.Y(v0), { color: K.BLUE, size: sz + 2, align: 'right' }); subt(c, ['v', 'f'], ax.X(T) + 10, ax.Y(vf), { color: K.BLUE, size: sz + 2 }); label(c, 't', ax.X(T), H - 32, { size: sz, align: 'center' }); if (e > .9) subt(c, ['½ (v', '0', ' + v', 'f', ')'], ax.X(.18), ax.Y(m) - 20, { color: K.ORG, size: sz }); label(c, 'd = the area', ax.X(2.2), ax.Y(1.7), { size: sz, align: 'center' });
  }, 4.5);
});


/* ============================================================
   A VELOCITY AND ITS TWO COMPONENTS (data-v, data-a, data-x, data-y)
   ============================================================ */
D.register('tri', function (node, d) {
  var b = fig(node, 560, 460, 430, 340, false), ax = b.ax, a = +d.a, r = a * Math.PI / 180;
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, sz = p ? 19 : 24, L = Math.min((W - (p ? 120 : 150)) / Math.cos(r), (H - (p ? 110 : 150)) / Math.sin(r)), x0 = p ? 44 : 56, y0 = H - (p ? 56 : 76), q = s % 7, e1 = ease((q - .3) / 1), e2 = ease((q - 1.6) / 1), e3 = ease((q - 2.9) / 1), x1 = x0 + L * Math.cos(r), y1 = y0 - L * Math.sin(r); ax.clear();
    line(c, [[x0, y0], [W - 10, y0]], K.GRID, 2); line(c, [[x0, y0], [x0, 20]], K.GRID, 2);
    if (e2 > .02) { line(c, [[x1, y1], [x1, y1 + (y0 - y1) * e2]], K.MUT, 1.8, [5, 5]); arrow(c, x0, y0, x0 + (x1 - x0) * e2, y0, { color: V.x, width: p ? 7 : 9 }); if (e2 > .95) label(c, d.x + ' m/s', (x0 + x1) / 2, y0 + (p ? 28 : 36), { color: V.x, size: sz, align: 'center' }); }
    if (e3 > .02) { line(c, [[x1, y1], [x1 - (x1 - x0) * e3, y1]], K.MUT, 1.8, [5, 5]); arrow(c, x0, y0, x0, y0 - (y0 - y1) * e3, { color: V.y, width: p ? 7 : 9 }); if (e3 > .95) label(c, d.y + ' m/s', x0 - (p ? 34 : 40), y1 - (p ? 20 : 26), { color: V.y, size: sz }); }
    arrow(c, x0, y0, x0 + (x1 - x0) * e1, y0 + (y1 - y0) * e1, { color: V.r, width: p ? 8 : 11 }); if (e1 > .9) { label(c, d.v + ' m/s', x1 - (p ? 14 : 20), y1 - (p ? 20 : 26), { color: V.r, size: sz, align: 'center' }); c.save(); c.strokeStyle = K.INK; c.lineWidth = 2.2; c.beginPath(); c.arc(x0, y0, p ? 72 : 100, -r, 0); c.stroke(); c.restore(); label(c, a + '°', x0 + (p ? 90 : 122) * Math.cos(r / 2), y0 - (p ? 90 : 122) * Math.sin(r / 2), { size: sz - 2, align: 'center' }); }
  }, 5);
});


/* ============================================================
   PROBLEM 1: the hammer seen from above, 22.09 m/s for 3.95 s
   ============================================================ */
D.register('hammer', function (node, d) {
  var q = d.q, all = q === 'all', b = fig(node, all ? 1180 : 660, all ? 520 : 440, 430, all ? 620 : 400, false), ax = b.ax, v = 22.09, T = 3.95, D1 = 87.26, WR = 86.74;
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, t = Math.min(T, (s % 6.6) / 4.4 * T), x = v * t, done = t >= T, sz = p ? 16 : 19, w = W, h = all ? (p ? 280 : 270) : H, k = (w - (p ? 50 : 70)) / 96, x0 = p ? 22 : 34, y0 = h / 2 + (p ? 12 : 10), an = Math.min(.302, Math.atan((h / 2 - 34) / (90 * k))), i; ax.clear();
    /* the sector */
    c.save(); c.fillStyle = flat('f'); c.beginPath(); c.moveTo(x0, y0); c.arc(x0, y0, 95 * k, -an, an); c.closePath(); c.fill(); c.strokeStyle = light() ? '#fff' : '#9db3a5'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0 + 95 * k * Math.cos(an), y0 - 95 * k * Math.sin(an)); c.lineTo(x0, y0); c.lineTo(x0 + 95 * k * Math.cos(an), y0 + 95 * k * Math.sin(an)); c.stroke(); c.restore();
    [20, 40, 60, 80].forEach(function (m) { c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .7; c.lineWidth = 1.5; c.beginPath(); c.arc(x0, y0, m * k, -an, an); c.stroke(); c.restore(); label(c, m + (p ? '' : ' m'), x0 + m * k * Math.cos(an), y0 + m * k * Math.sin(an) + 15, { color: K.MUT, size: p ? 15 : 16, align: 'center' }); });
    c.save(); c.strokeStyle = K.ORG; c.lineWidth = 3.4; c.setLineDash([7, 5]); c.beginPath(); c.arc(x0, y0, WR * k, -an, an); c.stroke(); c.restore(); label(c, 'world record 86.74 m', w - 6, 16, { color: K.ORG, size: p ? 15 : 18, align: 'right' }); c.fillStyle = '#c9c4b8'; c.beginPath(); c.arc(x0, y0, p ? 9 : 12, 0, 7); c.fill();
    line(c, [[x0, y0], [x0 + x * k, y0]], tint(K.INK.length === 7 ? K.INK : '#e5e7eb', .4), 2.4, [6, 5]); if (!done) arrow(c, x0 + x * k, y0, x0 + x * k + (p ? 56 : 84), y0, { color: V.x, width: p ? 6 : 8 }); label(c, '22.09 m/s', Math.min(x0 + x * k + (p ? 12 : 16), w - (p ? 80 : 120)), y0 - (p ? 22 : 26), { color: V.x, size: sz + 1, plate: true }); c.fillStyle = light() ? '#374151' : '#cbd5e1'; c.beginPath(); c.arc(x0 + x * k, y0, p ? 7 : 10, 0, 7); c.fill();
    label(c, 't = ' + fmt(t, 2) + ' s', p ? 4 : 10, 16, { size: sz + 2 }); if (!all) { label(c, q === 'given' ? 'd = ?' : 'd = ' + fmt(done ? D1 : x, 2) + ' m', p ? 4 : 10, h - (p ? 14 : 18), { color: K.BLUE, size: p ? 21 : 28 }); return; }
    /* distance against time, and the last metre */
    var y1 = h + (p ? 44 : 34), gx = p ? 56 : 64, gr = p ? W - 14 : 560; part(ax, gx, y1, gr, H - 50, 0, 4.3, 0, 100); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4], yticks: [0, 50, 100], xlabel: '' }); label(c, 'Time (s)', (gx + gr) / 2, H - 12, { size: 16, align: 'center' }); label(c, 'horizontal displacement (m)', gx + 2, y1 - 16, { color: K.BLUE, size: p ? 16 : 17 }); ax.poly([[0, WR], [4.3, WR]], { color: K.ORG, width: 2.4, dash: [7, 5] }); ax.poly([[0, 0], [t, x]], { color: K.BLUE, width: 4.5 }); ax.dots([[t, x]], { color: K.BLUE, r: 7 }); if (p) { label(c, done ? '87.26 m: 0.52 m past the record' : 'd = ' + fmt(x, 2) + ' m', W - 14, H - 74, { color: K.BLUE, size: 17, align: 'right', plate: true }); return; }
    var zx = 680, zw = W - zx - 20, zy = y1 + 66, z = function (m) { return zx + (m - 86) / 2 * zw; }; label(c, 'the last two metres', zx, y1 - 4, { color: K.MUT, size: 17 }); c.fillStyle = flat('f'); c.fillRect(zx, zy - 26, zw, 52); [86, 87, 88].forEach(function (m) { line(c, [[z(m), zy - 26], [z(m), zy + 26]], K.MUT, 1.6); label(c, m + ' m', z(m), zy + 44, { color: K.MUT, size: 16, align: m === 86 ? 'left' : m === 88 ? 'right' : 'center' }); }); line(c, [[z(WR), zy - 34], [z(WR), zy + 28]], K.ORG, 4, [7, 5]); if (x > 86) { c.fillStyle = light() ? '#374151' : '#cbd5e1'; c.beginPath(); c.arc(z(done ? D1 : x), zy, 11, 0, 7); c.fill(); }
    label(c, 'd = ' + fmt(done ? D1 : x, 2) + ' m', zx, H - 62, { color: K.BLUE, size: 30 }); if (done) label(c, '0.52 m past the world record', zx, H - 24, { color: K.ORG, size: 21 });
  }, 5);
});


/* ============================================================
   PROBLEM 2: the high jump, 4.3 m/s straight up from 1 m (data-q: given, both, rise, all).
   The point is the centre of mass; the record since July 2024 is 2.10 m.
   ============================================================ */
D.register('hj', function (node, d) {
  var q = d.q, all = q === 'all', b = fig(node, all ? 1180 : 600, all ? 500 : 500, 430, all ? 640 : 420, false), ax = b.ax, v0 = 4.3, T = .438, BAR = 2.10, Y0 = 1, Hh = 1.94, UP = { l: .04, n: -.05, leg: [[-.10, .04, -.75], [1.15, 1.5, .1]], arm: [[2.7, .25], [2.4, .4]] };
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, t = Math.min(T, (s % 4.6) / 2.9 * T), u = t / T, y = Y0 + (Hh - Y0) * (1 - (1 - u) * (1 - u)), v = v0 * (1 - u), done = u >= 1, sz = p ? 16 : 19, w = all ? (p ? W : 520) : W, h = all && p ? 330 : H, gy = h - (p ? 26 : 34), k = (gy - (p ? 40 : 54)) / 2.3, Y = function (m) { return gy - m * k; }, sx = p ? 150 : 190, ex = w - (p ? 64 : 80), mx = (sx + ex) / 2; ax.clear();
    ground(c, all ? 0 : 0, w, gy, K, 'g'); [sx, ex].forEach(function (x) { line(c, [[x, gy], [x, Y(2.25)]], K.MUT, p ? 5 : 7); }); c.save(); c.strokeStyle = '#d9a400'; c.lineCap = 'round'; c.lineWidth = p ? 6 : 8; c.beginPath(); c.moveTo(sx, Y(BAR)); c.lineTo(ex, Y(BAR)); c.stroke(); c.restore(); label(c, '2.10 m', p ? 4 : 10, Y(BAR), { color: K.ORG, size: p ? 18 : 22 }); label(c, 'the record', p ? 4 : 10, Y(BAR) + (p ? 21 : 25), { color: K.MUT, size: p ? 15 : 17 });
    var J = manPts(UP); man(c, mx, Y(Y0), k * Y0 / (J.com[1] - J.sole), UP, { alpha: u < .02 ? .95 : .36, who: 'amara' }); line(c, [[p ? 44 : 62, Y(Y0)], [mx, Y(Y0)]], K.MUT, 1.8, [6, 5]); label(c, '1 m', p ? 4 : 10, Y(Y0), { size: p ? 18 : 22 }); line(c, [[mx, Y(Y0)], [mx, Y(y)]], tint(K.BLUE, .5), 3, [5, 5]); if (v > .25) arrow(c, mx, Y(y), mx, Y(y) - v * (p ? 19 : 27), { color: V.y, width: p ? 6 : 8 }); c.fillStyle = BA; c.strokeStyle = shade(BA, -.35); c.lineWidth = 2; c.beginPath(); c.arc(mx, Y(y), p ? 10 : 13, 0, 7); c.fill(); c.stroke();
    subt(c, ['v', 'y', ' = ' + fmt(done ? 0 : v, 2) + ' m/s'], mx + (p ? 18 : 26), Math.min(gy - 14, Y(y) + 4), { color: V.y, size: sz, plate: true }); if (q !== 'given' && (done || q === 'time')) { if (q !== 'time') { var qx = mx - (p ? 42 : 62), rise = q === 'rise'; span(c, qx, rise ? Y(Y0) : gy, qx, Y(y), K.BLUE); label(c, rise ? '0.94 m' : '1.94 m', qx - 8, Y(rise ? 1.5 : .5), { color: K.BLUE, size: p ? 17 : 22, align: 'right', plate: true }); } label(c, 't = ' + fmt(t, 3) + ' s', mx + (p ? 18 : 26), Math.min(gy - 14, Y(y) + 4) + (p ? 22 : 28), { size: sz, plate: true }); }
    if (!all) return; var gx = p ? 56 : 620, y0 = p ? 384 : 44; part(ax, gx, y0, W - 14, H - 50, 0, .9, 0, 2.3); ax.frame({ grid: true, xticks: [0, .2, .4, .6, .8], yticks: [0, .5, 1, 1.5, 2], xfmt: function (v) { return v.toFixed(1); }, yfmt: function (v) { return v.toFixed(1); }, xlabel: 'Time (s)' }); label(c, p ? 'centre of mass (m)' : 'height of the centre of mass (m)', gx + 2, y0 - 18, { color: K.BLUE, size: 17 }); ax.poly([[0, BAR], [.9, BAR]], { color: '#d9a400', width: 4 }); label(c, 'record 2.10 m', W - 16, ax.Y(BAR) - 16, { color: K.ORG, size: 16, align: 'right' });
    var f = function (t) { var u = t / T; return Y0 + (Hh - Y0) * (1 - (1 - u) * (1 - u)); }; ax.fn(f, { from: 0, to: .9, color: tint(K.BLUE, .3), width: 3 }); ax.fn(f, { from: 0, to: t, color: K.BLUE, width: 5 }); ax.dots([[t, y]], { color: K.BLUE, r: 8 }); if (done) { line(c, [[ax.X(0), ax.Y(Hh)], [ax.X(T), ax.Y(Hh)], [ax.X(T), ax.Y(0)]], K.MUT, 1.8, [4, 5]); label(c, '1.94 m at 0.438 s', ax.X(T) - (p ? 0 : 0), ax.Y(Hh) + 30, { color: K.BLUE, size: p ? 17 : 20, align: 'center', plate: true }); label(c, '0.16 m short', ax.X(T), ax.Y(1.0), { color: K.ACC, size: p ? 18 : 23, align: 'center', plate: true }); }
  }, 3.2);
});


/* ============================================================
   PROBLEMS 3 AND 4: a kick and a home run. The flight at its true shape, and
   under it the part of it that a slide works out.
   data-p: soccer, baseball   data-q: steps, up, height, down, total, dist, all
   All numbers are the rounded ones of the working.
   ============================================================ */
var PRB = {
  soccer: { vx: 19.0, vy: 8.9, y0: 0, up: .91, dn: .91, T: 1.82, h: 4.04, d: 34.6, xm: 38, ym: 5, xt: [0, 10, 20, 30], ht: [0, 1, 2, 3, 4], tt: [0, .5, 1, 1.5], tm: 2.05, hm: 5, dt: [0, 10, 20, 30], dm: 40, ts: '1.82 s', us: '0.91 s', hs: '4.04 m', ds: '34.6 m', a: 25 },
  baseball: { vx: 26.6, vy: 20.0, y0: 1.2, up: 2.04, dn: 2.10, T: 4.14, h: 21.6, d: 110.1, xm: 120, ym: 24, xt: [0, 25, 50, 75, 100], ht: [0, 5, 10, 15, 20], tt: [0, 1, 2, 3, 4], tm: 4.7, hm: 25, dt: [0, 40, 80, 120], dm: 125, ts: '4.14 s', us: '2.04 s', hs: '21.6 m', ds: '110.1 m', a: 37 }
};
D.register('prob', function (node, d) {
  var P = PRB[d.p], q = d.q, all = q === 'all', bs = d.p === 'baseball', b = fig(node, all ? 1180 : 660, all ? 600 : 560, 430, all ? 810 : 500, false), ax = b.ax, RT = 3.4;
  function hy(t) { return t <= P.up ? P.y0 + (P.h - P.y0) * (1 - Math.pow(1 - t / P.up, 2)) : P.h * (1 - Math.pow((t - P.up) / P.dn, 2)); }
  function ball(c, x, y, r) { c.save(); c.fillStyle = '#fff'; c.strokeStyle = '#374151'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); if (bs) { c.strokeStyle = '#c0392b'; c.lineWidth = 1.6; [-1, 1].forEach(function (s) { c.beginPath(); c.arc(x + s * r * 1.25, y, r * .85, s > 0 ? 2.45 : -.7, s > 0 ? 3.83 : .7); c.stroke(); }); } else { c.fillStyle = '#374151'; c.beginPath(); for (var i = 0; i < 5; i++) { var a = i * 1.2566 - 1.57; c[i ? 'lineTo' : 'moveTo'](x + r * .42 * Math.cos(a), y + r * .42 * Math.sin(a)); } c.fill(); } c.restore(); }
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, cyc = q === 'steps' ? 9 : 5.4, z = s % cyc, st = Math.floor(z / 3), t = Math.min(1, (q === 'steps' ? (z % 3) / 2.2 : z) / (q === 'steps' ? 1 : 3.4)) * (q === 'up' && bs || q === 'height' ? P.up : P.T), sz = p ? 16 : 19, L = p ? 14 : 30, k = (W - L - 12) / P.xm, th = P.ym * k, y0 = (p ? 46 : 44) + Math.max(th, p ? 70 : 90), X = function (x) { return L + x * k; }, Y = function (y) { return y0 - y * k; }, i, F = []; if (q === 'down' ) t = P.up + (P.T - P.up) * Math.min(1, z / 3.4); ax.clear();
    var fin = z > (q === 'steps' ? 99 : 3.4) - .02, col1 = K.GRN, col2 = K.ORG, x = P.vx * t; if (t >= P.T) x = P.d;
    ground(c, 0, W, y0, K, 'f'); function pt(t) { return [X(t >= P.T ? P.d : P.vx * t), Y(hy(t))]; } for (i = 0; i <= 80; i++) F.push(pt(P.T * i / 80)); line(c, F, tint(light() ? '#1f2937' : '#e5e7eb', .3), 2.2, [6, 5]); function trail(a, e, col) { var o = []; if (e <= a) return; for (i = 0; i <= 50; i++) o.push(pt(a + (e - a) * i / 50)); line(c, o, col, p ? 4 : 5); } trail(0, Math.min(t, P.up), col1); trail(P.up, t, col2);
    var e = pt(t), sv = bs ? (p ? 2 : 2.6) : (p ? 2.8 : 3.6), vv = P.vy - G * t; if (t < P.T) { arrow(c, e[0], e[1], e[0] + P.vx * sv, e[1], { color: V.x, width: p ? 4.5 : 6 }); if (Math.abs(vv) > .8) arrow(c, e[0], e[1], e[0], e[1] - vv * sv, { color: V.y, width: p ? 4.5 : 6 }); } ball(c, e[0], e[1] - (e[1] > y0 - 6 ? 6 : 0), p ? 7 : 9);
    if (q === 'share') {
      ax.clear(); var g = p ? 62 : 70, hh = (H - 34 - 50 - g) / 2, xx = function (t) { return ax.X(t); }; part(ax, 58, 34, W - 14, 34 + hh, 0, P.tm, 0, P.hm); ax.frame({ grid: true, xticks: [], yticks: P.ht }); label(c, 'height (m)', 60, 16, { color: V.y, size: 17 }); ax.fn(hy, { from: 0, to: P.T, color: tint(V.y, .3), width: 3 }); ax.fn(hy, { from: 0, to: t, color: V.y, width: 5 }); ball(c, ax.X(t), ax.Y(hy(t)), p ? 8 : 10); var land = t >= P.T - .001; label(c, land ? 'it lands' : t > P.up ? 'falling' : 'rising', ax.X(t) + (land ? -16 : 16), ax.Y(hy(t)) - (land ? 24 : 16), { color: V.y, size: sz, align: land ? 'right' : 'left', plate: true });
      line(c, [[ax.X(t), ax.Y(hy(t))], [ax.X(t), H - 50]], K.INK, 2, [5, 5]); part(ax, 58, 34 + hh + g, W - 14, H - 50, 0, P.tm, 0, P.dm); ax.frame({ grid: true, xticks: P.tt, yticks: P.dt, xlabel: 'Time (s)' }); label(c, 'horizontal displacement (m)', 60, 16 + hh + g, { color: V.x, size: 17 }); ax.poly([[0, 0], [P.T, P.d]], { color: tint(V.x, .3), width: 3 }); ax.poly([[0, 0], [t, x]], { color: V.x, width: 5 }); ax.dots([[t, x]], { color: V.x, r: 8 }); if (land) label(c, '… and that is how far it goes', ax.X(P.T) - 14, ax.Y(P.d * .16), { color: V.x, size: p ? 15 : 18, align: 'right', plate: true }); return;
    }
    label(c, 'from the side', W - 4, p ? 14 : 16, { color: K.MUT, size: p ? 15 : 16, align: 'right' }); var g0 = y0 + (p ? 58 : 62), gB = H - 50, showH = q !== 'dist' && !(q === 'steps' && st === 2) && q !== 'total', half = all && !p;
    function gH(x0, x1, a, e2) { part(ax, x0, a, x1, e2, 0, P.tm, 0, P.hm); ax.frame({ grid: true, xticks: P.tt, yticks: P.ht }); label(c, 'Time (s)', (x0 + x1) / 2, e2 + 38, { size: 16.5, align: 'center' }); label(c, 'height (m)', x0 + 2, a - 17, { color: V.y, size: 17 }); ax.fn(hy, { from: 0, to: P.T, color: tint(V.y, .28), width: 3 }); ax.fn(hy, { from: 0, to: Math.min(t, P.up), color: col1, width: 5 }); if (t > P.up) ax.fn(hy, { from: P.up, to: t, color: col2, width: 5 });
      var up = t >= P.up - .001, Xm = ax.X(P.up); if (up) line(c, [[Xm, ax.Y(0)], [Xm, ax.Y(P.h)]].concat(q === 'height' || all || q === 'down' ? [[ax.X(0), ax.Y(P.h)]] : []), K.MUT, 1.8, [4, 5]); if (q === 'steps') { if (st === 1) label(c, 'how high? how long?', Xm, ax.Y(P.h * .45), { color: V.y, size: sz + 1, align: 'center', plate: true }); }
      else { if (up && q !== 'down') subt(c, bs ? ['t', 'up', ' = ' + P.us] : [P.us, ''], Xm - 8, ax.Y(P.hm * .09), { color: col1, size: sz + 1, align: 'right', plate: true }); if (up && (q === 'height' || all || bs)) label(c, P.hs, Xm + (all ? 0 : 0), ax.Y(P.h) - 16, { color: K.BLUE, size: p ? 19 : 23, align: 'center', plate: true }); if (t >= P.T - .001 && q !== 'height') { if (bs) subt(c, ['t', 'down', ' = 2.10 s'], Xm + 10, ax.Y(P.hm * .09), { color: col2, size: sz + 1, plate: true }); else label(c, all ? '0.91 s' : '0.91 × 2 = 1.82 s', Xm + 10, ax.Y(P.hm * .09), { color: col2, size: sz + 1, plate: true }); } }
      ax.dots([[t, hy(t)]], { color: t > P.up ? col2 : col1, r: 8 }); }
    function gD(x0, x1, a, e2) { part(ax, x0, a, x1, e2, 0, P.tm, 0, P.dm); ax.frame({ grid: true, xticks: P.tt, yticks: P.dt }); label(c, 'Time (s)', (x0 + x1) / 2, e2 + 38, { size: 16.5, align: 'center' }); label(c, 'horizontal displacement (m)', x0 + 2, a - 17, { color: V.x, size: 17 }); ax.poly([[0, 0], [P.T, P.d]], { color: tint(V.x, .3), width: 3 }); ax.poly([[0, 0], [t, x]], { color: V.x, width: 5 }); ax.dots([[t, x]], { color: V.x, r: 8 }); if (q === 'steps') label(c, 'how far?', ax.X(P.T * .62), ax.Y(P.d * .28), { color: V.x, size: sz + 1, align: 'center', plate: true }); else if (t >= P.T - .001) { line(c, [[ax.X(P.T), ax.Y(0)], [ax.X(P.T), ax.Y(P.d)], [ax.X(0), ax.Y(P.d)]], K.MUT, 1.8, [4, 5]); label(c, P.ds, ax.X(P.T) - 14, ax.Y(P.d) - 16, { color: K.BLUE, size: p ? 19 : 23, align: 'right', plate: true }); label(c, P.ts, ax.X(P.T) - 8, ax.Y(P.dm * .09), { color: K.INK, size: sz + 1, align: 'right', plate: true }); } }
    if (q === 'steps' && st === 0) { var ox = W * .28, oy = gB + 4, m = Math.min((gB - g0 + 10) / Math.sin(P.a * Math.PI / 180), W * .5), r = P.a * Math.PI / 180, x1 = ox + m * Math.cos(r), y1 = oy - m * Math.sin(r); line(c, [[x1, oy], [x1, y1], [ox, y1]], K.MUT, 1.8, [5, 5]); arrow(c, ox, oy, x1, oy, { color: V.x, width: 8 }); arrow(c, ox, oy, ox, y1, { color: V.y, width: 8 }); arrow(c, ox, oy, x1, y1, { color: V.r, width: 10 }); label(c, P.a + '°', ox + 84, oy - 18, { size: sz }); label(c, 'horizontal component', (ox + x1) / 2, oy + 26, { color: V.x, size: sz, align: 'center' }); label(c, 'vertical', ox - 14, (oy + y1) / 2, { color: V.y, size: sz, align: 'right' }); return; }
    if (all) { if (p) { var hh = (H - g0 - 50 - 96) / 2; gH(48, W - 14, g0, g0 + hh); gD(48, W - 14, g0 + hh + 96, H - 50); } else { gH(60, 560, g0, gB); gD(672, W - 14, g0, gB); } return; }
    if (showH) gH(p ? 44 : 54, W - 14, g0, gB); else gD(p ? 48 : 60, W - 14, g0, gB);
  }, q === 'steps' ? 5.4 : RT + .4);
});


/* ============================================================
   THE JUMP ONTO A PLATFORM: 6 m/s at 45 degrees, from 1.2 m to 1.8 m.
   As in the original drawing, y is the height of the centre of mass, so the
   platform itself is lower than 1.8 m.
   data-q: ask, eqs, known, roots, land, all
   ============================================================ */
var LP = [{ l: .16, leg: [[-.42, .06, -.62], [1.25, 1.55, -.1]], arm: [[1.35, 1.1], [-.75, .9]] }, { l: .30, leg: [[.55, .95, -.25], [1.35, 1.35, .1]], arm: [[2.1, .4], [1.5, .6]] }, { l: .42, leg: [[1.02, 1.30, 0], [1.14, 1.42, 0]], arm: [[1.0, .5], [.7, .6]] }];
D.register('leap', function (node, d) {
  var q = d.q, all = q === 'all', b = fig(node, all ? 1180 : 660, all ? 500 : 460, 430, all ? 660 : 340, false), ax = b.ax, v = 6 * Math.SQRT1_2, T = .687, T1 = .178, X2 = 2.91;
  plays(node, function (s) {
    var c = ax.c, K = C(), V = VV(), p = b.port, W = b.W, H = b.H, z = s % 4.8, t = q === 'eqs' ? Math.min(T, Math.max(0, z - .8) / 2.6 * T) : Math.min(T, Math.max(0, z - .8) / 2.6 * T), w = all && !p ? 640 : W, h = all && p ? 350 : H, sz = p ? 16 : 19, k = Math.min((w - (p ? 70 : 104)) / 4.05, (h - (p ? 56 : 70)) / 2.55), x0 = p ? 82 : 122, gy = h - (p ? 30 : 40), X = function (x) { return x0 + x * k; }, Y = function (y) { return gy - y * k; }, yy = function (t) { return 1.2 + v * t - G / 2 * t * t; }, J = manPts(LP[2]), plat = 1.8 - (J.com[1] - J.sole), i, P = []; ax.clear();
    ground(c, 0, w, gy, K, 'g'); c.fillStyle = light() ? '#c9d3df' : '#33496a'; c.strokeStyle = K.MUT; c.lineWidth = 2; c.fillRect(X(2.45), Y(plat), w - X(2.45), plat * k); c.strokeRect(X(2.45), Y(plat), w - X(2.45) + 6, plat * k);
    [[1.2, 0], [1.8, 1]].forEach(function (a) { line(c, [[p ? 34 : 50, Y(a[0])], [a[1] ? w : X(0), Y(a[0])]], a[1] ? K.ORG : K.MUT, 1.8, [6, 5]); label(c, a[0].toFixed(1), p ? 28 : 42, Y(a[0]), { color: a[1] ? K.ORG : K.INK, size: sz, align: 'right' }); }); label(c, 'y (m)', p ? 4 : 8, 14, { size: p ? 15 : 17 });
    for (i = 0; i <= 60; i++) P.push([X(v * T * i / 60), Y(yy(T * i / 60))]); line(c, P, tint(light() ? '#1f2937' : '#e5e7eb', .4), 2.4, [6, 5]);
    var ps = t < .12 ? LP[0] : t < .40 ? mixq(LP[0], LP[1], (t - .12) / .28) : mixq(LP[1], LP[2], (t - .40) / .22), x = X(v * t), y = Y(yy(t)); man(c, x, y, k, ps, { alpha: q === 'roots' ? .6 : .95, who: 'marcus', k: 1.03 }); dot(c, x, y, p ? 5 : 7, K.BLUE);
    function com2(x, y) { dot(c, x, y, p ? 7 : 9, K.ACC); }
    var a = p ? 52 : 84; if (z < .8 && q !== 'known' && q !== 'eqs') { arrow(c, X(0), Y(1.2), X(0) + a * .72, Y(1.2) - a * .72, { color: V.r, width: p ? 6 : 8 }); label(c, p ? '6 m/s, 45°' : '6 m/s at 45°', X(0) + a * .72 + 8, Y(1.2) - a * .72 - 6, { color: V.r, size: sz, plate: true }); }
    if (q === 'known' || q === 'eqs') { var vv = v - G * t, kk = p ? 11 : 18; arrow(c, x, y, x + v * kk, y, { color: V.x, width: p ? 5 : 7 }); if (Math.abs(vv) > .4) arrow(c, x, y, x, y - vv * kk, { color: V.y, width: p ? 5 : 7 }); if (q === 'eqs') { arrow(c, X(1.55), Y(.95), X(1.55), Y(.95) + (p ? 42 : 60), { color: V.g, width: p ? 6 : 8 }); subt(c, ['a', 'y', ' = −9.81'], X(1.55) - (p ? 13 : 18), Y(.95) + (p ? 20 : 28), { color: V.g, size: sz, align: 'right' }); subt(c, ['a', 'x', ' = 0'], X(1.55) + (p ? 15 : 20), Y(.95) + (p ? 20 : 28), { color: V.x, size: sz }); } else { subt(c, ['v', 'oy', p ? ' = 6sin45°' : ' = 6 sin 45°'], p ? X(.62) : X(.9), Y(.72), { color: V.y, size: sz }); subt(c, ['v', 'ox', p ? ' = 6cos45°' : ' = 6 cos 45°'], p ? X(.62) : X(.9), Y(.72) + (p ? 23 : 30), { color: V.x, size: sz }); } }
    if (q === 'ask') { span(c, X(0), gy - (p ? 12 : 16), X(v * T), gy - (p ? 12 : 16), K.INK); label(c, '?', (X(0) + X(v * T)) / 2, gy - (p ? 30 : 38), { size: p ? 22 : 28, align: 'center' }); }
    if (q === 'roots' || q === 'land' || all) { if (t >= T1) { com2(X(v * T1), Y(1.8)); subt(c, ['t', '1', q === 'land' && p ? '' : ' = 0.178 s'], X(v * T1) - 8, Y(1.8) - (p ? 18 : 24), { color: K.ACC, size: sz, align: p ? 'center' : 'right', plate: true }); } if (t >= T) { com2(X(X2), Y(1.8)); subt(c, ['t', '2', ' = 0.687 s'], X(X2) + (p ? 40 : 60), Y(1.8) - (p ? 80 : 122), { color: K.ACC, size: sz, align: 'center', plate: true }); if (q !== 'roots') { span(c, X(0), gy - (p ? 12 : 16), X(X2), gy - (p ? 12 : 16), K.BLUE); label(c, '2.91 m', X(1.2), gy - (p ? 30 : 38), { color: K.BLUE, size: p ? 18 : 23, align: 'center', plate: true }); } } }
    if (!all) return; var gx = p ? 52 : 730, g0 = p ? 400 : 48; part(ax, gx, g0, W - 14, H - 50, 0, .9, 0, 2.4); ax.frame({ grid: true, xticks: [0, .2, .4, .6, .8], xfmt: function (v) { return v.toFixed(1); }, yticks: [0, .5, 1, 1.5, 2], yfmt: function (v) { return v.toFixed(1); }, xlabel: 'Time (s)' }); label(c, 'y(t), height (m)', gx + 2, g0 - 18, { color: K.BLUE, size: 17 }); ax.poly([[0, 1.8], [.9, 1.8]], { color: K.ORG, width: 2.4, dash: [7, 5] }); ax.fn(yy, { from: 0, to: .9, color: tint(K.BLUE, .28), width: 3 }); ax.fn(yy, { from: 0, to: t, color: K.BLUE, width: 5 }); ax.dots([[t, yy(t)]], { color: K.BLUE, r: 8 });
    [[T1, '0.178'], [T, '0.687']].forEach(function (r) { if (t >= r[0]) { line(c, [[ax.X(r[0]), ax.Y(1.8)], [ax.X(r[0]), ax.Y(0)]], K.ACC, 1.8, [4, 5]); dot(c, ax.X(r[0]), ax.Y(1.8), 7, K.ACC); label(c, r[1] + ' s', ax.X(r[0]), ax.Y(.45), { color: K.ACC, size: p ? 17 : 20, align: 'center', plate: true }); } });
  }, q === 'eqs' || q === 'known' ? 1.9 : q === 'ask' ? .5 : 3.8);
});


/* ============================================================
   THE QUADRATIC: where is 1.8 m reached? where is the curve zero?
   ============================================================ */
D.register('quad', function (node, d) {
  var zero = d.q === 'zero', b = fig(node, 600, 480, 430, 380, false), ax = b.ax, v = 6 * Math.SQRT1_2, off = zero ? 1.8 : 0;
  plays(node, function (s) {
    var c = ax.c, K = C(), p = b.port, W = b.W, H = b.H, t = Math.min(.9, (s % 5.4) / 3.2 * .9), f = function (t) { return 1.2 + v * t - G / 2 * t * t - off; }, sz = p ? 17 : 20; ax.clear(); part(ax, 58, 40, W - 14, H - 50, 0, .9, zero ? -1.1 : 0, zero ? .62 : 2.4); ax.frame({ grid: true, xticks: [0, .2, .4, .6, .8], xfmt: function (v) { return v.toFixed(1); }, yticks: zero ? [-1, -.5, 0, .5] : [0, .6, 1.2, 1.8, 2.4], yfmt: function (v) { return num(v, 1); }, xlabel: 'Time (s)' });
    label(c, zero ? '−4.905t² + 6sin45°t − 0.6' : 'y(t) (m)', 60, 20, { color: K.BLUE, size: p ? 16 : 18 }); ax.poly([[0, 1.8 - off], [.9, 1.8 - off]], { color: K.ORG, width: 3 }); if (!zero) label(c, 'y = 1.8', W - 16, ax.Y(1.8) - 16, { color: K.ORG, size: sz, align: 'right' }); ax.fn(f, { from: 0, to: .9, color: tint(K.BLUE, .3), width: 3 }); ax.fn(f, { from: 0, to: t, color: K.BLUE, width: 5 }); ax.dots([[t, f(t)]], { color: K.BLUE, r: 7 });
    [.178, .687].forEach(function (r, i) { if (t < r) return; dot(c, ax.X(r), ax.Y(1.8 - off), p ? 8 : 10, K.ACC); if (zero) label(c, i ? 'later root' : 'earlier root', ax.X(r) + (i ? -14 : 16), ax.Y(0) + 28, { color: K.ACC, size: sz, align: i ? 'right' : 'left', plate: true }); else subt(c, ['t', String(i + 1), ' = ?'], ax.X(r) + (i ? -8 : 12), ax.Y(1.8) + 30, { color: K.ACC, size: sz + 1, align: i ? 'right' : 'left', plate: true }); });
  }, 3.6);
});


D.boot();

})();
