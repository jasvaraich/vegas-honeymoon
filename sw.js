// Offline cache for the honeymoon app.
// Bump CACHE whenever any app file changes, so installed copies pick up the update.
var CACHE = 'honeymoon-v49';
var FILES = [
  './',
  './index.html',
  './styles.css',
  './content.js',
  './app.js',
  './manifest.webmanifest',
  './icon.svg',
  './assets/bubu-dudu.png',
  './assets/giggle.mp3',
  './assets/shimmering-object.mp3',
  './assets/stamp.mp3'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Network first, so content edits reach her phone on the next online open.
  // Offline, the last saved copy is used.
  event.respondWith(
    fetch(req).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true })
        .then(function (hit) { return hit || caches.match('./index.html', { ignoreSearch: true }); });
    })
  );
});
