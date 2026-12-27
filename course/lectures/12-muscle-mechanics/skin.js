/* ============================================================
   EPHE 341: the lecture skin's one moving part (see skin.css).

   Puts the navy band behind the slides and keeps its height matched to the
   heading of the slide on screen. Loaded after deck-tools.js and before
   fit.js. Changes nothing in the slides themselves.
   ============================================================ */
(function () {
'use strict';
var html = document.documentElement, PRINT = /print-pdf/i.test(location.search);
var PAD = 9;                        /* slide px of navy under the heading */
html.classList.add('skin');
if (PRINT) html.classList.add('skin-print');

var band = document.createElement('div');
band.id = 'skin-band'; band.setAttribute('aria-hidden', 'true');
document.body.insertBefore(band, document.body.firstChild);

function isFull(sec) { return !!sec.querySelector(':scope > .title-slide, :scope > .section-slide'); }
/* the last heading line at the top of a slide */
function headEnd(sec) {
  var h = sec.querySelector(':scope > h2');
  if (!h) return null;
  var n = h.nextElementSibling;
  return n && n.classList.contains('subhead') ? n : h;
}
function scroll() { return !!(window.Reveal && Reveal.isScrollView && Reveal.isScrollView()); }

function each() {
  /* phones: a band per slide, measured in the slide's own pixels */
  Array.prototype.forEach.call(Reveal.getSlides(), function (sec) {
    var page = sec.closest('.scroll-page');
    if (page) page.classList.toggle('skin-fullpage', isFull(sec));
    var e = headEnd(sec);
    if (e && e.offsetHeight) sec.style.setProperty('--band', (e.offsetTop + e.offsetHeight + 15) + 'px');
  });
}
var lastTop = 68;
function place() {
  if (PRINT || !window.Reveal) return;
  var sc = scroll();
  html.classList.toggle('skin-scroll', sc);
  if (sc) { each(); return; }
  var sec = Reveal.getCurrentSlide();
  if (!sec) return;
  /* a window taller than 16:9: keep the slide at the top, not centred */
  var k = Reveal.getScale() || 1, cfg = Reveal.getConfig(), m = cfg.margin || 0;
  var spare = (window.innerHeight - cfg.height * k) / 2 - k * cfg.height * m / (2 * (1 - m));
  html.style.setProperty('--lift-up', (Reveal.isOverview() || spare < 1 ? 0 : -Math.round(spare)) + 'px');
  html.classList.toggle('skin-100', Reveal.getSlides().length > 99);
  var full = isFull(sec), e = headEnd(sec);
  html.classList.toggle('skin-full', full);
  if (e) {
    /* from the layout, not the heading's box on screen: that is still moving
       while the slide's entrance animation runs, which made the band too tall */
    var top = document.querySelector('.reveal .slides').getBoundingClientRect().top;
    var h = Math.round(top + (sec.offsetTop + e.offsetTop + e.offsetHeight + PAD) * k);
    if (h > 20) lastTop = h;
  }
  html.style.setProperty('--sk', Math.max(1, Math.min(1.5, Reveal.getScale() || 1)).toFixed(3));
  html.style.setProperty('--band-top', lastTop + 'px');
  html.style.setProperty('--band-h', full ? '100%' : e ? lastTop + 'px' : '0px');
}
function soon() { place(); setTimeout(place, 120); }

if (window.Reveal) {
  if (Reveal.isReady && Reveal.isReady()) soon(); else Reveal.on('ready', soon);
  Reveal.on('slidechanged', soon);
  Reveal.on('resize', soon);
  Reveal.on('overviewshown', soon); Reveal.on('overviewhidden', soon);
}
window.addEventListener('resize', soon);
window.addEventListener('ephe341-layout', soon);
[400, 1000, 1800].forEach(function (ms) { setTimeout(place, ms); });
})();

/* Practice questions: the answer keeps its place on the card but is hidden
   until its button is pressed. On the handout every answer is printed. */
(function () {
'use strict';
document.addEventListener('click', function (ev) {
  var b = ev.target.closest && ev.target.closest('.tryshow'); if (!b) return;
  var q = b.closest('.tryq'), on = q.classList.toggle('open');
  if (!b.getAttribute('data-show')) b.setAttribute('data-show', b.textContent);
  b.textContent = on ? 'Hide' : b.getAttribute('data-show');
  b.setAttribute('aria-expanded', on ? 'true' : 'false');
  Array.prototype.forEach.call(q.querySelectorAll('.trya'), function (a) { a.setAttribute('aria-hidden', on ? 'false' : 'true'); });
  if (ev.detail) b.blur();                    /* a mouse press: give the keys back to the slides */
});
document.addEventListener('keydown', function (ev) {
  if ((ev.key === ' ' || ev.key === 'Enter') && ev.target.closest && ev.target.closest('.tryshow')) ev.stopPropagation();
}, true);
Array.prototype.forEach.call(document.querySelectorAll('.trya'), function (a) { a.setAttribute('aria-hidden', 'true'); });
})();

/* A click that changes the figure as well as the text. data-fig on a fragment
   says what the figure on that slide should do when the fragment comes in, and
   data-fig on the section is where it starts, so stepping back puts it back:
     0=24          the figure's first slider to 24 (counting from 0)
     ~after        press the button whose label starts with "after"
   Several at once: "0=100,~after". Handouts and phones, where everything is on
   the page at once, get the last one. */
(function () {
'use strict';
if (!window.Reveal) return;
var STATIC = /print-pdf/i.test(location.search), done = new WeakMap();
function put(sec, spec) {
  if (done.get(sec) === spec) return;
  done.set(sec, spec);
  var f = sec.querySelector('.iplot'); if (!f) return;
  spec.split(',').forEach(function (p) {
    if (p.charAt(0) === '~') {
      var t = p.slice(1), b = Array.prototype.filter.call(f.querySelectorAll('button'), function (x) { return x.textContent.trim().indexOf(t) === 0; })[0];
      if (b) b.click();
      return;
    }
    var q = p.split('='), i = f.querySelectorAll('input[type=range]')[+q[0]]; if (!i) return;
    i.value = q[1]; i.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function sync() {
  var sec = Reveal.getCurrentSlide(); if (!sec || STATIC || window.DECK_PORTRAIT) return;
  var v = sec.querySelectorAll('.fragment.visible[data-fig]'), s = v.length ? v[v.length - 1].getAttribute('data-fig') : sec.getAttribute('data-fig');
  if (s && (v.length || done.has(sec))) put(sec, s);
}
['fragmentshown', 'fragmenthidden', 'slidechanged'].forEach(function (e) { Reveal.on(e, function () { setTimeout(sync, 0); }); });
function all() {
  if (!STATIC && !window.DECK_PORTRAIT) return;
  Array.prototype.forEach.call(document.querySelectorAll('.reveal .slides section'), function (sec) {
    var v = sec.querySelectorAll('[data-fig]'); if (v.length) put(sec, v[v.length - 1].getAttribute('data-fig'));
  });
}
setTimeout(all, 2200);
})();

/* Typefaces arrive when a slide first needs them, so a slide opened directly
   was measured in a stand-in face and could run over its foot. Fit it again
   once the real one is in. */
if (document.fonts && document.fonts.addEventListener && !/print-pdf/i.test(location.search)) (function () {
  var t = 0;
  document.fonts.addEventListener('loadingdone', function () {
    clearTimeout(t); t = setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 80);
  });
})();

/* A figure can take its full height a moment after its slide was fitted. If the
   slide then runs past the toolbar, fit it once more. */
if (window.Reveal && !/print-pdf/i.test(location.search)) Reveal.on('slidechanged', function () {
  setTimeout(function () {
    if (window.DECK_PORTRAIT) return;
    var s = Reveal.getCurrentSlide(), b = s && s.querySelector(':scope > .slide-body'); if (!b) return;
    var k = Reveal.getScale() || 1, y = b.getBoundingClientRect().top, m = y;
    Array.prototype.forEach.call(b.querySelectorAll('.iplot'), function (f) { m = Math.max(m, f.getBoundingClientRect().bottom); });
    if ((m - s.getBoundingClientRect().top) / k > 682) window.dispatchEvent(new Event('resize'));
  }, 320);
});

/* ============================================================
   PLAYING THE FIGURES

   Every figure that moves gets one clock that can be stopped, started and set
   back. The toolbar shows a pause and a replay button when the slide on screen
   has a figure that moves, and a small menu for what happens when the slide
   opens: play and loop, play once, or wait for the play button. The choice is
   kept in this browser, for one slide or for the whole lecture.
   data-play="loop | once | wait" on a <section> sets it for everybody.
   data-loop="6.3" on a figure is the length of one round in seconds.

   The figures know nothing about this. While a figure's own code runs, the
   requestAnimationFrame, setTimeout and performance.now it calls are the ones
   below, on the clock of that figure.
   ============================================================ */
(function () {
'use strict';
if (/print-pdf/i.test(location.search)) return;
var W = window, raf = W.requestAnimationFrame.bind(W), caf = W.cancelAnimationFrame.bind(W), sto = W.setTimeout.bind(W), cto = W.clearTimeout.bind(W), now = performance.now.bind(performance);
var owner = null, seq = 2e9, who = {}, live = [], last = 0, drv = 0;

function state(n) {
  if (!n._clock) { n._clock = { node: n, q: new Map(), vt: 1000, t0: 1000, run: true, ready: false, done: false, mode: 'loop', len: 1e9 }; live.push(n._clock); }
  return n._clock;
}
function put(s, e) { var id = ++seq; s.q.set(id, e); who[id] = s; wake(); return id; }
function drop(id) { var s = who[id]; if (s) { s.q.delete(id); delete who[id]; } }
W.requestAnimationFrame = function (f) { return owner ? put(owner, { f: f }) : raf(f); };
W.cancelAnimationFrame = function (id) { if (id > 2e9) drop(id); else caf(id); };
W.setTimeout = function (f, ms) { if (owner && typeof f === 'function') { var a = Array.prototype.slice.call(arguments, 2); return put(owner, { f: function () { f.apply(null, a); }, due: owner.vt + (+ms || 0) }); } return sto.apply(null, arguments); };
W.clearTimeout = function (id) { if (id > 2e9) drop(id); else cto(id); };
try { performance.now = function () { return owner ? owner.vt : now(); }; } catch (e) {}

function as(s, f) { var o = owner; owner = s; try { f(); } catch (e) { console.error(e); } finally { owner = o; } }
function step(s, dt) {
  s.vt += dt;
  Array.from(s.q.entries()).forEach(function (p) {
    if (!s.q.has(p[0]) || (p[1].due != null && p[1].due > s.vt)) return;
    drop(p[0]); as(s, function () { p[1].f(s.vt); });
  });
  if (s.mode === 'once' && !s.done && s.vt - s.t0 >= s.len) { s.run = false; s.done = true; show(); }
  else if (!s.q.size) show();
}
function busy(s) { return s.run && s.q.size > 0; }
function wake() { if (!drv && live.some(busy)) { last = 0; drv = raf(tick); } }
function tick(ts) {
  var dt = last ? Math.min(100, ts - last) : 16; last = ts;
  live.forEach(function (s) { if (busy(s)) step(s, dt); });
  drv = live.some(busy) ? raf(tick) : 0;
}

/* ---- what a slide does when it opens ---- */
var KEY = 'ephe341-play:' + location.pathname.replace(/[^/]*$/, ''), SAVED = {};
try { SAVED = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
if (!SAVED.s) SAVED.s = {};
function keep() { try { localStorage.setItem(KEY, JSON.stringify(SAVED)); } catch (e) {} }
function figs(sec) { return sec ? Array.prototype.slice.call(sec.querySelectorAll('.iplot')) : []; }
function nameOf(sec) { var a = figs(sec).map(function (n) { return n.getAttribute('data-widget') + (n.getAttribute('data-q') || ''); }).join('+'), same = Reveal.getSlides().filter(function (x) { return x !== sec && figs(x).map(function (n) { return n.getAttribute('data-widget') + (n.getAttribute('data-q') || ''); }).join('+') === a; }); return same.length ? a + '@' + (sec.id || Reveal.getIndices(sec).h) : a; }
function modeOf(sec) { return SAVED.s[nameOf(sec)] || SAVED.all || (sec && sec.getAttribute('data-play')) || 'loop'; }

function hook(n) {
  if (n._hooked) return; n._hooked = true;
  var own = n._start || null;
  function begin() { open(n, false); }
  Object.defineProperty(n, '_start', { configurable: true, get: function () { return own ? begin : null; }, set: function (f) { own = f; } });
  n._own = function () { return own; };
}
function clear(s) { Array.from(s.q.keys()).forEach(drop); }
function open(n, now_) {
  var s = state(n), f = n._own(); if (!f) return;
  s.mode = modeOf(n.closest('section')); s.len = 1000 * Math.max(1, (+n.getAttribute('data-loop') || 12) - .12);
  clear(s); s.done = false; s.t0 = s.vt; s.ready = s.mode === 'wait' && !now_; s.run = !s.ready;
  if (!s.ready) as(s, function () { f.call(n); });
  show();
}
function moving(sec) { return figs(sec).filter(function (n) { return (n._own && n._own()) || (n._clock && n._clock.q.size); }); }
function again(sec) { moving(sec).forEach(function (n) { if (!n._own || !n._own()) return; if (n._stop) { try { n._stop(); } catch (e) {} } open(n, true); }); show(); }
function playing(sec) { return moving(sec).some(function (n) { return n._clock && busy(n._clock); }); }
function toggle(sec) {
  var a = moving(sec); if (!a.length) return false;
  if (playing(sec)) a.forEach(function (n) { if (n._clock) n._clock.run = false; });
  else a.forEach(function (n) { var s = state(n); if (s.ready || s.done || !s.q.size) { if (n._own && n._own()) { if (!s.ready && n._stop) n._stop(); open(n, true); } } else s.run = true; });
  wake(); show(); return true;
}

/* a press inside a figure that starts its own clock */
['pointerdown', 'click', 'input', 'keydown'].forEach(function (t) {
  document.addEventListener(t, function (e) { var n = e.target.closest && e.target.closest('.iplot'); if (!n) return; var s = state(n); owner = s; if (t === 'click' && e.target.closest('.ibtn')) s.run = true; sto(function () { if (owner === s) owner = null; show(); }, 0); }, true);
  W.addEventListener(t, function () { owner = null; });
});

/* ---- the buttons ---- */
var I = { pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4.5l12 7.5-12 7.5z"/>', again: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4v4.5H9"/>', loop: '<path d="M17 3l3 3-3 3"/><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/>', once: '<path d="M4 12h13"/><path d="M12 6.5l5.5 5.5-5.5 5.5"/><path d="M20.5 5v14"/>', wait: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.7l5 3.3-5 3.3z"/>' };
var MODES = { loop: ['Loop', 'Plays when the slide opens, again and again'], once: ['Play once', 'Plays when the slide opens and stops at the end'], wait: ['Wait', 'Stands still until you press play'] };
var svg = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + I[k] + '</svg>'; };
var bar = document.getElementById('deck-tools'), box, bPlay, bAgain, bMode, pop;
function button(cls) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; box.appendChild(b); return b; }
function face(b, icon, label, title) { var h = svg(icon) + (label ? '<span>' + label + '</span>' : ''); if (b._h === h) return; b._h = h; b.innerHTML = h; b.title = title; b.setAttribute('aria-label', title); }
function cur() { try { return Reveal.getCurrentSlide(); } catch (e) { return null; } }
var asked = false;
function show() { if (asked || !box) return; asked = true; sto(function () { asked = false; paint(); }, 0); }
function paint() {
  var sec = cur(), a = moving(sec); box.hidden = !a.length; if (!a.length) { hide(); return; }
  var on = playing(sec); face(bPlay, on ? 'pause' : 'play', on ? 'Pause' : 'Play', on ? 'Pause the figure (Enter)' : 'Play the figure (Enter)');
  bAgain.hidden = !a.some(function (n) { return n._own && n._own(); }); bMode.hidden = bAgain.hidden;
  var m = modeOf(sec); face(bMode, m, '', 'When this slide opens: ' + MODES[m][0].toLowerCase());
}
function hide() { if (pop) { pop.remove(); pop = null; bMode.setAttribute('aria-expanded', 'false'); } }
function menu() {
  if (pop) { hide(); return; }
  var sec = cur(), m = modeOf(sec); pop = document.createElement('div'); pop.id = 'play-menu'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'When this slide opens');
  pop.innerHTML = '<p>When this slide opens</p>' + Object.keys(MODES).map(function (k) { return '<button type="button" data-m="' + k + '" class="' + (k === m ? 'on' : '') + '" aria-pressed="' + (k === m) + '">' + svg(k) + '<b>' + MODES[k][0] + '</b><i>' + MODES[k][1] + '</i></button>'; }).join('') + '<button type="button" class="all">Use this for the whole lecture</button>';
  document.body.appendChild(pop); var r = bMode.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(W.innerWidth - pop.offsetWidth - 8, r.left - 10)) + 'px'; pop.style.bottom = (W.innerHeight - r.top + 8) + 'px'; bMode.setAttribute('aria-expanded', 'true');
  pop.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.className === 'all') { SAVED.all = modeOf(sec); SAVED.s = {}; keep(); hide(); show(); return; }
    var k = b.getAttribute('data-m'); SAVED.s[nameOf(sec)] = k; keep(); Array.prototype.forEach.call(pop.querySelectorAll('[data-m]'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    figs(sec).forEach(function (n) { if (!n._clock) return; var s = n._clock; s.mode = k; if (k === 'once') s.t0 = s.vt; if (k === 'loop' && s.done) { s.done = false; } });
    if (k === 'wait') { figs(sec).forEach(function (n) { if (n._own && n._own()) { if (n._stop) n._stop(); open(n, false); } }); } else if (!playing(sec)) toggle(sec);
    show();
  });
}
if (bar) {
  box = document.createElement('div'); box.id = 'deck-play'; box.hidden = true; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Figure'); bar.appendChild(box);
  bPlay = button('pl'); bAgain = button('icon-only'); bMode = button('icon-only'); face(bAgain, 'again', '', 'Start the figure again (R)'); bMode.setAttribute('aria-haspopup', 'dialog');
  bPlay.addEventListener('click', function () { toggle(cur()); bPlay.blur(); }); bAgain.addEventListener('click', function () { again(cur()); bAgain.blur(); }); bMode.addEventListener('click', function (e) { menu(); bMode.blur(); e.stopPropagation(); });
  document.addEventListener('pointerdown', function (e) { if (pop && !pop.contains(e.target) && !bMode.contains(e.target)) hide(); }, true);
  var dl = document.querySelector('#deck-help dl'); if (dl) { var ent = Array.prototype.filter.call(dl.querySelectorAll('dt'), function (d) { return d.textContent === 'Enter'; })[0]; var t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = 'R'; d.textContent = 'Start the figure on this slide again'; if (ent) { dl.insertBefore(d, ent.nextElementSibling.nextSibling); dl.insertBefore(t, d); } else { dl.appendChild(t); dl.appendChild(d); } }
}
document.addEventListener('keydown', function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return; if (e.key === 'Escape' && pop) { hide(); e.stopPropagation(); e.preventDefault(); return; }
  if (e.key !== 'Enter' && e.key !== 'r' && e.key !== 'R') return; var a = document.activeElement, ink = W.EPHE341_INK;
  if ((a && a !== document.body && /^(BUTTON|INPUT|A|SELECT|TEXTAREA)$/.test(a.tagName)) || (ink && ink.isOpen && ink.isOpen())) return;
  var sec = cur(); if (e.key === 'Enter' ? toggle(sec) : moving(sec).length && (again(sec), true)) { e.preventDefault(); e.stopPropagation(); }
}, true);

/* ---- begin ---- */
function all() { figs(document).forEach(hook); }
all();
function first() { all(); figs(cur()).forEach(function (n) { if (n._own && n._own() && !(n._clock && n._clock.q.size)) { if (n._stop) { try { n._stop(); } catch (e) {} } open(n, false); } }); show(); }
if (W.Reveal) { if (Reveal.isReady && Reveal.isReady()) first(); Reveal.on('ready', function () { sto(first, 0); }); Reveal.on('slidechanged', function () { hide(); show(); }); }
W.addEventListener('ephe341-layout', show);
W.EPHE341_PLAY = { state: state, step: step, open: open, toggle: function () { return toggle(cur()); }, again: function () { again(cur()); }, mode: function () { return modeOf(cur()); } };
})();
