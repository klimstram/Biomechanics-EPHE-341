/* ============================================================
   EPHE 341 — Signals
   Interactive figures. Needs deck-core.js. No other dependencies.

   Everything here is computed, not drawn from stored data: the sine waves,
   the sampling, the DFT, the filters and the noise are all generated in the
   browser so the sliders change the actual numbers rather than swapping
   pre-rendered pictures.
   ============================================================ */
(function () {
'use strict';

var D = window.DECK;
var Axes = D.Axes, el = D.el, slider = D.slider, playBtn = D.playBtn,
    readout = D.readout, build = D.build, axisTicks = D.axisTicks;
function C() { return D.colors(); }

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
function fmt(v, n) { n = n == null ? 1 : n; return v.toFixed(n); }
function label(c, s, x, y, o) {
  o = o || {};
  c.save();
  c.font = (o.weight || '700') + ' ' + (o.size || 13) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  if (o.plate) {
    var w = c.measureText(s).width, p = 4;
    var ox = o.align === 'right' ? -w - p : (o.align === 'center' ? -w / 2 - p : -p);
    c.fillStyle = C().PLATE; c.globalAlpha = 0.85;
    c.fillRect(x + ox, y - (o.size || 13) * 0.75, w + p * 2, (o.size || 13) * 1.5);
    c.globalAlpha = 1;
  }
  c.fillStyle = o.color || C().INK;
  c.fillText(s, x, y); c.restore();
}

/* ---------------- signal maths ---------------- */

/* A deterministic pseudo-random sequence: the figure has to look the same
   every time it is drawn, or dragging a slider makes the noise crawl and it
   becomes impossible to see what the slider actually did. */
function rng(seed) {
  var s = seed || 12345;
  return function () {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return (s / 0x7fffffff) * 2 - 1;
  };
}
function noiseArray(n, seed) {
  var r = rng(seed), out = [], i;
  for (i = 0; i < n; i++) out.push(r());
  return out;
}

/* Discrete Fourier transform, O(n²) — n is at most a few hundred here and it
   runs in well under a millisecond, so there is no reason for anything
   cleverer. Returns the single-sided amplitude spectrum. */
function dft(x, fs) {
  var N = x.length, half = Math.floor(N / 2), out = [], k, n2, re, im, a;
  for (k = 0; k <= half; k++) {
    re = 0; im = 0;
    for (n2 = 0; n2 < N; n2++) {
      a = 2 * Math.PI * k * n2 / N;
      re += x[n2] * Math.cos(a);
      im -= x[n2] * Math.sin(a);
    }
    out.push({ f: k * fs / N, a: 2 * Math.hypot(re, im) / N });
  }
  if (out.length) out[0].a /= 2;
  return out;
}

/* A second-order Butterworth run forwards and then backwards, which is what
   biomechanics actually uses: filtering twice cancels the phase lag that
   slide 21 lists as the problem with filtering. */
function butter(x, fc, fs, type) {
  if (fc <= 0 || fc >= fs / 2) return x.slice();
  if (type === 'high') {
    /* the high-pass of the same corner is just what the low-pass throws away */
    var lo = butter(x, fc, fs, 'low');
    return x.map(function (v, i) { return v - lo[i]; });
  }
  var wc = Math.tan(Math.PI * fc / fs), k1 = Math.SQRT2 * wc, k2 = wc * wc;
  var a0 = k2 / (1 + k1 + k2), a1 = 2 * a0, a2 = a0;
  var b1 = 2 * a0 * (1 / k2 - 1), b2 = 1 - (a0 + a1 + a2 + b1);
  function pass(v) {
    var y = [], i;
    for (i = 0; i < v.length; i++) {
      var xm1 = i > 0 ? v[i - 1] : v[0], xm2 = i > 1 ? v[i - 2] : v[0];
      var ym1 = i > 0 ? y[i - 1] : v[0], ym2 = i > 1 ? y[i - 2] : v[0];
      y.push(a0 * v[i] + a1 * xm1 + a2 * xm2 + b1 * ym1 + b2 * ym2);
    }
    return y;
  }
  /* Pad before filtering. Without this the recursion starts from a flat guess
     at each end and the first and last few cycles come back bent — the edge
     distortion you can see on any unpadded biomechanics trace, and the reason
     filtfilt pads by default. The padding is an ODD reflection: the signal is
     turned through the end point, so both the value and the slope carry across
     and the join adds no step of its own. */
  var n = x.length;
  var pad = Math.max(12, Math.min(n - 1, Math.round(3 * fs / fc)));
  var q = [], i;
  for (i = pad; i >= 1; i--) q.push(2 * x[0] - x[i]);
  for (i = 0; i < n; i++) q.push(x[i]);
  for (i = 1; i <= pad; i++) q.push(2 * x[n - 1] - x[n - 1 - i]);
  var f1 = pass(q), f2 = pass(f1.slice().reverse());
  return f2.reverse().slice(pad, pad + n);
}

function movingAverage(x, win) {
  var n = x.length, half = Math.floor(win / 2), out = [], i, j, s, c2;
  for (i = 0; i < n; i++) {
    s = 0; c2 = 0;
    for (j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) { s += x[j]; c2++; }
    out.push(s / c2);
  }
  return out;
}

/* least-squares polynomial fit by normal equations + Gaussian elimination */
function polyFit(xs, ys, order) {
  var m = order + 1, A = [], b = [], i, j, k;
  for (i = 0; i < m; i++) {
    A.push(new Array(m).fill(0)); b.push(0);
    for (j = 0; j < m; j++) for (k = 0; k < xs.length; k++) A[i][j] += Math.pow(xs[k], i + j);
    for (k = 0; k < xs.length; k++) b[i] += ys[k] * Math.pow(xs[k], i);
  }
  for (i = 0; i < m; i++) {
    var p = i;
    for (j = i + 1; j < m; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    var t = A[i]; A[i] = A[p]; A[p] = t; var tb = b[i]; b[i] = b[p]; b[p] = tb;
    if (Math.abs(A[i][i]) < 1e-12) continue;
    for (j = i + 1; j < m; j++) {
      var f = A[j][i] / A[i][i];
      for (k = i; k < m; k++) A[j][k] -= f * A[i][k];
      b[j] -= f * b[i];
    }
  }
  var c = new Array(m).fill(0);
  for (i = m - 1; i >= 0; i--) {
    var s = b[i];
    for (j = i + 1; j < m; j++) s -= A[i][j] * c[j];
    c[i] = Math.abs(A[i][i]) < 1e-12 ? 0 : s / A[i][i];
  }
  return function (x) {
    var v = 0;
    for (var q = c.length - 1; q >= 0; q--) v = v * x + c[q];
    return v;
  };
}

function rms(v) {
  var s = 0, i;
  for (i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s / v.length);
}


/* ---------------- shared by the figures of this lecture ---------------- */
function light() { return document.documentElement.getAttribute('data-theme') === 'light'; }
function still() { return /print-pdf/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches; }
/* a figure that lays itself out: w × h on a screen, pw × ph on a phone.
   ctl: false for a figure without controls */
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
/* a slider that moves by itself until somebody takes hold of it */
function selfslide(node, host, name, n, at, show, set, secs) {
  var on = false, raf, t0 = 0, i = at;
  var s = slider(host, name, 0, n - 1, 1, at, function (v) { return show(Math.round(v)); }, function (v) { if (!on) { i = Math.round(v); set(i); } });
  function loop(ts) { if (!on) return; if (!t0) t0 = ts; var k = Math.floor((ts - t0) / 1000 / secs) % (n + 1); k = Math.min(n - 1, k); if (k !== i) { i = k; s.quiet(i); set(i); } raf = requestAnimationFrame(loop); }
  function stop() { on = false; cancelAnimationFrame(raf); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { s.input.addEventListener(e, stop, { passive: true }); });
  node._start = function () { if (still()) return; stop(); on = true; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { stop(); i = at; s.quiet(i); set(i); };
  return s;
}
function arrow(c, x0, y0, x1, y1, o) {
  var L = Math.hypot(x1 - x0, y1 - y0), w = o.width || 3, h = Math.min(L, w * 3.4), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  if (!(L > 1)) return;
  c.save(); c.strokeStyle = c.fillStyle = o.color; c.lineWidth = w; c.lineCap = 'butt';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - ux * h * .8, y1 - uy * h * .8); c.stroke();
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * h - uy * h * .5, y1 - uy * h + ux * h * .5); c.lineTo(x1 - ux * h + uy * h * .5, y1 - uy * h - ux * h * .5); c.closePath(); c.fill(); c.restore();
}
function line(c, a, col, w, dash) { c.save(); c.strokeStyle = col; c.lineWidth = w || 1.5; if (dash) c.setLineDash(dash); c.beginPath(); a.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke(); c.restore(); }
function ease(q) { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }
function d0(v) { return v.toFixed(0); } function d1(v) { return v.toFixed(1); }
function zip(xs, ys, m) { var o = [], i; m = m == null ? xs.length : m; for (i = 0; i < m; i++) o.push([xs[i], ys[i]]); return o; }
/* noise with a normal distribution, the same every time */
function gauss(n, seed) {
  var s = seed >>> 0, o = [], i;
  function r() { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  for (i = 0; i < n; i++) o.push(Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()));
  return o;
}
/* one noisy recording, used by the slides on filtering, smoothing and fitting */
var ND = (function () {
  var n = 110, g = gauss(n, 21), x = [], y = [], s = [], i;
  for (i = 0; i < n; i++) { x.push(i / (n - 1) * 12.5); s.push(Math.sin(x[i] + .35)); y.push(s[i] + .42 * g[i]); }
  return { x: x, y: y, s: s, fs: (n - 1) / 12.5 };
})();
function toUnit(x) { return x / 6.25 - 1; }
function ndPoly(k) { var f = polyFit(ND.x.map(toUnit), ND.y, k); return ND.x.map(function (v) { return f(toUnit(v)); }); }
/* signal to noise ratio against the true signal: how large the signal is, over what is left of the noise */
function sn(y) { var a = 0, b = 0; ND.s.forEach(function (v, i) { a += v * v; b += (y[i] - v) * (y[i] - v); }); return Math.sqrt(a / b); }


/* ============================================================
   THE LIMITATIONS OF A SENSOR: one true signal, recorded three times
   ============================================================ */
D.register('limits', function (node) {
  var b = fig(node, 660, 540, 430, 560, false), ax = b.ax, n = 400, T = .5, g = gauss(n, 5), i;
  function sig(t) { return Math.sin(2 * Math.PI * 4 * t) + .55 * Math.sin(2 * Math.PI * 8 * t + .5); }
  var t = [], tr = [], sensor = [], hum = [], few = [];
  for (i = 0; i < n; i++) { t.push(i / (n - 1) * T); tr.push(sig(t[i])); sensor.push(tr[i] + .17 * g[i]); hum.push(tr[i] + .24 * Math.sin(2 * Math.PI * 60 * t[i])); }
  for (i = 0; i <= 15; i++) few.push([i / 15 * T, sig(i / 15 * T)]);
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, q = Math.min(1, (s % 7) / 4.6), rh = (H - 78) / 3, m = Math.max(2, Math.round(q * n)); ax.clear();
    line(c, [[14, 16], [48, 16]], K.SOFT, 4); label(c, 'true signal', 56, 16, { color: K.MUT, size: 16 }); line(c, [[b.port ? 190 : 210, 16], [b.port ? 224 : 244, 16]], K.ACC, 4); label(c, 'what we record', b.port ? 232 : 252, 16, { color: K.ACC, size: 16 });
    ['Sampling', 'Sensor error', 'Environmental error'].forEach(function (nm, r) {
      var y0 = 38 + r * rh; part(ax, 14, y0 + 32, W - 12, y0 + rh - 6, 0, T, -1.75, 1.75);
      label(c, nm, 14, y0 + 16, { color: K.BLUE, size: 18 });
      c.save(); c.fillStyle = K.FILL0; c.fillRect(ax.pl, ax.pt, W - ax.pl - ax.pr, H - ax.pt - ax.pb); c.restore();
      ax.poly(zip(t, tr), { color: K.SOFT, width: 5 });
      if (r === 0) { var f = few.filter(function (p) { return p[0] <= q * T + 1e-6; }); ax.poly(f, { color: K.ACC, width: 2 }); ax.dots(f, { color: K.ACC, r: 5.5 }); }
      else ax.poly(zip(t, r === 1 ? sensor : hum, m), { color: K.ACC, width: 1.8 });
    });
    part(ax, 0, 0, W, H, 0, 1, 0, 1); label(c, 'half a second', W / 2, H - 12, { color: K.INK, size: 15, align: 'center' });
  }, 5);
});


/* ============================================================
   FOUR WAYS TO MINIMIZE THE NOISE, before and after
   ============================================================ */
D.register('fourways', function (node) {
  var b = fig(node, 700, 540, 430, 600, false), ax = b.ax, K, c, x = ND.x;
  function few(k) { var o = [], i; for (i = 0; i <= k; i++) { var v = i / k * 12.5; o.push([v, Math.sin(2 * v + .35)]); } return o; }
  var tr = ND.x.map(function (v) { return [v, Math.sin(2 * v + .35)]; });
  var R = [['Sampling properly'], ['Smoothing data', movingAverage(ND.y, 13)], ['Filtering data', butter(ND.y, .32, ND.fs, 'low')], ['Fitting data', ndPoly(7)]];
  plays(node, function (s) {
    c = ax.c; K = C(); ax.clear(); var W = b.W, H = b.H, s1 = s % 8, q = ease((s1 - 1.4) / 3.6), gx = b.port ? 14 : 24, w = (W - gx) / 2, h = (H - 8) / 2;
    R.forEach(function (r, i) {
      var x0 = (i % 2) * (w + gx), y0 = Math.floor(i / 2) * (h + 8); label(c, r[0], x0 + 2, y0 + 18, { color: K.BLUE, size: b.port ? 16 : 19 });
      part(ax, x0 + 2, y0 + 38, x0 + w - 2, y0 + h - 8, 0, 12.5, -2.2, 2.2); c.save(); c.fillStyle = K.FILL0; c.fillRect(ax.pl, ax.pt, W - ax.pl - ax.pr, H - ax.pt - ax.pb); c.restore();
      var X = ax.X(q * 12.5);
      function side(a, z, f) { c.save(); c.beginPath(); c.rect(a, ax.pt, z - a, H - ax.pt - ax.pb); c.clip(); f(); c.restore(); }
      var L = ax.pl, Rr = W - ax.pr;
      if (i === 0) {
        ax.poly(tr, { color: K.SOFT, width: 4 });
        side(X, Rr, function () { ax.poly(few(9), { color: K.MUT, width: 2.2 }); ax.dots(few(9), { color: K.MUT, r: 5 }); });
        side(L, X, function () { ax.poly(few(48), { color: K.ACC, width: 2.6 }); ax.dots(few(48), { color: K.ACC, r: 3.6 }); });
      } else {
        side(X, Rr, function () { ax.poly(zip(x, ND.y), { color: K.MUT, width: 1.8 }); });
        side(L, X, function () { ax.poly(zip(x, ND.y), { color: K.SOFT, width: 1.2 }); ax.poly(zip(x, r[1]), { color: K.ACC, width: 3.6 }); });
      }
      if (q > .01 && q < .995) line(c, [[X, ax.pt], [X, H - ax.pb]], K.BLUE, 2.5);
    });
  }, 3.25);
});


/* ============================================================
   THE SAME NOISY SIGNAL THROUGH A FILTER WITH FIVE CUT-OFFS
   ============================================================ */
var CUTS = [.05, .10, .15, .20, .25];
function noisyPair(ax, y, K, o) {
  ax.poly(zip(ND.x, ND.y), { color: K.SOFT, width: 1.6 }); ax.poly(zip(ND.x, y), { color: K.ACC, width: o || 4 });
}
D.register('clean', function (node) {
  var b = fig(node, 700, 540, 430, 470, false), ax = b.ax, Y = CUTS.map(function (k) { return butter(ND.y, k * ND.fs / 2, ND.fs, 'low'); }), raw = sn(ND.y);
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, i = Math.floor(s / 1.9) % 5; ax.clear();
    label(c, (b.port ? 'cut-off ' : 'Butterworth filter, cut-off ') + CUTS[i].toFixed(2) + ' of the Nyquist frequency', 6, 18, { size: b.port ? 16 : 20 });
    line(c, [[8, 50], [40, 50]], K.SOFT, 4); label(c, 'raw', 48, 50, { color: K.MUT, size: 16 }); line(c, [[96, 50], [128, 50]], K.ACC, 4); label(c, 'filtered', 136, 50, { color: K.ACC, size: 16 });
    part(ax, 48, 76, W - 12, H - (b.port ? 116 : 118), 0, 12.5, -2.2, 2.2);
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10, 12], yticks: [-2, -1, 0, 1, 2], yfmt: d0 }); noisyPair(ax, Y[i], K);
    /* signal to noise, as two bars */
    var y0 = H - 66, bw = W - (b.port ? 176 : 210), v = sn(Y[i]), k = bw / 12; part(ax, 0, 0, W, H, 0, 1, 0, 1);
    label(c, 'S/N', 6, y0 + 26, { size: 18 });
    [['raw', raw, K.MUT], ['filtered', v, K.ACC]].forEach(function (r, j) { var y = y0 + 8 + j * 34; label(c, r[0], b.port ? 116 : 134, y, { color: r[2], size: 16, align: 'right' }); c.fillStyle = r[2]; c.fillRect(b.port ? 124 : 144, y - 10, r[1] * k, 20); label(c, d1(r[1]), (b.port ? 124 : 144) + r[1] * k + 8, y, { color: r[2], size: 16 }); });
  }, 2.5);
});


/* ============================================================
   FILTERING, SMOOTHING AND FITTING, one small graph beside each definition
   ============================================================ */
D.register('method', function (node, d) {
  var b = fig(node, 640, 150, 430, 210, false), ax = b.ax, k = d.kind;
  var V = k === 'filter' ? [.25, .20, .15, .10] : k === 'smooth' ? [3, 5, 9, 13] : [1, 3, 5, 7], Y = V.map(function (v) { return k === 'filter' ? butter(ND.y, v * ND.fs / 2, ND.fs, 'low') : k === 'smooth' ? movingAverage(ND.y, v) : ndPoly(v); });
  plays(node, function (s) {
    var c = ax.c, K = C(), i = Math.floor(s / 1.6) % 4; ax.clear();
    label(c, k === 'filter' ? 'cut-off ' + V[i].toFixed(2) + ' of the Nyquist frequency' : k === 'smooth' ? 'average of ' + V[i] + ' points' : i ? 'polynomial of degree ' + V[i] : 'straight line', 6, 14, { color: K.ACC, size: b.port ? 17 : 16 });
    part(ax, 4, 28, b.W - 4, b.H - 4, 0, 12.5, -2.1, 2.1); ax.poly([[0, 0], [12.5, 0]], { color: K.GRID, width: 2 }); noisyPair(ax, Y[i], K, 3.6);
  }, 5);
});


/* ============================================================
   NYQUIST: how fast is fast enough?
   The 10 Hz signal of the original slides. The wave through the samples has the
   frequency |F − m·fs|, with m the nearest whole number: that is the slow wave
   the samples show when there are too few of them.
   ============================================================ */
var RATES = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200];
D.register('nyquist', function (node, d) {
  var b = fig(node, 1120, d.join ? 390 : 380, 430, 400, 'read'), ax = b.ax, F = 10, i0 = RATES.indexOf(+d.rate), fs = RATES[i0], join = d.join === '1', T0 = .025;
  function draw() {
    var c = ax.c, K = C(), i, t, pts = []; ax.clear(); part(ax, 58, 40, b.W - 16, b.H - 52, 0, 1, -1.18, 1.18);
    ax.frame({ grid: true, xticks: b.port ? [0, .5, 1] : [0, .2, .4, .6, .8, 1], yticks: [-1, 0, 1], xlabel: 'Time (s)', ylabel: 'amplitude', xfmt: d1, yfmt: d0, ylabelx: 4 });
    function f(t) { return Math.sin(2 * Math.PI * F * t); }
    ax.fn(f, { color: K.SOFT, width: 3.4, n: 1200 });
    for (i = 0; T0 + i / fs <= 1.0001; i++) pts.push([T0 + i / fs, f(T0 + i / fs)]);
    var m = fs >= 2 * F ? 0 : Math.round(F / fs), fa = F - m * fs, a = Math.abs(fa);
    if (join) ax.poly(pts, { color: K.ACC, width: 2.8 });
    else ax.fn(function (t) { return Math.sin(2 * Math.PI * F * T0 + 2 * Math.PI * fa * (t - T0)); }, { color: K.ACC, width: 2.8, n: 1200 });
    ax.dots(pts, { color: K.BLUE, r: fs > 60 ? 4 : 6 });
    line(c, [[60, 16], [92, 16]], K.SOFT, 4); label(c, b.port ? '10 Hz' : '10 Hz analog signal', 100, 16, { color: K.MUT, size: 17 });
    var x1 = b.port ? 176 : 320; line(c, [[x1, 16], [x1 + 32, 16]], K.ACC, 4);
    label(c, join ? 'samples joined' : (b.port ? 'samples: ' : 'the wave the samples show: ') + (a < .01 ? 'none' : fmt(a, 0) + ' Hz'), x1 + 40, 16, { color: K.ACC, size: 17 });
    b.out.innerHTML = 'sampling at <b>' + fs + ' Hz</b>, <b>' + (fs / 20 >= 1 ? fmt(fs / 20, fs % 20 ? 1 : 0) + (fs === 20 ? '× the Nyquist rate: twice the signal’s 10 Hz' : '× the Nyquist rate') : 'below the Nyquist rate') + '</b> of 20 Hz' +
      (join ? '' : a < .01 ? '. The samples show <b class="r">a flat line</b>' : fs < 20 ? '. The samples show <b class="r">' + (a > 7.5 && a < 8.5 ? 'an ' : 'a ') + fmt(a, 0) + ' Hz wave</b>' : '. The samples show the <b class="g">10 Hz</b> signal');
    if (fs === 20) b.out.innerHTML = 'sampling at <b>20 Hz</b>, twice the 10 Hz of the signal: <b>the Nyquist rate</b>' + (join ? '' : '. The samples show the <b class="g">10 Hz</b> signal');
  }
  slider(b.ctl, 'Sampling frequency', 0, RATES.length - 1, 1, i0, function (v) { return RATES[Math.round(v)] + ' Hz'; }, function (v) { fs = RATES[Math.round(v)]; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   THE FOUR COMPONENTS OF A SIGNAL
   ============================================================ */
D.register('components', function (node) {
  var b = fig(node, 760, 440, 430, 400), ax = b.ax, f = 2, a = 1, off = 0, ph = 0;
  function draw() {
    var c = ax.c, K = C(), W = 2 * Math.PI, sz = b.port ? 14 : 17; ax.clear(); part(ax, 52, 16, b.W - 12, b.H - 50, 0, 2, -3.4, 3.8);
    ax.frame({ grid: true, xticks: [0, .5, 1, 1.5, 2], yticks: [-3, -2, -1, 0, 1, 2, 3], xlabel: 'Time (s)', xfmt: d1, yfmt: d0, zero: true });
    ax.fn(function (t) { return Math.sin(W * 2 * t); }, { color: K.SOFT, width: 2, dash: [6, 5], n: 500 });
    ax.fn(function (t) { return off + a * Math.sin(W * f * t + ph * Math.PI / 180); }, { color: K.BLUE, width: 3.6, n: 900 });
    if (Math.abs(off) > .04) { ax.poly([[0, off], [2, off]], { color: K.GRN, width: 2, dash: [5, 4] }); arrow(c, ax.X(.03), ax.Y(0), ax.X(.03), ax.Y(off), { color: K.GRN, width: 3.4 }); }
    /* where a rise through the middle is: the start of a cycle */
    var T = 1 / f, t0 = -ph / 360 * T, y1 = 3.25; while (t0 < .04) t0 += T; if (t0 + T <= 2.001) { line(c, [[ax.X(t0), ax.Y(y1)], [ax.X(t0 + T), ax.Y(y1)]], K.ACC, 3); [t0, t0 + T].forEach(function (q) { line(c, [[ax.X(q), ax.Y(y1) - 8], [ax.X(q), ax.Y(y1) + 8]], K.ACC, 3); line(c, [[ax.X(q), ax.Y(y1) + 8], [ax.X(q), ax.Y(off)]], K.ACC, 1.2, [3, 4]); }); }
    label(c, 'one cycle: ' + fmt(T, 2) + ' s', ax.X(Math.max(.02, Math.min(1.35, t0 + T + .05 > 1.4 ? 1.4 : t0 + T + .05))), ax.Y(y1), { color: K.ACC, size: sz, plate: true });
    var tp = t0 + T / 4; while (tp + T < 2) tp += T; if (a > .05) arrow(c, ax.X(tp), ax.Y(off), ax.X(tp), ax.Y(off + a), { color: K.VIO, width: 3.4 });
  }
  b.ctl.classList.add('g2');
  slider(b.ctl, '<b class="cA">Frequency</b>', .5, 8, .5, f, function (v) { return fmt(v, 1) + ' Hz'; }, function (v) { f = v; draw(); });
  slider(b.ctl, '<b class="cV">Amplitude</b>', 0, 2, .1, a, function (v) { return fmt(v, 1); }, function (v) { a = v; draw(); });
  slider(b.ctl, '<b class="cG">Offset</b>', -1, 1, .1, off, function (v) { return fmt(v, 1).replace('-', '−'); }, function (v) { off = v; draw(); });
  slider(b.ctl, '<b class="cO">Phase shift</b>', -180, 180, 15, ph, function (v) { return fmt(v, 0).replace('-', '−') + '°'; }, function (v) { ph = v; draw(); });
  node._draw = draw; draw();
});
D.register('four', function (node) {
  var b = fig(node, 1120, 500, 430, 620, false), ax = b.ax;
  var R = [['Frequency: ', 'f', 'cA'], ['Amplitude: ', 'a', 'cV'], ['Offset: ', 'a₀', 'cG'], ['Phase angle (shift): ', 'θ', 'cO']];
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, col = [K.ACC, K.VIO, K.GRN, K.ORG], q = s % 5, e = q < .6 ? 0 : q < 2 ? ease((q - .6) / 1.4) : q < 3.6 ? 1 : 1 - ease((q - 3.6) / 1.4), rh = H / 4; ax.clear();
    R.forEach(function (r, i) {
      var y0 = i * rh, x0 = b.port ? 6 : 250, ly = b.port ? y0 + 16 : y0 + rh / 2, gap = b.port ? 34 : 70, w = (W - x0 - gap - 6) / 2, ty = b.port ? y0 + 30 : y0 + 6;
      label(c, r[0] + r[1], 6, ly, { color: col[i], size: b.port ? 17 : 22 });
      if (i) line(c, [[4, y0], [W - 4, y0]], K.GRID, 1.5);
      function wave(X0, e, color, wd, dash) { var f = 5 - (i === 0 ? 2 * e : 0), a = 1 + (i === 1 ? .9 * e : 0), o = i === 2 ? .85 * e : 0, p = i === 3 ? -Math.PI * .5 * e : 0; part(ax, X0, ty, X0 + w, y0 + rh - 6, 0, 1, -2, 2); ax.fn(function (t) { return o + a * Math.sin(2 * Math.PI * f * t + p); }, { color: color, width: wd, dash: dash, n: 400 }); }
      if (i === 2) { part(ax, x0, ty, W - 6, y0 + rh - 6, 0, 1, -2, 2); ax.poly([[0, 0], [1, 0]], { color: K.MUT, width: 1.4 }); label(c, '0', x0 - 6, ax.Y(0), { color: K.MUT, size: 15, align: 'right' }); }
      wave(x0, 0, K.BLUE, 3.2); wave(x0 + w + gap, 0, K.SOFT, 2, [5, 5]); wave(x0 + w + gap, e, col[i], 3.6);
      arrow(c, x0 + w + gap * .2, ty + (y0 + rh - 6 - ty) / 2 - (i === 2 ? 12 : 0), x0 + w + gap * .8, ty + (y0 + rh - 6 - ty) / 2 - (i === 2 ? 12 : 0), { color: K.MUT, width: b.port ? 2.5 : 3.5 });
    });
  }, 2.8);
});


/* ============================================================
   SMOOTHING: EMG at 1010 Hz with a moving average, 51 points to start with
   ============================================================ */
var EMG = (function () {
  var n = 4040, g = gauss(n, 77), o = [], i, t, B = [[.86, .09, .62], [1.86, .10, .34], [2.12, .12, .62], [2.42, .11, .82], [3.18, .07, .62], [3.40, .09, .85]];
  for (i = 0; i < n; i++) { t = i / 1010; o.push(Math.abs(g[i]) * (.018 + B.reduce(function (s, b) { return Math.max(s, b[2] * .62 * Math.exp(-Math.pow((t - b[0]) / b[1], 2))); }, 0))); }
  return o;
})();
D.register('smooth', function (node) {
  var b = fig(node, 1120, 430, 430, 520, 'read'), ax = b.ax, win = 51, N = EMG.length, S = [0], i;
  for (i = 0; i < N; i++) S.push(S[i] + EMG[i]);
  function draw() {
    var c = ax.c, K = C(), H = b.H, W = b.W, h = (H - 52 - 34) / 2, av = [], raw = [], k = (win - 1) / 2; ax.clear();
    for (i = 0; i < N; i++) { var a = Math.max(0, i - k), z = Math.min(N, i + k + 1); raw.push([i / 1010, EMG[i]]); av.push([i / 1010, (S[z] - S[a]) / (z - a)]); }
    part(ax, 62, 10, W - 14, 10 + h, 0, 4, 0, 1.6); ax.frame({ grid: true, yticks: [0, .5, 1, 1.5], ylabel: 'EMG (mV)', yfmt: d1, ylabelx: 4, ysize: 15 }); ax.poly(raw, { color: K.MUT, width: 1 });
    var w = win / 1010, x0 = 2.12 - w / 2; c.save(); c.fillStyle = K.ACCFILL; c.fillRect(ax.X(x0), ax.pt, Math.max(2, ax.X(x0 + w) - ax.X(x0)), h); c.restore(); label(c, 'window', ax.X(x0) - 8, ax.pt + 14, { color: K.ACC, size: 16, align: 'right' });
    part(ax, 62, H - 52 - h, W - 14, H - 52, 0, 4, 0, .62); ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4], yticks: [0, .2, .4, .6], xlabel: 'Time (s)', ylabel: 'averaged', yfmt: d1, ylabelx: 4, ysize: 15 }); ax.poly(av, { color: K.ACC, width: 2.8 });
    b.out.innerHTML = 'every point is the average of <b>' + win + '</b> samples: <b>' + fmt(win / 1010 * 1000, 0) + ' ms</b> of EMG';
  }
  slider(b.ctl, 'Window (points)', 1, 301, 2, win, function (v) { return fmt(v, 0); }, function (v) { win = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   CURVE FITTING
   ============================================================ */
D.register('fit', function (node) {
  var b = fig(node, 700, 420, 430, 380, 'read'), ax = b.ax, order = 3, mode = 'poly', sg;
  function draw() {
    var K = C(), y, i, q; ax.clear(); part(ax, 50, 14, b.W - 12, b.H - 50, 0, 12.5, -2.2, 2.2);
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10, 12], yticks: [-2, -1, 0, 1, 2], xlabel: 'Time (s)', yfmt: d0 });
    var pts = zip(ND.x, ND.y); ax.poly(pts, { color: K.SOFT, width: 1.2 }); ax.dots(pts, { color: K.MUT, r: 3.4 });
    if (mode === 'spline') {
      var sp = [], Y = ND.y; for (i = 0; i < Y.length - 1; i++) for (q = 0; q < 8; q++) { var t = q / 8, p0 = Y[Math.max(0, i - 1)], p1 = Y[i], p2 = Y[i + 1], p3 = Y[Math.min(Y.length - 1, i + 2)]; sp.push([ND.x[i] + (ND.x[i + 1] - ND.x[i]) * t, .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)]); }
      ax.poly(sp, { color: K.ACC, width: 3 }); b.out.innerHTML = 'the spline goes through <b>every point</b>';
    } else {
      y = ndPoly(mode === 'linear' ? 1 : order); ax.poly(zip(ND.x, y), { color: K.ACC, width: 4 });
      b.out.innerHTML = (mode === 'linear' ? '<b>straight line</b>' : 'polynomial of degree <b>' + order + '</b>') + ': the points are on average <b>' + fmt(rms(y.map(function (v, k) { return v - ND.y[k]; })), 2) + '</b> away from the line';
    }
  }
  sg = seg(ctlRow(b.ctl), [['poly', 'polynomial'], ['spline', 'spline'], ['linear', 'linear']], mode, function (v) { mode = v; draw(); });
  slider(b.ctl, 'Polynomial order', 2, 15, 1, order, function (v) { return fmt(v, 0); }, function (v) { order = v; mode = 'poly'; Array.prototype.forEach.call(sg.children, function (x, i) { x.classList.toggle('on', !i); }); draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   DECOMPOSE AND RECONSTRUCT: ten sine waves and their sum
   The amplitudes are read from the bar chart of the original slide; the waves
   line up at one moment, which gives the single up and down of the original.
   ============================================================ */
var TEN = [2.6, 3.8, 3.8, 3.0, 1.7, .45, .5, .7, .47, .35];
D.register('decomp', function (node) {
  var b = fig(node, 720, 560, 430, 860, false), ax = b.ax;
  function wv(k, t) { return -TEN[k] * Math.sin(2 * Math.PI * (k + 1) * (t - .55)); }
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, q = Math.min(10, (s % 12) / .9), n = Math.floor(q), i, xr = p ? W - 8 : 412, sumH = 118, top = 36, bot = (p ? 520 : H) - sumH - 34, rh = (bot - top) / 10; ax.clear();
    label(c, 'Time Domain', (54 + xr) / 2, 14, { color: K.BLUE, size: 18, align: 'center' });
    for (i = 0; i < 10; i++) {
      part(ax, 58, top + i * rh + 2, xr, top + (i + 1) * rh - 2, 0, 1, -4, 4); var on = i < n || (i === n && q < 10);
      label(c, (i + 1) + ' Hz', 50, ax.Y(0), { color: on ? K.INK : K.MUT, size: 15, align: 'right' }); line(c, [[58, ax.Y(0)], [xr, ax.Y(0)]], K.GRID, 1.5);
      c.save(); c.globalAlpha = i < n ? 1 : i === n ? .25 + .75 * (q - n) : .22; ax.fn(wv.bind(null, i), { color: K.BLUE, width: 2.4, n: 260 }); c.restore();
    }
    part(ax, 58, bot + 12, xr, bot + 12 + sumH, 0, 1, -19, 19); line(c, [[8, bot + 4], [xr, bot + 4]], K.INK, 1.6); label(c, 'sum', 50, ax.Y(0), { color: K.ACC, size: 17, align: 'right' }); line(c, [[58, ax.Y(0)], [xr, ax.Y(0)]], K.GRID, 1.5);
    ax.fn(function (t) { var v = 0, k; for (k = 0; k < Math.min(10, Math.ceil(q)); k++) v += wv(k, t) * Math.min(1, q - k); return v; }, { color: K.ACC, width: 3.6, n: 400 });
    label(c, 'one second', (58 + xr) / 2, bot + sumH + 24, { color: K.INK, size: 15, align: 'center' });
    var fx = p ? 58 : 492, fy = p ? 590 : top + 6; label(c, 'Frequency Domain', (fx + W) / 2, p ? 562 : 14, { color: K.BLUE, size: 18, align: 'center' });
    part(ax, fx, fy, W - 8, H - 52, .4, 10.6, 0, 4.2); ax.frame({ grid: true, yticks: [0, 1, 2, 3, 4], ylabel: 'amplitude (mV)', ylabelx: fx - 48, ysize: 15, xlabel: 'Frequency (Hz)' });
    for (i = 0; i < 10; i++) { var h = TEN[i] * Math.max(0, Math.min(1, q - i)), bw = (W - 8 - fx) / 10.2 * .7; c.save(); c.fillStyle = K.PANEL; c.fillRect(ax.X(i + 1) - bw / 2, ax.Y(TEN[i]), bw, ax.Y(0) - ax.Y(TEN[i])); c.fillStyle = K.BLUE; c.fillRect(ax.X(i + 1) - bw / 2, ax.Y(h), bw, ax.Y(0) - ax.Y(h)); c.restore(); label(c, String(i + 1), ax.X(i + 1), H - 38, { color: K.MUT, size: 15, align: 'center' }); }
  }, 10);
});


/* ============================================================
   TIME DOMAIN ABOVE, FREQUENCY DOMAIN BELOW: 1 Hz, 5 Hz, 2 Hz + 30 Hz
   ============================================================ */
D.register('fourier', function (node) {
  var b = fig(node, 1120, 440, 430, 760), ax = b.ax, noise = 0, FS = 256, nz = gauss(FS, 303), FM = 45;
  var S = [['1 Hz', [[1, 1]]], ['5 Hz', [[5, 1]]], ['2 Hz + 30 Hz', [[2, 1], [30, .4]]]];
  function draw() {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, i; ax.clear();
    S.forEach(function (s, k) {
      var x = [], y = [], t; for (i = 0; i < FS; i++) { t = i / FS; x.push(t); y.push(s[1].reduce(function (a, q) { return a + q[1] * Math.sin(2 * Math.PI * q[0] * t); }, noise * nz[i])); }
      var sp = dft(y, FS).filter(function (q) { return q.f <= FM; });
      var L = p ? 46 : 62 + k * ((W - 74 + 44) / 3), w = p ? 164 : (W - 74 - 88) / 3, y0 = p ? 34 + k * 242 : 34, h = p ? 150 : 150, first = p || !k;
      label(c, s[0], p ? 46 : L + w / 2, y0 - 16, { color: K.BLUE, size: 18, align: p ? 'left' : 'center' });
      part(ax, L, y0, L + w, y0 + h, 0, 1, -2, 2); ax.frame({ grid: true, xticks: p ? [0, 1] : [0, .5, 1], yticks: [-2, -1, 0, 1, 2], yfmt: first ? d0 : function () { return ''; }, xfmt: p ? d0 : d1, ylabel: !p && !k ? 'Time Domain' : null, ylabelx: 2, ysize: 16 }); ax.poly(zip(x, y), { color: K.BLUE, width: 2.2 });
      label(c, 'Time (s)', L + w / 2, y0 + h + 30, { size: 15, align: 'center' });
      var L2 = p ? 262 : L, y2 = p ? y0 : 262; part(ax, L2, y2, L2 + w - (p ? 4 : 0), y2 + h - (p ? 0 : 22), 0, FM, 0, 1.15);
      ax.frame({ grid: true, xticks: p ? [0, 20, 40] : [0, 10, 20, 30, 40], yticks: [0, .5, 1], yfmt: first ? d1 : function () { return ''; }, ylabel: !p && !k ? 'Freq. Domain' : null, ylabelx: 2, ysize: 16 });
      sp.forEach(function (q) { if (q.a > .004) { var big = s[1].some(function (z) { return z[0] === q.f; }); ax.poly([[q.f, 0], [q.f, q.a]], { color: big ? K.ACC : K.MUT, width: big ? 5 : 2.4 }); } });
      label(c, 'Frequency (Hz)', L2 + w / 2, y2 + h + (p ? 30 : 8), { size: 15, align: 'center' });
    });
  }
  slider(b.ctl, 'Random noise', 0, .6, .05, noise, function (v) { return v ? fmt(v, 2) : 'none'; }, function (v) { noise = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   FROM THE TIME DOMAIN TO THE FREQUENCY DOMAIN BY TURNING
   A square wave (red) and the sine waves that make it up, lined up behind it by
   frequency. Seen from the front they are a time graph, from the side a
   frequency graph.
   ============================================================ */
D.register('ft3d', function (node) {
  var b = fig(node, 1120, 500, 430, 400), ax = b.ax, KS = [1, 3, 5, 7, 9, 11], v = 0, NV = 61;
  function A(k) { return 4 / Math.PI / k; }
  function draw() {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, a = v / (NV - 1) * Math.PI / 2, mid = Math.sin(2 * a), tl = .24 * mid, S = (p ? 126 : 222) * (1 - (p ? .2 : .2) * mid), cx = W / 2, cy = H / 2 + (p ? 8 : 10) - 28 * mid, ct = Math.cos(tl), st = Math.sin(tl), i; ax.clear();
    /* x: time −1.5…1.5, y: frequency (depth) −1.2…1.2, z: size */
    function P(x, y, z) { var ux = x * Math.cos(a) + y * Math.sin(a), d = -x * Math.sin(a) + y * Math.cos(a), s = 1 / (1 + d * .10 * mid); return [cx + ux * S * s * (p ? 1 : 1.25), cy - (z * ct * .58 + d * st * .9) * S * s]; }
    function fy(k) { return -1.12 + (k - 0) / 12 * 2.24; }
    function quad(q, f) { c.save(); c.fillStyle = f; c.strokeStyle = K.SOFT; c.lineWidth = 1.5; c.beginPath(); q.forEach(function (r, j) { var o = P(r[0], r[1], r[2]); j ? c.lineTo(o[0], o[1]) : c.moveTo(o[0], o[1]); }); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    var X = 1.5, Y = 1.24, Z = 1.45, f = Math.cos(a), g = Math.sin(a);
    c.globalAlpha = .55 + .45 * f; quad([[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]], K.FILL0);
    c.globalAlpha = .1 + .9 * g; quad([[X, -Y, -Z], [X, Y, -Z], [X, Y, Z], [X, -Y, Z]], K.FILL0); c.globalAlpha = 1;
    function wave(y, fn, col, w, al) { c.save(); c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (var j = 0; j <= 360; j++) { var t = j / 360 * 2, o = P(-X + t * X, y, fn(t)); j ? c.lineTo(o[0], o[1]) : c.moveTo(o[0], o[1]); } c.stroke(); c.restore(); }
    for (i = KS.length - 1; i >= 0; i--) (function (k) { var y = fy(k); wave(y, function () { return 0; }, K.SOFT, 1, .5); wave(y, function (t) { return A(k) * Math.sin(2 * Math.PI * k * t); }, K.BLUE, p ? 1.8 : 2.6, .9 - .72 * Math.pow(g, 6)); })(KS[i]);
    /* the frequency graph on the end wall */
    c.save(); c.globalAlpha = Math.pow(g, 1.6); var o0 = P(X, -Y, 0), o1 = P(X, Y, 0); line(c, [o0, o1], K.INK, 2);
    KS.forEach(function (k) { var u = P(X, fy(k), 0), t = P(X, fy(k), A(k)); line(c, [u, t], K.BLUE, p ? 6 : 10); });
    c.globalAlpha = Math.max(0, (g - .985) / .015); KS.forEach(function (k) { var u = P(X, fy(k), 0); label(c, String(k), u[0], u[1] + 18, { color: K.MUT, size: p ? 14 : 17, align: 'center' }); }); label(c, 'Frequency (Hz)', cx, cy + (p ? 46 : 58), { size: p ? 15 : 18, align: 'center' }); c.restore();
    /* the sum, in front */
    wave(-Y, function (t) { return KS.reduce(function (s, k) { return s + A(k) * Math.sin(2 * Math.PI * k * t); }, 0); }, K.ACC, p ? 3.2 : 4.6, 1 - .97 * Math.pow(g, 5));
    c.save(); c.globalAlpha = Math.max(0, (f - .985) / .015); label(c, 'Time (s)', cx, H - (p ? 14 : 14), { size: p ? 15 : 18, align: 'center' }); c.restore();
    label(c, v < NV * .2 ? 'Time Domain' : v > NV * .8 ? 'Frequency Domain' : 'Time Domain  →  Frequency Domain', cx, 18, { color: v > NV * .8 ? K.BLUE : K.ACC, size: p ? 18 : 22, align: 'center' });
  }
  var on = false, raf, t0 = 0, s = slider(b.ctl, 'Point of view', 0, NV - 1, 1, 28, function (x) { return x < 12 ? 'front' : x > 48 ? 'side' : 'turning'; }, function (x) { if (!on) { v = x; draw(); } });
  v = 28;
  function stop() { on = false; cancelAnimationFrame(raf); }
  function loop(ts) { if (!on) return; if (!t0) t0 = ts; var q = (ts - t0) / 1000 % 11, e = q < 2 ? 0 : q < 5 ? ease((q - 2) / 3) : q < 7.6 ? 1 : 1 - ease((q - 7.6) / 3); v = e * (NV - 1); s.quiet(Math.round(v)); draw(); raf = requestAnimationFrame(loop); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { s.input.addEventListener(e, stop, { passive: true }); });
  /* or turn it by hand */
  (function (cv, hold) { cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab'; cv.setAttribute('data-prevent-swipe', ''); cv.addEventListener('pointerdown', function (e) { stop(); hold = [e.clientX, v]; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.stopPropagation(); }); cv.addEventListener('pointermove', function (e) { if (!hold) return; v = Math.max(0, Math.min(NV - 1, hold[1] - (e.clientX - hold[0]) / cv.getBoundingClientRect().width * 100)); s.quiet(Math.round(v)); draw(); e.stopPropagation(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { cv.addEventListener(t, function () { hold = null; cv.style.cursor = 'grab'; }); }); })(b.cv, null);
  node._start = function () { stop(); if (still()) return; on = true; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { stop(); v = 28; s.quiet(28); draw(); };
  node._draw = draw; draw();
});


/* ============================================================
   REBUILDING A NOISY SIGNAL FROM ITS STRONGEST COMPONENTS
   ============================================================ */
D.register('rebuild', function (node) {
  var N = 400, FS = 200, T = 2, g = gauss(N, 808), x = [], y = [], i, k, co = [], KEEP = [1, 2, 3, 5, 10, 20, 50, 100, 200], n = 3;
  for (i = 0; i < N; i++) { x.push(i / FS); y.push(Math.sin(2 * Math.PI * x[i]) + 1.0 * Math.sin(4 * Math.PI * x[i]) + .9 * Math.sin(6 * Math.PI * x[i]) + .34 * g[i]); }
  for (k = 0; k <= N / 2; k++) { var a = 0, q = 0; for (i = 0; i < N; i++) { a += y[i] * Math.cos(2 * Math.PI * k * i / N); q += y[i] * Math.sin(2 * Math.PI * k * i / N); } var m = k === 0 || k === N / 2 ? 1 / N : 2 / N; co.push({ k: k, a: a * m, b: q * m, s: Math.hypot(a, q) * m }); }
  var order = co.slice().sort(function (p, r) { return r.s - p.s; }), sums = KEEP.map(function (n) { var o = y.map(function () { return 0; }); order.slice(0, n >= 200 ? 999 : n).forEach(function (w) { for (var j = 0; j < N; j++) o[j] += w.a * Math.cos(2 * Math.PI * w.k * j / N) + w.b * Math.sin(2 * Math.PI * w.k * j / N); }); return o; });
  var b = fig(node, 700, 470, 430, 560, 'read'), ax = b.ax, at = 2;
  function draw() {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, n = KEEP[at], on = {}; ax.clear(); order.slice(0, n >= 200 ? 999 : n).forEach(function (w) { on[w.k] = 1; });
    line(c, [[56, 12], [88, 12]], K.SOFT, 4); label(c, 'noisy signal', 96, 12, { color: K.MUT, size: 16 }); line(c, [[p ? 216 : 236, 12], [p ? 248 : 268, 12]], K.ACC, 4); label(c, 'rebuilt', p ? 256 : 276, 12, { color: K.ACC, size: 16 });
    part(ax, 56, 32, W - 10, p ? 262 : 236, 0, T, -3.6, 3.6); ax.frame({ grid: true, xticks: [0, .5, 1, 1.5, 2], yticks: [-3, 0, 3], yfmt: d0, xfmt: d1 }); ax.poly(zip(x, y), { color: K.SOFT, width: 1.6 }); ax.poly(zip(x, sums[at]), { color: K.ACC, width: n > 30 ? 2 : 3.4 }); label(c, 'Time (s)', (46 + W) / 2, (p ? 262 : 236) + 34, { size: 15, align: 'center' });
    part(ax, 56, p ? 326 : 292, W - 10, H - 52, -.6, 30, 0, 1.12); ax.frame({ grid: true, xticks: [0, 5, 10, 15, 20, 25, 30], yticks: [0, .5, 1], yfmt: d1, xlabel: 'Frequency (Hz)' });
    co.forEach(function (w) { var f = w.k / T; if (f > 30) return; ax.poly([[f, 0], [f, w.s]], { color: on[w.k] ? K.ACC : K.SOFT, width: p ? 3 : 5 }); });
    b.out.innerHTML = at === KEEP.length - 1 ? 'with <b>all</b> the components the noise is back too' : n < 3 ? 'the <b>' + (n === 1 ? 'strongest component' : '2 strongest components') + '</b>: not the whole signal yet' : n === 3 ? 'the <b>3</b> strongest components: the signal <b class="g">without the noise</b>' : 'the <b>' + n + '</b> strongest components: more and more noise';
  }
  selfslide(node, b.ctl, 'Components kept', KEEP.length, 2, function (i) { return i === KEEP.length - 1 ? 'all' : String(KEEP[i]); }, function (i) { at = i; draw(); }, 1.5);
  node._draw = draw; draw();
});


/* ============================================================
   THE TYPES OF FILTER, and the phase lag
   ============================================================ */
function lpf(x, fc, fs) { var w = Math.tan(Math.PI * fc / fs), k1 = Math.SQRT2 * w, k2 = w * w, a0 = k2 / (1 + k1 + k2), b1 = 2 * a0 * (1 / k2 - 1), b2 = 1 - (4 * a0 + b1), y = [], i; for (i = 0; i < x.length; i++) y.push(a0 * (x[i] + 2 * (x[i - 1] || 0) + (x[i - 2] || 0)) + b1 * (y[i - 1] || 0) + b2 * (y[i - 2] || 0)); return y; }
D.register('types', function (node) {
  var b = fig(node, 680, 580, 430, 640, false), ax = b.ax, E = 26;
  function L(f, c) { return 1 / Math.sqrt(1 + Math.pow(f / c, E)); } function Hh(f, c) { return f <= 0 ? 0 : 1 / Math.sqrt(1 + Math.pow(c / f, E)); }
  var R = [['low-pass', function (f) { return L(f, 4); }], ['high-pass', function (f) { return Hh(f, 6); }], ['band-pass', function (f) { return L(f, 6.6) * Hh(f, 3.4); }], ['band stop', function (f) { return Math.min(1, L(f, 3.4) + Hh(f, 6.6)); }], ['notch', function (f) { return 1 - Math.exp(-Math.pow((f - 5) / .22, 2)); }], ['phase lag']];
  var FS = 200, x = [], i; for (i = 0; i < 700; i++) x.push(Math.sin(2 * Math.PI * i / FS)); var y = lpf(x, 3, FS);
  function draw() {
    var c = ax.c, K = C(), g = b.port ? 18 : 26, w = (b.W - g) / 2, h = (b.H - 4) / 3; ax.clear();
    R.forEach(function (r, i) {
      var x0 = (i % 2) * (w + g), y0 = Math.floor(i / 2) * h; label(c, r[0], x0 + 4, y0 + 18, { color: i === 5 ? K.ORG : i < 2 ? K.ACC : K.BLUE, size: b.port ? 17 : 19 });
      if (r[1]) {
        part(ax, x0 + 6, y0 + 38, x0 + w - 4, y0 + h - 34, 0, 10, 0, 1.12); c.save(); c.fillStyle = K.FILL; c.beginPath(); c.moveTo(ax.X(0), ax.Y(0)); for (var f = 0; f <= 10; f += .02) c.lineTo(ax.X(f), ax.Y(r[1](f))); c.lineTo(ax.X(10), ax.Y(0)); c.fill(); c.restore();
        ax.fn(r[1], { color: K.BLUE, width: 3, n: 500 }); ax.frame({}); label(c, 'Frequency', x0 + w / 2, y0 + h - 18, { color: K.MUT, size: 15, align: 'center' });
      } else {
        part(ax, x0 + 6, y0 + 38, x0 + w - 4, y0 + h - 34, 0, 1.5, -1.15, 1.3); var p = [], q = []; for (var j = 0; j <= 300; j++) { p.push([j / FS, x[400 + j]]); q.push([j / FS, y[400 + j]]); }
        ax.poly(p, { color: K.MUT, width: 2.4, dash: [6, 5] }); ax.poly(q, { color: K.ORG, width: 3.4 }); ax.frame({}); label(c, 'Time', x0 + w / 2, y0 + h - 18, { color: K.MUT, size: 15, align: 'center' });
        if (!b.port) label(c, 'before', x0 + w - 6 - (b.port ? 70 : 78), y0 + 18, { color: K.MUT, size: 15, align: 'right' }); label(c, 'filtered', x0 + w - 6, y0 + 18, { color: K.ORG, size: 15, align: 'right' });
      }
    });
  }
  node._draw = draw; draw();
});


/* ============================================================
   DIGITAL FILTERING: the recording and three filters side by side
   ============================================================ */
/* second-order Butterworth forwards and backwards */
function fresp(kind, f, fc) { function lp(q, k) { return 1 / (1 + Math.pow(q / k, 4)); } return kind === 'low' ? lp(f, fc) : kind === 'high' ? 1 - lp(f, fc) : lp(f, fc * 1.6) * (1 - lp(f, fc * .55)); }
function fapply(kind, x, fc, fs) { return kind === 'none' ? x : kind === 'band' ? butter(butter(x, fc * 1.6, fs, 'low'), fc * .55, fs, 'high') : butter(x, fc, fs, kind); }
/* four columns, two rows; on a phone two columns, four rows */
function cells(b, gx) { var p = b.port, W = b.W, H = b.H, L = p ? 44 : 58, w = p ? (W - L - 8 - 40) / 2 : (W - L - 10 - 3 * gx) / 4, h = p ? 118 : (H - 46 - 44 - 74) / 2; return function (k, r) { var x = p ? L + (k % 2) * (w + 40) : L + k * (w + gx), y = p ? 48 + Math.floor(k / 2) * (2 * h + 166) + r * (h + 62) : 46 + r * (h + 74); return [x, y, x + w, y + h]; }; }
D.register('filterwall', function (node, d) {
  var b = fig(node, 1120, 440, 430, 830), ax = b.ax, fc = +d.cut || 10, FS = 256, x = [], i, cell = cells(b, 40), KN = ['none', 'low', 'high', 'band'], NM = ['2 Hz + 30 Hz', 'Low pass filter', 'High pass filter', 'Band pass filter'];
  for (i = 0; i < FS; i++) x.push(Math.sin(4 * Math.PI * i / FS) + .4 * Math.sin(60 * Math.PI * i / FS)); var SX = dft(x, FS);
  function draw() {
    var c = ax.c, K = C(), p = b.port; ax.clear();
    KN.forEach(function (kd, k) {
      var y = fapply(kd, x, fc, FS), s = dft(y, FS), r = cell(k, 0), first = p ? !(k % 2) : !k; label(c, NM[k], (r[0] + r[2]) / 2, r[1] - 22, { color: k ? K.ACC : K.INK, size: p ? 16 : 18, align: 'center' });
      part(ax, r[0], r[1], r[2], r[3], 0, 42, 0, 1.15); ax.frame({ grid: true, xticks: p ? [0, 20, 40] : [0, 10, 20, 30, 40], yticks: [0, .5, 1], yfmt: first ? d1 : function () { return ''; }, ylabel: !p && !k ? 'amplitude' : null, ylabelx: 2, ysize: 15 });
      SX.forEach(function (q, j) { if (q.f > 42 || q.a < .01) return; if (k) ax.poly([[q.f, 0], [q.f, q.a]], { color: K.SOFT, width: 6 }); ax.poly([[q.f, 0], [q.f, Math.min(q.a, s[j].a)]], { color: K.BLUE, width: 6 }); });
      if (k) ax.fn(function (f) { return fresp(kd, f, fc); }, { color: K.ACC, width: 3 });
      label(c, 'Frequency (Hz)', (r[0] + r[2]) / 2, r[3] + 32, { size: 15, align: 'center' });
      r = cell(k, 1); part(ax, r[0], r[1], r[2], r[3], 0, 1, -1.5, 1.5); ax.frame({ grid: true, xticks: [0, .5, 1], yticks: [-1, 0, 1], yfmt: first ? d0 : function () { return ''; }, xfmt: d1, ylabel: !p && !k ? 'amplitude' : null, ylabelx: 2, ysize: 15 });
      if (k) ax.poly(x.map(function (v, j) { return [j / FS, v]; }), { color: K.SOFT, width: 1.4 }); ax.poly(y.map(function (v, j) { return [j / FS, v]; }), { color: K.BLUE, width: 2.8 }); label(c, 'Time (s)', (r[0] + r[2]) / 2, r[3] + 32, { size: 15, align: 'center' });
    });
  }
  slider(b.ctl, 'Cut-off', 1, 40, 1, fc, function (v) { return fmt(v, 0) + ' Hz'; }, function (v) { fc = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   BURIED IN NOISE, and found again in the frequency domain
   The last column keeps the frequencies within 2 Hz of 25 and 50.
   ============================================================ */
D.register('buried', function (node, d) {
  var b = fig(node, 1120, 440, 430, 830), ax = b.ax, FS = 512, N = 1024, mult = +d.noise || 10, nz = noiseArray(N, 90210), sig = [], i, cell = cells(b, 40);
  for (i = 0; i < N; i++) sig.push(Math.sin(50 * Math.PI * i / FS) + Math.sin(100 * Math.PI * i / FS));
  function keep(x) { var o = [], i, k; for (i = 0; i < N; i++) o.push(0); [25, 50].forEach(function (f) { for (k = (f - 2) * 2; k <= (f + 2) * 2; k++) { var a = 0, q = 0, w = 2 * Math.PI * k / N; for (i = 0; i < N; i++) { a += x[i] * Math.cos(w * i); q += x[i] * Math.sin(w * i); } for (i = 0; i < N; i++) o[i] += (a * Math.cos(w * i) + q * Math.sin(w * i)) * 2 / N; } }); return o; }
  function draw() {
    var c = ax.c, K = C(), p = b.port, n = nz.map(function (v) { return v * mult; }), sum = n.map(function (v, i) { return v + sig[i]; }), Y = [sig, n, sum, keep(sum)], NM = ['25 Hz + 50 Hz', 'Random Noise', p ? 'signal + noise' : '25 Hz + 50 Hz + Random Noise', p ? 'filtered' : 'filtered: 25 and 50 ± 2 Hz'], sp = Y.map(function (y) { return dft(y, FS); }), pm = Math.max(1.3, Math.max.apply(null, sp[2].map(function (q) { return q.f <= 75 ? q.a : 0; })) * 1.12); ax.clear();
    Y.forEach(function (y, k) {
      var col = [K.GRN, K.MUT, K.BLUE, K.ACC][k], r = cell(k, 0), lim = k === 1 || k === 2 ? mult * 1.25 + 1 : 2.4; if (k === 3) lim = Math.max(2.4, Math.max.apply(null, y.map(Math.abs)) * 1.1);
      label(c, NM[k], (r[0] + r[2]) / 2, r[1] - 22, { color: col === K.MUT ? K.INK : col, size: p ? 16 : k > 1 ? 16 : 18, align: 'center' });
      part(ax, r[0], r[1], r[2], r[3], 0, 1, -lim, lim); var tk = lim > 8 ? Math.floor(lim / 5) * 5 : 2; ax.frame({ grid: true, xticks: [0, .5, 1], yticks: [-tk, 0, tk], yfmt: d0, xfmt: d1, ylabel: !p && !k ? 'Time Domain' : null, ylabelx: 2, ysize: 15 });
      var pt = []; for (i = 0; i <= FS; i++) pt.push([i / FS, y[i]]); ax.poly(pt, { color: col, width: k === 0 || k === 3 ? 2 : 1.1 });
      r = cell(k, 1); part(ax, r[0], r[1], r[2], r[3], 0, 75, 0, pm); ax.frame({ grid: true, xticks: [0, 25, 50, 75], yticks: pm > 2 ? [0, 1, 2] : [0, .5, 1], yfmt: d1, ylabel: !p && !k ? 'Freq. Domain' : null, ylabelx: 2, ysize: 15 });
      sp[k].forEach(function (q) { if (q.f > 75 || q.a < 1e-3) return; var s = q.f === 25 || q.f === 50; ax.poly([[q.f, 0], [q.f, q.a]], { color: s && k !== 1 ? K.GRN : col, width: s && k !== 1 ? 5 : 1.8 }); });
      label(c, 'Frequency (Hz)', (r[0] + r[2]) / 2, r[3] + 32, { size: 15, align: 'center' });
    });
  }
  slider(b.ctl, 'Noise', 1, 20, 1, mult, function (v) { return fmt(v, 0) + '×'; }, function (v) { mult = v; draw(); });
  node._draw = draw; draw();
});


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

/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"walk": "amara"};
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


/* a tiny isometric projector: body coordinates in, canvas pixels out */
function view3(az, tilt, S, cx, cy) {
  var ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt);
  return function (x, y, z) {
    var u = x * ca - y * sa, v = x * sa + y * ca;
    return { x: cx + u * S, y: cy + (v * st - z * ct) * S, d: v };
  };
}

/* the floor, drawn as a grid that slides past as the body moves forward */
function moFloor(c, P, K, x0, half, step) {
  var i;
  c.save();
  c.strokeStyle = K.SOFT; c.globalAlpha = 0.45; c.lineWidth = 1;
  for (i = -3; i <= 3; i++) {
    var gx = Math.round((x0 + i * step) / step) * step;
    var a = P(gx, -half, 0), b = P(gx, half, 0);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
  [-half, 0, half].forEach(function (gy) {
    var a = P(x0 - 3 * step, gy, 0), b = P(x0 + 3 * step, gy, 0);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  });
  c.restore();
}


/* A measured marker trajectory: the right heel of SUSU-30 through one
   stride of the Walking1-2 trial, 101 samples at 90 Hz, millimetres in the
   same path frame as the figure (x forward, y left, z up). */
var SIG_HEEL = [7,8,8,8,9,9,9,10,10,10,11,11,12,13,14,14,15,15,16,17,18,19,20,22,23,25,27,28,30,32,34,36,38,40,42,45,47,50,53,56,60,65,69,75,81,87,96,105,115,127,141,157,175,193,213,233,251,268,281,290,298,304,308,311,312,312,309,304,297,289,278,266,253,237,221,203,185,166,147,127,108,89,71,55,40,28,18,11,6,4,3,1,-3,-4,-4,-4,-4,-2,0,1,2];
var SIG_HEEL_X = [180,181,182,182,182,182,182,182,183,183,182,182,183,183,183,183,183,184,184,184,184,185,185,186,187,187,188,189,189,190,191,191,192,192,193,194,194,195,196,197,198,200,202,204,207,210,214,220,227,237,249,265,283,303,326,353,383,416,447,473,499,526,555,586,616,648,679,710,742,774,808,842,877,913,950,989,1028,1069,1111,1155,1200,1246,1293,1341,1389,1437,1482,1526,1566,1603,1634,1660,1677,1683,1683,1682,1683,1685,1688,1690,1691];
var SIG_FS = 90, SIG_DT = 1 / 90;

/* what a body is drawn in; the far side of it is a shade darker */
function bodyCols() {
  return light()
    ? { skin: '#c79f83', skin2: '#b18a70', shirt: '#7d93ad', shirt2: '#667c96', leg: '#59647a', leg2: '#465064', shoe: '#2f3642' }
    : { skin: '#b08d74', skin2: '#947460', shirt: '#6d86a6', shirt2: '#4f647f', leg: '#56637c', leg2: '#3f4a60', shoe: '#1d2532' };
}
function limb(c, a, b, w, col) {
  c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
}

function moDraw(c, P, p, o) {
  o = o || {}; if (window.P3 && P3.body) { var pl = mo('pelvis', p), h1 = mo('hipR', p), h2 = mo('hipL', p); return bodyP(c, 'walk', ((p % 1) + 1) % 1, P, (h1[0] + h2[0]) / 2 + .035, (h1[1] + h2[1]) / 2 + (o.mid ? 0 : .045), 1.035, o); }
  var B = bodyCols(), S = o.S, near;
  function J(n) { var q = mo(n, p), r = P(q[0], q[1], q[2]); return [r.x, r.y, r.d]; }
  function side(s, far) {
    var hip = J('hip' + s), kn = J('knee' + s), an = J('ank' + s), he = J('heel' + s), mt = J('mt' + s), to = J('toe' + s);
    limb(c, he, mt, .075 * S, B.shoe); limb(c, mt, to, .06 * S, B.shoe); limb(c, an, he, .07 * S, B.shoe);
    limb(c, kn, an, .1 * S, far ? B.leg2 : B.leg); limb(c, hip, kn, .15 * S, far ? B.leg2 : B.leg);
  }
  function armOf(s, far) {
    var sh = J('sh' + s), e = J('el' + s), w = J('wr' + s);
    limb(c, e, w, .065 * S, far ? B.skin2 : B.skin); limb(c, sh, e, .09 * S, far ? B.shirt2 : B.shirt);
    c.fillStyle = far ? B.skin2 : B.skin; c.beginPath(); c.arc(w[0], w[1], .045 * S, 0, 7); c.fill();
  }
  near = J('shL')[2] > J('shR')[2] ? 'L' : 'R';
  var far = near === 'L' ? 'R' : 'L';
  c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha;
  armOf(far, true); side(far, true);
  var n = J('neck'), h = J('head'), q = [J('hipR'), J('hipL'), J('shL'), J('shR')];
  var hc = [n[0] + (h[0] - n[0]) * .62, n[1] + (h[1] - n[1]) * .62];
  limb(c, n, hc, .1 * S, B.skin);
  c.fillStyle = c.strokeStyle = B.shirt; c.lineJoin = 'round'; c.lineWidth = .15 * S;
  c.beginPath(); q.forEach(function (v, i) { c[i ? 'lineTo' : 'moveTo'](v[0], v[1]); }); c.closePath(); c.fill(); c.stroke();
  side(near, false);
  c.fillStyle = B.skin; c.beginPath(); c.ellipse(hc[0], hc[1], .09 * S, .118 * S, 0, 0, 7); c.fill();
  armOf(near, false);
  c.restore();
}

/* ============================================================
   THE MEASURED STRIDE: SUSU-30, trial Walking1-2, right heel at 90 Hz
   The stride repeats, so between the samples it is read with a Fourier series
   (25 harmonics, up to 22 Hz). Straight lines would put a kink at every sample.
   ============================================================ */
var HARM = (function () { var n = SIG_HEEL.length - 1, a0 = 0, o = [], k, i; for (i = 0; i < n; i++) a0 += SIG_HEEL[i] / n; for (k = 1; k <= 25; k++) { var a = 0, q = 0; for (i = 0; i < n; i++) { a += SIG_HEEL[i] * Math.cos(2 * Math.PI * k * i / n); q += SIG_HEEL[i] * Math.sin(2 * Math.PI * k * i / n); } o.push([2 * a / n, 2 * q / n]); } return { a: a0, c: o }; })();
function heelAt(u) { return HARM.c.reduce(function (s, c, k) { var w = 2 * Math.PI * (k + 1) * u; return s + c[0] * Math.cos(w) + c[1] * Math.sin(w); }, HARM.a) / 1000; }
var STRIDE = (SIG_HEEL.length - 1) / SIG_FS;
function bodyAt(b, p, cx, cy, S, all) {
  var c = b.ax.c, K = C(), pel = mo('pelvis', p), P0 = view3(.02, .05, S, cx, cy), P = function (x, y, z) { return P0(x - pel[0], y, z - .95); };
  moFloor(c, P, K, pel[0], .4, .4); var G3 = moDraw(c, P, p, { S: S, alpha: .9 });
  if (all) ['head', 'shR', 'elR', 'wrR', 'hipR', 'kneeR', 'ankR', 'mtR', 'toeR', 'shL', 'elL', 'wrL', 'kneeL', 'ankL', 'heelL'].forEach(function (n) { var q = mo(n, p), m = P(q[0], q[1], q[2]), g3 = G3 && G3.B && G3(n === 'mtR' ? 'toeR' : n); if (g3) m = { x: g3[0], y: g3[1] }; c.fillStyle = K.BLUE; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(m.x, m.y, 5, 0, 7); c.fill(); c.stroke(); });
  var h = mo('heelR', p), M = P(h[0], h[1], h[2]), g4 = G3 && G3.B && G3('heelR'); if (g4) M = { x: g4[0] + .04 * S, y: g4[1] - .05 * S }; c.fillStyle = K.ACC; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(M.x, M.y, 9, 0, 7); c.fill(); c.stroke();
  return M;
}
D.register('marker', function (node) {
  var b = fig(node, 680, 560, 430, 860, false), ax = b.ax, N = 120, nx = noiseArray(N, 31), ny = noiseArray(N, 62), i, T0 = .02, T1 = .26, tr = [], no = [];
  for (i = 0; i < N; i++) { var u = T0 + (T1 - T0) * i / (N - 1); tr.push([u * 100, heelAt(u) * 1000]); no.push([u * 100, heelAt(u) * 1000 + ny[i]]); }
  plays(node, function (s) {
    var c = ax.c, K = C(), W = b.W, H = b.H, p = b.port, q = Math.min(1, (s % 7) / 5.6), k = Math.max(1, Math.round(q * (N - 1))), ph = T0 + (T1 - T0) * q; ax.clear();
    var M = bodyAt(b, ph, p ? 120 : 146, p ? 190 : 270, p ? 160 : 222, true);
    /* the marker, enlarged */
    var zx = p ? 320 : 500, zy = p ? 170 : 150, R = p ? 92 : 118; line(c, [[M.x + 6, M.y - 4], [zx - R * .8, zy + R * .62]], K.ACC, 1.6, [5, 4]); line(c, [[M.x + 4, M.y - 8], [zx - R * .95, zy - R * .3]], K.ACC, 1.6, [5, 4]);
    c.save(); c.beginPath(); c.arc(zx, zy, R, 0, 7); c.fillStyle = K.PLATE; c.fill(); c.strokeStyle = K.ACC; c.lineWidth = 3; c.stroke(); c.clip();
    c.fillStyle = light() ? '#dfe4ea' : '#33435c'; c.beginPath(); c.arc(zx, zy, R * .82, 0, 7); c.fill();
    for (i = Math.max(0, k - 40); i <= k; i++) { c.globalAlpha = i === k ? 1 : .25 + .4 * (i - k + 40) / 40; c.fillStyle = K.ACC; c.beginPath(); c.arc(zx + nx[i] * R * .52, zy - ny[i] * R * .52, i === k ? 8 : 5, 0, 7); c.fill(); } c.restore();
    line(c, [[zx - 14, zy], [zx + 14, zy]], K.INK, 3); line(c, [[zx, zy - 14], [zx, zy + 14]], K.INK, 3);
    label(c, 'heel marker, enlarged', zx, zy - R - 16, { color: K.INK, size: p ? 14 : 17, align: 'center' }); line(c, [[zx - R * .26, zy + R + 14], [zx + R * .26, zy + R + 14]], K.INK, 3); label(c, '1 mm', zx + R * .26 + 8, zy + R + 14, { size: 15 });
    /* the same as a trace */
    var y0 = p ? 480 : 340; part(ax, p ? 54 : 370, y0, W - 10, H - 52, T0 * 100, T1 * 100, 5, 27); ax.frame({ grid: true, xticks: [5, 10, 15, 20, 25], yticks: [5, 10, 15, 20, 25], xlabel: 'stride (%)', ylabel: 'heel height (mm)', ylabelx: p ? 0 : 312, ysize: 15 });
    ax.poly(tr, { color: K.BLUE, width: 5 }); ax.poly(no.slice(0, k + 1), { color: K.ACC, width: 2 });
    label(c, 'signal', ax.pl + 12, y0 + 6, { color: K.BLUE, size: 16 }); label(c, 'signal + noise', ax.pl + 74, y0 + 6, { color: K.ACC, size: 16 });
  }, 4.4);
});
D.register('deriv', function (node) {
  var b = fig(node, 1120, 470, 430, 900, 'read'), ax = b.ax, FS = 180, N = Math.round(STRIDE * FS) + 1, nz = noiseArray(N, 4711), CUT = [0, 30, 25, 20, 16, 14, 12, 10, 8, 6, 5, 4], at = 0, p = .34, x0 = [], i, D3, R0;
  for (i = 0; i < N; i++) x0.push(heelAt(i / (N - 1)));
  /* the stride repeats: filter and differentiate across its ends */
  function around(x, f) { var P = 60, q = []; for (var i = -P; i < N - 1 + P; i++) q.push(x[(i + 2 * (N - 1)) % (N - 1)]); q = f(q).slice(P, P + N - 1); q.push(q[0]); return q; }
  function dif(x) { return around(x, function (q) { return q.map(function (v, i) { return i && i < q.length - 1 ? (q[i + 1] - q[i - 1]) * FS / 2 : 0; }); }); }
  R0 = [x0, dif(x0)]; R0.push(dif(R0[1]));
  function calc() { var x = x0.map(function (v, i) { return v + nz[i % (N - 1)] / 1000; }); if (CUT[at]) x = around(x, function (q) { return butter(q, CUT[at], FS, 'low'); }); D3 = [x, dif(x)]; D3.push(dif(D3[1])); }
  function draw() {
    var c = ax.c, K = C(), W = b.W, H = b.H, pt = b.port, L = pt ? 60 : 470, top = pt ? 366 : 24, h = (H - 50 - top - 2 * 34) / 3; ax.clear();
    var S = pt ? 160 : 208, M = bodyAt(b, p, pt ? W / 2 : 190, pt ? 176 : 232, S); label(c, 'heel marker', M.x + 16, M.y + (M.y > (pt ? 300 : 400) ? 22 : 0), { color: K.ACC, size: 16, plate: true });
    [['height (m)', 0, .34, [0, .1, .2, .3], d1, 'BLUE'], ['velocity (m/s)', -2.6, 2.6, [-2, 0, 2], d0, 'ORG'], ['acceleration (m/s²)', -58, 58, [-50, 0, 50], d0, 'ACC']].forEach(function (r, k) {
      var y0 = top + k * (h + 34); part(ax, L, y0, W - 12, y0 + h, 0, 100, r[1], r[2]); ax.frame({ grid: true, xticks: k === 2 ? [0, 25, 50, 75, 100] : [], yticks: r[3], yfmt: function (v) { return r[4](v).replace('-', '−'); }, xlabel: k === 2 ? 'stride (%)' : null });
      label(c, r[0], L + 8, y0 - 12, { color: K[r[5]], size: 16 }); if (!k) { line(c, [[W - (pt ? 128 : 150), y0 - 12], [W - (pt ? 104 : 118), y0 - 12]], K.MUT, 5); label(c, 'true signal', W - 12, y0 - 12, { color: K.MUT, size: 15, align: 'right' }); }
      function pts(a) { return a.map(function (v, i) { return [i / (N - 1) * 100, v]; }); } ax.poly(pts(R0[k]), { color: K.MUT, width: 5 }); ax.poly(pts(D3[k]), { color: K[r[5]], width: 2.2 }); ax.poly([[p * 100, r[1]], [p * 100, r[2]]], { color: K.MUT, width: 1.2, dash: [4, 4] });
    });
    b.out.innerHTML = 'marker error up to <b>1 mm</b>, ' + (CUT[at] ? 'low-pass filter at <b>' + CUT[at] + ' Hz</b>' : '<b>no filter</b>') + ': the acceleration is on average <b class="r">' + fmt(rms(D3[2].map(function (v, i) { return v - R0[2][i]; })), 1) + ' m/s²</b> away from the true one';
  }
  slider(b.ctl, 'Filter cut-off', 0, CUT.length - 1, 1, 0, function (v) { v = CUT[Math.round(v)]; return v ? v + ' Hz' : 'no filter'; }, function (v) { at = Math.round(v); calc(); draw(); });
  var raf, last = 0; function loop(ts) { if (last) { p += (ts - last) / 2600; if (p > 1) p -= 1; } last = ts; draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (still()) return; last = 0; raf = requestAnimationFrame(loop); }; node._stop = function () { cancelAnimationFrame(raf); p = .34; draw(); };
  calc(); node._draw = draw; draw();
});


/* ============================================================
   8. WAVELETS AND EVENT DETECTION
   Geneau, Commandeur, Brodie, Tsai, Jensen & Klimstra (2024), "The
   determination of on-water rowing stroke kinematics using an undecimated
   wavelet transform of a rowing hull-mounted accelerometer signal",
   Sensors 24(18), 6085.

   A single accelerometer on the hull, 200 Hz. Decompose it with a 9-level
   undecimated biorthogonal 4.4 wavelet transform and the stroke landmarks
   that are buried in the raw trace turn into a clean valley and a clean
   peak — at the right decomposition level. Which level is the question the
   paper had to answer, and it is the slider here.

   The hull trace is modelled on the paper's figures rather than measured;
   the transform, the detection rules and the force reference are the
   paper's own.
   ============================================================ */

/* the CDF 9/7 (biorthogonal 4.4) analysis low-pass, normalised to sum to 1 */
var UWT_H = [0.026748757411, -0.016864118443, -0.078223266529, 0.266864118443,
             0.602949018236, 0.266864118443, -0.078223266529, -0.016864118443,
             0.026748757411];

/* undecimated ("a trous") transform: every level is the full length of the
   signal, so an event found at level 6 still sits at the sample it happened
   at. That is the whole reason for not decimating. */
function uwt(x, levels) {
  var n = x.length, out = [x.slice()], j, i, k;
  for (j = 0; j < levels; j++) {
    var prev = out[out.length - 1], cur = new Array(n), step = 1 << j;
    for (i = 0; i < n; i++) {
      var s = 0;
      for (k = 0; k < 9; k++) {
        var idx = i + (k - 4) * step;
        while (idx < 0 || idx >= n) idx = idx < 0 ? -idx : 2 * (n - 1) - idx;
        s += UWT_H[k] * prev[idx];
      }
      cur[i] = s;
    }
    out.push(cur);
  }
  return out;
}

D.register('wavelet', function (node, d) {
  var b = fig(node, 1120, 460, 430, 800, 'read'), ax = b.ax, port = b.port, out = b.out;
  var FS = 200, SPM = 30, STROKES = 4, DF = 0.42;
  var T = 60 / SPM, N = Math.round(T * STROKES * FS);
  var lvS = 5, lvE = 5;
  var NZ = noiseArray(N, 606185);

  function hull(q) {
    function g(c, w) { return Math.exp(-Math.pow((q - c) / w, 2)); }
    return -1.00 * g(0.02, 0.030) + 0.95 * g(0.20, 0.090) - 0.55 * g(0.44, 0.045)
         + 0.30 * g(0.62, 0.110) - 0.22 * g(0.86, 0.120);
  }
  function force(q) {
    if (q < 0 || q > DF) return 0;
    return Math.pow(Math.sin(Math.PI * q / DF), 1.3);
  }
  var SIG = (function () {
    var x = [], f = [], i;
    for (i = 0; i < N; i++) {
      var t = i / FS, q = (t / T) % 1;
      /* the hull ring the paper's raw trace is full of, plus sensor noise */
      x.push(hull(q) + 0.16 * Math.sin(2 * Math.PI * 14.5 * t) * (0.5 + 0.5 * Math.cos(2 * Math.PI * q)));
      f.push(force(q));
    }
    return { x: x, f: f };
  })();
  function signal() {
    var k = 0.20, i, x = [];
    for (i = 0; i < N; i++) x.push(SIG.x[i] + k * NZ[i]);
    return x;
  }

  /* --- the events, exactly as the paper defines them ------------------- */
  function refEvents() {
    var ev = [], s;
    for (s = 0; s < STROKES; s++) {
      var base = s * T;
      var qs = 0, lo = 0, hi = DF;                     /* rising edge at 5% */
      for (var q = 0; q < DF; q += 1e-4) { if (force(q) >= 0.05) { qs = q; break; } }
      ev.push({ start: base + qs * T, end: base + DF * T });
    }
    return ev;
  }
  /* The paper runs a PEAK DETECTOR on the negated coefficient, not a global
     search: the first prominent valley in the window is taken as the catch.
     That is the whole reason the level matters — on a noisy level the first
     prominent valley is a piece of hull ring, not the catch. */
  function firstMin(a, i0, i1, thr) {
    for (var i = i0 + 1; i < i1; i++) {
      if (a[i] < a[i - 1] && a[i] <= a[i + 1] && a[i] < thr) return i;
    }
    var bi = i0, bv = Infinity;
    for (i = i0; i <= i1; i++) if (a[i] < bv) { bv = a[i]; bi = i; }
    return bi;
  }
  function firstMax(a, i0, i1, thr) {
    for (var i = i0 + 1; i < i1; i++) {
      if (a[i] > a[i - 1] && a[i] >= a[i + 1] && a[i] > thr) return i;
    }
    var bi = i0, bv = -Infinity;
    for (i = i0; i <= i1; i++) if (a[i] > bv) { bv = a[i]; bi = i; }
    return bi;
  }
  function detect(levels) {
    var cs = levels[lvS], ce = levels[lvE], ev = [], s, i;
    function span(a) {
      var m = 0;
      for (i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
      return m;
    }
    var ts = 0.30 * span(cs), te = 0.20 * span(ce);
    for (s = 0; s < STROKES; s++) {
      var i0 = Math.max(1, Math.round((s * T - 0.14 * T) * FS));
      var i1 = Math.min(N - 2, Math.round((s * T + 0.30 * T) * FS));
      var bi = firstMin(cs, i0, i1, -ts);
      var j1 = Math.min(N - 2, Math.round((s * T + 0.9 * T) * FS));
      var pk = firstMax(ce, bi, j1, te);
      var ei = firstMin(ce, pk, j1, -te * 0.15);
      ev.push({ start: bi / FS, end: ei / FS, peak: pk / FS });
    }
    return ev;
  }

  function draw() {
    var c = ax.c, K = C(), i, s, W = b.W, H = b.H, L = port ? 40 : 64, x = signal(), levels = uwt(x, 9), det, ref = refEvents(), DU = N / FS, a = levels[lvS];
    lvE = lvS; det = detect(levels); ax.clear();
    var yA = port ? [58, 230] : [34, 168], yB = port ? [268, 372] : [204, 288], yC = port ? [410, H - 50] : [320, H - 46];
    function marks(ev) { ev.forEach(function (e) { [[e.start, K.GRN], [e.end, K.ACC]].forEach(function (q) { ax.poly([[q[0], ax.ymin], [q[0], ax.ymax]], { color: q[1], width: 2.2, dash: [5, 4] }); }); }); }
    function key(y, t, list) { label(c, t, L, y, { color: K.INK, size: port ? 15 : 17 }); if (list) { var X = port ? 40 : L + 300, y2 = port ? y + 22 : y; list.forEach(function (q) { line(c, [[X, y2], [X + 24, y2]], q[1], q[2] || 3, q[3]); label(c, q[0], X + 30, y2, { color: q[1] === K.SOFT ? K.MUT : q[1], size: 15 }); X += q[4]; }); } }
    key(14, 'hull acceleration', [['raw', K.SOFT, 4, null, 80], ['level ' + lvS, K.BLUE, 4, null, port ? 100 : 110], [port ? 'start' : 'drive start', K.GRN, 3, [5, 4], port ? 88 : 140], [port ? 'end' : 'drive end', K.ACC, 3, [5, 4], 0]]);
    part(ax, L, yA[0], W - 10, yA[1], 0, DU, -1.55, 1.45); ax.frame({ grid: true, xticks: [], yticks: [-1, 0, 1], yfmt: function (v) { return d0(v).replace('-', '−'); } });
    ax.poly(x.map(function (v, i) { return [i / FS, v]; }), { color: K.SOFT, width: 1.3 }); ax.poly(a.map(function (v, i) { return [i / FS, v]; }), { color: K.BLUE, width: 3 }); marks(det);
    key(yB[0] - 16, 'force at the oarlock: the real start and end'); part(ax, L, yB[0], W - 10, yB[1], 0, DU, 0, 1.12); ax.frame({ grid: true, xticks: [], yticks: [] });
    ax.poly(SIG.f.map(function (v, i) { return [i / FS, v]; }), { color: K.INK, width: 2.6 }); marks(ref);
    key(yC[0] - 14, 'the nine levels'); part(ax, L, yC[0], W - 10, yC[1], 0, DU, .4, 9.6); ax.frame({ xticks: [0, 2, 4, 6, 8], yticks: [], xlabel: 'Time (s)' });
    for (s = 1; s <= 9; s++) { var row = 10 - s, m = Math.max.apply(null, levels[s].map(Math.abs)) || 1, on = s === lvS; ax.poly(levels[s].map(function (v, i) { return [i / FS, row + v / m * .62]; }), { color: on ? K.BLUE : K.SOFT, width: on ? 3 : 1.2 }); if (on || port || s % 2) label(c, String(s), L - 10, ax.Y(row), { color: on ? K.BLUE : K.MUT, size: on ? 17 : 13, align: 'right' }); }
    var es = 0, ee = 0; for (s = 0; s < STROKES; s++) { es += Math.abs(det[s].start - ref[s].start) / STROKES * 1000; ee += Math.abs(det[s].end - ref[s].end) / STROKES * 1000; }
    function ms(v) { return '<b class="' + (v < 50 ? 'g' : 'r') + '">' + fmt(v, 0) + ' ms</b>'; }
    out.innerHTML = 'level <b>' + lvS + '</b>: the drive start is ' + ms(es) + ' off and the drive end ' + ms(ee) + ' off, on average';
  }

  slider(b.ctl, 'Wavelet level', 1, 9, 1, lvS, function (v) { return fmt(v, 0); }, function (v) { lvS = lvE = v; draw(); });
  node._draw = draw;
  draw();
});


/* ---------------- Fourier synthesis: decomposing a signal ----------------

   Slide 16's animation, made interactive. The target signal is periodic, so
   it has an exact Fourier series: a mean plus a cosine and a sine term at
   every whole multiple of the fundamental. Everything below is computed from
   that series in the browser — the coefficients, the partial sum, and the
   spectrum are the same numbers, shown three ways.                        */

/* Fourier coefficients of one period of f, sampled at N points.
   x(t) = a0 + Σ [ a_k cos(2πkt/T) + b_k sin(2πkt/T) ]
        = a0 + Σ  A_k cos(2πkt/T − φ_k)                                    */
function series(f, N, K) {
  var x = [], a0 = 0, out = [], i, k;
  for (i = 0; i < N; i++) x.push(f(i / N));
  for (i = 0; i < N; i++) a0 += x[i];
  a0 /= N;
  for (k = 1; k <= K; k++) {
    var a = 0, b = 0, th;
    for (i = 0; i < N; i++) {
      th = 2 * Math.PI * k * i / N;
      a += x[i] * Math.cos(th);
      b += x[i] * Math.sin(th);
    }
    a *= 2 / N; b *= 2 / N;
    out.push({ k: k, a: a, b: b, amp: Math.hypot(a, b), ph: Math.atan2(b, a) });
  }
  return { a0: a0, terms: out };
}

/* Vertical ground reaction force, one gait cycle, in body weights.
   Walking is the classic double hump over ~62 % of the cycle; running is a
   single, taller, shorter-lived hump. Both are zero through swing, and
   neither is symmetric about its own mean — which is why the series needs
   cosine terms, sine terms and an offset rather than sines alone. */
function grfWalk(p) {
  if (p >= 0.62) return 0;
  var u = p / 0.62;
  return 1.29 * Math.pow(Math.sin(Math.PI * u), 0.35) *
         (1 - 0.41 * Math.exp(-Math.pow((u - 0.5) / 0.17, 2)));
}
function grfRun(p) {
  if (p >= 0.40) return 0;
  var u = p / 0.40;
  return 2.6 * Math.pow(Math.sin(Math.PI * u), 0.75);
}
function squareWave(p) { return p < 0.5 ? 1 : -1; }

var TARGETS = {
  walk:   { lab: 'Walking GRF',  f: grfWalk,   yl: 'force (BW)',  k: 10,
            note: 'Six to eight harmonics carry almost all of a walking GRF — which ' +
                  'is where the usual 6 Hz cutoff comes from.' },
  run:    { lab: 'Running GRF',  f: grfRun,    yl: 'force (BW)',  k: 14,
            note: 'One hump, twice as tall and half as long. A shorter event needs more ' +
                  'terms, so a cutoff tuned for walking would flatten the peak.' },
  square: { lab: 'Square wave',  f: squareWave, yl: 'amplitude',  k: 12,
            note: 'Odd harmonics only, amplitudes falling as 1/k, and a corner that never ' +
                  'quite settles however many terms you add.' }
};

/* a small key above a graph: [colour, dash, text] side by side */
function legend(c, x, y, rows) {
  rows.forEach(function (r) {
    line(c, [[x, y], [x + 28, y]], r[0], 3, r[1]); label(c, r[2], x + 34, y, { color: r[0], size: 15 });
    c.save(); c.font = '700 15px ui-sans-serif,system-ui,sans-serif'; x += 34 + c.measureText(r[2]).width + 22; c.restore();
  });
}

D.register('synth', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 780 : 456,
                            padl: 58, padr: 20, padt: 18, padb: 46, fluid: false });
  if (port) u.cv.style.maxWidth = '680px';
  var out = readout(u.ctl);

  var KMAX = 16, N = 512;
  var key = d.target && TARGETS[d.target] ? d.target : 'walk';
  var K = parseInt(d.terms || TARGETS[key].k, 10);
  var view = 'combined';
  
  var S = series(TARGETS[key].f, N, KMAX);
  function reseries() { S = series(TARGETS[key].f, N, KMAX); }

  /* the partial sum at time t (in cycles), using the first n harmonics */
  function recon(t, n) {
    var v = S.a0, i;
    for (i = 0; i < n; i++) {
      v += S.terms[i].a * Math.cos(2 * Math.PI * S.terms[i].k * t) +
           S.terms[i].b * Math.sin(2 * Math.PI * S.terms[i].k * t);
    }
    return v;
  }

  /* ---- panel B: the terms themselves, stacked back to front ----
     Drawn in raw pixels rather than through the axes, because the point of
     the picture is the receding stack, not a coordinate system. */
  function drawStack(x0, x1, ytop, ybot) {
    var c = ax.c, K2 = C(), i;
    /* One row per harmonic either way. In the combined view the row holds the
       single wave A_k cos(2\u03c0kt \u2212 \u03c6_k); in the split view it holds the two
       waves that add up to it, a_k cos and b_k sin, sharing a baseline. */
    var rows = [], sincos = view === 'sincos';
    for (i = 0; i < K; i++) {
      var t0 = S.terms[i];
      rows.push(sincos
        ? { k: t0.k, waves: [{ amp: t0.a, ph: 0, col: 'cos' },
                             { amp: t0.b, ph: Math.PI / 2, col: 'sin' }] }
        : { k: t0.k, waves: [{ amp: t0.amp, ph: t0.ph, col: 'both' }] });
    }
    var shown = Math.min(rows.length, 15);
    /* the front wave is the tallest, so its swing is reserved at the bottom
       before the rows are spaced out in whatever is left */
    var ampPx = 24;
    var base = ybot - 8 - ampPx, top = ytop + 16;
    var dy = Math.max(6, Math.min(22, (base - top) / Math.max(shown - 1, 1)));
    if (dy <= 6.01) { ampPx = 16; base = ybot - 6 - ampPx; }
    var dx = 4, labw = 62;
    var wavew = x1 - x0 - shown * dx - labw;
    var maxA = 1e-9;
    rows.forEach(function (r) {
      r.waves.forEach(function (w) { maxA = Math.max(maxA, Math.abs(w.amp)); });
    });
    var pxu = ampPx / maxA;

    for (i = shown - 1; i >= 0; i--) {
      var r = rows[i], yb = base - i * dy, xo = x0 + i * dx;
      c.save();
      c.globalAlpha = 0.45 + 0.55 * (1 - i / Math.max(shown - 1, 1));
      c.strokeStyle = K2.GRID; c.lineWidth = 1;
      c.beginPath(); c.moveTo(xo, yb + .5); c.lineTo(xo + wavew, yb + .5); c.stroke();
      r.waves.forEach(function (w) {
        c.strokeStyle = w.col === 'cos' ? K2.ORG : (w.col === 'sin' ? K2.GRN : K2.BLUE);
        c.lineWidth = 1.9; c.beginPath();
        for (var j = 0; j <= 220; j++) {
          var t = j / 220 * 2;             /* two periods, same as panel A */
          var y = yb - w.amp * Math.cos(2 * Math.PI * r.k * t - w.ph) * pxu;
          var xx = xo + wavew * j / 220;
          if (j === 0) c.moveTo(xx, y); else c.lineTo(xx, y);
        }
        c.stroke();
      });
      c.globalAlpha = 0.92;
      if (shown < 11 || r.k % 2) label(c, r.k + ' Hz', xo + wavew + 7, yb,
            { color: K2.MUT, size: shown < 8 ? 15 : 13, weight: '650' });
      c.restore();
    }
    if (rows.length > shown) {
      label(c, '+ ' + (rows.length - shown) + ' more', x0, ytop + 6,
            { color: C().MUT, size: 15, weight: '600', base: 'top' });
    }
    var K3 = C();
    if (view === 'sincos') {
      /* one centred line in three colours, so the pieces have to be measured
         and laid end to end rather than positioned by eye */
      var bits = [['each wave is a ', K3.MUT, '600'],
                  ['cosine part', K3.ORG, '750'],
                  [' plus a ', K3.MUT, '600'],
                  ['sine part', K3.GRN, '750']], tot = 0;
      c.save(); c.font = '600 15px ui-sans-serif,system-ui,sans-serif';
      bits.forEach(function (b) { b[3] = c.measureText(b[0]).width; tot += b[3]; });
      c.restore();
      var cx = (x0 + x1) / 2 - tot / 2;
      bits.forEach(function (b) {
        label(c, b[0], cx, ybot + 22, { color: b[1], size: 15, weight: b[2] });
        cx += b[3];
      });
    } else {
      label(c, 'the waves that add up to it',
            (x0 + x1) / 2, ybot + 22, { color: K3.MUT, size: 15, align: 'center' });
    }
  }

  function draw() {
    var c = ax.c, K2 = C(), i;
    ax.clear();
    var T = TARGETS[key];

    var lo = 1e9, hi = -1e9;
    for (i = 0; i <= 240; i++) {
      var t = i / 240 * 2;
      lo = Math.min(lo, T.f(t % 1), recon(t, K));
      hi = Math.max(hi, T.f(t % 1), recon(t, K));
    }
    /* extra headroom at the top so the key has somewhere to sit */
    var span = hi - lo; lo -= span * 0.10; hi += span * 0.08;

    /* ---- panel A: the signal and what the first K terms rebuild ---- */
    var aL = 74, aR, aT, aB, sx0, sx1, sT, sB, fL, fT, fB;
    if (port) {
      aR = 18;  aT = 34;  aB = ax.H - 196;
      sx0 = 58; sx1 = ax.W - 18;      sT = 236; sB = 452;
      fL = 74;  fT = 512; fB = 46;
    } else {
      aR = ax.W - 640; aT = 34; aB = ax.H - 208;
      sx0 = 58; sx1 = 640; sT = 240; sB = 412;
      fL = 730; fT = 18; fB = 50;
    }

    ax.pl = aL; ax.pr = aR; ax.pt = aT; ax.pb = aB;
    ax.setRange(0, 2, lo, hi);
    ax.frame({ grid: true, xticks: [0, 0.5, 1, 1.5, 2], yticks: axisTicks(lo, hi, 4),
               ylabel: T.yl, ysize: 15, zero: true,
               xfmt: function (v) { return v.toFixed(1); },
               yfmt: function (v) { return v.toFixed(1); } });
    ax.fn(function (t) { return T.f(t % 1); }, { color: K2.MUT, width: 1.8, dash: [5, 4], n: 600 });
    ax.fn(function (t) { return recon(t, K); }, { color: K2.ACC, width: 2.6, n: 600 });
    legend(c, ax.pl, aT - 16,
           [[K2.MUT, [5, 4], 'the signal'],
            [K2.ACC, null, 'sum of the first ' + K + (K === 1 ? ' wave' : ' waves')]]);

    /* ---- panel B: the terms ---- */
    drawStack(sx0, sx1, sT, sB);

    /* ---- panel C: the frequency domain ---- */
    ax.pl = fL; ax.pr = port ? 18 : 26; ax.pt = fT; ax.pb = fB;
    var amax = Math.max(S.a0, 1e-6);
    S.terms.forEach(function (t2) { amax = Math.max(amax, t2.amp); });
    amax *= 1.18;
    ax.setRange(-1, KMAX + 1, 0, amax);
    ax.frame({ grid: true, xticks: [0, 4, 8, 12, 16], yticks: axisTicks(0, amax, 4),
               ylabel: 'amplitude', ylabelx: port ? 4 : fL - 58,
               yfmt: function (v) { return v.toFixed(1); } });
    ax.rect(-1, 0, K + 0.5, amax, { fill: K2.FILL0 });
    /* the mean is the k = 0 term */
    ax.poly([[0, 0], [0, S.a0]], { color: K2.MUT, width: 4 });
    S.terms.forEach(function (t2, i2) {
      var on = i2 < K;
      ax.poly([[t2.k, 0], [t2.k, t2.amp]],
              { color: on ? K2.ACC : K2.PANEL, width: 4 });
    });
    label(c, 'Frequency domain', (ax.pl + ax.W - ax.pr) / 2, fT + 9,
          { color: K2.MUT, size: 15, align: 'center' });
    label(c, 'Frequency (Hz)', (ax.pl + ax.W - ax.pr) / 2, ax.H - ax.pb + 26,
          { color: K2.INK, size: 13, align: 'center', base: 'top' });
    if (S.a0 > amax * 0.06)
      label(c, 'offset', ax.X(1.5), ax.Y(S.a0),
            { color: K2.MUT, size: 15 });

    /* ---- the series, written out ---- */
    var txt = '<b class="k">x(t)</b> &asymp; <b>' + fmt(S.a0, 2) + '</b>';
    for (i = 0; i < Math.min(K, 3); i++) {
      var t3 = S.terms[i];
      txt += (t3.a >= 0 ? ' + ' : ' &minus; ') + '<b>' + fmt(Math.abs(t3.a), 2) +
             '</b> cos(2&pi;&middot;' + t3.k + 't)';
      txt += (t3.b >= 0 ? ' + ' : ' &minus; ') + '<b>' + fmt(Math.abs(t3.b), 2) +
             '</b> sin(2&pi;&middot;' + t3.k + 't)';
    }
    if (K > 3) txt += ' &hellip;';
    out.innerHTML = txt +
      '';
  }

  /* ---- controls ---- */
  /* everything but the slider shares one row: the handout prints a single
     sheet per slide and a third control row pushes the slider off it */
  var row = ctlRow(u.ctl);
  chips(row, [['walk', 'Walking GRF'], ['run', 'Running GRF'], ['square', 'Square wave']],
    key, function (v) { key = v; reseries(); K = Math.min(K, KMAX); sl.quiet(K); draw(); });
  /* fit.js presses every segmented control while it works out how tall the
     figure gets, and only restores one group. This one chooses WHAT is drawn,
     not how tall it is, so it opts out and the slide opens on the combined
     view every time. */
  var sg = seg(row, [['combined', 'one wave each'], ['sincos', 'sin &amp; cos parts']], view,
    function (v) { view = v; draw(); });
  Array.prototype.forEach.call(sg.children, function (b) { b.setAttribute('data-unsafe', '1'); });
  var sl = slider(u.ctl, 'Waves added', 1, KMAX, 1, K,
    function (v) { return v + ' of ' + KMAX; }, function (v) { K = v; draw(); });

  node._draw = draw;
  draw();
});

/* ---------------- Fourier synthesis, one component per graph ----------------

   The companion to `synth`. Same series, same numbers, but each harmonic gets
   its own flat time-series panel instead of a place in the receding stack, so
   the shape of a single term can actually be read off the page.            */

/* −0.004 formatted to two places is “−0.00”, which looks like a mistake */
function z(v) { return fmt(Math.abs(v) < 0.005 ? 0 : v, 2); }

D.register('terms', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var NMAX = 12;
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 900 : 470,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: false });
  if (port) u.cv.style.maxWidth = '680px';
  var out = readout(u.ctl);

  var N = 512;
  var key = d.target && TARGETS[d.target] ? d.target : 'walk';
  var shown = parseInt(d.terms || 6, 10);
  var split = false;
  var S = series(TARGETS[key].f, N, NMAX);

  /* one small panel: a zero line, a frame, the wave, and the numbers */
  function panel(x0, y0, w, h, t, i, scale, xaxis) {
    var c = ax.c, K = C();
    var pad = 4, mid = y0 + h / 2;
    var wl = 82;                       /* room for the name at the left */
    var px0 = x0 + wl, px1 = x0 + w - 8;

    c.save();
    c.fillStyle = K.FILL0;
    c.fillRect(px0, y0 + pad, px1 - px0, h - 2 * pad);
    c.strokeStyle = K.PANEL; c.lineWidth = 1;
    c.strokeRect(px0 + .5, y0 + pad + .5, px1 - px0 - 1, h - 2 * pad - 1);
    /* zero */
    c.strokeStyle = K.MUT; c.globalAlpha = .45; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(px0, mid + .5); c.lineTo(px1, mid + .5); c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;
    c.restore();

    var amp = h / 2 - pad - 9;
    var waves = split
      ? [{ a: t.a, ph: 0, col: K.ORG }, { a: t.b, ph: Math.PI / 2, col: K.GRN }]
      : [{ a: t.amp, ph: t.ph, col: K.BLUE }];

    waves.forEach(function (wv) {
      if (Math.abs(wv.a) * scale * amp < 0.4) {       /* a term of no size */
        c.save(); c.strokeStyle = wv.col; c.globalAlpha = .5; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(px0 + 2, mid); c.lineTo(px1 - 2, mid); c.stroke(); c.restore();
        return;
      }
      c.save(); c.strokeStyle = wv.col; c.lineWidth = 2; c.beginPath();
      for (var j = 0; j <= 300; j++) {
        var tt = j / 300 * 2;
        var y = mid - wv.a * Math.cos(2 * Math.PI * t.k * tt - wv.ph) * scale * amp;
        var xx = px0 + (px1 - px0) * j / 300;
        if (j === 0) c.moveTo(xx, y); else c.lineTo(xx, y);
      }
      c.stroke(); c.restore();
    });

    label(c, t.k + ' Hz', x0 + wl - 8, mid - 8,
          { color: C().INK, size: 14, align: 'right', weight: '750' });
    label(c, split ? z(t.a) + ' cos' : 'A = ' + z(t.amp),
          x0 + wl - 8, mid + 8, { color: split ? C().ORG : C().MUT, size: 15, align: 'right' });
    if (split)
      label(c, z(t.b) + ' sin', x0 + wl - 8, mid + 21,
            { color: C().GRN, size: 15, align: 'right' });

    if (xaxis) {
      var c2 = ax.c;
      [0, 0.5, 1, 1.5, 2].forEach(function (v) {
        var xx = px0 + (px1 - px0) * v / 2;
        c2.save(); c2.strokeStyle = C().MUT; c2.globalAlpha = .6; c2.lineWidth = 1;
        c2.beginPath(); c2.moveTo(xx, y0 + h - pad); c2.lineTo(xx, y0 + h - pad + 4); c2.stroke();
        c2.restore();
        label(c2, v.toFixed(1), xx, y0 + h - pad + 7,
              { color: C().MUT, size: 15, align: 'center', base: 'top' });
      });
      label(ax.c, 'time (cycles)', (px0 + px1) / 2, y0 + h - pad + 25,
            { color: C().MUT, size: 15, align: 'center', base: 'top' });
    }
  }

  /* the partial sum: the offset plus every harmonic on the page */
  function recon(t) {
    var v = S.a0, i;
    for (i = 0; i < shown; i++)
      v += S.terms[i].a * Math.cos(2 * Math.PI * S.terms[i].k * t) +
           S.terms[i].b * Math.sin(2 * Math.PI * S.terms[i].k * t);
    return v;
  }

  /* The top panel: what the waves on the page add up to, against the signal
     they came from. Without it the grid is a pile of sine waves with nothing
     to say. */
  function drawSum(bandTop, bandBot) {
    var c = ax.c, K = C(), i, T = TARGETS[key];
    var lo = 1e9, hi = -1e9;
    for (i = 0; i <= 300; i++) {
      var t = i / 300 * 2;
      lo = Math.min(lo, T.f(t % 1), recon(t)); hi = Math.max(hi, T.f(t % 1), recon(t));
    }
    var span = hi - lo; lo -= span * 0.10; hi += span * 0.08;

    ax.pl = 86; ax.pr = 12; ax.pt = bandTop; ax.pb = ax.H - bandBot;
    ax.setRange(0, 2, lo, hi);
    ax.frame({ grid: true, xticks: [0, 0.5, 1, 1.5, 2], yticks: axisTicks(lo, hi, 4),
               ylabel: T.yl, ysize: 15, zero: true,
               xfmt: function (v) { return v.toFixed(1); },
               yfmt: function (v) { return v.toFixed(1); } });
    /* the offset is a component too — the k = 0 one */
    ax.poly([[0, S.a0], [2, S.a0]], { color: K.MUT, width: 1.4, dash: [2, 4] });
    ax.fn(function (t) { return T.f(t % 1); }, { color: K.MUT, width: 1.8, dash: [5, 4], n: 600 });
    ax.fn(recon, { color: K.ACC, width: 2.6, n: 600 });
    label(c, 'offset ' + fmt(S.a0, 2), ax.X(2) - 4, ax.Y(S.a0) - 9,
          { color: K.MUT, size: 15, align: 'right', plate: true });
    legend(c, port ? 6 : ax.pl, bandTop - 16,
           [[K.MUT, [5, 4], 'the signal'],
            [K.ACC, null, 'offset + the ' + shown + ' wave' + (shown === 1 ? '' : 's') + ' below']]);
  }

  function draw() {
    var c = ax.c, K = C(), i;
    ax.clear();

    var top = port ? 200 : 168;
    drawSum(32, top - 36);

    /* past eight panels a second column still leaves each one too short to
       read; a third keeps the row height up */
    var cols = port ? 1 : (shown > 8 ? 3 : 2);
    var rows = Math.ceil(shown / cols);
    var foot = 46;
    var gutter = 14;
    var colw = (ax.W - gutter * (cols - 1) - 8) / cols;
    var rowh = (ax.H - top - foot) / rows;

    var maxA = 1e-9;
    for (i = 0; i < shown; i++) maxA = Math.max(maxA, Math.abs(S.terms[i].amp),
                                                Math.abs(S.terms[i].a), Math.abs(S.terms[i].b));

    for (i = 0; i < shown; i++) {
      var cI = Math.floor(i / rows), rI = i % rows;   /* fill down, then across */
      var t = S.terms[i];
      var scale = 1 / maxA;
      /* a short right-hand column still needs a time axis under its own foot */
      var last = (rI === rows - 1) || (i === shown - 1);
      panel(4 + cI * (colw + gutter), top + rI * rowh, colw, rowh, t, i, scale, last);
    }

    out.innerHTML =
      '<b class="k">' + TARGETS[key].lab + '</b> = <b>' + fmt(S.a0, 2) + '</b> (the offset) + ' +
      'the <b>' + shown + '</b> wave' + (shown === 1 ? '' : 's') + ' below, added together' +
      '';
  }

  var row = ctlRow(u.ctl);
  chips(row, [['walk', 'Walking GRF'], ['run', 'Running GRF'], ['square', 'Square wave']], key,
    function (v) { key = v; S = series(TARGETS[v].f, N, NMAX); draw(); });
  slider(u.ctl, 'Waves added', 2, NMAX, 1, shown,
    function (v) { return v + ' of ' + NMAX; }, function (v) { shown = v; draw(); });

  node._draw = draw;
  draw();
});



D.boot();

})();
