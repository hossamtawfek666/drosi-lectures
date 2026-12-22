/* Offline shell: the page and its posters open with no connection.
   Videos always come from the network; nothing heavy is pre-cached. */
var CACHE = 'drosi-v1';
var SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './assets/fonts/cairo-400.woff2',
    './assets/fonts/cairo-700.woff2',
    './assets/fonts/alexandria-700.woff2'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE).then(function (cache) {
            return cache.addAll(SHELL).catch(function () {});
        }).then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (key) { return key !== CACHE; })
                .map(function (key) { return caches.delete(key); }));
        }).then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;
    var url = new URL(request.url);
    if (url.origin !== location.origin) return; // video host: straight to the network

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).then(function (response) {
                var copy = response.clone();
                caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
                return response;
            }).catch(function () {
                return caches.match(request).then(function (hit) { return hit || caches.match('./index.html'); });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(function (hit) {
            if (hit) return hit;
            return fetch(request).then(function (response) {
                if (response.ok && url.pathname.indexOf('/assets/') !== -1) {
                    var copy = response.clone();
                    caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
                }
                return response;
            });
        })
    );
});
