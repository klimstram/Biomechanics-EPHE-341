/* ============================================================
   EPHE 341 — Forces
   Interactive figures. Needs deck-core.js. No other dependencies.

   Everything here is drawn on a canvas through DECK's Axes helper, which
   means one coordinate system for the physics and one for the picture. Where
   a figure is a diagram rather than a graph (the incline, the vector anatomy)
   the Axes box is used only as a pixel canvas and the drawing is done in
   canvas coordinates, with `fluid: false` so a portrait phone does not
   stretch it.
   ============================================================ */
(function () {
'use strict';

var D = window.DECK;
var Axes = D.Axes, el = D.el, slider = D.slider, playBtn = D.playBtn,
    readout = D.readout, build = D.build, axisTicks = D.axisTicks;
function C() { return D.colors(); }
var G = 9.81;

/* ---------------- small shared UI ---------------- */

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
  var row = el('div', 'icalc-chips');
  var btns = [];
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
  return { row: row, btns: btns,
           light: function (k) {
             btns.forEach(function (b, i) { b.classList.toggle('on', items[i][0] === k); });
           } };
}

function ctlRow(host) { var r = el('div', 'ictl-row'); host.appendChild(r); return r; }

/* ---------------- drawing helpers (canvas pixels) ---------------- */

/* An arrow from (x1,y1) to (x2,y2). Everything in this lecture is a vector,
   so this is the single most used function in the file. */
function arrow(c, x1, y1, x2, y2, o) {
  o = o || {};
  var col = o.color || '#888', w = o.width || 3, head = o.head || (7 + w * 1.6);
  var dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  if (L < 0.5) return;
  var ux = dx / L, uy = dy / L;
  var bx = x2 - ux * head, by = y2 - uy * head;
  c.save();
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round';
  if (o.dash) c.setLineDash(o.dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(bx, by); c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(x2, y2);
  c.lineTo(bx - uy * head * 0.42, by + ux * head * 0.42);
  c.lineTo(bx + uy * head * 0.42, by - ux * head * 0.42);
  c.closePath(); c.fill();
  c.restore();
}

/* A dashed line right across the canvas through (x,y) at an angle — the line
   of action of a force, and the axes of a tilted coordinate system. */
function ray(c, x, y, ang, len, col, dash) {
  c.save();
  c.strokeStyle = col; c.lineWidth = 1.2; c.setLineDash(dash || [6, 5]);
  c.beginPath();
  c.moveTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len);
  c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
  c.stroke(); c.restore();
}

function label(c, s, x, y, o) {
  o = o || {};
  c.save();
  c.font = (o.weight || '700') + ' ' + (o.size || 14) + 'px ui-sans-serif,system-ui,sans-serif';
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  if (o.plate) {
    var w = c.measureText(s).width, pad = 4;
    var ox = o.align === 'right' ? -w - pad : (o.align === 'center' ? -w / 2 - pad : -pad);
    c.fillStyle = C().PLATE; c.globalAlpha = 0.86;
    c.fillRect(x + ox, y - (o.size || 14) * 0.72, w + pad * 2, (o.size || 14) * 1.44);
    c.globalAlpha = 1;
  }
  c.fillStyle = o.color || C().INK;
  c.fillText(s, x, y);
  c.restore();
}

/* An angle arc between two directions, with the angle written on it. */
function arc(c, x, y, r, a1, a2, col, txt) {
  c.save();
  c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash([3, 3]);
  c.beginPath(); c.arc(x, y, r, Math.min(a1, a2), Math.max(a1, a2)); c.stroke();
  c.restore();
  if (txt) {
    var am = (a1 + a2) / 2;
    label(c, txt, x + Math.cos(am) * (r + 15), y + Math.sin(am) * (r + 15),
          { color: col, size: 13, align: 'center', plate: true });
  }
}

function fmt(v, n) { return (Math.round(v * Math.pow(10, n || 1)) / Math.pow(10, n || 1)).toFixed(n == null ? 1 : n); }
function minus(s) { return String(s).replace(/-/g, '−'); }

/* a drawing (not a graph): canvas pixels, stretched to the column on a phone */
function board(node, w, h, pw, ph) {
  var u = build(node), port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? pw : w, h: port ? ph : h, padl: 0, padr: 0, padt: 0, padb: 0,
                            xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  if (port) u.cv.style.maxWidth = '680px';
  return { u: u, ax: ax, port: port, out: readout(u.ctl), ctl: u.ctl };
}
function light() { return document.documentElement.getAttribute('data-theme') === 'light'; }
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
function pmin(s) { return minus(s); }


/* ============================================================
   1. ANATOMY OF A FORCE VECTOR
   Magnitude, direction, line of action, point of application — the four
   things the slide lists, each one attached to the thing on screen that
   actually shows it.
   ============================================================ */
D.register('vector', function (node, d) {
  var b = board(node, 580, 400, 430, 400), ax = b.ax, out = b.out;
  var mag = 600, ang = 35, ap = 'centre', MAXF = 1000;

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, port = b.port;
    ax.clear();
    var ox = W * 0.27, oy = H * 0.68, R = port ? 42 : 54;
    var g = c.createRadialGradient(ox - R * .35, oy - R * .4, R * .15, ox, oy, R);
    g.addColorStop(0, light() ? '#ffffff' : '#93a8c4'); g.addColorStop(1, light() ? '#b9c8da' : '#4c607d');
    c.fillStyle = g; c.strokeStyle = K.BLUE; c.lineWidth = 2; c.beginPath(); c.arc(ox, oy, R, 0, 7); c.fill(); c.stroke();
    var pa = ap === 'centre' ? [ox, oy] : ap === 'top' ? [ox + R * .62, oy - R * .78] : [ox + R, oy];
    var th = -ang * Math.PI / 180, len = 90 + (mag / MAXF) * (port ? 130 : 210);
    var ux = Math.cos(th), uy = Math.sin(th), tx = pa[0] + ux * len, ty = pa[1] + uy * len;
    ray(c, pa[0], pa[1], th, 700, K.MUT, [7, 6]);
    c.strokeStyle = K.SOFT; c.lineWidth = 1.6; c.beginPath(); c.moveTo(pa[0], pa[1]); c.lineTo(W - 34, pa[1]); c.stroke();
    label(c, 'x', W - 20, pa[1], { color: K.MUT, size: 17 });
    arc(c, pa[0], pa[1], 88, th, 0, K.ORG, '');
    var am = th / 2; label(c, 'direction ' + fmt(ang, 0) + '°', pa[0] + Math.cos(am) * 100, pa[1] + (ang < 24 ? 24 : Math.sin(am) * 100), { color: K.ORG, size: 16, plate: true });
    arrow(c, pa[0], pa[1], tx, ty, { color: K.ACC, width: 6 });
    var mx = (tx + pa[0]) / 2 + uy * 24, my = (ty + pa[1]) / 2 - ux * 24;
    label(c, 'magnitude ' + fmt(mag, 0) + ' N', mx, my, { color: K.ACC, size: 17, align: ang > 90 ? 'left' : 'right', plate: true });
    label(c, 'line of action', Math.min(W - 100, tx + ux * 40 + (ang > 90 ? -10 : 14)), ang < 15 ? pa[1] - 24 - 40 * Math.sin(-th) : Math.max(16, ty + uy * 40 + 14), { color: K.MUT, size: 15, weight: '600', align: ang > 90 ? 'right' : 'left', plate: true });
    c.fillStyle = K.BLUE; c.strokeStyle = K.PLATE; c.lineWidth = 2.5; c.beginPath(); c.arc(pa[0], pa[1], 7.5, 0, 7); c.fill(); c.stroke();
    label(c, 'point of application', ox, oy + R + 22, { color: K.BLUE, size: 16, align: 'center', plate: true });
    out.innerHTML = '<b class="r">' + fmt(mag, 0) + ' N</b> at <b>' + fmt(ang, 0) + '°</b> from the x axis &nbsp;·&nbsp; ' +
      (ap === 'centre' ? 'through the centre: it pushes the object along' : 'off the centre: it pushes the object along <b>and turns it</b>');
  }
  var s = seg(ctlRow(b.ctl), [['centre', 'at the centre'], ['top', 'at the top edge'], ['side', 'at the side']], ap, function (v) { ap = v; draw(); });
  s.firstChild.setAttribute('data-reset', '1');
  slider(b.ctl, 'Magnitude', 100, MAXF, 10, mag, function (v) { return fmt(v, 0) + ' N'; }, function (v) { mag = v; draw(); });
  slider(b.ctl, 'Direction', 0, 90, 1, ang, function (v) { return fmt(v, 0) + '°'; }, function (v) { ang = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   2. F = ma
   One newton is the force that accelerates one kilogram at one metre per
   second squared. The figure is that sentence with the numbers movable.
   ============================================================ */
D.register('fma', function (node, d) {
  var b = board(node, 1120, 320, 430, 430), ax = b.ax, m = 1, a = 1;
  b.out.parentNode.removeChild(b.out);
  function draw() {
    var c = ax.c, K = C(), W = ax.W, port = b.port, F = m * a;
    ax.clear();
    var fy = port ? 210 : 232, side = 44 + Math.sqrt(m) * (port ? 22 : 30), bx = port ? 175 : 330, by = fy - side / 2, i;
    c.strokeStyle = K.SOFT; c.lineWidth = 2.5; c.beginPath(); c.moveTo(20, fy + 1); c.lineTo(port ? W - 20 : 640, fy + 1); c.stroke();
    for (i = 3; i >= 1; i--) {
      var dx = 0.5 * a * Math.pow(i * 0.34, 2) * (port ? 30 : 70);
      c.globalAlpha = .13 + .1 * (3 - i); c.strokeStyle = K.BLUE; c.lineWidth = 1.6; c.strokeRect(bx + dx - side / 2, by - side / 2, side, side);
    }
    c.globalAlpha = 1;
    c.fillStyle = light() ? '#dbe5f0' : '#2b4263'; c.strokeStyle = K.BLUE; c.lineWidth = 2.4;
    c.fillRect(bx - side / 2, by - side / 2, side, side); c.strokeRect(bx - side / 2, by - side / 2, side, side);
    label(c, fmt(m, 1) + ' kg', bx, by, { color: K.BLUE, size: 18, align: 'center' });
    var L = F < 0.05 ? 0 : 26 + F * (port ? 1.6 : 4);
    if (L) arrow(c, bx - side / 2 - 8 - L, by, bx - side / 2 - 6, by, { color: K.ACC, width: 7 });
    label(c, 'F = ' + fmt(F, 1) + ' N', Math.max(80, bx - side / 2 - 8 - L / 2), by - side / 2 - 20, { color: K.ACC, size: 20, align: 'center', plate: true });
    if (a > 0.04) arrow(c, bx - side / 2, fy + 28, bx - side / 2 + 30 + a * (port ? 24 : 40), fy + 28, { color: K.GRN, width: 4 });
    label(c, 'a = ' + fmt(a, 1) + ' m/s²', bx - side / 2, fy + 54, { color: K.GRN, size: 18 });
    var ex = port ? W / 2 : 880, ey = port ? 320 : 96;
    label(c, 'F = m × a', ex, ey, { size: port ? 30 : 42, align: 'center' });
    label(c, fmt(F, 1) + ' N = ' + fmt(m, 1) + ' kg × ' + fmt(a, 1) + ' m/s²', ex, ey + (port ? 40 : 62), { color: K.ACC, size: port ? 20 : 26, align: 'center' });
    if (Math.abs(m - 1) < .051 && Math.abs(a - 1) < .051) label(c, 'one newton', ex, ey + (port ? 74 : 108), { color: K.GRN, size: 20, align: 'center' });
  }
  slider(b.ctl, 'Mass', 0.5, 10, 0.5, m, function (v) { return fmt(v, 1) + ' kg'; }, function (v) { m = v; draw(); });
  slider(b.ctl, 'Acceleration', 0, 5, 0.1, a, function (v) { return fmt(v, 1) + ' m/s²'; }, function (v) { a = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   3. WEIGHT IS A FORCE
   W = mg. The slide asks "what is your weight in newtons?" — so the figure
   asks for a mass and answers in newtons, and puts the answer beside the
   same body on other worlds, which is the quickest way to show that mass
   and weight are not the same thing.
   ============================================================ */
var WORLDS = [
  { k: 'earth',   name: 'Earth',   g: 9.81 },
  { k: 'moon',    name: 'Moon',    g: 1.62 },
  { k: 'mars',    name: 'Mars',    g: 3.72 },
  { k: 'jupiter', name: 'Jupiter', g: 24.79 }
];

D.register('weight', function (node, d) {
  var u = build(node), m = 70;
  var ax = new Axes(u.cv, { w: 580, h: 330, padl: 66, padr: 10, padt: 26, padb: 52, xmin: 0, xmax: 4, ymin: 0, ymax: 1 });
  var out = readout(u.ctl);
  function draw() {
    var c = ax.c, K = C(), top = 3700;                     /* one scale for every mass */
    ax.clear(); ax.setRange(-0.5, 3.5, 0, top);
    ax.frame({ grid: true, xticks: [], yticks: [0, 1000, 2000, 3000], ylabel: 'weight (N)', yfmt: function (v) { return fmt(v, 0); } });
    WORLDS.forEach(function (w, i) {
      var on = i === 0;
      ax.rect(i - 0.32, 0, i + 0.32, m * w.g, { fill: on ? K.ACCFILL : K.FILL, stroke: on ? K.ACC : K.BLUE, width: 2 });
      label(c, w.name, ax.X(i), ax.H - ax.pb + 12, { color: on ? K.ACC : K.INK, size: 17, align: 'center', base: 'top' });
      label(c, 'g = ' + w.g, ax.X(i), ax.H - ax.pb + 34, { color: K.MUT, size: 14, align: 'center', base: 'top', weight: '600' });
      label(c, fmt(m * w.g, 0) + ' N', ax.X(i), ax.Y(m * w.g) - 14, { color: on ? K.ACC : K.INK, size: 17, align: 'center' });
    });
    out.innerHTML = 'W = mg = ' + fmt(m, 0) + ' kg × 9.81 m/s² = <b class="r">' + fmt(m * 9.81, 0) + ' N</b> on Earth';
  }
  slider(u.ctl, 'Body mass', 20, 140, 1, m, function (v) { return fmt(v, 0) + ' kg'; }, function (v) { m = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   4. PRESSURE  P = F/A
   The slide's point is that pressure is cheap to measure and force is not.
   So the example is the thing you actually buy: an insole that samples the
   pressure under the foot on a grid of sensels, and gets the force back by
   adding up pressure × cell area. Coarsen the grid and watch the total
   drift — which is exactly the "approximation of force" caveat on the next
   slide.
   ============================================================ */
var FOOT_L = 0.26, FOOT_W = 0.098;       /* metres: a men's 9              */

/* half-width of the foot, in units of FOOT_W/2, at u along its length */
function footW(u) {
  if (u < 0 || u > 1) return 0;
  var base = Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.5) / 0.545, 2)));
  return base * (0.78 + 0.34 * Math.exp(-Math.pow((u - 0.74) / 0.20, 2)));
}
/* inside the outline? v runs -1 (lateral) to +1 (medial); the arch is a
   notch taken out of the medial border. */
function inFoot(u, v) {
  var w = footW(u);
  if (w <= 0) return false;
  if (v > 0) w -= 0.34 * Math.exp(-Math.pow((u - 0.44) / 0.15, 2));
  return Math.abs(v) <= w;
}

/* the pressure field: four loading centres that come and go through stance */
function footField(u, v, t) {
  function blob(cu, cv, su, sv, a) {
    return a * Math.exp(-Math.pow((u - cu) / su, 2) - Math.pow((v - cv) / sv, 2));
  }
  function ph(c, s) { return Math.exp(-Math.pow((t - c) / s, 2)); }
  return blob(0.13, -0.05, 0.11, 0.62, 1.00 * ph(0.16, 0.20)) +
         blob(0.42, -0.62, 0.13, 0.42, 0.34 * ph(0.42, 0.26)) +
         blob(0.72,  0.34, 0.10, 0.44, 1.05 * ph(0.70, 0.22)) +
         blob(0.72, -0.48, 0.10, 0.40, 0.74 * ph(0.66, 0.22)) +
         blob(0.93,  0.36, 0.07, 0.34, 0.62 * ph(0.88, 0.16));
}

function heat(x) {                        /* 0..1 -> a pressure colour      */
  x = Math.max(0, Math.min(1, x));
  var stops = [[0.00, 44, 56, 104], [0.28, 30, 105, 205], [0.50, 34, 185, 145],
               [0.70, 235, 205, 60], [0.86, 240, 130, 40], [1.00, 220, 40, 40]];
  for (var i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      var a = stops[i - 1], b = stops[i], f = (x - a[0]) / (b[0] - a[0]);
      return 'rgb(' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' +
                      Math.round(a[2] + (b[2] - a[2]) * f) + ',' +
                      Math.round(a[3] + (b[3] - a[3]) * f) + ')';
    }
  }
  return 'rgb(220,40,40)';
}

D.register('pressure', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 640 : 440,
                            padl: 0, padr: 0, padt: 0, padb: 0,
                            xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  var out = readout(u.ctl);
  var m = 78, N = 8, t = 0.70;

  /* ---- the arithmetic, done once per redraw ------------------------- */
  function solve() {
    var F = m * G * 1.05;                 /* one foot, mid-stance          */
    var NU = 160, NV = 64, i, j, uu, vv, s = 0, area = 0;
    var dA = (FOOT_L / NU) * (FOOT_W / NV);
    for (i = 0; i < NU; i++) {
      uu = (i + 0.5) / NU;
      for (j = 0; j < NV; j++) {
        vv = -1 + 2 * (j + 0.5) / NV;
        if (!inFoot(uu, vv)) continue;
        area += dA;
        s += footField(uu, vv, t) * dA;
      }
    }
    var k = s > 0 ? F / s : 0;            /* Pa per field unit             */

    /* now the sensor array: NxM cells, each reporting the pressure at its
       own centre, force = Σ P·A */
    var M = Math.max(2, Math.round(N * FOOT_L / FOOT_W / 2.2));
    var cells = [], est = 0, cA = (FOOT_L / M) * (FOOT_W / N);
    for (i = 0; i < M; i++) {
      for (j = 0; j < N; j++) {
        uu = (i + 0.5) / M; vv = -1 + 2 * (j + 0.5) / N;
        if (!inFoot(uu, vv)) continue;
        var Pc = footField(uu, vv, t) * k;
        cells.push({ i: i, j: j, p: Pc });
        est += Pc * cA;
      }
    }
    var pk = 0;
    for (i = 0; i < NU; i++) {
      uu = (i + 0.5) / NU;
      for (j = 0; j < NV; j++) {
        vv = -1 + 2 * (j + 0.5) / NV;
        if (inFoot(uu, vv)) pk = Math.max(pk, footField(uu, vv, t) * k);
      }
    }
    return { F: F, k: k, area: area, cells: cells, M: M, cA: cA, est: est, peak: pk };
  }

  function drawFoot(c, K, x0, y0, w, h, S, mode) {
    var NU = mode === 'true' ? 120 : S.M, NV = mode === 'true' ? 48 : N;
    var i, j;
    for (i = 0; i < NU; i++) {
      for (j = 0; j < NV; j++) {
        var uu = (i + 0.5) / NU, vv = -1 + 2 * (j + 0.5) / NV;
        if (!inFoot(uu, vv)) continue;
        var P = footField(uu, vv, t) * S.k;
        c.fillStyle = heat(P / S.peak);
        var cx = x0 + (vv / 2 + 0.5) * w, cy = y0 + h - uu * h;
        c.fillRect(cx - w / NV / 2 - 0.6, cy - h / NU / 2 - 0.6,
                   w / NV + 1.2, h / NU + 1.2);
      }
    }
    /* the outline, so the shape reads as a foot whatever the resolution */
    c.save();
    c.strokeStyle = K.INK; c.globalAlpha = 0.75; c.lineWidth = 1.6;
    c.beginPath();
    var first = true, uu2;
    for (uu2 = 0; uu2 <= 1.0001; uu2 += 0.01) {
      var wv = footW(uu2);
      var px = x0 + (-wv / 2 + 0.5) * w, py = y0 + h - uu2 * h;
      if (first) { c.moveTo(px, py); first = false; } else c.lineTo(px, py);
    }
    for (uu2 = 1; uu2 >= -0.0001; uu2 -= 0.01) {
      var wv2 = footW(uu2) - 0.34 * Math.exp(-Math.pow((uu2 - 0.44) / 0.15, 2));
      c.lineTo(x0 + (wv2 / 2 + 0.5) * w, y0 + h - uu2 * h);
    }
    c.closePath(); c.stroke(); c.restore();

    if (mode !== 'true') {
      c.save();
      c.strokeStyle = K.PLATE; c.globalAlpha = 0.5; c.lineWidth = 0.8;
      for (i = 0; i <= S.M; i++) {
        c.beginPath(); c.moveTo(x0, y0 + h - i * h / S.M);
        c.lineTo(x0 + w, y0 + h - i * h / S.M); c.stroke();
      }
      for (j = 0; j <= N; j++) {
        c.beginPath(); c.moveTo(x0 + j * w / N, y0); c.lineTo(x0 + j * w / N, y0 + h); c.stroke();
      }
      c.restore();
    }
  }

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H;
    ax.clear();
    var S = solve();

    var fh = port ? 300 : 392, fw = fh * 0.38, fy = 36, x1 = port ? 12 : 60, x2 = port ? 150 : 290;
    drawFoot(c, K, x1, fy, fw, fh, S, 'true');
    drawFoot(c, K, x2, fy, fw, fh, S, 'grid');
    label(c, 'the real pressure', x1 + fw / 2, fy - 18, { color: K.MUT, size: port ? 13 : 16, align: 'center' });
    label(c, S.M + ' × ' + N + ' sensels', x2 + fw / 2, fy - 18, { color: K.INK, size: port ? 13 : 16, align: 'center' });

    /* colour scale */
    var bx = port ? 300 : 500, bw = 18, bh = fh * 0.80, by = fy + fh * 0.10, i;
    for (i = 0; i < 60; i++) {
      c.fillStyle = heat(i / 59);
      c.fillRect(bx, by + bh - (i + 1) * bh / 60, bw, bh / 60 + 1);
    }
    label(c, fmt(S.peak / 1000, 0) + ' kPa', bx + bw + 6, by, { color: K.MUT, size: 15 });
    label(c, '0', bx + bw + 6, by + bh, { color: K.MUT, size: 15 });

    /* the arithmetic */
    var ex = port ? 24 : 640, ey = port ? 392 : 84;
    label(c, 'P  =  F / A', ex, ey, { color: K.INK, size: port ? 25 : 32 });
    label(c, 'one sensel  ' + fmt(S.cA * 10000, 2) + ' cm²  ·  peak  ' +
             fmt(S.peak / 1000, 0) + ' kPa', ex, ey + 38, { color: K.MUT, size: port ? 15 : 18 });

    label(c, 'F  =  Σ  P · A', ex, ey + 104, { color: K.INK, size: port ? 25 : 32 });
    label(c, 'add up every cell: pressure × its area', ex, ey + 142,
          { color: K.MUT, size: port ? 15 : 18 });
    label(c, fmt(S.est, 0) + ' N', ex, ey + 192, { color: K.ACC, size: port ? 28 : 38 });
    var err = (S.est - S.F) / S.F * 100;
    label(c, 'true load ' + fmt(S.F, 0) + ' N   ·   off by ' +
             (err >= 0 ? '+' : '−') + fmt(Math.abs(err), 1) + ' %',
          ex, ey + 236, { color: Math.abs(err) > 6 ? K.ACC : K.GRN, size: port ? 15 : 19 });

    out.innerHTML = 'one sensel at a time the insole measures <b>pressure</b>; adding pressure × area over all of them gives the force back';
  }

  slider(u.ctl, 'Sensels across the foot', 2, 16, 1, N,
    function (v) { return fmt(v, 0); }, function (v) { N = v; draw(); });
  node._draw = draw;
  draw();
});


/* --- how a buckle transducer works -----------------------------------
   Seen from the side. The tendon goes under the two end bars and over the
   crossbar. Pulled, it tries to straighten: it lifts the ends, pushes the
   middle down, and the frame bends (drawn larger than life). The gauge on the
   frame bends with it. The voltages are only an example.
   ------------------------------------------------------------------ */
D.register('buckle', function (node) {
  var b = board(node, 720, 430, 430, 560), ax = b.ax, out = b.out, F = 1500, MAX = 4000;
  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, port = b.port, k = port ? .66 : 1.22, cx = W / 2, y0 = port ? 104 : 112, d = F / MAX, i; ax.clear();
    var HL = 158 * k, bend = 30 * k * d, tk = 24 * k, rb = 15 * k;
    function rail(x) { var q = x / HL; return y0 + bend * (.5 - q * q); }                          /* the frame, bent */
    var cy = rail(0) - 21 * k, ey = rail(HL), up = cy - rb - tk / 2 - 1, dn = ey + rb + tk / 2 + 1;     /* the middle of the tendon */
    function ty(x) { var a = Math.min(1, Math.abs(x) / HL); return up + (dn - up) * a * a * (3 - 2 * a); }
    c.lineCap = 'butt'; c.lineJoin = 'round';
    [[tk, light() ? '#c9b98f' : '#a89a78'], [tk - 4, light() ? '#efe6cf' : '#d8ccb0']].forEach(function (s) { c.strokeStyle = s[1]; c.lineWidth = s[0]; c.beginPath(); for (i = -W / 2 + 70; i <= W / 2 - 70; i += 5) { i === -W / 2 + 70 ? c.moveTo(cx + i, ty(i)) : c.lineTo(cx + i, ty(i)); } c.stroke(); });
    c.strokeStyle = 'rgba(150,130,90,.35)'; c.lineWidth = 1; for (var j = -1; j <= 1; j++) { c.beginPath(); for (i = -W / 2 + 72; i <= W / 2 - 72; i += 5) c.lineTo(cx + i, ty(i) + j * tk * .24); c.stroke(); }
    /* the near side of the frame */
    c.globalAlpha = .86; c.strokeStyle = light() ? '#7d8a99' : '#93a2b5'; c.lineWidth = 17 * k; c.lineCap = 'round'; c.beginPath(); for (i = -HL; i <= HL; i += 4) c.lineTo(cx + i, rail(i)); c.stroke();
    c.strokeStyle = light() ? '#aab5c1' : '#b9c5d3'; c.lineWidth = 9 * k; c.beginPath(); for (i = -HL; i <= HL; i += 4) c.lineTo(cx + i, rail(i) - 1.5); c.stroke(); c.globalAlpha = 1;
    [[-HL, ey], [HL, ey], [0, cy]].forEach(function (p, n) { c.fillStyle = n === 2 ? (light() ? '#56616f' : '#d5dde7') : (light() ? '#7d8a99' : '#93a2b5'); c.strokeStyle = K.PLATE; c.lineWidth = 2; c.beginPath(); c.arc(cx + p[0], p[1], rb, 0, 7); c.fill(); c.stroke(); });
    /* the gauge on the frame, and its wires */
    var g0 = -112 * k, g1 = -46 * k; c.strokeStyle = K.ORG; c.lineCap = 'butt'; c.lineWidth = 9 * k; c.beginPath(); for (i = g0; i <= g1; i += 4) c.lineTo(cx + i, rail(i) - 1); c.stroke();
    var gx = cx + (g0 + g1) / 2, gy = rail((g0 + g1) / 2), mx = port ? 46 : 96, my = port ? 262 : 262;
    c.strokeStyle = K.ORG; c.lineWidth = 2.2; [-5, 5].forEach(function (s) { c.beginPath(); c.moveTo(gx + s, gy + 5); c.bezierCurveTo(gx + s, gy + 80, mx + 34 + s, my - 70, mx + 34 + s, my); c.stroke(); });
    /* the pull */
    var L = 16 + 48 * d; if (F > 60) { var ye = ty(HL * 1.2), ed = W / 2 - 66; arrow(c, cx - ed, ye, cx - ed - L, ye, { color: K.ACC, width: 7 * k }); arrow(c, cx + ed, ye, cx + ed + L, ye, { color: K.ACC, width: 7 * k }); }
    var s = port ? 13 : 16; label(c, 'muscle', 4, ty(HL * 1.2) + 26 * k + 4, { color: K.MUT, size: s }); label(c, 'heel bone', W - 4, ty(HL * 1.2) + 26 * k + 4, { color: K.MUT, size: s, align: 'right' });
    label(c, 'tendon', cx + 4, up - tk / 2 - 14, { color: K.MUT, size: s, align: 'center' });
    label(c, 'crossbar', cx, rail(0) + 22 * k + 4, { color: K.MUT, size: s, align: 'center' }); label(c, 'strain gauge', gx - 22 * k, gy + (port ? 36 : 44), { color: K.ORG, size: s, align: 'right', plate: true }); label(c, 'frame', cx + HL, ey - rb - 14, { color: K.MUT, size: s, align: 'center' });
    /* the voltage, and the line it makes */
    var V = 20 * d; c.fillStyle = light() ? '#0b2545' : '#0a1a33'; c.strokeStyle = K.BLUE; c.lineWidth = 2; var bw = port ? 118 : 168, bh = port ? 62 : 84; c.fillRect(mx - 34, my, bw, bh); c.strokeRect(mx - 34, my, bw, bh);
    label(c, V.toFixed(1) + ' mV', mx - 34 + bw / 2, my + bh / 2, { color: '#7ee0a0', size: port ? 23 : 32, align: 'center' }); label(c, 'voltage', mx - 34 + bw / 2, my + bh + 16, { color: K.MUT, size: s, align: 'center' });
    ax.pl = port ? 190 : 330; ax.pr = 16; ax.pt = port ? 250 : 246; ax.pb = 52; if (port) { ax.pt = 380; ax.pl = 62; ax.pb = 48; }
    ax.setRange(0, 4200, 0, 21); ax.frame({ grid: true, xticks: [0, 1000, 2000, 3000, 4000], yticks: [0, 10, 20], xlabel: 'force in the tendon (N)', ylabel: 'voltage (mV)', ysize: 15, ylabelx: ax.pl - 54 });
    ax.poly([[0, 0], [4000, 20]], { color: K.SOFT, width: 3 }); ax.poly([[0, 0], [F, V]], { color: K.GRN, width: 4 }); ax.dots([[F, V]], { color: K.ACC, r: 7 });
    ax.pl = ax.pr = ax.pt = ax.pb = 0;
    out.innerHTML = F < 60 ? 'no pull: the frame is flat and the voltage is zero' : 'the harder the pull, the more the frame bends, and the higher the voltage: <b>' + V.toFixed(1) + ' mV</b> means <b class="r">' + fmt(F, 0) + ' N</b>';
  }
  slider(b.ctl, 'Pull of the muscle', 0, MAX, 100, F, function (v) { return fmt(v, 0) + ' N'; }, function (v) { F = v; draw(); });
  node._draw = draw; draw();
});
/* ============================================================
   5. RESOLVING SEVERAL FORCES INTO ONE
   The quadriceps problem from the slide, worked the way the slide works it.
   Three muscle forces pulling on the patella; find the resultant.

   The five steps are the slide's own five steps, and each chip adds what
   that step adds — nothing is on screen before the step that produces it.
   ============================================================ */
/* The lecture's own numbers. fx and fy are the values the slide carries
   forward, rounded the way the slide rounds them, so every total on screen
   matches the total in the handout. */
var QUAD = [
  { k: 'VL', tag: 'A', name: 'vastus lateralis',   mag: 350, ang: 60, side: -1, fx: -175,  fy: 303 },
  { k: 'VI', tag: 'B', name: 'vastus intermedius', mag: 450, ang: 80, side: -1, fx:  -78.1, fy: 443 },
  { k: 'VM', tag: 'C', name: 'vastus medialis',    mag: 375, ang: 80, side:  1, fx:   65.1, fy: 369 }
];

D.register('vecsum', function (node, d) {
  var step = d.step || '5', tri = step === 'iso', pick = 'VL';
  var b = tri ? board(node, 1120, 400, 430, 1000) : board(node, 580, d.h ? +d.h : 520, 430, 480), ax = b.ax;
  var M = QUAD, SX = -188.0, SY = 1115, R = Math.hypot(SX, SY);
  if (step !== '3') b.out.parentNode.removeChild(b.out);
  function colOf(k) { var K = C(); return k === 'VL' ? K.BLUE : (k === 'VI' ? K.ORG : K.VIO); }
  function n1(v) { return minus(Math.abs(v - Math.round(v)) < .05 ? fmt(v, 0) : fmt(v, 1)); }
  function knob(c, x, y, r) {
    var g = c.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r);
    g.addColorStop(0, light() ? '#fbf6ea' : '#d9cfb8'); g.addColorStop(1, light() ? '#dccfae' : '#a39473');
    c.fillStyle = g; c.strokeStyle = light() ? '#8f8160' : '#e8dcc0'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r * .82, r, 0, 0, 7); c.fill(); c.stroke();
  }
  function axes(c, x, y, l, r, up, dn) {
    var K = C(); c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .7; c.lineWidth = 1.4; c.setLineDash([6, 5]);
    c.beginPath(); c.moveTo(l, y); c.lineTo(r, y); c.moveTo(x, dn); c.lineTo(x, up); c.stroke(); c.restore();
    label(c, 'x', r - 4, y - 13, { color: K.MUT, size: 16, align: 'right' }); label(c, 'y', x + 9, up + 8, { color: K.MUT, size: 16 });
  }
  /* the front of the right thigh and knee, the three muscles in their own colours */
  function thigh(c, x, y, s) {
    var B = bodyCols(); c.save();
    c.fillStyle = B.skin; c.globalAlpha = light() ? .42 : .34; c.beginPath();
    c.moveTo(x - 150 * s, y - 430 * s); c.bezierCurveTo(x - 138 * s, y - 250 * s, x - 84 * s, y - 120 * s, x - 66 * s, y - 20 * s);
    c.bezierCurveTo(x - 58 * s, y + 40 * s, x - 82 * s, y + 70 * s, x - 62 * s, y + 130 * s); c.lineTo(x + 58 * s, y + 130 * s);
    c.bezierCurveTo(x + 74 * s, y + 70 * s, x + 56 * s, y + 40 * s, x + 64 * s, y - 20 * s);
    c.bezierCurveTo(x + 104 * s, y - 120 * s, x + 128 * s, y - 250 * s, x + 128 * s, y - 430 * s); c.closePath(); c.fill();
    c.globalAlpha = light() ? .2 : .3;
    [[120, 62, 'VL', 330], [100, 58, 'VI', 400], [80, 56, 'VM', 300]].forEach(function (q) {
      var a = -q[0] * Math.PI / 180, L = q[3] * s, w = q[1] * s, ux = Math.cos(a), uy = Math.sin(a);
      c.fillStyle = colOf(q[2]); c.beginPath(); c.moveTo(x, y - 6 * s);
      c.quadraticCurveTo(x + ux * L * .5 - uy * w, y + uy * L * .5 + ux * w, x + ux * L, y + uy * L);
      c.quadraticCurveTo(x + ux * L * .5 + uy * w, y + uy * L * .5 - ux * w, x, y - 6 * s); c.fill();
    });
    c.restore();
  }
  function force(c, q, ox, oy, sc, w, comps, size) {
    var K = C(), col = colOf(q.k), tx = ox + q.fx * sc, ty = oy - q.fy * sc, lf = q.fx < 0;
    if (comps) {
      c.save(); c.strokeStyle = col; c.globalAlpha = .55; c.lineWidth = 1.5; c.setLineDash([5, 4]);
      c.beginPath(); c.moveTo(tx, oy); c.lineTo(tx, ty); c.lineTo(ox, ty); c.stroke(); c.restore();
      arrow(c, ox, oy, tx, oy, { color: K.GRN, width: 4 }); arrow(c, ox, oy, ox, ty, { color: K.GRN, width: 4 });
    }
    arrow(c, ox, oy, tx, ty, { color: col, width: w });
    return { x: tx, y: ty, lf: lf, col: col };
  }
  function angle(c, q, ox, oy, r, col, size) {
    var a = Math.atan2(-q.fy, q.fx), lf = q.fx < 0, base = lf ? -Math.PI : 0;
    arc(c, ox, oy, r, base, a, col, '');
    var am = (base + a) / 2; label(c, q.ang + '°', ox + Math.cos(am) * (r + 6), oy + Math.sin(am) * (r + 6) - 2, { color: col, size: size || 16, align: lf ? 'right' : 'left', plate: true });
  }

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, port = b.port; ax.clear();
    var ox, oy, sc, t;
    if (step === '2') {
      ox = W * .54; oy = H * .76; sc = H * .60 / 450; thigh(c, ox, oy, H / 520); axes(c, ox, oy, 16, W - 14, 14, H - 12);
      M.forEach(function (q, i) {
        t = force(c, q, ox, oy, sc, 7);
        label(c, q.k + '  ' + q.mag + ' N', t.x + (t.lf ? (i ? 4 : -4) : 10), t.y - (i === 1 ? 18 : 14), { color: t.col, size: 20, align: i === 1 ? 'center' : (t.lf ? 'right' : 'left'), plate: true });
        angle(c, q, ox, oy, [84, 138, 112][i], t.col, 17);
      });
      knob(c, ox, oy, 34 * H / 520);
    } else if (tri) {
      M.forEach(function (q, i) {
        var w = port ? W : W / 3, h = port ? H / 3 : H, x0 = port ? 0 : i * w, y0 = port ? i * h : 0;
        ox = x0 + w * (q.fx < 0 ? .60 : .40); oy = y0 + h - 58; sc = (h - 128) / 450;
        axes(c, ox, oy, x0 + 18, x0 + w - 14, y0 + 14, oy + 40);
        t = force(c, q, ox, oy, sc, 6.5, true);
        label(c, q.k, t.x + (t.lf ? -10 : 10), t.y - 6, { color: t.col, size: 22, align: t.lf ? 'right' : 'left', plate: true });
        label(c, q.k + 'x', t.x + (t.lf ? -8 : 8), oy + 20, { color: K.GRN, size: 18, align: t.lf ? 'right' : 'left' });
        label(c, q.k + 'y', ox + (t.lf ? 12 : -12), (oy + t.y) / 2, { color: K.GRN, size: 18, align: t.lf ? 'left' : 'right' });
        knob(c, ox, oy, 22);
      });
    } else if (step === '3') {
      var q = M.filter(function (z) { return z.k === pick; })[0];
      ox = W * (q.fx < 0 ? .60 : .38); oy = H - 74; sc = (H - 150) / 450;
      axes(c, ox, oy, 16, W - 14, 14, H - 26);
      t = force(c, q, ox, oy, sc, 7, true);
      label(c, q.k + ' = ' + q.mag + ' N', t.x + (t.lf ? -10 : 10), Math.max(18, t.y - 8), { color: t.col, size: 20, align: t.lf ? 'right' : 'left', plate: true });
      label(c, q.k + 'x = ' + n1(q.fx) + ' N', t.lf ? ox - 24 : ox + 24, oy + 40, { color: K.GRN, size: 18, align: t.lf ? 'right' : 'left', plate: true });
      label(c, q.k + 'y = ' + q.fy + ' N', ox + (t.lf ? 12 : -12), oy - (oy - t.y) * .55, { color: K.GRN, size: 18, align: t.lf ? 'left' : 'right', plate: true });
      angle(c, q, ox, oy, 92, t.col, 18); knob(c, ox, oy, 28);
      b.out.innerHTML = '<b>' + q.k + '</b> pulls to the ' + (q.fx < 0 ? 'left, so its horizontal component is <b class="r">negative</b>' : 'right, so its horizontal component is <b class="r">positive</b>');
    } else if (step === '4') {
      ox = W * .56; oy = H - 118; sc = (H - 158) / 1115;
      axes(c, ox, oy, 16, W - 14, 12, oy + 18);
      var y = 0, x = 0;
      M.forEach(function (z, i) {
        var col = colOf(z.k), k = sc, ry = oy + 26 + i * 25;
        arrow(c, ox, oy - y * sc, ox, oy - (y + z.fy) * sc, { color: col, width: 7 });
        label(c, z.k + 'y = ' + z.fy + ' N', ox + 18, oy - (y + z.fy / 2) * sc, { color: col, size: 19 });
        arrow(c, ox + x * k, ry, ox + (x + z.fx) * k, ry, { color: col, width: 6 });
        label(c, z.k + 'x = ' + n1(z.fx) + ' N', ox + 18, ry, { color: col, size: 17 });
        y += z.fy; x += z.fx;
      });
      c.strokeStyle = K.ACC; c.lineWidth = 2.5; var bx = ox - 26; c.beginPath(); c.moveTo(bx + 9, oy); c.lineTo(bx, oy); c.lineTo(bx, oy - 1115 * sc); c.lineTo(bx + 9, oy - 1115 * sc); c.stroke();
      label(c, 'Ry = 1115 N', bx - 10, oy - 560 * sc, { color: K.ACC, size: 21, align: 'right' });
      label(c, 'Rx = −188.0 N', ox + SX * sc - 26, oy + 51, { color: K.ACC, size: 21, align: 'right' });
      c.save(); c.strokeStyle = K.ACC; c.globalAlpha = .6; c.setLineDash([4, 4]); c.lineWidth = 1.6; c.beginPath(); c.moveTo(ox + SX * sc, oy + 6); c.lineTo(ox + SX * sc, oy + 92); c.stroke(); c.restore();
    } else {
      ox = W * .58; oy = H - 62; sc = (H - 120) / 1115;
      axes(c, ox, oy, 16, W - 14, 12, H - 20);
      var rx = ox + SX * sc, ry2 = oy - SY * sc;
      c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .6; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(rx, oy); c.lineTo(rx, ry2); c.lineTo(ox, ry2); c.stroke(); c.restore();
      c.globalAlpha = .55; M.forEach(function (z) { var e = force(c, z, ox, oy, sc, 4); label(c, z.k, e.x + (e.lf ? -8 : 8), e.y - 8, { color: e.col, size: 16, align: e.lf ? 'right' : 'left' }); }); c.globalAlpha = 1;
      arrow(c, ox, oy, rx, oy, { color: K.GRN, width: 5 }); arrow(c, ox, oy, ox, ry2, { color: K.GRN, width: 5 });
      arrow(c, ox, oy, rx, ry2, { color: K.ACC, width: 8 });
      label(c, 'R = 1130.74 N', rx - 14, ry2 + 30, { color: K.ACC, size: 22, align: 'right', plate: true });
      label(c, 'Ry = 1115 N', ox + 14, oy - SY * sc * .62, { color: K.GRN, size: 18 });
      label(c, 'Rx = −188.0 N', ox - 26, oy + 32, { color: K.GRN, size: 18, align: 'right' });
      arc(c, ox, oy, 84, Math.atan2(-SY, SX), 0, K.ACC, ''); label(c, '99.6°', ox + 64, oy - 74, { color: K.ACC, size: 19, plate: true });
      knob(c, ox, oy, 24);
    }
  }
  if (step === '3') {
    var s = seg(ctlRow(b.ctl), M.map(function (q) { return [q.k, q.k]; }), pick, function (v) { pick = v; draw(); });
    s.firstChild.setAttribute('data-reset', '1');
  }
  node._draw = draw; draw();
});


/* ============================================================
   6. THE INCLINE
   Gravity does not change when the ground tilts — the axes do. Everything
   on this figure follows from that one idea, which is why the axis system
   is drawn first and the components are drawn along it.
   ============================================================ */
D.register('incline', function (node, d) {
  var person = d.body === 'person', b = board(node, +(d.w || (person ? 580 : 650)), +(d.h || (person ? 480 : 430)), 430, person ? 470 : 440), ax = b.ax, out = b.out;
  var m = parseFloat(d.mass || 4), th = parseFloat(d.angle || 20), max = +(d.max || 45);
  var numbers = d.labels !== '0', axesOn = d.axes !== '0', comp = +(d.comp == null ? 3 : d.comp);   /* 1 parallel, 2 perpendicular, 3 both */
  var wantN = d.normal !== '0', fric = d.friction === '1', theta = d.theta === '1';
  if (d.read === '0') out.parentNode.removeChild(out);

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, port = b.port; ax.clear();
    var t = th * Math.PI / 180, Wt = m * G, per = Wt * Math.cos(t), par = Wt * Math.sin(t);
    var A = person ? 92 : port ? 132 : 158, S = A / Wt, cx = W * .5, cy = person ? H - 82 : H * .51;
    var ux = Math.cos(t), uy = -Math.sin(t), nx = -Math.sin(t), ny = -Math.cos(t);           /* up the slope; away from it */
    var LO = person ? 140 : port ? 175 : 225, HI = person ? 210 : port ? 190 : 260;
    function n(name, v) { return numbers ? name + ' = ' + fmt(v, 1) + ' N' : name; }
    var bw = port ? 86 : 104, bh = port ? 42 : 50, foot = person ? [cx, cy] : [cx - nx * bh / 2, cy - ny * bh / 2];
    /* the surface turns about the point under the object */
    var lo = [foot[0] - ux * LO, foot[1] - uy * LO], hi = [foot[0] + ux * HI, foot[1] + uy * HI];
    c.save(); c.fillStyle = light() ? '#e4e8e2' : '#24364f'; c.beginPath(); c.moveTo(lo[0], lo[1]); c.lineTo(hi[0], hi[1]); c.lineTo(hi[0] - nx * 14, hi[1] - ny * 14); c.lineTo(lo[0] - nx * 14, lo[1] - ny * 14); c.closePath(); c.fill();
    c.strokeStyle = K.INK; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(lo[0], lo[1]); c.lineTo(hi[0], hi[1]); c.stroke(); c.restore();
    if (th > .5) {
      c.save(); c.strokeStyle = K.MUT; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(lo[0], lo[1]); c.lineTo(lo[0] + 150, lo[1]); c.stroke(); c.restore();
      arc(c, lo[0], lo[1], 74, -t, 0, K.ORG, ''); label(c, fmt(th, 0) + '°', lo[0] + 82 * Math.cos(t / 2), lo[1] - 82 * Math.sin(t / 2) - (th < 14 ? 6 : 0), { color: K.ORG, size: 18, plate: th < 60 });
    }
    var P;
    if (person) P = stand(c, foot, t, 1.34);
    else {
      P = [cx, cy]; c.save(); c.translate(cx, cy); c.rotate(-t); c.fillStyle = light() ? '#dbe5f0' : '#2b4263'; c.strokeStyle = K.BLUE; c.lineWidth = 2.4;
      c.fillRect(-bw / 2, -bh / 2, bw, bh); c.strokeRect(-bw / 2, -bh / 2, bw, bh); c.restore();
    }
    if (axesOn) {
      ray(c, P[0], P[1], -t, port ? 205 : 290, K.MUT, [8, 6]); ray(c, P[0], P[1], -t - Math.PI / 2, port ? 188 : 205, K.MUT, [8, 6]);
      if (!fric && !port) {
        label(c, 'parallel axis', P[0] + ux * 262, P[1] + uy * 262 - 16, { color: K.MUT, size: 15, weight: '600', align: th > 60 ? 'left' : 'center', plate: true });
        label(c, 'perpendicular axis', P[0] + nx * 196 - 10, Math.max(14, P[1] + ny * 196), { color: K.MUT, size: 15, weight: '600', align: 'right', plate: true });
      }
    }
    var wt = [P[0], P[1] + A];
    if (comp && th > .5) {
      var pa = [P[0] - ux * par * S, P[1] - uy * par * S], pe = [P[0] - nx * per * S, P[1] - ny * per * S];
      c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .7; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath();
      if (comp & 1) { c.moveTo(pa[0], pa[1]); c.lineTo(wt[0], wt[1]); } if (comp & 2) { c.moveTo(pe[0], pe[1]); c.lineTo(wt[0], wt[1]); } c.stroke(); c.restore();
      if (comp & 1) { arrow(c, P[0], P[1], pa[0], pa[1], { color: K.ORG, width: 5.5 }); label(c, n('W sinθ', par), P[0] - ux * Math.max(par * S, bw / 2) - 14, P[1] - uy * Math.max(par * S, bw / 2) - (th > 60 ? 0 : 8), { color: K.ORG, size: 17, align: 'right', plate: true }); }
      if (comp & 2) { arrow(c, P[0], P[1], pe[0], pe[1], { color: K.VIO, width: 5.5 }); label(c, n('W cosθ', per), th > 55 ? Math.max(pe[0], P[0] + bh / 2 + 6) + 10 : pe[0] + 12, pe[1] + (th < 12 ? -16 : th > 55 ? 18 : 6), { color: K.VIO, size: 17, plate: true }); }
    }
    arrow(c, P[0], P[1], wt[0], wt[1], { color: K.ACC, width: 6 });
    if (person) label(c, n('W', Wt), wt[0] - 30, P[1] + 34, { color: K.ACC, size: 18, align: 'right', plate: true });
    else if (th > 55) label(c, n('W', Wt), wt[0] + 14, P[1] + A * .8, { color: K.ACC, size: 18, plate: true });
    else label(c, n('W', Wt), wt[0] - (comp && th > .5 ? 10 : 0), Math.min(H - 11, wt[1] + 17), { color: K.ACC, size: 18, align: comp && th > .5 ? 'right' : 'center', plate: true });
    if (theta) { arc(c, P[0], P[1], 92, Math.PI / 2 - t, Math.PI / 2, K.ORG, ''); label(c, 'θ', P[0] + Math.sin(t / 2) * 106, P[1] + Math.cos(t / 2) * 106, { color: K.ORG, size: 18, align: 'center' }); }
    if (wantN) {
      var o = person ? foot : P,       /* one line through the centre of mass, or the body would turn */ e = [o[0] + nx * per * S, o[1] + ny * per * S];
      if (per * S > 3) arrow(c, o[0], o[1], e[0], e[1], { color: K.BLUE, width: 6 });
      if (person) label(c, n('N', per), e[0] + (th < 8 ? 34 : -12), e[1] + (th < 8 ? 34 : 10), { color: K.BLUE, size: 18, align: th < 8 ? 'left' : 'right', plate: true });
      else if (th > 55) label(c, n('N', per), Math.min(e[0], P[0] - bh / 2 - 6) - 8, e[1] - 20, { color: K.BLUE, size: 18, align: 'right', plate: true });
      else label(c, n('N', per), e[0] + 12, Math.max(12, e[1] - 4), { color: K.BLUE, size: 18, plate: true });
    }
    if (fric && th > .5) { arrow(c, P[0], P[1], P[0] + ux * par * S, P[1] + uy * par * S, { color: K.GRN, width: 6 }); label(c, n('friction', par), P[0] + ux * par * S + 10, P[1] + uy * par * S - 20, { color: K.GRN, size: 18, plate: true }); }

    out.innerHTML = th < .5
      ? 'W = <b class="r">' + fmt(Wt, 1) + ' N</b> down, N = <b class="b">' + fmt(per, 1) + ' N</b> up: equal and opposite'
      : 'W = <b class="r">' + fmt(Wt, 1) + ' N</b> &nbsp;·&nbsp; N = <b class="b">' + fmt(per, 1) + ' N</b>' +
        (comp || fric ? ' &nbsp;·&nbsp; parallel = <b style="color:' + K.ORG + '">' + fmt(par, 1) + ' N</b>' : '') + (fric ? ' = friction' : '');
  }
  /* someone standing on the slope: upright, the foot along the surface */
  function stand(c, f, t, k) {
    var B = bodyCols(), s = 150 * k, ux = Math.cos(t), uy = -Math.sin(t), com, B3, ad;
    if (window.P3 && P3.body && (B3 = P3.body('stand', 0, { ri: [1, 0, 0], up: [0, 0, 1], add: ad = [{ b: 'foot_r', ax: [0, 1, 0], a: -t }, { b: 'foot_l', ax: [0, 1, 0], a: -t }] }))) {
      /* the soles on the slope, the centre of mass over the point f */
      var sl = s * 1.02, ax_ = (B3.j.ankR[0] + B3.j.ankL[0]) / 2, az_ = (B3.j.ankR[1] + B3.j.ankL[1]) / 2, dx = ax_ - B3.com[0], ay = f[1] - Math.tan(t) * dx * sl - .078 * sl / Math.cos(t); guy(c, 'stand', 0, f[0] - B3.com[0] * sl, ay + az_ * sl, sl, { ri: [1, 0, 0], up: [0, 0, 1], add: ad }); com = [f[0], ay + (az_ - B3.com[1]) * sl];
      c.fillStyle = '#fff'; c.strokeStyle = C().ACC; c.lineWidth = 3; c.beginPath(); c.arc(com[0], com[1], 6.5, 0, 7); c.fill(); c.stroke(); label(c, 'centre of mass', com[0] + 34, com[1] - 26, { color: C().MUT, size: 15, weight: '600', plate: true }); return com;
    }
    var an = [f[0] - ux * .035 * s, f[1] - uy * 6 - .07 * s - 3], hip = [f[0], an[1] - .86 * s], kn = [an[0] + .035 * s + t * 14, an[1] - .43 * s];
    var sh = [hip[0] + 2, hip[1] - .5 * s], hd = [sh[0] + 4, sh[1] - .235 * s], el = [sh[0] - 3, sh[1] + .29 * s], wr = [el[0] + 12, el[1] + .25 * s];
    limb(c, [f[0] - ux * .10 * s, f[1] - uy * .10 * s - 5], [f[0] + ux * .14 * s, f[1] + uy * .14 * s - 5], .075 * s, B.shoe);
    limb(c, an, kn, .11 * s, B.leg); limb(c, kn, hip, .155 * s, B.leg); limb(c, [hip[0], hip[1] - 4], [sh[0], sh[1] + 6], .21 * s, B.shirt);
    limb(c, sh, hd, .09 * s, B.skin); c.fillStyle = B.skin; c.beginPath(); c.ellipse(hd[0] + 1, hd[1], .09 * s, .118 * s, 0, 0, 7); c.fill();
    limb(c, el, wr, .065 * s, B.skin); limb(c, sh, el, .085 * s, B.shirt2);
    com = [f[0], hip[1] - .1 * s]; c.fillStyle = '#fff'; c.strokeStyle = C().ACC; c.lineWidth = 3; c.beginPath(); c.arc(com[0], com[1], 6.5, 0, 7); c.fill(); c.stroke();
    label(c, 'centre of mass', com[0] + 34, com[1] - 26, { color: C().MUT, size: 15, weight: '600', plate: true });
    return com;
  }
  if (d.anglectl !== '0') slider(b.ctl, 'Angle of the surface', 0, max, 1, th, function (v) { return fmt(v, 0) + '°'; }, function (v) { th = v; draw(); });
  node._draw = draw; draw();
});


/* ============================================================
   7. PLANTAR PRESSURE AND THE CENTRE OF PRESSURE
   A pressure mat does not measure the ground reaction force; it measures
   where the load is and how it is spread. The centre of pressure is the
   one number it gives you that a force plate also gives you, which is why
   the two get compared.

   The field is synthesised from three sources under the foot — heel, met
   heads, hallux — whose weights change through stance. That is enough to
   put the COP where it belongs: back on the heel at contact, forward and
   slightly lateral through midstance, out under the big toe at toe-off.
   ============================================================ */
var FOOT = [                      /* outline in foot coordinates, 0..1 x 0..1 */
  [0.50, 0.00], [0.71, 0.03], [0.82, 0.12], [0.84, 0.26], [0.79, 0.42],
  [0.76, 0.58], [0.80, 0.70], [0.82, 0.82], [0.74, 0.93], [0.60, 0.99],
  [0.45, 0.99], [0.31, 0.93], [0.23, 0.82], [0.22, 0.68], [0.26, 0.54],
  [0.27, 0.38], [0.24, 0.22], [0.31, 0.07]
];
/* pressure sources: [x, y, spread, weight at 0 %, at 50 %, at 100 % of stance] */
var SRC = [
  [0.50, 0.10, 0.115, 1.00, 0.28, 0.00],      /* heel            */
  [0.42, 0.44, 0.120, 0.10, 0.55, 0.18],      /* midfoot, lateral */
  [0.62, 0.70, 0.100, 0.05, 1.00, 0.72],      /* met heads       */
  [0.40, 0.74, 0.090, 0.03, 0.62, 0.58],      /* lateral mets    */
  [0.66, 0.90, 0.078, 0.00, 0.22, 1.00]       /* hallux          */
];
var EVENTS = [[0, 'heel strike'], [0.14, 'foot flat'], [0.62, 'heel lift'], [1, 'toe off']];

function srcWeight(s, p) {
  return p < 0.5 ? s[3] + (s[4] - s[3]) * (p / 0.5)
                 : s[4] + (s[5] - s[4]) * ((p - 0.5) / 0.5);
}
/* the vertical force through stance — the familiar two-humped walking curve */
function vgrf(p) {
  if (p <= 0 || p >= 1) return 0;
  return 1.12 * Math.exp(-Math.pow((p - 0.24) / 0.17, 2)) +
         1.06 * Math.exp(-Math.pow((p - 0.76) / 0.17, 2)) +
         0.45 * Math.exp(-Math.pow((p - 0.50) / 0.22, 2));
}

D.register('cop', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 430 : 440,
                            padl: 0, padr: 0, padt: 0, padb: 0,
                            xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  var out = readout(u.ctl);
  var p = 0.35, playing = false, raf, last = 0, showPath = true;

  function field(px, py, pr) {
    var v = 0;
    for (var i = 0; i < SRC.length; i++) {
      var s = SRC[i], w = srcWeight(s, pr);
      if (w <= 0) continue;
      v += w * Math.exp(-((px - s[0]) * (px - s[0]) + (py - s[1]) * (py - s[1])) / (2 * s[2] * s[2]));
    }
    return v;
  }
  function cop(pr) {
    var sx = 0, sy = 0, sw = 0;
    SRC.forEach(function (s) { var w = srcWeight(s, pr); sx += s[0] * w; sy += s[1] * w; sw += w; });
    return sw > 0 ? [sx / sw, sy / sw] : [0.5, 0.5];
  }
  function heat(v) {
    /* a blue → green → yellow → red ramp, clamped */
    var t = Math.max(0, Math.min(1, v));
    var stops = [[0, 15, 30, 80], [0.25, 20, 90, 190], [0.5, 60, 190, 120],
                 [0.75, 250, 200, 60], [1, 240, 70, 60]];
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var f = (t - a[0]) / (b[0] - a[0]);
        return 'rgb(' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' +
                        Math.round(a[2] + (b[2] - a[2]) * f) + ',' +
                        Math.round(a[3] + (b[3] - a[3]) * f) + ')';
      }
    }
    return 'rgb(240,70,60)';
  }

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H;
    ax.clear();

    /* ---- the foot, with the pressure under it ---- */
    var fw = port ? 240 : 256, fh = fw * 1.62;
    var fx = port ? (W - fw) / 2 + 40 : 150, fy = (H - fh) / 2;
    function FX(x) { return fx + x * fw; }
    function FY(y) { return fy + (1 - y) * fh; }

    c.save();
    c.beginPath();
    FOOT.forEach(function (q, i) { i ? c.lineTo(FX(q[0]), FY(q[1])) : c.moveTo(FX(q[0]), FY(q[1])); });
    c.closePath();
    c.clip();
    /* the sensor grid: a real mat is a matrix of cells, so draw cells */
    var NX = 13, NY = 34, grid = [], vmax = 0;
    for (var iy = 0; iy < NY; iy++) {
      for (var ix = 0; ix < NX; ix++) {
        var v = field((ix + 0.5) / NX, (iy + 0.5) / NY, p);
        grid.push(v);
        if (v > vmax) vmax = v;
      }
    }
    /* normalised to the peak at THIS instant, so the hot spot is always the
       hot spot — a real mat's colour scale is set per frame the same way */
    for (iy = 0; iy < NY; iy++) {
      for (ix = 0; ix < NX; ix++) {
        var rel = vmax > 0 ? grid[iy * NX + ix] / vmax : 0;
        if (rel < 0.06) continue;
        c.fillStyle = heat(rel);
        c.globalAlpha = 0.94;
        c.fillRect(FX(ix / NX), FY((iy + 1) / NY), fw / NX + 0.7, fh / NY + 0.7);
      }
    }
    c.globalAlpha = 1;
    c.restore();
    c.save();
    c.strokeStyle = K.INK; c.lineWidth = 1.8;
    c.beginPath();
    FOOT.forEach(function (q, i) { i ? c.lineTo(FX(q[0]), FY(q[1])) : c.moveTo(FX(q[0]), FY(q[1])); });
    c.closePath(); c.stroke(); c.restore();

    /* the COP path, and where it is now */
    if (showPath) {
      c.save();
      c.strokeStyle = K.INK; c.lineWidth = 2; c.setLineDash([4, 3]);
      c.beginPath();
      for (var k = 0; k <= 60; k++) {
        var q2 = cop(k / 60);
        k ? c.lineTo(FX(q2[0]), FY(q2[1])) : c.moveTo(FX(q2[0]), FY(q2[1]));
      }
      c.stroke(); c.restore();
    }
    var now = cop(p);
    c.save();
    c.fillStyle = K.ACC; c.strokeStyle = K.PLATE; c.lineWidth = 2;
    c.beginPath(); c.arc(FX(now[0]), FY(now[1]), 7, 0, 7); c.fill(); c.stroke();
    c.restore();
    label(c, 'centre of pressure', FX(now[0]) - 16, FY(now[1]),
          { color: K.ACC, size: port ? 15 : 17, weight: '700', align: 'right', plate: true });

    if (!port) {
      /* ---- the vertical force beside it ---- */
      ax.pl = 560; ax.pr = 40; ax.pt = 34; ax.pb = 60;
      ax.setRange(0, 1, 0, 1.5);
      ax.frame({ grid: true, xticks: [0, 0.25, 0.5, 0.75, 1], yticks: [0, 0.5, 1, 1.5],
                 xlabel: 'stance (%)', ylabel: 'vertical force (body weights)',
                 ylabelx: 492,
                 xfmt: function (v) { return fmt(v * 100, 0); },
                 yfmt: function (v) { return fmt(v, 1); } });
      var pts = [];
      for (var j = 0; j <= 100; j++) pts.push([j / 100, vgrf(j / 100)]);
      ax.poly(pts, { color: K.BLUE, width: 2.6 });
      ax.poly([[p, 0], [p, vgrf(p)]], { color: K.ACC, width: 1.6, dash: [4, 3] });
      ax.dots([[p, vgrf(p)]], { color: K.ACC, r: 5 });
      EVENTS.forEach(function (e) {
        ax.poly([[e[0], 0], [e[0], 1.5]], { color: K.SOFT, width: 1, dash: [3, 4] });
        label(c, e[1], ax.X(e[0]) + (e[0] > .9 ? -4 : 5), e[0] === 0.14 ? ax.pt + 14 : ax.pt - 12, { color: K.MUT, size: 15, weight: '600', align: e[0] > .9 ? 'right' : 'left' });
      });
    }

    var stage = p < 0.14 ? 'loading the heel'
              : p < 0.45 ? 'rolling forward through the midfoot'
              : p < 0.75 ? 'load under the met heads'
              : 'pushing off the big toe';
    out.innerHTML =
      fmt(p * 100, 0) + '% of stance &nbsp;·&nbsp; ' + stage +
      ' &nbsp;·&nbsp; vertical force <b class="b">' + fmt(vgrf(p), 2) + '</b> body weights' +
      '';
  }

  var s = slider(u.ctl, 'Stance', 0.02, 0.99, 0.01, p,
    function (v) { return fmt(v * 100, 0) + '%'; }, function (v) { p = v; draw(); },
    { scale: 5, tick: function (v) { return fmt(v * 100, 0) + '%'; } });
  var r = ctlRow(u.ctl);
  var pb = playBtn(r, '▶ Take a step');
  pb.addEventListener('click', function () {
    playing = !playing;
    pb.textContent = playing ? '❚❚ Pause' : '▶ Take a step';
    if (playing) { if (p > 0.97) { p = 0.02; s.set(0.02); } last = 0; raf = requestAnimationFrame(loop); }
    else cancelAnimationFrame(raf);
  });
  function loop(ts) {
    if (!last) last = ts;
    p = Math.min(0.99, p + (ts - last) / 1400);
    last = ts; s.input.value = p; s.sync();
    if (p >= 0.99) { playing = false; pb.textContent = '↻ Again'; return; }
    raf = requestAnimationFrame(loop);
  }
  node._stop = function () { playing = false; cancelAnimationFrame(raf); pb.textContent = '▶ Take a step'; };
  node._draw = draw;
  draw();
});


/* ============================================================
   8. GROUND REACTION FORCE WHILE RUNNING
   The Lieberman figure the lecture shows as video: a shod heel strike puts
   a spike into the first 50 ms that a forefoot strike does not have. The
   traces here are modelled, not measured — shaped to the published curves
   (peak, timing and loading rate), which is what the slide is arguing about.
   ============================================================ */
var STRIKES = [
  { k: 'shodheel', name: 'shod, heel strike',    col: 'BLUE', tr: 1.60, trT: 0.048, tw: 0.020,
    act: 2.35, actT: 0.135, aw: 0.062, cT: 0.255 },
  { k: 'bareheel', name: 'barefoot, heel strike', col: 'ACC', tr: 2.65, trT: 0.012, tw: 0.006,
    act: 2.40, actT: 0.120, aw: 0.056, cT: 0.235 },
  { k: 'barefore', name: 'barefoot, forefoot',    col: 'GRN', tr: 0,    trT: 0.03,  tw: 0.01,
    act: 2.45, actT: 0.105, aw: 0.060, cT: 0.215 }
];

function grfCurve(s, t) {
  if (t < 0 || t > s.cT) return 0;
  var v = s.act * Math.exp(-Math.pow((t - s.actT) / s.aw, 2));
  if (s.tr > 0) v += s.tr * Math.exp(-Math.pow((t - s.trT) / s.tw, 2));
  /* taper to zero at the ends so the trace starts and stops on the ground */
  var edge = Math.min(1, t / 0.006) * Math.min(1, (s.cT - t) / 0.02);
  return v * Math.max(0, edge);
}

D.register('grf', function (node, d) {
  var u = build(node);
  var wrap = u.cv.parentNode.parentNode;
  wrap.classList.add('isplit');
  var side = el('div', 'icalc');
  wrap.insertBefore(side, u.ctl);

  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 760, h: port ? 400 : 420,
                            padl: 66, padr: 22, padt: 22, padb: 52 });
  var out = readout(u.ctl);
  var on = { shodheel: true, bareheel: false, barefore: true };

  function peak(s) {
    var best = 0, bt = 0;
    for (var t = 0; t <= s.cT; t += 0.001) { var v = grfCurve(s, t); if (v > best) { best = v; bt = t; } }
    return { v: best, t: bt };
  }
  /* loading rate: the steepest 20 ms of the rise, in body weights per second */
  function rate(s) {
    var best = 0;
    for (var t = 0.002; t <= s.actT; t += 0.001) {
      var r2 = (grfCurve(s, t + 0.010) - grfCurve(s, t)) / 0.010;
      if (r2 > best) best = r2;
    }
    return best;
  }

  function draw() {
    var c = ax.c, K = C();
    ax.clear();
    ax.setRange(0, 0.28, 0, 3.0);
    ax.frame({ grid: true, xticks: [0, 0.05, 0.1, 0.15, 0.2, 0.25],
               yticks: [0, 1, 2, 3], xlabel: 'time (s)',
               ylabel: 'vertical force (body weights)',
               xfmt: function (v) { return fmt(v, 2); },
               yfmt: function (v) { return fmt(v, 0); } });
    STRIKES.forEach(function (s) {
      if (!on[s.k]) return;
      var col = K[s.col], pts = [];
      for (var t = 0; t <= s.cT + 0.005; t += 0.002) pts.push([t, grfCurve(s, t)]);
      ax.poly(pts, { color: col, width: 2.8 });
      if (s.tr > 0) {
        ax.dots([[s.trT, grfCurve(s, s.trT)]], { color: col, r: 4.5 });
        label(c, 'impact transient', ax.X(s.trT) + 8, ax.Y(grfCurve(s, s.trT)) - 14,
              { color: col, size: 15, weight: '700', plate: true });
      }
    });
    /* a body-weight line, because everything here is in body weights */
    ax.poly([[0, 1], [0.28, 1]], { color: K.SOFT, width: 1, dash: [4, 4] });
    label(c, '1 body weight', ax.X(0.27), ax.Y(1) - 12,
          { color: K.MUT, size: 14, align: 'right', weight: '600' });

    var html = '<div class="icalc-h">peak force and how fast it arrives</div>' +
      '<table class="icalc-tab"><thead><tr><th></th><th>peak</th><th>rate</th></tr></thead><tbody>';
    STRIKES.forEach(function (s) {
      var pk = peak(s), rt = rate(s);
      html += '<tr' + (on[s.k] ? '' : ' class="off"') + '><td style="color:' + C()[s.col] + '">' +
        s.name + '</td><td>' + fmt(pk.v, 2) + '</td><td>' +
        fmt(rt, 0) + '</td></tr>';
    });
    html += '</tbody></table>' +
      '<div class="icalc-t" style="margin-top:.7em">Peak in body weights; rate is the steepest rise, in body weights per second.</div>';
    if (side) side.innerHTML = html;

    out.innerHTML = 'Modelled on Lieberman et al., <i>Nature</i> 2010, who measured this on an instrumented treadmill.';
  }

  var r = ctlRow(u.ctl);
  STRIKES.forEach(function (s) {
    var b = el('button', 'ibtn' + (on[s.k] ? ' on' : ''), s.name);
    b.addEventListener('click', function () {
      on[s.k] = !on[s.k]; b.classList.toggle('on', on[s.k]); draw();
    });
    r.appendChild(b);
  });
  node._draw = draw;
  draw();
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

/* ============================================================
   9. THREE DIMENSIONS, ON A MEASURED BODY
   Everything from here on is driven by MO_* above: one stride of walking
   recorded in the lab, so the figure on the slide is a person who actually
   walked, and the force vector is the one the plate actually measured.

   Body axes: x is the direction of travel, y is to the subject's left,
   z is up. Every plane and every force component is named against those.
   ============================================================ */

/* ---------------- the people -----------------------------------------------
   Drawn live in 3D by ../../hub/people.js (MakeHuman body, CC0). Walking, running,
   the squat and the jumps are measured; the other movements are solved from the
   positions of the hands and the feet. Where 3D cannot be drawn a simple body of
   round limbs takes its place. */
window.CAST = {"walk": "kenji", "stand": "priya"};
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
  ad = ad.map(function (q) { return { b: q[0], ax: [0, 1, 0], a: q[1] }; }); var B = P3.body('stand', 0, { who: W, add: ad, ri: [1, 0, 0], up: [0, 0, 1] }), low = function (F) { return Math.min(F('heelR')[1], F('toeR')[1], F('heelL')[1], F('toeL')[1]); }, FB = function (n) { return B.j[n]; }, z0 = low(F0), t = low(T), bl = low(FB), ht = hm(T), hb = hm(FB), k = Math.max(.90, Math.min(1.12, (ht[1] - t) / Math.max(.2, hb[1] - bl))), fl = t - (o.sole == null ? .035 : o.sole), Sk = S * k; if (o.big) Sk *= o.big;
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

/* draw the measured skeleton at phase p through a projector */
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

/* drag anywhere on the figure to turn it. data-prevent-swipe keeps reveal's
   own swipe handler from eating the gesture. */
function dragRotate(cv, st, redraw) {
  cv.setAttribute('data-prevent-swipe', '');
  cv.style.cursor = 'grab';
  cv.style.touchAction = 'none';
  var down = false, lx = 0, ly = 0;
  cv.addEventListener('pointerdown', function (e) {
    down = true; lx = e.clientX; ly = e.clientY; cv.style.cursor = 'grabbing';
    if (cv.setPointerCapture && e.pointerId != null) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!down) return;
    st.az -= (e.clientX - lx) * 0.011;
    st.tilt = Math.max(-0.05, Math.min(1.15, st.tilt + (e.clientY - ly) * 0.006));
    lx = e.clientX; ly = e.clientY;
    e.preventDefault();
    redraw();
  });
  function up() { down = false; cv.style.cursor = 'grab'; }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', up);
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

var PLANES = [
  { k: 'sagittal', n: 'sagittal', col: 'ACC',
    t: 'Divides left from right. Flexion and extension happen in it — walking, ' +
       'running, a squat. It is normal to the <b>y</b> axis.' },
  { k: 'frontal', n: 'frontal', col: 'GRN',
    t: 'Divides front from back. Abduction and adduction happen in it — a side ' +
       'lunge, a lateral step. It is normal to the <b>x</b> axis.' },
  { k: 'transverse', n: 'transverse', col: 'BLUE',
    t: 'Divides top from bottom. Rotation happens in it — a golf swing, a pivot. ' +
       'It is normal to the <b>z</b> axis.' }
];

D.register('planes3d', function (node, d) {
  var port = D.portrait(), wrap = el('div', 'iwrap p3'), stage = el('div', 'istage'), cv = el('canvas'), side = el('div', 'p3-side'), ctl = el('div', 'ictls');
  stage.appendChild(cv); wrap.appendChild(stage); wrap.appendChild(side); wrap.appendChild(ctl); node.appendChild(wrap);
  var ax = new Axes(cv, { w: port ? 430 : 640, h: port ? 460 : 500, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  if (port) cv.style.maxWidth = '680px';
  var pick = 'all', p = 0.14, st = { az: -0.62, tilt: 0.36 }, cards = {};

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, S = H * 0.435, pel = mo('pelvis', p), ox = pel[0], oy = pel[1], oz = pel[2];
    ax.clear();
    var P0 = view3(st.az, st.tilt, S, W * 0.5, H * 0.49), P = function (x, y, z) { return P0(x - ox, y - oy, z - oz); }, R = .62, TOP = 2.0;
    function face(pts, col, a) { c.save(); c.beginPath(); pts.forEach(function (v, i) { var s = P(v[0], v[1], v[2]); c[i ? 'lineTo' : 'moveTo'](s.x, s.y); }); c.closePath(); c.fillStyle = col; c.globalAlpha = a; c.fill(); c.globalAlpha = Math.min(1, a * 2.6); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.restore(); }
    /* each plane in two halves, the far one behind the body and the near one in front */
    function halves(k) {
      if (k === 'sagittal') return [-1, 1].map(function (q) { return { d: P(ox + q * R / 2, oy, oz).d, pts: [[ox, oy, 0], [ox + q * R, oy, 0], [ox + q * R, oy, TOP], [ox, oy, TOP]] }; });
      if (k === 'frontal') return [-1, 1].map(function (q) { return { d: P(ox, oy + q * R / 2, oz).d, pts: [[ox, oy, 0], [ox, oy + q * R, 0], [ox, oy + q * R, TOP], [ox, oy, TOP]] }; });
      return [-1, 1].map(function (q) { var s = Math.sin(st.az), co = Math.cos(st.az), al = Math.abs(co) > Math.abs(s); var g = al ? co : s;
        var pts = al ? [[ox - R, oy, oz], [ox + R, oy, oz], [ox + R, oy + q * R, oz], [ox - R, oy + q * R, oz]] : [[ox, oy - R, oz], [ox, oy + R, oz], [ox + q * R, oy + R, oz], [ox + q * R, oy - R, oz]];
        return { d: P(ox, oy, oz).d + q * g, pts: pts }; });
    }
    var mid = P(ox, oy, oz).d, F = [];
    moFloor(c, P, K, ox, 0.62, 0.45);
    PLANES.forEach(function (pl) { if (pick !== 'all' && pick !== pl.k) return; halves(pl.k).forEach(function (h) { F.push([h.d, h.pts, K[pl.col], pick === pl.k ? .3 : .17]); }); });
    F.sort(function (a, b) { return a[0] - b[0]; });
    F.forEach(function (f) { if (f[0] <= mid) face(f[1], f[2], f[3]); });
    moDraw(c, P, p, { S: S, mid: 1, who: 'amara' });
    F.forEach(function (f) { if (f[0] > mid) face(f[1], f[2], f[3] * .7); });
    [[[-0.66, 0, 0], [0.72, 0, 0], 'ACC', 'x'], [[0, 0.66, 0], [0, -0.72, 0], 'GRN', 'y'], [[0, 0, -oz], [0, 0, 2.12 - oz], 'BLUE', 'z']].forEach(function (a) {
      var s = P(a[0][0] + ox, a[0][1] + oy, a[0][2] + oz), e = P(a[1][0] + ox, a[1][1] + oy, a[1][2] + oz);
      c.globalAlpha = .9; arrow(c, s.x, s.y, e.x, e.y, { color: K[a[2]], width: 3 }); c.globalAlpha = 1;
      var L = Math.hypot(e.x - s.x, e.y - s.y) || 1; label(c, a[3], e.x + (e.x - s.x) / L * 15, e.y + (e.y - s.y) / L * 15, { color: K[a[2]], size: 22, align: 'center' });
    });
    PLANES.forEach(function (pl) { cards[pl.k].classList.toggle('on', pick === pl.k); cards[pl.k].style.setProperty('--pc', K[pl.col]); });
  }
  PLANES.forEach(function (pl) {
    var b = el('button', 'p3-c'); b.innerHTML = '<b>' + pl.n + ' plane</b><span>' + pl.t + '</span>';
    b.addEventListener('click', function () { pick = pick === pl.k ? 'all' : pl.k; draw(); });
    cards[pl.k] = b; side.appendChild(b);
  });
  slider(ctl, 'Turn the body', -180, 180, 1, st.az * 180 / Math.PI, function (v) { return pmin(fmt(v, 0)) + '°'; }, function (v) { st.az = v * Math.PI / 180; draw(); });
  dragRotate(cv, st, draw);
  node._draw = draw; draw();
});


/* ============================================================
   10. ONE FORCE, THREE COMPONENTS
   The same measured stride, with the force the plate recorded under the
   right foot drawn where it acted, and split along the three body axes.
   ============================================================ */
D.register('grf3d', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 860 : 470,
                            padl: 72, padr: 26, padt: 16, padb: 46 });
  var out = readout(u.ctl);
  var p = 0.15, playing = false, raf, last = 0;
  var st = { az: -0.58, tilt: 0.34 };
  var BW = MO_MASS * G;

  var COMPS = [
    { i: 2, lab: 'vertical  z (N)', col: 'BLUE' },
    { i: 0, lab: 'fore–aft  x (N)', col: 'ACC' },
    { i: 1, lab: 'side–side  y (N)', col: 'GRN' }
  ];
  /* landscape puts the figure beside the traces; a phone stacks them. */
  function bands(H) {
    return port
      ? [{ pt: 356, pb: 360 }, { pt: 524, pb: 206 }, { pt: 680, pb: 50 }]
      : [{ pt: 14, pb: 334 }, { pt: 156, pb: 192 }, { pt: 298, pb: 50 }];
  }
  var SER = (function () {
    var s = [[], [], []], i, j;
    for (i = 0; i < MO_N; i++) for (j = 0; j < 3; j++) s[j].push(MO_G[i * 6 + j]);
    return s;
  })();

  function scene(c, K, W, H) {
    var S = port ? 150 : 205;
    var pel = mo('pelvis', p);
    var P0 = view3(st.az, st.tilt, S, port ? W * 0.5 : W * 0.2, port ? 172 : 236);
    var P = function (x, y, z) { return P0(x - pel[0], y, z - 0.95); };

    moFloor(c, P, K, pel[0], 0.6, 0.4);
    moDraw(c, P, p, { S: S });

    var g = moG(p);
    if (!g.on) {
      label(c, 'right foot in the air', W * 0.20, H * 0.94,
            { color: K.MUT, size: 16, align: 'center' });
      return;
    }
    var k = 0.95 / 900;                        /* metres of arrow per newton */
    var O = P(g.C[0], g.C[1], 0);
    var R = P(g.C[0] + g.F[0] * k, g.C[1] + g.F[1] * k, g.F[2] * k);
    var Zp = P(g.C[0], g.C[1], g.F[2] * k);
    var Xp = P(g.C[0] + g.F[0] * k, g.C[1], 0);
    var Yp = P(g.C[0], g.C[1] + g.F[1] * k, 0);

    c.save();
    c.setLineDash([4, 3]); c.globalAlpha = 0.5; c.lineWidth = 1.2; c.strokeStyle = K.SOFT;
    c.beginPath(); c.moveTo(Zp.x, Zp.y); c.lineTo(R.x, R.y); c.stroke();
    c.restore();
    arrow(c, O.x, O.y, Zp.x, Zp.y, { color: K.BLUE, width: 2.4 });
    if (Math.abs(g.F[0]) > 8) arrow(c, O.x, O.y, Xp.x, Xp.y, { color: K.ACC, width: 2.2 });
    if (Math.abs(g.F[1]) > 6) arrow(c, O.x, O.y, Yp.x, Yp.y, { color: K.GRN, width: 2.2 });
    arrow(c, O.x, O.y, R.x, R.y, { color: K.ACC, width: 5 });
    label(c, fmt(Math.hypot(g.F[0], g.F[1], g.F[2]), 0) + ' N', R.x + 10, R.y - 4,
          { color: K.ACC, size: 17, plate: true });
  }

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H;
    ax.clear();
    scene(c, K, W, H);

    ax.pl = port ? 66 : 520; ax.pr = port ? 18 : 26;
    var P3 = bands(H);
    COMPS.forEach(function (cp, i) {
      var a = SER[cp.i];
      var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
      var pad = (hi - lo) * 0.18; lo -= pad; hi += pad;
      ax.pt = P3[i].pt; ax.pb = P3[i].pb;
      ax.setRange(0, 1, lo, hi);
      ax.frame({ grid: true, xticks: i === 2 ? [0, 0.25, 0.5, 0.75, 1] : [],
                 yticks: axisTicks(lo, hi), ylabel: cp.lab, ysize: 18,
                 ylabelx: port ? 2 : 450,
                 xlabel: i === 2 ? 'stride (%)' : null,
                 xfmt: function (v) { return fmt(v * 100, 0); },
                 yfmt: function (v) { return fmt(v, 0); } });
      if (lo < 0) ax.poly([[0, 0], [1, 0]], { color: K.SOFT, width: 1 });
      var pts = [], j;
      for (j = 0; j < MO_N; j++) pts.push([j / (MO_N - 1), a[j]]);
      ax.poly(pts, { color: K[cp.col], width: 2.6 });
      ax.poly([[MO_RTO, lo], [MO_RTO, hi]], { color: K.SOFT, width: 1, dash: [3, 4] });
      if (i === 0) label(c, 'toe off', ax.X(MO_RTO) + 5, ax.pt + 12,
                         { color: K.MUT, size: 14, weight: '600' });
      ax.poly([[p, lo], [p, hi]], { color: K.MUT, width: 1, dash: [3, 3] });
      var v = moG(p).F[cp.i];
      ax.dots([[p, v]], { color: K[cp.col], r: 5 });
      label(c, minus(fmt(v, 0)) + ' N', ax.X(p) + 10, ax.Y(v) - 12,
            { color: K[cp.col], size: 15, plate: true });
    });
    var g = moG(p);
    out.innerHTML =
      fmt(p * 100, 0) + '% of the stride &nbsp;·&nbsp; ' +
      (g.on
        ? 'vertical <b class="b">' + fmt(g.F[2], 0) + ' N</b> (' + fmt(g.F[2] / BW, 2) +
          ' BW) · fore–aft <b class="r">' + minus(fmt(g.F[0], 0)) + ' N</b> · side to side ' +
          '<b class="g">' + fmt(g.F[1], 0) + ' N</b>'
        : 'the right foot is in the air — no force on the plate') +
      (g.on && g.F[0] < -8 ? ' &nbsp;·&nbsp; <b>braking</b>' : g.on && g.F[0] > 8 ? ' &nbsp;·&nbsp; <b>pushing forwards</b>' : '') +
      '<span class="hint">One stride of walking measured in the UVic lab. Drag the body to turn it.</span>';
  }

  var s = slider(u.ctl, 'Through the stride', 0, 100, 1, p * 100,
    function (v) { return fmt(v, 0) + ' %'; }, function (v) { p = v / 100; draw(); });
  var pb = playBtn(ctlRow(u.ctl), '▶ Take a step');
  pb.setAttribute('data-unsafe', '1');
  pb.addEventListener('click', function () {
    playing = !playing;
    pb.textContent = playing ? '❚❚ Pause' : '▶ Take a step';
    if (playing) { last = 0; raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf);
  });
  function loop(ts) {
    if (!last) last = ts;
    p += (ts - last) / (MO_STRIDE * 2200);
    if (p > 1) p -= 1;
    last = ts; s.input.value = p * 100; s.sync();
    if (playing) raf = requestAnimationFrame(loop);
  }
  dragRotate(u.cv, st, draw);
  node._stop = function () { playing = false; cancelAnimationFrame(raf); pb.textContent = '▶ Take a step'; };
  node._draw = draw;
  draw();
});


/* ============================================================
   12. INVERSE DYNAMICS AND EMG
   The last step of the lecture, on the measured stride. You cannot put a
   gauge on a living Achilles, so you work backwards: the plate gives the
   force and where it acts, the markers give where the ankle is, and the
   cross product of the two is the moment the plantarflexors had to make.
   Divide by their moment arm and you have a muscle force — provided one
   muscle group made all of it, which is the part EMG speaks to.
   ============================================================ */
function emgSol(p) {
  if (p < 0 || p > 1) return 0;
  return Math.exp(-Math.pow((p - 0.34) / 0.16, 2)) * (p < 0.55 ? 1 : Math.exp(-Math.pow((p - 0.55) / 0.04, 2)));
}
function emgTA(p) {
  if (p < 0 || p > 1) return 0;
  return 0.95 * Math.exp(-Math.pow((p - 0.03) / 0.07, 2)) +
         0.55 * Math.exp(-Math.pow((p - 0.72) / 0.13, 2));
}

D.register('invdyn', function (node, d) {
  var u = build(node);
  var port = D.portrait();
  var ax = new Axes(u.cv, { w: port ? 430 : 1120, h: port ? 860 : 440,
                            padl: 0, padr: 0, padt: 0, padb: 0,
                            xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  var out = readout(u.ctl);
  var p = 0.45, arm = 0.050, co = false;
  var st = { az: 0.02, tilt: 0.06 };
  var TA_PEAK = 22;

  function netM(q) { return Math.max(0, moAnkleM(q)); }
  function agoM(q) { return netM(q) + (co ? TA_PEAK * emgTA(q) : 0); }
  function fMus(q) { return agoM(q) / arm; }
  var MMAX = (function () { var m = 0, i;
    for (i = 0; i < 200; i++) m = Math.max(m, netM(i / 199) + TA_PEAK);
    return m; })();

  function scene(c, K, W, H) {
    var S = port ? 178 : 200;
    var pel = mo('pelvis', p);
    var P0 = view3(st.az, st.tilt, S, port ? W * 0.52 : W * 0.24, port ? 200 : 218);
    var P = function (x, y, z) { return P0(x - pel[0], y, z - 0.95); };

    moFloor(c, P, K, pel[0], 0.45, 0.4);
    moDraw(c, P, p, { S: S, alpha: .8 });

    var g = moG(p);
    var ank = mo('ankR', p), heel = mo('heelR', p);
    var A = P(ank[0], ank[1], ank[2]);
    if (!g.on) {
      label(c, 'swing — nothing to solve', W * 0.20, H * 0.95,
            { color: K.MUT, size: 16, align: 'center' });
      return;
    }
    var k = 0.85 / 900;
    var O = P(g.C[0], g.C[1], 0);
    var R = P(g.C[0] + g.F[0] * k, g.C[1] + g.F[1] * k, g.F[2] * k);
    arrow(c, O.x, O.y, R.x, R.y, { color: K.BLUE, width: 4.6 });
    label(c, fmt(Math.hypot(g.F[0], g.F[2]), 0) + ' N', R.x - 12, R.y - 10,
          { color: K.BLUE, size: 16, align: 'right', plate: true });

    /* the lever the measured force has about the measured ankle */
    var ux = R.x - O.x, uy = R.y - O.y, L = Math.hypot(ux, uy) || 1;
    ux /= L; uy /= L;
    var t = (A.x - O.x) * ux + (A.y - O.y) * uy;
    var fx = O.x + ux * t, fy = O.y + uy * t;
    c.save();
    c.strokeStyle = K.ACC; c.lineWidth = 1.6; c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(fx, fy); c.stroke();
    c.restore();
    label(c, 'GRF lever arm', (A.x + fx) / 2 + 26, (A.y + fy) / 2 - 22,
          { color: K.ACC, size: 14, plate: true });

    /* the Achilles, and the force the moment implies */
    var Hi = P(heel[0], heel[1], heel[2] + 0.02);
    var Cp = P(ank[0] - 0.045, ank[1], ank[2] + 0.30);
    c.save();
    c.strokeStyle = K.MUT; c.globalAlpha = 0.75; c.lineWidth = 7;
    c.beginPath(); c.moveTo(Hi.x, Hi.y); c.lineTo(Cp.x, Cp.y); c.stroke();
    c.restore();
    var mx = Cp.x - Hi.x, my = Cp.y - Hi.y, ML = Math.hypot(mx, my) || 1;
    var F = fMus(p), msc = (S * 0.85) / (MMAX / 0.030);
    arrow(c, Hi.x, Hi.y, Hi.x + mx / ML * F * msc, Hi.y + my / ML * F * msc,
          { color: K.ORG, width: 4.6 });
    label(c, fmt(F, 0) + ' N', Hi.x + mx / ML * F * msc - 10,
          Hi.y + my / ML * F * msc - 8, { color: K.ORG, size: 16, align: 'right', plate: true });
    label(c, 'd = ' + fmt(arm * 100, 1) + ' cm', A.x - 16, A.y - 30,
          { color: K.ORG, size: 14, align: 'right', plate: true });

    c.save(); c.fillStyle = K.INK;
    c.beginPath(); c.arc(A.x, A.y, 5, 0, 7); c.fill(); c.restore();
    label(c, 'ankle', A.x + 12, A.y + 16, { color: K.MUT, size: 14, plate: true });
  }

  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H;
    ax.clear();
    scene(c, K, W, H);

    ax.pl = port ? 70 : 600; ax.pr = port ? 18 : 26;
    var i, pts;
    var LBX = port ? 2 : 528;

    ax.pt = port ? 420 : 16; ax.pb = port ? 268 : 250;
    ax.setRange(0, 1, 0, Math.ceil(MMAX / 25) * 25);
    ax.frame({ grid: true, xticks: [], yticks: axisTicks(0, MMAX),
               ylabel: 'ankle moment (N·m)', ysize: 16, ylabelx: LBX,
               yfmt: function (v) { return fmt(v, 0); } });
    pts = [];
    for (i = 0; i < 120; i++) pts.push([i / 119, netM(i / 119)]);
    ax.poly(pts, { color: K.ACC, width: 2.6 });
    if (co) {
      pts = [];
      for (i = 0; i < 120; i++) pts.push([i / 119, agoM(i / 119)]);
      ax.poly(pts, { color: K.ORG, width: 2, dash: [5, 3] });
      label(c, 'what the plantarflexors really made', ax.X(0.02), ax.Y(MMAX * 0.94),
            { color: K.ORG, size: 14 });
    }
    ax.poly([[p, 0], [p, MMAX]], { color: K.MUT, width: 1, dash: [3, 3] });
    ax.dots([[p, netM(p)]], { color: K.ACC, r: 5 });

    var top = Math.max(400, MMAX / arm * 1.05);
    ax.pt = port ? 624 : 222; ax.pb = 52;
    ax.setRange(0, 1, 0, top);
    ax.frame({ grid: true, xticks: [0, 0.25, 0.5, 0.75, 1], yticks: axisTicks(0, top),
               xlabel: 'stride (%)', ylabel: 'muscle force (N)', ysize: 16,
               ylabelx: LBX,
               xfmt: function (v) { return fmt(v * 100, 0); },
               yfmt: function (v) { return fmt(v, 0); } });
    pts = [];
    for (i = 0; i < 120; i++) pts.push([i / 119, fMus(i / 119)]);
    ax.poly(pts, { color: K.ORG, width: 2.8 });
    var e1 = [], e2 = [];
    for (i = 0; i < 120; i++) {
      e1.push([i / 119, emgSol(i / 119) * top * 0.9]);
      e2.push([i / 119, emgTA(i / 119) * top * 0.9]);
    }
    ax.poly(e1, { color: K.GRN, width: 1.8, dash: [5, 3] });
    if (co) ax.poly(e2, { color: K.BLUE, width: 1.8, dash: [5, 3] });
    label(c, 'soleus EMG (illustrative)', ax.X(0.02), ax.Y(top * 0.96),
          { color: K.GRN, size: 14 });
    if (co) label(c, 'tibialis anterior EMG', ax.X(0.60), ax.Y(top * 0.96),
                  { color: K.BLUE, size: 14 });
    ax.poly([[p, 0], [p, top]], { color: K.MUT, width: 1, dash: [3, 3] });
    ax.dots([[p, fMus(p)]], { color: K.ORG, r: 5 });

    var g = moG(p);
    out.innerHTML =
      fmt(p * 100, 0) + '% of the stride &nbsp;·&nbsp; ' +
      (g.on
        ? 'measured force <b class="b">' + fmt(Math.hypot(g.F[0], g.F[2]), 0) +
          ' N</b> → ankle moment <b class="r">' + fmt(netM(p), 0) + ' N·m</b> ÷ moment arm <b>' +
          fmt(arm * 100, 1) + ' cm</b> = plantarflexor force <b>' + fmt(fMus(p), 0) + ' N</b> (' +
          fmt(fMus(p) / (MO_MASS * G), 1) + ' body weights)'
        : 'the right foot is in the air — no force, no moment, nothing to solve') +
      '';
  }

  var sP = slider(u.ctl, 'Through the stride', 0, 100, 1, p * 100,
    function (v) { return fmt(v, 0) + ' %'; }, function (v) { p = v / 100; draw(); });
  slider(u.ctl, 'Achilles moment arm', 3, 7, 0.1, arm * 100,
    function (v) { return fmt(v, 1) + ' cm'; }, function (v) { arm = v / 100; draw(); });
  var r = ctlRow(u.ctl);
  var cb = el('button', 'ibtn', 'Add antagonist co-contraction');
  cb.addEventListener('click', function () {
    co = !co; cb.classList.toggle('on', co);
    cb.textContent = co ? 'Without the antagonist' : 'Add antagonist co-contraction';
    draw();
  });
  r.appendChild(cb);
  dragRotate(u.cv, st, draw);
  node._draw = draw;
  draw();
});


/* --- the four clips on one slide, started together --- */
D.register('playall', function (node) {
  var b = playBtn(node, '▶ Play all four'), on = false;
  function vids() { return Array.prototype.slice.call(node.closest('section').querySelectorAll('video')); }
  function face() { b.textContent = on ? '❚❚ Pause all four' : '▶ Play all four'; }
  b.setAttribute('data-unsafe', '1');
  b.addEventListener('click', function () {
    on = !on;
    vids().forEach(function (v) { if (on) { v.muted = true; if (v.ended) v.currentTime = 0; var q = v.play(); if (q && q.catch) q.catch(function () {}); } else v.pause(); });
    face();
  });
  node._stop = function () { on = false; vids().forEach(function (v) { v.pause(); }); face(); };
  node._draw = function () {};
});

/* --- the same muscle held at three lengths, stimulated once at each ---
   The gauge sits between the tendon and the wall, so it reads the force. */
D.register('lengths', function (node) {
  var port = D.portrait(), u = build(node), t = 9, raf = null, t0 = 0;
  var ax = new Axes(u.cv, { w: port ? 430 : 700, h: port ? 420 : 300, padl: 0, padr: 0, padt: 0, padb: 0, xmin: 0, xmax: 1, ymin: 0, ymax: 1, fluid: false });
  u.ctl.parentNode.removeChild(u.ctl);
  var R = [{ L: .50, F: .62, c: 'BLUE', n: 'short' }, { L: .70, F: 1, c: 'GRN', n: 'middle' }, { L: .92, F: .50, c: 'VIO', n: 'long' }];
  function force(q) { return q <= 0 ? 0 : q < .5 ? Math.pow(Math.sin(q * Math.PI), 1.5) : Math.exp(-Math.pow((q - .5) / .42, 2)); }
  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, top = 34, rh = (H - top) / 3, x0 = 22, full = port ? 190 : 330, gx = port ? 270 : 470, gw = W - gx - 14, dark = !light(); ax.clear();
    label(c, 'the same muscle at three lengths', x0 - 8, 14, { color: K.MUT, size: port ? 13 : 16 }); label(c, port ? 'force' : 'force at the strain gauge', gx, 14, { color: K.MUT, size: port ? 13 : 16 });
    R.forEach(function (r, i) {
      var y = top + rh * (i + .56), L = full * r.L, on = force(t - .25), f = on * r.F, th = (port ? 19 : 23) * (1.18 - r.L * .42) * (1 + .10 * on), xm = x0 + 16, xe = xm + L, col = K[r.c];
      function wall(x, s) { c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 19); c.lineTo(x, y + 19); c.stroke(); c.lineWidth = 1.3; for (var k = -2; k < 3; k++) { c.beginPath(); c.moveTo(x, y + k * 8 + 4); c.lineTo(x + s * 8, y + k * 8 - 3); c.stroke(); } }
      var we = xe + (port ? 44 : 62); wall(x0, -1); wall(we, 1);
      c.strokeStyle = dark ? '#d8ccb0' : '#d9cba6'; c.lineWidth = 7; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0, y); c.lineTo(we, y); c.stroke();
      var g = c.createLinearGradient(0, y - th, 0, y + th); g.addColorStop(0, '#d8796b'); g.addColorStop(.5, on > .05 ? '#c03a2c' : '#b4483b'); g.addColorStop(1, '#8c2f26');
      c.fillStyle = g; c.beginPath(); c.moveTo(xm - 6, y); c.bezierCurveTo(xm + L * .16, y - th * 1.28, xe - L * .16, y - th * 1.28, xe + 6, y); c.bezierCurveTo(xe - L * .16, y + th * 1.28, xm + L * .16, y + th * 1.28, xm - 6, y); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(255,225,215,.35)'; c.lineWidth = 1.1; for (var k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(xm, y); c.quadraticCurveTo(xm + L / 2, y + k * th * .46, xe, y); c.stroke(); } c.restore();
      c.fillStyle = K.ORG; c.strokeStyle = K.PLATE; c.lineWidth = 2; var sx = (xe + 6 + we) / 2; c.fillRect(sx - 10, y - 10, 20, 20); c.strokeRect(sx - 10, y - 10, 20, 20);
      /* the stimulus */
      var hot = t > .05 && t < .45; c.strokeStyle = c.fillStyle = hot ? K.ACC : K.MUT; c.lineWidth = hot ? 3 : 2; var sm = xm + L * .5, sy = y - th - (port ? 15 : 15);
      c.beginPath(); c.moveTo(sm - 16, sy); c.lineTo(sm - 6, sy); c.lineTo(sm - 6, sy - 10); c.lineTo(sm + 5, sy - 10); c.lineTo(sm + 5, sy); c.lineTo(sm + 15, sy); c.stroke(); c.beginPath(); c.moveTo(sm, sy + 4); c.lineTo(sm, y - th * .55); c.stroke(); c.beginPath(); c.arc(sm, y - th * .5, 3.4, 0, 7); c.fill();
      if (!i) { label(c, 'stimulus', sm + 22, sy - 4, { color: hot ? K.ACC : K.MUT, size: port ? 12 : 15 }); label(c, 'strain gauge', we + 14, y, { color: K.ORG, size: port ? 12 : 15 }); }
      /* its force */
      var bh = rh * .74, by = y + bh * .46; c.strokeStyle = K.SOFT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, by); c.lineTo(gx + gw, by); c.stroke();
      c.strokeStyle = col; c.lineWidth = 3.4; c.lineJoin = 'round'; c.beginPath(); var n = 90, T = Math.min(t, 2);
      for (var j = 0; j <= n * T / 2; j++) { var q = j / n * 2, px = gx + q / 2 * gw, py = by - force(q - .25) * r.F * bh * .96; j ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
      if (t < 2) { c.fillStyle = col; c.beginPath(); c.arc(gx + t / 2 * gw, by - f * bh * .96, 4.5, 0, 7); c.fill(); }
      label(c, r.n, gx + gw, by - bh * .82, { color: col, size: port ? 13 : 16, align: 'right' });
    });
  }
  function loop(ts) { if (!t0) t0 = ts; t = (ts - t0) / 1300 % 3.4; draw(); raf = requestAnimationFrame(loop); }
  node._start = function () { cancelAnimationFrame(raf); if (/print-pdf/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches) return; t0 = 0; raf = requestAnimationFrame(loop); };
  node._stop = function () { cancelAnimationFrame(raf); t = 9; draw(); };
  node._draw = draw; draw();
});

/* --- a push against the ground, split along three axes ---------------
   The body is the measured step at push-off. The force is an example with its
   sideways and forward parts large enough to see, so it carries no numbers. */
D.register('forces3d', function (node) {
  var b = board(node, 600, 520, 430, 500), ax = b.ax, p = .47, st = { az: -.70, tilt: .30 };
  b.out.parentNode.removeChild(b.out);
  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, S = H * .43, pel = mo('pelvis', p), ox = pel[0], oy = pel[1], oz = pel[2]; ax.clear();
    var P0 = view3(st.az, st.tilt, S, W * .5, H * .49), P = function (x, y, z) { return P0(x - ox, y - oy, z - oz); }, R = .62, TOP = 1.95;
    function quad(q, col, a) { c.save(); c.beginPath(); q.forEach(function (v, i) { var s = P(v[0], v[1], v[2]); c[i ? 'lineTo' : 'moveTo'](s.x, s.y); }); c.closePath(); c.fillStyle = col; c.globalAlpha = a; c.fill(); c.globalAlpha = a * 3.2; c.strokeStyle = col; c.lineWidth = 1.6; c.stroke(); c.restore(); }
    moFloor(c, P, K, ox, .62, .45);
    quad([[ox - R, oy, 0], [ox + R, oy, 0], [ox + R, oy, TOP], [ox - R, oy, TOP]], K.ACC, .09); quad([[ox, oy - R, 0], [ox, oy + R, 0], [ox, oy + R, TOP], [ox, oy - R, TOP]], K.GRN, .09); quad([[ox - R, oy - R, oz], [ox + R, oy - R, oz], [ox + R, oy + R, oz], [ox - R, oy + R, oz]], K.BLUE, .08);
    moDraw(c, P, p, { S: S, alpha: .92, who: 'mateo' });
    /* the force on the back foot */
    var g = moG(p), O = [g.C[0], g.C[1], 0], F = [.42, .34, .92];
    function at(x, y, z) { var q = P(O[0] + x * F[0], O[1] + y * F[1], z * F[2]); return [q.x, q.y]; }
    c.save(); c.strokeStyle = K.MUT; c.lineWidth = 1.6; c.setLineDash([5, 4]);
    [[[1, 0, 0], [1, 1, 0]], [[0, 1, 0], [1, 1, 0]], [[1, 1, 0], [1, 1, 1]], [[0, 0, 1], [1, 0, 1]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 1]]].forEach(function (e) { var u = at.apply(null, e[0]), v = at.apply(null, e[1]); c.beginPath(); c.moveTo(u[0], u[1]); c.lineTo(v[0], v[1]); c.stroke(); }); c.restore();
    var o = at(0, 0, 0);
    [[[1, 0, 0], K.ACC, 'Fx'], [[0, 1, 0], K.GRN, 'Fy'], [[0, 0, 1], K.BLUE, 'Fz']].forEach(function (q) { var e = at.apply(null, q[0]); arrow(c, o[0], o[1], e[0], e[1], { color: q[1], width: 5.5 }); var L = Math.hypot(e[0] - o[0], e[1] - o[1]) || 1; label(c, q[2], e[0] + (e[0] - o[0]) / L * 18, e[1] + (e[1] - o[1]) / L * 16, { color: q[1], size: 21, align: 'center', plate: true }); });
    var e = at(1, 1, 1); arrow(c, o[0], o[1], e[0], e[1], { color: K.INK, width: 7 }); label(c, 'F', e[0] + (e[0] < o[0] ? -16 : 16), e[1] - 8, { size: 25, align: 'center', plate: true });
  }
  slider(b.ctl, 'Turn the body', -180, 180, 1, st.az * 180 / Math.PI, function (v) { return pmin(fmt(v, 0)) + '°'; }, function (v) { st.az = v * Math.PI / 180; draw(); });
  dragRotate(b.u.cv, st, draw);
  node._draw = draw; draw();
});

/* --- the centre of pressure along the foot, and the step it belongs to ---
   The path is the one on the original drawing (A to H), seen from above, the
   heel on the left. The body and its force are the measured step. */
D.register('coppath', function (node) {
  var b = board(node, 1130, 404, 430, 690), ax = b.ax, u = .30, on = false, raf = null, last = 0;
  b.out.parentNode.removeChild(b.out); var SM = {};
  var PT = [[.03, .60], [.155, .755], [.29, .82], [.435, .735], [.58, .54], [.70, .33], [.83, .165], [.955, .16]], EV = [[0, 'heel strike'], [.29, 'foot flat'], [.67, 'heel lift'], [1, 'toe off']];
  function path(q) {                    /* q runs along the foot, 0 heel to 1 toe */
    var n = PT.length - 1, f = Math.max(0, Math.min(.99999, q)) * n, i = Math.floor(f), t = f - i, a = PT[Math.max(0, i - 1)], p = PT[i], r = PT[i + 1], s = PT[Math.min(n, i + 2)];
    function cr(k) { return .5 * (2 * p[k] + (r[k] - a[k]) * t + (2 * a[k] - 5 * p[k] + 4 * r[k] - s[k]) * t * t + (3 * p[k] - a[k] - 3 * r[k] + s[k]) * t * t * t); }
    return [cr(0), cr(1)];
  }
  function draw() {
    var c = ax.c, K = C(), W = ax.W, H = ax.H, port = b.port, B = bodyCols(), x0 = port ? 10 : 20, y0 = port ? 40 : 42, fw = port ? 410 : 600, fh = fw * .37, X = function (v) { return x0 + v * fw; }, Y = function (v) { return y0 + v * fh; }, i; ax.clear();
    /* the sole */
    function sole() {
      c.beginPath(); c.moveTo(X(0), Y(.56)); c.bezierCurveTo(X(-.012), Y(.24), X(.10), Y(.15), X(.20), Y(.20)); c.bezierCurveTo(X(.32), Y(.27), X(.42), Y(.27), X(.52), Y(.18)); c.bezierCurveTo(X(.62), Y(.05), X(.72), Y(-.02), X(.82), Y(.02));
      c.bezierCurveTo(X(.86), Y(.05), X(.875), Y(.12), X(.868), Y(.24)); c.bezierCurveTo(X(.862), Y(.45), X(.842), Y(.66), X(.775), Y(.86)); c.bezierCurveTo(X(.72), Y(.985), X(.60), Y(1.0), X(.46), Y(.965)); c.bezierCurveTo(X(.30), Y(.93), X(.20), Y(.92), X(.12), Y(.87)); c.bezierCurveTo(X(.04), Y(.82), X(.004), Y(.72), X(0), Y(.56)); c.closePath();
    }
    var TOE = [[.925, .125, .078, .135, 0], [.905, .345, .052, .088, .12], [.880, .505, .046, .078, .22], [.848, .655, .043, .072, .34], [.803, .790, .042, .070, .5]];
    function toes(f) { TOE.forEach(function (q) { c.beginPath(); c.ellipse(X(q[0]), Y(q[1]), q[2] * fw, q[3] * fh, q[4], 0, 7); f(); }); }
    c.fillStyle = B.skin; c.strokeStyle = B.skin2; c.lineWidth = 2; toes(function () { c.fill(); c.stroke(); }); sole(); c.fill(); c.stroke();
    /* where the load is now */
    var q = path(u), R = (u < .12 ? .10 : .155) * fw, g;
    [false, true].forEach(function (t) { c.save(); if (t) { c.beginPath(); TOE.forEach(function (z) { c.moveTo(X(z[0]) + z[2] * fw, Y(z[1])); c.ellipse(X(z[0]), Y(z[1]), z[2] * fw, z[3] * fh, z[4], 0, 7); }); } else sole(); c.clip(); g = c.createRadialGradient(X(q[0]), Y(q[1]), 0, X(q[0]), Y(q[1]), R); g.addColorStop(0, 'rgba(214,48,32,.92)'); g.addColorStop(.35, 'rgba(240,170,50,.80)'); g.addColorStop(.68, 'rgba(60,160,170,.50)'); g.addColorStop(1, 'rgba(40,90,190,0)'); c.fillStyle = g; c.fillRect(X(q[0]) - R, Y(q[1]) - R, 2 * R, 2 * R); c.restore(); });
    /* the path */
    c.strokeStyle = '#1c1c1a'; c.lineWidth = 3; c.setLineDash([7, 5]); c.beginPath(); for (i = 0; i <= 120; i++) { var z = path(i / 120); c.lineTo(X(z[0]), Y(z[1])); } c.stroke(); c.setLineDash([]);
    PT.forEach(function (p, n) { var a = X(p[0]), y = Y(p[1]), r = port ? 4.5 : 6; c.lineWidth = 2.6; c.beginPath(); c.moveTo(a - r, y - r); c.lineTo(a + r, y + r); c.moveTo(a + r, y - r); c.lineTo(a - r, y + r); c.stroke(); label(c, 'ABCDEFGH'[n], a, y0 - 20, { color: K.INK, size: port ? 14 : 18, align: 'center' }); c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .55; c.lineWidth = 1.2; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(a, y0 - 9); c.lineTo(a, y - 10); c.stroke(); c.restore(); });
    c.fillStyle = K.ACC; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(X(q[0]), Y(q[1]), port ? 9 : 11, 0, 7); c.fill(); c.stroke();
    /* the step under it */
    var S1 = port ? 48 : 46, gy = y0 + fh + (port ? 26 : 20) + S1 * 1.9, now = 0, best = 9; c.strokeStyle = K.SOFT; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, gy); c.lineTo(x0 + fw, gy); c.stroke();
    var FG = [0, .29, .48, .67, 1]; FG.forEach(function (v, n) { if (Math.abs(v - u) < best) { best = Math.abs(v - u); now = n; } });
    FG.forEach(function (v, n) {
      var pp = Math.min(.585, .012 + v * .575), pel = mo('pelvis', pp), P0 = view3(0, 0, S1, X(Math.max(.065, Math.min(.935, v))), gy), P = function (x, y, z) { return P0(x - pel[0], y, z); };
      keep3(c, SM, n, X(Math.max(.065, Math.min(.935, v))) - S1 * .8, gy - S1 * 2, S1 * 1.6, S1 * 2.15, n === now ? 1 : .32, function (k, x, y) { var P1 = view3(0, 0, S1, x + S1 * .8, y + S1 * 2); moDraw(k, function (a, b, z) { return P1(a - pel[0], b, z); }, pp, { S: S1, who: 'sofia' }); });
    });
    EV.forEach(function (e) { label(c, e[1], e[0] === 0 ? x0 : e[0] === 1 ? x0 + fw : X(e[0]), gy + 18, { color: K.MUT, size: port ? 13 : 16, align: e[0] === 0 ? 'left' : e[0] === 1 ? 'right' : 'center' }); });
    /* the same moment, large, with the ground reaction force */
    var S = port ? 158 : 190, pp = .012 + u * .575, pel = mo('pelvis', pp), hr = mo('heelR', .2), Bx = port ? W * .42 : 890, By = port ? H - 22 : H - 24, P1 = view3(0, 0, S, Bx, By), PP = function (x, y, z) { return P1(x - (hr[0] + .02), y, z); };
    c.strokeStyle = K.INK; c.lineWidth = 3; c.beginPath(); c.moveTo(port ? 10 : 710, By + 3); c.lineTo(W - 10, By + 3); c.stroke(); c.save(); c.beginPath(); c.rect(port ? 0 : 700, port ? gy + 30 : 0, W, H); c.clip(); moDraw(c, PP, pp, { S: S, who: 'sofia' }); c.restore();
    var G1 = moG(Math.min(.588, pp)), kF = .95 / 900, o = PP(G1.C[0], 0, 0), e = PP(G1.C[0] + G1.F[0] * kF, 0, G1.F[2] * kF); if (G1.F[2] > 40) { arrow(c, o.x, o.y, e.x, e.y, { color: K.ACC, width: 6 }); }
    c.fillStyle = K.ACC; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, 8, 0, 7); c.fill(); c.stroke();
    label(c, port ? 'GRF vector' : 'GRF vector', port ? W - 8 : 722, port ? gy + 58 : 26, { color: K.ACC, size: port ? 16 : 20, align: port ? 'right' : 'left' });
  }
  var s = slider(b.ctl, 'Through the step', 0, 100, 1, u * 100, function (v) { return fmt(v, 0) + ' %'; }, function (v) { if (!on) { u = v / 100; draw(); } });
  ['pointerdown', 'keydown'].forEach(function (e) { s.input.addEventListener(e, function () { pause(); }); });
  var pb = playBtn(ctlRow(b.ctl), '▶ Play'); pb.setAttribute('data-unsafe', '1');
  function pause() { if (!on) return; on = false; cancelAnimationFrame(raf); pb.textContent = '▶ Play'; }
  function play() { if (on) return; on = true; last = 0; pb.textContent = '❚❚ Pause'; raf = requestAnimationFrame(loop); }
  function loop(ts) { if (!on) return; var d = last ? (ts - last) / 1000 : 0; last = ts; u += d / 3.2; if (u > 1.12) u = 0; var v = u; u = Math.min(1, u); s.quiet(u * 100); draw(); u = v; raf = requestAnimationFrame(loop); }
  pb.addEventListener('click', function () { on ? pause() : play(); if (u > 1) u = 1; });
  node._start = function () { if (/print-pdf/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches) return; play(); };
  node._stop = function () { pause(); u = .30; s.quiet(30); draw(); };
  node._draw = draw; draw();
});

D.boot();

})();
