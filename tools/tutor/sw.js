/* Biomechanics Tutor service worker: the page keeps working offline.

   - The app itself (this folder) is cached when the worker installs.
   - The page itself, the question file and selection.js are fetched fresh
     whenever there is a connection, and the last copy is used when there is
     not. So a new version of the page, an edit to the CSV, or a new question
     selection from the picker shows up on the very next visit. (Until
     19 Dec 2026 the page and selection.js were cache-first: a returning
     student saw the old page for one visit after every deploy, and would
     have kept a replaced selection.js until VERSION next changed.)
   - Figures are kept once seen (and tutor.js fetches a section's figures
     when it is first opened).

   Bump VERSION whenever a file in the app list changes. */
var VERSION = 'tutor-app-20261219c';
var APP = [
  './', 'index.html', 'tutor.css?v=20261219b', 'tutor.js?v=20261219b', 'log.js?v=20261219b', 'folder.js?v=20261219b', 'selection.js?v=20261219b', 'calc.js?v=20261219b', 'variants.js?v=20261219b',
  'icons.js?v=20261219b', 'manifest.webmanifest',
  'vendor/katex/katex.min.css?v=20261219b', 'vendor/katex/katex.min.js?v=20261219b',
  'vendor/marked.min.js?v=20261219b',
  'icons/icon-64.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

/* The app's own folder, whatever it is called: the worker is served from it,
   so its scope is the one thing that is always right. */
var BASE = new URL('./', self.location.href).pathname;
function inApp(p) { return p.indexOf(BASE) === 0; }

/* cache:'reload' so the copy saved at install comes from the server, not from
   the browser's own HTTP cache (GitHub Pages sends max-age=600, so that cache
   can hold a ten-minute-old page right after a deploy) */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(APP.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

/* Network first: ask the server (revalidating, so the HTTP cache cannot answer
   with a stale copy), keep what it says for offline, and fall back to the last
   copy, then to the one saved at install. */
function fresh(e, key) {
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    if (r.ok) {
      var copy = r.clone();
      caches.open('tutor-data').then(function (c) { c.put(key, copy); });
    }
    return r;
  }).catch(function () {
    return caches.open('tutor-data').then(function (c) { return c.match(key); }).then(function (hit) {
      return hit || caches.match(e.request) || caches.match('index.html');
    });
  }));
}

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf('tutor-app-') === 0 && k !== VERSION;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* the page, the questions and the selection: network first */
  if (req.mode === 'navigate') return fresh(e, 'index.html');
  if (/Master_questions\.csv$/.test(url.pathname) || /\/selection\.js$/.test(url.pathname)) {
    return fresh(e, url.pathname);
  }

  /* figures: cached once seen */
  if (/\/www\//.test(url.pathname) ||
      (/\.(png|jpe?g|gif|svg|webp)$/i.test(url.pathname) && !inApp(url.pathname))) {
    e.respondWith(caches.open('tutor-figures').then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (r) { if (r.ok) c.put(req, r.clone()); return r; });
      });
    }));
    return;
  }

  /* the app and KaTeX fonts: cache first, filled as they are used */
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (r) {
      if (r.ok && inApp(url.pathname)) {
        var copy = r.clone();
        caches.open(VERSION).then(function (c) { c.put(req, copy); });
      }
      return r;
    }).catch(function () {
      if (req.mode === 'navigate') return caches.match('index.html');
      throw new Error('offline');
    });
  }));
});
