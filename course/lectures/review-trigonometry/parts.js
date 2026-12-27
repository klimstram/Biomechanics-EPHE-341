/* ============================================================
   PARTS: one force, its horizontal and vertical parts, and which of them
   takes the cosine. Loaded after deck-core.js and before in1a.js, whose last
   line starts every widget. The second button moves the angle, not the force:
   the arrow and both answers stay put while sine and cosine change places.
   ============================================================ */
(function () {
'use strict';
var D = window.DECK, R = Math.PI / 180, F = 200;
D.register('parts', function (node) {
  var port = D.portrait(), u = D.build(node, {}), S = { th: 30, from: 'h' };
  var ax = new D.Axes(u.cv, { w: port ? 460 : 1040, h: port ? 640 : 372, padl: 0, padr: 0, padt: 0, padb: 0, fluid: true });
  var c = ax.c, col = function () { return D.theme ? D.theme() : (D.C ? D.C() : D.colors()); };

  function text(s, x, y, o) {
    o = o || {}; c.save(); c.font = (o.w || 650) + ' ' + (o.size || 15) + 'px Inter, ui-sans-serif, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    c.textAlign = o.al || 'center'; c.textBaseline = 'middle';
    if (o.halo) { c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = o.halo; c.strokeText(s, x, y); }
    c.fillStyle = o.col; c.fillText(s, x, y); c.restore();
  }
  function arrow(x0, y0, x1, y1, cl, w, dash) {
    var L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    var ux = (x1 - x0) / L, uy = (y1 - y0) / L, h = Math.min(w * 3.6, L * .6);
    c.save(); c.strokeStyle = c.fillStyle = cl; c.lineWidth = w; c.lineCap = 'round'; if (dash) c.setLineDash([7, 7]);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - ux * h, y1 - uy * h); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * h - uy * h * .5, y1 - uy * h + ux * h * .5); c.lineTo(x1 - ux * h + uy * h * .5, y1 - uy * h - ux * h * .5); c.closePath(); c.fill(); c.restore();
  }
  function draw() {
    var K = col(), a = S.th * R, L = port ? 300 : 300, ox = port ? 70 : 150, oy = port ? 330 : 336;
    var hx = ox + L * Math.cos(a), hy = oy - L * Math.sin(a), H = F * Math.cos(a), V = F * Math.sin(a);
    ax.clear();
    var A = S.from === 'h' ? S.th : 90 - S.th, hs = S.from === 'h';
    /* the line the angle is measured from */
    c.save(); c.strokeStyle = K.MUT; c.globalAlpha = .55; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(ox, oy);
    if (hs) c.lineTo(ox + L + 26, oy); else c.lineTo(ox, oy - L - 14); c.stroke(); c.restore();
    /* the two parts: across from the tail, then up to the tip */
    var next = K.GRN, opp = K.ACC;
    arrow(ox, oy, hs ? hx : ox, hs ? oy : hy, next, 4.5, false);
    arrow(hs ? hx : ox, hs ? oy : hy, hx, hy, opp, 4.5, false);
    arrow(ox, oy, hx, hy, K.BLUE, 6, false);
    /* the angle */
    c.save(); c.strokeStyle = K.VIO || K.BLUE; c.lineWidth = 3; c.beginPath();
    if (hs) c.arc(ox, oy, 52, -a, 0); else c.arc(ox, oy, 52, -Math.PI / 2, -a); c.stroke(); c.restore();
    var m = hs ? a / 2 : (a + Math.PI / 2) / 2; text(A + '°', ox + 80 * Math.cos(m), oy - 80 * Math.sin(m), { col: K.VIO || K.BLUE, size: 19, w: 750, halo: K.PLATE });
    text(F + ' N', (ox + hx) / 2 - 22 * Math.sin(a) * (hs ? 1 : -1), (oy + hy) / 2 - 22 * Math.cos(a) * (hs ? 1 : -1), { col: K.BLUE, size: 19, w: 750, halo: K.PLATE });
    text('next to the angle', hs ? (ox + hx) / 2 : ox - 14, hs ? oy + 20 : (oy + hy) / 2, { col: next, size: 16, al: hs ? 'center' : 'right', halo: K.PLATE });
    text('opposite', hs ? hx + 14 : (ox + hx) / 2, hs ? (oy + hy) / 2 : hy - 18, { col: opp, size: 16, al: hs ? 'left' : 'center', halo: K.PLATE });
    /* the two sums */
    var x = port ? 40 : 590, y = port ? 420 : 96, g = port ? 100 : 118;
    function sum(k, name, fn, val, cl) {
      text(name, x, y + k * g, { col: K.MUT, size: 16.5, al: 'left' });
      text('F ' + fn + ' θ  =  200 ' + fn + ' ' + A + '°', x, y + k * g + 28, { col: cl, size: port ? 19 : 21, w: 700, al: 'left' });
      text('=  ' + val.toFixed(1) + ' N', x + (port ? 262 : 292), y + k * g + 28, { col: K.INK, size: port ? 19 : 21, w: 750, al: 'left' });
    }
    sum(0, 'horizontal part', hs ? 'cos' : 'sin', H, hs ? next : opp);
    sum(1, 'vertical part', hs ? 'sin' : 'cos', V, hs ? opp : next);
  }
  var row = D.el('div', 'ictl-row'); u.ctl.appendChild(row);
  var seg = D.el('div', 'iseg');
  [['h', 'Angle from the horizontal'], ['v', 'Angle from the vertical']].forEach(function (o) {
    var b = D.el('button', 'iseg-b' + (o[0] === S.from ? ' on' : '')); b.type = 'button'; b.textContent = o[1]; b.setAttribute('data-unsafe', '1');
    b.addEventListener('click', function () { S.from = o[0]; Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); }); draw(); });
    seg.appendChild(b);
  });
  row.appendChild(seg);
  D.slider(u.ctl, 'Tilt of the force', 10, 80, 5, S.th, function (v) { return v + '°'; }, function (v) { S.th = v; draw(); });
  node._draw = draw; draw();
});
})();
