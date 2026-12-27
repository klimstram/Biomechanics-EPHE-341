/* ============================================================
   EPHE 341 — "Back to Introduction, slide 15"

   Follow a link from a lecture to the Tutor, a review deck or any other page
   of this site and a plain button appears there that returns to the exact slide the
   link was on. One file for the whole site: every page loads this copy
   (<script src="../../hub/back.js">), so a change here changes them all.

   - Links inside the site open in the same tab. The trail is kept in
     sessionStorage, so it belongs to this tab and is gone when it closes.
   - Links to other sites open in a new tab: the lecture stays where it was.
   - The course page is where a trail ends; arriving there clears it.
   ============================================================ */
(function () {
'use strict';
if (/print-pdf|[?&]receiver/i.test(location.search)) return;   /* handouts, presenter view */
try { if (window.self !== window.top) return; } catch (e) { return; }

var KEY = 'ephe341-back', me = document.currentScript;
var ROOT = new URL('../', me.src);                             /* .../course/ */
function tidy(p) { return p.replace(/index\.html$/, ''); }
var HERE = tidy(location.pathname);

function read() { try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { return []; } }
function write(t) { try { sessionStorage.setItem(KEY, JSON.stringify(t.slice(-6))); } catch (e) {} }
function inSite(u) {
  return u.protocol === ROOT.protocol && u.host === ROOT.host &&
         u.pathname.indexOf(ROOT.pathname) === 0;
}

/* what to call the page being left: its own title, and the slide in a deck */
function label() {
  var name = document.title.replace(/\s*[·|–—-]\s*EPHE 341.*$/i, '').replace(/^EPHE 341\s*[·|–—:-]*\s*/i, '').trim();
  if (/Biomechanics Tutor$/.test(name)) name = 'Biomechanics Tutor';
  name = name || 'the last page';
  var deck = window.Reveal && Reveal.getTotalSlides && Reveal.getTotalSlides() > 1;
  return 'Back to ' + name + (deck ? ', slide ' + (Reveal.getIndices().h + 1) : '');
}

document.addEventListener('click', function (ev) {
  var a = ev.target.closest && ev.target.closest('a[href]');
  if (!a || a.hasAttribute('download') || ev.defaultPrevented) return;
  if (ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
  if (!/^(https?|file):$/.test(u.protocol)) return;
  if (!inSite(u)) { a.target = '_blank'; a.rel = 'noopener'; return; }
  if (/\.(pdf|zip|csv|xlsx?|pptx?)$/i.test(u.pathname)) return;
  var to = tidy(u.pathname);
  if (to === HERE || to === tidy(ROOT.pathname)) return;       /* same page, or the course page */
  a.removeAttribute('target');
  var t = read();
  t.push({ href: location.href, path: HERE, to: to, label: label() });
  write(t);
}, true);

function show() {
  var old = document.getElementById('site-back'); if (old) old.remove();
  if (HERE === tidy(ROOT.pathname)) { write([]); return; }
  var t = read(), i;
  /* the browser's own Back was used: this page is already the one to return to */
  while (t.length && t[t.length - 1].to !== HERE) t.pop();
  write(t);
  if (!t.length) return;
  var from = t[t.length - 1];

  var go = document.createElement('button'); go.type = 'button'; go.id = 'site-back';
  go.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  var tx = document.createElement('span'); tx.textContent = from.label || 'Back'; go.appendChild(tx);
  go.title = tx.textContent; go.setAttribute('aria-label', go.title);
  go.addEventListener('click', function () { t.pop(); write(t); location.href = from.href; });

  /* in a deck it is one more button in the row at the bottom, so it looks and
     fades like the rest; on a page with no such row it is the same button on
     its own */
  var bar = document.getElementById('deck-tools');
  if (bar) bar.insertBefore(go, bar.firstChild);
  else { go.className = 'alone'; document.body.appendChild(go); }
}

var css = document.createElement('style');
css.textContent =
  '#site-back svg{width:17px;height:17px;flex:none;}' +
  '#deck-tools #site-back span{max-width:max(5.5em,calc(100vw - 900px));overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
  'html[data-portrait] #deck-tools #site-back span{display:none;}' +
  '#site-back.alone{position:fixed;z-index:49;left:18px;bottom:48px;display:flex;align-items:center;gap:7px;height:36px;padding:0 13px;' +
    'box-sizing:border-box;cursor:pointer;border-radius:10px;border:1px solid #e2dfd6;background:#fff;color:#3a3a37;box-shadow:0 1px 3px rgba(20,30,50,.10);' +
    'font:600 13px/1 ui-sans-serif,-apple-system,"Segoe UI",Inter,Roboto,Arial,sans-serif;}' +
  '#site-back.alone:hover,#site-back.alone:focus-visible{border-color:#003366;color:#003366;}' +
  'html[data-theme="dark"] #site-back.alone{background:#172238;border-color:#2b3a57;color:#d5deec;}' +
  'html[data-theme="dark"] #site-back.alone:hover{border-color:#38bdf8;color:#fff;}' +
  '@media (max-width:640px){#site-back.alone{bottom:58px;}}' +
  '@media print{#site-back{display:none!important;}}';
document.head.appendChild(css);

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
window.addEventListener('pageshow', function (e) { if (e.persisted) show(); });
})();
