/* ============================================================
   EPHE 341 — portrait mode

   A 16:9 slide on a phone held upright is 390 px wide and 219 px tall.
   Nothing legible fits in that. So on a portrait phone the deck stops
   being 16:9 and becomes a tall 2:3 page instead: the same slides, the
   same widgets, restacked into one column at a readable size.

   Everything here is driven by ONE flag, set before the widgets boot:

     window.DECK_PORTRAIT   true while the portrait layout is in force
     html[data-portrait]    the CSS hook for the same thing

   Load this BEFORE deck-core.js / interactives.js so the figures are
   built at the right size the first time.
   ============================================================ */
(function () {
'use strict';

/* Portrait geometry. 720 × 1080 is 2:3 — close enough to a phone that the
   slide nearly fills the screen, and wide enough that 30 px type renders
   around 16 px on a 390 px display. */
var P_W = 720, P_H = 1080, P_MARGIN = 0.04;

/* The scroll view gives every slide a whole screen and centres the slide in it,
   so a fixed 2:3 slide left a blank band above and below each one on a phone
   that is taller than 2:3 — which is nearly all of them. Match the slide's
   height to the screen it is on instead, so each slide fills its screen and the
   extra height goes to the content, which then needs less shrinking. */
function portraitH() {
  var w = window.innerWidth, h = window.innerHeight;
  if (!w || !h) return P_H;
  return Math.max(P_H, Math.min(1680, Math.round(P_W * h / w)));
}
/* fit.js turns the pages on a phone (one swipe, one slide), so reveal's own touch
   handling is off. 520: the widest phones are more than the 435 px that is
   reveal's limit for its scroll view, and got a different layout. */
function pGeom() { return { width: P_W, height: portraitH(), margin: P_MARGIN, touch: false, scrollActivationWidth: 520 }; }

/* What comes in click by click in class is all there from the start on a phone.
   Reveal gave every one of those clicks a whole screen of scrolling, so a swipe
   seemed to do nothing. */
function clicks(portrait) {
  Array.prototype.forEach.call(document.querySelectorAll(portrait ? '.slides .fragment' : '.slides .was-fragment'), function (e) {
    e.classList.remove(portrait ? 'fragment' : 'was-fragment'); e.classList.add(portrait ? 'was-fragment' : 'fragment');
  });
}
var L_W = 1280, L_H = 720, L_MARGIN = 0.045;

/* Only phones and small tablets held upright. A narrow desktop window is
   left alone — someone dragging a window thin does not want the deck to
   reshape itself under them. */
var MAX_W = 820;

function wantPortrait() {
  if (/print-pdf/gi.test(window.location.search)) return false;   /* handouts stay 16:9 */
  var w = window.innerWidth, h = window.innerHeight;
  if (!w || !h) return false;
  if (w > MAX_W) return false;
  if (h <= w) return false;                                       /* landscape: 16:9 is fine */
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return coarse || w <= 520;
}

/* Set the flag as early as possible — the widgets read it at construction, and
   the deck's own Reveal.initialize merges DECK_GEOM so the very first layout is
   already portrait rather than flashing 16:9 and then reflowing. */
window.DECK_PORTRAIT = wantPortrait();
window.EPHE341_FRAME = window.requestAnimationFrame.bind(window);      /* for fit.js, before skin.js gives the figures a clock */
window.DECK_GEOM = window.DECK_PORTRAIT
  ? pGeom()
  : {};
if (window.DECK_PORTRAIT) { document.documentElement.setAttribute('data-portrait', '1'); clicks(true); }

/* Browsers on phones enlarge the text of a page laid out wider than the screen,
   which these slides are. The slides set their own sizes. */
document.documentElement.style.webkitTextSizeAdjust = '100%';
document.documentElement.style.textSizeAdjust = '100%';

/* ---- the labels drawn inside the figures ----
   They are drawn in canvas pixels, so no style rule reaches them. Two rules,
   for every figure in the deck:
   1. A label never runs off its figure. One that would be cut at an edge is
      moved in until it fits, and made smaller only if it is wider than the
      figure. (One far outside belongs to something off the graph and stays
      there.)
   2. On a phone, in a deck whose slides scroll (theme.css sets
      --phone-scroll), none is drawn smaller than about 10.5 px on the glass. */
var LABEL = 19.5, EDGE = 3, scrolls = null;
(function () {
  var C = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (!C || C.__ephe) return;
  C.__ephe = true;
  var draw = C.fillText;
  function phone() {
    if (!window.DECK_PORTRAIT) return false;
    if (scrolls === null) scrolls = getComputedStyle(document.documentElement).getPropertyValue('--phone-scroll').trim() === '1';
    return scrolls;
  }
  function resize(c, k) {
    c.font = c.font.replace(/([\d.]+)px/, function (_, n) { return (n * k).toFixed(2) + 'px'; });
  }
  C.fillText = function (s, x, y) {
    var cv = this.canvas;
    if (arguments.length > 3 || !cv.closest || !cv.closest('.iplot') || !String(s).trim()) return draw.apply(this, arguments);
    var t = this.getTransform(), was = this.font, m = /([\d.]+)px/.exec(was);
    if (m && phone()) {
      var px = +m[1] * Math.sqrt(Math.abs(t.a * t.d - t.b * t.c)) * (cv.offsetWidth || 644) / cv.width;
      if (px > 4 && px < LABEL) resize(this, LABEL / px);
    }
    var self = this;
    function box() {
      var w = self.measureText(s), L = -w.actualBoundingBoxLeft, R = w.actualBoundingBoxRight,
          U = -w.actualBoundingBoxAscent, D = w.actualBoundingBoxDescent, b = [1e9, 1e9, -1e9, -1e9];
      [[L, U], [R, U], [L, D], [R, D]].forEach(function (q) {
        var X = t.a * (x + q[0]) + t.c * (y + q[1]) + t.e, Y = t.b * (x + q[0]) + t.d * (y + q[1]) + t.f;
        b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y);
      });
      return b;
    }
    var b = box(), e = EDGE * cv.width / (cv.offsetWidth || cv.width), W = cv.width, H = cv.height;
    var fx = W * 0.45, fy = H * 0.45;          /* further out than this it belongs to something off the graph */
    if (b[2] > -fx && b[0] < W + fx && b[3] > -fy && b[1] < H + fy) {
      if (b[2] - b[0] > W - 2 * e) { resize(this, (W - 2 * e) / (b[2] - b[0])); b = box(); }
      var dx = b[0] < e ? e - b[0] : b[2] > W - e ? W - e - b[2] : 0,
          dy = b[1] < 0 ? -b[1] : b[3] > H ? H - b[3] : 0, det = t.a * t.d - t.b * t.c;
      if ((dx || dy) && det) {
        x += (t.d * dx - t.c * dy) / det;
        y += (t.a * dy - t.b * dx) / det;
      }
    }
    draw.call(this, s, x, y);
    if (this.font !== was) this.font = was;
  };
})();

function apply(portrait) {
  if (portrait) document.documentElement.setAttribute('data-portrait', '1');
  else document.documentElement.removeAttribute('data-portrait');
  window.DECK_PORTRAIT = portrait; clicks(portrait);
  if (window.Reveal && Reveal.configure) {
    Reveal.configure(portrait
      ? pGeom()
      : { width: L_W, height: L_H, margin: L_MARGIN, touch: true, scrollActivationWidth: 435 });
  }
}

/* Reveal is configured in the page's own inline script, which runs after this
   file. Re-apply once it is ready so the very first layout is portrait. */
function boot() {
  if (!window.Reveal) return;
  apply(wantPortrait());
}
if (window.Reveal && Reveal.isReady && Reveal.isReady()) boot();
else document.addEventListener('DOMContentLoaded', function () {
  if (window.Reveal) { try { Reveal.on('ready', boot); } catch (e) {} }
});

/* ---- a link straight to one slide ----
   The hub's tags link to '#/<id>', where that id sits on the <section> itself
   so an inserted slide cannot move it. Reveal honours that on a desktop. But
   from 5.2 it turns itself into a scroll view below `scrollActivationWidth`
   (435 px — which is every iPhone), and on that path the incoming hash is
   dropped before it is ever read: the reader lands on slide 1 and the URL is
   rewritten, with nothing in the console to say so. Plain '#/12' is lost the
   same way, so this is not only about the tags.

   So keep the hash here — this file runs before Reveal.initialize — and put
   the deck back on that slide once it is ready. */
var WANT = (location.hash || '').replace(/^#\/?/, '').split('?')[0];

function deepLink() {
  if (!WANT) return;
  var target = null;
  if (/^\d+$/.test(WANT)) {
    /* '.slides > section' does NOT match in a scroll view — reveal wraps every
       slide in .scroll-page there — so ask reveal for the slides instead. */
    var all = (Reveal.getSlides && Reveal.getSlides().length)
      ? Reveal.getSlides()
      : document.querySelectorAll('.reveal .slides > section');
    target = all[+WANT];
  } else {
    target = document.getElementById(WANT);
    if (target && target.tagName !== 'SECTION' && target.closest) target = target.closest('section');
  }
  if (!target) return;
  var i;
  try { i = Reveal.getIndices(target); } catch (e) { return; }
  if (!i) return;
  try { Reveal.slide(i.h, i.v || 0); } catch (e) {}
  /* In a scroll view Reveal.slide() may leave the page where it was, so check
     the slide actually came into view and scroll to it ourselves if not. */
  setTimeout(function () {
    var cur;
    try { cur = Reveal.getCurrentSlide(); } catch (e) {}
    if (cur !== target && target.scrollIntoView) target.scrollIntoView({ block: 'start' });
  }, 120);
}

/* Reveal's 'ready' can fire before this file gets to register for it, so poll
   rather than listen — it is a handful of frames at most. */
var dlWaited = 0;
(function whenReady() {
  if (window.Reveal && Reveal.isReady && Reveal.isReady()) { setTimeout(deepLink, 0); return; }
  if ((dlWaited += 50) > 6000) return;
  setTimeout(whenReady, 50);
})();

/* ---- switching mode ----
   Turning the phone rebuilds every figure. The canvases were sized for the
   old geometry and there is no honest way to reflow a drawing, so the
   widgets are torn down and constructed again. Any figure the reader had
   part-way through resets, which on a rotation is what you would expect. */
var current = window.DECK_PORTRAIT, timer;
function recheck() {
  var want = wantPortrait();
  if (want === current) return;
  current = want;
  apply(want);
  if (window.DECK && window.DECK.reboot) window.DECK.reboot();
  else if (window.EPHE341_REBOOT) window.EPHE341_REBOOT();
  window.dispatchEvent(new Event('ephe341-layout'));
}
function soon() { clearTimeout(timer); timer = setTimeout(recheck, 180); }

window.addEventListener('resize', soon);
window.addEventListener('orientationchange', soon);

})();
