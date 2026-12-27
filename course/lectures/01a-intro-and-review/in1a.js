/* ======================================================================
   EPHE 341 — Introduction and Review (lecture 1a)

   The first lecture of the course, and the last one to be converted — which
   turns out to be the right order, because its last act is a map of the
   nineteen decks that now exist, and that could not have been drawn before.

   Three things happen here. The lecture says what biomechanics is and how
   this course will do it; it reviews the mathematics the rest of the term
   assumes — real numbers, exponents, solving equations, trigonometry; and
   it sets up the anatomical planes and axes that every later lecture uses
   without re-explaining.

   The review content is evaluated rather than asserted: sixteen theorems,
   eight laws of exponents, the special-angle table, the sine and cosine
   laws, three equation examples and two trigonometry examples, each drawn
   so that the answer can be checked against the picture.

   The figures here mostly measure rather than assert. The triangle is
   draggable and reports its own sides and angles; the exponent laws are
   evaluated on both sides; the quadratic's roots are read off the curve.
   And the anatomical planes are drawn on a measured walking body rather
   than a diagram, because source slides 39 to 58 are twenty pictures of one
   figure being turned by hand.

   parts/selftest.js checks every number in the worked examples against
   the figures that draw them.
   ====================================================================== */
(function () {
'use strict';

var D = window.DECK;
var Axes = D.Axes, el = D.el, slider = D.slider, playBtn = D.playBtn,
    readout = D.readout, build = D.build, axisTicks = D.axisTicks;
function C() { return D.colors(); }

/* ---------------- shared UI, same vocabulary as the other decks --------- */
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
/* fit.js's prewarm presses every .iseg-b and .icalc-chip it is not told to
   leave alone. A control that chooses WHAT IS SHOWN has to opt out or the
   handout page is whatever the sweep happened to press last. */
function keepOut(row) {
  Array.prototype.forEach.call(row.querySelectorAll('.iseg-b, .icalc-chip'),
    function (b) { b.setAttribute('data-unsafe', '1'); });
  return row;
}
function ctlRow(host) { var r = el('div', 'ictl-row'); host.appendChild(r); return r; }
function fmt(v, n) { n = n == null ? 2 : n; return v.toFixed(n); }
function minus(s) { return String(s).replace(/-/g, '−'); }
function num(v, n) { return minus(fmt(v, n)); }

function label(c, s, x, y, o) {
  o = o || {};
  c.save();
  c.font = (o.weight || 600) + ' ' + (o.size || 13) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'center';
  c.textBaseline = o.baseline || 'middle';
  if (o.plate) {
    var w = c.measureText(s).width, h = (o.size || 13) * 1.25;
    var x0 = o.align === 'left' ? x - 3 : o.align === 'right' ? x - w - 3 : x - w / 2 - 3;
    c.fillStyle = C().PLATE; c.globalAlpha = o.plateAlpha == null ? .86 : o.plateAlpha;
    c.fillRect(x0, y - h / 2, w + 6, h);
    c.globalAlpha = 1;
  }
  c.fillStyle = o.color || C().INK;
  /* A safety net, not a layout tool: condense rather than let a caption run
     off the canvas.  Canvas clips silently at the edge, which on a phone
     chopped the ends off several footer lines.  Anything that overruns badly
     should still be wrapped with wrapLabel. */
  if (o.fit === false) {
    c.fillText(s, x, y);
  } else {
    var al = o.align || 'center';
    /* the context is scaled by the device pixel ratio, so recover the width
       in drawing units from the current transform */
    var k = (c.getTransform ? c.getTransform().a : 1) || 1;
    var CW = c.canvas.width / k;
    var room = al === 'left' ? CW - x - 4
             : al === 'right' ? x - 4
             : 2 * Math.min(x, CW - x) - 6;
    if (room > 20) c.fillText(s, x, y, room); else c.fillText(s, x, y);
  }
  c.restore();
}
function arrow(c, x1, y1, x2, y2, o) {
  o = o || {};
  var dx = x2 - x1, dy = y2 - y1, m = Math.hypot(dx, dy);
  if (m < 0.6) return;
  var head = Math.min(o.head || 10, m * 0.55);
  var ux = dx / m, uy = dy / m;
  c.save();
  c.strokeStyle = o.color || C().INK; c.fillStyle = o.color || C().INK;
  c.lineWidth = o.width || 2.2; c.lineCap = 'round';
  if (o.dash) c.setLineDash(o.dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - ux * head * 0.82, y2 - uy * head * 0.82); c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(x2, y2);
  c.lineTo(x2 - ux * head - uy * head * 0.42, y2 - uy * head + ux * head * 0.42);
  c.lineTo(x2 - ux * head + uy * head * 0.42, y2 - uy * head - ux * head * 0.42);
  c.closePath(); c.fill();
  c.restore();
}
function key(c, x, y, rows, o) {
  o = o || {};
  var size = o.size || 11.5, lh = size * 1.55, pad = 7;
  c.save();
  c.font = '600 ' + size + 'px ui-sans-serif,system-ui,sans-serif';
  var w = 0;
  rows.forEach(function (r) { w = Math.max(w, c.measureText(r[1]).width); });
  w += 26 + pad * 2;
  var h = rows.length * lh + pad * 2;
  c.fillStyle = C().PLATE; c.globalAlpha = .92; c.fillRect(x, y, w, h);
  c.globalAlpha = 1; c.strokeStyle = C().GRID; c.lineWidth = 1;
  c.strokeRect(x + .5, y + .5, w - 1, h - 1);
  rows.forEach(function (r, i) {
    var yy = y + pad + lh * i + lh / 2;
    c.strokeStyle = r[0]; c.lineWidth = 3; c.beginPath();
    c.moveTo(x + pad, yy); c.lineTo(x + pad + 17, yy); c.stroke();
    c.fillStyle = C().INK; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(r[1], x + pad + 24, yy);
  });
  c.restore();
  return { w: w, h: h };
}

/* ======================================================================
   Shared geometry.

   Scene: a plain world-to-pixel map with y pointing UP, so a free body
   diagram can be written in the units of the problem (metres, centimetres)
   and nothing in a widget has to think about canvas y running downwards.

   The moment helpers are the heart of the lecture and are used by every
   figure that quotes a number.  perp() returns the SIGNED perpendicular
   distance from a point to a line of action, positive when the line passes
   on the counter-clockwise side, so moment = F * perp with no further
   bookkeeping.
   ====================================================================== */

function Scene(ctx, box) {
  this.c = ctx;
  this.bx = box;                 /* {x, y, w, h} in pixels */
  this.k = 1; this.ox = 0; this.oy = 0;
}
/* fit a world rectangle into the pixel box, preserving aspect */
Scene.prototype.fit = function (x0, y0, x1, y1, pad) {
  pad = pad == null ? 8 : pad;
  var b = this.bx;
  var kx = (b.w - 2 * pad) / (x1 - x0), ky = (b.h - 2 * pad) / (y1 - y0);
  this.k = Math.min(kx, ky);
  this.ox = b.x + b.w / 2 - (x0 + x1) / 2 * this.k;
  this.oy = b.y + b.h / 2 + (y0 + y1) / 2 * this.k;
  return this;
};
Scene.prototype.X = function (v) { return this.ox + v * this.k; };
Scene.prototype.Y = function (v) { return this.oy - v * this.k; };
Scene.prototype.L = function (v) { return v * this.k; };          /* world length -> px */

/* signed perpendicular distance from point p to the line through a with
   direction u (need not be a unit vector).  Positive = p is clockwise of
   the line, i.e. the force about p turns counter-clockwise. */
function perp(px, py, ax, ay, ux, uy) {
  var m = Math.hypot(ux, uy);
  if (m < 1e-12) return 0;
  return ((ax - px) * uy - (ay - py) * ux) / m;
}
/* moment of force (fx, fy) applied at (ax, ay) about the point (px, py) */
function moment(px, py, ax, ay, fx, fy) {
  return (ax - px) * fy - (ay - py) * fx;
}

/* draw a line of action as a long dashed line through a point */
function loa(c, s, ax, ay, ux, uy, o) {
  o = o || {};
  var m = Math.hypot(ux, uy); if (m < 1e-9) return;
  var ex = ux / m, ey = uy / m, R = o.len || 400;
  c.save();
  c.strokeStyle = o.color || C().MUT;
  c.lineWidth = o.width || 1.3;
  c.setLineDash(o.dash || [6, 5]);
  c.globalAlpha = o.alpha == null ? .78 : o.alpha;
  c.beginPath();
  c.moveTo(s.X(ax) - ex * R, s.Y(ay) + ey * R);
  c.lineTo(s.X(ax) + ex * R, s.Y(ay) - ey * R);
  c.stroke();
  c.restore();
}

/* the perpendicular from a point onto a line, with a right-angle tick and a
   label.  Returns the signed distance it drew. */
function dropPerp(c, s, px, py, ax, ay, ux, uy, o) {
  o = o || {};
  var m = Math.hypot(ux, uy); if (m < 1e-9) return 0;
  var ex = ux / m, ey = uy / m;
  var t = (px - ax) * ex + (py - ay) * ey;        /* projection along the line */
  var fx = ax + ex * t, fy = ay + ey * t;         /* foot of the perpendicular */
  var d = Math.hypot(px - fx, py - fy);
  c.save();
  c.strokeStyle = o.color || C().ORG;
  c.lineWidth = o.width || 2.2;
  if (o.dash) c.setLineDash(o.dash);
  c.beginPath(); c.moveTo(s.X(px), s.Y(py)); c.lineTo(s.X(fx), s.Y(fy)); c.stroke();
  c.setLineDash([]);
  /* right-angle tick at the foot */
  if (d * s.k > 16) {
    var g = 9 / s.k;
    var nx = (px - fx) / (d || 1), ny = (py - fy) / (d || 1);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(s.X(fx + nx * g), s.Y(fy + ny * g));
    c.lineTo(s.X(fx + nx * g - ex * g), s.Y(fy + ny * g - ey * g));
    c.lineTo(s.X(fx - ex * g), s.Y(fy - ey * g));
    c.stroke();
  }
  c.restore();
  if (o.label && d * s.k > 14) {
    label(c, o.label, (s.X(px) + s.X(fx)) / 2, (s.Y(py) + s.Y(fy)) / 2,
          { color: o.color || C().ORG, size: o.size || 13, plate: true });
  }
  return d;
}

/* a curved arrow showing the sense of a moment, centred on (x, y) in pixels */
function spin(c, x, y, r, ccw, o) {
  o = o || {};
  var a0 = ccw ? -0.55 : 0.55, a1 = ccw ? -2.5 : 2.5;
  c.save();
  c.strokeStyle = o.color || C().ACC; c.fillStyle = o.color || C().ACC;
  c.lineWidth = o.width || 2.4; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r, a0, a1, !ccw); c.stroke();
  var ax = x + r * Math.cos(a1), ay = y + r * Math.sin(a1);
  var tx = (ccw ? 1 : -1) * Math.sin(a1), ty = (ccw ? -1 : 1) * Math.cos(a1);
  var h = o.head || 8;
  c.beginPath();
  c.moveTo(ax + tx * h, ay + ty * h);
  c.lineTo(ax - tx * h * 0.35 - Math.cos(a1) * h * 0.9, ay - ty * h * 0.35 - Math.sin(a1) * h * 0.9);
  c.lineTo(ax - tx * h * 0.35 + Math.cos(a1) * h * 0.9, ay - ty * h * 0.35 + Math.sin(a1) * h * 0.9);
  c.closePath(); c.fill();
  c.restore();
}

/* a joint marker */
function pin(c, x, y, r, o) {
  o = o || {};
  c.save();
  c.fillStyle = o.fill || C().PLATE; c.strokeStyle = o.color || C().INK;
  c.lineWidth = o.width || 2;
  c.beginPath(); c.arc(x, y, r || 5, 0, 7); c.fill(); c.stroke();
  c.restore();
}

/* A second set of plot axes sharing one canvas.  Constructing another Axes
   on the same element resets cv.width, which blanks everything already
   drawn and re-scales the context -- so build a view that borrows the
   context instead of taking the canvas over. */
function sub(ax, pl, pt, pr, pb) {
  var v = Object.create(Axes.prototype);
  v.cv = ax.cv; v.c = ax.c; v.o = {};
  v.W = ax.W; v.H = ax.H; v.portrait = ax.portrait;
  v.pl = pl; v.pt = pt; v.pr = pr; v.pb = pb;
  v.setRange(0, 1, 0, 1);
  return v;
}

/* A centred caption that wraps to the canvas width instead of running off
   both edges, which is what every long footer line did in portrait.  Draws
   upwards from `y` so the last line sits where a single line would have,
   and returns the y of the topmost line it drew. */
function wrapLabel(c, txt, x, y, maxW, o) {
  o = o || {};
  var size = o.size || 11, lh = o.lh || size * 1.45;
  c.save();
  c.font = (o.weight || 600) + ' ' + size + 'px ui-sans-serif,system-ui,sans-serif';
  var words = String(txt).split(' '), lines = [], cur = '';
  for (var i = 0; i < words.length; i++) {
    var t = cur ? cur + ' ' + words[i] : words[i];
    if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  c.restore();
  var y0 = y - (lines.length - 1) * lh;
  lines.forEach(function (ln, k) {
    label(c, ln, x, y0 + k * lh, { size: size, color: o.color, weight: o.weight || 600,
                                   align: o.align || 'center', plate: o.plate });
  });
  return y0;
}

/* ======================================================================
   The mathematics, and the body.

   Everything the figures compute lives here, so that the self-test runs the
   same arithmetic the slides draw rather than a second copy of it.

   `tri` is the only triangle solver in the deck. Give it any sufficient
   combination — two sides and the angle between them, two angles and a side,
   three sides — and it returns all six parts plus which law it used, which is
   the thing source slides 34 to 36 are actually teaching: the law you reach for
   is decided by what you were given, not by what you want.
   ====================================================================== */
var DA = window.IN1A || null;
var RAD = Math.PI / 180, DEG = 180 / Math.PI;

/* ---------------------------------------------------------------------
   A triangle, from whatever is known.  Sides a, b, c face angles A, B, C.
   --------------------------------------------------------------------- */
function triFromSAS(b, C, a) {               /* two sides, the angle between */
  var c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(C * RAD));
  return triFromSSS(a, b, c, 'the cosine law');
}
function triFromSSS(a, b, c, why) {
  var A = Math.acos(clamp((b * b + c * c - a * a) / (2 * b * c))) * DEG;
  var B = Math.acos(clamp((a * a + c * c - b * b) / (2 * a * c))) * DEG;
  var C = 180 - A - B;
  return { a: a, b: b, c: c, A: A, B: B, C: C, law: why || 'the cosine law' };
}
function triFromAAS(A, B, c) {               /* two angles and a side */
  var C = 180 - A - B;
  var k = c / Math.sin(C * RAD);
  return { a: k * Math.sin(A * RAD), b: k * Math.sin(B * RAD), c: c,
           A: A, B: B, C: C, law: 'the sine law' };
}
function clamp(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }

/* the right-angle shortcuts, which are the sine and cosine laws with one
   angle set to 90 degrees and nothing else different */
function triRight(hyp, ang) {
  return { hyp: hyp, ang: ang, opp: hyp * Math.sin(ang * RAD),
           adj: hyp * Math.cos(ang * RAD), third: 90 - ang };
}

/* the three vertices of a triangle with side c along the x axis */
function triPoints(t) {
  var A = [0, 0], B = [t.c, 0];
  var Cx = t.b * Math.cos(t.A * RAD), Cy = t.b * Math.sin(t.A * RAD);
  return { A: A, B: B, C: [Cx, Cy] };
}

/* ---------------------------------------------------------------------
   The eight laws of exponents, each evaluated on both sides.
   --------------------------------------------------------------------- */
function expoCheck(e) {
  var c = e.c, d = e.d, a = e.a, b = e.b, L, R;
  switch (e.kind) {
    case 'mul':  L = Math.pow(c, a) * Math.pow(c, b); R = Math.pow(c, a + b); break;
    case 'zero': L = Math.pow(c, 0); R = 1; break;
    case 'neg':  L = Math.pow(c, -a); R = 1 / Math.pow(c, a); break;
    case 'div':  L = Math.pow(c, a) / Math.pow(c, b); R = Math.pow(c, a - b); break;
    case 'pow':  L = Math.pow(Math.pow(c, a), b); R = Math.pow(c, a * b); break;
    case 'prod': L = Math.pow(c * d, a); R = Math.pow(c, a) * Math.pow(d, a); break;
    case 'quot': L = Math.pow(c / d, a); R = Math.pow(c, a) / Math.pow(d, a); break;
    case 'root': L = Math.pow(c, a / b); R = Math.pow(Math.pow(c, a), 1 / b); break;
  }
  return { L: L, R: R, ok: Math.abs(L - R) < 1e-9 * Math.max(1, Math.abs(L)) };
}

/* ---------------------------------------------------------------------
   The three equation examples.
   --------------------------------------------------------------------- */
function eqSolve(e) {
  if (e.kind === 'one') return { x: (2 * 11 - 7) / 3 };
  if (e.kind === 'two') return { x: 1, y: 2 };
  var d = e.b * e.b - 4 * e.a * e.c;
  var r1 = (-e.b + Math.sqrt(d)) / (2 * e.a), r2 = (-e.b - Math.sqrt(d)) / (2 * e.a);
  return { roots: [Math.min(r1, r2), Math.max(r1, r2)], disc: d };
}

/* ======================================================================
   The measured body, in three dimensions.

   x is the direction of travel, y is to the subject's left, z is up, which
   is the axis system source slides 41 to 46 define -- so the figure can label
   the axes with the lecture's own sentences rather than a translation of them.
   ====================================================================== */
function bodyAt(p) {
  var B = DA && DA.body; if (!B) return null;
  var f = Math.max(0, Math.min(B.n - 1, Math.round(p * (B.n - 1))));
  var nj = B.j.length, o = {}, i;
  for (i = 0; i < nj; i++) {
    var k = (f * nj + i) * 3;
    o[B.j[i]] = [B.P[k] / 1000, B.P[k + 1] / 1000, B.P[k + 2] / 1000];
  }
  return o;
}
/* the mid-point of the two hips, which is where the three planes meet */
function bodyOrigin(P) {
  return [(P.hipL[0] + P.hipR[0]) / 2, (P.hipL[1] + P.hipR[1]) / 2,
          (P.hipL[2] + P.hipR[2]) / 2];
}

/* An orthographic camera. `az` turns about the vertical, `el` lifts the eye.
   Returns screen x, screen y (up positive) and a depth for sorting. */
function proj(p, cam) {
  var ca = Math.cos(cam.az), sa = Math.sin(cam.az);
  var ce = Math.cos(cam.el), se = Math.sin(cam.el);
  var into = p[0] * ca + p[1] * sa;
  return [-p[0] * sa + p[1] * ca, p[2] * ce - into * se, into * ce + p[2] * se];
}

/* the three anatomical planes as quads through a point, each a list of four
   corners in world coordinates */
function planeQuad(which, o, r) {
  var h = r, v = r * 2.05;
  if (which === 'sagittal')                     /* x-z, divides left from right */
    return [[o[0] - h, o[1], o[2] - v], [o[0] + h, o[1], o[2] - v],
            [o[0] + h, o[1], o[2] + v], [o[0] - h, o[1], o[2] + v]];
  if (which === 'frontal')                      /* y-z, divides front from back */
    return [[o[0], o[1] - h, o[2] - v], [o[0], o[1] + h, o[2] - v],
            [o[0], o[1] + h, o[2] + v], [o[0], o[1] - h, o[2] + v]];
  return [[o[0] - h, o[1] - h, o[2]], [o[0] + h, o[1] - h, o[2]],   /* x-y */
          [o[0] + h, o[1] + h, o[2]], [o[0] - h, o[1] + h, o[2]]];
}

/* drag to turn, without the drag also changing slide */
function dragTurn(cv, cam, redraw) {
  var down = false, lx = 0, ly = 0;
  cv.setAttribute('data-prevent-swipe', '');
  cv.style.touchAction = 'none';
  cv.style.cursor = 'grab';
  function start(e) {
    down = true; lx = e.clientX; ly = e.clientY;
    cv.style.cursor = 'grabbing';
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
    e.preventDefault();
  }
  function move(e) {
    if (!down) return;
    cam.az -= (e.clientX - lx) * 0.012;
    cam.el = Math.max(-0.5, Math.min(1.1, cam.el + (e.clientY - ly) * 0.008));
    lx = e.clientX; ly = e.clientY; redraw(); e.preventDefault();
  }
  function up() { down = false; cv.style.cursor = 'grab'; }
  cv.addEventListener('pointerdown', start);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', up);
}

/* ======================================================================
   1. TRIANGLE — every trigonometry rule on source slides, on one figure
                                                            (anchor figure)

   Source slides 34 to 36 give three separate boxes: the right-angle functions,
   the sine law, and the cosine law.  Students learn them as three unrelated
   things and then cannot tell which to reach for.

   They are not three things.  They are one triangle, and which law you use
   is decided entirely by WHAT YOU WERE GIVEN.  So this figure is one
   triangle with its corners draggable, measuring its own six parts, and
   showing all three relations holding at once — the sine law's three ratios
   equal, the cosine law reproducing each side, and, whenever a corner
   happens to be square, the right-angle functions appearing as the special
   case they are.

   Drag a corner until one angle reads 90° and watch the cosine law lose its
   last term and turn into Pythagoras.
   ====================================================================== */
D.register('triangle', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  /* world coordinates in metres, a triangle roughly the size of the worked examples */
  var S = { P: [[0.02, 0.03], [0.46, 0.05], [0.30, 0.34]], show: 'laws' };
  var drag = -1;

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 700 : 362,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;
  var sc = null;

  function geom() {
    var P = S.P;
    var a = dist(P[1], P[2]);          /* side a faces corner A */
    var b = dist(P[0], P[2]);
    var cc = dist(P[0], P[1]);
    var t = triFromSSS(a, b, cc);
    t.pts = P;
    return t;
  }
  function dist(p, q) { return Math.hypot(q[0] - p[0], q[1] - p[1]); }

  function draw() {
    var K = C(), t = geom();
    ax.clear();
    var fw = port ? ax.W : ax.W * 0.52;

    var box = { x: 10, y: 26, w: fw - 20, h: port ? ax.H * 0.36 : ax.H - 92 };
    sc = new Scene(c, box).fit(-0.04, -0.06, 0.52, 0.42, 14);

    /* the triangle */
    c.save();
    c.fillStyle = K.FILL; c.globalAlpha = 0.5;
    c.beginPath();
    c.moveTo(sc.X(t.pts[0][0]), sc.Y(t.pts[0][1]));
    c.lineTo(sc.X(t.pts[1][0]), sc.Y(t.pts[1][1]));
    c.lineTo(sc.X(t.pts[2][0]), sc.Y(t.pts[2][1]));
    c.closePath(); c.fill(); c.restore();
    c.save(); c.strokeStyle = K.INK; c.lineWidth = 3; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(sc.X(t.pts[0][0]), sc.Y(t.pts[0][1]));
    c.lineTo(sc.X(t.pts[1][0]), sc.Y(t.pts[1][1]));
    c.lineTo(sc.X(t.pts[2][0]), sc.Y(t.pts[2][1]));
    c.closePath(); c.stroke(); c.restore();

    /* the three sides, each labelled at its own midpoint */
    var SIDE = [['a', t.a, 1, 2, K.ACC], ['b', t.b, 0, 2, K.GRN],
                ['c', t.c, 0, 1, K.BLUE]];
    SIDE.forEach(function (z) {
      var p = t.pts[z[2]], q = t.pts[z[3]];
      var mx = (sc.X(p[0]) + sc.X(q[0])) / 2, my = (sc.Y(p[1]) + sc.Y(q[1])) / 2;
      /* push the label outward, away from the opposite corner */
      var o = t.pts[3 - z[2] - z[3]];
      var dx = mx - sc.X(o[0]), dy = my - sc.Y(o[1]), m = Math.hypot(dx, dy) || 1;
      label(c, z[0] + ' = ' + fmt(z[1], 3), mx + dx / m * 24, my + dy / m * 24,
            { size: port ? 12.5 : 17, color: z[4], weight: 700, plate: true });
    });

    /* the three angles, with a right-angle tick where one is square */
    var ANG = [['A', t.A, 0, K.ACC], ['B', t.B, 1, K.GRN], ['C', t.C, 2, K.BLUE]];
    ANG.forEach(function (z) {
      var P = t.pts[z[2]];
      var o1 = t.pts[(z[2] + 1) % 3], o2 = t.pts[(z[2] + 2) % 3];
      var a1 = Math.atan2(sc.Y(o1[1]) - sc.Y(P[1]), sc.X(o1[0]) - sc.X(P[0]));
      var a2 = Math.atan2(sc.Y(o2[1]) - sc.Y(P[1]), sc.X(o2[0]) - sc.X(P[0]));
      var square = Math.abs(z[1] - 90) < 0.6;
      c.save();
      c.strokeStyle = square ? K.VIO : z[3]; c.lineWidth = square ? 2.4 : 1.8;
      var d = Math.abs(((a2 - a1) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI));
      var ccw = d > Math.PI;
      c.beginPath(); c.arc(sc.X(P[0]), sc.Y(P[1]), 22, a1, a2, ccw); c.stroke();
      c.restore();
      var am = (a1 + a2) / 2 + (ccw ? Math.PI : 0);
      label(c, z[0] + ' = ' + fmt(z[1], 1) + '°',
            sc.X(P[0]) + Math.cos(am) * 52, sc.Y(P[1]) + Math.sin(am) * 52,
            { size: port ? 12 : 16, color: square ? K.VIO : z[3], weight: 700, plate: true });
      /* the handle */
      c.save();
      c.fillStyle = K.PLATE; c.strokeStyle = z[3]; c.lineWidth = 2.4;
      c.beginPath(); c.arc(sc.X(P[0]), sc.Y(P[1]), 7, 0, 7); c.fill(); c.stroke();
      c.restore();
    });
    label(c, 'drag any corner', box.x + box.w / 2, box.y + box.h - 6,
          { size: port ? 11 : 14, color: K.MUT, weight: 650 });

    /* ------------------------- the three laws ------------------------ */
    var px = port ? 16 : fw + 14, pw = port ? ax.W - 32 : ax.W - fw - 30;
    var py = port ? box.y + box.h + 34 : 44;
    var sq = [t.A, t.B, t.C].filter(function (v) { return Math.abs(v - 90) < 0.6; }).length;

    var rows;
    if (S.show === 'laws') {
      var r1 = t.a / Math.sin(t.A * RAD), r2 = t.b / Math.sin(t.B * RAD),
          r3 = t.c / Math.sin(t.C * RAD);
      var cc = Math.sqrt(t.a * t.a + t.b * t.b - 2 * t.a * t.b * Math.cos(t.C * RAD));
      rows = [
        ['the angles always sum to 180°',
         fmt(t.A, 1) + '° + ' + fmt(t.B, 1) + '° + ' + fmt(t.C, 1) + '° = ' +
         fmt(t.A + t.B + t.C, 1) + '°', K.INK],
        ['the sine law — a/sinA = b/sinB = c/sinC',
         fmt(r1, 3) + '   ' + fmt(r2, 3) + '   ' + fmt(r3, 3) + '   (all one number)',
         K.GRN],
        ['the cosine law — c² = a² + b² − 2ab·cosC',
         fmt(t.a, 3) + '² + ' + fmt(t.b, 3) + '² − 2(' + fmt(t.a, 3) + ')(' +
         fmt(t.b, 3) + ')cos' + fmt(t.C, 1) + '° → c = ' + fmt(cc, 3) +
         ', and c measures ' + fmt(t.c, 3), K.BLUE]
      ];
    } else {
      /* the right-angle case, which is what source slide 34 draws */
      var hyp = Math.max(t.a, t.b, t.c);
      var o, ad, th;
      if (Math.abs(t.C - 90) < 0.6) { o = t.a; ad = t.b; th = t.A; }
      else if (Math.abs(t.B - 90) < 0.6) { o = t.a; ad = t.c; th = t.A; }
      else { o = t.b; ad = t.c; th = t.B; }
      rows = sq ? [
        ['sin θ = opposite / hypotenuse',
         'sin ' + fmt(th, 1) + '° = ' + fmt(o, 3) + ' / ' + fmt(hyp, 3) + ' = ' +
         fmt(o / hyp, 4) + '   (and sin ' + fmt(th, 1) + '° = ' +
         fmt(Math.sin(th * RAD), 4) + ')', K.ACC],
        ['cos θ = adjacent / hypotenuse',
         'cos ' + fmt(th, 1) + '° = ' + fmt(ad, 3) + ' / ' + fmt(hyp, 3) + ' = ' +
         fmt(ad / hyp, 4), K.GRN],
        ['tan θ = opposite / adjacent',
         'tan ' + fmt(th, 1) + '° = ' + fmt(o, 3) + ' / ' + fmt(ad, 3) + ' = ' +
         fmt(o / ad, 4), K.BLUE],
        ['Pythagoras — hypotenuse² = adjacent² + opposite²',
         fmt(hyp * hyp, 5) + ' = ' + fmt(ad * ad + o * o, 5), K.VIO]
      ] : [['none of the three angles is 90° yet',
            'drag a corner until one angle reads 90.0° and the right-angle ' +
            'functions appear', K.MUT]];
    }
    rows.forEach(function (r, i) {
      var yy = py + i * (port ? 68 : 98);
      label(c, r[0], px, yy, { size: port ? 12 : 17, align: 'left', weight: 750, color: r[2] });
      wrapLabel(c, r[1], px, yy + (port ? 42 : 56), pw - 6,
                { size: port ? 12 : 16, align: 'left', color: K.INK });
    });

    var msg = sq
      ? 'One angle is square, so the cosine law’s last term is 2ab·cos 90° = 0 ' +
        'and it has turned into Pythagoras. The right-angle functions are not a ' +
        'separate rule; they are this triangle with one corner at 90°.'
      : 'Which law you use is decided by what you were given, not by what you ' +
        'want: two angles and a side → the sine law; two sides and the angle ' +
        'between them → the cosine law; a right angle → either, or sin, cos and tan.';
    wrapLabel(c, msg, ax.W / 2, ax.H - 10, ax.W - 30,
              { size: port ? 11.5 : 14.5, color: sq ? K.VIO : K.MUT });
  }

  /* ----------------------------- dragging --------------------------- */
  function local(e) {
    var r = u.cv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * ax.W,
            (e.clientY - r.top) / r.height * ax.H];
  }
  u.cv.setAttribute('data-prevent-swipe', '');
  u.cv.style.touchAction = 'none';
  u.cv.addEventListener('pointerdown', function (e) {
    if (!sc) return;
    var p = local(e), best = -1, bd = 24;
    S.P.forEach(function (q, i) {
      var d = Math.hypot(p[0] - sc.X(q[0]), p[1] - sc.Y(q[1]));
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) {
      drag = best;
      if (u.cv.setPointerCapture) { try { u.cv.setPointerCapture(e.pointerId); } catch (x) {} }
      e.preventDefault();
    }
  });
  u.cv.addEventListener('pointermove', function (e) {
    if (drag < 0 || !sc) return;
    var p = local(e);
    var nx = (p[0] - sc.ox) / sc.k, ny = (sc.oy - p[1]) / sc.k;
    /* keep it inside the drawn box and keep the triangle non-degenerate */
    nx = Math.max(-0.02, Math.min(0.50, nx));
    ny = Math.max(-0.04, Math.min(0.40, ny));
    var old = S.P[drag];
    S.P[drag] = [nx, ny];
    var t = geom();
    if (!(t.a > 0.02 && t.b > 0.02 && t.c > 0.02) || !isFinite(t.A)) S.P[drag] = old;
    draw(); e.preventDefault();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) {
    u.cv.addEventListener(k, function () { drag = -1; });
  });

  u.ctl.className = 'ictls';
  var row = ctlRow(u.ctl);
  keepOut(seg(row, [['laws', 'The sine and cosine laws'],
                    ['right', 'The right-angle functions']], 'laws',
              function (v) { S.show = v; draw(); }));
  var row2 = row;
  var b1 = el('button', 'ibtn', 'Make it right-angled');
  b1.setAttribute('data-unsafe', '1');
  b1.addEventListener('click', function () {
    S.P = [[0.04, 0.04], [0.44, 0.04], [0.04, 0.32]]; draw();
  });
  var b2 = el('button', 'ibtn', 'Make it equilateral');
  b2.setAttribute('data-unsafe', '1');
  b2.addEventListener('click', function () {
    S.P = [[0.06, 0.05], [0.42, 0.05], [0.24, 0.362]]; draw();
  });
  row2.appendChild(b1); row2.appendChild(b2);

  var rd = readout(u.ctl);
  rd.innerHTML = 'One triangle, three laws, all true at once. Drag a corner: the ' +
    'three sine-law ratios stay equal to each other while every one of them ' +
    'changes, and the cosine law reproduces the side you can measure.';

  node._draw = draw;
  draw();
});

/* ======================================================================
   2. TRIGEX — the two worked trigonometry examples, drawn to scale

   Example 1 is the right-angle triangle: 90° and 30° given, hypotenuse
   1 m, so the third angle is 60°, the opposite side 0.5 m and the
   adjacent side 0.87 m.  It is also the 30-60-90 special triangle.

   Example 2 is the cosine law: angle C = 22°, a = 0.30 m, b = 0.15 m,
   so c = 0.1705 m.

   Both triangles are drawn TO SCALE from the givens, because the drawing
   is the check: with only 22° between the two given sides, c has to come
   out shorter than the 0.30 m side, and the picture shows it before the
   arithmetic does.
   ====================================================================== */
D.register('trigex', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var EX = DA.lec.trig, S = { i: 1 };

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 660 : 440,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;

  function solve(e) {
    if (e.kind === 'right') {
      var r = triRight(e.hyp, e.ang);
      return { right: r, got: r.opp, t: null };
    }
    var t = triFromSAS(e.b, e.C, e.a);
    return { right: null, t: t, got: t.c };
  }

  function draw() {
    var K = C(), e = EX[S.i], q = solve(e);
    ax.clear();
    var fw = port ? ax.W : ax.W * 0.42;

    var box = { x: 10, y: 30, w: fw - 20, h: port ? ax.H * 0.28 : ax.H - 118 };

    if (e.kind === 'right') {
      var r = q.right;
      var sc = new Scene(c, box).fit(-0.08, -0.12, r.adj + 0.08, r.opp + 0.14, 10);
      var A = [0, 0], B = [r.adj, 0], Cp = [r.adj, r.opp];
      poly3(c, sc, [A, B, Cp], K);
      /* the square corner */
      c.save(); c.strokeStyle = K.VIO; c.lineWidth = 2;
      var g = 0.03;
      c.beginPath();
      c.moveTo(sc.X(r.adj - g), sc.Y(0)); c.lineTo(sc.X(r.adj - g), sc.Y(g));
      c.lineTo(sc.X(r.adj), sc.Y(g)); c.stroke(); c.restore();
      sideLab(c, sc, A, Cp, 'hypotenuse ' + fmt(r.hyp, 2) + ' m', K.INK, B);
      sideLab(c, sc, B, Cp, fmt(r.opp, 3) + ' m', K.ACC, A);
      sideLab(c, sc, A, B, fmt(r.adj, 3) + ' m', K.GRN, Cp);
      label(c, fmt(e.ang, 0) + '°', sc.X(0.07), sc.Y(0.022),
            { size: 16, color: K.BLUE, weight: 700 });
      label(c, fmt(r.third, 0) + '°', sc.X(r.adj - 0.05), sc.Y(r.opp - 0.06),
            { size: 16, color: K.BLUE, weight: 700 });
    } else {
      var t = q.t, P = triPoints(t);
      /* fit the box to the triangle this case actually makes, not to the
         widest of them -- a 22 degree triangle is a sliver and gets lost in
         a box sized for an equilateral one */
      var xs = [P.A[0], P.B[0], P.C[0]];
      var ys = [P.A[1], P.B[1], P.C[1]];
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
      var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var pad = Math.max(x1 - x0, y1 - y0) * 0.22;
      var sc2 = new Scene(c, box).fit(x0 - pad, y0 - pad * 1.9, x1 + pad,
                                      y1 + pad, 10);
      poly3(c, sc2, [P.A, P.B, P.C], K);
      sideLab(c, sc2, P.B, P.C, 'a = ' + fmt(t.a, 2) + ' m', K.ACC, P.A);
      sideLab(c, sc2, P.A, P.C, 'b = ' + fmt(t.b, 2) + ' m', K.GRN, P.B);
      sideLab(c, sc2, P.A, P.B, 'c = ' + fmt(t.c, 4) + ' m', K.BLUE, P.C);
      label(c, 'C = ' + fmt(t.C, 0) + '°', sc2.X(P.C[0]), sc2.Y(P.C[1]) - 24,
            { size: 16, color: K.VIO, weight: 700, plate: true });
    }
    label(c, e.name, box.x + box.w / 2, box.y - 14,
          { size: 17, weight: 700, color: K.INK });

    /* ---------------------------- the working ------------------------ */
    var px = port ? 16 : fw + 14, pw = port ? ax.W - 32 : ax.W - fw - 30;
    var py = port ? box.y + box.h + 36 : 40;
    /* wrapLabel hangs its block upward from the y it is given, so the y we
       pass is the bottom of the question however many lines it takes */
    var qBot = py + (port ? 40 : 62);
    wrapLabel(c, e.q, px, qBot, pw,
              { size: 17, align: 'left', weight: 650, color: K.INK });
    py = qBot + 14;

    var lines, chk;
    if (e.kind === 'right') {
      var r2 = q.right;
      lines = [
        'the interior angles sum to 180°, so the third is 180 − 90 − ' +
        fmt(e.ang, 0) + ' = ' + fmt(r2.third, 0) + '°',
        'opposite = hypotenuse × sin θ = ' + fmt(e.hyp, 0) + ' × sin ' +
        fmt(e.ang, 0) + '° = ' + fmt(r2.opp, 3) + ' m',
        'adjacent = hypotenuse × cos θ = ' + fmt(e.hyp, 0) + ' × cos ' +
        fmt(e.ang, 0) + '° = ' + fmt(r2.adj, 4) + ' m'];
      chk = 'the 30-60-90 special triangle: opposite ½, adjacent √3/2';
    } else {
      var t2 = q.t;
      lines = [
        'two sides and the angle between them, so this is the cosine law',
        'c² = a² + b² − 2ab·cos C',
        'c² = ' + fmt(e.a, 2) + '² + ' + fmt(e.b, 2) + '² − 2(' + fmt(e.a, 2) +
        ')(' + fmt(e.b, 2) + ')cos ' + fmt(e.C, 0) + '°',
        'c² = ' + fmt(e.a * e.a + e.b * e.b, 4) + ' − ' +
        fmt(2 * e.a * e.b * Math.cos(e.C * RAD), 4) + ' = ' +
        fmt(t2.c * t2.c, 6),
        'c = ' + fmt(t2.c, 4) + ' m'];
      chk = 'check: c is shorter than a, as a 22° angle between a and b requires';
    }
    lines.forEach(function (ln, i) {
      wrapLabel(c, ln, px, py + 24 + i * (port ? 30 : 40), pw - 6,
                { size: i === lines.length - 1 ? 18.5 : 16.5, align: 'left',
                  weight: i === lines.length - 1 ? 700 : 600,
                  color: i === lines.length - 1 ? K.ACC : K.MUT });
    });
    var ay = py + 24 + lines.length * (port ? 30 : 40) + 14;
    wrapLabel(c, chk, px, ay, pw - 6, { size: 17, align: 'left', weight: 700,
                                        color: K.GRN });

    var foot = e.n === 2
      ? 'Look at the picture as well as the arithmetic. Drawn to the givens, c comes ' +
        'out clearly shorter than the 0.30 m side, which is what the cosine law says.'
      : 'Both sides come straight off the definitions of sine and cosine, and this ' +
        'is also one of the two special triangles: hypotenuse 1, opposite ½, ' +
        'adjacent √3/2.';
    wrapLabel(c, foot, ax.W / 2, ax.H - 10, ax.W - 30, { size: 15.5, color: K.MUT });
  }

  u.ctl.className = 'ictls';
  var row = ctlRow(u.ctl);
  keepOut(seg(row, [[0, 'Example 1'], [1, 'Example 2']], 1,
              function (v) { S.i = +v; draw(); }));
  var rd = readout(u.ctl);
  rd.innerHTML = 'Both examples, drawn to scale. Example 1 is the 30-60-90 special ' +
    'triangle, so the answers can be read straight off it. Example 2 uses the ' +
    '<b>cosine law</b> and gives <b>c = 0.1705 m</b>. The ninth step of problem ' +
    'solving is <i>"check to see if the answer makes sense"</i>, and a drawing to ' +
    'scale is the quickest way to do it: with only 22° between the 0.30 m and ' +
    '0.15 m sides, c must be shorter than 0.30 m.';

  node._draw = draw;
  draw();
});

/* the triangle itself, shared by the cases above */
function poly3(c, sc, P, K) {
  c.save(); c.fillStyle = K.FILL; c.globalAlpha = 0.55;
  c.beginPath(); c.moveTo(sc.X(P[0][0]), sc.Y(P[0][1]));
  c.lineTo(sc.X(P[1][0]), sc.Y(P[1][1]));
  c.lineTo(sc.X(P[2][0]), sc.Y(P[2][1]));
  c.closePath(); c.fill(); c.restore();
  c.save(); c.strokeStyle = K.INK; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(sc.X(P[0][0]), sc.Y(P[0][1]));
  c.lineTo(sc.X(P[1][0]), sc.Y(P[1][1]));
  c.lineTo(sc.X(P[2][0]), sc.Y(P[2][1]));
  c.closePath(); c.stroke(); c.restore();
}
function sideLab(c, sc, p, q, txt, col, away) {
  var mx = (sc.X(p[0]) + sc.X(q[0])) / 2, my = (sc.Y(p[1]) + sc.Y(q[1])) / 2;
  var dx = mx - sc.X(away[0]), dy = my - sc.Y(away[1]), m = Math.hypot(dx, dy) || 1;
  label(c, txt, mx + dx / m * 26, my + dy / m * 26,
        { size: 16, color: col, weight: 700, plate: true });
}

/* ======================================================================
   3. UNITCIRCLE — where the graphs of sine, cosine and tangent come from

   The lecture shows the graphs of sine, cosine and tangent and says they
   "can be memorized and used to estimate when a calculator is not
   available".  They are easier to memorise once you have seen that they
   are one point going round one circle, with its height, its sideways
   distance, and the ratio between them plotted against the angle.

   The special-angle table is then five places on that circle, and the
   figure lights up each row as the point reaches it.
   ====================================================================== */
D.register('unitcircle', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  var S = { th: 30 }, timer = null;

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 700 : 392,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;
  var SPECIAL = DA ? DA.lec.special : [];

  function draw() {
    var K = C(), th = S.th, r = th * RAD;
    var sn = Math.sin(r), cs = Math.cos(r), tn = Math.tan(r);
    ax.clear();
    var fw = port ? ax.W : ax.W * 0.42;

    /* ------------------------- the unit circle ----------------------- */
    var box = port ? { x: 6, y: 26, w: ax.W * 0.40, h: 178 }
                   : { x: 10, y: 10, w: fw - 20, h: ax.H - 196 };
    var sc = new Scene(c, box).fit(-1.25, -1.25, 1.25, 1.25, 8);
    c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(sc.X(-1.2), sc.Y(0)); c.lineTo(sc.X(1.2), sc.Y(0));
    c.moveTo(sc.X(0), sc.Y(-1.2)); c.lineTo(sc.X(0), sc.Y(1.2)); c.stroke();
    c.strokeStyle = K.MUT; c.lineWidth = 1.8;
    c.beginPath(); c.arc(sc.X(0), sc.Y(0), sc.L(1), 0, 7); c.stroke(); c.restore();

    /* the radius, and the two components it casts */
    c.save(); c.strokeStyle = K.GRN; c.lineWidth = 3;
    c.beginPath(); c.moveTo(sc.X(0), sc.Y(0)); c.lineTo(sc.X(cs), sc.Y(0));
    c.stroke(); c.restore();
    c.save(); c.strokeStyle = K.ACC; c.lineWidth = 3;
    c.beginPath(); c.moveTo(sc.X(cs), sc.Y(0)); c.lineTo(sc.X(cs), sc.Y(sn));
    c.stroke(); c.restore();
    c.save(); c.strokeStyle = K.INK; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(sc.X(0), sc.Y(0)); c.lineTo(sc.X(cs), sc.Y(sn));
    c.stroke(); c.restore();
    c.save(); c.strokeStyle = K.VIO; c.lineWidth = 1.8;
    c.beginPath(); c.arc(sc.X(0), sc.Y(0), 26, 0, -r, true); c.stroke(); c.restore();
    label(c, fmt(th, 0) + '°', port ? box.x + 24 : sc.X(0) + 46 * Math.cos(r / 2),
          port ? box.y + 14 : sc.Y(0) - 46 * Math.sin(r / 2),
          { size: port ? 12.5 : 16, color: K.VIO, weight: 700, plate: true });
    c.save(); c.fillStyle = K.INK;
    c.beginPath(); c.arc(sc.X(cs), sc.Y(sn), 5.5, 0, 7); c.fill(); c.restore();
    label(c, 'cos = ' + fmt(cs, 3), sc.X(cs / 2), sc.Y(0) + 18,
          { size: port ? 11 : 15, color: K.GRN, weight: 700, plate: true });
    label(c, 'sin = ' + fmt(sn, 3), sc.X(cs) + (port ? -40 : 58), sc.Y(sn / 2),
          { size: port ? 11 : 15, color: K.ACC, weight: 700, plate: true });
    if (!port)
      label(c, 'radius 1', sc.X(cs * 0.62) - 30 * sn - 10, sc.Y(sn * 0.62) - 30 * cs,
            { size: 14, color: K.MUT, weight: 650, plate: true });

    /* ---------------------------- the graphs ------------------------- */
    var px = port ? 0 : fw;
    var top = port ? box.y + box.h + 30 : 26;
    var gh = port ? (ax.H - top - 176) / 3 : (ax.H - 26 - 48 - 66) / 3;
    [['sin θ', Math.sin, K.ACC, -1.2, 1.2],
     ['cos θ', Math.cos, K.GRN, -1.2, 1.2],
     ['tan θ', Math.tan, K.BLUE, -3.2, 3.2]].forEach(function (z, gi) {
      var gy = top + gi * (gh + 24);
      var a2 = sub(ax, px + 62, gy, 20, ax.H - (gy + gh));
      a2.setRange(0, 360, z[3], z[4]);
      a2.frame({ grid: true, xticks: [0, 90, 180, 270, 360],
                 yticks: gi === 2 ? [-3, 0, 3] : [-1, 0, 1] });
      a2.fn(function (d) {
        var v = z[1](d * RAD);
        return (gi === 2 && Math.abs(v) > 3.4) ? NaN : v;
      }, { color: z[2], width: 2.6, n: 900 });
      c.save(); c.strokeStyle = K.INK; c.lineWidth = 1.2; c.globalAlpha = .6;
      c.beginPath(); c.moveTo(a2.X(th), a2.Y(z[3])); c.lineTo(a2.X(th), a2.Y(z[4]));
      c.stroke(); c.restore();
      var v = z[1](r);
      if (Math.abs(v) <= Math.abs(z[4])) a2.dots([[th, v]], { color: z[2], r: 5 });
      label(c, z[0] + '  =  ' + (Math.abs(v) > 60 ? 'off the scale' : fmt(v, 3)),
            a2.pl + 6, gy + 10,
            { size: port ? 12 : 16, align: 'left', weight: 700, color: z[2], plate: true });
      if (gi === 2)
        label(c, 'the angle θ, in degrees', (a2.pl + ax.W - a2.pr) / 2,
              ax.H - a2.pb + 30, { size: port ? 11.5 : 15, weight: 700 });
    });

    /* ------------------- the special-angle table ------------------- */
    /* Marc, 28 Oct: the table was too small to read.  It now has the lower
       left of the figure to itself, at the size of the graph labels. */
    var ty = port ? 44 : ax.H - 168;
    var tx = port ? ax.W * 0.44 : 14, tw = port ? ax.W * 0.54 : fw - 24;
    label(c, 'the special angles, on the circle', tx + tw / 2, ty,
          { size: port ? 11.5 : 16, weight: 750, color: K.INK });
    var cols = port ? [0, 32, 100, 172] : [0, 58, 182, 306];
    var tsz = port ? 9 : 15, dsz = port ? 9.5 : 15.5;
    SPECIAL.forEach(function (row, i) {
      var yy = ty + (port ? 20 : 30) + i * (port ? 16 : 27);
      var deg = row[0];
      var live = Math.abs(((th - deg) % 360 + 360) % 360) < 1.5;
      c.save(); c.globalAlpha = live ? 1 : 0.72;
      label(c, deg + '°', tx + cols[0] + 16, yy,
            { size: dsz, weight: live ? 700 : 650,
              color: live ? K.VIO : K.MUT, align: 'right' });
      [[1, Math.sin(deg * RAD), K.ACC], [2, Math.cos(deg * RAD), K.GRN],
       [3, Math.tan(deg * RAD), K.BLUE]].forEach(function (z) {
        var txt = row[z[0]] + (deg === 90 && z[0] === 3 ? '' :
                  ' = ' + fmt(z[1], 3));
        label(c, txt, tx + cols[z[0]], yy,
              { size: tsz, align: 'left', weight: live ? 700 : 600,
                color: live ? z[2] : K.MUT });
      });
      c.restore();
    });

    /* the old caption under the figure said what the readout says */
  }

  u.ctl.className = 'ictls g2';
  var sl = slider(u.ctl, 'The angle θ', 0, 360, 1, S.th,
                  function (v) { return fmt(v, 0) + '°'; },
                  function (v) { S.th = v; draw(); });
  sl.quiet(S.th);
  var row = ctlRow(u.ctl);
  row.classList.add('half');
  keepOut(seg(row, [[0, '0°'], [30, '30°'], [45, '45°'], [60, '60°'], [90, '90°']],
              30, function (v) { S.th = +v; sl.quiet(S.th); draw(); }));
  var pb = playBtn(row, '▶ Go round');
  pb.setAttribute('data-unsafe', '1');
  pb.addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Go round'; return; }
    pb.textContent = '❚❚ Pause';
    timer = setInterval(function () {
      S.th = (S.th + 2) % 361; sl.quiet(S.th); draw();
    }, 55);
  });
  node._stop = function () { if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Go round'; } };

  var rd = readout(u.ctl);
  rd.innerHTML = 'Sine, cosine and tangent are <b>one point going round one circle</b>: ' +
    'its height is the sine, its sideways distance the cosine, and the tangent one ' +
    'divided by the other. Press the special angles to light the table up a row at a time.';

  node._draw = draw;
  draw();
});

/* ======================================================================
   4. SOLVER — the three equation examples, with the answer drawn

   One unknown, two unknowns, and a quadratic, in the order the lecture
   works them.  The quadratic is y = −2x² + 5x − 2, which crosses the
   x-axis at x = ½ and x = 2, and the quadratic formula gives the same
   two values.

   So each case is drawn: the single value on a number line, the two
   equations as two lines crossing at the answer, and the quadratic as the
   parabola with its roots marked where it cuts the axis.
   ====================================================================== */
D.register('solver', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var EQ = DA.lec.eqs, S = { i: 2, step: 99 };

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 660 : 410,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;

  function draw() {
    var K = C(), e = EQ[S.i], r = eqSolve(e);
    ax.clear();
    var fw = port ? ax.W : ax.W * 0.46;
    var box = { x: 10, y: 34, w: fw - 20, h: port ? ax.H * 0.30 : ax.H - 118 };

    if (e.kind === 'one') {
      var a2 = sub(ax, box.x + 50, box.y + box.h / 2 - 30,
                   ax.W - (box.x + box.w), ax.H - (box.y + box.h / 2 + 30));
      a2.setRange(-1, 8, -1, 1);
      c.save(); c.strokeStyle = K.INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(a2.X(-1), a2.Y(0)); c.lineTo(a2.X(8), a2.Y(0));
      c.stroke();
      for (var v = -1; v <= 8; v++) {
        c.beginPath(); c.moveTo(a2.X(v), a2.Y(0) - 6); c.lineTo(a2.X(v), a2.Y(0) + 6);
        c.stroke();
        label(c, String(v), a2.X(v), a2.Y(0) + 20, { size: 10.5, color: K.MUT });
      }
      c.restore();
      a2.dots([[r.x, 0]], { color: K.ACC, r: 8 });
      label(c, 'x = ' + fmt(r.x, 0), a2.X(r.x), a2.Y(0) - 26,
            { size: 15, color: K.ACC, weight: 700 });
      label(c, 'one equation, one unknown, one answer',
            box.x + box.w / 2, box.y + 10, { size: 12, weight: 700, color: K.INK });

    } else if (e.kind === 'two') {
      var b2 = sub(ax, box.x + 54, box.y + 8,
                   ax.W - (box.x + box.w), ax.H - (box.y + box.h));
      b2.setRange(-1, 4, -1, 5);
      b2.frame({ grid: true, xticks: [-1, 0, 1, 2, 3, 4], yticks: [-1, 0, 2, 4] });
      /* Axes.fn does not clip: drop each line where it leaves the frame so it
         cannot run up over the heading */
      function clipY(f) { return function (x) { var y = f(x); return (y < -1 || y > 5) ? NaN : y; }; }
      b2.fn(clipY(function (x) { return 3 - x; }), { color: K.ACC, width: 2.6 });
      b2.fn(clipY(function (x) { return 4 - 2 * x; }), { color: K.GRN, width: 2.6 });
      b2.dots([[r.x, r.y]], { color: K.VIO, r: 7 });
      label(c, 'x + y = 3', b2.X(2.5), b2.Y(0.5) - 2,
            { size: 11.5, color: K.ACC, weight: 700, plate: true });
      label(c, '2x + y = 4', b2.X(0.4), b2.Y(3.2),
            { size: 11.5, color: K.GRN, weight: 700, plate: true });
      label(c, 'x = ' + fmt(r.x, 0) + ', y = ' + fmt(r.y, 0),
            b2.X(r.x) + 16, b2.Y(r.y) - 18,
            { size: 13.5, align: 'left', color: K.VIO, weight: 700, plate: true });
      label(c, 'two equations, two unknowns, one crossing',
            box.x + box.w / 2, box.y - 12, { size: 12, weight: 700, color: K.INK });

    } else {
      var c2 = sub(ax, box.x + 54, box.y + 8,
                   ax.W - (box.x + box.w), ax.H - (box.y + box.h));
      c2.setRange(-0.4, 2.8, -1.6, 1.6);
      c2.frame({ grid: true, xticks: [0, 0.5, 1, 1.5, 2, 2.5],
                 yticks: [-1.5, 0, 1.5] });
      /* Axes.fn does not clip, so drop the curve where it leaves the frame
         rather than letting it run across the caption underneath */
      c2.fn(function (x) {
        var y = e.a * x * x + e.b * x + e.c;
        return (y < -1.55 || y > 1.55) ? NaN : y;
      }, { color: K.INK, width: 2.8, n: 600 });
      c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(c2.X(-0.4), c2.Y(0)); c.lineTo(c2.X(2.8), c2.Y(0));
      c.stroke(); c.restore();
      r.roots.forEach(function (x) {
        c2.dots([[x, 0]], { color: K.GRN, r: 7 });
        label(c, 'x = ' + fmt(x, 1), c2.X(x), c2.Y(0) - 22,
              { size: 12.5, color: K.GRN, weight: 700, plate: true });
      });
      label(c, 'y = −2x² + 5x − 2',
            box.x + box.w / 2, box.y - 12, { size: 12, weight: 700, color: K.INK });
    }

    /* ---------------------------- the working ------------------------ */
    var px = port ? 16 : fw + 14, pw = port ? ax.W - 32 : ax.W - fw - 30;
    var py = port ? box.y + box.h + 40 : 40;
    py = wrapLabel(c, e.q, px, py + 20, pw,
                   { size: 13.5, align: 'left', weight: 700, color: K.INK }) + 16;
    for (var i = 0; i < e.steps.length; i += 2) {
      var yy = py + 24 + (i / 2) * (port ? 40 : 44);
      label(c, e.steps[i], px, yy,
            { size: 11, align: 'left', weight: 650, color: K.MUT });
      label(c, e.steps[i + 1], px, yy + 18,
            { size: 12.5, align: 'left', weight: 650, color: K.INK });
    }
    var ay = py + 24 + (e.steps.length / 2) * (port ? 40 : 44) + 6;
    var got = e.kind === 'one' ? fmt(r.x, 0)
            : e.kind === 'two' ? 'x = ' + fmt(r.x, 0) + ', y = ' + fmt(r.y, 0)
            : 'x = ' + fmt(r.roots[0], 1) + ' and x = ' + fmt(r.roots[1], 1);
    label(c, got, px, ay, { size: 16, align: 'left', weight: 700, color: K.ACC });

    var quad = e.kind === 'quad';
    wrapLabel(c, quad
      ? 'The quadratic formula gives the two values, and the graph shows them: ' +
        'the curve cuts the x-axis at ½ and at 2. Reading the answer off the ' +
        'picture is step 9: check to see if the answer makes sense.'
      : 'Every step is one of the properties of real numbers: whatever you do ' +
        'to one side you do to the other, and the distributive property is what ' +
        'lets you multiply a bracket out.',
      ax.W / 2, ax.H - 10, ax.W - 30, { size: 11.5, color: K.MUT });
  }

  u.ctl.className = 'ictls';
  var row = ctlRow(u.ctl);
  keepOut(seg(row, [[0, 'One unknown'], [1, 'Two unknowns'], [2, 'A quadratic']],
              2, function (v) { S.i = +v; draw(); }));
  var rd = readout(u.ctl);
  rd.innerHTML = 'Three equations, three shapes of answer: a point on a line, a ' +
    'crossing of two lines, and the two places a curve cuts the axis. Drawing the ' +
    'answer is not decoration, it is the check: the quadratic formula gives ' +
    '<b>x = ½ and x = 2</b>, and the parabola crosses the axis at exactly those two ' +
    'places.';

  node._draw = draw;
  draw();
});

/* ======================================================================
   5. EXPONENTS — the review content, evaluated rather than asserted

   Two tabs, because the review is two lists: sixteen theorems about real
   numbers and eight laws of exponents.  A list of identities is a hard
   thing to read and an easy thing to check, so the figure checks them —
   both sides of every one, with the example numbers from the lecture, and
   with the base and the powers on sliders for the exponent laws so that
   they can be watched holding for any values.
   ====================================================================== */
D.register('exponents', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var EX = DA.lec.expo, TH = DA.lec.theorems;
  var S = { tab: 'expo', base: 2, m: 3, n: 5 };

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 860 : 310,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;

  /* the eight laws, re-evaluated at whatever the sliders say */
  function liveLaw(e) {
    var q = { kind: e.kind, c: S.base, d: e.d == null ? 3 : e.d,
              a: e.kind === 'zero' ? 0 : S.m, b: S.n };
    if (e.kind === 'neg' || e.kind === 'prod' || e.kind === 'quot') q.a = S.m;
    if (e.kind === 'root') { q.a = S.m; q.b = Math.max(1, S.n); }
    return expoCheck(q);
  }

  /* Text sizes: Marc, 28 Oct, "the equations are very small".  The laws now
     sit four across and two down so that each gets room to be read from the
     back of the room. */
  function draw() {
    var K = C();
    ax.clear();

    if (S.tab === 'expo') {
      var ncol = port ? 1 : 4, colw = port ? ax.W - 30 : (ax.W - 30) / 4;
      var rowh = port ? 96 : 122;
      EX.forEach(function (e, i) {
        var col = i % ncol, row = Math.floor(i / ncol);
        var x = 16 + col * colw;
        var y = 30 + row * rowh;
        var fixed = expoCheck(e), live = liveLaw(e);
        label(c, String(e.n), x, y, { size: 16, align: 'left', weight: 700, color: K.MUT });
        label(c, e.law, x + 24, y, { size: 21, align: 'left', weight: 750, color: K.INK });
        label(c, e.eg, x + 24, y + 30, { size: 17, align: 'left', weight: 600, color: K.MUT });
        var txt = fmtSmart(live.L) + ' = ' + fmtSmart(live.R);
        label(c, live.ok ? '✓' : '✗', x + 2, y + 60,
              { size: 19, align: 'left', weight: 750, color: live.ok ? K.GRN : K.ACC });
        label(c, txt, x + 24, y + 60,
              { size: 18, align: 'left', weight: 750, color: live.ok ? K.GRN : K.ACC });
        if (!fixed.ok)
          label(c, 'the example does not hold', x + 24, y + 86,
                { size: 14, align: 'left', color: K.ACC, weight: 650 });
      });
      var all = EX.every(function (e) { return expoCheck(e).ok && liveLaw(e).ok; });
      label(c, all ? 'all eight hold, with the worked examples and with these'
                   : 'one of the eight does not hold',
            ax.W / 2, ax.H - 42, { size: 17, weight: 750, color: all ? K.GRN : K.ACC });
      label(c, 'law 2 has no power to change and law 8 needs a whole root, so those ' +
        'two ignore the sliders', ax.W / 2, ax.H - 14, { size: 14, color: K.MUT });

    } else {
      var cw = port ? ax.W - 24 : (ax.W - 50) / 2;
      var per = Math.ceil(TH.length / (port ? 1 : 2));
      TH.forEach(function (t, i) {
        var col = i < per ? 0 : 1;
        var x = 16 + col * (cw + 18);
        var y = 22 + (i - col * per) * (port ? 44 : 31);
        var ok = Math.abs(t.lhs - t.rhs) < 1e-9;
        label(c, (i + 1) + '.', x, y, { size: 15, align: 'left', weight: 650, color: K.MUT });
        label(c, t.law, x + 30, y, { size: 17, align: 'left', weight: 700, color: K.INK });
        label(c, t.eg, port ? x + 30 : x + cw * 0.5, port ? y + 20 : y,
              { size: 16, align: 'left', weight: 600, color: K.MUT });
        label(c, ok ? '✓' : '✗', x + cw - 6, y,
              { size: 18, align: 'right', weight: 750, color: ok ? K.GRN : K.ACC });
      });
      var allT = TH.every(function (t) { return Math.abs(t.lhs - t.rhs) < 1e-9; });
      label(c, allT ? 'all sixteen hold' : 'one of the sixteen does not',
            ax.W / 2, ax.H - 36, { size: 17, weight: 750, color: allT ? K.GRN : K.ACC });
      wrapLabel(c, 'Both sides of every identity, evaluated with the example numbers',
        ax.W / 2, ax.H - 12, ax.W - 30, { size: 14, color: K.MUT });
    }
  }

  function fmtSmart(v) {
    if (!isFinite(v)) return '∞';
    if (Math.abs(v) >= 1e7 || (Math.abs(v) < 1e-4 && v !== 0))
      return v.toExponential(3);
    return (Math.round(v * 1e6) / 1e6).toString();
  }

  u.ctl.className = 'ictls g3';
  var row = ctlRow(u.ctl);
  keepOut(seg(row, [['expo', 'The eight laws of exponents'],
                    ['thm', 'The sixteen theorems']], 'expo',
              function (v) { S.tab = v; draw(); }));
  var sb = slider(u.ctl, 'The base', 2, 9, 1, S.base,
                  function (v) { return fmt(v, 0); },
                  function (v) { S.base = v; draw(); });
  var sm = slider(u.ctl, 'The first power', 1, 6, 1, S.m,
                  function (v) { return fmt(v, 0); },
                  function (v) { S.m = v; draw(); });
  var sn = slider(u.ctl, 'The second power', 1, 6, 1, S.n,
                  function (v) { return fmt(v, 0); },
                  function (v) { S.n = v; draw(); });
  sb.quiet(S.base); sm.quiet(S.m); sn.quiet(S.n);

  var rd = readout(u.ctl);
  rd.innerHTML = 'Twenty-four identities, and every one of them holds, with the ' +
    'worked examples and with any other numbers you slide to. A list of rules is ' +
    'hard to read and easy to check: <b>evaluate both sides</b>, and the rule ' +
    'stops being something to memorise.';

  node._draw = draw;
  draw();
});

/* ======================================================================
   6. AXES3 — the planes and the axes, on somebody who is actually moving

   Source slides 39 to 58 are twenty slides of one figure being turned by hand:
   here is the sagittal plane, here is the frontal plane, here is where they
   intersect, here is what that axis measures.  Every one of those twenty
   pictures is this figure at a different camera angle, so one figure you
   can turn replaces all of them.

   And the axis convention defined on slides 41 to 46 — z where the
   sagittal and frontal planes meet, measuring up and down; y where the
   frontal and transverse meet, measuring left and right; x where the
   sagittal and transverse meet, measuring front and back — is EXACTLY the
   convention the measured capture uses, so the labels here are the lecture's
   sentences rather than a translation of them.

   The body is a real walking stride (the same one the Forces deck shows),
   so source slides 47 to 50 — "joint axes move when the limbs are in a
   different anatomical location" — can be demonstrated rather than stated:
   press Walk and watch the planes stay put while the limbs leave them.
   ====================================================================== */
D.register('axes3', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var B = DA.body;
  /* Marc, 7 Nov: the same figure on the three slides that build the planes
     and axes up, each opening on what its own slide is about.  'full' is
     slide 51, the one with the stride and the walk. */
  var MODE = node.getAttribute('data-mode') || 'full';
  var LEG = node.getAttribute('data-legend') || 'full';
  var MEET = { z: ['sagittal', 'frontal'], y: ['frontal', 'transverse'],
               x: ['sagittal', 'transverse'] };
  var START = { full: 'all', planes: 'planes', meet: 'meet-z', axes: 'axes' };
  var S = { p: 0.0, show: node.getAttribute('data-show') || START[MODE] || 'all' };

  function planeOn(name) {
    if (S.show === 'all' || S.show === 'planes') return true;
    if (S.show === name) return true;
    if (S.show.indexOf('meet-') === 0)
      return MEET[S.show.slice(5)].indexOf(name) >= 0;
    return false;
  }
  function axisOn(name) {
    if (S.show === 'all' || S.show === 'axes') return true;
    if (S.show === name) return true;
    return S.show === 'meet-' + name;
  }
  var cam = { az: -0.95, el: 0.18 };
  var timer = null;

  /* phone: the copies with no legend (slides 49 and 50) are square, and are
     asked for wider than the phone box so Axes stretches them to the column */
  var ax = new Axes(u.cv, { w: port ? (LEG === 'none' ? 600 : 460)
                                    : (+node.getAttribute('data-w') || 1040),
                            h: port ? (LEG === 'none' ? 440 : 680)
                                    : (+node.getAttribute('data-h') || 424),
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;

  var PLANES = [
    ['sagittal', 'the sagittal plane', 'divides left from right', 'BLUE'],
    ['frontal', 'the frontal plane', 'divides front from back', 'GRN'],
    ['transverse', 'the transverse plane', 'divides top from bottom', 'ORG']
  ];
  var AXES = [
    ['z', [0, 0, 1], 'the z axis', 'where the sagittal and frontal planes meet',
     'distance along it is a measure of up and down', 'VIO'],
    ['y', [0, 1, 0], 'the y axis', 'where the frontal and transverse planes meet',
     'distance along it is a measure of left and right', 'ACC'],
    ['x', [1, 0, 0], 'the x axis', 'where the sagittal and transverse planes meet',
     'distance along it is a measure of front and back', 'BLUE']
  ];

  function draw() {
    var K = C(), P = bodyAt(S.p);
    if (!P) return;
    ax.clear();
    var fw = port ? ax.W
             : ax.W * (LEG === 'none' ? 1 : MODE === 'full' ? 0.56 : 0.62);
    var box = { x: 8, y: 6, w: fw - 16,
                h: port && LEG !== 'none' ? ax.H * 0.46 : ax.H - 34 };
    var o = bodyOrigin(P);

    /* a fixed scale so the body does not breathe as it walks */
    var SCALE = Math.min((box.w - 20) / 1.95, (box.h - 20) / 2.25);
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2 + SCALE * 0.18;
    function sx(p) { var q = proj([p[0] - o[0], p[1] - o[1], p[2] - o[2]], cam); return cx + q[0] * SCALE; }
    function sy(p) { var q = proj([p[0] - o[0], p[1] - o[1], p[2] - o[2]], cam); return cy - q[1] * SCALE; }
    function dep(p) { return proj([p[0] - o[0], p[1] - o[1], p[2] - o[2]], cam)[2]; }

    c.save(); c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();

    /* the floor, so "up" has a meaning */
    c.save(); c.strokeStyle = K.GRID; c.lineWidth = 1;
    var fz = 0;
    for (var g = -1; g <= 1; g += 0.5) {
      c.beginPath();
      c.moveTo(sx([o[0] - 1, o[1] + g, fz]), sy([o[0] - 1, o[1] + g, fz]));
      c.lineTo(sx([o[0] + 1, o[1] + g, fz]), sy([o[0] + 1, o[1] + g, fz]));
      c.moveTo(sx([o[0] + g, o[1] - 1, fz]), sy([o[0] + g, o[1] - 1, fz]));
      c.lineTo(sx([o[0] + g, o[1] + 1, fz]), sy([o[0] + g, o[1] + 1, fz]));
      c.stroke();
    }
    c.restore();

    /* the planes, painted back to front */
    var quads = [];
    PLANES.forEach(function (pl) {
      if (!planeOn(pl[0])) return;
      var Q = planeQuad(pl[0], o, 0.46);
      var d = Q.reduce(function (s, p) { return s + dep(p); }, 0) / 4;
      quads.push({ Q: Q, col: K[pl[3]], d: d, name: pl[1], sub: pl[2] });
    });
    quads.sort(function (a, b) { return b.d - a.d; });
    quads.forEach(function (z) {
      c.save();
      c.fillStyle = z.col; c.globalAlpha = 0.13;
      c.beginPath();
      z.Q.forEach(function (p, i) {
        if (i) c.lineTo(sx(p), sy(p)); else c.moveTo(sx(p), sy(p));
      });
      c.closePath(); c.fill();
      c.globalAlpha = 0.75; c.strokeStyle = z.col; c.lineWidth = 1.8;
      c.stroke(); c.restore();
    });

    /* the body */
    B.links.forEach(function (L) {
      var p = P[L[0]], q = P[L[1]];
      if (!p || !q) return;
      var right = /R$/.test(L[0]) || /R$/.test(L[1]);
      c.save();
      c.strokeStyle = L[2] === 'c' ? K.INK : right ? K.INK : K.MUT;
      c.globalAlpha = L[2] === 'c' || right ? 1 : 0.55;
      c.lineWidth = L[2] === 'c' ? 7 : 5.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx(p), sy(p)); c.lineTo(sx(q), sy(q)); c.stroke();
      c.restore();
    });
    ['hipR', 'kneeR', 'ankR', 'shR', 'elR'].forEach(function (j) {
      if (P[j]) pin(c, sx(P[j]), sy(P[j]), 4);
    });
    /* a head, so the figure reads as a person rather than a stick */
    if (P.head) {
      c.save();
      c.fillStyle = K.PLATE; c.strokeStyle = K.INK; c.lineWidth = 3;
      c.beginPath(); c.arc(sx(P.head), sy(P.head), SCALE * 0.085, 0, 7);
      c.fill(); c.stroke(); c.restore();
    }

    /* the three axes through the origin */
    AXES.forEach(function (A) {
      if (!axisOn(A[0])) return;
      var L = 0.92;
      var p0 = [o[0] - A[1][0] * L, o[1] - A[1][1] * L, o[2] - A[1][2] * L];
      var p1 = [o[0] + A[1][0] * L, o[1] + A[1][1] * L, o[2] + A[1][2] * L];
      arrow(c, sx(p0), sy(p0), sx(p1), sy(p1),
            { color: K[A[5]], width: 3, head: 11 });
      label(c, A[0], sx(p1) + 12, sy(p1) - 10,
            { size: 15, color: K[A[5]], weight: 700, plate: true });
    });
    c.save(); c.fillStyle = K.INK;
    c.beginPath(); c.arc(sx(o), sy(o), 5, 0, 7); c.fill(); c.restore();
    c.restore();

    label(c, MODE === 'full'
             ? fmt(S.p * 100, 0) + ' % of the stride · drag to turn'
             : 'drag to turn',
          box.x + box.w / 2, box.y + box.h + 16,
          { size: port ? 11 : 16, color: K.MUT, weight: 650 });

    /* --------------------------- the legend -------------------------- */
    var px = port ? 16 : fw + 10;
    /* Marc, 28 Oct: larger, and the text beside it larger */
    var F1 = port ? 12 : 21, F2 = port ? 10.5 : 17.5;
    var py = port ? box.y + box.h + 30 : 22;
    if (LEG === 'none') return;
    var TITLE = { full: 'the planes and axes, in one figure',
                  planes: 'the three planes',
                  meet: 'an axis is where two planes meet',
                  axes: 'the three axes' };
    label(c, TITLE[MODE] || TITLE.full, px, py,
          { size: port ? 12.5 : 21, align: 'left', weight: 750, color: K.INK });
    var yy = py + (port ? 26 : 44);
    function key(col, name, l1, l2) {
      c.save(); c.strokeStyle = col; c.lineWidth = 4;
      c.beginPath(); c.moveTo(px, yy); c.lineTo(px + 18, yy); c.stroke(); c.restore();
      label(c, name, px + 26, yy, { size: F1, align: 'left', weight: 700, color: col });
      label(c, l1, px + 26, yy + (port ? 15 : 24),
            { size: F2, align: 'left', color: K.MUT, weight: 600 });
      if (l2) label(c, l2, px + 26, yy + (port ? 29 : 47),
                    { size: F2, align: 'left', color: K.MUT, weight: 600 });
      yy += (port ? (l2 ? 48 : 34) : (l2 ? 70 : 50));
    }
    if (LEG !== 'none') {
      PLANES.forEach(function (pl) {
        if (planeOn(pl[0])) key(K[pl[3]], pl[1], pl[2], LEG === 'short' ? null : null);
      });
      AXES.forEach(function (A) {
        if (axisOn(A[0]))
          key(K[A[5]], A[2], LEG === 'short' ? '' : A[3],
              LEG === 'short' ? null : A[4]);
      });
    }

    if (port)
      wrapLabel(c, 'A measured walking stride · the planes are fixed in the room ' +
        'and the body moves through them: the joint ' +
        'axes go with the limbs, not with the diagram',
        ax.W / 2, ax.H - 10, ax.W - 30, { size: 11, color: K.MUT });
  }

  dragTurn(u.cv, cam, draw);

  u.ctl.className = 'ictls g2';
  var SEGS = {
    full: [['all', 'Everything'], ['sagittal', 'Sagittal'], ['frontal', 'Frontal'],
           ['transverse', 'Transverse'], ['z', 'z'], ['y', 'y'], ['x', 'x']],
    planes: [['planes', 'All three'], ['sagittal', 'Sagittal'],
             ['frontal', 'Frontal'], ['transverse', 'Transverse']],
    meet: [['meet-z', 'z'], ['meet-y', 'y'], ['meet-x', 'x']],
    axes: [['axes', 'All three'], ['z', 'z'], ['y', 'y'], ['x', 'x']]
  };
  var sp = null;
  if (MODE === 'full') {
    sp = slider(u.ctl, 'The stride', 0, 1, 1 / (B.n - 1), S.p,
                function (v) { return fmt(v * 100, 0) + ' %'; },
                function (v) { S.p = v; draw(); });
    sp.quiet(S.p);
  }
  var row = ctlRow(u.ctl);
  keepOut(seg(row, SEGS[MODE] || SEGS.full, S.show,
              function (v) { S.show = v; draw(); }));
  if (MODE === 'full') {
    var pb = playBtn(row, '▶ Walk');
    pb.setAttribute('data-unsafe', '1');
    pb.addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Walk'; return; }
      pb.textContent = '❚❚ Pause';
      timer = setInterval(function () {
        S.p = (S.p + 1 / (B.n - 1)) % 1.0001; if (S.p > 1) S.p = 0;
        sp.quiet(S.p); draw();
      }, 70);
    });
    node._stop = function () { if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Walk'; } };
  }

  /* no readout under this one (Marc, 28 Oct: a larger figure); the legend
     beside it says what it shows, and the speaker notes the rest */

  node._draw = draw;
  draw();
});

/* ======================================================================
   7. TOPICS — source slide 11, as a map of the course that now exists

   Source slide 11 is two columns of topic names: the mechanics on the left,
   the special topics on the right.  Until this term that was a promise.
   Every one of those topics is now a deck, so the list can be the thing it
   was always trying to be — a way in.

   Clicking a topic opens its lecture.  That is the one thing this slide
   could not do in PowerPoint and the reason the introduction was worth
   converting last rather than first.
   ====================================================================== */
D.register('topics', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA) return;
  var T = DA.topics;

  /* Marc, 7 Nov: the same links, read as a map of the term rather than a
     flat list.  The blocks are the course's own vocabulary -- the two the
     slides just defined, kinematics and kinetics, then the analysis that
     uses both, the tools that measure it, and the muscle underneath. */
  var GROUPS = [
    ['Kinematics', 'describing movement', 'BLUE',
     ['Linear Kinematics', 'Basic Calculus', 'Angular Kinematics',
      'General Kinematics', 'Projectile motion']],
    ['Linear kinetics', 'what causes movement in a line', 'ACC',
     ['Force', 'Friction', 'Impulse Momentum', 'Work / Energy', 'Power']],
    ['Angular kinetics', 'what causes turning', 'VIO',
     ['Moment of Force / Torque', 'Anthropometry', 'Moment of Inertia']],
    ['Analysis', 'the whole body at once', 'GRN',
     ['Static Equilibrium', 'Dynamic Equilibrium', '3D Forces and Moments',
      'Gait analysis']],
    ['Measurement', 'the instruments and their signals', 'ORG',
     ['Current measurement tools', 'Signals', 'Force measurement',
      '3D motion analysis']],
    ['Muscle', 'where the force comes from', 'GRN',
     ['Electromyography', 'Mechanical properties of muscle']]
  ];

  var deckOf = {};
  T.forEach(function (t) { deckOf[t[0]] = t[1]; });

  /* every topic in the data is on the map, and nothing on the map is
     invented: the self-test reads these two counts */
  var placed = 0;
  GROUPS.forEach(function (g) { placed += g[3].length; });
  node._topicCount = placed;
  node._topicTotal = T.length;

  /* links rather than a canvas: these are navigation, and navigation
     should be real anchors that a keyboard can reach */
  var wrap = el('div', 'topicmap');
  var seen = {};
  GROUPS.forEach(function (g) {
    var box = el('div', 'tgroup');
    box.style.setProperty('--tg', C()[g[2]]);
    var h = el('div', 'tghead');
    h.innerHTML = '<span class="tgn">' + g[0] + '</span>' +
                  '<span class="tgs">' + g[1] + '</span>';
    box.appendChild(h);
    g[3].forEach(function (name) {
      var deck = deckOf[name];
      if (!deck) return;
      var a = document.createElement('a');
      a.className = 'topiclink';
      a.href = '../' + deck + '/index.html';
      a.innerHTML = '<span class="tname">' + name + '</span>' +
                    '<span class="tdeck">' + deck.replace(/^\d+-/, '').replace(/-/g, ' ') +
                    '</span>';
      if (seen[deck]) a.classList.add('dup');
      seen[deck] = 1;
      box.appendChild(a);
    });
    wrap.appendChild(box);
  });
  u.stage.innerHTML = '';
  u.stage.appendChild(wrap);
  u.stage.classList.add('topicstage');

  /* no caption under the grid (Marc, 28 Oct): the links say it */

  node._draw = function () {};
});
/* ======================================================================
   8. JOINTS — pick an action, move the body through it

   Marc: "you could create a widget that moves this manequin in the
   positions that you set with buttons."  And on 28 Oct: "This should
   relate to the previous slides and show the relevant movements of each
   joint."

   So the widget has exactly the twenty actions of the six plate slides
   before it, in the same order, under the same names, seen from the same
   side.  Choose a plane, choose a joint, and drag the figure through its
   whole range; the bar under the figure is the plate's arc unrolled, with
   the anatomical position marked where the two names meet.

   The figure is a rigged character posed from the joint angles, rendered
   ahead of time into one horizontal strip per action, with the anatomical
   position always one of the frames.  Every direction on the strips was
   checked against a measured displacement before it was drawn.

   The ranges are normal active range of motion, so the ends of the slider
   are the ends of the joint.
   ====================================================================== */
D.register('joints', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  if (!DA || !DA.joints || !DA.joints.length) return;
  var J = DA.joints;
  node.querySelector('.iwrap').classList.add('ijoints');

  var cur = J[0], frame = 0, playing = false, dir = 1, raf = 0;
  var imgs = {}, ready = {};
  /* Marc, 7 Nov: Table 6.2 is on this slide, and pressing an action in it
     moves the figure into that action.  The table is written in the slide
     so it stays ordinary editable text; the widget only adopts it. */
  var tbl = node.querySelector('table.actions');
  var PC = function () {
    return { sagittal: C().BLUE, frontal: C().GRN, transverse: C().VIO }[cur.plane];
  };

  function load(m, then) {
    if (imgs[m.key]) { then && then(); return; }
    var im = new Image();
    im.onload = function () { ready[m.key] = 1; then && then(); draw(); };
    im.src = m.file;
    imgs[m.key] = im;
  }

  var cv = u.cv, ctx = cv.getContext('2d');

  /* one box for every action, so the figure cannot change size when the
     action or the frame changes: the strips are all the same frame size,
     and taking the largest keeps that true if one ever is not */
  var MW = 0, MH = 0;
  J.forEach(function (m) { MW = Math.max(MW, m.w); MH = Math.max(MH, m.h); });

  function draw() {
    /* reveal paints the whole deck through a transform, so a canvas sized
       by devicePixelRatio alone is resampled a second time on a large
       screen and goes soft.  Size the backing store by what the figure
       actually occupies in device pixels. */
    var rs = (window.Reveal && Reveal.getScale) ? (Reveal.getScale() || 1) : 1;
    var dpr = Math.min(4, (window.devicePixelRatio || 1) * rs);
    /* capped on a phone, where fit.js's widening would otherwise feed back
       into the canvas height */
    var W = Math.min(u.stage.clientWidth || 520, port ? 690 : 1e5);
    /* the stage has the left half of the slide to itself; the height is
       what is left under the heading once the credit line has its row */
    var H = port ? Math.round(W * (tbl ? 0.62 : 0.92)) : (tbl ? 452 : 476);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, W, H);

    var bar = 86;
    var im = imgs[cur.key];
    if (!im || !ready[cur.key]) {
      label(ctx, 'drawing…', W / 2, (H - bar) / 2, { color: C().MUT, size: 15 });
    } else {
      var k = Math.min(W * 0.96 / MW, (H - bar - 4) / MH);
      var dw = cur.w * k, dh = cur.h * k;
      ctx.drawImage(im, cur.w * frame, 0, cur.w, cur.h, (W - dw) / 2, 0, dw, dh);
    }

    /* the range as a bar: the lo name at the left end, the hi name at the
       right, and a tick where the anatomical position is */
    var a = cur.angles[frame], col = PC();
    var x0 = Math.max(20, W * 0.08), x1 = W - x0, yb = H - bar + 26;
    var X = function (v) { return x0 + (x1 - x0) * (v - cur.lo) / (cur.hi - cur.lo); };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C().GRID; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(x1, yb); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(X(0), yb); ctx.lineTo(X(a), yb); ctx.stroke();
    ctx.fillStyle = C().INK;
    ctx.fillRect(X(0) - 1.5, yb - 14, 3, 28);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(X(a), yb, 10, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
    var fs = port ? 14 : 17;
    if (cur.lo < 0)
      label(ctx, cur.names[0], x0, yb + 30, { size: fs, align: 'left', weight: 700,
                                              color: a < 0 ? col : C().MUT });
    label(ctx, cur.names[1], x1, yb + 30, { size: fs, align: 'right', weight: 700,
                                            color: a > 0 ? col : C().MUT });
    label(ctx, '0°', X(0), yb - 26, { size: fs - 1, color: C().INK, weight: 700 });
    show();
  }

  /* what the figure is doing, in the lecture's words */
  function show() {
    var a = cur.angles[frame];
    var which = a < 0 ? cur.names[0] : a > 0 ? cur.names[1] : 'the anatomical position';
    rd.innerHTML = '<span class="jname">' + cur.joint + '</span>' +
      '<span class="jact" style="color:' + (a ? PC() : '') + '">' + which +
      (a ? ' &nbsp;' + minus(String(Math.abs(a))) + '°' : '') + '</span>' +
      '<span class="hint">' + (cur.lo < 0 ? cur.names[0] + ' to ' + Math.abs(cur.lo) +
      '°, ' : '') + cur.names[1] + ' to ' + cur.hi + '°; seen ' +
      ({ right: 'from the side', front: 'from the front',
         above: 'from above' }[cur.view]) + '</span>';
  }

  /* ------------------------------------------------------------ controls */
  var planes = [['sagittal', 'Sagittal'], ['frontal', 'Frontal'],
                ['transverse', 'Transverse']];
  var plane = 'sagittal';
  /* with the table on the slide the three plane rows ARE the plane
     control, so the segmented one would say the same thing twice */
  var segRow = null;
  if (tbl) { u.ctl.appendChild(tbl); tbl.classList.add('pickable'); }
  else segRow = keepOut(seg(u.ctl, planes, plane,
                            function (p) { plane = p; fillChips(); }));
  var chipHost = el('div', 'jchips');
  u.ctl.appendChild(chipHost);
  var rd = readout(u.ctl);
  rd.classList.add('jread');
  /* with the table in the control column, the range and the Move button
     go under the figure instead: the column is already full, and the bar
     they drive is drawn on the canvas */
  var ctlHost = u.ctl;
  if (tbl) { ctlHost = el('div', 'ictls jstagectl'); u.stage.appendChild(ctlHost); }
  var r3 = ctlRow(ctlHost);
  var sl = slider(r3, 'Range', 0, J[0].n - 1, 1, 0,
                  function (v) { return Math.abs(cur.angles[v]) + '°'; },
                  function (v) { frame = Math.round(v); draw(); });
  var play = playBtn(r3, '▶ Move');

  function fillChips(want) {
    chipHost.innerHTML = '';
    var items = J.filter(function (m) { return m.plane === plane; })
                 .map(function (m) { return [m.key, m.chip || m.joint]; });
    var start = want && items.some(function (it) { return it[0] === want; })
              ? want : items[0][0];
    keepOut(chips(chipHost, items, start, function (k) { pick(k); }));
    pick(start);
  }

  function pick(k, end) {
    for (var i = 0; i < J.length; i++) if (J[i].key === k) cur = J[i];
    sl.input.max = cur.n - 1;
    frame = end === 'lo' ? 0 : end === 'hi' ? cur.n - 1 : cur.zero;
    /* an end with no range of its own (shoulder adduction, say) is the
       anatomical position, so stop there rather than at the far end */
    if (end === 'lo' && cur.lo === 0) frame = cur.zero;
    if (end === 'hi' && cur.hi === 0) frame = cur.zero;
    sl.quiet(frame);
    load(cur, draw);
    draw();
  }

  /* pressing an action in the table: set the plane, the joint and the end */
  function fromTable(el2) {
    var k = el2.getAttribute('data-j'), end = el2.getAttribute('data-e');
    if (!k) return;
    var m = null, i;
    for (i = 0; i < J.length; i++) if (J[i].key === k) m = J[i];
    if (!m) return;
    plane = m.plane;
    if (segRow) Array.prototype.forEach.call(segRow.children, function (b) {
      b.classList.toggle('on', b.textContent.trim().toLowerCase() === plane);
    });
    fillChips(k);
    pick(k, end);
    if (tbl) Array.prototype.forEach.call(tbl.querySelectorAll('.act'),
      function (x) { x.classList.toggle('on', x === el2); });
  }
  if (tbl) {
    tbl.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.act[data-j]') : null;
      if (t) fromTable(t);
    });
    tbl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var t = e.target.closest ? e.target.closest('.act[data-j]') : null;
      if (t) { e.preventDefault(); fromTable(t); }
    });
  }

  play.addEventListener('click', function () {
    playing = !playing;
    play.innerHTML = playing ? '⏸ Pause' : '▶ Move';
    if (playing) { last = 0; step(); }
  });

  var last = 0;
  function step(t) {
    if (!playing) return;
    if (!last || t - last > 80) {
      last = t || 0;
      frame += dir;
      if (frame >= cur.n - 1) { frame = cur.n - 1; dir = -1; }
      else if (frame <= 0) { frame = 0; dir = 1; }
      sl.quiet(frame);
      draw();
    }
    raf = requestAnimationFrame(step);
  }

  window.addEventListener('resize', draw);
  /* and again once reveal has settled on its new scale, so the backing
     store matches the size the figure is actually painted at */
  if (window.Reveal && Reveal.on) Reveal.on('resize', function () { draw(); });
  node._draw = draw;          /* the theme toggle repaints through this */
  fillChips();

  /* preload the rest quietly once the first one is up, so pressing a chip
     never shows "drawing..." in front of a room */
  setTimeout(function () {
    J.forEach(function (m) { load(m); });
  }, 400);

  return { stop: function () {
    playing = false; cancelAnimationFrame(raf); play.innerHTML = '▶ Move';
  } };
});


/* ======================================================================
   8b. JOINTAXIS — the elbow's axis going with the limb

   Marc, 7 Nov: "Can we show a bit better how the joint axis moves when the
   joint moves?"  The two static elbows this replaces could only show the
   two ends.  Raise the shoulder here and the wheel -- the plane the elbow
   moves in -- leaves the sagittal plane and arrives in the transverse one,
   carrying its hub with it, and in between it is in neither, which is the
   point the next slide makes in words.
   ====================================================================== */
D.register('jointaxis', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  var S = { ab: 0, fl: 60 };
  var cam = { az: -1.02, el: 0.22 };
  var timer = null, dir = 1;

  var ax = new Axes(u.cv, { w: port ? 460 : 1040, h: port ? 640 : 430,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;

  var L1 = 0.30, L2 = 0.28, R = 0.17;          /* upper arm, forearm, wheel */

  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  /* Rodrigues: turn v about the unit axis a by t radians */
  function rot(v, a, t) {
    var ct = Math.cos(t), st = Math.sin(t);
    var dot = a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    var cx = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2],
              a[0] * v[1] - a[1] * v[0]];
    return [v[0] * ct + cx[0] * st + a[0] * dot * (1 - ct),
            v[1] * ct + cx[1] * st + a[1] * dot * (1 - ct),
            v[2] * ct + cx[2] * st + a[2] * dot * (1 - ct)];
  }

  /* the arm, from the two angles */
  function pose() {
    var t = S.ab * RAD;
    var up = [0, Math.sin(t), -Math.cos(t)];          /* the upper arm */
    var axis = [0, Math.cos(t), Math.sin(t)];         /* the elbow's own axis */
    var E = mul(up, L1);
    var fo = rot(up, axis, -S.fl * RAD);              /* the forearm, flexed */
    return { up: up, axis: axis, E: E, W: add(E, mul(fo, L2)), t: t };
  }

  function draw() {
    var K = C(), P = pose();
    ax.clear();
    var fw = port ? ax.W : ax.W * 0.58;
    var box = { x: 8, y: 6, w: fw - 16, h: port ? ax.H * 0.52 : ax.H - 30 };
    var O = [0, 0.20, -0.16], SP = Math.min(box.w - 20, box.h - 20) / 0.98;
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    function sx(p) { return cx + proj([p[0] - O[0], p[1] - O[1], p[2] - O[2]], cam)[0] * SP; }
    function sy(p) { return cy - proj([p[0] - O[0], p[1] - O[1], p[2] - O[2]], cam)[1] * SP; }

    c.save(); c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();

    /* a trunk and a head, so the arm belongs to somebody */
    var T0 = [0, -0.12, 0.06], T1 = [0, -0.12, -0.52];
    c.save(); c.strokeStyle = K.MUT; c.globalAlpha = 0.5;
    c.lineWidth = 16; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx(T0), sy(T0)); c.lineTo(sx(T1), sy(T1)); c.stroke();
    c.restore();
    var HD = [0, -0.12, 0.20];
    c.save(); c.fillStyle = K.PLATE; c.strokeStyle = K.MUT; c.globalAlpha = 0.7;
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(sx(HD), sy(HD), SP * 0.075, 0, 7); c.fill(); c.stroke();
    c.restore();

    /* the two cardinal planes through the elbow, so the wheel can be seen
       to arrive in one of them */
    var near = S.ab < 12 ? 'sagittal' : S.ab > 78 ? 'transverse' : '';
    [['sagittal', K.BLUE], ['transverse', K.ORG]].forEach(function (pl) {
      var Q = planeQuad(pl[0], P.E, 0.24), on = near === pl[0];
      c.save();
      c.fillStyle = pl[1]; c.globalAlpha = on ? 0.10 : 0.045;
      c.beginPath();
      Q.forEach(function (p, i) { if (i) c.lineTo(sx(p), sy(p)); else c.moveTo(sx(p), sy(p)); });
      c.closePath(); c.fill();
      c.globalAlpha = on ? 0.6 : 0.22; c.strokeStyle = pl[1];
      c.lineWidth = on ? 2 : 1.1; c.stroke(); c.restore();
    });

    /* the wheel: the plane the elbow moves in, drawn at the elbow */
    var e1 = rot([1, 0, 0], P.axis, 0), e2 = [0, 0, 0];
    /* two unit vectors perpendicular to the axis */
    e1 = [1, 0, 0];
    var d = e1[0] * P.axis[0] + e1[1] * P.axis[1] + e1[2] * P.axis[2];
    e1 = [e1[0] - P.axis[0] * d, e1[1] - P.axis[1] * d, e1[2] - P.axis[2] * d];
    var m1 = Math.hypot(e1[0], e1[1], e1[2]); e1 = mul(e1, 1 / m1);
    e2 = [P.axis[1] * e1[2] - P.axis[2] * e1[1],
          P.axis[2] * e1[0] - P.axis[0] * e1[2],
          P.axis[0] * e1[1] - P.axis[1] * e1[0]];
    c.save();
    c.strokeStyle = K.ACC; c.lineWidth = 3.4; c.globalAlpha = 0.95;
    c.beginPath();
    for (var k = 0; k <= 72; k++) {
      var psi = k / 72 * 2 * Math.PI;
      var p = add(P.E, add(mul(e1, R * Math.cos(psi)), mul(e2, R * Math.sin(psi))));
      if (k) c.lineTo(sx(p), sy(p)); else c.moveTo(sx(p), sy(p));
    }
    c.stroke();
    c.globalAlpha = 0.10; c.fillStyle = K.ACC; c.fill();
    c.restore();

    /* the limbs */
    function bone(a, b, w, col) {
      c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx(a), sy(a)); c.lineTo(sx(b), sy(b)); c.stroke();
      c.restore();
    }
    bone([0, 0, 0], P.E, 12, K.INK);
    bone(P.E, P.W, 10, K.INK);
    pin(c, sx([0, 0, 0]), sy([0, 0, 0]), 5);
    pin(c, sx(P.W), sy(P.W), 4);

    /* the hub: the axis itself, through the elbow and out both sides */
    var h0 = add(P.E, mul(P.axis, -R * 1.5)), h1 = add(P.E, mul(P.axis, R * 1.5));
    arrow(c, sx(h0), sy(h0), sx(h1), sy(h1), { color: K.VIO, width: 3.2, head: 10 });
    pin(c, sx(P.E), sy(P.E), 5, { fill: K.VIO, color: K.VIO });

    c.restore();
    label(c, 'drag to turn', box.x + box.w / 2, box.y + box.h - 2,
          { size: port ? 11 : 14, color: K.MUT, weight: 650 });

    /* ---------------------------- the key --------------------------- */
    var px = port ? 16 : fw + 8, py = port ? box.y + box.h + 26 : 30;
    var F1 = port ? 12 : 20.5, F2 = port ? 10.5 : 17;
    label(c, 'one elbow, one action', px, py,
          { size: port ? 12.5 : 21, align: 'left', weight: 750, color: K.INK });
    py += port ? 24 : 40;
    c.save(); c.strokeStyle = K.ACC; c.lineWidth = 4;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + 18, py); c.stroke(); c.restore();
    label(c, 'the wheel', px + 26, py, { size: F1, align: 'left', weight: 700, color: K.ACC });
    label(c, 'the plane the elbow moves in', px + 26, py + (port ? 15 : 24),
          { size: F2, align: 'left', color: K.MUT, weight: 600 });
    py += port ? 40 : 64;
    c.save(); c.strokeStyle = K.VIO; c.lineWidth = 4;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + 18, py); c.stroke(); c.restore();
    label(c, 'the hub', px + 26, py, { size: F1, align: 'left', weight: 700, color: K.VIO });
    label(c, 'the axis it turns about', px + 26, py + (port ? 15 : 24),
          { size: F2, align: 'left', color: K.MUT, weight: 600 });
    py += port ? 44 : 70;

    var say = S.ab < 12
      ? ['arm at the side', 'the wheel is in the sagittal plane', K.BLUE]
      : S.ab > 78
      ? ['arm out to the side', 'the wheel is in the transverse plane', K.ORG]
      : ['on the way up', 'the wheel is in neither cardinal plane', K.MUT];
    label(c, say[0] + ' · ' + fmt(S.ab, 0) + '°', px, py,
          { size: F1, align: 'left', weight: 750, color: K.INK });
    label(c, say[1], px, py + (port ? 16 : 27),
          { size: F2, align: 'left', weight: 700, color: say[2] });
    label(c, 'Move the limb and the wheel moves with it. So does the hub.',
          px, py + (port ? 34 : 56),
          { size: F2, align: 'left', color: K.MUT, weight: 600 });
  }

  dragTurn(u.cv, cam, draw);

  u.ctl.className = 'ictls g2';
  var s1 = slider(u.ctl, 'Shoulder abduction', 0, 90, 1, S.ab,
                  function (v) { return fmt(v, 0) + '°'; },
                  function (v) { S.ab = v; draw(); });
  var s2 = slider(u.ctl, 'Elbow flexion', 0, 130, 1, S.fl,
                  function (v) { return fmt(v, 0) + '°'; },
                  function (v) { S.fl = v; draw(); });
  var row = ctlRow(u.ctl);
  var pb = playBtn(row, '▶ Raise the arm');
  pb.setAttribute('data-unsafe', '1');
  pb.addEventListener('click', function () {
    if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Raise the arm'; return; }
    pb.textContent = '❚❚ Pause';
    timer = setInterval(function () {
      S.ab += dir * 2;
      if (S.ab >= 90) { S.ab = 90; dir = -1; } else if (S.ab <= 0) { S.ab = 0; dir = 1; }
      s1.quiet(S.ab); draw();
    }, 60);
  });
  node._stop = function () {
    if (timer) { clearInterval(timer); timer = null; pb.textContent = '▶ Raise the arm'; }
  };

  node._draw = draw;
  draw();
});

/* ======================================================================
   9. METHOD — the ten problem-solving steps, on one problem, all the way down

   The lecture lists ten steps for solving a biomechanics problem, with a
   note under step 6.  As a list it reads like advice.  Run it once,
   slowly, on a real problem and it turns into a procedure, and two of the
   steps earn their place loudly:

     step 6, select the formula that contains the givens and the unknown,
       which is where the choice of equation actually happens;
     step 9, check to see if the answer makes sense.

   The problem is the Tutor's Basic Math question 1, because it is one the
   students will meet that evening.
   ====================================================================== */
D.register('method', function (node) {
  /* The steps themselves are text in the slide (an <ol class="msteps"> next
     to this figure) so that they can be edited like any other text; this
     draws the diagram, which is step 3, and moves the highlight down the
     list.  Click a step, or use the slider. */
  var port = D.portrait();
  var u = build(node, {});
  var S = { step: 10 };
  var sec = node.closest('section');
  var list = sec ? sec.querySelector('ol.msteps') : null;
  var items = list ? Array.prototype.slice.call(list.children) : [];
  var feet = sec ? Array.prototype.slice.call(sec.querySelectorAll('.mfoot')) : [];
  var N = items.length || 11;

  var ax = new Axes(u.cv, { w: port ? 460 : 560, h: port ? 230 : 250,
                            padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c;
  var VF = 14, A = 2, D0 = 8;
  var VI = Math.sqrt(VF * VF - 2 * A * D0);

  function draw() {
    var K = C();
    ax.clear();
    var box = { x: 12, y: 10, w: ax.W - 24, h: ax.H - 20 };
    var sc = new Scene(c, box).fit(-1.6, -2.2, 9.6, 2.6, 10);
    c.save(); c.strokeStyle = K.INK; c.lineWidth = 3.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sc.X(0), sc.Y(0)); c.lineTo(sc.X(8), sc.Y(0)); c.stroke();
    c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(sc.X(0), sc.Y(-0.5)); c.lineTo(sc.X(0), sc.Y(0.5));
    c.moveTo(sc.X(8), sc.Y(-0.5)); c.lineTo(sc.X(8), sc.Y(0.5)); c.stroke();
    c.restore();
    label(c, 'd = 8 m', sc.X(4), sc.Y(0) - 20, { size: 19, weight: 700, plate: true });
    arrow(c, sc.X(0.4), sc.Y(1.3), sc.X(2.4), sc.Y(1.3), { color: K.ACC, width: 3, head: 12 });
    label(c, S.step >= 8 ? 'Vᵢ = ' + fmt(VI, 2) + ' m/s' : 'Vᵢ = ?', sc.X(1.4), sc.Y(1.3) - 22,
          { size: 19, color: K.ACC, weight: 700 });
    arrow(c, sc.X(5.0), sc.Y(1.3), sc.X(7.8), sc.Y(1.3), { color: K.GRN, width: 3.6, head: 13 });
    label(c, 'Vƒ = 14 m/s', sc.X(6.4), sc.Y(1.3) - 22, { size: 19, color: K.GRN, weight: 700 });
    label(c, 'a = 2 m/s²', sc.X(4), sc.Y(-1.4), { size: 18, color: K.MUT, weight: 650 });
  }
  function show() {
    items.forEach(function (li, i) {
      li.classList.toggle('cur', i === S.step);
      li.classList.toggle('later', i > S.step);
    });
    /* the note under the figure: step 6 (index 5) and step 9 (index 9) have
       their own; everything else gets the general one */
    var key = S.step === 5 ? '5' : S.step === 9 ? '9' : '';
    feet.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-at') === key); });
    draw();
  }

  u.ctl.className = 'ictls';
  var ss = slider(u.ctl, 'Step', 0, N - 1, 1, S.step,
                  function (v) { var li = items[v]; return li ? li.getAttribute('data-num') : String(v); },
                  function (v) { S.step = Math.round(v); show(); });
  ss.quiet(S.step);
  items.forEach(function (li, i) {
    li.addEventListener('click', function () {
      S.step = i; ss.quiet(i); show();
    });
  });

  node._draw = draw;
  show();
});
/* ======================================================================
   10 and 11.  ONE MEASURED JUMP, TWICE — source slides 7 and 8

   Marc: "can't you use some motion capture and force data that we have and
   make an animation that plays that shows either the kinematics on one
   slide and the forces on the other?"

   So: the same trial, the same clock, the same figure, on both slides.
   Slide 7 plays it with the markers only — the path of the centre of mass,
   its height, its velocity and its acceleration, and nothing else, because
   the lecture's definition of kinematics is "without regard to force".  Slide 8 plays
   the same two and a quarter seconds with the force plates switched on.

   The centre of mass is computed from the markers with Winter's segment
   table, NOT by integrating the plate.  That is the whole point: taking it
   from the plate would make slide 7 a kinetics slide wearing a disguise,
   and it would turn slide 8's agreement into a tautology.  Computed the
   long way, the acceleration the markers give and the acceleration
   (F − mg)/m the plates give agree at r = 0.998 over the push, and the
   markers alone put gravity at 9.72 m/s² in flight.  Both numbers are
   printed by mkjump.js and quoted on the slide.

   SUSU-46, a single vertical jump: 83 markers at 90 Hz over two plates at
   450 Hz, resampled to 40 Hz.  It is the trial lecture 20 solves, so the
   first lecture and the last one are looking at the same jump.
   ====================================================================== */

/* ------------------------------------------------- the shared machinery */
/* the phases are found in the data rather than guessed at as offsets: the
   bottom of the countermovement is where the centre of mass is lowest, and
   a chip called "dip" that lands on a figure still standing upright is
   worse than no chip at all */
function jumpPhases(J) {
  var z = J.com[1], low = J.onset, i;
  for (i = J.onset; i < J.takeoff; i++) if (z[i] < z[low]) low = i;
  return [['stand', 0], ['dip', low],
          ['push', Math.round((low + J.takeoff) / 2)],
          ['take-off', J.takeoff], ['flight', J.takeoff + 8],
          ['land', J.land + 3]];
}

/* position, velocity and acceleration of the centre of mass, in metres and
   seconds, differenced from the measured positions rather than stored */
function jumpCom(J) {
  var n = J.n, dt = 1 / J.rate, S = (J.comScale || 1) * 1000;
  var z = J.com[1], x = J.com[0];
  var h = [], v = [], a = [], i;
  for (i = 0; i < n; i++) h.push(z[i] / S);
  for (i = 0; i < n; i++) {
    var lo = Math.max(0, i - 1), hi = Math.min(n - 1, i + 1);
    v.push((z[hi] - z[lo]) / S / ((hi - lo) * dt));
  }
  for (i = 0; i < n; i++) {
    var p = z[Math.max(0, i - 1)], q = z[i], r = z[Math.min(n - 1, i + 1)];
    a.push((p - 2 * q + r) / S / (dt * dt));
  }
  return { h: h, v: v, a: a, mm: function (c, i) { return J.com[c][i] / (J.comScale || 1); } };
}

/* one mapping from the laboratory to the canvas, fixed over the whole
   trial: scaling each frame to its own bounding box would hold the figure
   still and the point of the slide is that it goes up */
function jumpView(J, x0, y0, w, h, anchor) {
  var zmax = 0, i, NJ = J.j.length;
  for (i = 0; i < J.P.length; i += 2) if (J.P[i + 1] > zmax) zmax = J.P[i + 1];
  zmax = Math.max(zmax, Math.max.apply(null, J.com[1]) / (J.comScale || 1)) + 90;
  var k = Math.min(w / 760, (h - 10) / zmax);
  var fy = y0 + h - 4;
  return {
    k: k, NJ: NJ,
    X: function (mm) { return x0 + w * (anchor == null ? 0.5 : anchor)
                              + (mm - 110) * k; },
    Y: function (mm) { return fy - (mm - J.floor) * k; },
    floorY: fy
  };
}

function jumpBody(c, J, V, f, o) {
  o = o || {};
  var NJ = V.NJ, K = C(), i;
  function px(j) {
    return [V.X(J.P[(f * NJ + j) * 2]), V.Y(J.P[(f * NJ + j) * 2 + 1])];
  }
  c.save();
  c.globalAlpha = o.alpha == null ? 1 : o.alpha;
  c.strokeStyle = o.color || K.INK;
  c.lineWidth = o.width || 3.2;
  c.lineCap = 'round';
  c.beginPath();
  for (i = 0; i < J.links.length; i++) {
    var a = px(J.links[i][0]), b = px(J.links[i][1]);
    c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
  }
  c.stroke();
  /* the head marker sits on top of the skull, so the neck-to-marker
     distance is most of a head rather than a radius */
  var hd = px(0), nk = px(1);
  var rr = Math.max(3, Math.hypot(hd[0] - nk[0], hd[1] - nk[1]) * 0.29);
  c.fillStyle = o.color || K.INK;
  c.beginPath(); c.arc(hd[0], hd[1], rr, 0, 7); c.fill();
  c.restore();
}

function jumpFloor(c, V, x0, w) {
  var K = C();
  c.save();
  c.strokeStyle = K.MUT; c.globalAlpha = .55; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x0, V.floorY); c.lineTo(x0 + w, V.floorY); c.stroke();
  c.restore();
}

/* a small time plot that every one of these slides shares, with the
   playhead where the figure is */
function jumpPlot(c, box, t, y, f, o) {
  var K = C(), i;
  var lo = o.lo, hi = o.hi, n = y.length;
  var X = function (i) { return box.x + box.w * i / (n - 1); };
  var Y = function (v) { return box.y + box.h * (1 - (v - lo) / (hi - lo)); };
  c.save();
  c.strokeStyle = K.GRID; c.lineWidth = 1;
  c.strokeRect(box.x, box.y, box.w, box.h);
  if (o.zero != null && o.zero > lo && o.zero < hi) {
    c.strokeStyle = K.MUT; c.globalAlpha = .45; c.setLineDash([4, 4]);
    c.beginPath(); c.moveTo(box.x, Y(o.zero)); c.lineTo(box.x + box.w, Y(o.zero));
    c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }
  if (o.fill) {
    c.fillStyle = o.fill;
    c.beginPath(); c.moveTo(X(0), Y(o.zero == null ? lo : o.zero));
    for (i = 0; i < n; i++) c.lineTo(X(i), Y(y[i]));
    c.lineTo(X(n - 1), Y(o.zero == null ? lo : o.zero));
    c.closePath(); c.fill();
  }
  c.strokeStyle = o.color || K.INK; c.lineWidth = 2.2; c.lineJoin = 'round';
  c.beginPath();
  for (i = 0; i < n; i++) (i ? c.lineTo : c.moveTo).call(c, X(i), Y(y[i]));
  c.stroke();
  /* the playhead */
  c.strokeStyle = K.ACC; c.lineWidth = 1.6; c.globalAlpha = .75;
  c.beginPath(); c.moveTo(X(f), box.y); c.lineTo(X(f), box.y + box.h); c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = o.color || K.INK;
  c.beginPath(); c.arc(X(f), Y(y[f]), 4, 0, 7); c.fill();
  c.restore();
  /* a plot with no scale on it is a picture, not a measurement */
  label(c, minus(fmt(hi, o.dp == null ? 2 : o.dp)), box.x - 6, box.y + 7,
        { align: 'right', size: 11.5, color: K.MUT, weight: 600 });
  label(c, minus(fmt(lo, o.dp == null ? 2 : o.dp)), box.x - 6,
        box.y + box.h - 7,
        { align: 'right', size: 11.5, color: K.MUT, weight: 600 });
  if (o.time || o.xlab) {
    var xl = o.xlab || ['0 s', fmt(t[t.length - 1], 2) + ' s'];
    label(c, xl[0], box.x, box.y + box.h + 12,
          { align: 'left', size: 11.5, color: K.MUT, weight: 600 });
    label(c, xl[1], box.x + box.w, box.y + box.h + 12,
          { align: 'right', size: 11.5, color: K.MUT, weight: 600 });
  }
  label(c, o.title, box.x, box.y - 9, { align: 'left', size: o.size || 13,
                                        color: K.MUT, weight: 700 });
  label(c, minus(fmt(y[f], o.dp == null ? 2 : o.dp)) + (o.unit || ''),
        box.x + box.w, box.y - 9,
        { align: 'right', size: o.size || 13, color: o.color || K.INK,
          weight: 750 });
}

/* the play, scrub and phase controls, which are the same on both slides.
   The jump plays by itself while its slide is showing and loops until
   somebody stops it: with Pause, by choosing a phase, or by taking hold of
   the frame slider.  Play starts the loop again.  Only a real press counts
   (isTrusted), because fit.js works every control once to measure the figure. */
function jumpControls(u, J, state, redraw) {
  var ph = jumpPhases(J);
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var still = calm || /print-pdf/i.test(location.search), watch = 0;
  state.held = false;
  function pause() {
    state.playing = false; cancelAnimationFrame(state.raf);
    if (state.play) state.play.innerHTML = '▶ Play';
  }
  function go() {
    if (state.playing) return;
    if (state.f >= J.n - 1) state.f = 0;
    state.playing = true; state.last = 0; state.endAt = 0;
    state.play.innerHTML = '⏸ Pause';
    state.raf = requestAnimationFrame(state.step);
  }
  state.begin = function () {
    if (still) return;
    clearInterval(watch);
    watch = setInterval(function () { if (!state.held) go(); }, 500);
    if (!state.held) go();
  };
  state.end = function () { clearInterval(watch); watch = 0; pause(); };
  /* the phase button that is lit is the phase the figure is in */
  function follow() {
    var f = state.f, on = f < J.onset ? 0 : f <= ph[1][1] ? 1 : f < J.takeoff ? 2
                        : f < J.takeoff + 4 ? 3 : f < J.land ? 4 : 5;
    Array.prototype.forEach.call(r1.querySelectorAll('.icalc-chip'), function (b, i) {
      b.classList.toggle('on', i === on);
    });
  }
  var r1 = ctlRow(u.ctl);
  keepOut(chips(r1, ph.map(function (p) { return [String(p[1]), p[0]]; }),
                '0', function (k) {
                  state.f = +k; pause();
                  state.sl.set(state.f); redraw();
                }));
  var r2 = ctlRow(u.ctl);
  state.sl = slider(r2, 'frame', 0, J.n - 1, 1, 0,
                    function (v) {
                      return fmt(v / J.rate, 2) + ' s';
                    },
                    function (v) { state.f = Math.round(v); redraw(); follow(); });
  state.play = playBtn(r2, '▶ Play');
  state.play.addEventListener('click', function (e) {
    if (state.playing) pause(); else go();
    if (e.isTrusted) state.held = !state.playing;
  });
  r1.addEventListener('click', function (e) {
    if (e.isTrusted && e.target.closest('button')) state.held = true;
  });
  ['pointerdown', 'keydown'].forEach(function (k) {
    state.sl.input.addEventListener(k, function (e) {
      if (e.isTrusted && e.key !== 'Tab') { state.held = true; pause(); }
    });
  });
  state.step = function (t) {
    if (!state.playing) return;
    if (!state.last || t - state.last > 1000 / 22) {
      state.last = t || 0;
      if (state.f >= J.n - 1) {
        /* a breath at the end, so the landing is seen before it starts over */
        if (!state.endAt) state.endAt = t;
        if (t - state.endAt < 900) { state.raf = requestAnimationFrame(state.step); return; }
        state.endAt = 0; state.f = -1;
      }
      state.f++;
      state.sl.quiet(state.f); redraw(); follow();
    }
    state.raf = requestAnimationFrame(state.step);
  };
}

/* fit.js zooms the whole slide body AFTER the widgets have drawn, and
   inside a zoomed element clientWidth is reported in the zoomed element's
   own units -- so the stage is 1280 units wide when the widget first draws
   and 1721 a moment later.  Drawing once left a canvas two thirds of the
   width it was given, which is why the plots ran off the right of it.  So
   redraw whenever the box actually changes width. */
function jumpWatch(u, draw) {
  var was = 0;
  function check() {
    var w = u.stage.clientWidth || 0;
    if (Math.abs(w - was) > 1) { was = w; draw(); }
  }
  if (window.ResizeObserver) new ResizeObserver(check).observe(u.stage);
  window.addEventListener('resize', check);
  [60, 180, 420, 900].forEach(function (ms) { setTimeout(check, ms); });
}

function jumpStage(u, port) {
  var cv = u.cv, ctx = cv.getContext('2d');
  u.stage.innerHTML = '';
  u.stage.appendChild(cv);
  return function () {
    var dpr = window.devicePixelRatio || 1;
    /* capped on a phone: fit.js widens a shrunk body, and a canvas whose
       height follows its width would otherwise grow with every shrink */
    var CW = Math.min(u.stage.clientWidth || 640, port ? 680 : 1e5);
    /* On a phone, draw into a narrow coordinate box and stretch it to the
       column, the same trick Axes uses: the labels, ticks and line widths are
       in drawing units, so they come out about 1.7 times larger and can be
       read at arm's length. */
    /* a wide screen gets the same treatment, gently: labels a quarter larger */
    var W = port ? 400 : Math.round(CW / 1.25), k = CW / W;
    var H = port ? Math.round(W * 1.02)
                 : Math.max(240, Math.min(262, Math.round(W * 0.27)));
    cv.width = Math.round(CW * dpr); cv.height = Math.round(H * k * dpr);
    cv.style.width = CW + 'px'; cv.style.height = Math.round(H * k) + 'px';
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    return { c: ctx, W: W, H: H };
  };
}

/* On a wide screen the figure stands to the left of the traces; on a phone
   it stands above them.  The traces are not decoration -- the point of both
   slides is reading a number off one while the figure is at that instant --
   so the phone keeps them and loses figure size instead. */
function jumpLayout(S, port, nplots) {
  var W = S.W, H = S.H;
  if (!port) {
    var figW = Math.min(440, W * 0.30);
    var TOP = 24, GAP = 32, BOT = 24;
    /* nplots is 2 on the kinetics slide, which is also the one that hangs
       force labels off the figure, so it gets a little more room to the
       right of the body */
    return { fig: { x: 0, y: 0, w: figW, h: H - 16,
                    anchor: nplots === 2 ? 0.34 : 0.5 },
             px: figW + 72, pw: W - figW - 72 - 58, top: TOP, gap: GAP,
             ph: Math.round((H - TOP - BOT - (nplots - 1) * GAP) / nplots),
             foot: H - 7, footAlign: 'left', footX: 4, size: 13,
             lx: figW - 6 };
  }
  var figH = Math.round(H * 0.38);
  var TOPp = figH + 30, GAPp = 34, BOTp = 30;
  return { fig: { x: 0, y: 0, w: W, h: figH,
                  anchor: nplots === 2 ? 0.34 : 0.5 },
           px: 74, pw: W - 74 - 20, top: TOPp, gap: GAPp,
           ph: Math.round((H - TOPp - BOTp - (nplots - 1) * GAPp) / nplots),
           foot: H - 8, footAlign: 'center', footX: W / 2, size: 13,
           lx: Math.round(W * 0.62) };
}


/* ====================================================================== */
/* 10.  KINEMATICS — source slide 7                                          */
/* ====================================================================== */
D.register('jumpkin', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  var J = DA && DA.jump;
  if (!J) return;
  var CM = jumpCom(J), dt = 1 / J.rate;
  var st = { f: 0, playing: false, raf: 0, last: 0 };
  var size = jumpStage(u, port);

  function draw() {
    var S = size(), c = S.c, W = S.W, H = S.H, K = C(), i;
    var L = jumpLayout(S, port, 3), figW = L.fig.w;
    var V = jumpView(J, L.fig.x, L.fig.y, figW, L.fig.h, L.fig.anchor);
    jumpFloor(c, V, L.fig.x, figW);

    /* where the centre of mass has been, and where it still has to go */
    function cx(i) { return V.X(CM.mm(0, i)); }
    function cy(i) { return V.Y(CM.mm(1, i)); }
    c.save();
    c.strokeStyle = K.ACC; c.globalAlpha = .22; c.lineWidth = 2;
    c.beginPath();
    for (i = 0; i < J.n; i++) (i ? c.lineTo : c.moveTo).call(c, cx(i), cy(i));
    c.stroke();
    c.globalAlpha = 1; c.lineWidth = 3;
    c.beginPath();
    for (i = 0; i <= st.f; i++) (i ? c.lineTo : c.moveTo).call(c, cx(i), cy(i));
    c.stroke();
    c.restore();

    jumpBody(c, J, V, st.f, { color: K.INK, width: port ? 3.6 : 3.2 });
    c.save();
    c.fillStyle = K.ACC;
    c.beginPath(); c.arc(cx(st.f), cy(st.f), 6, 0, 7); c.fill();
    c.restore();
    label(c, 'centre of mass', cx(st.f) + 11, cy(st.f) - 13,
          { align: 'left', size: port ? 12 : 13, color: K.ACC, weight: 700,
            plate: true });

    /* the velocity it has at this instant, drawn on the figure */
    var v = CM.v[st.f];
    if (Math.abs(v) > 0.12) {
      arrow(c, cx(st.f), cy(st.f), cx(st.f), cy(st.f) - v * 34,
            { color: K.BLUE, width: 3, head: 10 });
    }

    var t = [];
    for (i = 0; i < J.n; i++) t.push(i * dt);
    var row = function (k) { return L.top + k * (L.ph + L.gap); };
    jumpPlot(c, { x: L.px, y: row(0), w: L.pw, h: L.ph }, t, CM.h, st.f,
             { title: port ? 'height of the centre of mass'
                           : 'height of the centre of mass',
               unit: ' m', color: K.ACC, lo: 0.6, hi: 1.5, size: L.size });
    jumpPlot(c, { x: L.px, y: row(1), w: L.pw, h: L.ph }, t, CM.v, st.f,
             { title: 'its vertical velocity', unit: ' m/s', color: K.BLUE,
               lo: -3.6, hi: 3.2, zero: 0, size: L.size });
    jumpPlot(c, { x: L.px, y: row(2), w: L.pw, h: L.ph }, t, CM.a, st.f,
             { title: 'its vertical acceleration', unit: ' m/s²',
               color: K.GRN, lo: -14, hi: 22, zero: 0, dp: 1, time: true,
               size: L.size });
    label(c, 'markers only — not one force on this slide', L.footX, L.foot,
          { align: L.footAlign, size: port ? 11 : 12, color: K.MUT,
            weight: 600 });
  }

  jumpControls(u, J, st, function () { draw(); say(); });
  var rd = readout(u.ctl), LOW = jumpPhases(J)[1][1];
  function say() {
    var f = st.f, K = C();
    var v = CM.v[f], a = CM.a[f];
    var what = f >= J.land ? 'landing'
             : f >= J.takeoff ? 'in the air'
             : f < J.onset ? 'standing still'
             : v < -0.15 ? 'the countermovement — going down'
             : v < 0.15 && a > 2
               ? 'the bottom of the dip — stopped, and already being '
                 + 'accelerated upward'
             : f < LOW ? 'the countermovement — going down'
             : 'the push — going up, still on the floor';
    rd.innerHTML = '<strong>' + fmt(f / J.rate, 2) + ' s</strong> — ' + what
      + '. Height <strong>' + fmt(CM.h[f], 2) + ' m</strong>, velocity <strong>'
      + minus(fmt(CM.v[f], 2)) + ' m/s</strong>, acceleration <strong>'
      + minus(fmt(CM.a[f], 1)) + ' m/s²</strong>. '
      + 'Every one of those came from the markers.';
  }

  jumpWatch(u, function () { draw(); });
  draw(); say();
  if (window.Reveal && Reveal.isReady && Reveal.isReady()
      && Reveal.getCurrentSlide() && Reveal.getCurrentSlide().contains(node)) st.begin();
  else if (window.Reveal) Reveal.on('ready', function () {
    if (Reveal.getCurrentSlide() && Reveal.getCurrentSlide().contains(node)) st.begin();
  });
  node._stop = st.end; node._start = st.begin;
});


/* ====================================================================== */
/* 11.  KINETICS — source slide 8                                            */
/* ====================================================================== */
D.register('jumpkic', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  var J = DA && DA.jump;
  if (!J) return;
  var CM = jumpCom(J), dt = 1 / J.rate, g = 9.81;
  var bw = [], i;
  for (i = 0; i < J.n; i++) bw.push(J.grf.tot[i] / J.bw);
  var st = { f: 0, playing: false, raf: 0, last: 0 };
  var size = jumpStage(u, port);

  /* the impulse the floor has delivered over and above holding the jumper up --
     the thing that becomes the take-off velocity */
  var imp = [0];
  for (i = 1; i < J.n; i++)
    imp.push(imp[i - 1]
             + ((J.grf.tot[i] + J.grf.tot[i - 1]) / 2 - J.bw) * dt);

  function draw() {
    var S = size(), c = S.c, W = S.W, H = S.H, K = C();
    var L = jumpLayout(S, port, 2), figW = L.fig.w;
    var V = jumpView(J, L.fig.x, L.fig.y, figW, L.fig.h, L.fig.anchor);
    jumpFloor(c, V, L.fig.x, figW);
    jumpBody(c, J, V, st.f, { color: K.INK, width: port ? 3.6 : 3.2 });

    var cxp = V.X(CM.mm(0, st.f)), cyp = V.Y(CM.mm(1, st.f));
    /* 3.4 body weights is a little over the biggest force in the trial, so
       the longest arrow of the jump just fits the figure */
    var FSC = (L.fig.h - 36) / (3.4 * J.bw);

    /* body weight: always there, always the same, and always at the centre
       of mass, which is why it is drawn from the dot and not from the feet */
    arrow(c, cxp, cyp, cxp, cyp + J.bw * FSC,
          { color: K.MUT, width: 3, head: 10 });
    label(c, 'weight', cxp - 12, cyp + J.bw * FSC * 0.42,
          { align: 'right', size: port ? 12 : 13, color: K.MUT, weight: 700,
            plate: true });
    label(c, fmt(J.bw, 0) + ' N', cxp - 12, cyp + J.bw * FSC * 0.42 + 17,
          { align: 'right', size: port ? 12 : 13, color: K.MUT, weight: 700,
            plate: true });

    /* what the floor pushes back with, from the place it pushes from */
    var F = J.grf.tot[st.f], fx = 2 * J.grf.fx[st.f];
    var lx = L.fig.x + L.lx;
    if (F > 8) {
      var ox = V.X(J.grf.cx[st.f]), oy = V.floorY;
      var ty = oy - F * FSC;
      arrow(c, ox, oy, ox + fx * FSC, ty,
            { color: K.BLUE, width: 4, head: 12 });
      c.save(); c.fillStyle = K.BLUE;
      c.beginPath(); c.arc(ox, oy, 4.5, 0, 7); c.fill(); c.restore();
      label(c, 'ground reaction', lx, Math.max(13, ty - 4),
            { align: 'right', size: port ? 12 : 13, color: K.BLUE,
              weight: 700, plate: true });
      label(c, fmt(F, 0) + ' N  ·  ' + fmt(F / J.bw, 2) + ' BW',
            lx, Math.max(31, ty + 15),
            { align: 'right', size: port ? 12 : 14, color: K.BLUE,
              weight: 750, plate: true });
    } else {
      label(c, 'nothing is touching the floor',
            L.fig.x + figW / 2, V.floorY - 16,
            { size: port ? 12 : 13, color: K.MUT, weight: 650, plate: true });
    }
    c.save(); c.fillStyle = K.ACC;
    c.beginPath(); c.arc(cxp, cyp, 5, 0, 7); c.fill(); c.restore();

    var t = [];
    for (i = 0; i < J.n; i++) t.push(i * dt);
    jumpPlot(c, { x: L.px, y: L.top, w: L.pw, h: L.ph }, t, bw, st.f,
             { title: 'ground reaction force, in body weights', unit: ' BW',
               color: K.BLUE, lo: 0, hi: 3.4, zero: 1, fill: K.FILL,
               size: L.size });
    jumpPlot(c, { x: L.px, y: L.top + L.ph + L.gap, w: L.pw, h: L.ph },
             t, CM.a, st.f,
             { title: 'and the acceleration it produced', unit: ' m/s²',
               color: K.GRN, lo: -14, hi: 22, zero: 0, dp: 1, time: true,
               size: L.size });
    label(c, port ? 'above the dashed line it is speeding up'
                  : 'above the dashed line the body is speeding up, below it, slowing '
                    + 'down',
          L.footX, L.foot,
          { align: L.footAlign, size: port ? 11 : 12, color: K.MUT,
            weight: 600 });
  }

  jumpControls(u, J, st, function () { draw(); say(); });
  var rd = readout(u.ctl);
  function say() {
    var f = st.f, F = J.grf.tot[f], net = F - J.bw;
    var what = F < 8 ? 'nothing but gravity'
             : F < J.bw ? 'less than body weight, so the body is accelerating downward'
             : 'more than body weight, so the body is accelerating upward';
    rd.innerHTML = '<strong>' + fmt(f / J.rate, 2) + ' s</strong> — the floor '
      + 'pushes with <strong>' + fmt(F, 0) + ' N</strong> ('
      + fmt(F / J.bw, 2) + ' body weights) against a body weight of <strong>'
      + fmt(J.bw, 0) + ' N</strong>: ' + what + '. Net <strong>'
      + minus(fmt(net, 0)) + ' N</strong> on <strong>' + fmt(J.mass, 1)
      + ' kg</strong> is <strong>' + minus(fmt(net / J.mass, 1))
      + ' m/s²</strong>, and the markers measured <strong>'
      + minus(fmt(CM.a[f], 1)) + ' m/s²</strong>.';
  }

  jumpWatch(u, function () { draw(); });
  draw(); say();
  if (window.Reveal && Reveal.isReady && Reveal.isReady()
      && Reveal.getCurrentSlide() && Reveal.getCurrentSlide().contains(node)) st.begin();
  else if (window.Reveal) Reveal.on('ready', function () {
    if (Reveal.getCurrentSlide() && Reveal.getCurrentSlide().contains(node)) st.begin();
  });
  node._stop = st.end; node._start = st.begin;
});
/* ======================================================================
   12.  WHAT BIOMECHANICS IS — one stride, both kinds of force

   Marc: "on slide 4 instead of the image can you have a constant playing
   motion cap and forces of a person walking", and then: "have the
   animation on the right side of the page (larger) and with graphs of
   internal and external force."

   One measured stride plays on a loop, and beside it are the two things
   the definition names, as they change through the stride:

     EXTERNAL, and measured.  The ground reaction under the right foot,
     drawn from the centre of pressure the plate reported, at the newtons
     the plate reported.  Nothing here is modelled.

     INTERNAL, and not measured.  The plantarflexor moment the ankle must
     be producing to hold that force at that distance — (COP − ankle) × F,
     computed on every frame rather than stored — and the Achilles force
     that implies on a 50 mm moment arm.  No instrument in the room
     measured it, and that is the point of the slide.

   The two graphs share ONE newton scale on purpose.  The internal force
   runs at more than twice the external one at push-off, and a room sees
   that from across the room only if the two curves are drawn to the same
   axis.  Body weight is marked on both for the same reason.

   The Achilles curve is clamped at zero: a tendon pulls and cannot push,
   so early in stance, when the moment at the ankle is a dorsiflexor one,
   the plantarflexors are simply not the muscles doing the work.

   The figure walks on the spot: the pelvis is subtracted so one stride can
   loop without the body jumping back across the floor, and the ground
   ticks scroll underneath at the speed the body would have been moving.
   ====================================================================== */
D.register('walkloop', function (node) {
  var port = D.portrait();
  var u = build(node, {});
  var B = DA && DA.body;
  if (!B || !B.G) return;

  var NJ = B.j.length, IX = {};
  B.j.forEach(function (n, i) { IX[n] = i; });
  var ACHILLES = 0.05;                       /* metres, assumed */
  var BW = B.mass * 9.81;

  /* ------------------------------------------------- reading the stride */
  function at(name, f) {
    var i = (f * NJ + IX[name]) * 3;
    return [B.P[i] / 1000, B.P[i + 1] / 1000, B.P[i + 2] / 1000];
  }
  function grf(f) {
    var i = f * 6;
    return { F: [B.G[i], B.G[i + 1], B.G[i + 2]],
             C: [B.G[i + 3] / 1000, B.G[i + 4] / 1000, B.G[i + 5] / 1000],
             on: B.G[i + 2] > 25 };
  }
  /* the moment the plantarflexors must be making, from the measured force
     and the measured ankle: M = (COP - ankle) x F, sagittal component */
  function ankleM(f) {
    var g = grf(f);
    if (!g.on) return 0;
    var a = at('ankR', f);
    return -((g.C[2] - a[2]) * g.F[0] - (g.C[0] - a[0]) * g.F[2]);
  }

  /* the two curves, one value a frame */
  var EXT = [], INT = [], PCT = [], f, i;
  for (f = 0; f < B.n; f++) {
    EXT.push(grf(f).on ? grf(f).F[2] : 0);
    INT.push(Math.max(0, ankleM(f)) / ACHILLES);
    PCT.push(100 * f / (B.n - 1));
  }
  var TOP = Math.max(Math.max.apply(null, EXT), Math.max.apply(null, INT));
  var SCALE = Math.ceil(TOP * 1.08 / 250) * 250;      /* one axis for both */

  var span = (function () {
    var hi = -1e9, ff, k;
    for (ff = 0; ff < B.n; ff++)
      for (k = 0; k < NJ; k++) {
        var p = at(B.j[k], ff);
        if (p[2] > hi) hi = p[2];
      }
    return { hi: hi };
  })();

  /* ------------------------------------------------------------ the loop */
  f = 0;
  var t0 = 0, raf = 0, live = true;
  var PERIOD = (B.stride || 1.11) * 1000;

  var cv = u.cv, ctx = cv.getContext('2d');
  u.stage.innerHTML = '';
  u.stage.appendChild(cv);

  function draw() {
    var dpr = window.devicePixelRatio || 1;
    var CW = Math.min(u.stage.clientWidth || 640, port ? 680 : 1e5);
    /* phone: a narrow drawing box stretched to the column, so the labels
       come out readable (see jumpStage) */
    var W = port ? 400 : CW, k = CW / W;
    var H = port ? Math.round(W * 1.18)
                 : Math.max(340, Math.min(520, Math.round(W * 0.69)));
    cv.width = Math.round(CW * dpr); cv.height = Math.round(H * k * dpr);
    cv.style.width = CW + 'px'; cv.style.height = Math.round(H * k) + 'px';
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var c = ctx, K = C();

    /* on a wide box the figure stands on the left and the graphs fill the
       right; on a phone the figure goes on top and the graphs below it */
    var fig = port ? { x: 0, y: 0, w: W, h: Math.round(H * 0.46) }
                   : { x: 0, y: 0, w: Math.round(W * 0.37), h: H - 8 };
    var floorY = fig.y + fig.h - 34;
    var k = Math.min((floorY - fig.y - 30) / (span.hi + 0.05),
                     fig.w / 1.25);
    var px0 = at('pelvis', f)[0];
    var cx = fig.x + fig.w * 0.5;
    function X(x) { return cx + (x - px0) * k; }
    function Y(z) { return floorY - z * k; }

    /* the ground, with ticks that travel at the walking speed, so that a
       figure walking on the spot still reads as going somewhere */
    c.save();
    c.strokeStyle = K.MUT; c.globalAlpha = .5; c.lineWidth = 2;
    c.beginPath(); c.moveTo(fig.x + 4, floorY);
    c.lineTo(fig.x + fig.w - 4, floorY); c.stroke();
    c.globalAlpha = .28; c.lineWidth = 1.5;
    var step = 0.25;
    var phase = ((-px0 / step) % 1 + 1) % 1;
    for (i = -2; i < fig.w / (step * k) + 2; i++) {
      var tx = fig.x + (i + phase) * step * k;
      if (tx < fig.x + 4 || tx > fig.x + fig.w - 4) continue;
      c.beginPath(); c.moveTo(tx, floorY); c.lineTo(tx, floorY + 9); c.stroke();
    }
    c.restore();

    /* the body: near side solid, far side faint */
    c.save();
    c.lineCap = 'round';
    for (i = 0; i < B.links.length; i++) {
      var L = B.links[i], a = at(L[0], f), b = at(L[1], f);
      var far = L[2] === 'l';
      c.strokeStyle = K.INK;
      c.globalAlpha = far ? 0.3 : 1;
      c.lineWidth = far ? 3.4 : (port ? 5 : 5.2);
      c.beginPath(); c.moveTo(X(a[0]), Y(a[2])); c.lineTo(X(b[0]), Y(b[2]));
      c.stroke();
    }
    c.globalAlpha = 1;
    var hd = at('head', f), nk = at('neck', f);
    var r = Math.max(6, Math.abs(Y(hd[2]) - Y(nk[2])) * 0.5);
    c.fillStyle = K.INK;
    c.beginPath(); c.arc(X(hd[0]), Y(hd[2]), r, 0, 7); c.fill();
    c.restore();

    /* ---- EXTERNAL: what the plate measured */
    var g = grf(f), M = ankleM(f);
    var FSC = (floorY - fig.y - 24) / SCALE;
    if (g.on) {
      var ox = X(g.C[0]), oy = Y(0);
      arrow(c, ox, oy, ox + g.F[0] * FSC, oy - g.F[2] * FSC,
            { color: K.BLUE, width: port ? 4.5 : 5, head: 13 });
      c.save(); c.fillStyle = K.BLUE;
      c.beginPath(); c.arc(ox, oy, 5, 0, 7); c.fill(); c.restore();
    }

    /* ---- INTERNAL: what nothing measured.  A line of action up the back
       of the shank from the heel, drawn at a thickness that follows it. */
    if (g.on && M > 4) {
      var ank = at('ankR', f), kne = at('kneeR', f), hee = at('heelR', f);
      var ux = kne[0] - ank[0], uz = kne[2] - ank[2];
      var nn = Math.hypot(ux, uz) || 1;
      var top = [hee[0] + ux / nn * 0.30, hee[2] + uz / nn * 0.30];
      c.save();
      c.strokeStyle = K.ACC; c.lineCap = 'round';
      c.lineWidth = 2 + 8 * Math.min(1, INT[f] / SCALE);
      c.globalAlpha = .9;
      c.beginPath(); c.moveTo(X(hee[0]), Y(hee[2]));
      c.lineTo(X(top[0]), Y(top[1])); c.stroke();
      c.restore();
      arrow(c, X(hee[0]), Y(hee[2]), X(top[0]), Y(top[1]),
            { color: K.ACC, width: 2, head: 12 });
    }

    /* ---- the two graphs, on one newton scale */
    var gx, gy, gw, gh, gap = port ? 46 : 54;
    if (port) {
      gx = 64; gw = W - gx - 16;
      gy = fig.y + fig.h + 34;
      gh = Math.round((H - gy - 34 - gap) / 2);
    } else {
      gx = fig.x + fig.w + 58; gw = W - gx - 10;
      gy = 34;
      gh = Math.round((H - gy - 34 - gap) / 2);
    }
    var sz = port ? 12.5 : 13.5;
    jumpPlot(c, { x: gx, y: gy, w: gw, h: gh }, PCT, EXT, f,
             { title: 'external · ground reaction, measured',
               unit: ' N', color: K.BLUE, lo: 0, hi: SCALE, zero: BW,
               dp: 0, size: sz });
    jumpPlot(c, { x: gx, y: gy + gh + gap, w: gw, h: gh }, PCT, INT, f,
             { title: 'internal · Achilles, computed',
               unit: ' N', color: K.ACC, lo: 0, hi: SCALE, zero: BW,
               dp: 0, size: sz, xlab: ['0', '100% of the stride'] });

    /* what the dashed line is, said once */
    label(c, 'body weight', gx + gw - 4, gy + gh * (1 - BW / SCALE) - 9,
          { align: 'right', size: port ? 11 : 12.5, color: K.MUT,
            weight: 650, plate: true });
  }

  /* --------------------------------------------------------------- play */
  function tick(t) {
    if (!live) return;
    if (!t0) t0 = t;
    var p = (((t - t0) / PERIOD) % 1 + 1) % 1;
    var nf = Math.min(B.n - 1, Math.floor(p * B.n));
    if (nf !== f) { f = nf; draw(); }
    raf = requestAnimationFrame(tick);
  }

  var was = 0;
  function check() {
    var w = u.stage.clientWidth || 0;
    if (Math.abs(w - was) > 1) { was = w; draw(); }
  }
  if (window.ResizeObserver) new ResizeObserver(check).observe(u.stage);
  window.addEventListener('resize', check);
  [60, 180, 420, 900].forEach(function (ms) { setTimeout(check, ms); });

  draw();
  raf = requestAnimationFrame(tick);
  return { stop: function () { live = false; cancelAnimationFrame(raf); },
           start: function () {
             if (live) return;
             live = true; t0 = 0; raf = requestAnimationFrame(tick);
           } };
});

window.IA = { triFromSSS: triFromSSS, triFromSAS: triFromSAS,
              triFromAAS: triFromAAS, triRight: triRight, triPoints: triPoints,
              expoCheck: expoCheck, eqSolve: eqSolve,
              bodyAt: bodyAt, bodyOrigin: bodyOrigin, proj: proj,
              planeQuad: planeQuad, RAD: RAD, DEG: DEG };
D.boot();
})();

/* ======================================================================
   The running skeleton on slide 5 is a CSS sprite; a click pauses it and
   plays it again.  It runs only while its slide is showing.
   ====================================================================== */
(function () {
  function sync() {
    var cur = window.Reveal && Reveal.getCurrentSlide();
    Array.prototype.forEach.call(document.querySelectorAll('.runsprite'), function (r) {
      if (!r._wired) {
        r._wired = true;
        r.addEventListener('click', function () { r.classList.toggle('paused'); r._user = r.classList.contains('paused'); });
        r.addEventListener('keydown', function (e) {
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); r.click(); }
        });
      }
      var here = cur && cur.contains(r);
      r.classList.toggle('paused', !here || !!r._user);
    });
  }
  if (window.Reveal) {
    if (Reveal.isReady && Reveal.isReady()) sync(); else Reveal.on('ready', sync);
    Reveal.on('slidechanged', sync);
  }
})();
