/* ============================================================
   EPHE 341: the search box on the course page.

   Searches every slide of every published deck (lectures and review
   material), every Tutor question and the work loop page, and links straight
   to the slide or question. The index is hub/search-index.js, made by
   build-search-index.py at the repository root; it is fetched the first time
   somebody uses the box, so the page itself stays light.
   ============================================================ */
(function () {
  'use strict';
  var me = document.currentScript;
  var SRC = (me && me.getAttribute('data-index')) || 'hub/search-index.js';
  var input = document.getElementById('q');
  var box = document.getElementById('results');
  if (!input || !box) return;

  var MAX = 30;
  var data = null, rows = null, loading = false, active = -1, shown = [], timer = 0;

  /* ---------- text ---------- */
  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\u0370-\u03ff]+/g, ' ').trim();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function mark(text, toks) {
    var out = esc(text);
    if (!toks.length) return out;
    /* only from the start of a word, so "of" does not light up inside "momentum" */
    var re = new RegExp('(^|[^0-9A-Za-z\\u00C0-\\u024F])(' + toks.map(function (t) { return reEsc(esc(t)); })
      .sort(function (a, b) { return b.length - a.length; }).join('|') + ')', 'gi');
    return out.replace(re, '$1<mark>$2</mark>');
  }
  /* a stretch of the slide's text around the first word that matched */
  function snippet(text, toks) {
    if (!text) return '';
    var low = text.toLowerCase(), at = -1;
    toks.forEach(function (t) { var i = low.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; });
    var W = 150;
    if (at < 0) return mark(text.slice(0, W) + (text.length > W ? '…' : ''), toks);
    var a = Math.max(0, at - 50), b = Math.min(text.length, a + W);
    while (a > 0 && /\S/.test(text[a - 1])) a--;
    return (a > 0 ? '…' : '') + mark(text.slice(a, b), toks) + (b < text.length ? '…' : '');
  }

  /* ---------- the index ---------- */
  function load(then) {
    if (data) { then(); return; }
    if (loading) return;
    loading = true;
    status('Loading the search…');
    var s = document.createElement('script');
    s.src = SRC;
    s.onload = function () {
      data = window.EPHE341_SEARCH || { decks: [], items: [] };
      rows = data.items.map(function (it, k) {
        var d = data.decks[it[0]];
        return { k: k, d: d, target: it[1], num: it[2], title: it[3] || '', sub: it[4] || '', text: it[5] || '',
                 nt: ' ' + norm(it[3]) + ' ', ns: ' ' + norm(it[4]) + ' ', nx: ' ' + norm(it[5]) + ' ',
                 nd: ' ' + norm(d.title) + ' ' + norm(d.n) + ' ' };
      });
      loading = false;
      then();
    };
    s.onerror = function () { loading = false; status('The search could not be loaded. Try reloading the page.'); };
    document.head.appendChild(s);
  }

  function score(r, toks, phrase) {
    var sc = 0;
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], w = ' ' + t, hit = false;
      if (r.nt.indexOf(w) >= 0) { sc += 9; hit = true; } else if (r.nt.indexOf(t) >= 0) { sc += 5; hit = true; }
      if (r.ns.indexOf(w) >= 0) { sc += 5; hit = true; } else if (r.ns.indexOf(t) >= 0) { sc += 3; hit = true; }
      if (r.nx.indexOf(w) >= 0) { sc += 2; hit = true; } else if (r.nx.indexOf(t) >= 0) { sc += 1; hit = true; }
      if (r.nd.indexOf(w) >= 0) { sc += 4; hit = true; }
      if (!hit) return 0;                 /* every word has to be there */
    }
    if (toks.length > 1) {
      if (r.nt.indexOf(phrase) >= 0 || r.ns.indexOf(phrase) >= 0) sc += 12;
      else if (r.nx.indexOf(phrase) >= 0) sc += 6;
    }
    /* a Tutor question repeats its section's name in its own title, so it
       would otherwise crowd the slides out of every search */
    if (r.d.kind === 'tutor') sc *= 0.5;
    return sc;
  }

  function where(r) {
    var d = r.d;
    if (d.kind === 'tutor') return 'Tutor · ' + r.sub + ' · question ' + r.num;
    if (d.kind === 'tool') return d.title;
    return (d.kind === 'review' ? 'Review ' : 'Lecture ') + d.n + ' · ' + d.title + ' · slide ' + r.num;
  }
  function href(r) {
    return r.d.href + (r.target ? '#/' + r.target : '');
  }

  /* ---------- the list ---------- */
  function status(msg) {
    box.innerHTML = '<div class="sres-note">' + msg + '</div>';
    open(true);
  }
  function open(on) {
    box.hidden = !on;
    input.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function run() {
    var q = input.value.trim();
    if (!q) { open(false); shown = []; return; }
    load(function () {
      var toks = norm(q).split(' ').filter(Boolean);
      if (!toks.length) { open(false); return; }
      var phrase = ' ' + toks.join(' ');
      var hits = [];
      rows.forEach(function (r) { var s = score(r, toks, phrase); if (s) hits.push([s, r]); });
      hits.sort(function (a, b) { return b[0] - a[0] || a[1].k - b[1].k; });
      shown = hits.slice(0, MAX).map(function (h) { return h[1]; });
      active = shown.length ? 0 : -1;
      if (!shown.length) { status('Nothing matches <b>' + esc(q) + '</b>. Try fewer or shorter words.'); return; }
      /* highlight with the words as typed, so "Δt" and "θ" stay as they are */
      var raw = q.split(/\s+/).filter(Boolean);
      /* "of", "a", "is" … are still required to match, but not worth colouring */
      var big = raw.filter(function (t) { return t.length > 2; });
      if (big.length) raw = big;
      box.innerHTML =
        '<div class="sres-note">' + (hits.length > MAX
          ? 'The best ' + MAX + ' of ' + hits.length + ' matches. Add a word to narrow it.'
          : hits.length + (hits.length === 1 ? ' match' : ' matches')) + '</div>' +
        shown.map(function (r, i) {
          var d = r.d;
          return '<a class="sres-item' + (i === active ? ' on' : '') + '" role="option" id="sr' + i +
            '" href="' + esc(href(r)) + '" data-kind="' + d.kind + '">' +
            '<span class="sres-tile" aria-hidden="true">' + esc(d.n) + '</span>' +
            '<span class="sres-body">' +
              '<span class="sres-t">' + mark(r.title, raw) +
                (r.sub && d.kind !== 'tutor' ? '<span class="sres-s"> · ' + mark(r.sub, raw) + '</span>' : '') + '</span>' +
              '<span class="sres-w">' + esc(where(r)) + '</span>' +
              (r.text ? '<span class="sres-x">' + snippet(r.text, raw) + '</span>' : '') +
            '</span></a>';
        }).join('');
      open(true);
      paint();
    });
  }
  function paint() {
    var items = box.querySelectorAll('.sres-item');
    for (var i = 0; i < items.length; i++) items[i].classList.toggle('on', i === active);
    if (active >= 0 && items[active]) {
      input.setAttribute('aria-activedescendant', 'sr' + active);
      var it = items[active], top = it.offsetTop, bot = top + it.offsetHeight;
      if (top < box.scrollTop) box.scrollTop = top - 30;
      else if (bot > box.scrollTop + box.clientHeight) box.scrollTop = bot - box.clientHeight + 6;
    } else input.removeAttribute('aria-activedescendant');
  }

  /* ---------- wiring ---------- */
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 90); });
  input.addEventListener('focus', function () { load(function () { if (input.value.trim()) run(); else open(false); }); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && shown.length) { active = Math.min(shown.length - 1, active + 1); paint(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && shown.length) { active = Math.max(0, active - 1); paint(); e.preventDefault(); }
    else if (e.key === 'Enter') {
      var a = box.querySelectorAll('.sres-item')[active >= 0 ? active : 0];
      if (a) { location.href = a.getAttribute('href'); e.preventDefault(); }
    } else if (e.key === 'Escape') {
      if (input.value) { input.value = ''; open(false); shown = []; } else input.blur();
      e.preventDefault();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== input &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) {
      input.focus(); e.preventDefault();
    }
  });
  document.addEventListener('mousedown', function (e) {
    if (!box.hidden && !box.contains(e.target) && e.target !== input) open(false);
  });
  input.addEventListener('click', function () { if (shown.length && box.hidden) open(true); });
})();
