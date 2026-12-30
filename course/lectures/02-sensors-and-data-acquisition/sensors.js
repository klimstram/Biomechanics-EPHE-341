/* ============================================================
   EPHE 341 — Sensors and Data Acquisition
   Interactive figures. Needs deck-core.js. No other dependencies.
   ============================================================ */
(function () {
'use strict';

var D = window.DECK;
var Axes = D.Axes, el = D.el, slider = D.slider, playBtn = D.playBtn,
    readout = D.readout, build = D.build, niceRange = D.niceRange, axisTicks = D.axisTicks;
function C() { return D.colors(); }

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
function labelled(host, text, node) {
  var w = el('div', 'iseg-lab');
  w.innerHTML = '<span>' + text + '</span>';
  w.appendChild(node); host.appendChild(w); return w;
}

/* ============================================================
   1. STRAIN GAUGE
   Bend the beam: one gauge is in tension while the other is in compression.
   Show one, the other, or both and the difference between them.
   ============================================================ */
D.register('strain', function (node) {
  var TALL = D.portrait(), u = build(node);
  var CW = TALL ? 470 : 1120, CH = TALL ? 764 : 366;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  var GF = 2.0, R0 = 120, I0 = 0.010;      /* gauge factor, ohms, amperes held constant (as in the Ohm's law figure) */
  var PRINT = /print-pdf/i.test(location.search);
  var show = PRINT ? 'both' : 'top', force = 0, wobbling = false, running = false, raf = null, t0 = 0, vt = 0, ph0 = 0;
  var hist = [], TH = 6;                   /* [t, newtons], seconds of trace */
  function strainOf(f) { return f * 4e-5; }                       /* 40 µε per newton, a plausible beam */
  function mV(f) { return I0 * GF * strainOf(f) * R0 * 1000; }    /* change in the voltage across ONE gauge */
  var FT = function (w, s) { return w + ' ' + s + 'px Inter,ui-sans-serif,system-ui,sans-serif'; };
  function sgn(v, n) { var a = Math.abs(v).toFixed(n); return (+a === 0 ? '' : v > 0 ? '+' : '−') + a; }

  function draw() {
    var c = ax.c, K = C(), i, S = TALL ? 1.2 : 1, eps = strainOf(force), up = force > 0, on = Math.abs(force) >= 0.5;
    var T = { r: R0 * (1 + GF * eps), n: 'top gauge', col: K.ACC, sg: 1 }, B = { r: R0 * (1 - GF * eps), n: 'bottom gauge', col: K.BLUE, sg: -1 };
    ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round'; c.textBaseline = 'middle';

    /* the beam: a downward push (+) bends it down and puts the TOP in tension */
    var bx = 40, by = TALL ? 88 : 84, bw = TALL ? 396 : 424, bh = 24, bend = force * 0.34;
    function Y(x, o) { var s = (x - bx) / bw; return by + o + bend * s * s * (3 - s) / 2; }
    c.fillStyle = K.PANEL; c.strokeStyle = K.INK; c.lineWidth = 1.5; c.beginPath(); c.roundRect(bx - 26, by - 46, 26, bh + 92, 4); c.fill(); c.stroke();
    c.beginPath(); for (i = 0; i <= 40; i++) c.lineTo(bx + bw * i / 40, Y(bx + bw * i / 40, 0)); for (i = 40; i >= 0; i--) c.lineTo(bx + bw * i / 40, Y(bx + bw * i / 40, bh)); c.closePath(); c.fillStyle = K.FILL0; c.fill(); c.lineWidth = 2; c.stroke();
    [T, B].forEach(function (g) {
      var top = g.sg > 0, live = show === 'both' || (show === 'top') === top, m = g.sg * force / 100;      /* + stretched, − squeezed */
      var gw = 120 * (1 + 0.14 * m), gx = bx + 98 - gw / 2, amp = 6 * (1 - 0.3 * m);
      c.globalAlpha = live ? 1 : 0.28; c.strokeStyle = live ? g.col : K.MUT; c.lineWidth = 3; c.beginPath();
      for (i = 0; i <= 16; i++) { var x = gx + gw * i / 16; c.lineTo(x, Y(x, top ? 0 : bh) + (top ? -9 : 9) + (i % 2 ? -amp : amp)); } c.stroke();
      c.font = FT(700, TALL ? 17.6 : 15.5); c.textAlign = 'left'; c.fillStyle = live ? g.col : K.MUT;
      c.fillText(g.n + (on ? (m > 0 ? ': tension, resistance up' : ': compression, resistance down') : ''), bx + 12, top ? by - 40 : by + bh + 42);
      c.globalAlpha = 1;
    });
    if (on) {
      var d = up ? 1 : -1, tx = bx + bw - 14, tip = Y(tx, up ? 0 : bh) - d * 3, len = 26 + 0.3 * Math.abs(force);
      c.strokeStyle = c.fillStyle = K.VIO; c.lineWidth = 6; c.beginPath(); c.moveTo(tx, tip - d * len); c.lineTo(tx, tip - d * 15); c.stroke();
      c.beginPath(); c.moveTo(tx, tip); c.lineTo(tx - 11, tip - d * 19); c.lineTo(tx + 11, tip - d * 19); c.closePath(); c.fill();
      c.font = FT(750, 17 * S); c.textAlign = 'left'; c.fillText('F', tx + 14, tip - d * (len - 6));
    }

    /* what is taken from what: one gauge against its own resting voltage, or one gauge against the other */
    var ey = TALL ? 206 : 196, eh = TALL ? 116 : 104, ew = TALL ? 136 : 150, eg = TALL ? 23 : 27, ex = TALL ? 6 : 14, one = show === 'bottom' ? B : T;
    var REST = { r: R0, n: 'at rest', col: K.MUT }, L = show === 'both' ? [T, B] : [one, REST], out = show === 'both' ? 2 * mV(force) : one.sg * mV(force), oc = show === 'both' ? K.GRN : one.col;
    [0, 1, 2].forEach(function (k) {
      var X = ex + k * (ew + eg), g = L[k], col = g ? g.col : oc;
      c.fillStyle = K.PLATE; c.strokeStyle = col; c.lineWidth = k === 2 ? 3.4 : 2; c.beginPath(); c.roundRect(X, ey, ew, eh, 12); c.fill(); c.stroke();
      c.textAlign = 'left'; c.font = FT(700, TALL ? 16.5 : 15); c.fillStyle = col; c.fillText(g ? g.n : show === 'both' ? 'difference' : 'change', X + 12, ey + 20 * S);
      if (g) { c.fillStyle = K.INK; c.font = FT(780, 25); c.fillText((g.r * I0).toFixed(4) + ' V', X + 12, ey + eh * .5 + 4); c.fillStyle = K.MUT; c.font = FT(650, 15.5 * S); c.fillText(g.r.toFixed(3) + ' Ω', X + 12, ey + eh - 19); }
      else { c.fillStyle = col; c.font = FT(800, 30); c.fillText(sgn(out, 1), X + 12, ey + eh * .5 + 5); c.font = FT(700, 17 * S); c.fillText('mV', X + 12, ey + eh - 19); }
      if (k) { c.fillStyle = K.INK; c.font = FT(700, 26); c.textAlign = 'center'; c.fillText(k === 1 ? '−' : '=', X - eg / 2, ey + eh / 2); }
    });
    c.textAlign = 'left'; c.fillStyle = K.MUT; c.font = FT(600, 15 * S); var ty = ey + eh + (TALL ? 26 : 24), e6 = eps * 1e6, pm = function (v, n) { return show === 'both' ? (on ? '±' : '') + Math.abs(v).toFixed(n) : sgn(one.sg * v, n); }, dr = pm(GF * eps * R0, 3);
    c.fillText('strain ε = ' + pm(e6, 0) + ' µε' + (TALL ? '' : '     ΔR = GF · ε · R = 2.0 · ε · 120 Ω = ' + dr + ' Ω'), 14, ty);
    if (TALL) c.fillText('ΔR = GF · ε · R = 2.0 · ε · 120 Ω = ' + dr + ' Ω', 14, ty + 25);
    c.fillText('V = I R, with I = 10 mA in each gauge', 14, ty + (TALL ? 50 : 24));

    /* the voltage in time */
    var l = TALL ? 52 : 618, rt = CW - 12, t = TALL ? 492 : 50, b = CH - (TALL ? 34 : 28), M = TALL ? 28 : 25;
    function P(v) { return (t + b) / 2 - v / M * (b - t) / 2; }
    c.fillStyle = K.FILL0; c.fillRect(l, t, rt - l, b - t);
    [-20, -10, 0, 10, 20].forEach(function (v) { c.strokeStyle = v ? K.GRID : K.MUT; c.lineWidth = v ? 1 : 1.6; c.beginPath(); c.moveTo(l, P(v)); c.lineTo(rt, P(v)); c.stroke(); c.fillStyle = K.MUT; c.font = FT(650, 15 * S); c.textAlign = 'right'; c.fillText(v ? sgn(v, 0) : '0', l - 8, P(v)); });
    var LN = show === 'both' ? [[1, T.col, 'top', 2.6], [-1, B.col, 'bottom', 2.6], [2, K.GRN, 'top − bottom', 4.6]] : [[one.sg, one.col, one.n, 4]];
    c.font = FT(700, 16 * S); c.fillStyle = K.INK; c.textAlign = 'left'; c.fillText('change in voltage (mV)', TALL ? 8 : l - 40, TALL ? t - 48 : 14);
    var kx = TALL ? 8 : rt; if (!TALL) LN.forEach(function (q) { kx -= c.measureText(q[2]).width + 52; }); if (!TALL) kx += 20;
    LN.forEach(function (q) { var yy = TALL ? t - 20 : 14; c.strokeStyle = c.fillStyle = q[1]; c.lineWidth = q[3]; c.beginPath(); c.moveTo(kx + 2, yy); c.lineTo(kx + 22, yy); c.stroke(); c.fillText(q[2], kx + 30, yy); kx += c.measureText(q[2]).width + 52; });
    c.font = FT(600, 14.5 * S); c.fillStyle = K.MUT; var a = show === 'both' ? ['top in tension, bottom in compression', 'top in compression, bottom in tension'] : [one.n + ' in tension', one.n + ' in compression'];
    c.save(); c.beginPath(); c.rect(l, t, rt - l + 8, b - t); c.clip(); var now = hist.length ? hist[hist.length - 1][0] : 0;
    LN.forEach(function (q) { c.strokeStyle = c.fillStyle = q[1]; c.lineWidth = q[3]; c.beginPath(); hist.forEach(function (h, j) { var X = rt - (now - h[0]) / TH * (rt - l), Z = P(q[0] * mV(h[1])); j ? c.lineTo(X, Z) : c.moveTo(X, Z); }); c.stroke(); c.beginPath(); c.arc(rt, P(q[0] * mV(force)), q[3] + 2.4, 0, 7); c.fill(); });
    c.restore();
    c.fillStyle = K.MUT; c.textAlign = 'left'; c.fillText(a[0], l + 8, t + 14 * S); c.fillText(a[1], l + 8, b - 14 * S);
    c.textAlign = 'left'; c.fillText(TH + ' s ago', l, b + 17); c.textAlign = 'right'; c.fillText('now', rt, b + 17);
    c.restore();
  }

  /* The clock runs whether or not anything is happening to the beam, so the trace
     scrolls past like a chart recorder. The FORCE is what is remembered, so changing
     which gauge is shown redraws the same few seconds for that gauge. */
  function push(f, at) {
    if (hist.length && at - hist[hist.length - 1][0] < 0.02) { hist[hist.length - 1][1] = f; return; }
    hist.push([at, f]); while (hist.length > 2 && at - hist[1][0] > TH) hist.shift();
  }
  labelled(u.ctl, 'show', seg(el('div'), [['top', 'Top gauge'], ['bottom', 'Bottom gauge'], ['both', 'Both']], show, function (v) { show = v; draw(); }));
  var s1 = slider(u.ctl, 'Applied force', -100, 100, 1, 0, function (v) { return v.toFixed(0) + ' N'; },
    function (v) { force = v; if (wobbling) { wobbling = false; face(); } push(force, vt); if (!running) draw(); });
  var pb = playBtn(u.ctl, '▶ Wobble the beam');
  function face() { pb.classList.toggle('on', wobbling); pb.textContent = wobbling ? '❚❚ Stop wobbling' : '▶ Wobble the beam'; }
  pb.addEventListener('click', function () { wobbling = !wobbling; if (wobbling) ph0 = Math.asin(Math.max(-1, Math.min(1, force / 82))) - vt * 2.1; face(); });

  function tick() {
    vt = (performance.now() - t0) / 1000;
    if (wobbling) { force = 82 * Math.sin(vt * 2.1 + ph0); s1.quiet(force); }
    push(force, vt); draw(); raf = requestAnimationFrame(tick);
  }
  function start() { if (running || PRINT) return; running = true; t0 = performance.now() - vt * 1000; raf = requestAnimationFrame(tick); }
  function stop() { running = false; cancelAnimationFrame(raf); raf = null; }
  node._draw = draw; node._start = start;
  node._stop = function () { stop(); wobbling = false; face(); };

  if (PRINT) { for (var q = 0; q <= TH + 1e-6; q += 0.04) hist.push([q, 82 * Math.sin((q - TH) * 2.1 + 0.6556)]); force = hist[hist.length - 1][1]; vt = TH; } else push(0, 0);
  s1.quiet(force);
  draw();
  /* deck-core fires _start on every slide CHANGE; the slide that is already
     open when the deck boots never gets one, so start it here. */
  var sec = node.closest ? node.closest('section') : null;
  if (!sec || sec.classList.contains('present')) start();
});

/* We have volts; we want newtons. The same beam, pushed by hand: the voltage is
   live, and everything to do with newtons is a question mark until it is calibrated. */
D.register('volts', function (node) {
  var TALL = D.portrait(), u = build(node);
  var CW = TALL ? 470 : 720, CH = TALL ? 560 : 452;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  u.cv.style.maxWidth = TALL ? '680px' : '760px';
  var F = 40, push = 40, wob = false, ph = 0, raf = null, last = 0, clk = 0, WIN = 8, hist = [];
  var PRINT = /print-pdf/i.test(location.search);
  function V() { return 0.06 * F + 3.5; }                          /* the sensor of the next slide, not given away here */
  function noise() { return (Math.random() + Math.random() - 1) * 0.06; }
  for (var q = -WIN; q <= 0; q += 0.04) hist.push([q, (PRINT ? 0.06 * (45 - 35 * Math.cos((q + WIN) * 1.7)) + 3.5 : V()) + noise()]);
  if (PRINT) F = 45 - 35 * Math.cos(WIN * 1.7);
  var FT = function (w, s) { return w + ' ' + s + 'px Inter,ui-sans-serif,system-ui,sans-serif'; };

  function draw() {
    var K = C(), c = ax.c, i; ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round'; c.textBaseline = 'middle';
    /* the beam, and a push of unknown size */
    var bx = 34, by = 82, bw = TALL ? 330 : 318, bh = 22, bend = 0.46 * F;
    function Y(x, o) { var s = (x - bx) / bw; return by + o + bend * s * s * (3 - s) / 2; }
    c.fillStyle = K.PANEL; c.strokeStyle = K.INK; c.lineWidth = 1.5; c.beginPath(); c.roundRect(bx - 26, by - 54, 26, bh + 108, 4); c.fill(); c.stroke();
    c.beginPath(); for (i = 0; i <= 30; i++) c.lineTo(bx + bw * i / 30, Y(bx + bw * i / 30, 0)); for (i = 30; i >= 0; i--) c.lineTo(bx + bw * i / 30, Y(bx + bw * i / 30, bh)); c.closePath(); c.fillStyle = K.FILL0; c.fill(); c.lineWidth = 2; c.stroke();
    var gx = bx + 34, gw = 92; c.strokeStyle = F > 1 ? K.ACC : K.MUT; c.lineWidth = 3; c.beginPath(); for (i = 0; i <= 14; i++) { var x = gx + gw * i / 14; c.lineTo(x, Y(x, 0) - 8 + (i % 2 ? -5 : 5)); } c.stroke();
    c.fillStyle = K.MUT; c.font = FT(650, 15); c.textAlign = 'center'; c.fillText('strain gauge', gx + gw / 2, by - 30);
    var tx = bx + bw - 14, tip = Y(tx, 0) - 3, len = 26 + 0.42 * F;
    if (F > 1) { c.strokeStyle = c.fillStyle = K.VIO; c.lineWidth = 6; c.beginPath(); c.moveTo(tx, tip - len); c.lineTo(tx, tip - 15); c.stroke(); c.beginPath(); c.moveTo(tx, tip); c.lineTo(tx - 11, tip - 19); c.lineTo(tx + 11, tip - 19); c.closePath(); c.fill();
      c.font = FT(750, 18); c.textAlign = 'right'; c.fillText('? N', tx - 17, tip - len + 10); }
    /* what we have, what we want */
    var rx = TALL ? 6 : 404, ry = TALL ? 178 : 14, rw = TALL ? 222 : 304, rh = TALL ? 84 : 78;
    [['the sensor gives us', V().toFixed(2), 'volts', K.GRN], ['what we want', '?', 'newtons', K.VIO]].forEach(function (r, k) {
      var X = rx + (TALL ? k * (rw + 14) : 0), Z = ry + (TALL ? 0 : k * (rh + 12));
      c.fillStyle = K.PLATE; c.strokeStyle = r[3]; c.lineWidth = 2.4; c.beginPath(); c.roundRect(X, Z, rw, rh, 12); c.fill(); c.stroke();
      c.textAlign = 'left'; c.fillStyle = K.MUT; c.font = FT(650, 15); c.fillText(r[0], X + 16, Z + 19);
      c.fillStyle = r[3]; c.font = FT(780, 38); c.fillText(r[1], X + 16, Z + 52); var w = c.measureText(r[1]).width; c.font = FT(700, 20); c.fillText(r[2], X + 26 + w, Z + 56);
    });
    /* the live voltage: numbers on the left, question marks on the right */
    var l = 50, rt = CW - 56, t = TALL ? 304 : 226, b = CH - 32, hi = 10, lo = 2;
    function P(v) { return b - (v - lo) / (hi - lo) * (b - t); }
    c.fillStyle = K.FILL0; c.fillRect(l, t, rt - l, b - t);
    [2, 4, 6, 8, 10].forEach(function (v) { c.strokeStyle = K.GRID; c.lineWidth = 1; c.beginPath(); c.moveTo(l, P(v)); c.lineTo(rt, P(v)); c.stroke();
      c.font = FT(650, 15); c.textAlign = 'right'; c.fillStyle = K.GRN; c.fillText(String(v), l - 9, P(v)); c.textAlign = 'left'; c.font = FT(780, 18); c.fillStyle = K.VIO; c.fillText('?', rt + 11, P(v)); });
    c.font = FT(700, 15); c.fillStyle = K.GRN; c.textAlign = 'left'; c.fillText('volts', 8, t - 19); c.fillStyle = K.VIO; c.textAlign = 'right'; c.fillText('newtons', CW - 4, t - 19);
    c.fillStyle = K.MUT; c.font = FT(600, 14); c.textAlign = 'left'; c.fillText(WIN + ' s ago', l, b + 17); c.textAlign = 'right'; c.fillText('now', rt, b + 17);
    c.save(); c.beginPath(); c.rect(l, t - 6, rt - l + 8, b - t + 12); c.clip(); c.strokeStyle = K.GRN; c.lineWidth = 2.8; c.beginPath();
    hist.forEach(function (p, j) { var X2 = rt - (clk - p[0]) / WIN * (rt - l); j ? c.lineTo(X2, P(p[1])) : c.moveTo(X2, P(p[1])); }); c.lineTo(rt, P(V())); c.stroke(); c.fillStyle = K.GRN; c.beginPath(); c.arc(rt, P(V()), 6, 0, 7); c.fill(); c.restore();
    c.restore();
  }
  var s = slider(u.ctl, 'Push on the beam', 0, 100, 1, push, function () { return '? N'; }, function (v) { push = v; wob = false; face(); go(); });
  var pb = playBtn(u.ctl, '▶ Wobble the beam');
  function face() { pb.textContent = wob ? '❚❚ Stop wobbling' : '▶ Wobble the beam'; pb.classList.toggle('on', wob); }
  pb.addEventListener('click', function () { wob = !wob; ph = Math.asin(Math.max(-1, Math.min(1, (F - 45) / 38))); if (!wob) push = F; face(); go(); });
  s.quiet(push);
  function tick(t) {
    var dt = Math.min(0.2, (t - last) / 1000); last = t; clk += dt;
    if (wob) { ph += dt * 2; F += (45 + 38 * Math.sin(ph) - F) * (1 - Math.exp(-dt / 0.12)); s.quiet(F); } else { F += (push - F) * (1 - Math.exp(-dt / 0.08)); if (Math.abs(F - push) < 0.05) F = push; }
    hist.push([clk, V() + noise()]); while (hist[0][0] < clk - WIN - 0.2) hist.shift();
    draw(); raf = requestAnimationFrame(tick);
  }
  function go() { if (!raf && !PRINT) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  node._draw = draw; node._start = go; node._stop = function () { cancelAnimationFrame(raf); raf = null; wob = false; push = F; face(); };
  draw();
  var sec = node.closest ? node.closest('section') : null; if (sec && sec.classList.contains('present')) setTimeout(go, 0);
});

/* ============================================================
   1b. OHM'S LAW, WITH THE GAUGE AS THE RESISTOR
   The strain gauge is a resistor, so V = IR is the whole sensor in one
   equation. Stretch the foil and R rises; hold the current steady and the
   voltage across it rises with it. Holding the VOLTAGE steady makes the
   current fall instead. Amplifiers come in both kinds; constant voltage, with
   the gauge in a bridge circuit, is the more common one.
   ============================================================ */
D.register('ohms', function (node, d) {
  /* The same beam and the same gauge as the strain figure. Push on the beam,
     the gauge on top of it stretches, and that gauge is the R in V = I R. */
  var TALL = D.portrait(), u = build(node);
  var CW = TALL ? 470 : 1180, CH = TALL ? 640 : 300;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  u.cv.style.maxWidth = TALL ? '680px' : '1320px';
  var eq = el('div', 'ohmeq'); u.ctl.parentNode.insertBefore(eq, u.ctl);
  var R0 = 120, GF = 2.0, force = 0, drive = 'I', I0 = 10, V0 = 1.2;       /* same gauge, same beam: 40 µε per newton */
  var wob = false, raf = null, last = 0, vt = 0, flow = 0;
  function state() {
    var e = force * 4e-5, R = R0 * (1 + GF * e), I = drive === 'I' ? I0 : V0 / R * 1e3, V = drive === 'I' ? I0 * 1e-3 * R : V0;
    return { e: e, R: R, I: I, V: V, dR: R - R0, dV: V - (drive === 'I' ? I0 * 1e-3 * R0 : V0), dI: I - (drive === 'I' ? I0 : V0 / R0 * 1e3) };
  }
  var F = function (w, s) { return w + ' ' + s + 'px Inter,ui-sans-serif,system-ui,sans-serif'; };

  function draw() {
    var K = C(), S = state(), c = ax.c, i, k = force / 100, col = Math.abs(force) < 1 ? K.INK : (force > 0 ? K.ACC : K.BLUE);
    ax.clear(); c.save(); c.lineJoin = 'round'; c.lineCap = 'round';

    /* ---- the beam, exactly as on the next slide but one ---- */
    var bx = 40, by = TALL ? 110 : 130, bw = TALL ? 370 : 400, bh = 26, bend = k * (TALL ? 40 : 52);
    function Y(x, o) { var s = (x - bx) / bw; return by + o + bend * s * s * (3 - s) / 2; }
    c.fillStyle = K.PANEL; c.strokeStyle = K.INK; c.lineWidth = 1.4; c.beginPath(); c.roundRect(bx - 28, by - 60, 28, bh + 120, 4); c.fill(); c.stroke();
    c.beginPath(); for (i = 0; i <= 40; i++) c.lineTo(bx + bw * i / 40, Y(bx + bw * i / 40, 0)); for (i = 40; i >= 0; i--) c.lineTo(bx + bw * i / 40, Y(bx + bw * i / 40, bh)); c.closePath();
    c.fillStyle = K.FILL0; c.fill(); c.lineWidth = 2; c.stroke();
    var gx = bx + 46, gw = 104; c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath();
    for (i = 0; i <= 14; i++) { var x = gx + gw * i / 14; c.lineTo(x, Y(x, 0) - 9 + (i % 2 ? -5.5 : 5.5)); } c.stroke();
    var tx = bx + bw - 12;
    if (Math.abs(force) >= 1) {
      var dn = force > 0 ? 1 : -1, tip = dn > 0 ? Y(tx, 0) - 3 : Y(tx, bh) + 3, len = 34 + 34 * Math.abs(k);
      c.strokeStyle = c.fillStyle = K.ACC; c.lineWidth = 5; c.beginPath(); c.moveTo(tx, tip - dn * len); c.lineTo(tx, tip - dn * 14); c.stroke();
      c.beginPath(); c.moveTo(tx, tip); c.lineTo(tx - 10, tip - dn * 18); c.lineTo(tx + 10, tip - dn * 18); c.closePath(); c.fill();
      c.font = F(750, 18); c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('F = ' + Math.abs(force).toFixed(0) + ' N', tx - 16, tip - dn * (len - 8));
    }
    c.fillStyle = K.MUT; c.font = F(650, 16); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('the beam, with the gauge on top', bx, TALL ? 232 : CH - 18);

    /* ---- the gauge, enlarged, in its circuit ---- */
    var ox = TALL ? 0 : 500, oy = TALL ? 250 : 0, xA = ox + (TALL ? 18 : 40), xB = ox + (TALL ? 452 : 664), gcx = (xA + xB) / 2, gcy = oy + 84;
    var runs = 7, pitch = 14, L = (TALL ? 190 : 250) * (1 + 0.24 * k), lw = 7.4 * (1 - 0.42 * k), bwid = L + 96, bhei = runs * pitch + 26;
    var xl = gcx - L / 2, xr = gcx + L / 2, y0 = gcy - (runs - 1) * pitch / 2, yE = y0 + (runs - 1) * pitch, yV = oy + (TALL ? 226 : 205), yS = oy + (TALL ? 316 : 266);
    c.save(); c.strokeStyle = K.MUT; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath();
    if (TALL) { c.moveTo(gx, Y(gx, 0) + 6); c.lineTo(gcx - bwid / 2, gcy - bhei / 2); c.moveTo(gx + gw, Y(gx + gw, 0) + 6); c.lineTo(gcx + bwid / 2, gcy - bhei / 2); }
    else { c.moveTo(gx + gw + 8, Y(gx + gw, 0) - 18); c.lineTo(gcx - bwid / 2, gcy - bhei / 2); c.moveTo(gx + gw + 8, Y(gx + gw, 0) - 2); c.lineTo(gcx - bwid / 2, gcy + bhei / 2); }
    c.globalAlpha = 0.6; c.stroke(); c.restore();
    /* the loop: source along the bottom, gauge along the top, voltmeter across the gauge */
    var loop = [[gcx - 26, yS], [xA, yS], [xA, y0], [xl - 24, y0], [xr + 24, yE], [xB, yE], [xB, yS], [gcx + 26, yS]];
    function pl(P) { c.beginPath(); P.forEach(function (p, j) { j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke(); }
    c.strokeStyle = K.INK; c.lineWidth = 2.6; pl(loop.slice(0, 4)); pl(loop.slice(4));
    c.strokeStyle = K.VIO; c.lineWidth = 2.6; pl([[xA, yV], [gcx - 30, yV]]); pl([[gcx + 30, yV], [xB, yV]]);
    c.fillStyle = K.VIO; [xA, xB].forEach(function (x) { c.beginPath(); c.arc(x, yV, 5, 0, 7); c.fill(); });
    /* current: beads that move as fast as the current is large */
    var segs = [loop.slice(0, 4), loop.slice(4)]; c.fillStyle = K.GRN;
    segs.forEach(function (P) {
      var len = 0, q = []; for (i = 1; i < P.length; i++) { var l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); q.push(l); len += l; }
      for (var u0 = flow % 34; u0 < len; u0 += 34) { var r = u0, j = 0; while (j < q.length - 1 && r > q[j]) { r -= q[j]; j++; } var f = r / q[j]; c.beginPath(); c.arc(P[j][0] + (P[j + 1][0] - P[j][0]) * f, P[j][1] + (P[j + 1][1] - P[j][1]) * f, 4.2, 0, 7); c.fill(); }
    });
    /* the gauge: film, foil, two terminals */
    c.fillStyle = '#efe6c4'; c.strokeStyle = '#c9bc8a'; c.lineWidth = 1.4; c.beginPath(); c.roundRect(gcx - bwid / 2, gcy - bhei / 2, bwid, bhei, 5); c.fill(); c.stroke();
    var foil = Math.abs(force) < 1 ? '#7a4a2a' : (force > 0 ? '#c2410c' : '#1d5fa8');
    c.strokeStyle = foil; c.lineWidth = lw; c.beginPath(); c.moveTo(xl - 24, y0);
    for (i = 0; i < runs; i++) { var rt = i % 2 === 0, yy = y0 + i * pitch, e1 = i === runs - 1 ? xr + 24 : (rt ? xr : xl); c.lineTo(e1, yy); if (i < runs - 1) c.arc(e1, yy + pitch / 2, pitch / 2, -Math.PI / 2, Math.PI / 2, !rt); } c.stroke();
    c.fillStyle = foil; [[xl - 38, y0 - 10, 1], [xr + 12, yE - 14, -1]].forEach(function (p) { c.beginPath(); c.roundRect(p[0], p[1], 26, 24, 4); c.fill(); });
    if (Math.abs(force) >= 1) {
      var ac = force > 0 ? K.ACC : K.BLUE, s0 = force > 0 ? 1 : -1; c.strokeStyle = c.fillStyle = ac; c.lineWidth = 4;
      [-1, 1].forEach(function (g) { var a = gcx + g * (bwid / 2 + (TALL ? 6 : 16)), len2 = TALL ? 14 + 12 * Math.abs(k) : 18 + 26 * Math.abs(k), p0 = s0 > 0 ? a : a + g * (len2 + 10), p1 = s0 > 0 ? a + g * len2 : a + g * 10;
        c.beginPath(); c.moveTo(p0, gcy); c.lineTo(p1, gcy); c.stroke(); var h = g * s0; c.beginPath(); c.moveTo(p1 + h * 11, gcy); c.lineTo(p1 - h * 2, gcy - 9); c.lineTo(p1 - h * 2, gcy + 9); c.closePath(); c.fill(); });
    }
    c.fillStyle = Math.abs(force) < 1 ? K.MUT : (force > 0 ? K.ACC : K.BLUE); c.font = F(700, TALL ? 15.5 : 17); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(Math.abs(force) < 1 ? 'the same gauge, enlarged: at rest' : (force > 0 ? 'stretched: path longer and thinner, R up' : 'squeezed: path shorter and thicker, R down'), gcx, gcy + bhei / 2 + 18);
    /* voltmeter and source */
    c.lineWidth = 2.6; c.fillStyle = K.PLATE; c.strokeStyle = K.VIO; c.beginPath(); c.arc(gcx, yV, 21, 0, 7); c.fill(); c.stroke(); c.fillStyle = K.VIO; c.font = F(800, 20); c.fillText('V', gcx, yV + 1);
    c.fillStyle = K.PLATE; c.strokeStyle = K.GRN; c.beginPath(); c.arc(gcx, yS, 21, 0, 7); c.fill(); c.stroke(); c.fillStyle = K.GRN; c.fillText('I', gcx, yS + 1);
    c.textAlign = 'left'; c.font = F(700, 17); c.fillStyle = K.VIO; c.fillText(S.V.toFixed(4) + ' V', gcx + 34, yV - 14); c.fillStyle = K.GRN; c.fillText(S.I.toFixed(2) + ' mA', gcx + 34, yS - 14);
    c.fillStyle = K.MUT; c.font = F(600, 15); c.textAlign = 'right'; c.fillText('voltmeter', gcx - 34, yV - 14); c.fillText('source', gcx - 34, yS - 14);
    c.restore();
    tiles(S);
  }
  function sg(v, n) { var a = Math.abs(v); return (a < Math.pow(10, -n) / 2 ? '±' : (v > 0 ? '+' : '−')) + a.toFixed(n); }
  function tiles(S) {
    var held = 'held constant', cI = drive === 'I', up = function (v, t) { return Math.abs(force) < 1 ? 'at rest' : (v > 0 ? '▲ ' : '▼ ') + t; };
    eq.innerHTML =
      '<div class="ot v"><span>voltage</span><b>' + S.V.toFixed(4) + '<u>V</u></b><i>' + (cI ? up(S.dV, sg(S.dV * 1e3, 1) + ' mV') : held) + '</i></div><em>=</em>' +
      '<div class="ot i"><span>current</span><b>' + S.I.toFixed(2) + '<u>mA</u></b><i>' + (cI ? held : up(S.dI, sg(S.dI, 3) + ' mA')) + '</i></div><em>×</em>' +
      '<div class="ot r"><span>resistance of the gauge</span><b>' + S.R.toFixed(2) + '<u>Ω</u></b><i>' + up(S.dR, sg(S.dR, 2) + ' Ω') + '</i></div>' +
      '<p class="oh">' + (cI ? 'Driving a <b>constant current</b> through the gauge makes the voltage across it a direct read-out of its resistance, and therefore of the strain.'
        : 'With the <b>voltage</b> held constant, stretching the gauge makes the current fall instead. This is the more common choice: a <b>bridge</b> circuit turns the change back into a voltage.') + '</p>';
  }

  u.ctl.classList.add('ohmc');
  var sF = slider(u.ctl, 'Applied force', -100, 100, 1, 0, function (v) { return v.toFixed(0) + ' N'; }, function (v) { force = v; draw(); });
  var pb = playBtn(u.ctl, '▶ Wobble the beam');
  function face() { pb.textContent = wob ? '❚❚ Stop wobbling' : '▶ Wobble the beam'; pb.classList.toggle('on', wob); }
  pb.addEventListener('click', function () { wob = !wob; vt = Math.asin(Math.max(-1, Math.min(1, force / 82))) / 1.5; face(); });
  var sS = slider(u.ctl, 'Source', 1, 20, 0.5, I0, function (v) { return drive === 'I' ? v.toFixed(1) + ' mA' : (v * 0.12).toFixed(2) + ' V'; }, function (v) { I0 = v; V0 = v * 0.12; draw(); }); sF.quiet(0); sS.quiet(I0);
  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  labelled(row, 'the source holds', seg(el('div'), [['I', 'current constant'], ['V', 'voltage constant']], drive, function (v) { drive = v; sS.quiet(); draw(); }));

  function tick(t) {
    var dt = Math.min(0.05, (t - last) / 1000); last = t; flow += dt * 5.5 * state().I;
    if (wob) { vt += dt; force = 82 * Math.sin(vt * 1.5); sF.quiet(force); }
    draw(); raf = requestAnimationFrame(tick);
  }
  node._draw = draw;
  node._start = function () { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  node._stop = function () { cancelAnimationFrame(raf); raf = null; wob = false; face(); };
  if (/print-pdf/i.test(location.search)) { force = 60; sF.quiet(60); }
  draw();
  var sec = node.closest ? node.closest('section') : null;
  if (!sec || sec.classList.contains('present')) node._start();
});

/* ============================================================
   2. ANALOG vs DIGITAL — and what sampling rate costs you
   ============================================================ */
D.register('sampling', function (node, d) {
  var u = build(node);
  /* the two panes sit side by side on a wide slide and stack on a phone */
  var STACK = D.portrait() || d.stack === '1', BIG = STACK && !D.portrait();
  var PL = 56, PR = 20, PT = 14, PB = 42;
  var ax = new Axes(u.cv, STACK
    ? { w: BIG ? 660 : 470, h: BIG ? 340 : 600, padl: PL, padr: PR, padb: PB, padt: PT, fluid: false,
        xmin: 0, xmax: 1, ymin: -1.25, ymax: 1.25 }
    : { w: 1180, h: 356, padl: PL, padr: PR, padb: PB, padt: PT,
        xmin: 0, xmax: 1, ymin: -1.25, ymax: 1.25 });
  u.cv.style.maxWidth = STACK ? '680px' : '1180px';
  var out = readout(u.ctl);
  var fs = parseFloat(d.fs || 20), sigF = parseFloat(d.f || 2), show = d.show || 'both';
  var joinDots = false;
  var T = 1;

  function sig(t) { return Math.sin(2 * Math.PI * sigF * t) * 0.8 + 0.18 * Math.sin(2 * Math.PI * sigF * 3.1 * t); }

  function draw() {
    var K = C(), i;
    ax.clear();
    var both = show === 'both';
    var panes = both ? 2 : 1;
    var gapX = 78, gapY = 44;
    var halfW = (ax.W - PL - PR - gapX) / 2;
    var halfH = (ax.H - PT - PB - gapY) / 2;
    for (var p = 0; p < panes; p++) {
      var which = both ? (p === 0 ? 'analog' : 'digital') : show;
      var last = p === panes - 1;
      if (both && STACK) {
        ax.pl = PL; ax.pr = PR;
        ax.pt = PT + p * (halfH + gapY); ax.pb = ax.H - (ax.pt + halfH);
      } else if (both) {
        ax.pt = PT; ax.pb = PB;
        ax.pl = PL + p * (halfW + gapX); ax.pr = ax.W - (ax.pl + halfW);
      } else {
        ax.pl = PL; ax.pr = PR; ax.pt = PT; ax.pb = PB;
      }
      ax.frame({ grid: false, zero: true,
        xticks: (STACK && both && !last) ? [] : [0, 0.25, 0.5, 0.75, 1],
        xfmt: function (v) { return v.toFixed(2); },
        yticks: [-1, 0, 1],
        xlabel: (STACK && both && !last) ? null : 'time (s)',
        ylabel: 'voltage', ysize: 13,
        yfmt: function (v) { return v.toFixed(0); } });
      if (which === 'analog') {
        ax.fn(sig, { color: K.BLUE, width: 2.6, n: 900 });
        ax.text('analog signal', ax.pl + 6, ax.pt + 6, { px: true, size: 13, weight: '700', color: K.BLUE, base: 'top' });
      } else {
        var pts = [];
        for (i = 0; i <= Math.floor(fs * T); i++) pts.push([i / fs, sig(i / fs)]);
        ax.fn(sig, { color: K.SOFT, width: 1.2, n: 900 });
        if (joinDots) ax.poly(pts, { color: K.ORG, width: 2 });
        pts.forEach(function (q) {
          ax.poly([[q[0], 0], q], { color: K.ORG, width: 1, dash: [3, 3] });
        });
        ax.dots(pts, { color: K.ORG, r: 4 });
        ax.text('digital signal', ax.pl + 6, ax.pt + 6, { px: true, size: 13, weight: '700', color: K.ORG, base: 'top' });
        ax.text(pts.length + ' samples', ax.pl + (BIG ? 112 : 6), ax.pt + (BIG ? 6 : 24), { px: true, size: 12.5, weight: '600', color: K.MUT, base: 'top' });
      }
    }
    ax.pl = PL; ax.pr = PR; ax.pt = PT; ax.pb = PB;

    var nyq = fs / (2 * sigF);
    out.innerHTML =
      'signal <b>' + sigF.toFixed(1) + '</b> Hz &nbsp;·&nbsp; sampled at <b>' + fs.toFixed(0) +
      '</b> Hz &nbsp;·&nbsp; <b>' + (1000 / fs).toFixed(0) + '</b> ms between samples' +
      '<span class="hint">' + (nyq < 1
        ? 'below two samples per cycle the dots no longer describe the wave — the shape you would draw through them is not the shape that went in'
        : (nyq < 1.5
          ? 'only ' + (fs / sigF).toFixed(1) + ' samples per cycle — enough to know the frequency, not enough to see the shape'
          : (fs / sigF).toFixed(1) + ' samples per cycle')) + '</span>';
  }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  if (d.controls !== '0') {
    labelled(row, 'show', seg(el('div'), [['both', 'both'], ['analog', 'analog'], ['digital', 'digital']],
      show, function (v) { show = v; draw(); }));
  }
  var jb = el('button', 'ibtn', 'Join the dots');
  jb.addEventListener('click', function () {
    joinDots = !joinDots; jb.classList.toggle('on', joinDots);
    jb.textContent = joinDots ? 'Separate the dots' : 'Join the dots'; draw();
  });
  row.appendChild(jb);

  if (d.fsctl !== '0') {
    slider(u.ctl, 'Sampling rate', 3, 60, 1, fs, function (v) { return v.toFixed(0) + ' Hz'; },
      function (v) { fs = v; draw(); });
  }
  if (d.sigctl !== '0') {
    slider(u.ctl, 'Signal frequency', 0.5, 12, 0.5, sigF, function (v) { return v.toFixed(1) + ' Hz'; },
      function (v) { sigF = v; draw(); });
  }
  node._draw = draw;
  draw();
});

/* ============================================================
   2b. BLINKING: the same person seen with the eyes open, and with the eyes
   opened for an instant a few times a second. The quick dip near the end
   falls between two looks a second apart.
   ============================================================ */
D.register('blink', function (node) {
  var TALL = D.portrait(), u = build(node), CW = TALL ? 400 : 1180, CH = TALL ? 500 : 336, T = 8, HOLD = 1.4;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  u.cv.style.maxWidth = TALL ? '680px' : '1320px';
  var PRINT = /print-pdf/i.test(location.search), rate = 1, t = PRINT ? 6.05 : 0, raf = null, last = 0, WHO = 'sofia';
  var REPS = [[0.55, 2.45, 0.5], [4.08, 4.92, 0.22], [5.6, 7.6, 0.5]], HIP = null;
  var F = function (w, s) { return w + ' ' + s + 'px Inter,ui-sans-serif,system-ui,sans-serif'; };
  function pose(s) { for (var i = 0; i < 3; i++) { var r = REPS[i]; if (s > r[0] && s < r[1]) return r[2] * (1 - Math.cos(2 * Math.PI * (s - r[0]) / (r[1] - r[0]))) / 2; } return 0; }
  function body(p) { return window.P3 && P3.body ? P3.body('squat', p, { who: WHO }) : null; }
  function table() { if (HIP || !body(0)) return; HIP = []; for (var i = 0; i <= 60; i++) HIP.push(body(0.5 * i / 60).j.hips[1]); }
  function hip(s) { if (!HIP) return 0.92; var q = pose(s) * 120, i = Math.min(59, Math.floor(q)); return HIP[i] + (HIP[i + 1] - HIP[i]) * (q - i); }
  function person(c, p, x, gy, S) {
    var B = body(p); if (!B) return;
    c.save(); c.fillStyle = '#0f172a'; c.globalAlpha = 0.12; c.beginPath(); c.ellipse(x + 0.02 * S, gy + 1, 0.3 * S, 0.035 * S, 0, 0, 7); c.fill(); c.restore();
    c.save(); c.imageSmoothingQuality = 'high'; c.translate(x, gy);
    if (P3.wait || !P3.blit(c, 'squat', p, -0.55 * S, -2.0 * S, 1.3 * S, 2.1 * S, -0.55, 2.0, S, { who: WHO })) {
      var L = function (a, b, w, col) { a = B.j[a]; b = B.j[b]; c.strokeStyle = col; c.lineWidth = w * S; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0] * S, -a[1] * S); c.lineTo(b[0] * S, -b[1] * S); c.stroke(); };
      L('neck', 'top', 0.13, '#a9714b'); L('neck', 'hips', 0.26, '#1f8a8f'); L('hipR', 'kneeR', 0.15, '#334155'); L('kneeR', 'ankR', 0.11, '#a9714b'); L('heelR', 'toeR', 0.08, '#475569'); L('shR', 'elR', 0.09, '#a9714b'); L('elR', 'wrR', 0.075, '#a9714b');
    }
    c.restore();
  }
  function eye(c, x, y, r, open, col) {
    c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y + r * 0.95, x + r, y); if (open) c.quadraticCurveTo(x, y - r * 0.95, x - r, y); c.stroke();
    if (open) { c.beginPath(); c.arc(x, y, r * 0.3, 0, 7); c.fill(); } else [-0.55, 0, 0.55].forEach(function (k) { c.beginPath(); c.moveTo(x + k * r, y + r * (0.47 - 0.32 * k * k)); c.lineTo(x + k * r * 1.3, y + r * (0.85 - 0.4 * k * k)); c.stroke(); });
    c.restore();
  }
  var RH = CH / 2, PW = TALL ? 118 : 226, GX = TALL ? 164 : 318, GR = CW - (TALL ? 10 : 24), S = TALL ? 82 : 66;
  function row(k, now) {
    var c = ax.c, K = C(), y0 = k * RH + 4, y1 = (k + 1) * RH - (TALL ? 14 : 8), dig = k === 1, h = y1 - y0, col = dig ? K.ORG : K.BLUE, i;
    var shut = false, seen = now;
    if (dig) { seen = Math.floor(now * rate + 1e-6) / rate; shut = now - seen > Math.min(0.2, 0.5 / rate); }
    c.save(); c.beginPath(); c.roundRect(2, y0, PW, h, 14); c.fillStyle = shut ? '#10233f' : '#eaf1f8'; c.fill(); c.clip();
    if (!shut) { c.fillStyle = '#d3dde8'; c.fillRect(2, y1 - 18, PW, 18); person(c, pose(seen), 2 + PW * 0.47, y1 - 14, S); }
    else { eye(c, 2 + PW / 2, y0 + h * 0.45, 22, false, '#9fb6d3'); }
    c.restore();
    c.save(); c.beginPath(); c.roundRect(2, y0, PW, h, 14); c.strokeStyle = col; c.lineWidth = 2.4; c.stroke(); c.restore();
    if (!shut) eye(c, 2 + PW - 22, y0 + 20, 11, true, '#31517a');
    /* what you know of the hips */
    var gt = y0 + (TALL ? 42 : 30), gb = y1 - (TALL ? 26 : 24), X = function (s) { return GX + (GR - GX) * s / T; }, Y = function (m) { return gb - (gb - gt) * (m - 0.2) / 0.85; };
    c.save(); c.lineJoin = 'round'; c.strokeStyle = K.SOFT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(GX, gt - 4); c.lineTo(GX, gb); c.lineTo(GR, gb); c.stroke();
    c.fillStyle = K.MUT; c.font = F(600, TALL ? 13.5 : 14.5); c.textBaseline = 'top'; c.textAlign = 'center'; for (i = 0; i <= T; i += TALL ? 2 : 1) c.fillText(i === T && !TALL ? i + ' s' : i, X(i), gb + 5);
    c.textAlign = 'right'; c.textBaseline = 'middle'; [0.3, 0.6, 0.9].forEach(function (m) { c.fillText(m.toFixed(1), GX - 7, Y(m)); });
    if (!TALL) { c.save(); c.translate(GX - 48, (gt + gb) / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText('height of hips (m)', 0, 0); c.restore(); }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = col; c.font = F(750, TALL ? 15.5 : 18);
    var tx = TALL ? 134 : GX + 8, words = dig ? 'eyes closed, opened ' + (rate === 1 ? 'once' : rate === 2 ? 'twice' : rate + ' times') + ' a second' : 'eyes open';
    if (TALL) { c.fillText(dig ? 'opened ' + (rate === 1 ? 'once' : rate === 2 ? 'twice' : rate + ' times') + ' a second' : 'eyes open', tx, y0 + 15); c.fillStyle = K.MUT; c.font = F(600, 14); c.fillText(dig ? 'digital: samples (hip height, m)' : 'analog: connected (hip height, m)', tx, y0 + 33); }
    else { c.fillText(words, tx, y0 + 16); var w = c.measureText(words).width; c.fillStyle = K.MUT; c.font = F(600, 16); c.fillText(dig ? 'digital: only samples' : 'analog: continuous and connected', tx + w + 14, y0 + 16); }
    if (!dig) {
      c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); for (i = 0; i <= 400; i++) { var s = i / 400 * now; i ? c.lineTo(X(s), Y(hip(s))) : c.moveTo(X(s), Y(hip(s))); } c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(X(now), Y(hip(now)), 6, 0, 7); c.fill();
    } else for (i = 0; i / rate <= now + 1e-6; i++) {
      var fresh = Math.max(0, 1 - (now - i / rate) / 0.35); c.fillStyle = col; c.beginPath(); c.arc(X(i / rate), Y(hip(i / rate)), (rate > 5 ? 4 : 6) + 5 * fresh, 0, 7); c.fill();
    }
    c.restore();
  }
  function draw() { table(); ax.clear(); var now = Math.min(T, t); row(0, now); row(1, now); }
  function tick(n) { t += Math.min(0.1, (n - last) / 1000); last = n; if (t > T + HOLD) t = 0; draw(); raf = requestAnimationFrame(tick); }
  labelled(u.ctl, 'open your eyes', seg(el('div'), [[1, 'once a second'], [2, 'twice'], [5, '5 times'], [15, '15 times']], rate, function (v) { rate = v; draw(); }));
  node._draw = draw; node._start = function () { if (!raf && !PRINT) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  node._stop = function () { cancelAnimationFrame(raf); raf = null; };
  document.addEventListener('people-ready', draw); draw();
  var sec = node.closest ? node.closest('section') : null; if (sec && sec.classList.contains('present')) setTimeout(node._start, 0);
});

/* ============================================================
   3. CALIBRATION, in three steps: record, fit, use
   ============================================================ */
D.register('calib', function (node, d) {
  /* One picture of the whole of calibration, in the order it is done:
     1 hang known weights and record the voltage, 2 fit the line (or the curve),
     3 read a voltage and turn it into newtons. The sensor is the strain-gauge
     beam from earlier, with a voltmeter on it. */
  var POLY = d.mode === 'poly', GRAV = d.mode === 'grav', TALL = D.portrait();
  var u = build(node), wrap = u.cv.parentNode.parentNode;
  wrap.classList.add('isplit');
  var side = el('div', 'steps3'); wrap.insertBefore(side, u.ctl);
  var CW = TALL ? 470 : 820, CH = TALL ? 676 : 388;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: TALL ? (GRAV ? 92 : 58) : (GRAV ? 404 : 392), padr: 18, padt: TALL ? 366 : 26, padb: 50,
                            fluid: false, xmin: 0, xmax: 1, ymin: 0, ymax: 1 });
  u.cv.style.maxWidth = TALL ? '680px' : '820px';

  /* linear: the slide's own numbers, 25 N -> 5.0 V, 50 N -> 6.5 V, 75 N -> 8.0 V.
     poly: the slide's own equation, y = -0.1x² + 1.2x */
  /* grav: a wearable's own accelerometer. Its axis up reads +1 g, on its side 0, down -1 g,
     and what comes out is a number, not a voltage */
  var S = GRAV
    ? { f: function (x) { return 2070 * x + 40; }, known: [-1, 0, 1], need: 2, fmin: -1.25, fmax: 1.25, vmin: -3000, vmax: 3000,
        xt: [-1, -0.5, 0, 0.5, 1], yt: [-3000, -2000, -1000, 0, 1000, 2000, 3000], v0: -2030, v1: 2110, vs: 1, use: 1075, mystery: [0.866, -0.342, 0.5], fd: 0 }
    : POLY
    ? { f: function (x) { return -0.1 * x * x + 1.2 * x; }, known: [2, 4, 6], need: 3, fmax: 7, vmax: 5,
        xt: [0, 1, 2, 3, 4, 5, 6, 7], yt: [0, 1, 2, 3, 4, 5], v0: 0, v1: 3.6, vs: 0.05, use: 2.7, mystery: [3, 5, 1], fd: 1 }
    : { f: function (x) { return 0.06 * x + 3.5; }, known: [25, 50, 75], need: 2, fmax: 100, vmax: 10,
        xt: [0, 25, 50, 75, 100], yt: [0, 2, 4, 6, 8, 10], v0: 3.5, v1: 9.5, vs: 0.05, use: 6, mystery: [65, 40, 90], fd: 0 };

  S.fmin = S.fmin || 0; S.vmin = S.vmin || 0;
  function num(v) { return (v < -0.5 ? '−' : '') + String(Math.abs(Math.round(v))).replace(/(\d)(\d{3})$/, '$1 $2'); }
  function sgn(v, n) { var a = Math.abs(v).toFixed(n); return (v < 0 && +a ? '−' : '') + a; }
  function vt(v) { return GRAV ? num(v) : v.toFixed(2) + ' V'; }
  var taken = [], w = 0, want = false, using = false, mystery = null, mi = 0, useV = S.use;
  var shown = S.f(0), raf = null, last = 0, flash = 0;

  /* the last ten seconds of the sensor's output, recorded all the time the slide is open */
  var WIN = 10, NOISE = GRAV ? 16 : POLY ? 0.03 : 0.06, clk = 0, hist = [];
  function wob() { return (Math.random() + Math.random() - 1) * NOISE; }
  function push() { var n = hist[hist.length - 1]; if (n && clk - n[0] < 0.03) { n[1] = shown + wob(); return; } hist.push([clk, shown + wob()]); while (hist[0][0] < clk - WIN - 0.2) hist.shift(); }
  (function () { for (var q = -WIN; q < 0; q += 0.04) hist.push([q, shown + wob()]); })();

  function solve3(P, n) {                              /* least squares, n = 2 or 3 coefficients */
    var A = [], i, j, k;
    for (i = 0; i < n; i++) { A[i] = []; for (j = 0; j < n; j++) A[i][j] = P.reduce(function (s, p) { return s + Math.pow(p[0], i + j); }, 0); A[i][n] = P.reduce(function (s, p) { return s + p[1] * Math.pow(p[0], i); }, 0); }
    for (i = 0; i < n; i++) { for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[i][i])) { var t = A[i]; A[i] = A[k]; A[k] = t; }
      if (Math.abs(A[i][i]) < 1e-9) return null;
      for (k = 0; k < n; k++) if (k !== i) { var m = A[k][i] / A[i][i]; for (j = i; j <= n; j++) A[k][j] -= m * A[i][j]; } }
    return A.map(function (r, q) { return Math.abs(r[n] / r[q]) < 1e-9 ? 0 : r[n] / r[q]; });
  }
  function line() { return taken.length >= 2 ? solve3(taken, 2) : null; }                 /* [b, m] */
  function fit() { return taken.length < S.need ? null : (POLY ? solve3(taken, 3) : line()); }
  function at(c, x) { return c[0] + c[1] * x + (c[2] || 0) * x * x; }
  function force(c, v) {                               /* the equation, turned round */
    if (!POLY || Math.abs(c[2]) < 1e-9) return (v - c[0]) / c[1];
    var q = c[1] * c[1] - 4 * c[2] * (c[0] - v); return (-c[1] + Math.sqrt(Math.max(0, q))) / (2 * c[2]);
  }
  function target() { return using ? useV : S.f(w); }
  function real() { return using ? (GRAV ? (useV - 40) / 2070 : POLY ? force([0, 1.2, -0.1], useV) : (useV - 3.5) / 0.06) : w; }
  function n2(v) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(2); }

  /* ---- the voltage as it happens: a dot marks each reading taken ---- */
  function strip(K, x, y, W, H) {
    var c = ax.c, l = x + (GRAV ? 62 : 38), rt = x + W - 14, t = y + 46, b = y + H - 27, i;
    function X(q) { return rt - (clk - q) / WIN * (rt - l); }
    function Y(v) { return b - (v - S.vmin) / (S.vmax - S.vmin) * (b - t); }
    c.save(); c.lineJoin = 'round'; c.fillStyle = K.PLATE; c.strokeStyle = K.INK; c.lineWidth = 1.8; c.beginPath(); c.roundRect(x, y, W, H, 12); c.fill(); c.stroke();
    c.fillStyle = K.FILL0; c.fillRect(l, t, rt - l, b - t);
    c.font = '600 13.5px Inter,ui-sans-serif,system-ui,sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'right';
    (GRAV ? [-3000, 0, 3000] : [0, S.vmax === 10 ? 5 : 2.5, S.vmax]).forEach(function (v) { c.strokeStyle = K.GRID; c.lineWidth = 1; c.beginPath(); c.moveTo(l, Y(v)); c.lineTo(rt, Y(v)); c.stroke(); c.fillStyle = K.MUT; c.fillText(GRAV ? num(v) : String(v), l - 6, Y(v)); });
    c.textAlign = 'left'; c.fillText(WIN + ' s ago', l, b + 14); c.textAlign = 'right'; c.fillText('now', rt, b + 14);
    c.textAlign = 'left'; c.font = '650 14px Inter,ui-sans-serif,system-ui,sans-serif'; c.fillText(GRAV ? 'raw number out, live (y)' : 'voltage out, live (y)', x + 13, y + 24);
    c.textAlign = 'right'; c.fillStyle = using ? K.VIO : K.GRN; c.font = '750 27px Inter,ui-sans-serif,system-ui,sans-serif'; c.fillText(vt(shown), rt, y + 25);
    c.save(); c.beginPath(); c.rect(l, t - 6, rt - l + 8, b - t + 12); c.clip();
    c.strokeStyle = K.GRN; c.lineWidth = 2.4; c.beginPath(); hist.forEach(function (p, j) { j ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])); }); c.lineTo(rt, Y(shown)); c.stroke();
    taken.forEach(function (p) { if (p[2] == null || p[2] < clk - WIN) return; c.fillStyle = K.ACC; c.beginPath(); c.arc(X(p[2]), Y(p[1]), 6, 0, 7); c.fill(); });
    c.fillStyle = using ? K.VIO : K.GRN; c.beginPath(); c.arc(rt, Y(shown), 5, 0, 7); c.fill();
    c.restore(); c.restore();
  }

  /* ---- the sensor: a beam with a gauge on it, a weight on the end, wired to the live record ---- */
  function rig(K) {
    var c = ax.c, ox = TALL ? 60 : 0, bx = ox + 30, by = 58, bw = 218, bh = 18, i;
    var load = using ? force(POLY ? [0, 1.2, -0.1] : [3.5, 0.06], shown) : Math.max(0, POLY ? force([0, 1.2, -0.1], Math.min(3.6, shown)) : (shown - 3.5) / 0.06);
    var frac = load / S.fmax, bend = 34 * frac;
    function Y(x, o) { var s = (x - bx) / bw; return by + o + bend * s * s * (3 - s) / 2; }
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = K.PANEL; c.strokeStyle = K.INK; c.lineWidth = 1.4; c.beginPath(); c.roundRect(bx - 24, by - 44, 24, bh + 88, 4); c.fill(); c.stroke();
    c.beginPath(); for (i = 0; i <= 30; i++) c.lineTo(bx + bw * i / 30, Y(bx + bw * i / 30, 0)); for (i = 30; i >= 0; i--) c.lineTo(bx + bw * i / 30, Y(bx + bw * i / 30, bh));
    c.closePath(); c.fillStyle = K.PLATE; c.fill(); c.fillStyle = K.FILL0; c.fill(); c.lineWidth = 1.8; c.stroke();
    /* the gauge on the top face */
    var gx = bx + 26, gw = 74; c.strokeStyle = frac > 0.01 ? K.ACC : K.MUT; c.lineWidth = 2.6; c.beginPath();
    for (i = 0; i <= 14; i++) { var x = gx + gw * i / 14; c.lineTo(x, Y(x, 0) - 6 + (i % 2 ? -4 : 4)); } c.stroke();
    c.fillStyle = K.MUT; c.font = '650 14px Inter,ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('strain gauge', gx + gw / 2, by - 24);
    /* wires down to the record */
    c.strokeStyle = K.INK; c.lineWidth = 1.8; [[gx - 2, bx + 16], [gx + gw + 2, bx + 62]].forEach(function (p) {
      c.beginPath(); c.moveTo(p[0], Y(Math.max(bx, p[0]), 0) - 6); c.bezierCurveTo(p[0] - 6, by + 60, p[1], by + 70, p[1], 196); c.stroke(); });
    /* the weight */
    var tx = bx + bw - 14, ty = Y(tx, bh), on = using || w > 0, sz = on ? 40 + 18 * (using ? 0.6 : w / S.fmax) : 0; c.textBaseline = 'middle';
    c.strokeStyle = K.INK; c.lineWidth = 2; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, ty + 18); c.stroke();
    if (on) {
      c.fillStyle = using ? K.VIO : K.ORG; c.beginPath(); c.roundRect(tx - sz / 2 - 5, ty + 18, sz + 10, sz, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '750 17px Inter,ui-sans-serif,system-ui,sans-serif'; c.fillText(using ? '?' : w + ' N', tx, ty + 19 + sz / 2);
      c.fillStyle = K.MUT; c.font = '650 14px Inter,ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'right'; c.fillText(using ? 'unknown' : 'force (x)', tx - sz / 2 - 13, ty + 19 + sz / 2);
    } else { c.beginPath(); c.arc(tx, ty + 25, 7, -Math.PI / 2, Math.PI); c.stroke(); c.fillStyle = K.MUT; c.font = '650 14px Inter,ui-sans-serif,system-ui,sans-serif'; c.fillText('no weight', tx, ty + 50); }
    c.restore();
  }

  function rigG(K) {
    var c = ax.c, cx = TALL ? 240 : 175, cy = 98, a = Math.acos(Math.max(-1, Math.min(1, (shown - 40) / 2070)));
    c.save(); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = K.MUT; c.fillStyle = K.MUT; c.lineWidth = 2.4; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(cx - 122, 44); c.lineTo(cx - 122, 146); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(cx - 122, 162); c.lineTo(cx - 130, 144); c.lineTo(cx - 114, 144); c.closePath(); c.fill();
    c.font = '650 14px Inter,ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('gravity', cx - 116, 28);
    c.save(); c.translate(cx, cy); c.rotate(a); c.scale(0.8, 0.8);                    /* 0 = axis straight up */
    c.strokeStyle = c.fillStyle = K.ACC; c.lineWidth = 5.5; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, -80); c.stroke(); c.beginPath(); c.moveTo(0, -100); c.lineTo(-10, -78); c.lineTo(10, -78); c.closePath(); c.fill();
    c.fillStyle = '#15171b'; c.beginPath(); c.roundRect(-31, -41, 62, 82, 15); c.fill(); c.fillStyle = '#d9491c'; c.beginPath(); c.roundRect(-19, -28, 38, 56, 9); c.fill(); c.fillStyle = '#5fe08a'; c.beginPath(); c.arc(0, -34, 2.6, 0, 7); c.fill();
    c.restore();
    c.restore();
  }

  function draw() {
    var K = C(), c = fit(), l = line(), i;
    ax.setRange(S.fmin, S.fmax, S.vmin, S.vmax); ax.clear(); (GRAV ? rigG : rig)(K); strip(K, TALL ? 44 : 2, 192, TALL ? 392 : GRAV ? 306 : 328, TALL ? 152 : CH - 196);
    ax.frame({ grid: true, zero: GRAV, xticks: S.xt, yticks: S.yt, xlabel: GRAV ? 'acceleration, x (g)' : 'force, x (N)', ylabel: GRAV ? 'raw number, y' : 'voltage, y (V)', ysize: 15, ylabelx: ax.pl - (GRAV ? 80 : 50),
               xfmt: function (v) { return (v < 0 ? '−' : '') + Math.abs(v); }, yfmt: function (v) { return GRAV ? num(v) : v.toFixed(0); } });
    var ready = using && c;
    if (POLY && l && c) { ax.fn(function (x) { return at(l, x); }, { color: K.MUT, width: 2, dash: [7, 6], from: S.fmin, to: S.fmax });
      ax.text('straight line', ax.X(S.fmax) - 4, ax.Y(Math.min(S.vmax - 0.2, at(l, S.fmax))) - 14, { px: true, size: 14, weight: '650', color: K.MUT, align: 'right' }); }
    if (c) {
      ax.fn(function (x) { return at(c, x); }, { color: K.BLUE, width: 3.4, from: S.fmin, to: S.fmax });
      if (!POLY && !ready && taken.length > 1) {        /* rise over run, between the first and last reading */
        var a = taken[0], b = taken[taken.length - 1];
        ax.poly([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]]], { color: K.ACC, width: 2.2, dash: [6, 4] });
      }
    }
    if (!POLY && c && !ready) {
      ax.c.save(); ax.c.fillStyle = K.ACC; ax.c.font = '700 15px Inter,ui-sans-serif,system-ui,sans-serif'; ax.c.textBaseline = 'middle'; ax.c.textAlign = 'center';
      ax.c.fillText('Δx = ' + (taken[taken.length - 1][0] - taken[0][0]) + (GRAV ? ' g' : ' N'), ax.X((taken[0][0] + taken[taken.length - 1][0]) / 2), ax.Y(taken[0][1]) + 16);
      ax.c.textAlign = 'left'; ax.c.textAlign = GRAV ? 'right' : 'left'; ax.c.fillText('Δy = ' + (GRAV ? num(taken[taken.length - 1][1] - taken[0][1]) : (taken[taken.length - 1][1] - taken[0][1]).toFixed(1) + ' V'), ax.X(taken[taken.length - 1][0]) + (GRAV ? -8 : 7), ax.Y(GRAV ? -1100 : (taken[0][1] + taken[taken.length - 1][1]) / 2));
      ax.c.restore();
      ax.dots([[0, c[0]]], { color: K.BLUE, r: 6 }); ax.text('b = ' + c[0].toFixed(GRAV ? 0 : 1), ax.X(0) + 10, ax.Y(c[0]) + 17, { px: true, size: 15, weight: '700', color: K.BLUE });
    }
    taken.forEach(function (p) { if (ready) return; ax.poly([[p[0], S.vmin], [p[0], p[1]]], { color: K.MUTED_ACC, width: 1.4, dash: [3, 4] }); });
    ax.dots(taken, { color: K.ACC, r: 7.5 });
    if (flash > 0 && taken.length) { var g = ax.c; g.save(); g.globalAlpha = flash; g.strokeStyle = K.ACC; g.lineWidth = 3; var fp = taken.filter(function (p) { return p[0] === w; })[0]; if (fp) { g.beginPath(); g.arc(ax.X(fp[0]), ax.Y(fp[1]), 8 + 22 * (1 - flash), 0, 7); g.stroke(); } g.restore(); }
    if (!using && !taken.some(function (p) { return p[0] === w; })) {      /* where this reading would go */
      var h = ax.c; h.save(); h.strokeStyle = K.GRN; h.lineWidth = 2.6; h.beginPath(); h.arc(ax.X(w), ax.Y(shown), 7.5, 0, 7); h.stroke(); h.restore();
    }
    if (using && !c) ax.poly([[S.fmin, shown], [S.fmax, shown]], { color: K.VIO, width: 2, dash: [6, 5] });
    if (ready) {                                        /* volts in, across to the line, down to newtons */
      var x = force(c, shown);
      ax.poly([[S.fmin, shown], [x, shown], [x, S.vmin]], { color: K.VIO, width: 3 }); ax.dots([[x, shown]], { color: K.VIO, r: 7.5 });
      ax.text(vt(shown), ax.X(S.fmin) + 8, ax.Y(shown) - 12, { px: true, size: 16, weight: '750', color: K.VIO });
      ax.text(GRAV ? sgn(x, 2) + ' g' : x.toFixed(1) + ' N', ax.X(x) + (POLY || (GRAV && x > 0.5) ? -8 : 8), ax.Y(S.vmin) - 14, { px: true, align: POLY || (GRAV && x > 0.5) ? 'right' : 'left', size: 16, weight: '750', color: K.VIO });
      if (POLY && l) { var xl = (shown - l[0]) / l[1]; if (xl > 0) { ax.poly([[xl, shown], [xl, 0]], { color: K.MUT, width: 1.6, dash: [4, 4] }); } }
    }
    cards(c, l);
  }

  var html0 = '';
  function cards(c, l) {
    var h = '', now = using ? 3 : (c ? 2 : 1), i;
    var pts = S.known.map(function (k) { var p = taken.filter(function (q) { return q[0] === k; })[0]; return '<span class="pr' + (p ? '' : ' no') + '">' + (GRAV ? (k > 0 ? '+' : k < 0 ? '−' : '') + Math.abs(k) + ' g' : k + ' N') + '<b>' + (p ? (GRAV ? num(p[1]) : p[1].toFixed(1) + ' V') : '–') + '</b></span>'; }).join('');
    h += '<div class="s3' + (now === 1 ? ' now' : '') + '"><i>1</i><div><p>' + (GRAV ? 'Hold it still three ways, record each' : 'Apply known forces, record the voltage') + '</p><div class="prs">' + pts + '</div></div></div>';
    if (!POLY) {
      var a = taken[0], b = taken[taken.length - 1];
      h += '<div class="s3' + (now === 2 ? ' now' : '') + (c ? '' : ' off') + '"><i>2</i><div><p>Fit the line: <span class="q">y = mx + b</span></p>' + (c
        ? '<div class="ln n1"><span>slope <span class="q">m</span> = <span class="fr"><s>' + (GRAV ? num(b[1] - a[1]) : (b[1] - a[1]).toFixed(1) + ' V') + '</s><s>' + (b[0] - a[0]) + (GRAV ? ' g' : ' N') + '</s></span> = <b>' + (GRAV ? num(c[1]) + '</b> per g' : c[1].toFixed(2) + '</b> V/N') + ', offset <span class="q">b</span> = <b>' + (GRAV ? num(c[0]) + '</b>' : c[0].toFixed(1) + '</b> V') + '</span></div><div class="big q">y = ' + (GRAV ? num(c[1]) + 'x + ' + num(c[0]) : c[1].toFixed(2) + 'x + ' + c[0].toFixed(1)) + '</div>'
        : '<div class="ln"><span>two readings give a line, a third checks it</span></div><div class="big q">y = ? x + ?</div>') + '</div></div>';
    } else {
      h += '<div class="s3' + (now === 2 ? ' now' : '') + (c ? '' : ' off') + '"><i>2</i><div><p>Fit the polynomial</p>' + (c
        ? '<div class="ln"><span>the <b>coefficients</b> are −0.1 and 1.2. A straight line misses the readings</span></div><div class="big q">y = ' + poly(c) + '</div>'
        : '<div class="ln"><span>a curve needs all three readings</span></div><div class="big q">y = ? x² + ? x</div>') + '</div></div>';
    }
    var x = c ? force(c, shown) : 0;
    h += '<div class="s3' + (now === 3 ? ' now' : '') + (using && c ? '' : ' off') + '"><i>3</i><div><p>' + (GRAV ? 'Use it: a number in, an acceleration out' : 'Use it: a voltage in, a force out') + '</p>' + (using && c
      ? '<div class="ln"><span>' + (POLY ? '<span class="q">' + shown.toFixed(2) + ' = ' + poly(c) + '</span>' : '<span class="q">x = <span class="fr"><s>y − b</s><s>m</s></span> = <span class="fr"><s>' + (GRAV ? num(shown) + ' − ' + num(c[0]) : shown.toFixed(2) + ' − ' + c[0].toFixed(1)) + '</s><s>' + (GRAV ? num(c[1]) : c[1].toFixed(2)) + '</s></span></span>') + '</span></div><div class="big q v">x = ' + (GRAV ? sgn(x, 2) + ' g <small>tilted ' + tilt(x) + '° from vertical</small>' : x.toFixed(1) + ' N') + (POLY && l ? ' <small>straight line: ' + ((shown - l[0]) / l[1]).toFixed(1) + ' N</small>' : '') + '</div>'
      : '<div class="ln"><span>' + (c ? 'the sensor is now <b>calibrated</b>' : 'fit the ' + (POLY ? 'curve' : 'line') + ' first') + '</span></div><div class="big q">x = ?</div>') + '</div></div>';
    if (h !== html0) { side.innerHTML = h; html0 = h; }
    vin.disabled = !c; myst.disabled = !c; tb.classList.toggle('off', using);
  }
  function tilt(x) { return Math.round(Math.acos(Math.max(-1, Math.min(1, x))) * 180 / Math.PI); }
  function poly(c) { var s = function (v, d2) { return Math.abs(v).toFixed(d2); };
    return (c[2] < 0 ? '−' : '') + s(c[2], 1) + 'x² ' + (c[1] < 0 ? '− ' : '+ ') + s(c[1], 1) + 'x' + (Math.abs(c[0]) > 0.04 ? (c[0] < 0 ? ' − ' : ' + ') + s(c[0], 1) : ''); }

  /* ---- controls ---- */
  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var chips = el('div', 'iseg'), B = {};
  (GRAV ? [1, 0, -1] : [0].concat(S.known)).forEach(function (k) {
    var b = el('button', 'iseg-b', GRAV ? { '1': 'axis up', '0': 'on its side', '-1': 'axis down' }[k] : k ? k + ' N' : 'nothing'); B[k] = b; b.addEventListener('click', function () { w = k; using = false; want = false; marks(); go(); }); chips.appendChild(b);
  });
  function marks() { Object.keys(B).forEach(function (k) { B[k].classList.toggle('on', !using && +k === w); }); }
  labelled(row, GRAV ? 'hold it' : 'weight', chips);
  var tb = el('button', 'ibtn', 'Take a reading'); row.appendChild(tb);
  tb.addEventListener('click', function () {            /* always records: a moving needle is settled first */
    if (using) { using = false; }
    take();
  });
  var all = el('button', 'ibtn alt', 'Take all three'); row.appendChild(all);
  /* hangs each weight in turn, lets the voltage settle, takes the reading */
  var run = 0; function halt() { clearTimeout(run); run = 0; }
  function take() { shown = S.f(w); taken = taken.filter(function (p) { return p[0] !== w; }); taken.push([w, S.f(w), clk]); push(); taken.sort(function (p, q) { return p[0] - q[0]; }); flash = 1; marks(); go(); }
  all.addEventListener('click', function () {
    halt(); taken = []; using = false; var k = 0;
    (function hang() { w = S.known[k]; marks(); go(); run = setTimeout(function () { take(); if (++k < S.known.length) run = setTimeout(hang, 350); }, 950); })();
  });
  ['pointerdown', 'click', 'keydown'].forEach(function (ev) { u.ctl.addEventListener(ev, function (e) { if (run && !all.contains(e.target)) halt(); }, true); });
  var cb = el('button', 'ibtn alt', 'Start over'); cb.setAttribute('data-reset', '1'); row.appendChild(cb);
  cb.addEventListener('click', function () { halt(); taken = []; w = 0; using = false; useV = S.use; sv.quiet(useV); marks(); go(); });
  var row2 = el('div', 'ictl-row use'); u.ctl.appendChild(row2);
  var vh = el('div'); row2.appendChild(vh);
  var sv = slider(vh, GRAV ? 'Read a number' : 'Read a voltage', S.v0, S.v1, S.vs, useV, function (v) { return vt(v); }, function (v) { useV = v; if (fit()) { using = true; shown = v; marks(); draw(); } });
  var vin = vh.querySelector('input'); sv.quiet(useV);
  var myst = el('button', 'ibtn', GRAV ? 'Unknown tilt' : 'Unknown weight'); row2.appendChild(myst);
  myst.addEventListener('click', function () { useV = S.f(S.mystery[mi++ % 3]); sv.quiet(useV); using = true; marks(); go(); });

  /* ---- the clock: the record keeps running while the slide is open ---- */
  function tick(t) {
    var dt = Math.min(0.2, (t - last) / 1000); last = t; clk += dt; var g = target();
    shown += (g - shown) * (1 - Math.exp(-dt / 0.13)); if (Math.abs(g - shown) < (GRAV ? 4 : 0.004)) shown = g;
    flash = Math.max(0, flash - dt * 1.6); push(); draw(); raf = requestAnimationFrame(tick);
  }
  var PRINT = /print-pdf/i.test(location.search);            /* on paper the record stands still */
  function go() { draw(); if (!raf && !PRINT) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  node._draw = draw; node._start = go; node._stop = function () { halt(); cancelAnimationFrame(raf); raf = null; };
  var sec = node.closest ? node.closest('section') : null;
  if (sec && sec.classList.contains('present')) setTimeout(go, 0);
  if (/print-pdf/i.test(location.search)) {
    using = true; shown = useV; hist = [];                /* the handout: three readings, then an unknown */
    taken = S.known.map(function (k, j) { return [k, S.f(k), -8.6 + j * 2.4]; });
    for (var q = -WIN; q <= 0; q += 0.03) { var seg0 = Math.floor((q + 10.6) / 2.4), v1 = seg0 < 3 ? S.f(S.known[seg0]) : useV, v0 = seg0 < 1 ? S.f(0) : S.f(S.known[seg0 - 1]); hist.push([q, v1 + (v0 - v1) * Math.exp(-((q + 10.6) - seg0 * 2.4) / 0.13) + wob()]); }
  }
  marks(); draw();
});

/* ============================================================
   4. MANY SENSORS, ONE DAQ — the multiplexer's bill
   ============================================================ */
var SENSOR_KINDS = [
  { name: 'Strain gauge', unit: 'force',        f: 1.6, shape: 'sine' },
  { name: 'EMG',          unit: 'muscle',       f: 9.0, shape: 'burst' },
  { name: 'Accelerometer', unit: 'acceleration', f: 3.1, shape: 'noisy' },
  { name: 'Goniometer',   unit: 'joint angle',  f: 0.9, shape: 'sine' },
  { name: 'Force plate',  unit: 'ground force', f: 1.2, shape: 'bump' },
  { name: 'Pressure pad', unit: 'pressure',     f: 2.2, shape: 'bump' },
  { name: 'Load cell',    unit: 'load',         f: 0.7, shape: 'sine' },
  { name: 'Thermistor',   unit: 'temperature',  f: 0.25, shape: 'sine' }
];
function sensorSig(k, t) {
  var s = SENSOR_KINDS[k % SENSOR_KINDS.length], w = 2 * Math.PI * s.f * t;
  if (s.shape === 'sine') return Math.sin(w);
  if (s.shape === 'burst') return Math.sin(w) * (0.35 + 0.65 * Math.abs(Math.sin(2 * Math.PI * 0.8 * t)))
    * (0.7 + 0.3 * Math.sin(w * 2.7));
  if (s.shape === 'noisy') return Math.sin(w) * 0.7 + 0.3 * Math.sin(w * 4.3 + 1.1);
  return Math.exp(-Math.pow((t % 1.6 - 0.55) / 0.26, 2)) * 1.7 - 0.85;
}

/* A small glyph for each kind of sensor, drawn in raw canvas pixels so it can
   sit next to a channel name or inside a multiplexer diagram. Each one is
   drawn inside a box of side 2r centred on (x, y). */
function sensorIcon(c, kind, x, y, r, col) {
  var i;
  c.save();
  c.strokeStyle = col; c.fillStyle = col;
  c.lineWidth = Math.max(1.3, r * 0.17); c.lineCap = 'round'; c.lineJoin = 'round';
  if (kind === 'Strain gauge' || kind === 'Load cell') {
    /* folded foil: a flat lead, a zig-zag, a flat lead */
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x - r * 0.62, y);
    for (i = 0; i < 6; i++) {
      c.lineTo(x - r * 0.62 + r * 0.2 * (i + 0.5), y + (i % 2 ? r * 0.5 : -r * 0.5));
    }
    c.lineTo(x + r * 0.62, y); c.lineTo(x + r, y);
    c.stroke();
  } else if (kind === 'EMG') {
    /* a burst of muscle activity */
    var amp = [0.12, 0.2, 0.75, 0.35, 0.9, 0.28, 0.6, 0.15, 0.1];
    c.beginPath();
    for (i = 0; i < amp.length; i++) {
      var xx = x - r + (2 * r) * i / (amp.length - 1);
      var yy = y + (i % 2 ? 1 : -1) * amp[i] * r;
      i ? c.lineTo(xx, yy) : c.moveTo(xx, yy);
    }
    c.stroke();
  } else if (kind === 'Accelerometer') {
    /* a mass on a spring inside a case */
    c.strokeRect(x - r, y - r * 0.78, 2 * r, r * 1.56);
    c.beginPath();
    c.moveTo(x - r, y);
    for (i = 0; i < 5; i++) {
      c.lineTo(x - r + r * 0.24 * (i + 0.5), y + (i % 2 ? r * 0.36 : -r * 0.36));
    }
    c.lineTo(x + r * 0.2, y);
    c.stroke();
    c.fillRect(x + r * 0.2, y - r * 0.42, r * 0.62, r * 0.84);
  } else if (kind === 'Goniometer') {
    /* two arms and the angle between them */
    c.beginPath();
    c.moveTo(x + r, y + r * 0.7); c.lineTo(x - r * 0.75, y + r * 0.7);
    c.lineTo(x + r * 0.5, y - r * 0.8); c.stroke();
    c.beginPath(); c.arc(x - r * 0.75, y + r * 0.7, r * 0.66, -Math.PI / 2.35, 0); c.stroke();
  } else if (kind === 'Force plate') {
    /* a plate with a load coming down onto it */
    c.strokeRect(x - r, y + r * 0.3, 2 * r, r * 0.6);
    c.beginPath();
    c.moveTo(x, y - r); c.lineTo(x, y + r * 0.1); c.stroke();
    c.beginPath();
    c.moveTo(x, y + r * 0.28); c.lineTo(x - r * 0.3, y - r * 0.18);
    c.lineTo(x + r * 0.3, y - r * 0.18); c.closePath(); c.fill();
  } else if (kind === 'Pressure pad') {
    /* a grid of cells */
    for (i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        var s2 = r * 0.56;
        c.strokeRect(x - r + i * s2 * 1.2, y - r * 0.85 + j * s2 * 1.2, s2, s2);
      }
    }
  } else {
    /* thermistor and anything else: a thermometer */
    c.beginPath(); c.arc(x, y + r * 0.55, r * 0.42, 0, 7); c.fill();
    c.beginPath();
    c.moveTo(x, y + r * 0.2); c.lineTo(x, y - r * 0.9); c.stroke();
    c.beginPath();
    c.moveTo(x + r * 0.28, y - r * 0.55); c.lineTo(x + r * 0.62, y - r * 0.55); c.stroke();
    c.beginPath();
    c.moveTo(x + r * 0.28, y - r * 0.1); c.lineTo(x + r * 0.62, y - r * 0.1); c.stroke();
  }
  c.restore();
}

D.register('multisensor', function (node, d) {
  /* data-view="rate": how the rate is shared out. data-view="skew": three rounds
     of the switch, close up, to see that the samples of a round are not together. */
  var SKEW = d.view === 'skew', TALL = D.portrait(), u = build(node), n = parseInt(d.n || 2, 10), base = parseFloat(d.rate || 100), shown = true;
  var CW = TALL ? 400 : 660, CH = TALL ? 440 : 430, PR = TALL ? 112 : 158, top = SKEW ? 34 : 10, bottom = 44, gap = 9;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 14, padr: PR, padb: bottom, padt: top, xmin: 0, xmax: 2, ymin: -1.35, ymax: 1.35, fluid: false });
  u.cv.style.maxWidth = TALL ? '680px' : '720px';
  var out = readout(u.ctl);
  function draw() {
    var K = C(), i, j, per = base / n, dt = 1 / base, T = SKEW ? 3 * n / base + 0.4 * n / base : 2, ph = (ax.H - top - bottom - gap * (n - 1)) / n, dots = [];
    var ms = Math.round(T * 1000), step = [5, 10, 20, 50, 100, 200, 500].filter(function (q) { return ms / q <= 6; })[0] || 1000, tk = []; for (i = 0; i <= ms; i += step) tk.push(i / 1000);
    ax.clear();
    for (i = 0; i < n; i++) {
      var s = SENSOR_KINDS[i], cy, two = ph > 40; ax.pt = top + i * (ph + gap); ax.pb = ax.H - (ax.pt + ph); ax.setRange(0, T, -1.35, 1.35); cy = ax.pt + ph / 2;
      ax.frame({ grid: false, zero: true, size: 14.5, xticks: i === n - 1 ? (SKEW ? tk : [0, 0.5, 1, 1.5, 2]) : [], yticks: [], xfmt: SKEW ? function (v) { return Math.round(v * 1000); } : null, xlabel: i === n - 1 ? (SKEW ? 'time (ms)' : 'time (s)') : null });
      var r = TALL ? -3 : Math.min(14, ph * 0.32), x = ax.W - PR + 10; if (!TALL) sensorIcon(ax.c, s.name, x + r, cy, r, K.BLUE);
      ax.text(s.name, x + r * 2 + 6, two ? cy - 8 : cy, { px: true, size: TALL ? 13 : 15, weight: '700', color: K.INK, base: 'middle' });
      var pts = []; for (j = 0; ; j++) { var tj = j / per + (shown || !SKEW ? i * dt : 0); if (tj > T + 1e-9) break; pts.push([tj, sensorSig(i, tj)]); }
      if (two) ax.text(SKEW ? 'channel ' + i : pts.length + ' samples', x + r * 2 + 6, cy + 10, { px: true, size: TALL ? 13 : 13.5, weight: '600', color: SKEW ? K.MUT : K.ACC, base: 'middle' });
      ax.fn(function (t) { return sensorSig(i, t); }, { color: K.SOFT, width: SKEW ? 2 : 1.4, n: 500 });
      if (!SKEW) ax.poly(pts, { color: K.BLUE, width: 1.8 });
      ax.dots(pts, { color: K.ACC, r: SKEW ? 6 : 3.4 }); dots.push(pts.map(function (p) { return [ax.X(p[0]), ax.Y(p[1])]; }));
    }
    if (SKEW) {
      var c = ax.c; c.save(); c.lineWidth = 2; for (j = 0; j < 3; j++) { var x0 = dots[0][j][0], y1 = ax.H - bottom;
        c.setLineDash([6, 5]); c.strokeStyle = K.BLUE; c.beginPath(); c.moveTo(x0, top - 6); c.lineTo(x0, y1); c.stroke();
        c.setLineDash([]); c.strokeStyle = K.ACC; c.globalAlpha = 0.4; c.lineWidth = 3; c.beginPath(); dots.forEach(function (q, k) { if (q[j]) k ? c.lineTo(q[j][0], q[j][1]) : c.moveTo(q[j][0], q[j][1]); }); c.stroke(); c.globalAlpha = 1; c.lineWidth = 2; }
      c.restore(); for (j = 0; j < 3; j++) ax.text('round ' + (j + 1), dots[0][j][0] + (j ? 0 : -8), 8, { px: true, size: 14.5, weight: '700', color: K.BLUE, align: j ? 'center' : 'left', base: 'top' });
    }
    ax.pt = top; ax.pb = bottom;
    out.innerHTML = SKEW ? (shown ? 'the last channel is read <b class="r">' + ((n - 1) * dt * 1000).toFixed((n - 1) * dt * 1000 % 1 ? 1 : 0) + ' ms</b> after the first' : 'as if all <b>' + n + '</b> were read at the same instant')
      : '<b>' + base.toFixed(0) + '</b> / <b>' + n + '</b> = <b class="r">' + per.toFixed(1) + ' Hz</b> for each sensor';
  }
  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var minus = el('button', 'iseg-b', '− sensor'), plus = el('button', 'iseg-b', '+ sensor'), grp = el('div', 'iseg');
  minus.setAttribute('data-unsafe', '1'); plus.setAttribute('data-unsafe', '1'); grp.appendChild(minus); grp.appendChild(plus); labelled(row, 'channels', grp);
  minus.addEventListener('click', function () { if (n > (SKEW ? 2 : 1)) { n--; draw(); } }); plus.addEventListener('click', function () { if (n < 8) { n++; draw(); } });
  if (SKEW) { var sk = el('button', 'ibtn on', 'Skew shown'); row.appendChild(sk); sk.addEventListener('click', function () { shown = !shown; sk.classList.toggle('on', shown); sk.textContent = shown ? 'Skew shown' : 'Skew hidden'; draw(); }); }
  slider(u.ctl, 'DAQ rate', 20, 400, 10, base, function (v) { return v.toFixed(0) + ' Hz'; }, function (v) { base = v; draw(); });
  node._draw = draw; draw();
});

/* ============================================================
   4b. THE MULTIPLEXER ITSELF
   One DAQ, several sensors, and a switch that can only look at one of them
   at a time. The arm points at a channel, sits there for one sample period,
   takes the sample, and moves on. Everything the next two slides say about
   shared rate and sampling skew is visible in the arm going round.
   ============================================================ */
D.register('mux', function (node, d) {
  var u = build(node);
  var TALL = D.portrait();
  var CW = TALL ? 470 : 900, CH = TALL ? 640 : 352;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0,
                            fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  if (!TALL) u.cv.style.maxWidth = '900px';
  var out = readout(u.ctl);
  if (!TALL) {                              /* the reading beside the drawing, not under it */
    var wrap = u.cv.parentNode.parentNode, col = el('div', 'muxread');
    wrap.classList.add('isplit'); wrap.insertBefore(col, u.ctl); col.appendChild(out);
  }

  var n = parseInt(d.n || 4, 10);
  var base = parseFloat(d.rate || 100);     /* what the DAQ can do, in Hz */
  var speed = 180;                          /* slow enough to follow one channel at a time */
  var running = false, raf = null, last = 0;
  var phase = 0;                            /* visits so far; the fraction is how far through this one */
  var taken = [], done = -1;                /* channels recorded, in order */

  /* one visit: the arm swings over, rests, the sample travels, the DAQ writes it */
  var SWING = 0.30, GO = 0.36, LAND = 0.84;
  function dwell() { return 1 / base; }     /* seconds the arm spends per channel */
  function slot() { return Math.floor(phase); }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function colour(K, i) { return [K.BLUE, K.ACC, K.GRN, K.VIO, K.ORG, K.DEEP, K.MUT, K.INK][i % 8]; }
  function font(w, s) { return w + ' ' + s + 'px Inter,ui-sans-serif,system-ui,sans-serif'; }

  function draw() {
    var c = ax.c, K = C(), i;
    ax.clear();
    var ch = slot() % n, f = phase - slot(), prev = slot() ? (ch + n - 1) % n : ch;

    var bw = TALL ? 178 : 280, bx = TALL ? 10 : 6;            /* the sensors */
    var mx = TALL ? 268 : 470, mw = TALL ? 92 : 124;          /* the multiplexer */
    var rx = TALL ? 414 : 800, rw = TALL ? 92 : 164;          /* the DAQ */
    var top = 34, DIAG = CH - (TALL ? 168 : 92), bh = (DIAG - top) / n, my = (top + DIAG) / 2;
    function cyOf(k) { return top + bh * (k + 0.5); }
    var tipX = mx - mw / 2 + 16, pivX = mx + mw / 2 - 20;
    var armY = cyOf(prev) + (cyOf(ch) - cyOf(prev)) * ease(f / SWING);
    var on = f >= SWING || !slot();

    c.save(); c.fillStyle = K.MUT; c.font = font(650, TALL ? 12.5 : 14); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText('sensors', bx + bw / 2, 20); c.fillText('multiplexer', mx, 20); if (!TALL) c.fillText('one sample at a time', rx, my + 74); c.restore();

    /* ---- the sensors, each with its own colour, symbol and signal ---- */
    for (i = 0; i < n; i++) {
      var s = SENSOR_KINDS[i % SENSOR_KINDS.length], cy = cyOf(i), hot = i === ch && on, col = colour(K, i);
      var hh = Math.min(60, bh - 8);
      c.save();
      c.globalAlpha = hot ? 1 : 0.62;
      c.fillStyle = K.PLATE; c.strokeStyle = col; c.lineWidth = hot ? 3 : 1.4;
      c.beginPath(); c.roundRect(bx, cy - hh / 2, bw, hh, 11); c.fill();
      if (hot) { c.save(); c.globalAlpha = 0.13; c.fillStyle = col; c.fill(); c.restore(); }
      c.stroke();
      sensorIcon(c, s.name, bx + (TALL ? 24 : 32), cy, TALL ? 13 : 16, col);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      var tx = bx + (TALL ? 46 : 62), low = hh < 38;              /* many channels: one line each */
      c.fillStyle = K.INK; c.font = font(700, TALL ? 13 : low ? 14.5 : 16); c.fillText(s.name, tx, low ? cy : cy - (TALL ? 8 : 9.5));
      c.fillStyle = hot ? col : K.MUT; c.font = font(650, TALL ? 12 : 13.5);
      if (low) { c.textAlign = 'right'; c.fillText(i, bx + (TALL ? bw - 10 : 186), cy); c.textAlign = 'left'; } else c.fillText('channel ' + i, tx, cy + (TALL ? 9 : 10.5));
      if (!TALL) {                                    /* what the sensor is saying */
        c.strokeStyle = col; c.lineWidth = 1.8; c.beginPath();
        for (var k = 0; k <= 100; k++) { var yy = cy - sensorSig(i, k / 100 * 1.5 + 0.2 * i) * (hh / 2 - 9) * 0.8; k ? c.lineTo(bx + 192 + k * 0.76, yy) : c.moveTo(bx + 192, yy); }
        c.stroke();
      }
      /* its wire to the multiplexer */
      c.strokeStyle = hot ? col : K.SOFT; c.lineWidth = hot ? 3.4 : 1.6;
      c.beginPath(); c.moveTo(bx + bw, cy); c.lineTo(tipX - 7, cy); c.stroke();
      c.restore();
    }

    /* ---- the multiplexer: contacts on the left, one arm ---- */
    var live = colour(K, ch);
    c.save();
    c.fillStyle = K.PLATE; c.strokeStyle = K.BLUE; c.lineWidth = 2.4;
    c.beginPath(); c.roundRect(mx - mw / 2, top - 4, mw, DIAG - top + 8, 14);
    c.globalCompositeOperation = 'destination-over'; c.save(); c.globalAlpha = 0.06; c.fillStyle = K.BLUE; c.fill(); c.restore();
    c.globalCompositeOperation = 'source-over'; c.stroke();
    for (i = 0; i < n; i++) {
      c.beginPath(); c.arc(tipX, cyOf(i), 7, 0, 7);
      c.fillStyle = i === ch && on ? live : K.PLATE; c.fill(); c.strokeStyle = colour(K, i); c.lineWidth = 2.4; c.stroke();
    }
    c.strokeStyle = on ? live : K.MUT; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(pivX, my); c.lineTo(tipX + 9, armY); c.stroke();
    c.fillStyle = K.INK; c.beginPath(); c.arc(pivX, my, 8, 0, 7); c.fill();
    c.restore();

    /* ---- the DAQ ---- */
    c.save();
    c.strokeStyle = on ? live : K.SOFT; c.lineWidth = on ? 3.4 : 1.6;
    c.beginPath(); c.moveTo(pivX + 8, my); c.lineTo(rx - rw / 2, my); c.stroke();
    c.fillStyle = K.PLATE; c.strokeStyle = K.GRN; c.lineWidth = 2.6;
    c.beginPath(); c.roundRect(rx - rw / 2, my - 50, rw, 100, 14); c.fill(); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = K.GRN; c.font = font(750, TALL ? 15 : 18); c.fillText('DAQ', rx, my - 18);
    c.fillStyle = K.INK; c.font = font(750, TALL ? 19 : 26); c.fillText(base.toFixed(0) + ' Hz', rx, my + 14);
    c.restore();

    /* ---- the sample on its way ---- */
    if (f > GO && f < LAND) {
      var g = ease((f - GO) / (LAND - GO)), P = [[bx + bw - 6, cyOf(ch)], [tipX, cyOf(ch)], [pivX, my], [rx - rw / 2 + 4, my]], L = [], tot = 0;
      for (i = 0; i < 3; i++) { L[i] = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); tot += L[i]; }
      var q = g * tot; for (i = 0; i < 2 && q > L[i]; i++) q -= L[i];
      var X = P[i][0] + (P[i + 1][0] - P[i][0]) * q / L[i], Y = P[i][1] + (P[i + 1][1] - P[i][1]) * q / L[i];
      c.save(); c.fillStyle = live; c.beginPath(); c.arc(X, Y, 14, 0, 7); c.fill();
      c.strokeStyle = K.PLATE; c.lineWidth = 2.5; c.stroke();
      c.fillStyle = K.PLATE; c.font = font(800, 15); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, X, Y + 1); c.restore();
    }

    /* ---- the record: one numbered block per sample, a gap after each round ---- */
    var bz = TALL ? 25 : 32, gap = 5, turn = 14, x0 = TALL ? 10 : 6, ry = CH - (TALL ? 92 : 36), wide = CW - 2 * x0;
    c.save(); c.fillStyle = K.MUT; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = font(650, TALL ? 12.5 : 14);
    c.fillText(TALL ? 'what the DAQ records, in turn' : 'what the DAQ actually records — one channel per sample, in turn', x0, ry - 12);
    var round = n * (bz + gap) + turn, rounds = Math.max(1, Math.floor((wide + turn) / round)), cap = rounds * n;
    var start0 = taken.length > cap ? Math.ceil((taken.length - cap) / n) * n : 0;
    for (i = start0; i < taken.length; i++) {
      var j = i - start0, x = x0 + Math.floor(j / n) * round + (j % n) * (bz + gap), fresh = i === taken.length - 1 && f >= LAND ? ease((f - LAND) / 0.12) : 1;
      c.save(); c.translate(x + bz / 2, ry + bz / 2); c.scale(0.55 + 0.45 * fresh, 0.55 + 0.45 * fresh);
      c.fillStyle = colour(K, taken[i]); c.beginPath(); c.roundRect(-bz / 2, -bz / 2, bz, bz, 7); c.fill();
      c.fillStyle = K.PLATE; c.font = font(800, TALL ? 14 : 17); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(taken[i], 0, 1); c.restore();
    }
    c.restore();

    out.innerHTML =
      'the arm is on <b class="r">channel ' + ch + '</b> (' +
      SENSOR_KINDS[ch % SENSOR_KINDS.length].name + ') &nbsp;·&nbsp; it stays for <b>' +
      (dwell() * 1000).toFixed(1) + ' ms</b>, then moves on' +
      '<span class="hint">One round of the <b>' + n + '</b> channels takes <b class="r">' + (n / base * 1000).toFixed(1) + ' ms</b>.</span>';
  }

  function record() {                       /* everything that has reached the DAQ by now */
    var upto = slot() + (phase - slot() >= LAND ? 0 : -1);
    while (done < upto) { done++; taken.push(done % n); }
    if (taken.length > 40 * n) taken.splice(0, 20 * n);
  }
  function tick(now) {
    var dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    phase += dt / (dwell() * speed);
    record(); draw();
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (running) return;
    running = true; last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function stop() { running = false; cancelAnimationFrame(raf); raf = null; }
  function again() { phase = SWING; done = -1; taken = []; }        /* the arm already resting on channel 0 */

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var minus = el('button', 'iseg-b', '− channel'), plus = el('button', 'iseg-b', '+ channel');
  minus.setAttribute('data-unsafe', '1'); plus.setAttribute('data-unsafe', '1');
  var grp = el('div', 'iseg'); grp.appendChild(minus); grp.appendChild(plus);
  labelled(row, 'channels', grp);
  minus.addEventListener('click', function () { if (n > 2) { n--; again(); draw(); } });
  plus.addEventListener('click', function () { if (n < 8) { n++; again(); draw(); } });

  var sb = el('button', 'ibtn on', '❚❚ Pause the arm');
  function face() { sb.classList.toggle('on', running); sb.textContent = running ? '❚❚ Pause the arm' : '▶ Run the arm'; }
  sb.addEventListener('click', function () { running ? stop() : start(); face(); });
  row.appendChild(sb);

  slider(u.ctl, 'DAQ rate', 20, 400, 10, base, function (v) { return v.toFixed(0) + ' Hz'; },
    function (v) { base = v; draw(); });
  slider(u.ctl, 'Slow motion', 20, 300, 20, speed, function (v) { return '×' + v.toFixed(0); },
    function (v) { speed = v; draw(); });

  node._draw = draw;
  /* every time the slide opens the arm starts again from channel 0 */
  node._start = function () { again(); start(); face(); };
  node._stop = function () { stop(); face(); };
  again();
  if (/print-pdf/i.test(location.search)) { phase = 2 * n + 1.5; record(); }
  draw();
  var sec = node.closest ? node.closest('section') : null;
  if (!sec || sec.classList.contains('present')) node._start();
});

/* ============================================================
   5. THE THREE THINGS THAT LIMIT AN A/D
   voltage range · magnitude options · temporal options
   ============================================================ */
D.register('adclimits', function (node, d) {
  var u = build(node);
  var only0 = d.only || '';
  /* data-amp: the amplified signal, the A/D's levels, and the squared-off signal
     those levels leave, drawn to the same volts as the graph (under it, on a phone) */
  var AMP = d.amp === '1', TALL = D.portrait();
  var ax = new Axes(u.cv, AMP
    ? { w: TALL ? 470 : 800, h: TALL ? 640 : 350, padl: TALL ? 60 : 392, padr: 46, padb: 42, padt: TALL ? 330 : 30,
        fluid: false, xmin: 0, xmax: 1, ymin: -6, ymax: 6 }
    : { w: 900, h: 340, padl: 60,
        padr: only0 === 'bits' ? 56 : 18,
        padb: 42, padt: 26, xmin: 0, xmax: 1, ymin: -6, ymax: 6 });
  if (AMP) u.cv.style.maxWidth = TALL ? '680px' : '800px';
  var out = readout(u.ctl);
  var rangeLo = -5, rangeHi = 5, bits = 3, fs = 40, gain = 1, focus = d.focus || 'all';
  var T = 1;

  function raw(t) {
    return 1.5 * Math.sin(2 * Math.PI * 2 * t) + 0.45 * Math.sin(2 * Math.PI * 6.3 * t + 0.8);
  }
  function amped(t) { return raw(t) * gain; }
  function quant(v) {
    var levels = Math.pow(2, bits);
    var step = (rangeHi - rangeLo) / (levels - 1);
    var c = Math.max(rangeLo, Math.min(rangeHi, v));
    return { v: Math.round((c - rangeLo) / step) * step + rangeLo, step: step,
             clipped: v > rangeHi || v < rangeLo };
  }

  function ampPane(K, levels, step, span) {
    var c = ax.c, i, t, x0 = TALL ? 40 : 6, W = TALL ? 390 : 318, rx = x0 + W * 0.45, rw = 26;
    var yt = TALL ? 34 : ax.pt, yb = TALL ? 262 : ax.H - ax.pb;
    function Y(v) { return yb - (v + span) / (2 * span) * (yb - yt); }
    function wave(f, a, b, col, w, n) {
      n = n || 160;
      c.save(); c.beginPath(); c.rect(a - 4, Y(rangeHi) - 1.5, b - a + 8, Y(rangeLo) - Y(rangeHi) + 3); c.clip();
      c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath();
      for (i = 0; i <= n; i++) { t = i / n * 0.5; var v = Math.max(rangeLo, Math.min(rangeHi, f(t))); i ? c.lineTo(a + (b - a) * i / n, Y(v)) : c.moveTo(a, Y(v)); }
      c.stroke(); c.restore();
    }
    c.save();
    c.fillStyle = K.FILL0; c.fillRect(x0, Y(rangeHi), W, Y(rangeLo) - Y(rangeHi));
    c.strokeStyle = K.ACC; c.lineWidth = 1.6; c.setLineDash([6, 4]);
    [rangeHi, rangeLo].forEach(function (v) { c.beginPath(); c.moveTo(x0, Y(v)); c.lineTo(x0 + W, Y(v)); c.stroke(); });
    c.setLineDash([]);
    /* the A/D's ruler: one tick for every level it can store */
    c.fillStyle = K.PLATE; c.strokeStyle = K.INK; c.lineWidth = 1.6;
    c.fillRect(rx, Y(rangeHi), rw, Y(rangeLo) - Y(rangeHi));
    var lo = Infinity, hi = -Infinity;
    for (i = 0; i <= 160; i++) { var q = quant(amped(i / 160 * 0.5)).v; lo = Math.min(lo, q); hi = Math.max(hi, q); }
    c.save(); c.globalAlpha = 0.28; c.fillStyle = K.BLUE; c.fillRect(rx, Y(hi), rw, Math.max(2, Y(lo) - Y(hi))); c.restore();
    c.strokeRect(rx, Y(rangeHi), rw, Y(rangeLo) - Y(rangeHi));
    if (levels <= 64) { c.lineWidth = levels > 16 ? 0.8 : 1.3; for (i = 0; i < levels; i++) { var y = Y(rangeLo + i * step); c.beginPath(); c.moveTo(rx, y); c.lineTo(rx + rw * (levels > 16 && i % 4 ? 0.55 : 1), y); c.stroke(); } }
    if (gain !== 1) wave(raw, x0 + 8, rx - 14, K.SOFT, 1.8);
    wave(amped, x0 + 8, rx - 14, K.BLUE, 3);
    wave(amped, rx + rw + 14, x0 + W - 8, K.SOFT, 1.6);
    wave(function (t) { return quant(amped(t)).v; }, rx + rw + 14, x0 + W - 8, K.ACC, 3, 1200);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '700 13.5px Inter,ui-sans-serif,system-ui,sans-serif';
    var ly = TALL ? 18 : 17;
    c.fillStyle = K.BLUE; c.fillText('signal ×' + gain, (x0 + rx) / 2 - 9, ly); c.fillStyle = K.INK; c.fillText('A/D range', rx + rw / 2, ly);
    c.fillStyle = K.ACC; c.fillText('stored', (rx + rw + x0 + W) / 2 + 4, ly);
    c.restore();
    return Math.round((hi - lo) / step) + 1;
  }

  function draw() {
    var K = C(), i;
    var levels = Math.pow(2, bits), step = (rangeHi - rangeLo) / (levels - 1);
    var span = Math.max(6, rangeHi + 1.5, -rangeLo + 1.5);
    ax.setRange(0, T, -span, span);
    ax.clear();
    ax.frame({ grid: false, zero: true, xticks: [0, 0.25, 0.5, 0.75, 1],
      xfmt: function (v) { return v.toFixed(2); },
      yticks: axisTicks(-span, span), xlabel: 'time (s)', ylabel: 'volts', ysize: 13, ylabelx: AMP ? ax.pl - 44 : null,
      yfmt: function (v) { return v.toFixed(0); } });

    /* the window the A/D can see */
    ax.rect(0, rangeLo, T, rangeHi, { fill: K.FILL0 });
    [rangeHi, rangeLo].forEach(function (y, k) {
      ax.poly([[0, y], [T, y]], { color: K.ACC, width: 1.6, dash: [6, 4] });
      if (!AMP) ax.text(k ? 'lower limit of A/D range' : 'upper limit of A/D range', T, y,
        { size: 12, weight: '700', color: K.ACC, align: 'right', base: k ? 'top' : 'bottom' });
    });

    /* the magnitude steps — every level the converter is allowed to output */
    if (focus === 'all' || focus === 'bits') {
      if (levels <= 64) {
        for (i = 0; i < levels; i++) {
          var ly = rangeLo + i * step;
          ax.poly([[0, ly], [T, ly]], { color: K.GRID, width: 1 });
          /* a tick on the RIGHT edge with the level number beside it, so the
             volts scale on the left stays readable and the two say the same
             thing in different units */
          ax.c.save();
          ax.c.strokeStyle = K.MUT; ax.c.lineWidth = 1;
          ax.c.beginPath();
          ax.c.moveTo(ax.W - ax.pr, ax.Y(ly)); ax.c.lineTo(ax.W - ax.pr + 5, ax.Y(ly));
          ax.c.stroke(); ax.c.restore();
          if (levels <= 32) {
            ax.text(String(i), ax.W - ax.pr + 9, ax.Y(ly),
              { px: true, size: 10.5, weight: '600', color: K.MUT, base: 'middle' });
          }
        }
        if (levels <= 32) {
          ax.text('level stored', AMP || TALL ? ax.W - 4 : ax.W - ax.pr + 4, ax.pt - 13,
            { px: true, size: 11, weight: '700', color: K.MUT, base: 'bottom', align: AMP || TALL ? 'right' : 'left' });
        }
      }
    }

    ax.fn(amped, { color: K.SOFT, width: 1.4, n: 700 });
    var used = AMP ? ampPane(K, levels, step, span) : 0;

    /* what actually gets stored */
    var pts = [], clip = 0;
    for (i = 0; i <= Math.floor(fs * T); i++) {
      var t = i / fs, q = quant(amped(t));
      if (q.clipped) clip++;
      pts.push([t, q.v]);
    }
    var stair = [];
    pts.forEach(function (p, k) {
      stair.push([p[0], p[1]]);
      if (k < pts.length - 1) stair.push([pts[k + 1][0], p[1]]);
    });
    ax.poly(stair, { color: K.BLUE, width: 2 });
    ax.dots(pts, { color: K.ACC, r: 3.4 });

    out.innerHTML =
      'range <b>' + rangeLo + '</b> to <b>' + rangeHi + '</b> V &nbsp;·&nbsp; ' +
      '<b>' + bits + '</b> bits = <b>' + levels + '</b> levels, one step is <b>' +
      (step >= 0.01 ? step.toFixed(3) : step.toFixed(5)) + '</b> V &nbsp;·&nbsp; ' +
      '<b>' + fs.toFixed(0) + '</b> Hz' +
      (gain !== 1 ? ' &nbsp;·&nbsp; gain <b>×' + gain + '</b>' : '') +
      (AMP ? ' &nbsp;·&nbsp; the signal uses <b class="r">' + used + '</b> of the <b>' + levels + '</b>' : '') +
      '<span class="hint">' + (clip
        ? '<b class="r">' + clip + ' samples clipped</b> — the signal is outside the window, and everything beyond the limit is recorded as the limit'
        : (bits <= 3
          ? 'only ' + levels + ' levels to choose from, so the staircase is coarse — this is magnitude resolution'
          : (fs < 14
            ? 'too few samples per second to follow the wave — this is temporal resolution'
            : 'the signal fills the window, the steps are fine and the rate keeps up'))) +
      '</span>';
  }

  /* Each slide asks one question, so each slide gets one control. "gain" fixes
     the rate and the bit depth high and leaves only the amplifier; "bits" fixes
     everything except the magnitude resolution. */
  var only = d.only || '';
  if (only === 'gain') { fs = 200; bits = 12; }
  if (only === 'bits') { fs = 200; gain = 1; }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  if (!only) {
    labelled(row, 'A/D range', seg(row, [['10', '−5 to +5 V'], ['20', '−10 to +10 V'], ['1', '0 to 1 V']],
      '10', function (v) {
        if (v === '1') { rangeLo = 0; rangeHi = 1; }
        else { rangeHi = +v / 2; rangeLo = -rangeHi; }
        draw();
      }));
  }
  if (!only || only === 'bits') {
    slider(u.ctl, 'Magnitude — bits', 1, 12, 1, bits,
      function (v) { return v + ' bit → ' + Math.pow(2, v) + ' levels'; },
      function (v) { bits = v; draw(); });
  }
  if (!only) {
    slider(u.ctl, 'Temporal — rate', 4, 200, 2, fs,
      function (v) { return v.toFixed(0) + ' Hz'; }, function (v) { fs = v; draw(); });
  }
  if (d.gain === '1' || only === 'gain') {
    slider(u.ctl, 'Amplifier gain', 0.5, 6, 0.5, gain,
      function (v) { return '×' + v; }, function (v) { gain = v; draw(); });
  }
  node._draw = draw;
  draw();
});

/* ============================================================
   6. SAMPLE-AND-HOLD
   The A/D needs the voltage to stand still while it works out the number.
   ============================================================ */
D.register('samplehold', function (node, d) {
  var u = build(node);
  var TALL = D.portrait();
  var CW = TALL ? 470 : 1140, CH = TALL ? 560 : 318;
  var PL = 56, PR = 18, PT = 24, PB = 40;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: PL, padr: PR, padt: PT, padb: PB,
                            fluid: false, xmin: 0, xmax: 1, ymin: -1.4, ymax: 1.4 });
  var out = readout(u.ctl);
  var fs = 12, conv = 0.045, held = true, T = 1;

  /* the right-hand panel runs on a clock of its own */
  var LIVE = 1.25;                    /* seconds visible */
  var SLOW = 6;                       /* real time is far too fast to watch */
  var clock = 0, t0 = 0, raf = null, running = false;

  function sig(t) { return Math.sin(2 * Math.PI * 2.2 * t) + 0.22 * Math.sin(2 * Math.PI * 7 * t); }

  function panel(which) {
    if (TALL) {
      var hA = (CH - PT - PB - 76) / 2;
      ax.pl = PL; ax.pr = PR;
      ax.pt = PT + (which === 'left' ? 0 : hA + 76);
      ax.pb = CH - (ax.pt + hA);
    } else {
      var halfW = (CW - PL - PR - 80) / 2;
      ax.pt = PT; ax.pb = PB;
      ax.pl = PL + (which === 'left' ? 0 : halfW + 80);
      ax.pr = CW - (ax.pl + halfW);
    }
  }

  function draw() {
    var K = C(), i;
    ax.clear();

    /* ---------- left: the whole record, laid out to be talked over ---------- */
    panel('left');
    ax.setRange(0, T, -1.4, 1.4);
    ax.frame({ grid: false, zero: true, xticks: [0, 0.25, 0.5, 0.75, 1],
      xfmt: function (v) { return v.toFixed(2); },
      yticks: [-1, 0, 1], xlabel: 'time (s)', ylabel: 'volts', ysize: 13, ylabelx: 13,
      yfmt: function (v) { return v.toFixed(0); } });
    ax.fn(sig, { color: K.SOFT, width: 1.4, n: 700 });

    var worst = 0;
    for (i = 0; i * (1 / fs) <= T; i++) {
      var t = i / fs, tEnd = Math.min(T, t + conv);
      var vHold = sig(t);
      ax.rect(t, -1.35, tEnd, 1.35, { fill: K.FILL0 });
      if (held) {
        ax.poly([[t, vHold], [tEnd, vHold]], { color: K.BLUE, width: 2.6 });
        ax.dots([[t, vHold]], { color: K.ACC, r: 3.6 });
      } else {
        var vGot = sig(tEnd);
        ax.poly([[t, vHold], [tEnd, vGot]], { color: K.SOFT, width: 1.4, dash: [3, 3] });
        ax.poly([[tEnd, vGot], [Math.min(T, tEnd + 0.004), vGot]], { color: K.ORG, width: 3 });
        ax.dots([[tEnd, vGot]], { color: K.ORG, r: 3.6 });
        ax.poly([[tEnd, vHold], [tEnd, vGot]], { color: K.ACC, width: 1.4 });
        worst = Math.max(worst, Math.abs(vGot - vHold));
      }
    }
    ax.text(held ? 'held steady while the A/D converts' : 'not held — the voltage moves mid-conversion',
      ax.pl + 6, PT - 20, { px: true, size: 12.5, weight: '700',
                            color: held ? K.BLUE : K.ORG, base: 'top' });

    /* ---------- right: the same thing happening, one sample at a time ---------- */
    panel('right');
    var now = clock / SLOW;                       /* signal time, slowed for watching */
    var tS = Math.max(0, now - LIVE), tE = tS + LIVE;
    ax.setRange(tS, tE, -1.4, 1.4);
    ax.frame({ grid: false, zero: true, xticks: [], yticks: [-1, 0, 1],
      xlabel: 'time →  (slowed ×' + SLOW + ')', ylabel: 'volts', ysize: 13, ylabelx: 13,
      yfmt: function (v) { return v.toFixed(0); } });
    /* the analog voltage, only as far as the present instant */
    var pts = [];
    for (i = 0; i <= 260; i++) {
      var tt = tS + (Math.min(now, tE) - tS) * i / 260;
      pts.push([tt, sig(tt)]);
    }
    if (pts.length > 1) ax.poly(pts, { color: K.SOFT, width: 1.6 });

    /* every sample whose instant has already passed */
    var k0 = Math.floor(tS * fs), k1 = Math.floor(now * fs);
    for (i = k0; i <= k1; i++) {
      if (i < 0) continue;
      var ts = i / fs;
      if (ts < tS) continue;
      var vh = sig(ts);
      var prog = Math.max(0, Math.min(1, (now - ts) / conv));   /* how far the A/D has got */
      var tHi = ts + conv * prog;
      /* the window the converter is busy in */
      ax.rect(ts, -1.35, ts + conv, 1.35, { fill: K.FILL0 });
      if (held) {
        ax.poly([[ts, vh], [tHi, vh]], { color: K.BLUE, width: 2.6 });
      }
      var vFinal = held ? vh : sig(ts + conv);
      /* THE POINT: the number is not known until the conversion finishes, so
         the dot fades up from barely visible to solid as the A/D works */
      ax.c.save();
      ax.c.globalAlpha = 0.07 + 0.93 * prog * prog;
      ax.dots([[ts + conv * (held ? 1 : 1), vFinal]],
              { color: prog >= 1 ? (held ? K.GRN : K.ORG) : K.MUT, r: prog >= 1 ? 4.6 : 4 });
      ax.c.restore();
      if (prog > 0 && prog < 1) {
        ax.poly([[ts, -1.35], [ts, 1.35]], { color: K.ACC, width: 1.2, dash: [3, 3] });
        ax.text('converting…', ax.X(ts) + 6, ax.pt + 8,
                { px: true, size: 11.5, weight: '700', color: K.ACC, base: 'top' });
      }
    }
    (TALL ? ['the number only becomes definite', 'when the conversion ends'] :
      ['the number only becomes definite when the conversion ends']).forEach(function (line, k) {
      ax.text(line, ax.pl + 6, (TALL ? ax.pt - 33 + 16 * k : PT - 20),
        { px: true, size: 12.5, weight: '700', color: K.GRN, base: 'top' });
    });
    panel('left');

    out.innerHTML =
      'conversion takes <b>' + (conv * 1000).toFixed(0) + '</b> ms &nbsp;·&nbsp; sampling at <b>' +
      fs.toFixed(0) + '</b> Hz' +
      (held ? '' : ' &nbsp;·&nbsp; worst error <b class="r">' + worst.toFixed(2) + '</b> V') +
      '<span class="hint">' + (held
        ? 'the sample-and-hold freezes the voltage the instant the sample is taken, and keeps it ' +
          'there until the A/D has finished deciding on a number — watch a dot on the right ' +
          'fade up as its converter works, and land solid only when it is done'
        : 'without the hold, the voltage drifts while the converter is still working, so the ' +
          'number it settles on belongs to no particular instant') +
      '</span>';
  }

  function tick() { clock = (performance.now() - t0) / 1000; draw(); raf = requestAnimationFrame(tick); }
  function start() {
    if (running) return;
    running = true; t0 = performance.now() - clock * 1000;
    raf = requestAnimationFrame(tick);
  }
  function stop() { running = false; cancelAnimationFrame(raf); raf = null; }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var hb = el('button', 'ibtn on', 'Sample-and-hold ON');
  hb.addEventListener('click', function () {
    held = !held; hb.classList.toggle('on', held);
    hb.textContent = held ? 'Sample-and-hold ON' : 'Sample-and-hold OFF'; draw();
  });
  row.appendChild(hb);
  var rb = el('button', 'ibtn', 'Restart the run');
  rb.setAttribute('data-reset', '1');
  rb.addEventListener('click', function () { clock = 0; t0 = performance.now(); draw(); });
  row.appendChild(rb);

  u.ctl.classList.add('g2');
  slider(u.ctl, 'Conversion time', 0.005, 0.08, 0.005, conv,
    function (v) { return (v * 1000).toFixed(0) + ' ms'; }, function (v) { conv = v; draw(); });
  slider(u.ctl, 'Sampling rate', 4, 24, 1, fs,
    function (v) { return v.toFixed(0) + ' Hz'; }, function (v) { fs = v; draw(); });

  node._draw = draw;
  node._start = start;
  node._stop = stop;
  draw();
  var sec = node.closest ? node.closest('section') : null;
  if (!sec || sec.classList.contains('present')) start();
});

/* ============================================================
   7. HYSTERESIS
   The same force gives a different voltage on the way up and on
   the way down, so one calibration cannot serve both.
   ============================================================ */
D.register('hysteresis', function (node, d) {
  var u = build(node);
  var TALL = D.portrait();
  var CW = TALL ? 470 : 1560, CH = TALL ? 706 : 372;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 0, padr: 0, padt: 0, padb: 0, fluid: false, xmin: 0, xmax: CW, ymin: CH, ymax: 0 });
  var out = readout(u.ctl);
  var h = 0.7, playing = false, raf = null, ph = 0;   /* ph 0..2 : up then down */
  var CYCLE = 4.6;                                    /* seconds for load + unload */
  var TW = 6.9;                                       /* seconds of time window */
  var trace = [], clock = 0, t0 = 0;                  /* trace: [time, phase] */
  var PRINT = /print-pdf/i.test(location.search);

  function up(f)   { return 3.5 + 0.06 * f - h * 0.55 * Math.sin(Math.PI * f / 100); }
  function down(f) { return 3.5 + 0.06 * f + h * 0.55 * Math.sin(Math.PI * f / 100); }
  /* A smooth, rounded load-and-unload rather than a triangular ramp — the
     shape a running ground reaction force actually has. sin² rises from zero
     with zero slope, peaks at the turn, and comes back the same way, so
     "loading" and "unloading" are still exactly the two halves. */
  function forceAt(p) { return 100 * Math.pow(Math.sin(Math.PI * p / 2), 2); }
  function voltAt(p)  { return p <= 1 ? up(forceAt(p)) : down(forceAt(p)); }
  var FT = function (w, z) { return w + ' ' + z + 'px Inter,ui-sans-serif,system-ui,sans-serif'; };

  /* Force and voltage share ONE time graph. The two axes are lined up with the
     straight calibration (V = 0.06 F + 3.5), so with no hysteresis the voltage lies
     exactly on the force and any gap between them IS the hysteresis. The loop
     beside it uses the same voltage axis at the same height. */
  function draw() {
    var c = ax.c, K = C(), z = TALL ? 18 : 19, FC = K.VIO;
    var A = TALL ? { l: 46, r: 420, t: 88, b: 336 } : { l: 56, r: 960, t: 36, b: CH - 52 };
    var B = TALL ? { l: 46, r: 458, t: 400, b: 654 } : { l: 1056, r: 1544, t: 36, b: CH - 52 };
    var F0 = -5, F1 = 108;
    function YF(b, f) { return b.b - (f - F0) / (F1 - F0) * (b.b - b.t); }
    function YV(b, v) { return YF(b, (v - 3.5) / 0.06); }
    function R2(v) { return Math.round(v * 100 + 1e-6) / 100; }
    ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round'; c.textBaseline = 'middle';
    [A, B].forEach(function (b) {
      c.fillStyle = K.FILL0; c.fillRect(b.l, b.t, b.r - b.l, b.b - b.t);
      [0, 25, 50, 75, 100].forEach(function (f) { c.strokeStyle = K.GRID; c.lineWidth = 1; c.beginPath(); c.moveTo(b.l, YF(b, f)); c.lineTo(b.r, YF(b, f)); c.stroke(); });
    });
    c.font = FT(650, z);
    [0, 25, 50, 75, 100].forEach(function (f) {
      var v = (3.5 + 0.06 * f).toFixed(1);
      c.fillStyle = FC; c.textAlign = 'right'; c.fillText(f, A.l - 8, YF(A, f));
      c.fillStyle = K.INK; c.textAlign = 'left'; c.fillText(v, A.r + 9, YF(A, f));
      if (TALL) { c.textAlign = 'right'; c.fillText(v, B.l - 8, YF(B, f)); }
      c.fillStyle = FC; c.textAlign = f === 100 && !TALL ? 'center' : 'center'; c.fillText(f, B.l + 14 + (B.r - B.l - 34) * f / 100, B.b + 16);
    });
    /* axis names above the axes */
    c.font = FT(700, z); c.fillStyle = FC; c.textAlign = 'left'; c.fillText('force (N)', TALL ? 4 : 10, TALL ? 72 : 14);
    c.fillStyle = K.INK; if (TALL) { c.textAlign = 'right'; c.fillText('voltage (V)', CW - 4, 72); c.textAlign = 'left'; c.fillText('voltage (V)', 4, 384); } else { c.textAlign = 'center'; c.fillText('voltage (V)', (A.r + B.l) / 2, 14); }
    c.font = FT(700, z); c.textAlign = 'center'; c.fillStyle = K.INK; c.fillText('time', (A.l + A.r) / 2, A.b + (TALL ? 17 : 19)); c.fillStyle = FC; c.fillText('force (N)', (B.l + B.r) / 2, B.b + (TALL ? 38 : 39));

    /* what each line is */
    var kx = TALL ? 4 : 200, ky = 14;
    [['force', FC, [7, 6]], ['voltage, loading', K.BLUE, []], ['voltage, unloading', K.ACC, []]].forEach(function (q, k) {
      if (TALL && k === 1) { kx = 4; ky = 42; }
      c.font = FT(700, TALL ? 17 : 19); c.strokeStyle = c.fillStyle = q[1]; c.lineWidth = 3.4; c.setLineDash(q[2]); c.beginPath(); c.moveTo(kx + 2, ky); c.lineTo(kx + 28, ky); c.stroke(); c.setLineDash([]);
      c.textAlign = 'left'; c.fillText(q[0], kx + 36, ky); kx += c.measureText(q[0]).width + (TALL ? 50 : 72);
    });

    /* both signals against time */
    var tEnd = Math.max(clock, TW), tStart = tEnd - TW;
    function X(t) { return A.l + (t - tStart) / TW * (A.r - A.l); }
    var runs = [], cur = null;
    trace.forEach(function (q) { var dir = q[1] <= 1; if (!cur || cur.dir !== dir) { var last = cur && cur.pts[cur.pts.length - 1]; cur = { dir: dir, pts: last ? [last] : [] }; runs.push(cur); } cur.pts.push(q); });
    c.save(); c.beginPath(); c.rect(A.l, A.t, A.r - A.l, A.b - A.t); c.clip();
    runs.forEach(function (r) {
      var col = r.dir ? K.BLUE : K.ACC; c.beginPath();
      r.pts.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](X(q[0]), YV(A, voltAt(q[1]))); });
      c.strokeStyle = col; c.lineWidth = 3.8; c.stroke();
      r.pts.slice().reverse().forEach(function (q) { c.lineTo(X(q[0]), YF(A, forceAt(q[1]))); }); c.closePath(); c.globalAlpha = .16; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
    });
    c.strokeStyle = FC; c.lineWidth = 2.8; c.setLineDash([7, 6]); c.lineDashOffset = trace.length ? X(0) - X(trace[0][0]) : 0; c.beginPath();
    trace.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](X(q[0]), YF(A, forceAt(q[1]))); }); c.stroke(); c.setLineDash([]);
    /* the same 50 N, once on the way up and once on the way down */
    for (var k = Math.floor(tStart / CYCLE); k <= Math.ceil(tEnd / CYCLE); k++) [0.5, 1.5].forEach(function (p) {
      var t = (k + p / 2) * CYCLE; if (!trace.length || t > trace[trace.length - 1][0] || t < trace[0][0]) return;
      var x = X(t), v = R2(p < 1 ? up(50) : down(50)), y = YV(A, v), y0 = YF(A, 50), col = p < 1 ? K.BLUE : K.ACC;
      c.strokeStyle = K.INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y); c.stroke();
      c.fillStyle = FC; c.beginPath(); c.arc(x, y0, 4.6, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x, y, 5.6, 0, 7); c.fill();
      c.font = FT(750, TALL ? 17 : 19); c.textAlign = 'left';
      if (TALL) c.fillText(v.toFixed(2) + ' V', x + 9, y + (p < 1 ? 15 : -13)); else c.fillText('50 N: ' + v.toFixed(2) + ' V', x + 13, y + (p < 1 ? 17 : -13));
    });
    c.restore();
    var L = trace[trace.length - 1], f = L ? forceAt(L[1]) : 0, v = L ? voltAt(L[1]) : 0, lc = L && L[1] <= 1 ? K.BLUE : K.ACC;
    if (L) { c.fillStyle = lc; c.beginPath(); c.arc(X(L[0]), YV(A, v), 6, 0, 7); c.fill(); c.fillStyle = FC; c.beginPath(); c.arc(X(L[0]), YF(A, f), 4.6, 0, 7); c.fill(); }

    /* and the loop the pair of them draws */
    function XF(q) { return B.l + 14 + (B.r - B.l - 34) * q / 100; }
    [[up, K.BLUE], [down, K.ACC]].forEach(function (q) { c.strokeStyle = q[1]; c.lineWidth = 3.4; c.beginPath(); for (var i = 0; i <= 60; i++) c[i ? 'lineTo' : 'moveTo'](XF(i / .6), YV(B, q[0](i / .6))); c.stroke(); });
    c.font = FT(700, z); c.fillStyle = K.BLUE; c.textAlign = 'left'; c.fillText('loading', XF(72) + 8, YV(B, up(72)) + 18); c.fillStyle = K.ACC; c.textAlign = 'right'; c.fillText('unloading', XF(30) - 8, YV(B, down(30)) - 14);
    var lo = YV(B, up(50)), hi = YV(B, down(50)); c.strokeStyle = K.INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(XF(50), lo); c.lineTo(XF(50), hi); c.stroke();
    [[lo, K.BLUE], [hi, K.ACC]].forEach(function (q) { c.fillStyle = q[1]; c.beginPath(); c.arc(XF(50), q[0], 5.6, 0, 7); c.fill(); });
    c.fillStyle = K.INK; c.textAlign = 'left'; c.fillText('Δ ' + (R2(down(50)) - R2(up(50))).toFixed(2) + ' V', XF(50) + 14, lo + 24);
    if (L && (playing || ph > 0)) {
      if (!TALL) { c.strokeStyle = K.MUT; c.lineWidth = 1.4; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(Math.min(A.r, X(L[0]) + 8), YV(A, v)); c.lineTo(A.r, YV(A, v)); c.moveTo(A.r + 46, YV(A, v)); c.lineTo(XF(f) - 9, YV(B, v)); c.stroke(); c.setLineDash([]); }
      c.fillStyle = lc; c.strokeStyle = K.PLATE; c.lineWidth = 2; c.beginPath(); c.arc(XF(f), YV(B, v), 8, 0, 7); c.fill(); c.stroke();
    }
    c.restore();

    var err = (down(50) - up(50)) / 0.06;
    out.innerHTML =
      'at <b>50 N</b> the sensor reads <b class="b">' + R2(up(50)).toFixed(2) +
      '</b> V loading and <b class="r">' + R2(down(50)).toFixed(2) + '</b> V unloading' +
      '<span class="hint">' + (h < 0.05
        ? 'no hysteresis — the voltage lies exactly on the force, and one calibration describes ' +
          'the sensor in both directions'
        : 'the force goes up and comes back down through the same values, but the voltage does not ' +
          'retrace its path: it runs below the force going up and above it coming down. One calibration ' +
          'equation applied to both is wrong by up to <b class="r">' + Math.abs(err).toFixed(0) + ' N</b>.') + '</span>';
  }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var pb = playBtn(row, '▶ Load and unload');
  pb.addEventListener('click', function () {
    playing = !playing;
    pb.classList.toggle('on', playing);
    pb.textContent = playing ? '❚❚ Stop' : '▶ Load and unload';
    if (playing) { t0 = performance.now() - clock * 1000; loop(); }
    else { cancelAnimationFrame(raf); draw(); }
  });
  var cb = el('button', 'ibtn', 'Clear the trace');
  cb.setAttribute('data-reset', '1');
  cb.addEventListener('click', function () { trace = []; clock = 0; ph = 0; t0 = performance.now(); draw(); });
  row.appendChild(cb);

  function add(t) { ph = (t * 2 / CYCLE) % 2; trace.push([t, ph]); while (trace.length > 2 && t - trace[0][0] > TW + 0.2) trace.shift(); }
  function loop() {
    cancelAnimationFrame(raf);
    clock = (performance.now() - t0) / 1000;
    var last = trace[trace.length - 1];
    if (last && clock - last[0] > 0.3) trace = [];     /* a hidden tab: do not join across the gap */
    if (!last || clock - last[0] > 0.02) add(clock);
    draw();
    raf = requestAnimationFrame(loop);
  }

  var sH = slider(u.ctl, 'Hysteresis', 0, 1.5, 0.05, h, function (v) { return v.toFixed(2); },
    function (v) { h = v; draw(); });
  sH.quiet(h);

  node._draw = draw;
  node._start = function () { if (playing) { t0 = performance.now() - clock * 1000; loop(); } };
  node._stop = function () {
    playing = false; cancelAnimationFrame(raf);
    pb.classList.remove('on'); pb.textContent = '▶ Load and unload';
  };
  /* the slide opens with a load and unload already drawn, so the graph is not empty */
  for (var q = 0, E = PRINT ? TW - 1.1 : TW; q <= E; q += 0.025) add(q);
  clock = trace[trace.length - 1][0];
  draw();
});

/* ============================================================
   8. DRIFT
   The force never changes. The voltage does anyway.
   ============================================================ */
D.register('drift', function (node, d) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 700, h: 330, padl: 66, padb: 44, padt: 16,
                            xmin: 0, xmax: 120, ymin: 3.3, ymax: 6.7 });
  var out = readout(u.ctl);
  var m = -0.006, fixed = false, M = 0.06, B = 3.5, V0 = 5.0;   /* calibration from the worked example */

  function noise(t) { return 0.012 * Math.sin(t * 1.7) + 0.008 * Math.sin(t * 0.41 + 1.2); }
  function v(t) { return V0 + (fixed ? 0 : m * t) + noise(t); }

  function draw() {
    var K = C(), i, pts = [];
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 30, 60, 90, 120], yticks: [3.5, 4.5, 5.5, 6.5],
      xlabel: 'time (s)', ylabel: 'voltage (V)', ysize: 13,
      yfmt: function (x) { return x.toFixed(1); } });

    /* what the sensor should be saying, the whole time */
    ax.poly([[0, V0], [120, V0]], { color: K.MUT, width: 1.4, dash: [5, 4] });
    ax.text('the applied force is constant at 25 N', 2, V0 + 0.07,
      { size: 12.5, weight: '700', color: K.MUT, base: 'bottom' });

    for (i = 0; i <= 120; i += 2) pts.push([i, v(i)]);
    ax.dots(pts, { color: K.ACC, r: 3 });
    if (!fixed) ax.fn(function (t) { return V0 + m * t; }, { color: K.BLUE, width: 2, from: 0, to: 120 });
    else ax.poly([[0, V0], [120, V0]], { color: K.GRN, width: 2 });

    var end = V0 + (fixed ? 0 : m * 120);
    var fStart = (V0 - B) / M, fEnd = (end - B) / M;
    out.innerHTML =
      (fixed
        ? 'drift removed — the slope was measured and subtracted'
        : 'the output slides by <b>' + (m * 120).toFixed(2) + '</b> V over two minutes') +
      '<span class="hint">' + (fixed
        ? 'the force reads <b>' + fStart.toFixed(1) + ' N</b> at the start and <b class="g">' +
          fStart.toFixed(1) + ' N</b> two minutes later — as it should'
        : 'put those volts through the calibration and the force appears to go from <b>' +
          fStart.toFixed(1) + ' N</b> to <b class="r">' + fEnd.toFixed(1) +
          ' N</b>, without anybody touching the sensor') + '</span>';
  }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var fb = el('button', 'ibtn', 'Correct the drift');
  fb.addEventListener('click', function () {
    fixed = !fixed; fb.classList.toggle('on', fixed);
    fb.textContent = fixed ? 'Show the raw output' : 'Correct the drift'; draw();
  });
  row.appendChild(fb);
  slider(u.ctl, 'Drift rate', -0.012, 0.012, 0.001, m,
    function (x) { return (x * 1000).toFixed(0) + ' mV/s'; },
    function (x) { m = x; draw(); });

  node._draw = draw;
  draw();
});

/* ============================================================
   9. THE SIGNAL CHAIN — built up one box at a time
   data-stage : how many boxes are lit (1..7)
   ============================================================ */
var CHAIN = [
  { k: 'sensor',  t: 'sensor',              s: 'turns a physical thing into volts' },
  { k: 'box',     t: 'break-out box',       s: 'one terminal per sensor, one cable onward' },
  { k: 'mux',     t: 'multiplexer',         s: 'one channel at a time, in turn' },
  { k: 'amp',     t: 'amplifier',           s: 'fills the A/D’s range' },
  { k: 'sh',      t: 'sample-and-hold',     s: 'freezes the voltage to be measured' },
  { k: 'ad',      t: 'A/D converter',       s: 'volts in, numbers out' },
  { k: 'store',   t: 'storage', t2: '+ software', s: 'written down, then worked on' }
];
/* The chain is drawn as page elements, not on a canvas, so it stays sharp at
   any size: a tile with a symbol for each stage, lit as far as the lecture has
   got, the stage being introduced in the accent colour with its one line. */
var GLYPH = {
  sensor: '<path d="M7 37 H13 V13 H18 V35 H23 V13 H28 V35 H33 V13 H38 V37 H41"/><path d="M5 43 H43" opacity=".45"/>',
  box: '<rect x="6" y="13" width="36" height="24" rx="4"/><circle cx="15" cy="21" r="2.6"/><circle cx="24" cy="21" r="2.6"/><circle cx="33" cy="21" r="2.6"/><circle cx="15" cy="30" r="2.6"/><circle cx="24" cy="30" r="2.6"/><circle cx="33" cy="30" r="2.6"/><path d="M15 6 V13 M24 6 V13 M33 6 V13 M24 37 V43"/>',
  mux: '<path d="M4 10 H12 M4 24 H12 M4 38 H12 M36 24 H44"/><circle cx="14.5" cy="10" r="2.5"/><circle cx="14.5" cy="24" r="2.5"/><circle cx="14.5" cy="38" r="2.5"/><path d="M34 24 L18 11.6"/><circle cx="34" cy="24" r="3" fill="currentColor"/>',
  amp: '<path d="M14 8 L40 24 L14 40 Z"/><path d="M4 24 H14 M40 24 H45"/><path d="M19.5 24 H27.5 M23.5 20 V28"/>',
  sh: '<path d="M5 38 C13 38 15 12 24 11 C32 10 34 24 43 25" opacity=".45" stroke-dasharray="3 3.4"/><path d="M6 35 H14 V22 H22 V11 H31 V17 H38 V25 H44"/>',
  ad: '<path d="M4 24 C7 10 12 10 15 24 C18 38 21 38 23 27"/><path d="M27 8 V40" opacity=".45"/><text x="38" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor" stroke="none">10</text><text x="38" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor" stroke="none">01</text>',
  store: '<ellipse cx="24" cy="12" rx="15" ry="5.5"/><path d="M9 12 V36 C9 39 16 41.5 24 41.5 C32 41.5 39 39 39 36 V12"/><path d="M9 20 C9 23 16 25.5 24 25.5 C32 25.5 39 23 39 20 M9 28 C9 31 16 33.5 24 33.5 C32 33.5 39 31 39 28"/>'
};
D.register('daqchain', function (node, d) {
  var lit = Math.max(1, Math.min(CHAIN.length, parseInt(d.stage || CHAIN.length, 10)));
  var down = D.portrait() || d.down === '1', h = '';
  CHAIN.forEach(function (q, i) {
    var now = i === lit - 1;
    h += '<li class="chs' + (i < lit ? ' on' : '') + (now ? ' now' : '') + '">' +
      '<span class="cht"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GLYPH[q.k] + '</svg></span>' +
      '<span class="chx"><b>' + q.t + (q.t2 ? ' ' + q.t2 : '') + '</b>' + (now ? '<i>' + q.s + '</i>' : '') + '</span></li>';
  });
  node.innerHTML = '<div class="chain' + (down ? ' down' : '') + '"><p class="chend">a physical quantity</p><ol>' + h + '</ol><p class="chend">numbers on a disk</p></div>';
});

/* The chain again, inside a wearable: what is in the case, what is gone, what is new. */
GLYPH.cpu = '<rect x="13" y="13" width="22" height="22" rx="3"/><path d="M18 13 V6 M24 13 V6 M30 13 V6 M18 42 V35 M24 42 V35 M30 42 V35 M13 18 H6 M13 24 H6 M13 30 H6 M42 18 H35 M42 24 H35 M42 30 H35"/>';
GLYPH.radio = '<circle cx="24" cy="30" r="3.4" fill="currentColor"/><path d="M16.5 23.5 a10 10 0 0 1 15 0 M10.5 17.5 a18.5 18.5 0 0 1 27 0 M24 34 V43"/>';
D.register('wearchain', function (node) {
  var L = [
    ['sensor', 'sensor', 'a tiny mass on springs, on a chip', ''],
    ['mux', 'multiplexer', 'if there is one, it switches between the axes', ''],
    ['amp', 'amplifier', 'you set it by choosing the range', ''],
    ['sh', 'sample-and-hold', 'on the same chip', ''],
    ['ad', 'A/D converter', 'on the same chip, often 16-bit', ''],
    ['cpu', 'processing', 'filters, works out angles', 'new'],
    ['store', 'memory', 'some sensors log the data on board', 'new'],
    ['radio', 'radio', 'sends numbers, not volts', 'new either']];
  function tile(q) {
    return '<li class="chs on ' + (q[3] ? 'now' + q[3].slice(3) : '') + '"><span class="cht"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GLYPH[q[0]] +
      '</svg></span><span class="chx"><b>' + q[1] + '</b><i>' + q[2] + '</i></span></li>';
  }
  node.innerHTML = '<div class="wear"><div class="wcase"><p class="wlab">inside the case, on one small battery</p><ol>' + L.map(tile).join('') + '</ol></div>' +
    '<div class="wout"><p class="wlab">outside</p><ol>' + tile(['store', 'storage + software', 'a phone or a computer, live or later', '']) + '</ol></div>' +
    '<p class="wgone"><span class="cht"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + GLYPH.box + '<path d="M5 43 L43 5" stroke="var(--accent)" stroke-width="4"/></svg></span><b>break-out box</b> gone: the sensor and the A/D are already connected</p>' +
    '<p class="wkey"><s></s> new in a wearable</p></div>';
});

/* A sensor on a runner's shank: pick a range and a sampling rate, and see which
   impact peaks survive. The trace is modelled on easy running, not measured. */
D.register('shank', function (node) {
  var TALL = D.portrait(), u = build(node), wrap = u.cv.parentNode.parentNode;
  var CW = TALL ? 470 : 1060, CH = TALL ? 400 : 336, T = 2.8;
  var ax = new Axes(u.cv, { w: CW, h: CH, padl: 62, padr: 16, padt: 30, padb: 44, fluid: false, xmin: 0, xmax: T, ymin: -5, ymax: 12 });
  u.cv.style.maxWidth = TALL ? '680px' : '1060px';
  var pic = el('div', 'shpic'); pic.innerHTML = '<img src="assets/r_shank.jpg?v=20261225d" alt="A lower leg in a running shoe with a small sensor strapped to the shin above the ankle; an arrow shows the axis along the shank">';
  wrap.classList.add('shgrid'); wrap.insertBefore(pic, wrap.firstChild);
  var tl = el('div', 'shtiles'); wrap.insertBefore(tl, u.ctl);
  var HIT = [[0.31, 8.6], [1.013, 9.4], [1.716, 8.3], [2.419, 9.0]], range = 4, fs = 50;
  function g(s, m, w) { var q = (s - m) / w; return Math.exp(-q * q / 2); }
  function f(t) {
    var y = 1 + 0.55 * Math.sin(2 * Math.PI * (t - 0.31) / 0.703 + 2.2) + 0.25 * Math.sin(4 * Math.PI * (t - 0.31) / 0.703);
    HIT.forEach(function (h) { var s = t - h[0]; if (s < -0.12 || s > 0.4) return;
      y += (h[1] - 1.75) * g(s, 0, 0.0085) - 0.9 * g(s, -0.028, 0.011) - 2.5 * g(s, 0.027, 0.011) + 1.5 * g(s, 0.058, 0.016) - 0.7 * g(s, 0.092, 0.018) + 1.0 * g(s, 0.16, 0.05); });
    return y;
  }
  /* the real peak near each contact, found on the trace itself */
  var REAL = HIT.map(function (h) { var m = -9, at = 0; for (var i = -300; i <= 300; i++) { var t = h[0] + i / 1e4, v = f(t); if (v > m) { m = v; at = t; } } return [at, m]; });

  function draw() {
    var K = C(), i, P = [], step = 2 * range / 65536, clip = 0;
    for (i = 0; i / fs <= T + 1e-9; i++) { var v = f(i / fs), c = Math.max(-range, Math.min(range - step, v)); if (v !== c) clip++; P.push([i / fs, Math.round(c / step) * step]); }
    var best = REAL.map(function (r) { var b = null; P.forEach(function (p) { if (Math.abs(p[0] - r[0]) < 0.022 && (!b || p[1] > b[1])) b = p; }); return b; });
    ax.clear();
    ax.frame({ grid: false, zero: true, xticks: [0, 0.5, 1, 1.5, 2, 2.5], xfmt: function (v) { return v.toFixed(1); }, yticks: [-4, 0, 4, 8, 12], xlabel: 'time (s)', ylabel: 'acceleration (g)', ysize: 15, yfmt: function (v) { return (v < 0 ? '−' : '') + Math.abs(v); } });
    if (range < 12) { ax.rect(0, Math.max(-5, -range), T, range, { fill: K.FILL0 });
      [range, -range].forEach(function (y) { if (y > -5) ax.poly([[0, y], [T, y]], { color: K.ACC, width: 2, dash: [7, 5] }); });
      ax.text((TALL ? '±' : 'range ±') + range + ' g', ax.X(0) + 7, ax.Y(range) - 12, { px: true, size: 14.5, weight: '700', color: K.ACC }); }
    ax.fn(f, { color: K.SOFT, width: 5, n: 2200 });
    ax.poly(P, { color: K.BLUE, width: 2.2 });
    if (fs <= 220) ax.dots(P, { color: K.BLUE, r: fs > 120 ? 2.4 : 3.6 });
    best.forEach(function (b, k) { if (!b) return; var r = REAL[k], ok = b[1] / r[1] > 0.95 && b[1] < range - 2 * step, hi = Math.max(r[1], b[1]);
      ax.dots([b], { color: ok ? K.GRN : K.ACC, r: 7 });
      ax.text(b[1].toFixed(1) + ' g', ax.X(r[0]) + 13, Math.abs(ax.Y(hi) + 4 - ax.Y(range)) < 14 ? ax.Y(range) - 15 : ax.Y(hi) + 4, { px: true, size: 16.5, weight: '750', color: ok ? K.GRN : K.ACC }); });
    ax.text('modelled on easy running, not measured', ax.X(T) - 2, 14, { px: true, size: 13, weight: '600', color: K.MUT, align: 'right' });
    var kept = best.filter(function (b, k) { return b && b[1] / REAL[k][1] > 0.95 && b[1] < range - 2 * step; }).length, mr = REAL.reduce(function (s, r) { return s + r[1]; }, 0) / 4, mb = best.reduce(function (s, b) { return s + b[1]; }, 0) / 4, e = (mb / mr - 1) * 100;
    var why = clip ? (range < 9.7 && fs < 200 ? 'clipped, and too few samples to catch the top' : 'clipped: the range is too small') : (kept < 4 ? 'the samples land beside the peaks' : 'every peak within 5%');
    tl.innerHTML = '<div><span>average peak, real</span><b>' + mr.toFixed(1) + ' g</b></div>' +
      '<div class="' + (kept === 4 ? 'ok' : 'bad') + '"><span>average peak, recorded</span><b>' + mb.toFixed(1) + ' g</b><i>' + (e > -1.5 ? 'within 1%' : Math.abs(e).toFixed(0) + '% low') + '</i></div>' +
      '<div><span>smallest step, 16-bit</span><b>' + step.toFixed(5) + ' g</b></div>' +
      '<div><span>data, 3 axes</span><b>' + (fs * 6 * 3600 / 1e6).toFixed(1) + ' MB</b><i>an hour</i></div>' +
      '<p class="' + (kept === 4 ? 'ok' : 'bad') + '">' + why + '</p>';
  }
  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  labelled(row, 'range', seg(el('div'), [[2, '±2 g'], [4, '±4 g'], [8, '±8 g'], [16, '±16 g']], range, function (v) { range = v; draw(); }));
  labelled(row, 'samples per second', seg(el('div'), [[25, '25'], [50, '50'], [100, '100'], [200, '200'], [400, '400'], [800, '800']], fs, function (v) { fs = v; draw(); }));
  node._draw = draw; draw();
});

D.boot();
})();
