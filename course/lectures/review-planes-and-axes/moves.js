/* ============================================================
   The joint-action pictures move.

   Each picture is a still (figs/plate_<action>.png) with its arrows drawn over
   it. This lays the widget's own frames of the same action (figs/j_<action>.png,
   13 in a row, 320 x 460 each) in exactly the same place and runs them from
   the anatomical position to one end, back, and to the other, while its slide
   is showing. data-box is where a frame sits in the picture's own units,
   found by matching the outlines; data-zero is the anatomical frame.
   Click a picture to stop or start the slide. The handout, and anyone who has
   asked for less motion, gets the still.
   ============================================================ */
(function () {
'use strict';
var NS = 'http://www.w3.org/2000/svg', N = 13, W = 320, H = 460;
if (/print-pdf/i.test(location.search)) return;
if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

function build(svg) {
  var still = svg.querySelector('image'), b = svg.getAttribute('data-box').split(' ').map(Number);
  var v = still.getAttribute('width') * 1, clip = document.createElementNS(NS, 'svg');
  /* the still's own frame crops the moving one, as it cropped the still */
  clip.setAttribute('x', still.getAttribute('x')); clip.setAttribute('y', still.getAttribute('y'));
  clip.setAttribute('width', v); clip.setAttribute('height', still.getAttribute('height'));
  clip.setAttribute('viewBox', [still.getAttribute('x'), still.getAttribute('y'), v, still.getAttribute('height')].join(' '));
  var win = document.createElementNS(NS, 'svg');
  win.setAttribute('x', b[0]); win.setAttribute('y', b[1]); win.setAttribute('width', b[2]); win.setAttribute('height', b[3]);
  win.setAttribute('preserveAspectRatio', 'none'); win.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  var im = document.createElementNS(NS, 'image');
  im.setAttribute('width', W * N); im.setAttribute('height', H); im.setAttribute('preserveAspectRatio', 'none');
  win.appendChild(im); clip.appendChild(win);
  svg.insertBefore(clip, still.nextSibling); clip.style.display = 'none';
  /* the two directions' labels: every text but the joint's name, in halves */
  var tx = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return t.getAttribute('font-size') !== '42'; });
  /* low end first; the ankle's three are one word, then two */
  var half = tx.length === 3 ? 1 : tx.length / 2, M = { svg: svg, win: win, zero: +svg.getAttribute('data-zero'), at: -1, ready: false,
    lo: tx.slice(0, half), hi: tx.slice(half) };
  im.addEventListener('load', function () { M.ready = true; still.style.display = 'none'; clip.style.display = ''; });
  im.setAttribute('href', svg.getAttribute('data-mv'));
  svg.style.cursor = 'pointer';
  return M;
}

/* a cycle in seconds: out to the high end, hold, back to the low end, hold, home, hold */
var OUT = 1.15, HOLD = 0.55, REST = 0.35;
function ease(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
function where(t, z) {
  var end = N - 1, legs = [[z, end, OUT], [end, end, HOLD], [end, z, OUT]];
  if (z > 0) legs.push([z, 0, OUT * .8], [0, 0, HOLD], [0, z, OUT * .8]);
  legs.push([z, z, REST]);
  var T = legs.reduce(function (a, l) { return a + l[2]; }, 0); t %= T;
  for (var i = 0; i < legs.length; i++) { if (t <= legs[i][2]) return legs[i][0] + (legs[i][1] - legs[i][0]) * ease(t / legs[i][2]); t -= legs[i][2]; }
  return z;
}
function show(M, f) {
  var k = Math.max(0, Math.min(N - 1, Math.round(f)));
  if (k === M.at) return; M.at = k;
  M.win.setAttribute('viewBox', (k * W) + ' 0 ' + W + ' ' + H);
  var d = f - M.zero;
  M.hi.forEach(function (t) { t.style.opacity = d < -.6 ? .35 : 1; });
  M.lo.forEach(function (t) { t.style.opacity = d > .6 ? .35 : 1; });
}

var raf = 0, cur = null, t0 = 0;
function tick(ts) {
  if (!t0) t0 = ts;
  cur.forEach(function (M) { if (M.ready) show(M, where((ts - t0) / 1000, M.zero)); });
  raf = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(raf); raf = 0; t0 = 0; }
function enter(sec) {
  stop(); if (!sec) return;
  var S = sec.querySelectorAll('svg[data-mv]'); if (!S.length) return;
  if (!sec._moves) {
    sec._moves = Array.prototype.map.call(S, build);
    Array.prototype.forEach.call(S, function (s) {
      s.addEventListener('click', function () { if (raf) { stop(); sec._held = true; } else { sec._held = false; cur = sec._moves; raf = requestAnimationFrame(tick); } });
    });
  }
  cur = sec._moves; if (!sec._held) raf = requestAnimationFrame(tick);
}
function here() { enter(Reveal.getCurrentSlide()); }
if (window.Reveal) {
  if (Reveal.isReady && Reveal.isReady()) here(); else Reveal.on('ready', here);
  Reveal.on('slidechanged', function (e) { enter(e.currentSlide); });
}
})();
