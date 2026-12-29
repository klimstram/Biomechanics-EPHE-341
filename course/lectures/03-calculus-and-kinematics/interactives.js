/* ============================================================
   EPHE 341 — Calculus and Kinematics
   Interactive figures. No dependencies, works offline.
   Each widget is a <div class="iplot" data-widget="name" data-…>
   ============================================================ */
(function () {
'use strict';

/* palette follows the page theme; re-read on every toggle */
var INK, MUT, ACC, BLUE, GRN, ORG, GRID, FILL, PLATE, VIO,
    MUTED_ACC, SOFT, PANEL, FILL2, FILL0, ACCFILL, DEEP;
function readTheme() {
  var dark = document.documentElement.getAttribute('data-theme') !== 'light';
  if (dark) {
    INK  = '#e8edf5'; MUT = '#94a3b8'; ACC = '#f87171'; BLUE = '#38bdf8';
    GRN  = '#4ade80'; ORG = '#fbbf24'; GRID = 'rgba(148,163,184,0.16)';
    FILL = 'rgba(56,189,248,0.20)'; PLATE = '#16233c';
  } else {
    INK  = '#1c1c1a'; MUT = '#6b6b66'; ACC = '#c2410c'; BLUE = '#003366';
    GRN  = '#2f6d4f'; ORG = '#b45309'; GRID = 'rgba(28,28,26,0.09)';
    FILL = 'rgba(0,51,102,0.14)'; PLATE = '#f6f5f2';
  }
  VIO = dark ? '#c084fc' : '#6d28d9';
  MUTED_ACC = dark ? 'rgba(248,113,113,0.48)' : 'rgba(194,65,12,0.38)';
  SOFT      = dark ? 'rgba(148,163,184,0.55)' : 'rgba(28,28,26,0.28)';
  PANEL     = dark ? 'rgba(148,163,184,0.20)' : 'rgba(28,28,26,0.10)';
  FILL2     = dark ? 'rgba(56,189,248,0.34)'  : 'rgba(0,51,102,0.26)';
  FILL0     = dark ? 'rgba(56,189,248,0.08)'  : 'rgba(0,51,102,0.05)';
  ACCFILL   = dark ? 'rgba(248,113,113,0.30)' : 'rgba(194,65,12,0.24)';
  DEEP      = dark ? 'rgba(56,189,248,0.55)'  : '#3d5a73';
}
readTheme();

/* ---------------- tiny canvas plotting helper ----------------

   PORTRAIT NOTE. Font sizes, paddings, line widths and dot radii in here are
   absolute canvas pixels, so shrinking the COORDINATE BOX while leaving them
   alone is what makes a figure legible on a phone: the same 15 px label in a
   470-wide box instead of a 900-wide one reads nearly twice as large once the
   canvas is stretched to the width of the slide.

   A widget that draws in raw pixels rather than through X()/Y() cannot be
   rescaled this way and should pass `fluid: false`.                        */
var MOBILE_W = 400;

/* ---------------- memory on phones and tablets ----------------
   A phone gives all canvases together a fixed amount of memory (iPhones: a few
   hundred megabytes) and closes the page when a lecture wants more. So on a touch
   screen only the figures of the slide on screen and of its two neighbours have
   a full canvas; the others wait at a fifth of a pixel and are drawn again when
   their slide comes near. A figure without node._draw keeps its canvas. */
/* iPhones before iOS 16 have no roundRect */
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(+r || 0, Math.abs(w) / 2, Math.abs(h) / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
var LEAN = !/print-pdf/i.test(location.search) && !!(window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches), LEANCV = [], keepFull = false;
function leanSize(cv, on) {
  var a = cv._ax; if (cv._on === on) return false;
  cv._on = on; var k = on ? a.dpr : .2; cv.width = Math.round(a.W * k); cv.height = Math.round(a.H * k);
  a.c.setTransform(cv.width / a.W, 0, 0, cv.height / a.H, 0, 0); return on;
}
function leanSlides(sec) {
  if (!LEAN || !window.Reveal || !Reveal.getSlides) return;
  var all = Reveal.getSlides(), i = all.indexOf(sec || Reveal.getCurrentSlide()), wake = []; if (i < 0) return;
  LEANCV = LEANCV.filter(function (cv) { return cv.isConnected; });
  LEANCV.forEach(function (cv) { if (all.slice(Math.max(0, i - 1), i + 2).some(function (s) { return s.contains(cv); })) return; leanSize(cv, false); });
  LEANCV.forEach(function (cv) { if (cv._on || !all.slice(Math.max(0, i - 1), i + 2).some(function (s) { return s.contains(cv); })) return; leanSize(cv, true); var n = cv.closest('.iplot'); if (n && wake.indexOf(n) < 0) wake.push(n); });
  wake.forEach(function (n) { if (n._draw) { try { n._draw(); } catch (e) {} } });
}

function Axes(cv, o) {
  this.cv = cv; this.o = o;
  var w = o.w || 560, h = o.h || 320;
  var pl = o.padl == null ? 62 : o.padl, pr = o.padr == null ? 18 : o.padr,
      pt = o.padt == null ? 16 : o.padt, pb = o.padb == null ? 46 : o.padb;
  var portrait = !!window.DECK_PORTRAIT;

  if (portrait && o.fluid !== false && w > MOBILE_W) {
    /* Narrow it, but keep the height: a portrait slide is 1080 tall and has
       room to spare, whereas squeezing the height too would crush the stacked
       panels some figures are built from. The figure ends up squarer, which is
       the right shape for a column anyway. */
    w = MOBILE_W;
  }

  this.W = w; this.H = h; this.portrait = portrait;
  var dpr = Math.max(2, window.devicePixelRatio || 1);
  var small = LEAN && !keepFull;
  if (!small) { cv.width = this.W * dpr; cv.height = this.H * dpr; }
  cv.style.width = '100%';
  var stretch = portrait && o.fluid !== false && (o.w || 560) > MOBILE_W;
  cv.style.maxWidth = stretch ? 'none' : this.W + 'px';
  cv.style.height = 'auto';
  this.c = cv.getContext('2d'); this.dpr = dpr;
  if (small) { cv._ax = this; cv._on = null; cv.style.aspectRatio = this.W + ' / ' + this.H; LEANCV.push(cv); leanSize(cv, false); } else this.c.scale(dpr, dpr);
  this.pl = pl; this.pr = pr; this.pt = pt; this.pb = pb;
  this.setRange(o.xmin, o.xmax, o.ymin, o.ymax);
}
Axes.prototype.setRange = function (a, b, c, d) {
  this.xmin = a; this.xmax = b; this.ymin = c; this.ymax = d;
};
Axes.prototype.X = function (v) {
  return this.pl + (v - this.xmin) / (this.xmax - this.xmin) * (this.W - this.pl - this.pr);
};
Axes.prototype.Y = function (v) {
  return this.H - this.pb - (v - this.ymin) / (this.ymax - this.ymin) * (this.H - this.pt - this.pb);
};
Axes.prototype.clear = function () { this.c.clearRect(0, 0, this.W, this.H); };
Axes.prototype.frame = function (opt) {
  opt = opt || {};
  var c = this.c, i;
  c.save();
  if (opt.grid) {
    c.strokeStyle = GRID; c.lineWidth = 1;
    (opt.yticks || []).forEach(function (t) {
      c.beginPath(); c.moveTo(this.pl, this.Y(t) + 0.5); c.lineTo(this.W - this.pr, this.Y(t) + 0.5); c.stroke();
    }, this);
  }
  c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath();
  c.moveTo(this.pl + .5, this.pt); c.lineTo(this.pl + .5, this.H - this.pb + .5);
  c.lineTo(this.W - this.pr, this.H - this.pb + .5); c.stroke();
  c.fillStyle = MUT; c.font = '600 15px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'top';
  (opt.xticks || []).forEach(function (t) {
    var x = this.X(t);
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
    c.moveTo(x, this.H - this.pb); c.lineTo(x, this.H - this.pb + 4); c.stroke();
    c.fillText(opt.xfmt ? opt.xfmt(t) : t, x, this.H - this.pb + 8);
  }, this);
  c.textAlign = 'right'; c.textBaseline = 'middle';
  (opt.yticks || []).forEach(function (t) {
    var y = this.Y(t);
    c.strokeStyle = INK; c.lineWidth = 1; c.beginPath();
    c.moveTo(this.pl - 4, y); c.lineTo(this.pl, y); c.stroke();
    c.fillText(opt.yfmt ? opt.yfmt(t) : t, this.pl - 9, y);
  }, this);
  if (opt.xlabel) {
    c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = INK;
    c.font = '700 16.5px ui-sans-serif,system-ui,sans-serif';
    c.fillText(opt.xlabel, (this.pl + this.W - this.pr) / 2,
      opt.under ? this.H - this.pb + 42 : this.H - 2);   /* under: a panel with another one below it */
  }
  if (opt.ylabel) {
    var ys = opt.ysize || 16.5;
    /* ylabelx: where the rotated label sits. Panels drawn SIDE BY SIDE inside
       one canvas each need their own x, or both labels land on the left edge
       on top of each other. */
    c.save(); c.translate(opt.ylabelx != null ? opt.ylabelx : (opt.ysize ? 11 : 13),
                          (this.pt + this.H - this.pb) / 2); c.rotate(-Math.PI / 2);
    c.textAlign = 'center'; c.textBaseline = 'top'; c.fillStyle = INK;
    c.font = '700 ' + ys + 'px ui-sans-serif,system-ui,sans-serif';
    c.fillText(opt.ylabel, 0, 0); c.restore();
  }
  if (opt.zero && this.ymin < 0 && this.ymax > 0) {
    c.strokeStyle = MUT; c.globalAlpha = .55; c.lineWidth = 1; c.beginPath();
    c.moveTo(this.pl, this.Y(0)); c.lineTo(this.W - this.pr, this.Y(0)); c.stroke(); c.globalAlpha = 1;
  }
  c.restore();
};
Axes.prototype.fn = function (f, o) {
  o = o || {}; var c = this.c, n = o.n || 320, i, t, first = true;
  c.save(); c.strokeStyle = o.color || INK; c.lineWidth = o.width || 2;
  if (o.dash) c.setLineDash(o.dash);
  c.beginPath();
  var a = o.from == null ? this.xmin : o.from, b = o.to == null ? this.xmax : o.to;
  for (i = 0; i <= n; i++) {
    t = a + (b - a) * i / n; var y = f(t);
    if (!isFinite(y)) { first = true; continue; }
    if (first) { c.moveTo(this.X(t), this.Y(y)); first = false; } else c.lineTo(this.X(t), this.Y(y));
  }
  c.stroke(); c.restore();
};
Axes.prototype.poly = function (pts, o) {
  o = o || {}; var c = this.c, i;
  c.save(); c.strokeStyle = o.color || INK; c.lineWidth = o.width || 2;
  if (o.dash) c.setLineDash(o.dash);
  c.beginPath();
  for (i = 0; i < pts.length; i++) {
    if (pts[i] == null || !isFinite(pts[i][1])) { continue; }
    if (i === 0 || pts[i - 1] == null || !isFinite(pts[i - 1][1])) c.moveTo(this.X(pts[i][0]), this.Y(pts[i][1]));
    else c.lineTo(this.X(pts[i][0]), this.Y(pts[i][1]));
  }
  c.stroke(); c.restore();
};
Axes.prototype.dots = function (pts, o) {
  o = o || {}; var c = this.c, r = o.r || 3.4;
  c.save(); c.fillStyle = o.color || INK;
  pts.forEach(function (p) {
    if (p == null || !isFinite(p[1])) return;
    c.beginPath(); c.arc(this.X(p[0]), this.Y(p[1]), r, 0, 7); c.fill();
  }, this);
  c.restore();
};
Axes.prototype.rect = function (x0, y0, x1, y1, o) {
  o = o || {}; var c = this.c;
  c.save();
  var X = this.X(x0), Y = this.Y(Math.max(y0, y1)), W = this.X(x1) - this.X(x0), H = Math.abs(this.Y(y1) - this.Y(y0));
  if (o.fill) { c.fillStyle = o.fill; c.fillRect(X, Y, W, H); }
  if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.width || 1; if (o.dash) c.setLineDash(o.dash); c.strokeRect(X + .5, Y + .5, W, H); }
  c.restore();
};
Axes.prototype.area = function (f, a, b, o) {
  o = o || {}; var c = this.c, n = o.n || 240, i;
  c.save(); c.fillStyle = o.fill || FILL; c.beginPath();
  c.moveTo(this.X(a), this.Y(0));
  for (i = 0; i <= n; i++) { var t = a + (b - a) * i / n; c.lineTo(this.X(t), this.Y(f(t))); }
  c.lineTo(this.X(b), this.Y(0)); c.closePath(); c.fill(); c.restore();
};
Axes.prototype.text = function (s, x, y, o) {
  o = o || {}; var c = this.c;
  c.save(); c.fillStyle = o.color || INK;
  c.font = (o.weight || '700') + ' ' + (o.size || 16) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  c.fillText(s, o.px ? x : this.X(x), o.px ? y : this.Y(y)); c.restore();
};

/* ---------------- UI helpers ---------------- */
function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

/* opts.scale = n  puts n evenly spaced numbers under the track, so you can see
   where in the range you are rather than only what the current value is. */
function slider(host, label, min, max, step, val, fmt, onChange, opts) {
  opts = opts || {};
  var row = el('div', 'ictl');
  var lab = el('label', 'ictl-l'); lab.innerHTML = label;
  var track = el('div', 'ictl-track');
  var inp = el('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
  track.appendChild(inp);
  if (opts.scale) {
    var sc = el('div', 'ictl-scale'), n = Math.max(2, opts.scale), i;
    for (i = 0; i < n; i++) {
      var v = min + (max - min) * i / (n - 1);
      var t = el('span', null, (opts.tick || fmt)(v));
      sc.appendChild(t);
    }
    track.appendChild(sc);
  }
  var out = el('span', 'ictl-v');
  function up() { out.textContent = fmt(parseFloat(inp.value)); onChange(parseFloat(inp.value)); }
  function quiet(v) { if (v != null) inp.value = v; out.textContent = fmt(parseFloat(inp.value)); }
  inp.addEventListener('input', function () { up(); });
  row.appendChild(lab); row.appendChild(track); row.appendChild(out);
  host.appendChild(row);
  return { input: inp, row: row, sync: up, quiet: quiet,
           set: function (v) { inp.value = v; up(); } };
}

function playBtn(host, label) {
  var b = el('button', 'ibtn', label || '▶ Play');
  host.appendChild(b); return b;
}

function readout(host) { var d = el('div', 'iread'); host.appendChild(d); return d; }

function build(node, opt) {
  opt = opt || {};
  var wrap = el('div', 'iwrap');
  var cv = el('canvas');
  var stage = el('div', 'istage'); stage.appendChild(cv);
  var ctl = el('div', 'ictls');
  wrap.appendChild(stage); wrap.appendChild(ctl);
  node.appendChild(wrap);
  return { cv: cv, ctl: ctl, stage: stage };
}

/* ---------------- shared data ---------------- */
var D = function (t) { return -t * t * t + 6 * t * t; };          // displacement
var V = function (t) { return -3 * t * t + 12 * t; };             // velocity
var A = function (t) { return -6 * t + 12; };                     // acceleration
var TS = [0, .2, .4, .6, .8, 1, 1.2, 1.4, 1.6, 1.8, 2];
var VS = [0, 3.96, 3.02, 3.11, 5.53, 8.38, 8.21, 6.25, 4.56, 1.83, 0];
function bimodal(x) { return 2.6 * Math.exp(-Math.pow((x - 2.2) / 0.9, 2)) + 2.0 * Math.exp(-Math.pow((x - 5.6) / 1.25, 2)); }

/* ============================================================
   WIDGETS
   ============================================================ */
var W = {};

/* --- 1. secant → slope of a d–t or v–t curve --- */
W.secant = function (node, d) {
  var isVel = d.var === 'v';
  var f = isVel ? V : D;
  var u = build(node);
  var ax = new Axes(u.cv, { w: 660, h: 352, xmin: 0, xmax: 6.4,
                            ymin: isVel ? -42 : -4.5, ymax: isVel ? 16 : 36 });
  var out = readout(u.ctl);
  var t2 = parseFloat(d.start || 2);

  var sym = isVel ? 'a' : 'v', top = isVel ? 'Δv' : 'Δd', unit = isVel ? 'm/s²' : 'm/s';

  /* The equation is built ONCE and its numbers replaced in place, so (a) it can
     animate in beat by beat the way the transfer-function rule does later in the
     deck, and (b) the readout never changes height under the slider. */
  function fr(a2, b2, cls) {
    return '<span class="fr"><span' + (cls ? ' class="' + cls + '"' : '') + '>' + a2 +
           '</span><span class="dn' + (cls ? ' ' + cls : '') + '">' + b2 + '</span></span>';
  }
  /* Two deliberate lines — the definition, then the arithmetic. Left to wrap on
     its own the equation is one line at some slider values and two at others,
     which is exactly the kind of resize that makes the controls below it jump. */
  out.innerHTML =
    '<span class="live-eq">' +
      '<span class="tt beat" data-beat="0">' + sym + ' = ' + fr(top, 'Δt') + '</span>' +
      '<span class="tt beat" data-beat="1"> = ' + fr('rise', 'run') + '</span>' +
    '</span>' +
    '<span class="live-eq">' +
      '<span class="tt beat" data-beat="2">= ' + fr('<i class="n2"></i> − <i class="n1"></i>',
                                                    '<i class="nt"></i> − 0.00') + '</span>' +
      '<span class="tt beat" data-beat="3"> = ' + fr('<i class="nr"></i>', '<i class="nt2"></i>') +
        ' = <b class="r nm"></b> ' + unit + '</span>' +
    '</span>' +
    '<span class="hint">the average ' + (isVel ? 'acceleration' : 'velocity') +
    ' between t = 0 and t = <i class="nt3"></i> s</span>';

  var beats = Array.prototype.slice.call(out.querySelectorAll('.beat'));
  var fld = {};
  ['n1', 'n2', 'nt', 'nr', 'nt2', 'nm', 'nt3'].forEach(function (k) {
    fld[k] = out.querySelector('.' + k);
  });
  var lastM = null, timers = [];

  function show(all) {
    timers.forEach(clearTimeout); timers = [];
    /* data-anim="0": the slide animates its own equation in the text column,
       and two things building themselves at once is one too many. */
    if (d.anim === '0') all = true;
    beats.forEach(function (bt, i) {
      if (all) { bt.classList.remove('out'); bt.classList.add('in'); return; }
      bt.classList.add('out'); bt.classList.remove('in');
      timers.push(setTimeout(function () {
        bt.classList.remove('out'); bt.classList.add('in');
      }, 260 + i * 340));
    });
  }

  function draw() {
    ax.clear();
    ax.frame({
      grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6],
      yticks: isVel ? [-36, -24, -12, 0, 12] : [0, 8, 16, 24, 32],
      xlabel: 'time (s)', ylabel: isVel ? 'velocity (m/s)' : 'displacement (m)'
    });
    ax.fn(f, { from: 0, to: 6, color: INK, width: 2.4 });
    var y1 = f(0), y2 = f(t2);
    ax.poly([[0, y1], [t2, y1]], { color: ACC, width: 2, dash: [4, 4] });
    ax.poly([[t2, y1], [t2, y2]], { color: ACC, width: 2, dash: [4, 4] });
    ax.poly([[0, y1], [t2, y2]], { color: ACC, width: 3.6 });
    ax.dots([[0, y1], [t2, y2]], { color: ACC, r: 5 });
    ax.text('run = ' + t2.toFixed(2) + ' s', t2 / 2, y1 - (isVel ? 4.6 : 3.2),
      { color: ACC, size: 15, align: 'center' });
    ax.text('rise = ' + (y2 - y1).toFixed(2) + (isVel ? ' m/s' : ' m'), t2 + 0.14, (y1 + y2) / 2,
      { color: ACC, size: 15 });

    var m = (y2 - y1) / t2;
    fld.n1.textContent = y1.toFixed(2);
    fld.n2.textContent = y2.toFixed(2);
    fld.nt.textContent = t2.toFixed(2);
    fld.nt2.textContent = t2.toFixed(2);
    fld.nt3.textContent = t2.toFixed(2);
    fld.nr.textContent = (y2 - y1).toFixed(2);
    fld.nm.textContent = m.toFixed(2);
    if (lastM !== null && Math.abs(m - lastM) > 1e-9) {
      fld.nm.classList.remove('pop');
      void fld.nm.offsetWidth;                     /* restart the animation */
      fld.nm.classList.add('pop');
    }
    lastM = m;
  }

  var s = slider(u.ctl, 'Second point <i>t</i>', 0.2, 6, 0.05, t2,
    function (v) { return v.toFixed(2) + ' s'; },
    function (v) { t2 = v; show(true); draw(); });
  node._start = function () { show(false); };
  node._stop = function () {
    timers.forEach(clearTimeout); timers = [];
  };
  node._draw = draw;
  draw(); show(false);
};

/* --- 2. average over N sections, with the arithmetic shown --- */
W.sections = function (node, d) {
  var u = build(node);
  u.cv.parentNode.parentNode.classList.add('isplit');

  var side = el('div', 'icalc');
  u.cv.parentNode.parentNode.insertBefore(side, u.ctl);

  var ax = new Axes(u.cv, { w: 640, h: 420, padl: 66, xmin: 0, xmax: 6.35, ymin: -2, ymax: 36 });
  var out = readout(u.ctl);
  var n = parseInt(d.start || 1, 10), focus = 0;

  function draw() {
    ax.clear();
    ax.frame({
      grid: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [0, 8, 16, 24, 32],
      xlabel: 'time (s)', ylabel: 'displacement (m)'
    });
    ax.fn(D, { from: 0, to: 6, color: INK, width: 2.2 });

    if (focus >= n) focus = n - 1;
    var vals = [], i;
    for (i = 0; i < n; i++) {
      var a = 6 * i / n, b = 6 * (i + 1) / n;
      var m = (D(b) - D(a)) / (b - a);
      vals.push(m);
      var on = (i === focus);
      /* Every chord is drawn in full colour, not a faded one: against the
         white curve underneath, a translucent red read as if it were behind.
         The chord being averaged is told apart by weight and by its rise and
         run, which is what the panel beside it is talking about anyway. */
      ax.poly([[a, D(a)], [b, D(b)]], { color: ACC, width: on ? 4.2 : 2.6 });
      if (on) {
        ax.poly([[a, D(a)], [b, D(a)]], { color: ACC, width: 1.5, dash: [4, 3] });
        ax.poly([[b, D(a)], [b, D(b)]], { color: ACC, width: 1.5, dash: [4, 3] });
      }
      ax.dots([[a, D(a)], [b, D(b)]], { color: ACC, r: on ? 5 : 3.4 });
    }

    // arithmetic panel
    var a0 = 6 * focus / n, b0 = 6 * (focus + 1) / n;
    var html = '<div class="icalc-h">' + n + (n === 1 ? ' section' : ' sections') +
      ' &nbsp;→&nbsp; ' + n + (n === 1 ? ' calculation' : ' calculations') + '</div>';
    html += '<div class="icalc-work">' +
      '<div class="icalc-t">Section ' + (focus + 1) + '&nbsp; (' + a0.toFixed(2) + ' → ' + b0.toFixed(2) + ' s)</div>' +
      '<div class="icalc-eq">v = <span class="fr"><span>Δd</span><span class="dn">Δt</span></span>' +
      ' = <span class="fr"><span>' + D(b0).toFixed(2) + ' − ' + D(a0).toFixed(2) + '</span>' +
      '<span class="dn">' + b0.toFixed(2) + ' − ' + a0.toFixed(2) + '</span></span></div>' +
      '<div class="icalc-eq" style="margin-top:.3em">= <span class="fr"><span>' +
      (D(b0) - D(a0)).toFixed(2) + '</span><span class="dn">' + (b0 - a0).toFixed(2) + '</span></span>' +
      ' = <b>' + vals[focus].toFixed(2) + '</b> m/s</div></div>';
    html += '<div class="icalc-grid">';
    for (i = 0; i < n; i++) {
      html += '<button class="icalc-chip' + (i === focus ? ' on' : '') + '" data-i="' + i + '">' +
        '<span class="k">' + (i + 1) + '</span>' + vals[i].toFixed(1) + '</button>';
    }
    html += '</div>';
    side.innerHTML = html;
    Array.prototype.forEach.call(side.querySelectorAll('.icalc-chip'), function (btn) {
      btn.addEventListener('click', function () { focus = parseInt(btn.getAttribute('data-i'), 10); draw(); });
    });

    out.innerHTML = n === 1
      ? 'One average over the whole trip = <b class="r">' + vals[0].toFixed(2) + ' m/s</b>' +
        '<span class="hint">true, but it tells you nothing about the trip — the object went out and came back</span>'
      : 'Range across the ' + n + ' sections: <b>' + Math.min.apply(null, vals).toFixed(2) + '</b> to <b>' +
        Math.max.apply(null, vals).toFixed(2) + '</b> m/s' +
        '<span class="hint">more sections → shorter intervals → each average is closer to the instantaneous velocity</span>';
  }

  var presets = el('div', 'iseg');
  [1, 2, 3, 4, 5, 6].forEach(function (k) {
    var btn = el('button', 'iseg-b' + (k === n ? ' on' : ''),
      k + (k === 1 ? ' section' : ' sections'));
    btn.addEventListener('click', function () {
      n = k;
      Array.prototype.forEach.call(presets.children, function (x) { x.classList.toggle('on', x === btn); });
      draw();
    });
    presets.appendChild(btn);
  });
  presets.firstChild.setAttribute('data-reset', '1');      /* after the sizing pass it opens on one section */
  u.ctl.appendChild(presets);

  node._draw = draw;
  draw();
};

/* --- 3. secant → tangent (A and B closing in) --- */
W.tangent = function (node) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 700, h: 330, xmin: 0, xmax: 6.4, ymin: -2, ymax: 36 });
  var out = readout(u.ctl);
  var h = 2.4, t0 = 1.6, playing = false, raf;
  function draw() {
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [0, 8, 16, 24, 32], xlabel: 'time (s)', ylabel: 'displacement (m)' });
    ax.fn(D, { from: 0, to: 6, color: INK, width: 2 });
    var a = t0, b = t0 + h, m = (D(b) - D(a)) / (b - a);
    ax.fn(function (t) { return D(a) + m * (t - a); }, { from: Math.max(0, a - 1.6), to: Math.min(6.4, b + 1.6), color: BLUE, width: 2.2 });
    ax.dots([[a, D(a)], [b, D(b)]], { color: ACC, r: 4.6 });
    ax.text('A', a - 0.18, D(a) - 2.2, { color: ACC, size: 16 });
    ax.text('B', b + 0.08, D(b) - 2.2, { color: ACC, size: 16 });
    out.innerHTML = 'secant slope = <b>' + m.toFixed(2) + '</b> m/s &nbsp;·&nbsp; true instantaneous <i>v</i>(' +
      a.toFixed(1) + ') = <b>' + V(a).toFixed(2) + '</b> m/s' +
      '<span class="hint">as Δt → 0 the secant becomes the tangent</span>';
  }
  var s = slider(u.ctl, 'Gap between A and B (Δ<i>t</i>)', 0.05, 3.4, 0.05, h, function (v) { return v.toFixed(2) + ' s'; }, function (v) { h = Math.min(v, 6 - t0); if (h < v) s.quiet(h); draw(); });   /* B stays on the curve, which ends at 6 s */
  slider(u.ctl, 'Position of A', 0.2, 4.4, 0.05, t0, function (v) { return v.toFixed(2) + ' s'; }, function (v) { t0 = v; if (t0 + h > 6) { h = 6 - t0; s.quiet(h); } draw(); });
  var b = playBtn(u.ctl, '▶ Close the gap');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Close the gap';
    if (playing) { if (h < 0.1) { h = 3.4; s.set(h); } loop(); } else cancelAnimationFrame(raf);
  });
  function loop() {
    h = Math.max(0.05, h - 0.03);
    s.input.value = h; s.sync();
    if (h <= 0.05) { playing = false; b.textContent = '▶ Close the gap'; return; }
    raf = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; b.textContent = '▶ Close the gap'; cancelAnimationFrame(raf); };
  node._draw = draw;
  draw();
};

/* --- 4. tangent travelling along the curve, tracing the derivative --- */
W.tangentTravel = function (node) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 700, h: 380, xmin: 0, xmax: 6.4, ymin: -40, ymax: 36 });
  var out = readout(u.ctl);
  var t = 0.3, playing = true, raf, trace = [], showD = true;
  function draw() {
    ax.clear();
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [-36, -24, -12, 0, 12, 24, 36], xlabel: 'time (s)', ylabel: 'value' });
    ax.fn(D, { from: 0, to: 6, color: INK, width: 2.2 });
    var m = V(t);
    ax.fn(function (x) { return D(t) + m * (x - t); }, { from: Math.max(0, t - 1.1), to: Math.min(6.4, t + 1.1), color: ACC, width: 2.6 });
    ax.dots([[t, D(t)]], { color: ACC, r: 5 });
    if (showD) {
      ax.poly(trace, { color: BLUE, width: 2.4 });
      ax.dots([[t, m]], { color: BLUE, r: 4.5 });
    }
    ax.text('d(t) = −t³ + 6t²', 0.25, 34, { color: INK, size: 16 });
    if (showD) ax.text('v(t) = slope of the tangent', 0.25, -33, { color: BLUE, size: 16 });
    out.innerHTML = '<i>t</i> = <b>' + t.toFixed(2) + ' s</b> &nbsp;·&nbsp; tangent slope = <b>' + m.toFixed(2) +
      '</b> m/s <span class="hint">the blue curve is built from the slope at every point — that is the derivative</span>';
  }
  var s = slider(u.ctl, 'Time', 0, 6, 0.02, t, function (v) { return v.toFixed(2) + ' s'; }, function (v) {
    t = v; trace = []; for (var x = 0; x <= t; x += 0.04) trace.push([x, V(x)]); draw();
  });
  var b = playBtn(u.ctl, '❚❚ Pause');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Play';
    if (playing) loop(); else cancelAnimationFrame(raf);
  });
  function loop() {
    t += 0.02; if (t > 6) { t = 0; trace = []; }
    trace.push([t, V(t)]);
    s.input.value = t; draw();
    raf = requestAnimationFrame(loop);
  }
  node._start = function () { if (!playing) return; cancelAnimationFrame(raf); loop(); };
  node._stop = function () { cancelAnimationFrame(raf); };
  node._draw = draw;
  draw();
};

/* --- 5. power rule: c·tⁿ and its derivative / integral --- */
W.powerRule = function (node, d) {
  var mode = d.mode || 'diff';
  var u = build(node);
  var ax = new Axes(u.cv, { w: 660, h: 230, xmin: 0, xmax: 5.2, ymin: -5, ymax: 60 });
  var out = readout(u.ctl);
  var c = 1, n = 2, b0 = 0;
  function draw() {
    var f = function (t) { return c * Math.pow(t, n); };
    /* Integrating leaves a constant the maths cannot recover: b_o is the value
       the quantity already had at t = 0, and it has to come from the experiment.
       Here it is a slider, so you can see it slide the whole curve up and down
       without changing its shape at all. */
    var g = mode === 'diff'
      ? function (t) { return n * c * Math.pow(t, n - 1); }
      : function (t) { return c * Math.pow(t, n + 1) / (n + 1) + b0; };
    var lo = 0, hi = 1;
    for (var t = 0; t <= 5; t += 0.1) {
      lo = Math.min(lo, f(t), g(t)); hi = Math.max(hi, f(t), g(t));
    }
    hi = Math.min(hi, 400); ax.setRange(0, 5.2, lo - Math.abs(hi) * .06, hi * 1.12);
    ax.clear();
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5], yticks: ticks(ax.ymin, ax.ymax, 5), xlabel: 'time (s)', ylabel: 'value', yfmt: function (v) { return v.toFixed(0); } });
    ax.fn(f, { from: 0, to: 5, color: INK, width: 2.4 });
    ax.fn(g, { from: 0, to: 5, color: mode === 'diff' ? ACC : GRN, width: 2.4 });
    ax.text('c t ' + sup(n), 0.15, ax.ymax * 0.93, { color: INK, size: 13 });
    out.innerHTML = mode === 'diff'
      ? '<b class="k">' + fmtTerm(c, n) + '</b> &nbsp;⟶&nbsp; <b class="r">' + fmtTerm(c * n, n - 1) + '</b>' +
        '<span class="hint">multiply by n, then subtract 1 from the exponent</span>'
      : '<b class="k">' + fmtTerm(c, n) + '</b> &nbsp;⟶&nbsp; <b class="g">' + fmtTerm(c / (n + 1), n + 1) +
        ' + ' + (b0 === 0 ? 'b<sub>o</sub>' : pnum(b0)) + '</b>' +
        '<span class="hint">add 1 to the exponent, divide by n + 1, then add the initial value b<sub>o</sub> — ' +
        'integration cannot tell you where the quantity started, so that has to be measured</span>';
  }
  slider(u.ctl, 'coefficient <i>c</i>', -6, 6, 0.5, c, function (v) { return v; }, function (v) { c = v; draw(); });
  slider(u.ctl, 'exponent <i>n</i>', 0, 4, 1, n, function (v) { return v; }, function (v) { n = v; draw(); });
  if (mode === 'int') {
    slider(u.ctl, 'initial value <i>b</i><sub>o</sub>', -20, 20, 1, b0,
      function (v) { return v; }, function (v) { b0 = v; draw(); });
  }
  node._draw = draw;
  draw();
};
function sup(n) { var m = { '-1': '⁻¹', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵' }; return m[String(n)] || ('^' + n); }
function fmtTerm(c, n) {
  var cs = (Math.round(c * 100) / 100);
  if (n === 0) return String(cs).replace('-', '\u2212');
  var mag = Math.abs(cs), sign = cs < 0 ? '\u2212' : '';
  var lead = Math.abs(mag - 1) < 1e-9 ? '' : String(mag);   /* 1t\u00b2 reads badly */
  return sign + lead + 't' + (n === 1 ? '' : sup(n));
}
function ticks(lo, hi, k) {
  var out = [], step = (hi - lo) / k, i;
  var mag = Math.pow(10, Math.floor(Math.log(step) / Math.LN10));
  step = Math.ceil(step / mag) * mag;
  var start = Math.ceil(lo / step) * step;
  for (i = start; i <= hi; i += step) out.push(Math.round(i * 1000) / 1000);
  return out;
}

/* --- 6. finite difference on real data --- */
W.finiteDiff = function (node, d) {
  var withTable = d && d.table === '1';
  var u = build(node);
  var side = null, rows = [];
  if (withTable) {
    u.cv.parentNode.parentNode.classList.add('isplit', 'ifd');
    side = el('div', 'icalc');
    u.cv.parentNode.parentNode.insertBefore(side, u.ctl);
    var tbl = el('table'); tbl.className = 'grow-tab';
    var th = el('thead');
    th.innerHTML = '<tr><th>Time (s)</th><th>Velocity (m/s)</th><th>Δ Time</th><th>Δ Velocity</th><th>Acceleration</th></tr>';
    var tb = el('tbody');
    tbl.appendChild(th); tbl.appendChild(tb); side.appendChild(tbl);
    TS.forEach(function (t, k) {
      var tr = el('tr');
      if (k === 0) {
        tr.innerHTML = '<td>0.0</td><td>0.00</td><td>—</td><td>—</td><td>—</td>';
      } else {
        var dv = VS[k] - VS[k - 1];
        tr.innerHTML = '<td>' + t.toFixed(1) + '</td><td>' + VS[k].toFixed(2) + '</td>' +
          '<td>0.2</td><td>' + (dv < 0 ? '−' : '') + Math.abs(dv).toFixed(2) + '</td>' +
          '<td><b>' + (dv / 0.2 < 0 ? '−' : '') + Math.abs(dv / 0.2).toFixed(2) + '</b></td>';
      }
      tb.appendChild(tr); rows.push(tr);
    });
  }

  var ax = new Axes(u.cv, {
    w: withTable ? 560 : 620, h: withTable ? 282 : 298,
    xmin: -0.05, xmax: 2.15, ymin: -22, ymax: 22
  });
  var out = readout(u.ctl);
  var i = 1, playing = false, raf;
  var ACCEL = TS.map(function (t, k) { return k === 0 ? null : [t, (VS[k] - VS[k - 1]) / 0.2]; });

  function draw() {
    ax.clear();
    ax.frame({
      grid: true, zero: true, xticks: [0, .4, .8, 1.2, 1.6, 2], yticks: [-20, -10, 0, 10, 20],
      xlabel: 'Time (s)', ylabel: withTable ? 'v (m/s) · a (m/s²)' : 'velocity (m/s) · acceleration (m/s²)',
      ysize: withTable ? 13 : null, xfmt: function (v) { return v.toFixed(1); }
    });
    ax.poly(TS.map(function (t, k) { return [t, VS[k]]; }), { color: MUT, width: 2 });
    ax.dots(TS.map(function (t, k) { return [t, VS[k]]; }), { color: MUT, r: 3.4 });
    ax.poly(ACCEL.slice(0, i + 1).filter(Boolean), { color: BLUE, width: 2.4 });
    ax.dots(ACCEL.slice(0, i + 1).filter(Boolean), { color: BLUE, r: 3.8 });
    ax.poly([[TS[i - 1], VS[i - 1]], [TS[i], VS[i]]], { color: ACC, width: 3.4 });
    ax.dots([[TS[i - 1], VS[i - 1]], [TS[i], VS[i]]], { color: ACC, r: 4.6 });
    ax.dots([ACCEL[i]], { color: ACC, r: 5.2 });

    if (withTable) {
      rows.forEach(function (tr, k) {
        tr.classList.toggle('off', k > i);
        tr.classList.toggle('now', k === i);
      });
    }
    var dv = VS[i] - VS[i - 1];
    out.innerHTML = '<span class="live-eq">a = <span class="fr"><span>Δv</span><span class="dn">Δt</span></span>' +
      ' = <span class="fr"><span>' + VS[i].toFixed(2) + ' − ' + VS[i - 1].toFixed(2) + '</span>' +
      '<span class="dn">' + TS[i].toFixed(1) + ' − ' + TS[i - 1].toFixed(1) + '</span></span>' +
      ' = <b class="r">' + (dv / 0.2).toFixed(2) + '</b> m/s²</span>' +
      '<span class="hint">grey = the measured velocity · blue = the acceleration, built one interval at a time' +
      (withTable ? ' — the table fills in as it goes' : '') + '</span>';
  }

  var s = slider(u.ctl, 'Interval', 1, 10, 1, i,
    function (v) { return TS[v - 1].toFixed(1) + '→' + TS[v].toFixed(1) + ' s'; },
    function (v) { i = v; draw(); },
    { scale: 6, tick: function (v) { return TS[Math.round(v) - 1].toFixed(1); } });
  var b = playBtn(u.ctl, '▶ Step through');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Step through';
    if (playing) { if (i >= 10) { i = 1; s.set(1); } tick(); } else clearTimeout(raf);
  });
  function tick() {
    if (i >= 10) { playing = false; b.textContent = '↻ Replay'; return; }
    i++; s.set(i); raf = setTimeout(tick, 700);
  }
  node._stop = function () { playing = false; clearTimeout(raf); b.textContent = '▶ Step through'; };
  node._draw = draw;
  draw();
};

/* --- 7. cumulative sum: constant acceleration → velocity --- */
W.cumulative = function (node) {
  var u = build(node);
  var ax1 = new Axes(u.cv, { w: 760, h: 420, xmin: 0, xmax: 10.4, ymin: 0, ymax: 25 });
  var out = readout(u.ctl);
  var k = 3, playing = false, raf, a = 2;
  function draw() {
    var c = ax1.c;
    ax1.clear();
    // top panel: acceleration (drawn in the upper third)
    ax1.setRange(0, 10.4, 0, 2.6); ax1.pt = 12; ax1.pb = 222;
    ax1.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 1, 2], ylabel: 'accel' });
    for (var i = 0; i < 10; i++) {
      ax1.rect(i, 0, i + 1, a, { fill: i < k ? FILL2 : FILL0, stroke: i < k ? BLUE : SOFT, dash: [3, 3] });
      if (i < k) ax1.text(String(a), i + 0.5, a / 2, { align: 'center', color: INK, size: 16 });
    }
    ax1.fn(function () { return a; }, { from: 0, to: 10, color: ACC, width: 2.6 });
    // bottom panel: velocity
    ax1.setRange(0, 10.4, 0, 25); ax1.pt = 186; ax1.pb = 46;
    ax1.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 5, 10, 15, 20, 25], xlabel: 'time (s)', ylabel: 'velocity' });
    var pts = [[0, 0]];
    for (var j = 1; j <= k; j++) pts.push([j, a * j]);
    ax1.poly(pts, { color: ACC, width: 2.6 });
    ax1.dots(pts, { color: ACC, r: 4 });
    ax1.pt = 12; ax1.pb = 222;
    var terms = [], run = 0, s2 = [];
    for (var q = 0; q < k; q++) { run += a; terms.push(a); s2.push(run); }
    out.innerHTML = k === 0 ? 'add rectangles one at a time…' :
      '<span class="a">' + terms.join(' + ') + '</span> &nbsp;→&nbsp; <b>' + s2.join(', ') + '</b>' +
      '<span class="hint">velocity at any time is the cumulative sum of the acceleration up to that time</span>';
  }
  var s = slider(u.ctl, 'Seconds accumulated', 0, 10, 1, k, function (v) { return v + ' s'; }, function (v) { k = v; draw(); });
  slider(u.ctl, 'acceleration (m/s²)', 0.5, 3, 0.5, a, function (v) { return v.toFixed(1); }, function (v) { a = v; draw(); });
  var b = playBtn(u.ctl, '▶ Accumulate');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Accumulate';
    if (playing) { if (k >= 10) { k = 0; s.set(0); } tick(); } else clearTimeout(raf);
  });
  function tick() {
    if (k >= 10) { playing = false; b.textContent = '↻ Replay'; return; }
    k++; s.set(k); raf = setTimeout(tick, 500);
  }
  node._stop = function () { playing = false; clearTimeout(raf); b.textContent = '▶ Accumulate'; };
  node._draw = draw;
  draw();
};

/* the same running total one step further: velocity times time gives displacement. The velocity is
   v = 2t, so each strip, as high as the velocity at its end, takes a little too much. */
W.cumVel = function (node) {
  var u = build(node), ax = new Axes(u.cv, { w: 760, h: 470, xmin: 0, xmax: 10.4, ymin: 0, ymax: 25 }), out = readout(u.ctl), k = 4, playing = false, timer;
  function draw() {
    var i, run = 0, T = [], R = [], pts = [[0, 0]]; ax.clear();
    ax.setRange(0, 10.4, 0, 22); ax.pt = 14; ax.pb = 246;
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 5, 10, 15, 20], ylabel: 'velocity (m/s)' });
    for (i = 0; i < 10; i++) {
      ax.rect(i, 0, i + 1, 2 * (i + 1), { fill: i < k ? FILL2 : FILL0, stroke: i < k ? BLUE : SOFT, dash: [3, 3] });
      if (i < k) { ax.c.save(); ax.c.fillStyle = ACC; ax.c.globalAlpha = .55; ax.c.beginPath(); ax.c.moveTo(ax.X(i), ax.Y(2 * i)); ax.c.lineTo(ax.X(i), ax.Y(2 * i + 2)); ax.c.lineTo(ax.X(i + 1), ax.Y(2 * i + 2)); ax.c.closePath(); ax.c.fill(); ax.c.restore(); ax.text(String(2 * (i + 1)), i + 0.5, 2 * i + 3.3, { align: 'center', color: INK, size: 16, weight: '700' }); }
    }
    ax.fn(function (t) { return 2 * t; }, { from: 0, to: 10, color: INK, width: 3 });
    ax.setRange(0, 10.4, 0, 120); ax.pt = 256; ax.pb = 46;
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 40, 80, 120], xlabel: 'time (s)', ylabel: 'displacement (m)' });
    for (i = 1; i <= k; i++) { run += 2 * i; T.push(2 * i); R.push(run); pts.push([i, run]); }
    ax.poly(pts, { color: BLUE, width: 3 }); ax.dots(pts, { color: BLUE, r: 5 });
    ax.pt = 14; ax.pb = 246;
    out.innerHTML = k === 0 ? 'add the strips one at a time…' : '<span class="a">' + T.join(' + ') + '</span> &nbsp;=&nbsp; <b>' + run + ' m</b>' +
      '<span class="hint">each strip is velocity × 1 s. <b class="r">Orange</b>: the part of the strips above the line, ' + k + ' m too much so far</span>';
  }
  var s1 = slider(u.ctl, 'Seconds accumulated', 0, 10, 1, k, function (v) { return v + ' s'; }, function (v) { k = v; draw(); });
  var b = playBtn(u.ctl, '▶ Accumulate');
  b.addEventListener('click', function () { playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Accumulate'; if (playing) { if (k >= 10) s1.set(0); tick(); } else clearTimeout(timer); });
  function tick() { if (k >= 10) { playing = false; b.textContent = '↻ Replay'; return; } s1.set(k + 1); timer = setTimeout(tick, 700); }
  node._stop = function () { playing = false; clearTimeout(timer); b.textContent = '▶ Accumulate'; };
  node._draw = draw; draw();
};

/* --- 8. Riemann sum convergence --- */
W.riemann = function (node, d) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 830, h: 370, xmin: 0, xmax: 8.6, ymin: 0, ymax: 3.2, padl: 56 });
  var out = readout(u.ctl);
  /* data-rule picks the starting rule, data-rules="0" takes the choice away
     (the first Riemann slide only wants plain lower rectangles), and
     data-slow slows the shrink so the rectangles can be watched. */
  var n = parseInt(d.start || 8, 10), rule = d.rule || 'mid', playing = false, raf;
  var STEP = parseFloat(d.slow || 1);
  var acc = 0;
  var TRUE = (function () { var s = 0, N = 20000, h = 8.6 / N; for (var i = 0; i < N; i++) s += bimodal((i + .5) * h) * h; return s; })();
  function draw() {
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8], yticks: [0, 1, 2, 3], xlabel: 'Time (s)', ylabel: 'Acceleration (m/s²)' });
    var w = 8.6 / n, est = 0, i;
    for (i = 0; i < n; i++) {
      var x0 = i * w, x1 = x0 + w, h;
      if (rule === 'left') h = bimodal(x0);
      else if (rule === 'lower') { h = Infinity; for (var q = 0; q <= 24; q++) h = Math.min(h, bimodal(x0 + w * q / 24)); }
      else if (rule === 'right') h = bimodal(x1);
      else if (rule === 'trap') h = (bimodal(x0) + bimodal(x1)) / 2;
      else h = bimodal(x0 + w / 2);
      est += h * w;
      if (rule === 'trap') {
        var c = ax.c; c.save(); c.fillStyle = FILL; c.strokeStyle = SOFT; c.lineWidth = 1;
        c.beginPath(); c.moveTo(ax.X(x0), ax.Y(0)); c.lineTo(ax.X(x0), ax.Y(bimodal(x0)));
        c.lineTo(ax.X(x1), ax.Y(bimodal(x1))); c.lineTo(ax.X(x1), ax.Y(0)); c.closePath();
        c.fill(); c.stroke(); c.restore();
      } else {
        ax.rect(x0, 0, x1, h, { fill: FILL, stroke: SOFT });
      }
    }
    ax.fn(bimodal, { from: 0, to: 8.6, color: INK, width: 2.2 });
    var err = (est - TRUE) / TRUE * 100;
    out.innerHTML = n + ' rectangles → estimate <b>' + est.toFixed(3) + '</b> &nbsp;·&nbsp; true area <b>' + TRUE.toFixed(3) + '</b>' +
      ' &nbsp;·&nbsp; error <b class="' + (Math.abs(err) < 0.5 ? 'g' : 'r') + '">' + (err >= 0 ? '+' : '') + err.toFixed(2) + '%</b>' +
      '<span class="hint">thinner rectangles → less error; in the limit this is the integral</span>';
  }
  var s = slider(u.ctl, 'Number of rectangles', 2, 160, 1, n, function (v) { return v; },
    function (v) { n = v; draw(); }, { scale: 5, tick: function (v) { return v.toFixed(0); } });
  if (d.rules !== '0') {
    var seg = el('div', 'iseg');
    [['left', 'Lower'], ['right', 'Upper'], ['mid', 'Middle'], ['trap', 'Trapezoid']].forEach(function (p) {
      var b = el('button', 'iseg-b' + (p[0] === rule ? ' on' : ''), p[1]);
      b.addEventListener('click', function () {
        rule = p[0];
        Array.prototype.forEach.call(seg.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on'); draw();
      });
      seg.appendChild(b);
    });
    u.ctl.appendChild(seg);
  }
  /* data-play="0": some slides want the slider and nothing else. */
  var pb = d.play === '0' ? null : playBtn(u.ctl, '▶ Shrink the base');
  if (pb) pb.addEventListener('click', function () {
    playing = !playing; pb.textContent = playing ? '❚❚ Pause' : '▶ Shrink the base';
    if (playing) { if (n > 150) { n = 2; s.set(2); } loop(); } else cancelAnimationFrame(raf);
  });
  function loop() {
    acc += STEP;
    if (acc >= 1) { n = Math.min(160, n + Math.floor(acc)); acc -= Math.floor(acc); s.set(n); }
    if (n >= 160) { playing = false; if (pb) pb.textContent = '↻ Replay'; return; }
    raf = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(raf); if (pb) pb.textContent = '▶ Shrink the base'; };
  node._draw = draw;
  draw();
};


/* --- 8b. squeezing the area between a lower and an upper sum ---

   The point these three slides are making is not "rectangles approximate an
   area". It is that a Riemann sum gives you a number you can TRUST: build the
   rectangles so they all fit UNDER the curve and you have a floor; build them
   so they all poke OVER it and you have a ceiling. The true area is somewhere
   between, always, and the only question worth asking is how few rectangles
   it takes before that gap is small enough to stop.

   So the figure shows both sums at once — the solid block is the lower sum,
   the paler band on top is what the upper sum adds — and beside it a second
   panel plots the two bounds against the number of rectangles, pinching in on
   the true area. Pick a tolerance and it marks the n where the gap closes.  */
W.bracket = function (node, d) {
  var u = build(node);
  var wide = d.conv !== '0';
  var TALL = wide && !!window.DECK_PORTRAIT;
  var W0 = TALL ? 1000 : wide ? 1300 : 640, H0 = TALL ? 620 : wide ? 440 : 400;
  var ax = new Axes(u.cv, { w: W0, h: H0, xmin: 0, xmax: 8.6, ymin: 0, ymax: 3.25, padl: 56 });
  var out = readout(u.ctl);
  var NMAX = 200;
  var n = Math.max(2, Math.min(NMAX, parseInt(d.start || 6, 10)));
  var tol = d.tol ? parseFloat(d.tol) : 10;     /* per cent of the true area */
  var showTol = wide && d.tolpick !== '0';

  var TRUE = (function () {
    var s = 0, N = 40000, h = 8.6 / N, i;
    for (i = 0; i < N; i++) s += bimodal((i + 0.5) * h) * h;
    return s;
  })();

  /* lowest and highest the curve gets inside one rectangle's base */
  function span(x0, x1) {
    var lo = Infinity, hi = -Infinity, k, y;
    for (k = 0; k <= 24; k++) {
      y = bimodal(x0 + (x1 - x0) * k / 24);
      if (y < lo) lo = y;
      if (y > hi) hi = y;
    }
    return [lo, hi];
  }
  function sums(m) {
    var w = 8.6 / m, L = 0, U = 0, i, sp;
    for (i = 0; i < m; i++) {
      sp = span(i * w, (i + 1) * w);
      L += sp[0] * w; U += sp[1] * w;
    }
    return [L, U];
  }
  /* the fewest rectangles whose bracket is inside the tolerance */
  function needed(pc) {
    var m, g;
    for (m = 1; m <= NMAX; m++) {
      g = sums(m); if ((g[1] - g[0]) / TRUE * 100 <= pc) return m;
    }
    return null;
  }

  var CURVE = [];                                  /* cached convergence data */
  (function () { var m; for (m = 1; m <= NMAX; m++) CURVE.push(sums(m)); })();

  function draw() {
    var g = CURVE[n - 1], L = g[0], U = g[1], w = 8.6 / n, i, sp;
    ax.clear();

    /* ---------- left: the rectangles ---------- */
    ax.pl = 56; ax.pr = wide && !TALL ? W0 - 498 : 18;
    if (TALL) { ax.pt = 16; ax.pb = 354; }
    ax.setRange(0, 8.6, 0, 3.25);
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8], yticks: [0, 1, 2, 3],
               xlabel: 'Time (s)', ylabel: 'Acceleration (m/s²)', under: TALL });
    for (i = 0; i < n; i++) {
      sp = span(i * w, (i + 1) * w);
      /* the overhang first, then the block that is certainly under the curve */
      ax.rect(i * w, sp[0], (i + 1) * w, sp[1], { fill: ACCFILL, stroke: MUTED_ACC });
      ax.rect(i * w, 0, (i + 1) * w, sp[0], { fill: FILL2, stroke: SOFT });
    }
    ax.fn(bimodal, { from: 0, to: 8.6, color: INK, width: 2.4 });
    ax.text('every rectangle fits under the curve', 0.25, 3.08,
            { color: BLUE, size: 13, weight: '700' });
    ax.text('…and this much is the overshoot', 0.25, TALL ? 2.8 : 2.86,
            { color: ACC, size: 13, weight: '700' });

    /* ---------- right: the two bounds closing in ---------- */
    if (wide) {
      var need = showTol ? needed(tol) : null;
      ax.pl = TALL ? 70 : 590; ax.pr = 26;
      if (TALL) { ax.pt = 330; ax.pb = 46; }
      var YLO = 0, YHI = CURVE[2][1] * 1.06;      /* the n = 3 ceiling is the top of the picture */
      ax.setRange(0, NMAX, YLO, YHI);
      ax.frame({ grid: true, xticks: [2, 50, 100, 150, 200],
                 yticks: ticks(YLO, YHI, 4),
                 xlabel: 'number of rectangles', ylabel: 'estimated area',
                 ylabelx: TALL ? null : ax.pl - 66,
                 xfmt: function (v) { return v.toFixed(0); },
                 yfmt: function (v) { return v.toFixed(1); } });
      /* the band of everything the sum has not ruled out yet. Clipped to the
         panel: at one or two rectangles the ceiling is far off the top of any
         sensible scale, and letting that run would squash everything else. */
      var c = ax.c;
      c.save();
      c.beginPath();
      c.rect(ax.pl, ax.pt, ax.W - ax.pr - ax.pl, ax.H - ax.pb - ax.pt);
      c.clip();
      c.fillStyle = ACCFILL; c.beginPath();
      CURVE.forEach(function (p, k) {
        var X = ax.X(k + 1), Y = ax.Y(p[1]);
        if (!k) c.moveTo(X, Y); else c.lineTo(X, Y);
      });
      for (i = CURVE.length - 1; i >= 0; i--) c.lineTo(ax.X(i + 1), ax.Y(CURVE[i][0]));
      c.closePath(); c.fill();
      ax.poly([[0, TRUE], [NMAX, TRUE]], { color: GRN, width: 2, dash: [6, 4] });
      ax.poly(CURVE.map(function (p, k) { return [k + 1, p[1]]; }), { color: ACC, width: 2.2 });
      ax.poly(CURVE.map(function (p, k) { return [k + 1, p[0]]; }), { color: BLUE, width: 2.2 });
      ax.poly([[n, Math.max(L, YLO)], [n, Math.min(U, YHI)]], { color: INK, width: 1.6, dash: [3, 3] });
      if (U <= YHI) ax.dots([[n, U]], { color: ACC, r: 4.6 });
      ax.dots([[n, L]], { color: BLUE, r: 4.6 });
      if (need) {
        ax.poly([[need, YLO], [need, YHI]], { color: ORG, width: 1.6, dash: [5, 4] });
      }
      c.restore();
      ax.text('true area ' + TRUE.toFixed(2), NMAX - 1, TRUE + YHI * 0.045,
              { color: GRN, size: 13, align: 'right' });
      if (need) {
        ax.text(need + ' rectangles', Math.min(need + 4, NMAX - 62), YHI * 0.93,
                { color: ORG, size: 13 });
      }
    }
    ax.pl = 56; ax.pr = wide && !TALL ? W0 - 560 : 18;

    var gap = U - L, pc = gap / TRUE * 100;
    out.innerHTML =
      n + ' rectangle' + (n === 1 ? '' : 's') +
      ' &nbsp;·&nbsp; lower <b class="b">' + L.toFixed(3) + '</b>' +
      ' &nbsp;≤&nbsp; true area <b class="g">' + TRUE.toFixed(3) + '</b>' +
      ' &nbsp;≤&nbsp; upper <b class="r">' + U.toFixed(3) + '</b>' +
      ' &nbsp;·&nbsp; the answer is pinned to <b>' + gap.toFixed(3) + '</b> (' + pc.toFixed(1) + '%)' +
      '<span class="hint">the true area is never outside the bracket — more rectangles only ' +
      'narrow it' + (showTol ? ', and the marker shows how few it takes to get inside ' + tol + '%' : '') +
      '</span>';
  }

  var s = slider(u.ctl, 'Number of rectangles', 2, NMAX, 1, Math.max(2, n),
    function (v) { return v; }, function (v) { n = v; draw(); },
    { scale: 5, tick: function (v) { return v.toFixed(0); } });

  if (wide && showTol) {
    var row = el('div', 'icalc-chips');
    [20, 10, 5].forEach(function (pc) {
      var b = el('button', 'icalc-chip' + (pc === tol ? ' on' : ''), 'within ' + pc + '%');
      b.addEventListener('click', function () {
        tol = pc;
        Array.prototype.forEach.call(row.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var m = needed(pc);
        if (m) s.set(m); else draw();
      });
      row.appendChild(b);
    });
    u.ctl.appendChild(row);
  }
  node._draw = draw;
  draw();
};

/* --- 9. integral sum on real data --- */
W.integralSum = function (node) {
  var u = build(node);
  /* the table grows with the plot, a row at a time, so the arithmetic and the
     curve are never out of step */
  u.cv.parentNode.parentNode.classList.add('iseries');
  var side = el('div', 'iseries-tab');
  var tbl = el('table'), thead = el('thead'), tb = el('tbody');
  thead.innerHTML = '<tr><th>Time (s)</th><th>v × Δt (m)</th><th>Position (m)</th></tr>';
  tbl.appendChild(thead); tbl.appendChild(tb); side.appendChild(tbl);
  u.cv.parentNode.parentNode.insertBefore(side, u.ctl);

  var ax = new Axes(u.cv, { w: 900, h: 500, padl: 74, xmin: -0.05, xmax: 2.15, ymin: 0, ymax: 10 });
  /* two stacked panels in one canvas: velocity on top, position underneath.
     They are drawn by moving the top and bottom padding, so the two bands must
     not overlap — [8, 210] and [265, 452] inside a 500-tall canvas. */
  var P_TOP = [8, 290], P_BOT = [265, 48];
  var out = readout(u.ctl);
  var i = 1, playing = false, raf, b0 = 0;
  var POS = (function () { var p = [0], s = 0, k; for (k = 1; k < VS.length; k++) { s += VS[k] * 0.2; p.push(s); } return p; })();
  var rows = TS.map(function (t, k) {
    var tr = el('tr');
    tr.innerHTML = '<td>' + t.toFixed(1) + '</td><td>' +
      (k === 0 ? '—' : (VS[k] * 0.2).toFixed(3)) + '</td><td class="pos"></td>';
    tb.appendChild(tr); return tr;
  });
  function draw() {
    ax.clear();
    ax.setRange(-0.05, 2.15, 0, 10); ax.pt = P_TOP[0]; ax.pb = P_TOP[1];
    ax.frame({ grid: true, xticks: [0, .4, .8, 1.2, 1.6, 2], yticks: [0, 5, 10], ylabel: 'velocity', xfmt: function (v) { return v.toFixed(1); } });
    for (var k = 1; k <= i; k++) ax.rect(TS[k] - 0.2, 0, TS[k], VS[k], { fill: FILL, stroke: SOFT, dash: [3, 3] });
    ax.poly(TS.map(function (t, k) { return [t, VS[k]]; }), { color: MUT, width: 2 });
    ax.dots(TS.map(function (t, k) { return [t, VS[k]]; }), { color: MUT, r: 3.2 });
    ax.rect(TS[i] - 0.2, 0, TS[i], VS[i], { fill: ACCFILL, stroke: ACC });
    ax.setRange(-0.05, 2.15, 0, Math.max(10, b0 + 10)); ax.pt = P_BOT[0]; ax.pb = P_BOT[1];
    ax.frame({ grid: true, xticks: [0, .4, .8, 1.2, 1.6, 2], yticks: ticks(0, Math.max(10, b0 + 10), 4), xlabel: 'Time (s)', ylabel: 'position (m)', xfmt: function (v) { return v.toFixed(1); } });
    var pts = POS.slice(0, i + 1).map(function (p, k) { return [TS[k], p + b0]; });
    ax.poly(pts, { color: GRN, width: 2.4 }); ax.dots(pts, { color: GRN, r: 3.8 });
    ax.pt = P_TOP[0]; ax.pb = P_TOP[1];
    rows.forEach(function (tr, k) {
      tr.classList.toggle('off', k > i);
      tr.classList.toggle('now', k === i);
      tr.querySelector('.pos').textContent = (POS[k] + b0).toFixed(3);
    });
    out.innerHTML = 'this strip = ' + VS[i].toFixed(2) + ' × 0.2 = <b class="r">' + (VS[i] * 0.2).toFixed(3) +
      ' m</b> &nbsp;·&nbsp; ' + (POS[i - 1] + b0).toFixed(3) + ' + ' + (VS[i] * 0.2).toFixed(3) +
      ' = <b class="g">' + (POS[i] + b0).toFixed(3) + ' m</b>' +
      '<span class="hint">multiply each height by Δt, then cumulatively sum — b<sub>o</sub> sets where the curve starts</span>';
  }
  var s = slider(u.ctl, 'Data point', 1, 10, 1, i, function (v) { return TS[v].toFixed(1) + ' s'; }, function (v) { i = v; draw(); });
  slider(u.ctl, 'initial position b<sub>o</sub>', 0, 10, 0.5, 0, function (v) { return v.toFixed(1) + ' m'; }, function (v) { b0 = v; draw(); });
  var b = playBtn(u.ctl, '▶ Integrate');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Integrate';
    if (playing) { if (i >= 10) { i = 1; s.set(1); } tick(); } else clearTimeout(raf);
  });
  function tick() {
    if (i >= 10) { playing = false; b.textContent = '↻ Replay'; return; }
    i++; s.set(i); raf = setTimeout(tick, 600);
  }
  node._stop = function () { playing = false; clearTimeout(raf); b.textContent = '▶ Integrate'; };
  node._draw = draw;
  draw();
};

/* --- 10. initial value constant --- */
W.initialValue = function (node) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 720, h: 360, xmin: 0, xmax: 10.4, ymin: 0, ymax: 42 });
  var out = readout(u.ctl);
  var b0 = 0;
  function draw() {
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 10, 20, 30, 40], xlabel: 'time (s)', ylabel: 'velocity (m/s)' });
    [[0, SOFT], [10, BLUE], [15, ORG]].forEach(function (p) {
      ax.fn(function (t) { return 2 * t + p[0]; }, { from: 0, to: 10, color: p[1], width: 1.8, dash: [5, 4] });
    });
    ax.fn(function (t) { return 2 * t + b0; }, { from: 0, to: 10, color: ACC, width: 3 });
    ax.dots([[0, b0]], { color: ACC, r: 5 });
    out.innerHTML = '<b>v(t) = 2t + ' + b0.toFixed(0) + '</b>' +
      '<span class="hint">the shape never changes — b<sub>o</sub> decides where the whole curve sits, and so changes every value on it</span>';
  }
  slider(u.ctl, 'initial velocity b<sub>o</sub>', 0, 20, 1, 0, function (v) { return v + ' m/s'; }, function (v) { b0 = v; draw(); });
  node._draw = draw;
  draw();
};

/* --- 11. area of a rectangle → velocity --- */
W.areaRect = function (node) {
  var u = build(node);
  /* the range leaves a strip under and to the right of the rectangle so the
     dimension brackets have somewhere to live inside the plot */
  var ax = new Axes(u.cv, { w: 820, h: 420, xmin: 0, xmax: 12.2, ymin: -0.5, ymax: 3.3 });
  var out = readout(u.ctl);
  var a = 2, T = 10;

  /* A dimension bracket, drawn the way it would be on a drawing: a line with a
     serif at each end and the measurement sitting on it. It grows with the
     rectangle, which is the point of the slide. */
  function dim(x1, y1, x2, y2, label, col) {
    var c = ax.c;
    var X1 = ax.X(x1), Y1 = ax.Y(y1), X2 = ax.X(x2), Y2 = ax.Y(y2);
    var vert = Math.abs(X2 - X1) < Math.abs(Y2 - Y1);
    var s2 = 6;                                   /* serif half-length */
    c.save();
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(X1, Y1); c.lineTo(X2, Y2); c.stroke();
    [[X1, Y1], [X2, Y2]].forEach(function (p2) {
      c.beginPath();
      if (vert) { c.moveTo(p2[0] - s2, p2[1]); c.lineTo(p2[0] + s2, p2[1]); }
      else { c.moveTo(p2[0], p2[1] - s2); c.lineTo(p2[0], p2[1] + s2); }
      c.stroke();
    });
    /* arrowheads pointing outward, so it reads as a measurement */
    [[X1, Y1, 1], [X2, Y2, -1]].forEach(function (p2) {
      var dx = vert ? 0 : p2[2] * 7, dy = vert ? p2[2] * 7 : 0;
      c.beginPath();
      c.moveTo(p2[0], p2[1]);
      c.lineTo(p2[0] + dx + (vert ? -3.6 : 0), p2[1] + dy + (vert ? 0 : -3.6));
      c.lineTo(p2[0] + dx + (vert ? 3.6 : 0), p2[1] + dy + (vert ? 0 : 3.6));
      c.closePath(); c.fill();
    });
    var mx = (X1 + X2) / 2, my = (Y1 + Y2) / 2;
    c.font = '700 15px ui-sans-serif,system-ui,sans-serif';
    var w2 = c.measureText(label).width;
    c.save();
    c.translate(mx, my);
    if (vert) c.rotate(-Math.PI / 2);
    c.fillStyle = PLATE; c.globalAlpha = .92;
    c.fillRect(-w2 / 2 - 5, -10, w2 + 10, 20);      /* clear the line behind the text */
    c.globalAlpha = 1; c.fillStyle = col;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(label, 0, 0);
    c.restore();
    c.restore();
  }

  function draw() {
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: [0, 1, 2, 3],
      xlabel: 'time (s)', ylabel: 'acceleration (m/s²)' });
    ax.poly([[0, 0], [12.2, 0]], { color: MUT, width: 1 });
    ax.rect(0, 0, T, a, { fill: FILL, stroke: BLUE, width: 1.6, dash: [4, 3] });
    ax.fn(function () { return a; }, { from: 0, to: T, color: ACC, width: 3 });

    /* w along the bottom, l up the right-hand edge — the same two letters as
       the rectangle in the text beside it */
    dim(0, -0.26, T, -0.26, 'w = ' + T.toFixed(1) + ' s', BLUE);
    dim(T + 0.55, 0, T + 0.55, a, 'l = ' + a.toFixed(1) + ' m/s²', ACC);

    ax.text('l × w', T / 2, a / 2 + 0.2, { align: 'center', size: 17, color: INK });
    ax.text('= ' + (a * T).toFixed(1) + ' m/s', T / 2, a / 2 - 0.22,
      { align: 'center', size: 17, color: INK });

    out.innerHTML = 'area = l × w = ' + a.toFixed(1) + ' × ' + T.toFixed(1) +
      ' = <b>' + (a * T).toFixed(1) + ' m/s</b>' +
      '<span class="hint">the area under an acceleration–time graph is a velocity — ' +
      'the height is an acceleration, the width is a time, and m/s² × s is m/s</span>';
  }
  slider(u.ctl, 'acceleration — the length <i>l</i>', 0.5, 3, 0.1, a,
    function (v) { return v.toFixed(1) + ' m/s²'; }, function (v) { a = v; draw(); },
    { scale: 6, tick: function (v) { return v.toFixed(1); } });
  slider(u.ctl, 'time — the width <i>w</i>', 1, 10, 0.5, T,
    function (v) { return v.toFixed(1) + ' s'; }, function (v) { T = v; draw(); },
    { scale: 6, tick: function (v) { return v.toFixed(0); } });
  node._draw = draw;
  draw();
};

/* --- what a tiny offset error costs you, twice integrated -------------------
   The trial was recorded lying still, so the resting reading IS the error: a
   few thousandths of a G that the sensor cannot tell from gravity. Integrate
   it twice and the constant becomes a parabola. This is the slide that makes
   that arithmetic concrete instead of a screenshot of a spreadsheet. --- */
W.drift = function (node) {
  var S = window.EPHE341_IMU;
  if (!S) { node.innerHTML = '<p class="small muted">Trial data not loaded.</p>'; return; }
  var u = build(node);
  u.cv.parentNode.parentNode.classList.add('isplit', 'iimu');
  var side = el('div', 'icalc');
  u.cv.parentNode.parentNode.insertBefore(side, u.ctl);

  var ax = new Axes(u.cv, { w: 900, h: 420, padl: 76, xmin: -0.1, xmax: 7.4, ymin: 0, ymax: 1 });
  var out = readout(u.ctl);
  var errMg = 0;                                  /* the offset error, in milli-G */
  var TEND = S.t[S.t.length - 1];
  var LAG = window.EPHE341_VIDEO ? window.EPHE341_VIDEO.imuLag : 0;
  var vidD = videoAligned('d', LAG);
  var P = [{ pt: 10, pb: 232 }, { pt: 206, pb: 44 }];

  function draw() {
    var eG = errMg / 1000;                        /* G */
    var eA = -9.81 * -eG;                         /* the acceleration it fakes, m/s² */
    var ser = imuSeries(S.rest + eG, false);
    var n = ser.n, i, step = Math.max(1, Math.floor(n / 800));
    ax.clear();

    /* --- top: the recording, with the assumed resting line across it --- */
    var ar = niceRange(ser.a);
    ax.setRange(-0.1, 7.4, ar[0], ar[1]);
    ax.pt = P[0].pt; ax.pb = P[0].pb;
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7],
      yticks: axisTicks(ar[0], ar[1]), ylabel: 'acceleration (m/s²)', ysize: 13,
      yfmt: function (v) { return v.toFixed(1); } });
    var ap = [];
    for (i = 0; i < n; i += step) ap.push([ser.t[i], ser.a[i]]);
    ax.poly(ap, { color: BLUE, width: 1.6 });
    ax.poly([[-0.1, 0], [7.4, 0]], { color: ACC, width: 1.8, dash: [6, 4] });
    ax.text(errMg === 0 ? 'assumed at rest — no error' :
            'the assumption is out by ' + (errMg > 0 ? '+' : '') + errMg.toFixed(1) + ' mG',
      ax.pl + 8, P[0].pt + 10,
      { px: true, size: 13, weight: '700', color: errMg === 0 ? MUT : ACC, base: 'top' });

    /* --- bottom: where that says the phone went --- */
    var dr = niceRange(ser.d.concat([0, -0.6]));
    ax.setRange(-0.1, 7.4, dr[0], dr[1]);
    ax.pt = P[1].pt; ax.pb = P[1].pb;
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7],
      yticks: axisTicks(dr[0], dr[1]), xlabel: 'time (s)', ylabel: 'position (m)', ysize: 13,
      yfmt: function (v) { return v.toFixed(1); } });
    var dp = [];
    for (i = 0; i < n; i += step) dp.push([ser.t[i], ser.d[i]]);
    ax.poly(dp, { color: GRN, width: 2.4 });
    if (vidD) {
      var vp = [], q;
      for (q = 0; q <= 200; q++) {
        var tq = 7.5 * q / 200, vv = vidD(tq);
        vp.push(vv == null ? null : [tq, vv]);
      }
      ax.poly(vp, { color: VIO, width: 3, dash: [7, 5] });
      ax.text('▪ where the video says it actually went', ax.pl + 8, P[1].pt + 10,
        { px: true, size: 13, weight: '700', color: VIO, base: 'top' });
    }
    ax.dots([[TEND, ser.d[n - 1]]], { color: ACC, r: 5.4 });
    ax.pt = P[0].pt; ax.pb = P[0].pb;

    /* --- the arithmetic --- */
    var endD = ser.d[n - 1];
    var analytic = 0.5 * eA * TEND * TEND;
    side.innerHTML =
      '<div class="icalc-h">an error of <span class="v">' + (errMg > 0 ? '+' : '') +
        errMg.toFixed(1) + ' mG</span></div>' +
      '<div class="icalc-work">' +
        '<div class="icalc-t">is an acceleration you never had</div>' +
        '<div class="icalc-eq">ε = <b>' + eA.toFixed(3) + '</b> m/s²</div>' +
        '<div class="icalc-t" style="margin-top:.45em">integrate it twice over ' +
          TEND.toFixed(2) + ' s</div>' +
        '<div class="icalc-eq">½ ε t² = ½ · ' + pnum(+eA.toFixed(3)) + ' · ' + TEND.toFixed(2) +
          '² = <b>' + pnum(+analytic.toFixed(2)) + '</b> m</div>' +
      '</div>' +
      '<div class="idrift' + (Math.abs(endD + 0.46) < 0.15 ? ' ok' : ' bad') + '">' +
        '<span>the phone ends up at</span><b>' + endD.toFixed(2) + ' m</b>' +
        '<i>the video says it dropped 0.46 m and stopped</i></div>';

    var gap = endD + 0.46;
    out.innerHTML =
      'assumed resting value <b>' + (S.rest + eG).toFixed(4) + '</b> G' +
      (errMg === 0
        ? ' &nbsp;·&nbsp; the best value we have, and the integration still finishes <b class="r">' +
          Math.abs(gap).toFixed(2) + ' m</b> away from where the video says it stopped'
        : ' &nbsp;·&nbsp; out by <b class="r">' + (errMg > 0 ? '+' : '') + errMg.toFixed(1) +
          ' mG</b> &nbsp;·&nbsp; now <b class="r">' + Math.abs(gap).toFixed(2) + ' m</b> away') +
      '<span class="hint">a constant error in acceleration integrates into a straight line in velocity and a ' +
      'parabola in position — which is why a few thousandths of a G, well inside the noise of the sensor, ' +
      'is worth more than a metre after seven seconds</span>';
  }

  var row = el('div', 'ictl-row');
  function litChip(v) {
    Array.prototype.forEach.call(row.querySelectorAll('.iseg-b'), function (x) {
      x.classList.toggle('on', +x.getAttribute('data-v') === v);
    });
  }
  slider(u.ctl, 'Error in the resting value', -20, 20, 0.5, 0,
    function (v) { return (v > 0 ? '+' : '') + v.toFixed(1) + ' mG'; },
    function (v) { errMg = v; litChip(v); draw(); },
    { scale: 5, tick: function (v) { return v.toFixed(0); } });
  u.ctl.appendChild(row);
  [['−5 mG', -5], ['none', 0], ['+5 mG', 5]].forEach(function (pr) {
    var b = el('button', 'iseg-b' + (pr[1] === 0 ? ' on' : ''), pr[0]);
    b.setAttribute('data-v', pr[1]);
    b.addEventListener('click', function () {
      var r = u.ctl.querySelector('input[type=range]');
      r.value = pr[1]; r.dispatchEvent(new Event('input', { bubbles: true }));
    });
    row.appendChild(b);
  });
  node._draw = draw;
  draw();
};

/* --- 12. straight line / quadratic explorer (slides 14, 16, 17) --- */
W.lineExplorer = function (node, d) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 620, h: 300, xmin: 0, xmax: 10.4, ymin: 0, ymax: 120 });
  var out = readout(u.ctl);
  var m = parseFloat(d.m || 2), b = 0, n = parseInt(d.n || 1, 10);
  function draw() {
    var f = function (t) { return m * Math.pow(t, n) + b; };
    /* one scale for every slope: it only changes with the exponent */
    var hi = [0, 70, 520, 5200][n];
    ax.setRange(0, 10.4, 0, hi);
    ax.clear();
    ax.frame({ grid: true, xticks: [0, 2, 4, 6, 8, 10], yticks: ticks(0, hi, 5), xlabel: 'time (s)', ylabel: 'velocity (m/s)', yfmt: function (v) { return v.toFixed(0); } });
    ax.fn(f, { from: 0, to: 10, color: ACC, width: 3 });
    ax.dots([[0, b]], { color: ACC, r: 4.5 });
    out.innerHTML = '<b>v(t) = ' + m + 't' + (n > 1 ? sup(n) : '') + (b ? ' + ' + b : '') + '</b>' +
      (d.names === 'line'
        ? ' &nbsp;·&nbsp; m = ' + m + ', b = ' + b +
          '<span class="hint">y = mx + b — the slope m and the y-intercept b are the whole line</span>'
        : ' &nbsp;·&nbsp; c = ' + m + ', n = ' + n +
          '<span class="hint">every kinematic term has the form c·t<sup>n</sup></span>');
  }
  /* On the straight-line slide the symbols on screen are y = mx + b, so the
     controls carry those names and the exponent — which is 1 for a line and not
     up for discussion there — is left out. Elsewhere it is the c·t^n form. */
  var asLine = d.names === 'line';
  slider(u.ctl, asLine ? 'slope <i>m</i>' : 'slope / coefficient <i>c</i>',
    0.5, 5, 0.5, m, function (v) { return v; }, function (v) { m = v; draw(); });
  if (!asLine) {
    slider(u.ctl, 'exponent <i>n</i>', 1, 3, 1, n, function (v) { return v; }, function (v) { n = v; draw(); });
  }
  slider(u.ctl, asLine ? 'y-intercept <i>b</i>' : 'intercept <i>b</i>',
    0, 20, 1, b, function (v) { return v; }, function (v) { b = v; draw(); });
  node._draw = draw;
  draw();
};

/* --- 13. data series revealed point by point: table and graph grow together --- */
W.seriesReveal = function (node, d) {
  var u = build(node);
  u.cv.parentNode.parentNode.classList.add('iseries');

  // table lives inside the widget so it stays in lockstep with the plot
  var side = el('div', 'iseries-tab');
  var tbl = el('table');
  var thead = el('thead');
  thead.innerHTML = '<tr><th>Time (s)</th><th>Velocity (m/s)</th></tr>';
  var tb = el('tbody');
  tbl.appendChild(thead); tbl.appendChild(tb); side.appendChild(tbl);
  var rows = TS.map(function (t, k) {
    var tr = el('tr');
    tr.innerHTML = '<td>' + t.toFixed(1) + '</td><td>' + VS[k].toFixed(2) + '</td>';
    tb.appendChild(tr); return tr;
  });
  u.cv.parentNode.parentNode.insertBefore(side, u.ctl);

  var ax = new Axes(u.cv, { w: 900, h: 420, padl: 88, xmin: -0.06, xmax: 2.12, ymin: 0, ymax: 10 });
  var out = readout(u.ctl);
  var n = parseInt(d.start || 1, 10), playing = false, timer;

  function draw() {
    ax.clear();
    ax.frame({
      grid: true, xticks: [0, .2, .4, .6, .8, 1, 1.2, 1.4, 1.6, 1.8, 2],
      yticks: [0, 2, 4, 6, 8, 10], xlabel: 'Time (s)', ylabel: 'Velocity (m/s)',
      xfmt: function (v) { return v.toFixed(1); }, yfmt: function (v) { return v.toFixed(2); }
    });
    var shown = [];
    for (var k = 0; k < n; k++) shown.push([TS[k], VS[k]]);
    ax.poly(shown, { color: MUT, width: 2.2 });
    ax.dots(shown, { color: MUT, r: 3.6 });
    // newest point called out
    var last = shown[shown.length - 1];
    ax.poly([[last[0], 0], [last[0], last[1]]], { color: ACC, width: 1.4, dash: [4, 3] });
    ax.dots([last], { color: ACC, r: 5.4 });
    var flip = last[0] > 1.6;
    ax.text(last[1].toFixed(2) + ' m/s', last[0] + (flip ? -0.09 : 0.05), last[1] + 0.75,
      { color: ACC, size: 16, align: flip ? 'right' : 'left' });
    // rows follow the plot
    rows.forEach(function (tr, k) {
      tr.classList.toggle('off', k >= n);
      tr.classList.toggle('now', k === n - 1);
    });
    out.innerHTML = n + ' of 11 samples &nbsp;·&nbsp; <i>t</i> = <b>' + TS[n - 1].toFixed(1) +
      ' s</b>, <i>v</i> = <b class="r">' + VS[n - 1].toFixed(2) + ' m/s</b>' +
      '<span class="hint">sampled at 5 Hz — 0.2 s between every point</span>';
  }
  var s = slider(u.ctl, 'Samples collected', 1, 11, 1, n, function (v) { return v + ' / 11'; },
    function (v) { n = v; draw(); });
  var b = playBtn(u.ctl, '▶ Collect data');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Collect data';
    if (playing) { if (n >= 11) { n = 1; s.set(1); } tick(); } else clearTimeout(timer);
  });
  function tick() {
    if (n >= 11) { playing = false; b.textContent = '↻ Replay'; return; }
    n++; s.set(n); timer = setTimeout(tick, 520);
  }
  node._stop = function () { playing = false; clearTimeout(timer); b.textContent = '▶ Collect data'; };
  node._draw = draw;
  draw();
};

/* --- 14. tangent explorer: local zoom shows "best straight line" --- */
W.tangentZoom = function (node) {
  var u = build(node);
  var TALL = !!window.DECK_PORTRAIT;
  var ax = new Axes(u.cv, { w: 1100, h: TALL ? 520 : 330, padl: TALL ? 64 : 70, padr: TALL ? 14 : 400, padb: TALL ? 254 : 46, xmin: 0, xmax: 6.35, ymin: -2, ymax: 36 });
  var out = readout(u.ctl);
  var t = 1.8, zoom = 1.5, playing = false, raf, dir = 1;

  function draw() {
    var c = ax.c;
    ax.clear();
    /* ---- main curve ---- */
    ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: [0, 8, 16, 24, 32],
      xlabel: 'time (s)', ylabel: 'displacement (m)', under: TALL });
    ax.fn(D, { from: 0, to: 6, color: INK, width: 2.4 });
    var m = V(t);
    ax.fn(function (x) { return D(t) + m * (x - t); },
      { from: Math.max(0, t - 1.5), to: Math.min(6.35, t + 1.5), color: ACC, width: 2.8 });
    ax.dots([[t, D(t)]], { color: ACC, r: 5.6 });
    /* window we are about to magnify */
    var w = zoom;
    ax.rect(t - w / 2, D(t) - w * 5, t + w / 2, D(t) + w * 5,
      { stroke: BLUE, width: 1.6, dash: [4, 3] });

    /* ---- zoom inset, drawn in raw pixels on the right ---- */
    var ix = TALL ? 14 : ax.W - 386, iy = TALL ? 336 : 16, iw = TALL ? ax.W - 28 : 360, ih = TALL ? 178 : 196;
    c.save();
    c.fillStyle = PLATE; c.strokeStyle = BLUE; c.lineWidth = 1.6;
    c.fillRect(ix, iy, iw, ih); c.strokeRect(ix + .5, iy + .5, iw, ih);
    c.beginPath(); c.rect(ix, iy, iw, ih); c.clip();
    var x0 = t - w / 2, x1 = t + w / 2, y0 = D(t) - w * 5, y1 = D(t) + w * 5;
    function PX(x) { return ix + (x - x0) / (x1 - x0) * iw; }
    function PY(y) { return iy + ih - (y - y0) / (y1 - y0) * ih; }
    // the curve, magnified
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath();
    for (var i = 0; i <= 160; i++) {
      var xx = x0 + (x1 - x0) * i / 160;
      if (i === 0) c.moveTo(PX(xx), PY(D(xx))); else c.lineTo(PX(xx), PY(D(xx)));
    }
    c.stroke();
    // the tangent, magnified
    c.strokeStyle = ACC; c.lineWidth = 2.2; c.setLineDash([6, 4]); c.beginPath();
    c.moveTo(PX(x0), PY(D(t) + m * (x0 - t))); c.lineTo(PX(x1), PY(D(t) + m * (x1 - t)));
    c.stroke(); c.setLineDash([]);
    c.fillStyle = ACC; c.beginPath(); c.arc(PX(t), PY(D(t)), 5, 0, 7); c.fill();
    c.restore();
    c.save();
    c.fillStyle = MUT; c.font = '600 12.5px system-ui,sans-serif'; c.textAlign = 'left';
    c.fillText('zoomed in ×' + (6 / w).toFixed(1), ix + 2, iy - 8);
    c.restore();

    /* how different are curve and tangent across the window? */
    var worst = 0;
    for (var k = 0; k <= 40; k++) {
      var xk = x0 + (x1 - x0) * k / 40;
      worst = Math.max(worst, Math.abs(D(xk) - (D(t) + m * (xk - t))));
    }
    out.innerHTML = 'tangent at <i>t</i> = <b>' + t.toFixed(2) + ' s</b> &nbsp;·&nbsp; slope = <b class="r">' +
      m.toFixed(2) + '</b> m/s — the instantaneous velocity there' +
      '<span class="hint">across this window the tangent is never more than <b>' + worst.toFixed(3) +
      ' m</b> away from the curve — zoom in far enough and a curve <i>is</i> its tangent</span>';
  }

  var st = slider(u.ctl, 'Point on the curve', 0.1, 5.9, 0.02, t,
    function (v) { return v.toFixed(2) + ' s'; }, function (v) { t = v; draw(); });
  var b = playBtn(u.ctl, '▶ Slide along');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Slide along';
    if (playing) loop(); else cancelAnimationFrame(raf);
  });
  function loop() {
    t += dir * 0.022;
    if (t >= 5.9) { t = 5.9; dir = -1; } if (t <= 0.1) { t = 0.1; dir = 1; }
    st.input.value = t; st.sync();
    raf = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(raf); b.textContent = '▶ Slide along'; };
  node._draw = draw;
  draw();
};

/* --- 15. graphical differentiation on a projectile: tangents above, slope graph below --- */
W.slopeTransfer = function (node) {
  /* a ball thrown straight up: h(t) = 20t − 4.9t²  →  v(t) = 20 − 9.8t  */
  var V0 = 20, G = 9.8, TMAX = 2 * V0 / G;                 // 4.08 s of flight
  var H = function (t) { return V0 * t - 0.5 * G * t * t; };
  var Vy = function (t) { return V0 - G * t; };

  var u = build(node);
  var ax = new Axes(u.cv, { w: 1120, h: 336, padl: 78, xmin: 0, xmax: 4.35, ymin: 0, ymax: 22 });
  var out = readout(u.ctl);
  var STOPS = [0.2, 0.6, 1.0, 1.4, 1.8, 2.04, 2.3, 2.7, 3.1, 3.5, 3.9];
  var k = 1, playing = false, timer;
  var TOP = { pt: 12, pb: 168 }, BOT = { pt: 166, pb: 46 };

  function draw() {
    var c = ax.c, i;
    ax.clear();

    /* ---------- top: the flight path ---------- */
    ax.setRange(0, 4.35, 0, 22); ax.pt = TOP.pt; ax.pb = TOP.pb;
    ax.frame({ grid: true, xticks: [0, 1, 2, 3, 4], yticks: [0, 10, 20], ylabel: 'height (m)' });
    ax.fn(H, { from: 0, to: TMAX, color: INK, width: 2.6 });
    ax.text('h(t) = 20t − 4.9t²   ·   a ball thrown straight up', 4.3, 21.2, { color: INK, size: 15, align: 'right' });

    var topY = [];
    for (i = 0; i < k; i++) {
      var t = STOPS[i], m = Vy(t), on = (i === k - 1);
      ax.fn(function (x) { return H(t) + m * (x - t); },
        { from: Math.max(0, t - 0.52), to: Math.min(4.35, t + 0.52),
          color: on ? ACC : MUTED_ACC, width: on ? 3.2 : 2.1 });
      ax.dots([[t, H(t)]], { color: on ? ACC : MUTED_ACC, r: on ? 5.4 : 3.6 });
      topY.push(ax.Y(H(t)));
    }

    /* ---------- bottom: the slopes, plotted ---------- */
    ax.setRange(0, 4.35, -22, 22); ax.pt = BOT.pt; ax.pb = BOT.pb;
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4], yticks: [-20, -10, 0, 10, 20],
      xlabel: 'time (s)', ylabel: 'velocity (m/s)' });
    var pts = [];
    for (i = 0; i < k; i++) pts.push([STOPS[i], Vy(STOPS[i])]);
    if (k > 1) ax.poly(pts, { color: BLUE, width: 2.6 });
    ax.dots(pts.slice(0, k - 1), { color: BLUE, r: 4.4 });
    ax.dots([pts[k - 1]], { color: ACC, r: 5.8 });
    if (k === STOPS.length) {
      ax.fn(Vy, { from: 0, to: TMAX, color: BLUE, width: 1.8, dash: [6, 4] });
      ax.text('v(t) = 20 − 9.8t', 2.45, 16.5, { color: BLUE, size: 15 });
    }

    /* ---------- carry the slope from the top graph down to the bottom ---------- */
    var t2 = STOPS[k - 1], m2 = Vy(t2);
    c.save();
    c.strokeStyle = ACC; c.lineWidth = 1.8; c.setLineDash([5, 4]);
    c.beginPath();
    c.moveTo(ax.X(t2), topY[k - 1] + 9);
    c.lineTo(ax.X(t2), ax.Y(m2) - 10);
    c.stroke(); c.setLineDash([]);
    c.fillStyle = ACC; c.beginPath();
    c.moveTo(ax.X(t2), ax.Y(m2) - 4);
    c.lineTo(ax.X(t2) - 5, ax.Y(m2) - 12);
    c.lineTo(ax.X(t2) + 5, ax.Y(m2) - 12);
    c.closePath(); c.fill();
    c.restore();
    var flip = t2 > 3.2;
    ax.text(m2.toFixed(1) + ' m/s', t2 + (flip ? -0.1 : 0.12), m2,
      { color: ACC, size: 15, align: flip ? 'right' : 'left' });
    ax.pt = TOP.pt; ax.pb = TOP.pb;

    var phase = m2 > 0.4 ? 'still rising' : (m2 < -0.4 ? 'falling' : 'at the very top — slope zero');
    out.innerHTML = 'tangent ' + k + ' of ' + STOPS.length + ' — at <i>t</i> = <b>' + t2.toFixed(2) +
      ' s</b> the slope is <b class="r">' + m2.toFixed(2) + ' m/s</b> (' + phase + ')' +
      '<span class="hint">' + (k === STOPS.length
        ? 'the slopes fall on a straight line — a parabola differentiates to a constant acceleration of −9.8 m/s²'
        : 'draw a tangent, measure its slope, drop it onto the lower graph — then move along and repeat') + '</span>';
  }

  var s1 = slider(u.ctl, 'Tangents drawn', 1, STOPS.length, 1, k,
    function (v) { return v + ' / ' + STOPS.length; }, function (v) { k = v; draw(); },
    { scale: STOPS.length > 8 ? 6 : STOPS.length,
      tick: function (v) { return STOPS[Math.round(v) - 1].toFixed(1) + 's'; } });
  var b = playBtn(u.ctl, '▶ Draw the tangents');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Draw the tangents';
    if (playing) { if (k >= STOPS.length) { k = 1; s1.set(1); } tick(); } else clearTimeout(timer);
  });
  function tick() {
    if (k >= STOPS.length) { playing = false; b.textContent = '↻ Replay'; return; }
    k++; s1.set(k); timer = setTimeout(tick, 760);
  }
  node._stop = function () { playing = false; clearTimeout(timer); b.textContent = '▶ Draw the tangents'; };
  node._draw = draw;
  draw();
};

/* --- 16. the 2009 Berlin 100 m final: the medallists --- */
/*  Official times and reaction times are the championship results.
    `splits` = measured cumulative 10 m split times. Where they are present the model is
    least-squares fitted to them and the runner is drawn SOLID with their data points shown.
    Where `splits` is null the runner is MODELLED: the reference tau is kept and vmax is
    solved so the model finishes 100 m at the official time — drawn DASHED.
    Paste a runner's real splits into the array below and the figure upgrades itself.      */
var TAU_REF = 1.2411;
var RUNNERS = [
  { key: 'bolt',   name: 'Bolt',   time: 9.58, rt: 0.146,
    splits: [1.89, 2.88, 3.78, 4.64, 5.47, 6.29, 7.10, 7.92, 8.75, 9.58] },
  { key: 'gay',    name: 'Gay',    time: 9.71, rt: 0.144, splits: null },
  { key: 'powell', name: 'Powell', time: 9.84, rt: 0.134, splits: null }
];
var SPLIT_D = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

function modelD(vmax, tau, t0, t) {
  var x = Math.max(t - t0, 0);
  return vmax * (x + tau * (Math.exp(-x / tau) - 1));
}
/* two-parameter least squares by coarse-to-fine grid — small, dependency-free, plenty exact */
function fitRunner(r) {
  if (!r.splits) {                       // no data: keep tau, solve vmax from the finish
    var x = r.time - r.rt;
    r.tau = TAU_REF;
    r.vmax = 100 / (x + TAU_REF * (Math.exp(-x / TAU_REF) - 1));
    r.measured = false;
    return;
  }
  var lo = [9, 0.6], hi = [15, 2.4], best = [12, 1.2], step, i, j, k, v, tt, e, bestE = Infinity;
  for (k = 0; k < 4; k++) {
    var n = 26;
    for (i = 0; i <= n; i++) {
      v = lo[0] + (hi[0] - lo[0]) * i / n;
      for (j = 0; j <= n; j++) {
        tt = lo[1] + (hi[1] - lo[1]) * j / n;
        e = 0;
        for (var q = 0; q < r.splits.length; q++) {
          var dd = modelD(v, tt, r.rt, r.splits[q]) - SPLIT_D[q];
          e += dd * dd;
        }
        if (e < bestE) { bestE = e; best = [v, tt]; }
      }
    }
    step = [(hi[0] - lo[0]) / n, (hi[1] - lo[1]) / n];
    lo = [best[0] - step[0], best[1] - step[1]];
    hi = [best[0] + step[0], best[1] + step[1]];
  }
  r.vmax = best[0]; r.tau = best[1]; r.measured = true;
  r.rmse = Math.sqrt(bestE / r.splits.length);
}
RUNNERS.forEach(fitRunner);

function runD(r, t) { return modelD(r.vmax, r.tau, r.rt, Math.min(t, r.time)); }
function runV(r, t) {
  if (t <= r.rt) return 0;
  return r.vmax * (1 - Math.exp(-(Math.min(t, r.time) - r.rt) / r.tau));
}
function runA(r, t) {
  if (t <= r.rt) return 0;
  return (r.vmax / r.tau) * Math.exp(-(Math.min(t, r.time) - r.rt) / r.tau);
}
/* measured segment speeds (mid-segment) and the finite differences between them */
function segSpeeds(r) {
  if (!r.splits) return [];
  var out = [], i, a, b;
  for (i = 0; i < r.splits.length; i++) {
    a = i ? r.splits[i - 1] : 0; b = r.splits[i];
    out.push([(a + b) / 2, 10 / (b - a)]);
  }
  return out;
}
function segAccels(r) {
  var v = segSpeeds(r), out = [], i;
  for (i = 1; i < v.length; i++) {
    out.push([(v[i][0] + v[i - 1][0]) / 2, (v[i][1] - v[i - 1][1]) / (v[i][0] - v[i - 1][0])]);
  }
  return out;
}

/* The gates are the only instrument. The race stamps ten times on the track and puts ten
   dots on the first graph, with no line between them, because nothing was measured there.
   At each gate the velocity of the last interval, and from the second gate on the acceleration,
   is worked out at once. Two more buttons go through the same arithmetic slowly. */
W.sprint = function (node) {
  var TALL = !!window.DECK_PORTRAIT, PRINT = /print-pdf/i.test(location.search);
  var u = build(node), W_ = TALL ? 400 : 1560, H_ = TALL ? 1150 : 556, f = TALL ? 1 : 1.25;       /* f: larger letters on the wide canvas */
  var ax = new Axes(u.cv, { w: W_, h: H_, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: W_, ymin: H_, ymax: 0 });
  var B = RUNNERS[0], T = [0].concat(B.splits), N = 10, k, V = [0], M = [0], A = [0, 0];      /* one entry per interval, 1 to 10 */
  for (k = 1; k <= N; k++) { V[k] = 10 / (T[k] - T[k - 1]); M[k] = (T[k] + T[k - 1]) / 2; }
  for (k = 2; k <= N; k++) A[k] = (V[k] - V[k - 1]) / (M[k] - M[k - 1]);
  /* where to draw him between two gates: a smooth curve through the ten crossings */
  var KN = [[B.rt, 0]].concat(B.splits.map(function (q, i) { return [q, 10 * (i + 1)]; })), SL = KN.map(function (q, i) { if (!i) return 0; if (i === N) return V[N]; var l = (q[1] - KN[i - 1][1]) / (q[0] - KN[i - 1][0]), r = (KN[i + 1][1] - q[1]) / (KN[i + 1][0] - q[0]); return 2 * l * r / (l + r); });
  function at(t) { if (t <= B.rt) return 0; if (t >= B.time) return 100 + V[N] * (t - B.time); var i = 1; while (KN[i][0] < t) i++; var a = KN[i - 1], b = KN[i], h = b[0] - a[0], x = (t - a[0]) / h; return a[1] * (1 + 2 * x) * (1 - x) * (1 - x) + SL[i - 1] * h * x * (1 - x) * (1 - x) + b[1] * x * x * (3 - 2 * x) + SL[i] * h * x * x * (x - 1); }

  /* his steps: about a metre out of the blocks, 2.7 m at top speed, 41 in all */
  function steps(d) { var a = 1.0, L = 2.765, n = 0, q = 0, h = .25; for (; q < d; q += h) n += Math.min(h, d - q) / (L - (L - a) * Math.exp(-q / 11)); return n; }

  var lit = 1, st = 0, clk = 0, sel = 2, done = true, playing = false, raf, last = 0;     /* st: 0 ready, 1 race, 2 velocity, 3 acceleration */
  var SLOW = [2.6, 2.0, 1.1, .7, .6, .6, .6, .6, .6, .6], END1 = B.time + .8;
  if (PRINT) { st = 3; lit = 3; sel = 2; }
  function step() { /* which interval is being worked out, and how far along */ var i = st === 3 ? 2 : 1, c = clk; for (; i < N; i++) { var d = SLOW[i - (st === 3 ? 2 : 1)]; if (c < d) return [i, c / d]; c -= d; } return [N, Math.min(1, c / .6)]; }
  function total() { if (st === 1) return END1; var s = 0, i; for (i = 0; i < (st === 3 ? N - 1 : N); i++) s += SLOW[i]; return s; }

  function draw() {
    var c = ax.c, z = 16 * f, i, card = getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || PLATE; ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round';
    function F(w, q) { c.font = w + ' ' + q + 'px Inter,ui-sans-serif,system-ui,sans-serif'; }
    function tx(t, x, y, w, q, col, al) { F(w, q); c.fillStyle = col; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(t, x, y); return c.measureText(t).width; }
    function ln(L, col, w, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); L.forEach(function (q, j) { c[j ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.stroke(); c.setLineDash([]); }
    function dot(x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    function tag(t, x, y, on) { F(750, 15 * f); var w = c.measureText(t).width + 20; c.beginPath(); c.roundRect(x, y - 12 * f, w, 24 * f, 8); c.fillStyle = on ? BLUE : card; c.fill(); c.strokeStyle = on ? BLUE : ACC; c.lineWidth = 1.8; c.stroke(); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = on ? card : ACC; c.fillText(t, x + 10, y + 1); return w; }
    var q = st > 1 && !done ? step() : [sel, 1], cur = q[0], pr = q[1], race = st === 1 && !done, tm = race ? clk : st ? B.time : 0;
    var g = 0; for (i = 1; i <= N; i++) if (st > 1 || (st === 1 && tm >= T[i] - 1e-6)) g = i;
    var nv = st < 2 ? (st ? g : 0) : st === 2 && !done ? (pr > .4 ? cur : cur - 1) : N, na = st === 1 ? (g > 1 ? g : 0) : st < 3 ? 0 : !done ? (pr > .4 ? cur : cur - 1) : N, vk = st >= 2 ? cur : st ? g : 0, ak = st === 3 ? Math.max(2, cur) : na, LV = [true, st > 1 || nv > 0, st > 2 || na > 0];      /* in the race each gate gives the next velocity and acceleration at once */

    /* ---- the track and its gates ---- */
    var gx = TALL ? 44 : 70, gw = TALL ? 326 : 1370, gy = TALL ? 144 : 154, gh = TALL ? 52 : 92, X0 = function (d) { return gx + gw * d / 100; };
    var w = tag('measured', TALL ? 4 : 22, 17, true); tx(TALL ? 'the time at each timing gate' : 'the time he crosses each timing gate', (TALL ? 4 : 22) + w + 12, 18, 600, z, INK);
    tx((race ? Math.min(clk, B.time) : tm).toFixed(2) + ' s', TALL ? 4 : W_ - 14, TALL ? 50 : 18, 800, TALL ? 24 : 32, INK, TALL ? 'left' : 'right');
    ln([[2, gy], [W_ - 2, gy]], INK, 2.4);
    for (i = 1; i <= N; i++) { var x = X0(10 * i), hit = i <= g, fl = race && hit && tm - T[i] < .35, pair = vk && (race || st === 2) && (i === vk || i === vk - 1), col = fl || pair ? ACC : hit ? BLUE : MUT;
      ln([[x, gy], [x, gy - gh]], col, fl ? 6 : 3.4); c.fillStyle = col; c.beginPath(); c.roundRect(x - 6, gy - gh - 9, 12, 12, 3); c.fill(); if (fl) { c.globalAlpha = .22; dot(x, gy - gh / 2, TALL ? 24 : 40, ACC); c.globalAlpha = 1; }
      tx(TALL ? String(10 * i) : 10 * i + ' m', x, gy + (TALL ? 15 : 19), 600, TALL ? 14 : 19, MUT, 'center'); if (hit) tx(T[i].toFixed(2) + (TALL ? '' : ' s'), x, gy + (TALL ? (i % 2 ? 36 : 54) : 46), 800, TALL ? 14.5 : 23, pair || fl ? ACC : BLUE, 'center'); }
    if (TALL) tx('m', 2, gy + 15, 600, 14, MUT); if (TALL && g) tx('s', 2, gy + 36, 700, 14.5, BLUE);
    var dn = st ? (race ? at(clk) : 107) : 0, S = TALL ? 30 : 57; if (dn < 106) { var ns = steps(dn), X1 = X0(dn) - .55 * S * Math.max(0, 1 - dn / 8), run = race && clk > B.rt; if (!st || race) guy(c, run && ns >= 16 ? 'sprint' : 'start', run ? (ns >= 16 ? .06 + ns / 2 : ns / 16) : 0, X1, gy, S, { who: 'marcus', shirt: 'yellow', floor: gy }); }

    /* ---- three graphs: one measured, two worked out ---- */
    var P = [0, 1, 2].map(function (j) { return TALL ? { x0: 40, x1: 394, y0: 246 + j * 318, y1: 418 + j * 318 } : { x0: 70 + j * 530, x1: 482 + j * 530, y0: 274, y1: 442 }; });
    var R = [[0, 104, [0, 50, 100], 'position (m)'], [0, 14, [0, 4, 8, 12], 'velocity (m/s)'], [-.6, 4, [0, 1, 2, 3, 4], 'acceleration (m/s²)']];
    function X(j, t) { return P[j].x0 + 6 + (P[j].x1 - P[j].x0 - 12) * t / 10; } function Y(j, v) { return P[j].y1 - (v - R[j][0]) / (R[j][1] - R[j][0]) * (P[j].y1 - P[j].y0); }
    [0, 1, 2].forEach(function (j) { var p = P[j], live = LV[j]; c.fillStyle = FILL; c.globalAlpha = .55; c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); c.globalAlpha = 1;
      var tw = tag(j ? 'calculated' : 'measured', p.x0 - (TALL ? 36 : 48), p.y0 - 24 * f, !j); tx(R[j][3], p.x0 - (TALL ? 36 : 48) + tw + 12, p.y0 - 24 * f + 1, 700, z, INK);
      if (live) R[j][2].forEach(function (v) { ln([[p.x0, Y(j, v)], [p.x1, Y(j, v)]], v ? GRID : MUT, v ? 1 : 1.6); tx(String(v), p.x0 - 8, Y(j, v), 600, 15 * f, MUT, 'right'); });
      if (live) { [0, 2, 4, 6, 8, 10].forEach(function (v) { tx(String(v), X(j, v), p.y1 + 14 * f, 600, 15 * f, MUT, 'center'); }); tx('time (s)', (p.x0 + p.x1) / 2, p.y1 + 33 * f, 650, 15 * f, INK, 'center'); }
      else { c.strokeStyle = MUT; c.lineWidth = 1.6; c.setLineDash([7, 6]); c.strokeRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); c.setLineDash([]); tx('nothing measured this', (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 650, 17 * f, MUT, 'center'); } });
    /* the arrow from one graph to the next */
    [0, 1].forEach(function (j) { if (!LV[j + 1]) return; var x, y; if (TALL) { return; } x = P[j].x1 + 8; y = (P[j].y0 + P[j].y1) / 2 - 16; ln([[x, y], [x + 46, y]], j ? VIO : ACC, 4); c.fillStyle = j ? VIO : ACC; c.beginPath(); c.moveTo(x + 62, y); c.lineTo(x + 44, y - 10); c.lineTo(x + 44, y + 10); c.fill(); tx('slope', x + 30, y - 22, 750, 19, j ? VIO : ACC, 'center'); });

    /* position: ten dots, and no line between them */
    if (vk) { var a1 = [X(0, T[vk - 1]), Y(0, 10 * vk - 10)], b1 = [X(0, T[vk]), Y(0, 10 * vk)]; ln([a1, [b1[0], a1[1]], b1], ACC, 1.6, [4, 4]); ln([a1, b1], ACC, 4); }
    for (i = 1; i <= g; i++) dot(X(0, T[i]), Y(0, 10 * i), vk && (i === vk || i === vk - 1) ? 7 * f : 5.4 * f, vk && (i === vk || i === vk - 1) ? ACC : BLUE); if (vk === 1) dot(X(0, 0), Y(0, 0), 7 * f, ACC);
    /* velocity: one average for each interval, so a flat step; the point belongs to the middle of it */
    for (i = 1; i <= nv; i++) { var on = i === vk || (ak && i === ak - 1), xa = X(1, T[i - 1]), xb = X(1, T[i]), y = Y(1, V[i]); c.fillStyle = ACC; c.globalAlpha = on ? .30 : .12; c.fillRect(xa, y, xb - xa, Y(1, 0) - y); c.globalAlpha = 1; ln([[xa + 1, y], [xb - 1, y]], ACC, on ? 4 : 2.6); }
    if (ak) { var a2 = [X(1, M[ak - 1]), Y(1, V[ak - 1])], b2 = [X(1, M[ak]), Y(1, V[ak])]; ln([a2, [b2[0], a2[1]], b2], VIO, 1.6, [4, 4]); ln([a2, b2], VIO, 4); }
    for (i = 1; i <= nv; i++) dot(X(1, M[i]), Y(1, V[i]), ak && (i === ak || i === ak - 1) ? 6.4 * f : 4.4 * f, ak && (i === ak || i === ak - 1) ? VIO : ACC);
    /* acceleration: from one velocity to the next */
    for (i = 2; i <= na; i++) { var y3 = Y(2, A[i]), z3 = Y(2, 0), xc = X(2, M[i - 1]), xd = X(2, M[i]); c.fillStyle = VIO; c.globalAlpha = i === ak ? .34 : .14; c.fillRect(xc, Math.min(y3, z3), xd - xc, Math.abs(z3 - y3)); c.globalAlpha = 1; ln([[xc + 1, y3], [xd - 1, y3]], VIO, i === ak ? 4 : 2.6); }

    /* ---- the arithmetic, under the graph it makes ---- */
    function frac(x, y, a, b, col) { F(650, 16 * f); var w = Math.max(c.measureText(a).width, c.measureText(b).width) + 6; tx(a, x + w / 2, y - 11 * f, 650, 16 * f, col, 'center'); tx(b, x + w / 2, y + 12 * f, 650, 16 * f, col, 'center'); ln([[x, y], [x + w, y]], col, 1.5); return w + 8; }
    function sum(j, v, n1, d1, n2, d2, res, col) { var x = P[j].x0 - (TALL ? 36 : 48), y = P[j].y1 + 74 * f; x += tx(v + ' = ', x, y, 700, 17 * f, INK) + 2; x += frac(x, y, n1, d1, INK); x += tx('= ', x, y, 700, 17 * f, INK) + 3; x += frac(x, y, n2, d2, INK); if (pr > .3) { x += tx('= ', x, y, 700, 17 * f, INK) + 3; tx(res, x, y, 800, 19 * f, col); } }
    var mn = function (v, d) { return v.toFixed(d).replace('-', '−'); };
    if (st === 0) tx('press Run the race', P[0].x0 - (TALL ? 36 : 48), P[0].y1 + 68 * f, 650, 16 * f, MUT); else tx(g < N ? g + ' of 10 times recorded' : 'ten positions, ten times: all that was measured', P[0].x0 - (TALL ? 36 : 48), P[0].y1 + 68 * f, 650, 16 * f, BLUE);
    if (vk) sum(1, 'v', 'Δd', 'Δt', 10 * vk + ' − ' + (10 * vk - 10), T[vk].toFixed(2) + ' − ' + (vk > 1 ? T[vk - 1].toFixed(2) : '0'), V[vk].toFixed(2) + ' m/s', ACC);
    if (ak) sum(2, 'a', 'Δv', 'Δt', V[ak].toFixed(2) + ' − ' + V[ak - 1].toFixed(2), M[ak].toFixed(2) + ' − ' + M[ak - 1].toFixed(2), mn(A[ak], 2) + ' m/s²', VIO);
    c.restore();
  }

  var row = el('div', 'iseg isp3'), BT = ['▶ Run the race', 'Velocity, step by step', 'Acceleration, step by step'].map(function (t, j) { var b = el('button', 'iseg-b', t); b.addEventListener('click', function () { st = lit = j + 1; clk = 0; done = false; playing = true; last = 0; face(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }); row.appendChild(b); return b; });
  u.ctl.appendChild(row); if (TALL) u.stage.parentNode.insertBefore(u.ctl, u.stage);      /* on a phone the buttons stand right above the track */
  if (!TALL) { u.ctl.style.cssText = 'display:grid;grid-template-columns:auto minmax(0,1fr);gap:.4em 2em;align-items:center;max-width:none'; }
  var s1 = slider(u.ctl, 'Interval', 1, N, 1, sel, function (v) { return (10 * v - 10) + ' to ' + 10 * v + ' m'; }, function (v) { if (!s1) return; sel = st === 3 ? Math.max(2, v) : v; if (sel !== v) s1.quiet(sel); if (st > 1) { halt(); done = true; } draw(); });
  function face() { BT.forEach(function (b, j) { b.classList.toggle('on', j + 1 === lit); }); s1.row.style.visibility = st > 1 ? 'visible' : 'hidden'; }
  function halt() { playing = false; cancelAnimationFrame(raf); }
  function loop(ts) {
    if (!last) last = ts; clk += Math.min(.1, (ts - last) / 1000); last = ts;
    if (clk >= total()) { done = true; halt(); if (st === 1) { st = 3; sel = N; } else sel = 2; s1.quiet(sel); face(); draw(); return; }      /* after the race the slider goes through the intervals */
    if (st > 1) s1.quiet(step()[0]); draw(); raf = requestAnimationFrame(loop);
  }
  node._stop = function () { if (playing) { done = true; if (st === 1) { st = 0; } } halt(); face(); draw(); };
  node._draw = draw;
  s1.row.lastChild.style.whiteSpace = 'nowrap'; if (!TALL) s1.row.style.gridTemplateColumns = 'auto minmax(0,1fr) 6.6em'; s1.quiet(sel); face(); draw();
};

/* what the two sprint slides further on draw with */
var GATE_T = [0].concat(RUNNERS[0].splits), GATE_V = GATE_T.map(function (q, i) { return i ? 10 / (q - GATE_T[i - 1]) : 0; });
function pen(c) {
  var o = { f: function (w, q) { c.font = w + ' ' + q + 'px Inter,ui-sans-serif,system-ui,sans-serif'; },
    tx: function (t, x, y, w, q, col, al) { o.f(w, q); c.fillStyle = col; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(t, x, y); return c.measureText(t).width; },
    ln: function (L, col, w, dash) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); L.forEach(function (q, j) { c[j ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.stroke(); c.setLineDash([]); },
    dot: function (x, y, q, col, ring) { c.beginPath(); c.arc(x, y, q, 0, 7); if (ring) { c.strokeStyle = col; c.lineWidth = 2.4; c.stroke(); } else { c.fillStyle = col; c.fill(); } },
    frac: function (x, y, a, b, q, col) { o.f(650, q); var w = Math.max(c.measureText(a).width, c.measureText(b).width) + 8; o.tx(a, x + w / 2, y - q * .72, 650, q, col, 'center'); o.tx(b, x + w / 2, y + q * .78, 650, q, col, 'center'); o.ln([[x, y], [x + w, y]], col, 1.8); return w + 8; } };
  return o;
}
/* steps through 0..n by itself while its slide is on, until a slider is touched */
function stepper(node, n, ms, hold, show) {
  var k = 0, timer = null; function next() { timer = setTimeout(function () { k = k >= n ? 0 : k + 1; show(k); next(); }, k >= n ? hold : ms(k)); }
  node._start = function () { clearTimeout(timer); if (/print-pdf/i.test(location.search)) return; k = 0; show(0); next(); };
  node._stop = function () { clearTimeout(timer); timer = null; };
}

/* --- the finite difference equation, with the timing gates put into it --- */
W.fdSprint = function (node) {
  var TALL = !!window.DECK_PORTRAIT, u = build(node), W_ = TALL ? 400 : 1500, H_ = TALL ? 560 : 330, ax = new Axes(u.cv, { w: W_, h: H_, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: W_, ymin: H_, ymax: 0 });
  var i = 2;
  function draw() {
    var c = ax.c, o = pen(c), q, x, y; ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round';
    if (TALL) {                                    /* a table with one row for each gate */
      var X = [34, 116, 206, 322], R = 33, Y = function (j) { return 50 + j * R; };
      o.tx('i', X[0], 18, 750, 16, INK, 'center'); o.tx('d (m)', X[1], 18, 750, 16, BLUE, 'center'); o.tx('t (s)', X[2], 18, 750, 16, BLUE, 'center'); o.tx('v (m/s)', X[3], 18, 750, 16, ACC, 'center');
      c.fillStyle = ACC; c.globalAlpha = .15; c.fillRect(4, Y(i) - R / 2, 250, 2 * R); c.globalAlpha = 1;
      for (q = 0; q <= 10; q++) { var on = q === i || q === i + 1; o.ln([[4, Y(q) + R / 2], [254, Y(q) + R / 2]], GRID, 1); o.tx(String(q), X[0], Y(q), 650, 16, on ? INK : MUT, 'center'); o.tx(String(10 * q), X[1], Y(q), on ? 800 : 600, 16, on ? ACC : INK, 'center'); o.tx(GATE_T[q].toFixed(2), X[2], Y(q), on ? 800 : 600, 16, on ? ACC : INK, 'center');
        if (q < 10 && q <= i) { y = Y(q) + R / 2; o.ln([[260, y - 12], [270, y - 12], [270, y + 12], [260, y + 12]], ACC, q === i ? 2.6 : 1.4); o.tx(GATE_V[q + 1].toFixed(2), X[3], y, q === i ? 850 : 650, q === i ? 19 : 16, ACC, 'center'); } }
      y = 458; x = 6;
    } else {                                       /* one column for each gate */
      var x0 = 138, dx = 130, Xc = function (j) { return x0 + 20 + j * dx; };
      o.tx('i', 60, 24, 750, 21, INK, 'center'); o.tx('d (m)', 60, 66, 750, 21, BLUE, 'center'); o.tx('t (s)', 60, 108, 750, 21, BLUE, 'center'); o.tx('v (m/s)', 60, 176, 750, 21, ACC, 'center');
      c.fillStyle = ACC; c.globalAlpha = .15; c.beginPath(); c.roundRect(Xc(i) - 56, 44, dx + 112, 86, 10); c.fill(); c.globalAlpha = 1;
      for (q = 0; q <= 10; q++) { var on2 = q === i || q === i + 1; o.tx(String(q), Xc(q), 24, 650, 21, on2 ? INK : MUT, 'center'); o.tx(String(10 * q), Xc(q), 66, on2 ? 800 : 600, 22, on2 ? ACC : INK, 'center'); o.tx(GATE_T[q].toFixed(2), Xc(q), 108, on2 ? 800 : 600, 22, on2 ? ACC : INK, 'center');
        if (q < 10 && q <= i) { x = Xc(q) + dx / 2; o.ln([[Xc(q) + 8, 136], [Xc(q) + 8, 147], [Xc(q) + dx - 8, 147], [Xc(q) + dx - 8, 136]], ACC, q === i ? 3 : 1.5); o.tx(GATE_V[q + 1].toFixed(2), x, 176, q === i ? 850 : 650, q === i ? 28 : 22, ACC, 'center'); } }
      y = 270; x = 120;
    }
    /* the equation with the two gates in it */
    var z = TALL ? 17 : 27, sub = function (b, e, col) { x += o.tx(b, x, y, 750, z, col) + 1; x += o.tx(e, x, y + z * .32, 700, z * .68, col) + 6; }, eq = function () { x += o.tx('=', x, y, 700, z, INK) + 9; };
    sub('v', String(i), ACC); eq(); x += o.frac(x, y, '' + (10 * i + 10) + ' − ' + 10 * i, GATE_T[i + 1].toFixed(2) + ' − ' + GATE_T[i].toFixed(2), z, INK); eq(); x += o.tx(GATE_V[i + 1].toFixed(2) + ' m/s', x, y, 850, z * 1.15, ACC) + 40;
    if (TALL) { x = 6; y += 62; }
    o.tx('gate ' + i + ' to gate ' + (i + 1) + (i ? '' : ' (0 is the start)'), x, y, 600, TALL ? 16 : 22, MUT);
    c.restore();
  }
  var s1 = slider(u.ctl, 'i', 0, 9, 1, i, function (v) { return String(v); }, function (v) { if (!s1) return; node._stop(); i = v; draw(); });
  stepper(node, 9, function (k) { return k < 2 ? 2600 : 1500; }, 3500, function (k) { i = k; s1.quiet(k); draw(); });
  node._draw = draw; s1.quiet(i); draw();
};

/* --- the sprint integrated: velocity times time for each interval, added up --- */
W.sprintBack = function (node) {
  var TALL = !!window.DECK_PORTRAIT, PRINT = /print-pdf/i.test(location.search), u = build(node), W_ = TALL ? 400 : 1500, H_ = TALL ? 800 : 440, ax = new Axes(u.cv, { w: W_, h: H_, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: W_, ymin: H_, ymax: 0 });
  var k = 3;
  function draw() {
    var c = ax.c, o = pen(c), z = TALL ? 16 : 20, i, P = TALL ? [{ x0: 42, x1: 394, y0: 40, y1: 270 }, { x0: 42, x1: 394, y0: 440, y1: 660 }] : [{ x0: 70, x1: 690, y0: 44, y1: 304 }, { x0: 850, x1: 1470, y0: 44, y1: 304 }];
    ax.clear(); c.save(); c.lineJoin = c.lineCap = 'round';
    var R = [[14, [0, 4, 8, 12], 'velocity (m/s)'], [108, [0, 20, 40, 60, 80, 100], 'position (m)']];
    function X(j, t) { return P[j].x0 + (P[j].x1 - P[j].x0) * t / 10; } function Y(j, v) { return P[j].y1 - v / R[j][0] * (P[j].y1 - P[j].y0); }
    [0, 1].forEach(function (j) { var p = P[j]; c.fillStyle = FILL; c.globalAlpha = .55; c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); c.globalAlpha = 1; o.tx(R[j][2], p.x0 - (TALL ? 38 : 60), p.y0 - 20, 750, z, INK);
      R[j][1].forEach(function (v) { o.ln([[p.x0, Y(j, v)], [p.x1, Y(j, v)]], v ? GRID : MUT, v ? 1 : 1.8); o.tx(String(v), p.x0 - 8, Y(j, v), 600, z - 1, MUT, 'right'); }); [0, 2, 4, 6, 8, 10].forEach(function (v) { o.tx(String(v), X(j, v), p.y1 + z, 600, z - 1, MUT, 'center'); }); o.tx('time (s)', (p.x0 + p.x1) / 2, p.y1 + z * 2.3, 650, z, INK, 'center'); });
    for (i = 1; i <= 10; i++) { var xa = X(0, GATE_T[i - 1]), xb = X(0, GATE_T[i]), y = Y(0, GATE_V[i]), on = i <= k, now = i === k; if (on) { c.fillStyle = now ? ACC : BLUE; c.globalAlpha = now ? .42 : .22; c.fillRect(xa, y, xb - xa, Y(0, 0) - y); c.globalAlpha = 1; o.ln([[xa, Y(0, 0)], [xa, y], [xb, y], [xb, Y(0, 0)]], now ? ACC : BLUE, 1.6); if (!TALL || i === 1 || i === k) o.tx(TALL ? '10' : '10 m', (xa + xb) / 2, Y(0, i === 1 ? 2 : 5), 750, TALL ? 15 : 18, now ? ACC : BLUE, 'center'); } o.ln([[xa + 1, y], [xb - 1, y]], ACC, 4); }
    for (i = 1; i <= 10; i++) o.dot(X(1, GATE_T[i]), Y(1, 10 * i), TALL ? 6 : 9, MUT, true);
    var L = [[X(1, 0), Y(1, 0)]]; for (i = 1; i <= k; i++) L.push([X(1, GATE_T[i]), Y(1, 10 * i)]); if (k) o.ln(L, BLUE, 3); L.forEach(function (q, j) { o.dot(q[0], q[1], TALL ? 5 : 7, j === k && k ? ACC : BLUE); });
    if (k) { var a = [X(1, GATE_T[k - 1]), Y(1, 10 * k - 10)], b = [X(1, GATE_T[k]), Y(1, 10 * k)]; o.ln([a, [b[0], a[1]], b], ACC, 2, [5, 4]); }
    o.dot(P[1].x1 - (TALL ? 176 : 236), P[1].y1 - (TALL ? 18 : 24), TALL ? 6 : 9, MUT, true); o.tx('the timing gates', P[1].x1 - (TALL ? 162 : 218), P[1].y1 - (TALL ? 17 : 23), 600, z, MUT);
    var y1 = TALL ? 346 : 396, y2 = TALL ? 736 : 396, q = z * 1.25, x = P[0].x0 - (TALL ? 38 : 60);
    if (k) { x += o.tx('v × Δt = ', x, y1, 700, q, INK); x += o.tx(GATE_V[k].toFixed(2) + ' × ' + (GATE_T[k] - GATE_T[k - 1]).toFixed(2) + ' = ', x, y1, 700, q, INK); o.tx('10.0 m', x, y1, 850, q * 1.1, ACC);
      x = P[1].x0 - (TALL ? 38 : 60); x += o.tx((10 * k - 10) + ' + ', x, y2, 700, q, INK); x += o.tx('10', x, y2, 850, q, ACC); o.tx(' = ' + 10 * k + ' m' + (k === 10 ? ', the whole race' : ''), x, y2, 800, q, INK); }
    else o.tx('add the strips one at a time', x, y1, 650, q, MUT);
    c.restore();
  }
  var s1 = slider(u.ctl, 'Strips added', 0, 10, 1, k, function (v) { return String(v); }, function (v) { if (!s1) return; node._stop(); k = v; draw(); });
  stepper(node, 10, function (j) { return j < 3 ? 1900 : 1000; }, 4500, function (j) { k = j; s1.quiet(j); draw(); });
  if (PRINT) k = 10; node._draw = draw; s1.quiet(k); draw();
};

/* --- 17. displacement → velocity → acceleration, by the slope between two points --- */
W.tripleSlope = function (node) {
  var TALL = !!window.DECK_PORTRAIT;
  var u = build(node), wrap = u.cv.parentNode.parentNode, col = el('div', 'i3-side');
  wrap.classList.add('i3');
  var side = el('div', 'icalc');
  col.appendChild(side); col.appendChild(u.ctl); wrap.appendChild(col);

  var ax = new Axes(u.cv, { w: 700, h: TALL ? 460 : 446, padl: 66, xmin: 0, xmax: 6.3, ymin: 0, ymax: 36 });
  var t = 0.4, playing = false, raf, dir = 1;
  var TOP = 8, BOT = 46, GAP = 16, PH = (ax.H - TOP - BOT - 2 * GAP) / 3;
  var P = [0, 1, 2].map(function (i) { var pt = TOP + i * (PH + GAP); return { pt: pt, pb: ax.H - pt - PH }; });

  var DT = 1;                                          /* the two points are 1 s apart */
  function panel(i, f, lo, hi, ticks, label, col, chord) {
    ax.setRange(0, 6.3, lo, hi); ax.pt = P[i].pt; ax.pb = P[i].pb;
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: ticks,
      xfmt: i < 2 ? function () { return ''; } : null,
      xlabel: i === 2 ? 'time (s)' : null, ylabel: label, ysize: 15 });
    ax.fn(f, { from: 0, to: 6, color: col, width: 2.6 });
    if (chord) {
      var a = [t, f(t)], b = [t + DT, f(t + DT)];
      ax.poly([a, [b[0], a[1]], b], { color: chord, width: 1.6, dash: [4, 4] });
      ax.poly([a, b], { color: chord, width: 4.4 }); ax.dots([a, b], { color: chord, r: 6.5 });
    }
  }
  /* the average over the interval is one number, so it is a flat piece */
  function flat(v, col) { ax.poly([[t, v], [t + DT, v]], { color: col, width: 7 }); return ax.Y(v); }
  function n2(v) { return v.toFixed(2).replace('-', '−'); }

  function draw() {
    var c = ax.c, d1 = D(t), d2 = D(t + DT), v1 = V(t), v2 = V(t + DT), va = (d2 - d1) / DT, aa = (v2 - v1) / DT, m = t + DT / 2;
    ax.clear();
    panel(0, D, -2, 36, [0, 16, 32], 'd (m)', INK, ACC); var y0 = ax.Y((d1 + d2) / 2);
    panel(1, V, -40, 16, [-36, -12, 12], 'v (m/s)', BLUE, VIO); var y1 = flat(va, ACC), y1b = ax.Y((v1 + v2) / 2);
    panel(2, A, -26, 16, [-24, 0, 12], 'a (m/s²)', GRN, null); var y2 = flat(aa, VIO);
    /* arrows carrying each slope down to the next graph */
    c.save(); c.lineWidth = 1.8;
    [[y0, y1, ACC, -5], [y1b, y2, VIO, 5]].forEach(function (q) { var x = ax.X(m) + q[3]; if (q[1] - q[0] < 26) return;
      c.strokeStyle = c.fillStyle = q[2]; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, q[0] + 10); c.lineTo(x, q[1] - 14); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.moveTo(x, q[1] - 5); c.lineTo(x - 5, q[1] - 15); c.lineTo(x + 5, q[1] - 15); c.closePath(); c.fill(); });
    c.restore();
    ax.pt = P[0].pt; ax.pb = P[0].pb;

    function fr(a, b) { return '<span class="fr"><span>' + a + '</span><span class="dn">' + b + '</span></span>'; }
    function par(v) { return v < 0 ? '(' + n2(v) + ')' : n2(v); }
    var tt = n2(t + DT) + ' − ' + n2(t);
    side.innerHTML =
      '<div class="icalc-h">from <span class="v">t = ' + n2(t) + ' s</span> to <span class="v">' + n2(t + DT) + ' s</span></div>' +
      '<div class="icalc-work">' +
        '<div class="icalc-t">slope of the displacement graph: average velocity</div>' +
        '<div class="icalc-eq">v = ' + fr('Δd', 'Δt') + ' = ' + fr(n2(d2) + ' − ' + par(d1), tt) + '</div>' +
        '<div class="icalc-eq">= <b>' + n2(va) + '</b> m/s</div>' +
        '<div class="icalc-t" style="margin-top:.6em">slope of the velocity graph: average acceleration</div>' +
        '<div class="icalc-eq">a = ' + fr('Δv', 'Δt') + ' = ' + fr(n2(v2) + ' − ' + par(v1), tt) + '</div>' +
        '<div class="icalc-eq">= <b style="color:' + VIO + '">' + n2(aa) + '</b> m/s²</div>' +
      '</div>';
  }

  var s1 = slider(u.ctl, 'First point', 0, 5, 0.02, t, function (v) { return v.toFixed(2) + ' s'; },
    function (v) { t = v; draw(); });
  var b = playBtn(u.ctl, '▶ Sweep');
  b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Sweep';
    if (playing) loop(); else cancelAnimationFrame(raf);
  });
  function loop() {
    t += dir * 0.016; if (t >= 5) { t = 5; dir = -1; } if (t <= 0) { t = 0; dir = 1; }
    s1.input.value = t; s1.sync();
    raf = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(raf); b.textContent = '▶ Sweep'; };
  node._draw = draw;
  draw();
};

/* --- 18. a video panel: click to play a YouTube clip inside the slide --- */
/*  The clip is not bundled — pick it once and the deck remembers it (localStorage).
    Set a default in index.html with  window.EPHE341_RACE_VIDEO = '<url or id>';       */
function ytId(v) {
  if (!v) return '';
  v = String(v).trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  var m = v.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : '';
}
W.video = function (node, d) {
  /* The race plays on the slide, from data-start seconds. YouTube only plays
     inside a page that comes from a website (a page opened as a file gets its
     "error 153"). So a deck opened as a file shows player.html from the public
     site, which holds the player. If that page cannot be reached (no internet,
     not pushed yet) the card links to the same moment on YouTube. */
  var id = ytId(d.video || window.EPHE341_RACE_VIDEO || 'ol9fiOAditk');
  var from = parseInt(d.start || 0, 10), web = /^https?:$/.test(window.location.protocol);
  var PLAYER = 'https://klimstram.github.io/Biomechanics-EPHE-341/course/lectures/03-calculus-and-kinematics/player.html';
  var viaSite = false;
  var wrap = el('div', 'ivideo');
  node.appendChild(wrap);
  function card() {
    wrap.innerHTML =
      '<a class="ivideo-card" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=' + id + (from ? '&t=' + from + 's' : '') + '">' +
        '<span class="ivideo-thumb">' +
          '<img src="https://img.youtube.com/vi/' + id + '/hqdefault.jpg" alt="" ' +
               'onerror="this.style.display=\'none\'">' +
          '<span class="ivideo-play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>' +
        '</span>' +
        '<span class="ivideo-cap">' +
          '<b>' + (d.title || 'Watch the race') + '</b>' +
          '<i>' + (d.note ? d.note + ' ' : '') + (web || viaSite ? 'Press play.' : 'Opens on YouTube at the start of the race.') + '</i>' +
        '</span>' +
      '</a>';
    if (web || viaSite) wrap.firstChild.addEventListener('click', function (e) { e.preventDefault(); play(); });
  }
  function play() {
    var f = document.createElement('iframe');
    f.className = 'ivideo-frame';
    f.title = d.title || 'Watch the race';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = viaSite ? PLAYER : 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0&start=' + from;
    var t = wrap.querySelector('.ivideo-thumb');
    t.innerHTML = ''; t.appendChild(f);
    var a = wrap.firstChild, box = el('div', 'ivideo-card');
    while (a.firstChild) box.appendChild(a.firstChild);
    wrap.replaceChild(box, a);
  }
  node._stop = function () { if (wrap.querySelector('iframe')) card(); };   /* leaving the slide stops it */
  node._draw = function () {};
  card();
  if (!web && window.fetch) {
    fetch(PLAYER, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      if (r.ok) { viaSite = true; card(); }
    }).catch(function () {});
  }
};

/* --- 19. the phone-accelerometer trial: integrate it, and watch the error integrate too --- */
/*  Raw data: 729 samples of accelerometerAccelerationY (G) at ~100 Hz, in data/imu.js.
    a = -9.81 (g - offset);  v and d are cumulative sums of a dt and v dt with the real dt.
    With the offset set to the resting reading the phone ends up where it started.
    Move the offset a few thousandths of a G and the double integration walks away.   */
function imuSeries(offset, raw) {
  var S = window.EPHE341_IMU, n = S.t.length, i;
  var a = new Array(n), v = new Array(n), d = new Array(n);
  for (i = 0; i < n; i++) a[i] = -9.81 * (S.g[i] - (raw ? 0 : offset));
  v[0] = 0; d[0] = 0;
  for (i = 1; i < n; i++) {
    var dt = S.t[i] - S.t[i - 1];
    v[i] = v[i - 1] + a[i - 1] * dt;
    d[i] = d[i - 1] + v[i - 1] * dt;
  }
  return { t: S.t, a: a, v: v, d: d, n: n };
}
function niceRange(arr) {
  var lo = Infinity, hi = -Infinity, i;
  for (i = 0; i < arr.length; i++) { if (arr[i] < lo) lo = arr[i]; if (arr[i] > hi) hi = arr[i]; }
  if (lo === hi) { lo -= 1; hi += 1; }
  var pad = (hi - lo) * 0.12;
  return [lo - pad, hi + pad];
}
function axisTicks(lo, hi) {
  var span = hi - lo, mag = Math.pow(10, Math.floor(Math.log(span / 4) / Math.LN10));
  var step = mag;
  [1, 2, 2.5, 5, 10].some(function (m) { if (span / (mag * m) <= 5) { step = mag * m; return true; } return false; });
  var out = [], v = Math.ceil(lo / step) * step;
  for (; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : Math.round(v * 1e6) / 1e6);
  return out;
}

W.imu = function (node, d) {
  if (!window.EPHE341_IMU) { node.innerHTML = '<p class="small muted">Trial data not loaded.</p>'; return; }
  var S = window.EPHE341_IMU;
  var panels = (d.panels || 'avd').split('');
  var controls = d.controls === '1';
  /* data-video="1" offers the video record of the same trial as an overlay,
     read on the accelerometer's clock — the mirror of the button the video
     slides carry for the accelerometer. */
  var canVid = d.video === '1' && !!window.EPHE341_VIDEO;
  var showVid = false;
  var u = build(node);
  var side = null;
  if (controls) {
    u.cv.parentNode.parentNode.classList.add('isplit', 'iimu');
    side = el('div', 'icalc');
    u.cv.parentNode.parentNode.insertBefore(side, u.ctl);
  }

  var multi = panels.length > 1;
  var H = controls ? 392 : (panels.length === 1 ? 236 : 330);
  var Wd = controls ? 860 : (panels.length === 1 ? 580 : 900);
  var ax = new Axes(u.cv, { w: Wd, h: H, padl: multi ? 74 : 86, xmin: -0.1, xmax: 7.4, ymin: 0, ymax: 1 });
  var out = readout(u.ctl);

  var N = S.t.length, TEND = S.t[N - 1];
  /* data-scrub="0" drops the time slider and the replay button (the whole
     trial is shown at once); data-rawpick="0" drops the raw/offset choice,
     leaving the assumed resting value as the only thing to play with. */
  var scrub = d.scrub !== '0', rawpick = d.rawpick !== '0';
  var offset = S.rest, raw = (d.mode === 'raw'), t = TEND, series;
  var playing = false, rafId = null, last = 0;

  var META = {
    a: { label: multi ? 'a (m/s²)' : 'acceleration (m/s²)', col: function () { return ORG; } },
    v: { label: multi ? 'v (m/s)'  : 'velocity (m/s)',      col: function () { return BLUE; } },
    d: { label: multi ? 'd (m)'    : 'position (m)',        col: function () { return GRN; } }
  };

  function layout() {
    var top = 12, bottom = 46, gap = 16;
    var avail = H - top - bottom - gap * (panels.length - 1);
    var ph = avail / panels.length, out = [];
    for (var i = 0; i < panels.length; i++) {
      var pt = top + i * (ph + gap);
      out.push({ pt: pt, pb: H - (pt + ph) });
    }
    return out;
  }

  function idxAt(tv) {
    var i = Math.round(tv / (TEND / (N - 1)));
    return Math.max(0, Math.min(N - 1, i));
  }

  function draw() {
    series = imuSeries(offset, raw);
    var P = layout(), i;
    ax.clear();
    panels.forEach(function (k, pi) {
      var m = META[k], arr = series[k], r = niceRange(arr);
      ax.setRange(-0.1, 7.4, r[0], r[1]);
      ax.pt = P[pi].pt; ax.pb = P[pi].pb;
      ax.frame({
        grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7],
        yticks: axisTicks(r[0], r[1]),
        xlabel: pi === panels.length - 1 ? 'time (s)' : null,
        ylabel: m.label, ysize: multi ? 13 : null,
        yfmt: function (v) { return Math.abs(v) >= 100 ? v.toFixed(0) : (Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2)); }
      });
      var pts = [], step = Math.max(1, Math.floor(N / 900));
      for (i = 0; i < N; i += step) pts.push([series.t[i], arr[i]]);
      if (pts[pts.length - 1][0] < TEND) pts.push([TEND, arr[N - 1]]);
      var cut = idxAt(t);
      var shown = pts.filter(function (p) { return p[0] <= t; });
      ax.poly(pts, { color: SOFT, width: 1.1 });
      ax.poly(shown, { color: m.col(), width: 2.2 });

      /* the video record of the same trial, on the accelerometer's own clock */
      if (showVid) {
        var vf = videoAligned(k, window.EPHE341_VIDEO ? window.EPHE341_VIDEO.imuLag : 0);
        if (vf) {
          var vp = [], q;
          for (q = 0; q <= 240; q++) {
            var tq = -0.1 + 7.5 * q / 240, vv = vf(tq);
            vp.push(vv == null ? null : [tq, vv]);
          }
          ax.poly(vp, { color: VIO, width: 2, dash: [6, 4] });
          ax.text('▪ video', ax.W - ax.pr - 4, P[pi].pt + 12,
            { px: true, size: 12.5, weight: '700', color: VIO, align: 'right', base: 'top' });
        }
      }

      ax.poly([[t, r[0]], [t, arr[cut]]], { color: ACC, width: 1.4, dash: [4, 3] });
      ax.dots([[t, arr[cut]]], { color: ACC, r: 5 });
    });
    ax.pt = P[0].pt; ax.pb = P[0].pb;

    var c = idxAt(t), endD = series.d[N - 1];
    if (side) {
      side.innerHTML =
        '<div class="icalc-h">at <span class="v">t = ' + t.toFixed(2) + ' s</span></div>' +
        '<div class="icalc-work">' +
          '<div class="icalc-t">measured</div>' +
          '<div class="icalc-eq">g = <b>' + S.g[c].toFixed(4) + '</b> G</div>' +
          '<div class="icalc-t" style="margin-top:.45em">offset removed, converted</div>' +
          '<div class="icalc-eq">a = −9.81 (g ' + (offset < 0 ? '+ ' : '− ') +
          Math.abs(offset).toFixed(4) + ') = <b>' + series.a[c].toFixed(2) + '</b> m/s²</div>' +
        '</div>' +
        '<div class="icalc-vals">' +
          '<div><span>a</span><b>' + series.a[c].toFixed(2) + '</b></div>' +
          '<div><span>v</span><b>' + series.v[c].toFixed(2) + '</b></div>' +
          '<div><span>d</span><b>' + series.d[c].toFixed(2) + '</b></div>' +
        '</div>' +
        '<div class="idrift' + (Math.abs(endD + 0.46) > 0.1 ? ' bad' : ' ok') + '">' +
          '<span>where the phone ends up</span><b>' +
          (Math.abs(endD) > 999 ? endD.toFixed(0) : endD.toFixed(2)) + ' m</b>' +
          '<i>' + (raw
            ? 'gravity was never removed — the whole trace is integrated twice'
            : 'the video shows it stopped at −0.46 m') + '</i>' +
        '</div>';
    }

    out.innerHTML =
      (raw ? '<b class="r">Raw signal</b> — gravity still in it' : '<b class="g">Offset removed</b>') +
      ' &nbsp;·&nbsp; a = <b>' + series.a[c].toFixed(2) + '</b> m/s²' +
      ' &nbsp;·&nbsp; v = <b>' + series.v[c].toFixed(2) + '</b> m/s' +
      ' &nbsp;·&nbsp; d = <b class="r">' + (Math.abs(series.d[c]) > 999 ? series.d[c].toFixed(0) : series.d[c].toFixed(2)) + '</b> m' +
      '<span class="hint">a phone moved down by hand, 729 samples at 100 Hz · ' +
      'faint line = the whole trial, solid = up to the cursor</span>';
  }

  var ctlRow = null;
  if (controls && rawpick) {
    var seg = el('div', 'iseg');
    [['off', 'Offset removed'], ['raw', 'Raw signal']].forEach(function (pair) {
      var btn = el('button', 'iseg-b' + ((pair[0] === 'raw') === raw ? ' on' : ''), pair[1]);
      btn.addEventListener('click', function () {
        raw = pair[0] === 'raw';
        Array.prototype.forEach.call(seg.children, function (x) { x.classList.remove('on'); });
        btn.classList.add('on'); draw();
      });
      seg.appendChild(btn);
    });
    ctlRow = el('div', 'ictl-row');
    u.ctl.appendChild(ctlRow);
    ctlRow.appendChild(seg);
  }
  if (controls) {
    slider(u.ctl, 'Assumed resting value', S.rest - 0.02, S.rest + 0.02, 0.0005, S.rest,
      function (v) { return v.toFixed(4) + ' G'; }, function (v) { offset = v; draw(); },
      { scale: 5, tick: function (v) { return v.toFixed(3); } });
  }

  if (canVid) {
    if (!ctlRow) { ctlRow = el('div', 'ictl-row'); u.ctl.appendChild(ctlRow); }
    var vb = el('button', 'ibtn', 'Overlay the video');
    vb.addEventListener('click', function () {
      showVid = !showVid;
      vb.classList.toggle('on', showVid);
      vb.textContent = showVid ? 'Hide the video' : 'Overlay the video';
      draw();
    });
    ctlRow.appendChild(vb);
  }

  var s1 = !scrub ? null : slider(u.ctl, 'Time', 0, TEND, 0.01, t,
    function (v) { return v.toFixed(2) + ' s'; }, function (v) { t = v; draw(); });
  var b = !scrub ? null : playBtn(ctlRow || u.ctl, '▶ Replay the trial');
  if (b) b.addEventListener('click', function () {
    playing = !playing; b.textContent = playing ? '❚❚ Pause' : '▶ Replay the trial';
    if (playing) { if (t >= TEND) { t = 0; s1.set(0); } last = 0; rafId = requestAnimationFrame(loop); }
    else cancelAnimationFrame(rafId);
  });
  function loop(ts) {
    if (!last) last = ts;
    t = Math.min(TEND, t + (ts - last) / 1000);
    last = ts; s1.input.value = t; s1.sync();
    if (t >= TEND) { playing = false; if (b) b.textContent = '↻ Replay'; return; }
    rafId = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(rafId); if (b) b.textContent = '▶ Replay the trial'; };
  node._draw = draw;
  draw();
};


/* --- video (Tracker) kinematics of the drop trial -------------------
   Digitised from the three Tracker plots in the original deck.
   data-panels : any of y v a          data-controls : "1" -> side working
   data-imu    : "1" -> offer the accelerometer trial as an overlay
   ------------------------------------------------------------------ */
/* The reverse of imuAligned: the video series read on the accelerometer's clock,
   so the two can be drawn on one pair of axes from either side. */
function videoAligned(kind, lag) {
  var S = window.EPHE341_VIDEO; if (!S) return null;
  var key = kind === 'd' ? 'y' : kind;
  var arr = S[key]; if (!arr) return null;
  return function (ti) {
    var tv = ti - lag, n = S.n, dt = 1 / S.fps;
    if (tv < 0 || tv > S.t[n - 1]) return null;
    var i = Math.max(0, Math.min(n - 2, Math.floor(tv / dt)));
    var f = (tv - S.t[i]) / dt;
    return arr[i] + (arr[i + 1] - arr[i]) * f;
  };
}

function imuAligned(kind, lag) {
  var S = window.EPHE341_IMU; if (!S) return null;
  var s = imuSeries(S.rest, false), key = kind === 'y' ? 'd' : kind;
  return function (tv) {
    var x = tv + lag, n = s.n, dt = s.t[n - 1] / (n - 1);
    var i = Math.max(0, Math.min(n - 2, Math.floor(x / dt)));
    var f = (x - s.t[i]) / dt;
    return s[key][i] + (s[key][i + 1] - s[key][i]) * f;
  };
}

W.vkin = function (node, d) {
  var S = window.EPHE341_VIDEO;
  if (!S) { node.innerHTML = '<p class="small muted">Video data not loaded.</p>'; return; }
  var panels = (d.panels || 'yva').split('');
  var controls = d.controls === '1';
  var canImu = d.imu === '1' && !!window.EPHE341_IMU;

  var DT = 1 / S.fps, N = S.n, TEND = S.t[N - 1];
  var u = build(node);
  var side = null;
  if (controls) {
    u.cv.parentNode.parentNode.classList.add('isplit', 'iimu');
    side = el('div', 'icalc');
    u.cv.parentNode.parentNode.insertBefore(side, u.ctl);
  }

  var multi = panels.length > 1;
  /* one panel on its own gets the full width of the slide — that is the case
     where the accelerometer is overlaid on the video and the two traces are
     the whole point of the slide. */
  var solo = panels.length === 1 && !controls;
  var H = controls ? 520 : (solo ? 430 : (panels.length === 2 ? 320 : 380));
  var Wd = controls ? 980 : (solo ? 980 : 900);
  var ax = new Axes(u.cv, { w: Wd, h: H, padl: multi ? 74 : 86, xmin: -0.05, xmax: TEND + 0.05, ymin: 0, ymax: 1 });
  var out = readout(u.ctl);

  var k0 = N - 1, kbest = null;
  for (var q0 = 0; q0 < N; q0++) {
    if (S.v[q0] != null && (kbest === null || S.v[q0] < S.v[kbest])) kbest = q0;
  }
  if (kbest !== null) k0 = kbest;
  /* v and a are always recomputed from the measured y by a one-frame finite
     difference — that is the method the lecture teaches, and Tracker's own
     columns and the wider windows were a choice nobody needed to make. */
  /* data-overlay="1" starts with the accelerometer already drawn over the video
     trace, time-aligned by S.imuLag — the two instruments on one pair of axes. */
  /* data-scrub="0": no frame slider and no play button — the whole trace is
     shown at once and the only control left is the accelerometer overlay. */
  var scrub = d.scrub !== '0';
  var k = scrub ? k0 : N - 1, h = 1, showImu = (d.overlay === '1') && canImu, derived = true;
  var playing = false, rafId = null, last = 0;

  var META = {
    y: { lab: multi ? 'y (m)' : 'position y (m)',       col: function () { return GRN; } },
    v: { lab: multi ? 'v (m/s)' : 'velocity (m/s)',     col: function () { return BLUE; } },
    a: { lab: multi ? 'a (m/s²)' : 'acceleration (m/s²)', col: function () { return ORG; } }
  };

  /* Tracker's own numbers, and the ones we recompute live from y */
  function fd(src, i, step) {
    var lo = i - step, hi = i + step;
    if (lo < 0 || hi >= N || src[lo] == null || src[hi] == null) return null;
    return (src[hi] - src[lo]) / (2 * step * DT);
  }
  function build_() {
    var v = new Array(N), a = new Array(N), i;
    for (i = 0; i < N; i++) v[i] = fd(S.y, i, h);
    for (i = 0; i < N; i++) a[i] = fd(v, i, h);
    return { y: S.y, v: v, a: a };
  }
  var DER = build_();
  function cur() { return derived ? { y: S.y, v: DER.v, a: DER.a } : S; }

  function layout() {
    var top = 12, bottom = 46, gap = 16;
    var avail = H - top - bottom - gap * (panels.length - 1);
    var ph = avail / panels.length, o = [];
    for (var i = 0; i < panels.length; i++) {
      var pt = top + i * (ph + gap);
      o.push({ pt: pt, pb: H - (pt + ph) });
    }
    return o;
  }

  function draw() {
    var P = layout(), src = cur();
    ax.clear();
    panels.forEach(function (key, pi) {
      var m = META[key], arr = src[key];
      var vals = arr.filter(function (q) { return q != null && isFinite(q); });
      var imuF = (showImu && canImu) ? imuAligned(key, S.imuLag) : null;
      if (imuF) for (var q = 0; q < N; q++) vals.push(imuF(S.t[q]));
      var r = niceRange(vals);
      ax.setRange(-0.05, TEND + 0.05, r[0], r[1]);
      ax.pt = P[pi].pt; ax.pb = P[pi].pb;
      ax.frame({
        grid: true, zero: true, xticks: [0, 0.5, 1, 1.5, 2, 2.5, 3],
        yticks: axisTicks(r[0], r[1]),
        xlabel: pi === panels.length - 1 ? 'time (s)' : null,
        ylabel: m.lab, ysize: multi ? 13 : null,
        yfmt: function (v) { return Math.abs(v) >= 10 ? v.toFixed(0) : (Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2)); }
      });
      if (imuF) {
        var ip = [];
        for (var j = 0; j <= 300; j++) { var tv = TEND * j / 300; ip.push([tv, imuF(tv)]); }
        ax.poly(ip, { color: VIO, width: 1.9, dash: [6, 4] });
      }
      var all = [], shown = [];
      for (var i = 0; i < N; i++) {
        if (arr[i] == null || !isFinite(arr[i])) continue;
        all.push([S.t[i], arr[i]]);
        if (i <= k) shown.push([S.t[i], arr[i]]);
      }
      ax.poly(all, { color: SOFT, width: 1.1 });
      ax.poly(shown, { color: m.col(), width: 2.2 });
      ax.dots(shown.filter(function (p, i2) { return i2 % 1 === 0; }), { color: m.col(), r: 2.2 });
      if (scrub && arr[k] != null && isFinite(arr[k])) {
        ax.poly([[S.t[k], r[0]], [S.t[k], arr[k]]], { color: ACC, width: 1.4, dash: [4, 3] });
        ax.dots([[S.t[k], arr[k]]], { color: ACC, r: 5 });
      }
      if (imuF && pi === 0) {
        ax.text('■ video', ax.W - ax.pr - 4, P[pi].pt + 12,
                { px: true, align: 'right', size: 13, color: m.col() });
        ax.text('▬ ▬ accelerometer', ax.W - ax.pr - 4, P[pi].pt + 28,
                { px: true, align: 'right', size: 13, color: VIO });
      }
    });
    ax.pt = P[0].pt; ax.pb = P[0].pb;

    var src2 = cur();
    function f(q, n) { return (q == null || !isFinite(q)) ? '—' : q.toFixed(n == null ? 3 : n); }
    function has(z) { return panels.indexOf(z) >= 0; }

    if (side) {
      var lo = k - h, hi = k + h, ok = lo >= 0 && hi < N;
      var vhat = fd(S.y, k, h), ahat = fd(DER.v, k, h);
      var imuA = canImu ? imuAligned('a', S.imuLag)(S.t[k]) : null;
      side.innerHTML =
        '<div class="icalc-h">frame <span class="v">' + k + '</span> · t = <span class="v">' +
          S.t[k].toFixed(3) + ' s</span></div>' +
        '<div class="icalc-work">' +
          '<div class="icalc-t">velocity from the video positions</div>' +
          '<div class="icalc-eq">v = (y<sub>' + (k + h) + '</sub> − y<sub>' + (k - h) + '</sub>) / ' +
            (2 * h * DT).toFixed(4) + ' s</div>' +
          '<div class="icalc-eq">= (' + (ok ? f(S.y[hi]) : '—') + ' − ' + (ok ? f(S.y[lo]) : '—') +
            ') / ' + (2 * h * DT).toFixed(4) + ' = <b>' + f(vhat) + '</b> m/s</div>' +
          '<div class="icalc-t" style="margin-top:.45em">acceleration from those velocities</div>' +
          '<div class="icalc-eq">a = (v<sub>' + (k + h) + '</sub> − v<sub>' + (k - h) + '</sub>) / ' +
            (2 * h * DT).toFixed(4) + ' = <b>' + f(ahat, 2) + '</b> m/s²</div>' +
        '</div>' +
        '<div class="icalc-vals">' +
          '<div><span>y</span><b>' + f(S.y[k]) + '</b></div>' +
          '<div><span>v</span><b>' + f(src2.v[k]) + '</b></div>' +
          '<div><span>a</span><b>' + f(src2.a[k], 2) + '</b></div>' +
        '</div>' +
        (canImu
          ? '<div class="idrift ' + (imuA != null && ahat != null && Math.abs(imuA - ahat) < 0.8 ? 'ok' : 'bad') + '">' +
            '<span>accelerometer at the same instant</span><b>' + f(imuA, 2) + ' m/s²</b>' +
            '<i>' + (ahat == null ? 'no video estimate at this frame'
              : 'video says ' + f(ahat, 2) + ' — two independent instruments, ' +
                Math.abs(imuA - ahat).toFixed(2) + ' m/s² apart') + '</i></div>'
          : '');
    }

    out.innerHTML =
      (scrub ? 'frame <b>' + k + '</b> &nbsp;·&nbsp; t = <b>' + S.t[k].toFixed(2) + '</b> s'
             : 'the whole drop, end to end') +
      (!scrub ? '' :
      (has('y') || controls ? ' &nbsp;·&nbsp; y = <b>' + f(S.y[k]) + '</b> m' : '')) +
      (!scrub ? '' :
      (has('v') || controls ? ' &nbsp;·&nbsp; v = <b>' + f(src2.v[k]) + '</b> m/s' : '')) +
      (!scrub ? '' :
      (has('a') || controls ? ' &nbsp;·&nbsp; a = <b>' + f(src2.a[k], 2) + '</b> m/s²' : '')) +
      (controls ? '' :
        '<span class="hint">' + N + ' frames at ' + S.fps + ' fps, digitised from the Tracker plots · ' +
        (derived ? 'v and a computed from the measured y by finite difference over ±' + h + ' frame'
                 : 'v and a as Tracker reported them') + '</span>');
  }

  var row = el('div', 'ictl-row');
  u.ctl.appendChild(row);

  if (canImu) {
    var ib = el('button', 'ibtn' + (showImu ? ' on' : ''),
                showImu ? 'Hide accelerometer' : 'Overlay accelerometer');
    ib.addEventListener('click', function () {
      showImu = !showImu;
      ib.classList.toggle('on', showImu);
      ib.textContent = showImu ? 'Hide accelerometer' : 'Overlay accelerometer';
      draw();
    });
    row.appendChild(ib);
  }
  var s1 = !scrub ? null : slider(u.ctl, 'Frame', 0, N - 1, 1, k,
    function (v) { return (v / S.fps).toFixed(2) + ' s'; },
    function (v) { k = Math.round(v); draw(); });
  var pb = !scrub ? null : playBtn(row, '▶ Play the drop');
  if (pb) pb.addEventListener('click', function () {
    playing = !playing; pb.textContent = playing ? '❚❚ Pause' : '▶ Play the drop';
    if (playing) { if (k >= N - 1) { k = 0; s1.set(0); } last = 0; rafId = requestAnimationFrame(loop); }
    else cancelAnimationFrame(rafId);
  });
  function loop(ts) {
    if (!last) last = ts;
    if (ts - last >= 1000 / S.fps) {
      last = ts; k = Math.min(N - 1, k + 1); s1.input.value = k; s1.sync();
      if (k >= N - 1) { playing = false; if (pb) pb.textContent = '↻ Replay'; return; }
    }
    rafId = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(rafId); if (pb) pb.textContent = '▶ Play the drop'; };
  node._draw = draw;
  draw();
};


/* --- golf: a real motion-capture swing, and the club head's kinematics ---
   CMU Graphics Lab Motion Capture Database, subject 64 trial 01: 45 optical
   markers at 120 Hz, three of them on the club shaft. data/golf.js holds the
   frontal-plane projection of the joints plus the full 3D club-head position.
   Nothing here is modelled — s, v, a, θ, ω and α are all finite differences
   of the measured club-head positions, which is the point of the slide.
   data-mode : head | club
   ------------------------------------------------------------------ */
var GOLF = null;
function golfData() {
  if (GOLF) return GOLF;
  var S = window.EPHE341_GOLF;
  if (!S) return null;
  var N = S.n, DT = 1 / S.fps, i;
  var G = { n: N, dt: DT, fps: S.fps, kI: S.kImpact, kTop: S.kTop,
            clubLen: S.clubLen, J: {}, t: [] };
  for (i = 0; i < N; i++) G.t.push(i * DT);
  ['head', 'neck', 'lsho', 'rsho', 'lelb', 'relb', 'lwr', 'rwr', 'hand',
   'lhip', 'rhip', 'pel', 'lkne', 'rkne', 'lank', 'rank', 'ltoe', 'rtoe',
   'lhee', 'rhee', 'tip'].forEach(function (k) { G.J[k] = S[k]; });
  /* shaft angle in the frontal plane, unwrapped: 0 = club straight down */
  var th = [], prev = 0;
  for (i = 0; i < N; i++) {
    var dx = S.tip[0][i] - S.hand[0][i], dy = S.tip[1][i] - S.hand[1][i];
    var a = Math.atan2(dx, -dy);
    if (i) { while (a - prev > Math.PI) a -= 2 * Math.PI;
             while (prev - a > Math.PI) a += 2 * Math.PI; }
    th.push(a); prev = a;
  }
  G.thRaw = th;
  G.p3 = S.tip3; G.h3 = S.hand3;
  return (GOLF = G);
}

/* every curve is a finite difference of the measured positions, with a
   selectable window — the same trade-off as the video slides */
function golfDerive(G, h) {
  var N = G.n, DT = G.dt, i, j;
  function fd(a) {
    var o = new Array(N);
    for (i = 0; i < N; i++) {
      var lo = Math.max(0, i - h), hi = Math.min(N - 1, i + h);
      o[i] = (a[hi] - a[lo]) / ((hi - lo) * DT);
    }
    return o;
  }
  var vx = fd(G.p3[0]), vy = fd(G.p3[1]), vz = fd(G.p3[2]);
  var v = [], s = [0], acc = 0;
  for (i = 0; i < N; i++) v.push(Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]));
  for (i = 1; i < N; i++) {
    acc += Math.sqrt(Math.pow(G.p3[0][i] - G.p3[0][i - 1], 2) +
                     Math.pow(G.p3[1][i] - G.p3[1][i - 1], 2) +
                     Math.pow(G.p3[2][i] - G.p3[2][i - 1], 2));
    s.push(acc);
  }
  var hvx = fd(G.h3[0]), hvy = fd(G.h3[1]), hvz = fd(G.h3[2]), hv = [];
  for (i = 0; i < N; i++) hv.push(Math.sqrt(hvx[i] * hvx[i] + hvy[i] * hvy[i] + hvz[i] * hvz[i]));
  var th = [], t0 = G.thRaw[0];
  for (i = 0; i < N; i++) th.push(G.thRaw[i] - t0);
  var om = fd(G.thRaw), al = fd(om);
  return { s: s, v: v, at: fd(v), th: th, om: om, al: al, hv: hv };
}

W.golf = function (node, d) {
  var G = golfData();
  if (!G) { node.innerHTML = '<p class="small muted">Motion capture data not loaded.</p>'; return; }
  var mode = d.mode || 'head';

  var wrap = el('div', 'iwrap');
  var stage = el('div', 'istage igolf');
  var cvA = el('canvas'), cvB = el('canvas');
  var boxA = el('div', 'igolf-fig'), boxB = el('div', 'igolf-gr');
  boxA.appendChild(cvA); boxB.appendChild(cvB);
  stage.appendChild(boxA); stage.appendChild(boxB);
  var ctl = el('div', 'ictls');
  wrap.appendChild(stage); wrap.appendChild(ctl);
  node.appendChild(wrap);

  var GH = 366;
  var fig = new Axes(cvA, { w: 424, h: GH, padl: 0, padr: 0, padt: 0, padb: 0,
                            xmin: -1.58, xmax: 1.48, ymin: -0.10, ymax: 2.54 });
  var gr  = new Axes(cvB, { w: 600, h: GH, padl: 82, padr: 14, xmin: 0, xmax: 1, ymin: 0, ymax: 1 });
  var out = readout(ctl);

  /* start at the takeaway, not at impact — the swing should play from the top */
  var h = 2, D = golfDerive(G, h), k = 0, ideal = false;
  var playing = false, rafId = null, last = 0, SLOMO = 8;
  var TEND = G.t[G.n - 1];

  var PANELS = {
    head: [
      { key: 's',  lab: 'path s (m)',     col: function () { return GRN; },  dec: 2 },
      { key: 'v',  lab: 'speed (m/s)',    col: function () { return BLUE; }, dec: 1 },
      { key: 'at', lab: 'd|v|/dt (m/s²)', col: function () { return ORG; },  dec: 0 }
    ],
    club: [
      { key: 'th', lab: 'θ (rad)',        col: function () { return GRN; },  dec: 2 },
      { key: 'om', lab: 'ω (rad/s)',      col: function () { return BLUE; }, dec: 1 },
      { key: 'al', lab: 'α (rad/s²)',     col: function () { return ORG; },  dec: 0 }
    ]
  };

  /* the original slide's assumption: α held constant over the downswing,
     sweeping the same angle in the same time. Drawn dashed for comparison. */
  function idealAt(key, i) {
    var kT = G.kTop, kIm = G.kI;
    if (i < kT) return null;
    var tt = (i - kT) * G.dt, TT = (kIm - kT) * G.dt;
    var sweep = D.th[kIm] - D.th[kT], A = 2 * sweep / (TT * TT);
    if (key === 'al') return A;
    if (key === 'om') return A * tt;
    return D.th[kT] + 0.5 * A * tt * tt;
  }

  /* ---------- the skeleton ---------- */
  function J(n, i) { return [G.J[n][0][i], G.J[n][1][i]]; }
  function seg(c, a, b, col, w) {
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(fig.X(a[0]), fig.Y(a[1]));
    c.lineTo(fig.X(b[0]), fig.Y(b[1])); c.stroke();
  }
  function marker(c, p, r, col) {
    c.fillStyle = col; c.beginPath(); c.arc(fig.X(p[0]), fig.Y(p[1]), r, 0, 7); c.fill();
  }
  function clubAt(i, c, col, w, headCol) {
    var a = J('hand', i), b = J('tip', i);
    seg(c, a, b, col, w);
    c.fillStyle = headCol || col;
    var ang = Math.atan2(fig.Y(b[1]) - fig.Y(a[1]), fig.X(b[0]) - fig.X(a[0]));
    c.save(); c.translate(fig.X(b[0]), fig.Y(b[1])); c.rotate(ang);
    c.fillRect(-2, -5, 10, 10); c.restore();
  }

  function drawFigure() {
    var c = fig.c, i;
    fig.clear();
    c.strokeStyle = PANEL; c.lineWidth = 2;
    c.beginPath(); c.moveTo(fig.X(-0.85), fig.Y(0) + 0.5);
    c.lineTo(fig.X(0.85), fig.Y(0) + 0.5); c.stroke();
    c.fillStyle = MUT; c.globalAlpha = .9;
    c.beginPath(); c.arc(fig.X(0), fig.Y(0.021), 4.2, 0, 7); c.fill(); c.globalAlpha = 1;

    var pts = [], j;
    for (j = 0; j < G.n; j++) pts.push(J('tip', j));
    fig.poly(pts, { color: SOFT, width: 1, dash: [3, 5] });

    var step = Math.max(1, Math.round(G.n / 30));
    for (i = 0; i < G.n; i += step) if (i > k) { c.globalAlpha = .12; clubAt(i, c, SOFT, 1.4, SOFT); }
    for (i = 0; i < G.n; i += step) if (i <= k) {
      c.globalAlpha = 0.26 + 0.46 * (i / Math.max(1, k));
      clubAt(i, c, DEEP, 1.7, MUTED_ACC);
    }
    c.globalAlpha = 1;
    fig.poly(pts.slice(0, k + 1), { color: ACC, width: 2.1 });

    var sk = INK, tr = SOFT, mk = ACC;
    c.save(); c.fillStyle = PANEL; c.globalAlpha = .7;
    c.beginPath(); c.ellipse(fig.X(0), fig.Y(0.012), Math.abs(fig.X(0.48) - fig.X(0)), 4, 0, 0, 7);
    c.fill(); c.restore();

    /* trunk mass, so the rotation reads */
    c.save(); c.fillStyle = FILL0; c.beginPath();
    [J('rhip', k), J('lhip', k), J('lsho', k), J('rsho', k)].forEach(function (p, n) {
      n ? c.lineTo(fig.X(p[0]), fig.Y(p[1])) : c.moveTo(fig.X(p[0]), fig.Y(p[1]));
    });
    c.closePath(); c.fill(); c.restore();

    seg(c, J('rhee', k), J('rtoe', k), tr, 3.6);
    seg(c, J('lhee', k), J('ltoe', k), sk, 3.8);
    seg(c, J('rank', k), J('rhee', k), tr, 3.4);
    seg(c, J('lank', k), J('lhee', k), sk, 3.6);
    seg(c, J('rank', k), J('rkne', k), tr, 4.4); seg(c, J('rkne', k), J('rhip', k), tr, 4.8);
    seg(c, J('lank', k), J('lkne', k), sk, 5);   seg(c, J('lkne', k), J('lhip', k), sk, 5.4);
    seg(c, J('rhip', k), J('lhip', k), sk, 5.4);
    seg(c, J('pel', k),  J('neck', k), sk, 5.6);
    seg(c, J('rsho', k), J('lsho', k), sk, 5.4);
    seg(c, J('neck', k), J('head', k), sk, 3.6);
    c.strokeStyle = sk; c.lineWidth = 3.6;
    c.beginPath(); c.arc(fig.X(J('head', k)[0]), fig.Y(J('head', k)[1] + 0.025),
                         Math.abs(fig.X(0.098) - fig.X(0)), 0, 7); c.stroke();
    seg(c, J('rsho', k), J('relb', k), tr, 4); seg(c, J('relb', k), J('rwr', k), tr, 4);
    seg(c, J('lsho', k), J('lelb', k), BLUE, 4.8); seg(c, J('lelb', k), J('lwr', k), BLUE, 4.8);
    clubAt(k, c, INK, 3.4, ACC);
    ['rank', 'lank', 'rkne', 'lkne', 'rhip', 'lhip', 'pel', 'neck', 'rsho', 'lsho',
     'relb', 'lelb', 'rwr', 'lwr', 'head'].forEach(function (n) { marker(c, J(n, k), 2.7, mk); });
    marker(c, J('tip', k), 3.6, ACC);

    fig.text('CMU mocap · subject 64, swing 1 · 120 Hz', 12, fig.H - 3,
             { px: true, size: 12.5, weight: '600', color: MUT, base: 'bottom' });
    fig.text('club head ' + D.v[k].toFixed(1) + ' m/s', fig.W - 10, 14,
             { px: true, size: 15, weight: '800', color: ACC, align: 'right', base: 'top' });
    if (Math.abs(k - G.kI) <= 1) fig.text('impact', fig.W - 10, 33,
             { px: true, size: 12.5, weight: '700', color: MUT, align: 'right', base: 'top' });
  }

  /* ---------- the graphs ---------- */
  function layout() {
    var top = 10, bottom = 44, gap = 14, ph = (GH - top - bottom - gap * 2) / 3, o = [], i;
    for (i = 0; i < 3; i++) { var pt = top + i * (ph + gap); o.push({ pt: pt, pb: GH - (pt + ph) }); }
    return o;
  }
  function drawGraphs() {
    var L = layout(), pan = PANELS[mode], i;
    gr.clear();
    pan.forEach(function (m, pi) {
      var arr = D[m.key], vals = arr.slice(), q;
      if (ideal && mode === 'club') {
        for (q = G.kTop; q <= G.kI; q++) { var z = idealAt(m.key, q); if (z != null) vals.push(z); }
      }
      var r = niceRange(vals);
      gr.setRange(-TEND * 0.02, TEND * 1.02, r[0], r[1]);
      gr.pt = L[pi].pt; gr.pb = L[pi].pb;
      var xt = [];
      for (q = 0; q <= TEND + 1e-9; q += 0.5) xt.push(Math.round(q * 10) / 10);
      var yt = axisTicks(r[0], r[1]);
      var gap2 = yt.length > 1 ? Math.abs(yt[1] - yt[0]) : 1;
      var dec = gap2 >= 1 ? 0 : (gap2 >= 0.1 ? 1 : 2);
      gr.frame({
        grid: true, zero: true, xticks: xt, yticks: yt,
        xlabel: pi === 2 ? 'time (s)' : null, ylabel: m.lab, ysize: 12.5,
        yfmt: function (v) { return v.toFixed(dec); }
      });
      [[G.kTop, 'top'], [G.kI, 'impact']].forEach(function (mk2) {
        gr.poly([[G.t[mk2[0]], r[0]], [G.t[mk2[0]], r[1]]], { color: MUT, width: 1, dash: [3, 4] });
        if (pi === 0) gr.text(mk2[1], G.t[mk2[0]], r[1],
          { size: 12, weight: '700', color: MUT, align: 'center', base: 'bottom' });
      });
      if (ideal && mode === 'club') {
        var ip = [];
        for (q = G.kTop; q <= G.kI; q++) ip.push([G.t[q], idealAt(m.key, q)]);
        gr.poly(ip, { color: VIO, width: 1.9, dash: [6, 4] });
        if (pi === 0) gr.text('▬ ▬ constant α (the original slide)', gr.pl + 8, L[pi].pt + 12,
          { px: true, size: 12.5, weight: '700', color: VIO, align: 'left', base: 'top' });
      }
      var all = [], shown = [];
      for (i = 0; i < G.n; i++) { all.push([G.t[i], arr[i]]); if (i <= k) shown.push([G.t[i], arr[i]]); }
      gr.poly(all, { color: SOFT, width: 1.1 });
      gr.poly(shown, { color: m.col(), width: 2.4 });
      gr.poly([[G.t[k], r[0]], [G.t[k], arr[k]]], { color: ACC, width: 1.3, dash: [4, 3] });
      gr.dots([[G.t[k], arr[k]]], { color: ACC, r: 5 });
      gr.text(arr[k].toFixed(m.dec), gr.W - gr.pr - 6, L[pi].pt + 13,
              { px: true, size: 17, weight: '800', color: m.col(), align: 'right', base: 'top' });
    });
  }

  function draw() {
    drawFigure(); drawGraphs();
    out.innerHTML =
      'frame <b>' + k + '</b> &nbsp;·&nbsp; t = <b>' + G.t[k].toFixed(3) + '</b> s' +
      ' &nbsp;·&nbsp; club head <b class="r">' + D.v[k].toFixed(1) + '</b> m/s (' +
        (D.v[k] * 2.2369).toFixed(0) + ' mph)' +
      ' &nbsp;·&nbsp; hands <b>' + D.hv[k].toFixed(1) + '</b> m/s' +
      ' &nbsp;·&nbsp; ω <b>' + D.om[k].toFixed(1) + '</b> rad/s' +
      '<span class="hint">CMU motion capture, 120 Hz · every curve is a finite difference of the ' +
      'measured club-head positions (±' + h + ' frame' + (h > 1 ? 's' : '') + ')</span>';
  }

  var row = el('div', 'ictl-row'); ctl.appendChild(row);
  var seg1 = el('div', 'iseg');
  [['head', 'Club head'], ['club', 'Club angle']].forEach(function (pair) {
    var b = el('button', 'iseg-b' + (pair[0] === mode ? ' on' : ''), pair[1]);
    b.addEventListener('click', function () {
      mode = pair[0];
      Array.prototype.forEach.call(seg1.children, function (x) { x.classList.remove('on'); });
      b.classList.add('on'); draw();
    });
    seg1.appendChild(b);
  });
  row.appendChild(seg1);

  /* the constant-α comparison and the ±1/2/4/8 difference window were more
     machinery than the slide needs; the curves are the measured ones, smoothed
     over a fixed ±2-frame window. */

  var s1 = slider(ctl, 'Frame', 0, G.n - 1, 1, k,
    function (v) { return (v * G.dt).toFixed(2) + ' s'; },
    function (v) { k = Math.round(v); draw(); });
  var pb = playBtn(row, '▶ Swing');
  pb.addEventListener('click', function () {
    playing = !playing; pb.textContent = playing ? '❚❚ Pause' : '▶ Swing';
    if (playing) { if (k >= G.n - 1) { k = 0; s1.set(0); } last = 0; rafId = requestAnimationFrame(loop); }
    else cancelAnimationFrame(rafId);
  });
  function loop(ts) {
    if (!last) last = ts;
    var adv = (ts - last) / 1000 / SLOMO / G.dt;
    if (adv >= 1) {
      last = ts; k = Math.min(G.n - 1, k + Math.round(adv));
      s1.input.value = k; s1.sync();
      if (k >= G.n - 1) { playing = false; pb.textContent = '↻ Again'; return; }
    }
    rafId = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(rafId); pb.textContent = '▶ Swing'; };
  node._draw = draw;
  draw();
};

/* ============================================================
   POLYNOMIALS — shared by the analytical-method widgets.
   A polynomial is an array of { c, n } terms, highest n first.
   ============================================================ */
function polyParse(str) {
  var s = String(str == null ? '' : str)
    .replace(/\s+/g, '').replace(/[−–—]/g, '-').replace(/\*\*/g, '^').replace(/\*/g, '')
    .replace(/[xX]/g, 't').replace(/[yY]\(t\)=|[a-z]\(t\)=/g, '').replace(/^[a-z]=/, '');
  if (!s) return [];
  var re = /([+-]?)([0-9]*\.?[0-9]*)(t(?:\^([+-]?[0-9]+))?)?/g, m, bag = {}, i = 0;
  while (i < s.length) {
    re.lastIndex = i;
    m = re.exec(s);
    if (!m || m.index !== i || m[0] === '') return null;
    if (!m[3] && m[2] === '') return null;                 /* a sign with nothing after it */
    var c = (m[1] === '-' ? -1 : 1) * (m[2] === '' ? 1 : parseFloat(m[2]));
    if (!isFinite(c)) return null;
    var n = m[3] ? (m[4] === undefined ? 1 : parseInt(m[4], 10)) : 0;
    bag[n] = (bag[n] || 0) + c;
    i = re.lastIndex;
  }
  var out = [];
  Object.keys(bag).map(Number).sort(function (a, b) { return b - a; }).forEach(function (n) {
    if (Math.abs(bag[n]) > 1e-12) out.push({ c: bag[n], n: n });
  });
  return out;
}
function polyDiff(T) {
  var o = [];
  T.forEach(function (t) { if (t.n !== 0) o.push({ c: t.c * t.n, n: t.n - 1 }); });
  return o;
}
function polyInt(T) {
  return T.map(function (t) { return { c: t.c / (t.n + 1), n: t.n + 1 }; });
}
function polyEval(T, t) {
  var s = 0, i;
  for (i = 0; i < T.length; i++) s += T[i].c * Math.pow(t, T[i].n);
  return s;
}
/* tidy numbers: 6 not 6.000, −0.5 not -0.5000000001 */
function pnum(v) {
  if (!isFinite(v)) return '—';
  var r = Math.round(v * 1e6) / 1e6;
  var s = (Math.abs(r - Math.round(r)) < 1e-9) ? String(Math.round(r)) : String(Math.round(r * 1000) / 1000);
  return s.replace('-', '−');
}
function supHTML(n) { return n === 1 ? '' : '<sup>' + String(n).replace('-', '−') + '</sup>'; }
/* one term; `first` drops the leading + */
function termHTML(t, first, v) {
  v = v || 't';
  var a = Math.abs(t.c), body;
  if (t.n === 0) body = pnum(a);
  else body = (Math.abs(a - 1) < 1e-12 ? '' : pnum(a)) + v + supHTML(t.n);
  var sign = t.c < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + ');
  return sign + body;
}
function polyHTML(T, v) {
  if (!T || !T.length) return '0';
  return T.map(function (t, i) { return termHTML(t, i === 0, v); }).join('');
}
/* the same, but every term wrapped so it can be coloured or highlighted */
function polyHTMLParts(T, v, cls) {
  if (!T || !T.length) return '<span class="' + cls + '" data-i="0">0</span>';
  return T.map(function (t, i) {
    var sign = i === 0 ? (t.c < 0 ? '−' : '') : (t.c < 0 ? ' − ' : ' + ');
    var a = Math.abs(t.c), body;
    if (t.n === 0) body = pnum(a);
    else body = (Math.abs(a - 1) < 1e-12 ? '' : pnum(a)) + (v || 't') + supHTML(t.n);
    return sign + '<span class="' + cls + '" data-i="' + i + '">' + body + '</span>';
  }).join('');
}

/* --- graphing calculator: type a polynomial, watch the curve ----------
   data-eq  : starting equation        data-deriv : "1" to offer the derivative
   ------------------------------------------------------------------ */
function eqInput(host, value, placeholder, onChange) {
  var row = el('div', 'ieqin');
  var lab = el('span', 'ieqin-l'); lab.innerHTML = 'f(t) =';
  var inp = el('input'); inp.type = 'text'; inp.value = value;
  inp.setAttribute('spellcheck', 'false');
  inp.setAttribute('placeholder', placeholder || '-t^3 + 6t^2');
  var msg = el('span', 'ieqin-m');
  function commit() {
    var T = polyParse(inp.value);
    if (T === null) { row.classList.add('bad'); msg.textContent = 'can’t read that'; return; }
    row.classList.remove('bad'); msg.textContent = '';
    onChange(T);
  }
  inp.addEventListener('input', commit);
  row.appendChild(lab); row.appendChild(inp); row.appendChild(msg);
  host.appendChild(row);
  return { input: inp, row: row, set: function (s) { inp.value = s; commit(); } };
}

W.grapher = function (node, d) {
  /* The function on top, its derivative under it, on one clock. The slider puts
     a time into both equations, which is all "evaluating the equation" means. */
  var T = polyParse(d.eq || '-t^3 + 6t^2') || [], Td = polyDiff(T);
  var f = function (x) { return polyEval(T, x); }, g = function (x) { return polyEval(Td, x); };
  var u = build(node), t = 2, X1 = 6;
  var ax = new Axes(u.cv, { w: 620, h: window.DECK_PORTRAIT ? 420 : 350, padl: 66, padr: 16, xmin: 0, xmax: X1, ymin: 0, ymax: 1 });
  var TOP = 10, BOT = 44, GAP = 20, PH = (ax.H - TOP - BOT - GAP) / 2;
  var P = [0, 1].map(function (i) { var pt = TOP + i * (PH + GAP); return { pt: pt, pb: ax.H - pt - PH }; });
  var eqs = el('div', 'geqs'); u.ctl.parentNode.insertBefore(eqs, u.ctl);

  function span(h) {
    var lo = 0, hi = 0, x; for (x = 0; x <= X1; x += 0.05) { lo = Math.min(lo, h(x)); hi = Math.max(hi, h(x)); }
    var pad = (hi - lo) * 0.09; return [lo - (lo < 0 ? pad : pad * 0.4), hi + pad];
  }
  var R = [span(f), span(g)];
  function panel(i, h, col, ticks, label) {
    ax.pt = P[i].pt; ax.pb = P[i].pb; ax.setRange(0, X1 + 0.15, R[i][0], R[i][1]);
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6], yticks: ticks,
      xfmt: i ? null : function () { return ''; }, xlabel: i ? 'time, t' : null, ylabel: label, ysize: 15 });
    ax.fn(h, { from: 0, to: X1, color: col, width: 3.2 });
  }
  function put(poly, x) {        /* the equation with the time put into it */
    return poly.map(function (q, i) {
      var c = Math.abs(q.c), one = Math.abs(c - 1) < 1e-9 && q.n > 0;
      return (q.c < 0 ? (i ? ' − ' : '−') : (i ? ' + ' : '')) + (one ? '' : pnum(c)) +
        (q.n > 0 ? '(' + x.toFixed(1) + ')' + (q.n > 1 ? '<sup>' + q.n + '</sup>' : '') : '');
    }).join('');
  }
  function num(v) { return (Math.abs(v) < 0.005 ? 0 : v).toFixed(2).replace('-', '−'); }

  function draw() {
    ax.clear();
    panel(0, f, BLUE, axisTicks(R[0][0], R[0][1]), 'y');
    var m = g(t);
    ax.fn(function (x) { return f(t) + m * (x - t); }, { from: Math.max(0, t - 0.9), to: Math.min(X1, t + 0.9), color: ORG, width: 3 });
    ax.dots([[t, f(t)]], { color: ORG, r: 6.5 });
    panel(1, g, ORG, axisTicks(R[1][0], R[1][1]), 'dy/dt');
    ax.dots([[t, g(t)]], { color: ORG, r: 6.5 });
    ax.pt = P[0].pt; ax.pb = P[0].pb;
    eqs.innerHTML =
      '<div class="geq f"><span>the function</span><b class="eq">y = ' + polyHTML(T) + '</b>' +
        '<i class="eq">= ' + put(T, t) + ' = <b>' + num(f(t)) + '</b></i></div>' +
      '<div class="geq g"><span>its derivative</span><b class="eq"><span class="frac"><span>dy</span><span class="den">dt</span></span> = ' + polyHTML(Td) + '</b>' +
        '<i class="eq">= ' + put(Td, t) + ' = <b>' + num(g(t)) + '</b></i></div>';
  }
  slider(u.ctl, 'Time <i>t</i>', 0, X1, 0.1, t, function (v) { return v.toFixed(1); }, function (v) { t = v; draw(); });
  node._draw = draw;
  draw();
};


/* --- an equation that builds itself, and explains its own symbols ----
   data-spec : tokens separated by |, each either an operator ("=", "+")
               or  symbol~what it means
   data-of   : optional caption above the equation
   Hover (or tap) a symbol and its meaning lights up, and the other way round.
   ------------------------------------------------------------------ */
function symHTML(s) {
  return String(s)
    .replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>').replace(/\^(-?\w)/g, '<sup>$1</sup>')
    .replace(/_\{([^}]*)\}/g, '<sub>$1</sub>').replace(/_(\w)/g, '<sub>$1</sub>')
    .replace(/-/g, '−');
}
var PARTCOL = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];

W.eqparts = function (node, d) {
  var raw = (d.spec || '').split('|');
  var wrap = el('div', 'ieqparts');
  var cap = null;
  if (d.of) { cap = el('div', 'ieqlab'); cap.textContent = d.of; wrap.appendChild(cap); }
  var line = el('div', 'ieqline eq');
  var legend = el('ul', 'ipartlist');
  wrap.appendChild(line); wrap.appendChild(legend);
  node.appendChild(wrap);

  var toks = [], k = 0;
  raw.forEach(function (r) {
    var bits = r.split('~');
    var t = el('span', 'itok');
    t.innerHTML = symHTML(bits[0]);
    var isExp = /^\^/.test(bits[0]);
    if (bits.length > 1) {
      var i = k++;
      t.className = 'itok live ' + (isExp ? 'exp ' : '') + PARTCOL[i % PARTCOL.length];
      t.setAttribute('data-i', i);
      var li = el('li', 'ipart ' + PARTCOL[i % PARTCOL.length]);
      li.setAttribute('data-i', i);
      li.innerHTML = '<b>' + symHTML(bits[0]) + '</b><span>' + bits[1] + '</span>';
      legend.appendChild(li);
      toks.push({ t: t, li: li });
    } else {
      t.className = 'itok op' + (isExp ? ' exp' : '');
    }
    line.appendChild(t);
  });

  function hot(i, on) {
    toks.forEach(function (o, j) {
      o.t.classList.toggle('hot', on && j === i);
      o.li.classList.toggle('hot', on && j === i);
    });
  }
  toks.forEach(function (o, i) {
    [o.t, o.li].forEach(function (elm) {
      elm.addEventListener('mouseenter', function () { hot(i, true); });
      elm.addEventListener('mouseleave', function () { hot(i, false); });
      elm.addEventListener('click', function () {
        var was = o.t.classList.contains('hot');
        hot(i, !was);
      });
    });
  });

  var timers = [];
  function play() {
    timers.forEach(clearTimeout); timers = [];
    var all = line.children, i;
    for (i = 0; i < all.length; i++) all[i].classList.remove('in');
    Array.prototype.forEach.call(legend.children, function (li) { li.classList.remove('in'); });
    for (i = 0; i < all.length; i++) {
      (function (n) { timers.push(setTimeout(function () { all[n].classList.add('in'); }, 90 + n * 130)); })(i);
    }
    Array.prototype.forEach.call(legend.children, function (li, n) {
      timers.push(setTimeout(function () { li.classList.add('in'); }, 260 + all.length * 130 + n * 110));
    });
  }
  node._start = play;
  node._stop = function () { timers.forEach(clearTimeout); timers = []; };
  play();
};

/* --- every equation is a sum of c·t^n terms --------------------------
   data-eq : starting equation     data-plot : "0" to hide the little graph
   ------------------------------------------------------------------ */
W.termsplit = function (node, d) {
  /* Every term is a function with its own graph. Under them the same two
     heights are put end to end at one time, and land on the whole function. */
  var SETS = (d.presets || 'x(t):-t^3+6t^2|v(t):-3t^2+12t|a(t):-6t+12').split('|').map(function (p) {
    var q = p.split(':'); return { name: q[0], T: polyParse(q[1]) || [] };
  });
  var S = SETS[0], t = 3, X1 = 4;
  var wrap = el('div', 'iwrap itermsplit'), eqline = el('div', 'ieqline2 eq big');
  var stage = el('div', 'istage'), cv = el('canvas'), sums = el('div', 'iterm-sum eq'), ctl = el('div', 'ictls');
  stage.appendChild(cv); wrap.appendChild(eqline); wrap.appendChild(stage); wrap.appendChild(sums); wrap.appendChild(ctl);
  node.appendChild(wrap);
  var P = !!window.DECK_PORTRAIT;
  var ax = new Axes(cv, { w: 580, h: P ? 460 : 372, xmin: 0, xmax: 1, ymin: 0, ymax: 1 });
  var W0 = ax.W, H0 = ax.H, TH = P ? 128 : 104, T0 = 26, mid = 30, L0 = 50, half = (W0 - mid) / 2;

  function cols() { return [BLUE, GRN]; }
  function val(q, x) { return q.c * Math.pow(x, q.n); }
  function rng(fs) {
    var lo = 0, hi = 0, x; fs.forEach(function (f) { for (x = 0; x <= X1 + 1e-9; x += 0.05) { lo = Math.min(lo, f(x)); hi = Math.max(hi, f(x)); } });
    var p = (hi - lo) * 0.08; return [lo - (lo < 0 ? p : 0), hi + p];
  }
  function box(l, r, top, bot, R) { ax.pl = l; ax.pr = W0 - r; ax.pt = top; ax.pb = H0 - bot; ax.setRange(0, X1 + 0.12, R[0], R[1]); }
  function bar(x, a, b, col) {      /* an arrow from height a to height b */
    var c = ax.c, X = ax.X(x), A = ax.Y(a), B = ax.Y(b), s = B < A ? 1 : -1, len = Math.abs(A - B), h = Math.min(9, len);
    c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = 5;
    c.beginPath(); c.moveTo(X, A); c.lineTo(X, B + s * h * 0.8); c.stroke();
    if (len > 1) { c.beginPath(); c.moveTo(X, B); c.lineTo(X - 7, B + s * h); c.lineTo(X + 7, B + s * h); c.closePath(); c.fill(); }
    c.restore();
  }
  function fmt(v) { return (Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace('-', '−'); }
  function uni(q) { return termHTML(q, true).replace(/<sup>(.*?)<\/sup>/, function (m, k) { return sup(k); }); }

  function draw() {
    var T = S.T, col = cols(), a = T[0], b = T[1];
    var fa = function (x) { return val(a, x); }, fb = function (x) { return val(b, x); }, f = function (x) { return fa(x) + fb(x); };
    eqline.innerHTML = S.name + ' = ' + polyHTMLParts(T, 't', 'iterm');
    Array.prototype.forEach.call(eqline.querySelectorAll('.iterm'), function (s, i) { s.style.color = col[i]; });
    ax.clear();
    var R = rng([fa, fb]), yt = axisTicks(R[0], R[1]), xt = [0, 1, 2, 3, 4];
    [a, b].forEach(function (q, i) {
      var l = i * (half + mid), g = i ? fb : fa;
      box(l + L0, l + half, T0, T0 + TH, R);
      ax.frame({ grid: true, zero: true, xticks: xt, yticks: yt, yfmt: function (v) { return v.toFixed(0); } });
      ax.fn(g, { from: 0, to: X1, color: col[i], width: 3.2 });
      bar(t, 0, g(t), col[i]);
      ax.text(uni(q), l + L0 + 4, 9, { px: true, size: 18, weight: '700', color: col[i] });
      ax.text('c = ' + pnum(q.c) + ', n = ' + q.n, l + half, 9, { px: true, size: 14, weight: '600', color: MUT, align: 'right' });
    });
    ax.text('+', half + mid / 2 + 2, T0 + TH / 2, { px: true, size: 26, weight: '700', align: 'center' });
    var top = T0 + TH + 58;
    ax.text('added together:  ' + S.name, L0 + 4, top - 14, { px: true, size: 16, weight: '700' });
    var R2 = rng([fa, f]);
    box(L0, W0, top, H0 - 44, R2);
    ax.frame({ grid: true, zero: true, xticks: xt, yticks: axisTicks(R2[0], R2[1]), xlabel: 'time, t', yfmt: function (v) { return v.toFixed(0); } });
    ax.fn(fa, { from: 0, to: X1, color: col[0], width: 1.8, dash: [6, 5] });
    ax.fn(f, { from: 0, to: X1, color: INK, width: 3.2 });
    var off = 7 * (X1 + 0.12) / (W0 - L0);
    bar(t - off, 0, fa(t), col[0]); bar(t + off, fa(t), f(t), col[1]);
    ax.dots([[t, f(t)]], { color: ACC, r: 6 });
    function n(v, i) { return '<b style="color:' + col[i] + '">' + fmt(v) + '</b>'; }
    sums.innerHTML = S.name.replace('t', t.toFixed(1)) + ' = ' + n(fa(t), 0) + ' + ' +
      (fb(t) < -0.05 ? '(' + n(fb(t), 1) + ')' : n(fb(t), 1)) + ' = <b class="r">' + fmt(f(t)) + '</b>';
  }
  slider(ctl, 'Time <i>t</i>', 0, X1, 0.1, t, function (v) { return v.toFixed(1); }, function (v) { t = v; draw(); });
  var seg = el('div', 'iseg');
  SETS.forEach(function (q, i) {
    var b = el('button', 'iseg-b eq' + (i ? '' : ' on')); b.innerHTML = q.name + ' = ' + polyHTML(q.T);
    if (!i) b.setAttribute('data-reset', '1');
    b.addEventListener('click', function () {
      S = q; Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); }); draw();
    });
    seg.appendChild(b);
  });
  ctl.appendChild(seg);
  node._draw = draw;
  draw();
};


/* --- curve fitting: scattered points, and a polynomial chasing them ---
   A random scatter around a gentle trend. Raise the order far enough and
   the fit stops describing the trend and starts describing the noise.
   ------------------------------------------------------------------ */
function rng32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* least squares fit of a degree-k polynomial, solved in u = t/tmax so the
   normal equations stay well conditioned, then scaled back to t */
function polyFit(xs, ys, k) {
  var n = xs.length, i, j, r, c;
  if (n < 2) return [];
  var xm = 0; for (i = 0; i < n; i++) xm = Math.max(xm, Math.abs(xs[i]));
  if (!(xm > 0)) xm = 1;
  k = Math.min(k, n - 1);
  var m = k + 1, A = [], b = [];
  for (r = 0; r < m; r++) {
    A.push(new Array(m).fill(0)); b.push(0);
    for (i = 0; i < n; i++) {
      var u = xs[i] / xm, ur = Math.pow(u, r);
      for (c = 0; c < m; c++) A[r][c] += ur * Math.pow(u, c);
      b[r] += ur * ys[i];
    }
  }
  for (c = 0; c < m; c++) {                       /* Gaussian elimination */
    var piv = c;
    for (r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return null;
    var tmp = A[c]; A[c] = A[piv]; A[piv] = tmp;
    var tb = b[c]; b[c] = b[piv]; b[piv] = tb;
    for (r = 0; r < m; r++) {
      if (r === c) continue;
      var f = A[r][c] / A[c][c];
      for (j = c; j < m; j++) A[r][j] -= f * A[c][j];
      b[r] -= f * b[c];
    }
  }
  var out = [];
  for (r = m - 1; r >= 0; r--) {
    var v = b[r] / A[r][r] / Math.pow(xm, r);
    if (isFinite(v) && Math.abs(v) > 1e-14) out.push({ c: v, n: r });
  }
  return out;
}

W.curvefit = function (node, d) {
  var u = build(node);
  var ax = new Axes(u.cv, { w: 800, h: 370, padl: 52, padb: 40, padt: 12,
                            xmin: -0.3, xmax: 8.3, ymin: -2, ymax: 14 });
  var out = readout(u.ctl);
  var order = 2, seed = 7, noise = 1.3, showTrend = false;
  var XS = [], YS = [], TRUE = [{ c: -0.34, n: 2 }, { c: 3.1, n: 1 }, { c: 1.6, n: 0 }];

  function make() {
    var r = rng32(seed), i, n = 14;
    XS = []; YS = [];
    for (i = 0; i < n; i++) {
      var x = 0.25 + 7.5 * (i + 0.6 * (r() - 0.5)) / (n - 1);
      /* two uniforms make a passable bell */
      var e = (r() + r() + r() - 1.5) * 2 * noise;
      XS.push(Math.max(0, Math.min(8, x)));
      YS.push(polyEval(TRUE, x) + e);
    }
  }

  function draw() {
    var F = polyFit(XS, YS, order) || [];
    var i, ss = 0, st = 0, mean = 0;
    for (i = 0; i < YS.length; i++) mean += YS[i]; mean /= YS.length;
    for (i = 0; i < YS.length; i++) {
      var e = YS[i] - polyEval(F, XS[i]);
      ss += e * e; st += (YS[i] - mean) * (YS[i] - mean);
    }
    var R2 = st > 0 ? 1 - ss / st : 1;

    var lo = Infinity, hi = -Infinity, t, y;
    for (i = 0; i < YS.length; i++) { if (YS[i] < lo) lo = YS[i]; if (YS[i] > hi) hi = YS[i]; }
    for (t = 0; t <= 8; t += 0.05) { y = polyEval(F, t); if (isFinite(y)) { if (y < lo) lo = y; if (y > hi) hi = y; } }
    var span = hi - lo; lo -= span * 0.12; hi += span * 0.12;
    /* a wild fit must not squash the data out of sight */
    var dlo = Math.min.apply(null, YS), dhi = Math.max.apply(null, YS), dsp = dhi - dlo;
    lo = Math.max(lo, dlo - dsp * 1.3); hi = Math.min(hi, dhi + dsp * 1.3);

    ax.setRange(-0.3, 8.3, lo, hi);
    ax.clear();
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      yticks: axisTicks(lo, hi), xlabel: 'x', ylabel: 'y', ysize: 14,
      yfmt: function (v) { return Math.abs(v) < 1e-9 ? '0' : v.toFixed(0); } });
    if (showTrend) ax.fn(function (t) { return polyEval(TRUE, t); },
      { color: SOFT, width: 2, dash: [7, 5], n: 200 });
    ax.fn(function (t) { return polyEval(F, t); }, { color: BLUE, width: 2.8, n: 420 });
    for (i = 0; i < XS.length; i++) {
      ax.poly([[XS[i], YS[i]], [XS[i], polyEval(F, XS[i])]], { color: MUTED_ACC, width: 1.2 });
    }
    ax.dots(XS.map(function (x, j) { return [x, YS[j]]; }), { color: ACC, r: 4.6 });
    if (showTrend) ax.text('the trend the points came from', ax.pl + 8, ax.pt + 2,
      { px: true, size: 12.5, weight: '700', color: MUT, base: 'top' });

    var over = order >= 6;
    out.innerHTML =
      'order <b>' + order + '</b> &nbsp;·&nbsp; R<sup>2</sup> = <b class="' + (over ? 'r' : 'g') + '">' +
        R2.toFixed(4) + '</b>' +
      '<span class="ifiteq eq">y = ' + polyHTML(F, 'x') + '</span>' +
      '<span class="hint">' + (over
        ? 'R² keeps climbing, but the curve is now chasing the noise between the points, not the trend — that is overfitting'
        : (order === 1 ? 'a straight line cannot bend — look at the red residual lines'
                       : 'the red lines are the residuals: what the curve misses at each point')) +
      '</span>';
  }

  var row = el('div', 'ictl-row'); u.ctl.appendChild(row);
  var seg = el('div', 'iseg');
  [1, 2, 3, 4, 6, 9].forEach(function (k) {
    var b = el('button', 'iseg-b' + (k === order ? ' on' : ''), String(k));
    b.addEventListener('click', function () {
      order = k;
      Array.prototype.forEach.call(seg.children, function (x) { x.classList.remove('on'); });
      b.classList.add('on'); draw();
    });
    seg.appendChild(b);
  });
  var lab = el('div', 'iseg-lab'); lab.innerHTML = '<span>polynomial order</span>'; lab.appendChild(seg);
  row.appendChild(lab);

  var nb = el('button', 'ibtn', '↻ New data');
  nb.addEventListener('click', function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; make(); draw(); });
  row.appendChild(nb);
  var tb = el('button', 'ibtn', 'Show the trend');
  tb.addEventListener('click', function () {
    showTrend = !showTrend; tb.classList.toggle('on', showTrend);
    tb.textContent = showTrend ? 'Hide the trend' : 'Show the trend';
    draw();
  });
  row.appendChild(tb);
  slider(u.ctl, 'Scatter', 0, 3, 0.1, noise, function (v) { return v.toFixed(1); },
    function (v) { noise = v; make(); draw(); });

  node._draw = draw;
  make(); draw();
};


/* the transfer, one row per step: the rule beside a real term */
function transferSteps(node, d) {
  var diff = d.mode !== 'int', c = parseFloat(d.c == null ? 6 : d.c), n = parseInt(d.n == null ? 2 : d.n, 10);
  var LAST = 3, stage = LAST, timers = [];
  var wrap = el('div', 'itrans steps'), tab = el('div', 'itr'), ctl = el('div', 'ictls');
  wrap.appendChild(tab); wrap.appendChild(ctl); node.appendChild(wrap);
  function N(x) { return '<b class="n">' + x + '</b>'; }
  function K(x) { return '<b class="k">' + x + '</b>'; }
  function frac(a, b) { return '<span class="frac"><span>' + a + '</span><span class="den">' + b + '</span></span>'; }
  function rows() {
    var C = Math.abs(c) === 1 && n > 0 ? (c < 0 ? '−' : '') : pnum(c), P = c < 0 ? '(' : '', Q = c < 0 ? ')' : '';
    var end = diff ? { c: c * n, n: n - 1 } : { c: c / (n + 1), n: n + 1 };
    var ans = Math.abs(end.c) < 1e-12 ? '0' : termHTML(end, true);
    if (diff) return [
      ['start', '', 'c t<sup>' + N('n') + '</sup>', C + 't<sup>' + N(n) + '</sup>'],
      ['1', 'multiply by ' + N('n'), N('n') + ' × c t<sup>n</sup>', N(n) + ' × ' + P + C + 't<sup>' + n + '</sup>' + Q],
      ['2', 'subtract ' + K('1') + ' from the exponent', 'n × c t<sup>n ' + K('− 1') + '</sup>', n + ' × ' + P + C + 't<sup>' + n + ' ' + K('− 1') + '</sup>' + Q],
      ['end', 'the derivative', 'n c t<sup>n − 1</sup>', '<b class="a">' + ans + '</b>']];
    return [
      ['start', '', 'c t<sup>' + N('n') + '</sup>', C + 't<sup>' + N(n) + '</sup>'],
      ['1', 'add ' + K('1') + ' to the exponent', 'c t<sup>n ' + K('+ 1') + '</sup>', C + 't<sup>' + n + ' ' + K('+ 1') + '</sup>'],
      ['2', 'divide by ' + N('n + 1'), frac('c t<sup>n + 1</sup>', N('n + 1')), frac(C + 't<sup>' + (n + 1) + '</sup>', N(n + 1))],
      ['end', 'the integral', frac('c t<sup>n + 1</sup>', 'n + 1') + ' + b<sub>o</sub>', '<b class="a">' + ans + '</b> + b<sub>o</sub>']];
  }
  function draw() {
    tab.innerHTML = rows().map(function (r, i) {
      var lab = r[0] === 'start' ? 'start with' : (r[0] === 'end' ? r[1] : '<i>' + r[0] + '</i>' + '<span>' + r[1] + '</span>');
      return '<div class="itr-r' + (i > stage ? ' off' : '') + (i === stage && i < LAST ? ' now' : '') + (i === LAST ? ' end' : '') + '"><span class="l">' + lab +
        '</span><span class="eq">' + r[2] + '</span><span class="eq">' + r[3] + '</span></div>';
    }).join('');
  }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function play() {
    clear(); if (/print-pdf|view=print/.test(location.search)) { stage = LAST; draw(); return; }
    stage = 0; draw();
    [1, 2, 3].forEach(function (s, i) { timers.push(setTimeout(function () { stage = s; draw(); }, 900 + i * 1300)); });
  }
  var row = el('div', 'ictl-row'), pb = el('button', 'ibtn', '▶ Run the transfer');
  pb.addEventListener('click', play); row.appendChild(pb); ctl.appendChild(row);
  var g = el('div', 'iseg-lab'), seg = el('div', 'iseg'); g.innerHTML = '<span>use the term</span>';
  [[6, 2], [-1, 3], [12, 1], [-6, 1], [4, 0]].forEach(function (p) {
    var b = el('button', 'iseg-b' + (p[0] === c && p[1] === n ? ' on' : '')); b.innerHTML = termHTML({ c: p[0], n: p[1] }, true);
    b.addEventListener('click', function () {
      c = p[0]; n = p[1]; Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); }); play();
    });
    seg.appendChild(b);
  });
  g.appendChild(seg); row.appendChild(g);
  node._draw = draw; node._start = play;
  node._stop = function () { clear(); stage = LAST; draw(); };
  draw();
}

/* --- the transfer function, animated -------------------------------
   data-mode : diff | int      data-c, data-n : the worked instance
   The rule plays in four beats: the exponent is spotted, it moves to the
   front as a multiplier, the exponent steps down, and the term is done.
   ------------------------------------------------------------------ */
W.transfer = function (node, d) {
  if (d.controls !== '0' && d.compact !== '1') { transferSteps(node, d); return; }
  var mode = d.mode === 'int' ? 'int' : 'diff';
  var wrap = el('div', 'itrans');
  var rule = el('div', 'itrans-rule eq');
  var inst = el('div', 'itrans-inst eq');
  var ctl = el('div', 'ictls');
  wrap.appendChild(rule); wrap.appendChild(inst); wrap.appendChild(ctl);
  node.appendChild(wrap);

  var c = parseFloat(d.c == null ? 6 : d.c), n = parseInt(d.n == null ? 2 : d.n, 10);
  var stage = 3, timers = [];

  function ruleHTML(st) {
    var lhs = '<span class="tt">c</span><span class="tt">t</span>' +
              '<sup><span class="tt n' + (st === 1 ? ' pop' : '') + '">n</span></sup>';
    var rhs;
    if (mode === 'diff') {
      rhs = '<span class="tt n' + (st >= 2 ? ' in' : ' out') + '">n</span>' +
            '<span class="tt">c</span><span class="tt">t</span>' +
            '<sup><span class="tt ' + (st >= 3 ? 'pop' : '') + '">' + (st >= 3 ? 'n−1' : 'n') + '</span></sup>';
    } else {
      rhs = '<span class="frac"><span><span class="tt">c</span><span class="tt">t</span>' +
            '<sup><span class="tt ' + (st >= 3 ? 'pop' : '') + '">' + (st >= 3 ? 'n+1' : 'n') + '</span></sup></span>' +
            '<span class="den"><span class="tt n' + (st >= 2 ? ' in' : ' out') + '">n + 1</span></span></span>' +
            '<span class="tt plus' + (st >= 3 ? ' in' : ' out') + '"> + b<sub>o</sub></span>';
    }
    return lhs + '<span class="arrow' + (st >= 1 ? ' on' : '') + '">⟶</span>' + rhs;
  }
  function instHTML(st) {
    var from = { c: c, n: n };
    var to = mode === 'diff' ? { c: c * n, n: n - 1 } : { c: c / (n + 1), n: n + 1 };
    var mid;
    if (mode === 'diff') {
      mid = '(' + (st >= 2 ? '<b>' + pnum(n) + '</b>' : 'n') + ')(' + pnum(c) + ')t' +
            '<sup>' + pnum(n) + (st >= 3 ? ' − 1' : '') + '</sup>';
    } else {
      mid = '(' + pnum(c) + 't<sup>' + pnum(n) + (st >= 3 ? ' + 1' : '') + '</sup>)' +
            (st >= 2 ? ' / <b>' + pnum(n + 1) + '</b>' : '');
    }
    return '<span class="il">' + termHTML(from, true) + '</span>' +
           '<span class="arrow' + (st >= 1 ? ' on' : '') + '">⟶</span>' +
           '<span class="im">' + mid + '</span>' +
           (st >= 3 ? '<span class="ir"> = ' + (n === 0 && mode === 'diff' ? '0' : termHTML(to, true)) +
              (mode === 'int' ? ' + b<sub>o</sub>' : '') + '</span>' : '');
  }
  function draw() {
    rule.innerHTML = ruleHTML(stage);
    inst.innerHTML = instHTML(stage);
  }
  function play() {
    timers.forEach(clearTimeout); timers = [];
    stage = 0; draw();
    [1, 2, 3].forEach(function (st, i) {
      timers.push(setTimeout(function () { stage = st; draw(); }, 620 + i * 780));
    });
  }

  if (d.compact === '1') wrap.classList.add('sm');
  if (d.controls !== '0') {
    var row = el('div', 'ictl-row'); ctl.appendChild(row);
    var pb = el('button', 'ibtn', '▶ Run the transfer');
    pb.addEventListener('click', play);
    row.appendChild(pb);
    var g = el('div', 'iseg-lab'); g.innerHTML = '<span>try it on</span>';
    var seg = el('div', 'iseg');
    [[6, 2], [-1, 3], [12, 1], [-6, 1], [4, 0]].forEach(function (p) {
      var b = el('button', 'iseg-b');
      b.innerHTML = termHTML({ c: p[0], n: p[1] }, true);
      b.addEventListener('click', function () { c = p[0]; n = p[1]; play(); });
      seg.appendChild(b);
    });
    g.appendChild(seg); row.appendChild(g);
  }
  if (d.inst === '0') inst.style.display = 'none';

  node._draw = draw;
  node._start = play;
  node._stop = function () { timers.forEach(clearTimeout); timers = []; stage = 3; draw(); };
  draw();
};

/* --- video analysis: finding the same points in every frame -----------
   The body is drawn from the motion-capture swing in data/golf.js, once with
   reflective markers on it and once as a pose-estimation model sees it. Either
   way the result is a list of positions: the left wrist's, on the right.
   ------------------------------------------------------------------ */
W.videoTrack = function (node) {
  var G = golfData();
  if (!G) { node.innerHTML = '<p class="small muted">Motion capture data not loaded.</p>'; return; }
  var wrap = el('div', 'iwrap'), stage = el('div', 'istage igolf itrack'), ctl = el('div', 'ictls');
  var boxA = el('div'), boxB = el('div'), cvA = el('canvas'), cvB = el('canvas');
  boxA.appendChild(cvA); boxB.appendChild(cvB); stage.appendChild(boxA); stage.appendChild(boxB);
  wrap.appendChild(stage); wrap.appendChild(ctl); node.appendChild(wrap);
  var P = !!window.DECK_PORTRAIT, FW = 380, FH = 420, SPAN = 2.72;       /* metres from top to bottom of the picture */
  var half = SPAN * FW / FH / 2;
  var fig = new Axes(cvA, { w: FW, h: FH, padl: 0, padr: 0, padt: 0, padb: 0, xmin: -0.12 - half, xmax: -0.12 + half, ymin: -0.24, ymax: SPAN - 0.24 });
  var gr = new Axes(cvB, { w: 420, h: P ? 360 : 420, padl: 64, padr: 12, xmin: 0, xmax: 1, ymin: 0, ymax: 1 });
  var out = readout(ctl), mode = 'mark', k = 165, PT = 'lwr', PXM = 1080 / SPAN;    /* a picture 1080 pixels high */
  var dark;

  var JO = null; function J(n) { return JO && JO[n] || [G.J[n][0][k], G.J[n][1][k]]; }
  function mix(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
  function limb(a, b, w, col) {
    var c = fig.c; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w * FH / SPAN;
    c.beginPath(); c.moveTo(fig.X(a[0]), fig.Y(a[1])); c.lineTo(fig.X(b[0]), fig.Y(b[1])); c.stroke();
  }
  function person() {
    var c = fig.c, skin = dark ? '#b08d74' : '#c79f83', shirt = dark ? '#5d7390' : '#7d93ad', shirt2 = dark ? '#506580' : '#6c829c',
        leg = dark ? '#47536a' : '#59647a', leg2 = dark ? '#3c475c' : '#4b566b', shoe = dark ? '#222b3a' : '#2f3642', pole = dark ? '#cbd5e1' : '#4b5563';
    limb(J('rhee'), J('rtoe'), .085, shoe); limb(J('lhee'), J('ltoe'), .085, shoe);
    limb(J('rhip'), J('rkne'), .15, leg2); limb(J('rkne'), J('rank'), .105, leg2);
    limb(J('lhip'), J('lkne'), .15, leg); limb(J('lkne'), J('lank'), .105, leg);
    limb(J('rsho'), J('relb'), .095, shirt2); limb(J('relb'), J('rwr'), .07, skin);
    c.fillStyle = c.strokeStyle = shirt; c.lineJoin = 'round'; c.lineWidth = .13 * FH / SPAN; c.beginPath();
    ['rhip', 'lhip', 'lsho', 'rsho'].forEach(function (n, i) { var q = J(n); c[i ? 'lineTo' : 'moveTo'](fig.X(q[0]), fig.Y(q[1])); });
    c.closePath(); c.fill(); c.stroke();
    limb(J('neck'), J('head'), .1, skin);
    var h = J('head'); c.fillStyle = skin; c.beginPath(); c.ellipse(fig.X(h[0]), fig.Y(h[1] + .03), .088 * FH / SPAN, .115 * FH / SPAN, 0, 0, 7); c.fill();
    limb(J('hand'), J('tip'), .017, pole); limb(mix(J('hand'), J('tip'), .97), J('tip'), .055, pole);
    limb(J('lsho'), J('lelb'), .095, shirt2); limb(J('lelb'), J('lwr'), .07, skin);
    var hd = J('hand'); c.fillStyle = skin; c.beginPath(); c.arc(fig.X(hd[0]), fig.Y(hd[1]), .055 * FH / SPAN, 0, 7); c.fill();
  }
  var BONES = [['lsho', 'rsho', 0], ['lhip', 'rhip', 0], ['lsho', 'lhip', 0], ['rsho', 'rhip', 0], ['neck', 'head', 0],
    ['lsho', 'lelb', 1], ['lelb', 'lwr', 1], ['rsho', 'relb', 2], ['relb', 'rwr', 2], ['lhip', 'lkne', 1], ['lkne', 'lank', 1], ['rhip', 'rkne', 2], ['rkne', 'rank', 2]];
  var JOINTS = ['head', 'lsho', 'rsho', 'lelb', 'relb', 'lwr', 'rwr', 'lhip', 'rhip', 'lkne', 'rkne', 'lank', 'rank'];
  function dot(p, r, fill, edge) {
    var c = fig.c; c.beginPath(); c.arc(fig.X(p[0]), fig.Y(p[1]), r, 0, 7); c.fillStyle = fill; c.fill();
    if (edge) { c.strokeStyle = edge; c.lineWidth = 1.4; c.stroke(); }
  }
  function drawFig() {
    var c = fig.c, i, H = G.J[PT]; fig.clear();
    c.save(); c.beginPath(); c.rect(0, 0, FW, FH); c.clip();
    c.fillStyle = dark ? '#1f2c44' : '#e6e9ee'; c.fillRect(0, 0, FW, FH);
    c.fillStyle = dark ? '#26405a' : '#cfd9d0'; c.fillRect(0, fig.Y(0.10), FW, FH);
    JO = null; var G3 = golfer3(c, G, k, fig, FH / SPAN, dark); if (!G3) person(); else if (G3.B) { JO = {}; ['l', 'r'].forEach(function (d) { [['sho', 'sh'], ['elb', 'el'], ['wr', 'wr'], ['hip', 'hip'], ['kne', 'knee'], ['ank', 'ank'], ['toe', 'toe']].forEach(function (q) { JO[d + q[0]] = G3.B.j[q[1] + d.toUpperCase()]; }); }); JO.head = G3.B.j.head; JO.neck = G3.B.j.neck; delete JO[PT]; }
    if (mode === 'mark') {
      JOINTS.concat(['ltoe', 'rtoe', 'neck']).forEach(function (n) { dot(J(n), 5, '#ffffff', '#111827'); });
      [['lhip', 'lkne'], ['rhip', 'rkne'], ['lkne', 'lank'], ['rkne', 'rank']].forEach(function (p) { dot(mix(J(p[0]), J(p[1]), .5), 5, '#ffffff', '#111827'); });
      [.3, .55, .8].forEach(function (f) { dot(mix(J('hand'), J('tip'), f), 5, '#ffffff', '#111827'); });
    } else {
      var CC = ['#facc15', '#22d3ee', '#f472b6'];
      BONES.forEach(function (b) { limb(J(b[0]), J(b[1]), .022, CC[b[2]]); });
      JOINTS.forEach(function (n) { dot(J(n), 4.6, '#111827', '#ffffff'); });
    }
    for (i = 0; i <= k; i += 5) dot([H[0][i], H[1][i]], 2.6, '#c2410c');          /* evenly spaced in time */
    var q = J(PT); c.strokeStyle = '#c2410c'; c.lineWidth = 3.4; c.beginPath(); c.arc(fig.X(q[0]), fig.Y(q[1]), 10.5, 0, 7); c.stroke();
    c.fillStyle = 'rgba(17,24,39,.78)'; c.fillRect(0, 0, 118, 27);
    fig.text('frame ' + k, 10, 14, { px: true, size: 16, weight: '700', color: '#ffffff' });
    c.restore();
  }
  function drawGr() {
    gr.clear();
    var top = 24, bot = 46, gap = 40, ph = (gr.H - top - bot - gap) / 2, E = G.t[G.n - 1];
    [[0, 'across, x (m)', BLUE], [1, 'up, y (m)', GRN]].forEach(function (m, pi) {
      var arr = G.J[PT][m[0]], r = niceRange(arr), pts = [], i;
      gr.pt = top + pi * (ph + gap); gr.pb = gr.H - gr.pt - ph; gr.setRange(0, E * 1.02, r[0], r[1]);
      gr.frame({ grid: true, zero: true, xticks: [0, 0.5, 1, 1.5, 2], yticks: axisTicks(r[0], r[1]), xfmt: pi ? null : function () { return ''; },
        xlabel: pi ? 'time (s)' : null, yfmt: function (v) { return v.toFixed(1); } });
      gr.text(m[1], gr.pl, gr.pt - 11, { px: true, size: 15, weight: '700', color: m[2] });
      for (i = 0; i <= k; i += 5) pts.push([G.t[i], arr[i]]);
      gr.dots(pts, { color: m[2], r: 2.9 });
      gr.dots([[G.t[k], arr[k]]], { color: ACC, r: 6 });
    });
  }
  function draw() {
    dark = document.documentElement.getAttribute('data-theme') !== 'light';
    drawFig(); drawGr();
    var q = J(PT), px = Math.round((q[0] - fig.xmin) * PXM), py = Math.round((q[1] - fig.ymin) * PXM);
    function m(v) { return v.toFixed(2).replace('-', '−'); }
    out.innerHTML = 'left wrist &nbsp;·&nbsp; pixel <b>' + px + '</b> across, <b>' + py + '</b> up &nbsp;→&nbsp; <b class="r">x = ' + m(q[0]) + ' m, y = ' + m(q[1]) + ' m</b>' +
      '<span class="hint">a known length in the picture turns pixels into metres: here 1 m = ' + Math.round(PXM) + ' pixels</span>';
  }
  var seg = el('div', 'iseg');
  [['mark', 'Physical markers'], ['pose', 'Pose estimation']].forEach(function (p, i) {
    var b = el('button', 'iseg-b' + (i ? '' : ' on'), p[1]); if (!i) b.setAttribute('data-reset', '1');
    b.addEventListener('click', function () { mode = p[0]; Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); }); draw(); });
    seg.appendChild(b);
  });
  ctl.appendChild(seg);
  slider(ctl, 'Frame', 0, G.n - 1, 1, k, function (v) { return String(v); }, function (v) { k = Math.round(v); draw(); });
  node._draw = draw;
  draw();
};


/* --- the transfer function applied to a whole equation, step by step --
   data-eq, data-mode (diff|int), data-from, data-to : the two labels
   ------------------------------------------------------------------ */
W.transferwork = function (node, d) {
  var mode = d.mode === 'int' ? 'int' : 'diff';
  var wrap = el('div', 'itwork');
  var head = el('div', 'itwork-head eq');
  var lines = el('div', 'itwork-lines');
  var res = el('div', 'itwork-res eq');
  var ctl = el('div', 'ictls');
  wrap.appendChild(head); wrap.appendChild(lines); wrap.appendChild(res); wrap.appendChild(ctl);
  node.appendChild(wrap);

  var T = polyParse(d.eq || '-t^3 + 6t^2') || [];
  var step = 0, timers = [];
  function maxStep() { return T.length + 2; }

  function work(t) {
    /* the rule on the slide: (n)(c) t^(n−1)  and  (c t^(n+1)) / (n+1) */
    function ct(c) {
      var a = Math.abs(c);
      return (c < 0 ? '−' : '') + (Math.abs(a - 1) < 1e-12 ? '' : pnum(a)) + 't';
    }
    if (mode === 'diff') {
      if (t.n === 0) return { html: 'for <b>' + termHTML(t, true) +
        '</b> — a constant has no slope, so it transfers to <b>0</b>', out: null };
      var o = { c: t.c * t.n, n: t.n - 1 };
      return { html: 'for <b>' + termHTML(t, true) + '</b> we transfer to (' + pnum(t.n) + ')(' +
        pnum(t.c) + ')t<sup>' + pnum(t.n) + ' − 1</sup> = <b>' + termHTML(o, true) + '</b>', out: o };
    }
    var oi = { c: t.c / (t.n + 1), n: t.n + 1 };
    return { html: 'for <b>' + termHTML(t, true) + '</b> we transfer to (' + ct(t.c) +
      '<sup>' + pnum(t.n) + ' + 1</sup>) / ' + pnum(t.n + 1) +
      ' = <b>' + termHTML(oi, true) + '</b>', out: oi };
  }

  function draw() {
    head.innerHTML = '<span class="ieqlab">start from</span> ' + (d.from || 'x(t)') + ' = ' +
      polyHTMLParts(T, 't', 'iterm');
    Array.prototype.forEach.call(head.querySelectorAll('.iterm'), function (sp, i) {
      sp.classList.add(PARTCOL[i % 6]);
      if (step >= 1 && (step === 1 || step - 2 === i)) sp.classList.add('hot');
    });
    /* Every line is always in the DOM; stepping through only fades them in.
       Building them up as you go would grow the panel a line at a time and
       shove the button underneath it down the slide on every step. */
    var html = '';
    html += '<div class="itwork-l' + (step >= 1 ? ' in' : '') +
      '"><span class="ieqlab">split into terms</span> ' +
      T.map(function (t, i) {
        return '<span class="iterm ' + PARTCOL[i % 6] + '">' + termHTML(t, true) + '</span>';
      }).join(' &nbsp;and&nbsp; ') + '</div>';
    T.forEach(function (t, i) {
      var w = work(t);
      html += '<div class="itwork-l ' + PARTCOL[i % 6] +
        (step >= i + 2 ? ' in' : '') + (step === i + 2 ? ' now' : '') + '">' + w.html + '</div>';
    });
    lines.innerHTML = html;
    var O = mode === 'diff' ? polyDiff(T) : polyInt(T);
    res.innerHTML = '<span class="ieqlab">this leaves</span> ' +
      (d.to || 'v(t)') + ' = <b>' + polyHTML(O) + '</b>' +
      (mode === 'int' ? '<span class="itwork-b"> + b<sub>o</sub></span>' : '');
    res.classList.toggle('in', step >= maxStep());
    nextb.textContent = step >= maxStep() ? '↻ Start again' : (step === 0 ? '▶ Work it through' : 'Next step');
  }
  function advance() {
    if (step >= maxStep()) step = 0; else step++;
    draw();
  }
  function runAll() {
    timers.forEach(clearTimeout); timers = [];
    step = 0; draw();
    var k;
    for (k = 1; k <= maxStep(); k++) {
      (function (j) { timers.push(setTimeout(function () { step = j; draw(); }, j * 950)); })(k);
    }
  }

  var row = el('div', 'ictl-row'); ctl.appendChild(row);
  var nextb = el('button', 'ibtn', '▶ Work it through');
  nextb.addEventListener('click', advance);
  row.appendChild(nextb);
  var runb = el('button', 'iseg-b', 'run it all');
  runb.addEventListener('click', runAll);
  row.appendChild(runb);

  if (d.edit !== '0') {
    var eq = eqInput(ctl, d.eq || '-t^3 + 6t^2', '-t^3 + 6t^2', function (P) {
      T = P; step = 0; timers.forEach(clearTimeout); timers = []; draw();
    });
    eq.row.querySelector('.ieqin-l').innerHTML = (d.from || 'x(t)') + ' =';
  }

  node._draw = draw;
  node._stop = function () { timers.forEach(clearTimeout); timers = []; };
  draw();
};

/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"stand": "arjun", "golf": "kenji"};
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
  var at = function (p) { var X = p[0] - ab[0], Y = p[1] - ab[1], C_ = Math.cos(rot), S_ = Math.sin(rot); return [x + f * S * (ab[0] + X * C_ - Y * S_), gy - S * (ab[1] + X * S_ + Y * C_)]; }, P = function (n) { return B.j[n] ? at(B.j[n]) : [x, gy]; }; P.com = at(B.com); P.B = B; P.at = at; P.again = function (k, part) { var z = {}, q; for (q in o) z[q] = o[q]; z.part = part; z.alpha = null; z.floor = null; guy(k, name, u, x, gy, S, z); }; return P;
}
/* the picture plane of a clip turned by az about the vertical and tilted by tl */
function viewOf(name, o) { var q = P3.clip(name), m = q && (q.m || q.f), r = m ? m.v[0] : [1, 0, 0], a = o.az || 0, t = o.tl || 0, R = [r[0] * Math.cos(a) - r[1] * Math.sin(a), r[0] * Math.sin(a) + r[1] * Math.cos(a), 0], l = Math.hypot(R[0], R[1]) || 1; R = [R[0] / l, R[1] / l, 0]; var E = [R[1], -R[0], 0]; return [R, [-E[0] * Math.sin(t), -E[1] * Math.sin(t), Math.cos(t)]]; }
/* a body that sways about its ankles by the angle a (forwards is positive), the feet stay on the ground */
function sway(c, name, x, gy, S, a, o) { o = o || {}; var ad = [{ b: 'pelvis', ax: [0, 1, 0], a: a }, { b: 'foot_l', ax: [0, 1, 0], a: -a }, { b: 'foot_r', ax: [0, 1, 0], a: -a }], A, B; o.add = ad.concat(o.more || []); if (!window.P3 || !P3.body || !(A = P3.body(name, 0, { who: o.who }))) return guy(c, name, 0, x, gy, S, o); B = P3.body(name, 0, o); var k = B.j.ankR, q = A.j.ankR; return guy(c, name, 0, x + (q[0] - k[0]) * S * (o.flip ? -1 : 1), gy + (k[1] - q[1]) * S, S, o); }

/* the golfer in 3D, face on, at the frame k of the recording; the club is the measured one: behind the body or in front of it */
function golfer3(c, G, k, fig, S, dark) {
  if (!window.P3 || !P3.body || !P3.clip('golf')) return null; var B = P3.body('golf', 0, {}); if (!B) return null; var far = (G.p3[1][k] + G.h3[1][k]) / 2 < -.24, club = function () { var a = [fig.X(G.J.hand[0][k]), fig.Y(G.J.hand[1][k])], b = [fig.X(G.J.tip[0][k]), fig.Y(G.J.tip[1][k])], dx = b[0] - a[0], dy = b[1] - a[1]; a = [a[0] - dx * .10, a[1] - dy * .10]; c.save(); c.lineCap = 'round'; c.strokeStyle = dark ? '#cbd5e1' : '#4b5563'; c.lineWidth = .013 * S; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.strokeStyle = dark ? '#94a3b8' : '#1f2937'; c.lineWidth = .026 * S; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0] + dx * .20, a[1] + dy * .20); c.stroke(); c.lineWidth = .055 * S; c.beginPath(); c.moveTo(b[0] - dx * .035, b[1] - dy * .035); c.lineTo(b[0], b[1]); c.stroke(); c.restore(); };
  if (far) club(); var P = guy(c, 'golf', k / (G.n - 1), fig.X(0), fig.Y(0), S, { who: 'kenji' }); if (!far) { club(); } return P;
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
function light() { return document.documentElement.getAttribute('data-theme') === 'light'; }
function castOf_(n) { return window.CAST[n] || 'mateo'; }
/* pictures that do not change while something else moves: drawn once, then copied */
function keep3(c, store, key, x, y, w, h, alpha, fn) {
  var id = key + (light() ? 'l' : 'd'), q = store[id]; if (!window.P3 || !P3.body || P3.wait || !PON) { c.save(); c.globalAlpha *= alpha; fn(c, x, y); c.restore(); return; }
  if (!q) { q = document.createElement('canvas'); q.width = Math.ceil(w * 3); q.height = Math.ceil(h * 3); var k = q.getContext('2d'); k.scale(3, 3); fn(k, 0, 0); store[id] = q; } c.save(); c.imageSmoothingQuality = 'high'; c.globalAlpha *= alpha; c.drawImage(q, x, y, w, h); c.restore();
}


/* ---------------- boot ---------------- */
/* ============================================================
   ONE SQUAT, RECORDED TWO WAYS (made-up data, slides 53 to 57)
   The true movement is an equation, so every calculated curve can be held
   against the right answer. The hip starts 0.95 m up, drops 0.50 m and comes
   back between 1 s and 3 s.
     video          30 a second, height, each one off by about 2 mm
     accelerometer  100 a second, acceleration with gravity taken away
   ============================================================ */
var SQ = null;
function squatData() {
  if (SQ) return SQ;
  var H0 = 0.95, DEP = 0.5, T0 = 1, T = 2, K = Math.PI / T, END = 5;
  function inn(t) { return t > T0 && t < T0 + T; }
  function y(t) { return inn(t) ? H0 - DEP * Math.pow(Math.sin(K * (t - T0)), 4) : H0; }
  function v(t) { var s = Math.sin(K * (t - T0)), c = Math.cos(K * (t - T0)); return inn(t) ? -4 * DEP * K * s * s * s * c : 0; }
  function a(t) { var s = Math.sin(K * (t - T0)), c = Math.cos(K * (t - T0)); return inn(t) ? -4 * DEP * K * K * (3 * s * s * c * c - s * s * s * s) : 0; }
  function normal(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
  var r = rng32(341), i, vt = [], vy = [], at = [], aa = [];
  /* the camera runs a little before and after, so the averages have frames on both sides */
  var xt = [], xy = [], PAD = 18;
  for (i = -PAD; i <= END * 30 + PAD; i++) { xt.push(i / 30); xy.push(y(i / 30) + 0.002 * normal(r)); }
  vt = xt.slice(PAD, -PAD); vy = xy.slice(PAD, -PAD);
  for (i = 0; i <= END * 100; i++) { at.push(i / 100); aa.push(a(i / 100) + 0.03 * normal(r)); }
  return (SQ = { y: y, v: v, a: a, H0: H0, END: END, vt: vt, vy: vy, xt: xt, xy: xy, PAD: PAD, at: at, aa: aa });
}
/* differences between neighbouring points, plotted half way between them */
function sqDiff(t, y) {
  var T = [], V = [], i;
  for (i = 1; i < t.length; i++) { T.push((t[i] + t[i - 1]) / 2); V.push((y[i] - y[i - 1]) / (t[i] - t[i - 1])); }
  return [T, V];
}
function sqMean(y, n) {              /* average of n neighbouring frames */
  var h = (n - 1) / 2;
  return y.map(function (_, i) { var k = Math.min(h, i, y.length - 1 - i), s = 0, j; for (j = i - k; j <= i + k; j++) s += y[j]; return s / (2 * k + 1); });
}
function sqSum(t, y, b) {            /* the integral sum, starting from b */
  var o = [b], i; for (i = 1; i < t.length; i++) o.push(o[i - 1] + (y[i] + y[i - 1]) / 2 * (t[i] - t[i - 1])); return o;
}
function sqVideo(n) {
  var S = squatData(), y = sqMean(S.xy, n), V = sqDiff(S.xt, y), A = sqDiff(V[0], V[1]);
  function cut(p) { var o = [[], []]; p[0].forEach(function (t, i) { if (t > -1e-6 && t < S.END + 1e-6) { o[0].push(t); o[1].push(p[1][i]); } }); return o; }
  return { y: cut([S.xt, y]), v: cut(V), a: cut(A) };
}
function sqAccel(off, v0, y0) {
  var S = squatData(), a = S.aa.map(function (q) { return q + off; }), v = sqSum(S.at, a, v0);
  return { a: [S.at, a], v: [S.at, v], y: [S.at, sqSum(S.at, v, y0)] };
}
function sqZip(p) { return p[0].map(function (t, i) { return [t, p[1][i]]; }); }
function sqRms(p, f, t0, t1) {
  var s = 0, n = 0; p[0].forEach(function (t, i) { if (t >= t0 && t <= t1) { s += Math.pow(p[1][i] - f(t), 2); n++; } }); return Math.sqrt(s / n);
}
function sqNum(v, k) { var s = v.toFixed(k); if (parseFloat(s) === 0) s = s.replace('-', ''); return s.replace('-', '−'); }
/* panels under each other on one clock. defs: {lab, col, r:[lo,hi], ticks, dec, share, truth, draw} */
function sqPanels(ax, defs) {
  var top = 25, bot = 44, gap = 29, H = ax.H - bot - top - gap * (defs.length - 1), tot = 0, y = top;
  defs.forEach(function (d) { tot += d.share || 1; });
  ax.clear();
  defs.forEach(function (d, i) {
    var h = H * (d.share || 1) / tot, last = i === defs.length - 1, c = ax.c;
    ax.pt = y; ax.pb = ax.H - y - h; ax.setRange(0, 5.05, d.r[0], d.r[1]); y += h + gap;
    ax.frame({ grid: true, zero: true, xticks: [0, 1, 2, 3, 4, 5], yticks: d.ticks, xfmt: last ? null : function () { return ''; },
      xlabel: last ? 'time (s)' : null, yfmt: function (v) { return sqNum(v, d.dec || 0); } });
    ax.text(d.lab, ax.pl, ax.pt - 12, { px: true, size: 15, weight: '700', color: d.col || INK });
    if (d.right) ax.text(ax.portrait ? 'grey: true' : d.right, ax.W - ax.pr, ax.pt - 12, { px: true, size: 14, weight: '600', color: MUT, align: 'right' });
    c.save(); c.beginPath(); c.rect(ax.pl, ax.pt - 2, ax.W - ax.pl - ax.pr, h + 4); c.clip();
    if (d.truth) ax.fn(d.truth, { from: 0, to: 5, color: SOFT, width: 6, n: 500 });
    d.draw(ax);
    c.restore();
  });
}
function sqAxes(cv, o) {
  var P = !!window.DECK_PORTRAIT; o = o || {};
  return new Axes(cv, { w: o.w || 720, h: P ? (o.ph || 520) : (o.h || 410), padl: 54, padr: 12, xmin: 0, xmax: 5, ymin: 0, ymax: 1 });
}

/* --- 53: the two recordings --- */
W.squatSetup = function (node) {
  var S = squatData(), t = 2, P = !!window.DECK_PORTRAIT;
  var wrap = el('div', 'iwrap'), stage = el('div', 'istage igolf isquat'), ctl = el('div', 'ictls');
  var A = el('div'), B = el('div'), cA = el('canvas'), cB = el('canvas');
  A.appendChild(cA); B.appendChild(cB); stage.appendChild(A); stage.appendChild(B); wrap.appendChild(stage); wrap.appendChild(ctl); node.appendChild(wrap);
  var FW = 280, FH = 420, SP = 2.05, hw = SP * FW / FH / 2;
  var fig = new Axes(cA, { w: FW, h: FH, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0.02 - hw, xmax: 0.02 + hw, ymin: -0.16, ymax: SP - 0.16 });
  var ax = sqAxes(cB, { w: 470, h: 420, ph: 400 });
  function limb(a, b, w, col) {
    var c = fig.c; c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = w * FH / SP;
    c.beginPath(); c.moveTo(fig.X(a[0]), fig.Y(a[1])); c.lineTo(fig.X(b[0]), fig.Y(b[1])); c.stroke();
  }
  function person() {
    var dark = document.documentElement.getAttribute('data-theme') !== 'light', c = fig.c;
    c.fillStyle = dark ? '#1f2c44' : '#e6e9ee'; c.fillRect(0, 0, FW, FH);
    c.fillStyle = dark ? '#26405a' : '#cfd9d0'; c.fillRect(0, fig.Y(0), FW, FH);
    var skin = dark ? '#b08d74' : '#c79f83', G3, shirt = dark ? '#5d7390' : '#7d93ad', sleeve = dark ? '#506580' : '#6c829c', leg = dark ? '#47536a' : '#59647a', shoe = dark ? '#222b3a' : '#2f3642';
    var h = S.y(t), q = (S.H0 - h) / 0.5, ank = [-0.03, 0.08], hip = [-0.03 - 0.30 * q, h], L = 0.44;
    var dx = hip[0] - ank[0], dy = hip[1] - ank[1], D = Math.min(Math.sqrt(dx * dx + dy * dy), 2 * L - 1e-4), m = Math.sqrt(L * L - D * D / 4);
    var kne = [ank[0] + dx / 2 + m * dy / D, ank[1] + dy / 2 - m * dx / D];             /* the knee bends forward */
    var th = 0.05 + 0.72 * q, sho = [hip[0] + 0.5 * Math.sin(th), hip[1] + 0.5 * Math.cos(th)];
    var hd = [sho[0] + 0.02 + 0.2 * Math.sin(th * 0.55), sho[1] + 0.2 * Math.cos(th * 0.55)];
    var arm = -1.45 + 1.4 * q, elb = [sho[0] + 0.28 * Math.cos(arm), sho[1] + 0.28 * Math.sin(arm)], wri = [elb[0] + 0.26 * Math.cos(arm + 0.1), elb[1] + 0.26 * Math.sin(arm + 0.1)];
    var JJ = { hip: hip, knee: kne, ank: ank, heel: [ank[0] - .06, .03], toe: [ank[0] + .17, .03], sh: [sho[0] - .02 * Math.sin(th), sho[1] - .02 * Math.cos(th)], el: elb, wr: wri, neck: [sho[0] + .02, sho[1] + .06], head: [hd[0] + .02, hd[1] + .04] };
    G3 = poseSag(c, function (n) { var q = JJ[n] || JJ[n.slice(0, -1)]; return [fig.X(q[0]), fig.Y(q[1])]; }, FH / SP, { who: 'arjun', k: 1.03, dir: 1, sole: .03 }); if (G3 && G3.B) { var hq_ = G3('hipR'); JJ.off = [hq_[0], hq_[1]]; }
    if (!G3) {
    limb([ank[0] - 0.05, 0.035], [ank[0] + 0.17, 0.035], 0.075, shoe);
    limb(ank, kne, 0.105, leg); limb(kne, hip, 0.15, leg);
    limb([hip[0] + 0.03 * Math.sin(th), hip[1] + 0.03 * Math.cos(th)], [sho[0] - 0.04 * Math.sin(th), sho[1] - 0.04 * Math.cos(th)], 0.2, shirt);
    limb(sho, hd, 0.09, skin);
    c.fillStyle = skin; c.beginPath(); c.ellipse(fig.X(hd[0] + 0.01), fig.Y(hd[1] + 0.03), 0.09 * FH / SP, 0.115 * FH / SP, 0, 0, 7); c.fill();
    limb(sho, elb, 0.085, sleeve); limb(elb, wri, 0.065, skin);
    }
    /* the sensor on the belt, with the marker on it */
    var X = fig.X(hip[0]), Y = fig.Y(hip[1]);
    c.fillStyle = '#111827'; c.fillRect(X - 11, Y - 11, 22, 22); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(X, Y, 7, 0, 7); c.fill();
    c.strokeStyle = '#c2410c'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#c2410c'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(X - 24, fig.Y(0)); c.lineTo(X - 24, Y); c.stroke(); c.setLineDash([]);
  }
  function upto(p, step) { return sqZip(p).filter(function (q, i) { return i % step === 0 && q[0] <= t + 1e-6; }); }
  function draw() {
    fig.clear(); person();
    var v = [S.vt, S.vy], a = [S.at, S.aa], iv = Math.round(t * 30), ia = Math.round(t * 100);
    sqPanels(ax, [
      { lab: 'video: height of the hip (m)', col: GRN, r: [0.38, 1.03], ticks: [0.4, 0.6, 0.8, 1], dec: 1,
        draw: function (g) { g.dots(upto(v, 1), { color: GRN, r: 2.7 }); g.dots([[S.vt[iv], S.vy[iv]]], { color: ACC, r: 6 }); } },
      { lab: 'accelerometer: acceleration (m/s²)', col: ORG, r: [-4, 6], ticks: [-3, 0, 3, 6],
        draw: function (g) { g.dots(upto(a, 1), { color: ORG, r: 1.7 }); g.dots([[S.at[ia], S.aa[ia]]], { color: ACC, r: 6 }); } }]);
  }
  slider(ctl, 'Time', 0, 5, 0.1, t, function (v) { return v.toFixed(1) + ' s'; }, function (v) { t = v; draw(); });
  node._draw = draw; draw();
};

/* --- 54: differentiate the video twice --- */
W.squatDiff = function (node) {
  var S = squatData(), u = build(node), ax = sqAxes(u.cv), out = readout(u.ctl), n = 1;
  function draw() {
    var R = sqVideo(n), pk = -Infinity;
    R.a[1].forEach(function (q, i) { if (R.a[0][i] > 1.7 && R.a[0][i] < 2.3) pk = Math.max(pk, q); });
    sqPanels(ax, [
      { lab: 'height (m), measured', col: GRN, r: [0.38, 1.03], ticks: [0.4, 0.7, 1], dec: 1, share: 0.8, truth: S.y, right: 'grey: the true movement', draw: function (g) { g.poly(sqZip(R.y), { color: GRN, width: 2 }); } },
      { lab: 'velocity (m/s), calculated', col: BLUE, r: [-1.4, 1.4], ticks: [-1, 0, 1], share: 0.8, truth: S.v, draw: function (g) { g.poly(sqZip(R.v), { color: BLUE, width: 2 }); } },
      { lab: 'acceleration (m/s²), calculated', col: ORG, r: [-15, 15], ticks: [-10, 0, 10], share: 1.7, truth: S.a, draw: function (g) { g.poly(sqZip(R.a), { color: ORG, width: 2 }); } }]);
    out.innerHTML = 'standing still, the acceleration should be 0: it is off by about <b class="r">' + sqRms(R.a, S.a, 0, 0.5).toFixed(1) + ' m/s²</b>' +
      '<span class="hint">' + (n === 1 ? 'the real peak at the bottom of the squat is ' + S.a(2).toFixed(1) + ' m/s², hidden in the noise'
        : 'peak at the bottom of the squat: ' + pk.toFixed(1) + ' m/s², and the true one is ' + S.a(2).toFixed(1) + ' m/s²') + '</span>';
  }
  slider(u.ctl, 'Frames averaged', 1, 31, 2, n, function (v) { return v === 1 ? 'none' : String(v); }, function (v) { n = v; draw(); });
  node._draw = draw; draw();
};

/* --- 55: integrate the accelerometer twice --- */
W.squatInt = function (node) {
  var S = squatData(), u = build(node), ax = sqAxes(u.cv), out = readout(u.ctl), mg = 5;
  function draw() {
    var e = mg * 9.81 / 1000, R = sqAccel(e, 0, 0), end = R.y[1][R.y[1].length - 1];
    sqPanels(ax, [
      { lab: 'acceleration (m/s²), measured', col: ORG, r: [-4, 6], ticks: [-3, 0, 3, 6], share: 0.9, truth: S.a, right: 'grey: the true movement', draw: function (g) { g.poly(sqZip(R.a), { color: ORG, width: 1.7 }); } },
      { lab: 'velocity (m/s), calculated', col: BLUE, r: [-1.6, 1.6], ticks: [-1, 0, 1], share: 0.9, truth: S.v, draw: function (g) { g.poly(sqZip(R.v), { color: BLUE, width: 2.2 }); } },
      { lab: 'change in height (m), calculated', col: GRN, r: [-1.5, 1.5], ticks: [-1, 0, 1], share: 1.3, truth: function (t) { return S.y(t) - S.H0; }, draw: function (g) { g.poly(sqZip(R.y), { color: GRN, width: 2.4 }); g.dots([[5, end]], { color: ACC, r: 6 }); } }]);
    out.innerHTML = 'after 5 s the hip should be back at 0: it is at <b class="r">' + sqNum(end, 2) + ' m</b>' +
      '<span class="hint">½ × error × t² = ½ × ' + sqNum(e, 3) + ' × 5² = ' + sqNum(0.5 * e * 25, 2) + ' m</span>';
  }
  slider(u.ctl, 'Error in gravity', -10, 10, 1, mg, function (v) { return sqNum(v / 1000, 3) + ' g'; }, function (v) { mg = v; draw(); });
  node._draw = draw; draw();
};

/* --- 56: the starting values --- */
W.squatStart = function (node) {
  var S = squatData(), u = build(node), ax = sqAxes(u.cv, { h: 380, ph: 440 }), out = readout(u.ctl), v0 = 0, y0 = 0;
  function draw() {
    var R = sqAccel(0, v0, y0), end = R.y[1][R.y[1].length - 1], ok = Math.abs(v0) < 1e-9 && Math.abs(y0 - S.H0) < 1e-9;
    sqPanels(ax, [
      { lab: 'velocity (m/s)', col: BLUE, r: [-1.6, 1.6], ticks: [-1, 0, 1], share: 0.8, truth: S.v, right: 'grey: the true movement', draw: function (g) { g.poly(sqZip(R.v), { color: BLUE, width: 2.2 }); g.dots([[0, v0]], { color: ACC, r: 6 }); } },
      { lab: 'height of the hip (m)', col: GRN, r: [-1.7, 2.7], ticks: [-1, 0, 1, 2], share: 1.5, truth: S.y, draw: function (g) { g.poly(sqZip(R.y), { color: GRN, width: 2.4 }); g.dots([[0, y0]], { color: ACC, r: 6 }); } }]);
    out.innerHTML = ok ? '<b class="g">standing still, 0.95 m up</b>: with the right starting values the curve sits on the true movement'
      : 'starts at <b class="r">' + sqNum(y0, 2) + ' m</b> and ends at <b class="r">' + sqNum(end, 2) + ' m</b>; the true hip starts and ends at <b>0.95 m</b>';
  }
  slider(u.ctl, 'Starting velocity (m/s)', -0.3, 0.3, 0.05, v0, function (v) { return sqNum(v, 2); }, function (v) { v0 = Math.round(v * 100) / 100; draw(); });
  slider(u.ctl, 'Starting height (m)', 0, 1.2, 0.05, y0, function (v) { return v.toFixed(2); }, function (v) { y0 = Math.round(v * 100) / 100; draw(); });
  node._draw = draw; draw();
};

/* --- 57: both, against the right answer --- */
W.squatBoth = function (node) {
  var S = squatData(), u = build(node), ax = sqAxes(u.cv, { h: 372 }), tab = el('div', 'isq-tab'), fixed = false;
  u.ctl.parentNode.insertBefore(tab, u.ctl);
  function draw() {
    var i, m = 0, e = 5 * 9.81 / 1000;
    for (i = 0; i < 100; i++) m += (S.aa[i] + e) / 100;               /* the first second, standing still */
    var V = sqVideo(fixed ? 9 : 1), A = sqAccel(fixed ? e - m : e, 0, fixed ? S.H0 : 0);
    function two(k, w) { return function (g) { g.poly(sqZip(V[k]), { color: BLUE, width: w || 2 }); g.poly(sqZip(A[k]), { color: ORG, width: w || 2 }); }; }
    sqPanels(ax, [
      { lab: 'height (m)', r: [-0.7, 1.3], ticks: [-0.5, 0, 0.5, 1], dec: 1, truth: S.y, right: 'grey: the true movement', draw: two('y', 2.4) },
      { lab: 'velocity (m/s)', r: [-1.5, 1.5], ticks: [-1, 0, 1], truth: S.v, draw: two('v') },
      { lab: 'acceleration (m/s²)', r: [-9, 9], ticks: [-5, 0, 5], share: 1.2, truth: S.a, draw: two('a', 1.7) }]);
    function r(R, k, d) { return sqRms(R[k], S[k], 0, 5).toFixed(d); }
    tab.innerHTML = '<table><thead><tr><th>typical error</th><th>height (m)</th><th>velocity (m/s)</th><th>acceleration (m/s²)</th></tr></thead><tbody>' +
      '<tr class="v"><th>video</th><td class="m">' + r(V, 'y', 3) + '</td><td>' + r(V, 'v', 2) + '</td><td>' + r(V, 'a', 2) + '</td></tr>' +
      '<tr class="a"><th>accelerometer</th><td>' + r(A, 'y', 3) + '</td><td>' + r(A, 'v', 2) + '</td><td class="m">' + r(A, 'a', 2) + '</td></tr></tbody></table>';
  }
  var seg = el('div', 'iseg');
  [['Straight from the recordings', false], ['After the corrections', true]].forEach(function (p, i) {
    var b = el('button', 'iseg-b' + (i ? '' : ' on'), p[0]); if (!i) b.setAttribute('data-reset', '1');
    b.addEventListener('click', function () { fixed = p[1]; Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); }); draw(); });
    seg.appendChild(b);
  });
  u.ctl.appendChild(seg);
  node._draw = draw; draw();
};

var MAP = {
  imu: W.imu,
  grapher: W.grapher,
  eqparts: W.eqparts,
  curvefit: W.curvefit,
  transfer: W.transfer,
  transferwork: W.transferwork,
  termsplit: W.termsplit,
  golf: W.golf, 'video-track': W.videoTrack,
  'squat-setup': W.squatSetup, 'squat-diff': W.squatDiff, 'squat-int': W.squatInt,
  'squat-start': W.squatStart, 'squat-both': W.squatBoth,
  vkin: W.vkin,
  video: W.video,
  'fd-sprint': W.fdSprint, 'sprint-back': W.sprintBack, 'cum-vel': W.cumVel,
  sprint: W.sprint, 'triple-slope': W.tripleSlope,
  'tangent-zoom': W.tangentZoom, 'slope-transfer': W.slopeTransfer,
  'series-reveal': W.seriesReveal,
  secant: W.secant, sections: W.sections, tangent: W.tangent, 'tangent-travel': W.tangentTravel,
  'power-rule': W.powerRule, 'finite-diff': W.finiteDiff, cumulative: W.cumulative,
  riemann: W.riemann, bracket: W.bracket, 'integral-sum': W.integralSum, 'initial-value': W.initialValue,
  'area-rect': W.areaRect, 'line-explorer': W.lineExplorer, drift: W.drift
};

/* Reveal listens for a drag anywhere on the deck so a swipe changes slide, and
   on a touch screen it calls preventDefault() on the first pointermove of every
   gesture. That also cancels the click the browser would otherwise synthesise,
   so a tap on a text field never focuses it and the keyboard never opens — the
   f(t) box could not be typed into on a phone at all. data-prevent-swipe is
   reveal's own opt-out: it leaves the controls alone. Swiping anywhere else on
   the slide, including across the graph, still turns the page. */
function noSwipe(root) {
  Array.prototype.forEach.call(
    root.querySelectorAll('.ieqin, .ictls, .ictl, input, textarea, select'),
    function (e) { e.setAttribute('data-prevent-swipe', ''); });
}

function keepIt(n, name) {
  var kids = Array.prototype.slice.call(n.querySelectorAll('.iwrap')); if (!kids.length) return;
  kids.forEach(function (k) { k.parentNode.removeChild(k); }); keepFull = true; try { MAP[name](n, n.dataset); } finally { keepFull = false; }
}
function make(n) {
  var name = n.getAttribute('data-widget');
  if (MAP[name]) {
    try {
      MAP[name](n, n.dataset);
      if (LEAN && !n._draw && LEANCV.some(function (c) { return n.contains(c); })) keepIt(n, name);
    } catch (e) { console.error(name, e); }
  }
  noSwipe(n);
}

/* Rebuild every figure from scratch — used when the phone is turned and the
   canvases need a different coordinate box. Stop any animation first, or its
   requestAnimationFrame keeps drawing into a canvas that is no longer here. */
window.EPHE341_REBOOT = function () {
  Array.prototype.forEach.call(document.querySelectorAll('.iplot'), function (n) {
    if (n._stop) { try { n._stop(); } catch (e) {} }
    n._draw = n._stop = n._start = null;
    Array.prototype.forEach.call(n.querySelectorAll('canvas'), function (c) { c.width = c.height = 0; });
    n.innerHTML = '';
    make(n);
  });
  leanSlides();
};

function init() {
  Array.prototype.forEach.call(document.querySelectorAll('.iplot'), make);
  if (LEAN && window.Reveal) { leanSlides(); Reveal.on('ready', function () { leanSlides(); }); Reveal.on('slidechanged', function (ev) { leanSlides(ev.currentSlide); }); }
  window.addEventListener('ephe341-theme', function () {
    readTheme();
    Array.prototype.forEach.call(document.querySelectorAll('.iplot'), function (n) {
      if (n._draw) { try { n._draw(); } catch (e) {} }
    });
  });
  if (window.Reveal) {
    Reveal.on('slidechanged', function (ev) {
      // stop animations on the slide we left
      if (ev.previousSlide) Array.prototype.forEach.call(ev.previousSlide.querySelectorAll('.iplot'), function (n) { if (n._stop) n._stop(); });
      if (ev.currentSlide) Array.prototype.forEach.call(ev.currentSlide.querySelectorAll('.iplot'), function (n) { if (n._start) n._start(); });
    });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
