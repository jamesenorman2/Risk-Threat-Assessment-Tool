/*
  Service worker for the Security Risk & Threat Assessment Tool.

  Scope is the site root, so it must be served from "/sw.js". Everything the
  app needs to start is saved on the first visit: the page, its libraries and
  fonts (build.js puts them under /vendor and lists them here) and the
  reference libraries from /api/db, so it opens with no signal, presets included.

  __APP_VERSION__ is replaced with the app version by build.js, so every
  release lands in a fresh cache and the old ones are dropped on activate.
*/
var APP_VERSION = "__APP_VERSION__";
var VERSION = APP_VERSION.charAt(0) === "_" ? "dev" : APP_VERSION;
var SHELL_CACHE = "rta-shell-v" + VERSION;
var SHELL_URLS = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/favicon.svg",
  "/api/db",
  /*__VENDOR__*/
];

function isCacheable(response) {
  return response && response.ok && response.type === "basic";
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      // Added one at a time: a single failure must not abort the install.
      return Promise.all(SHELL_URLS.map(function (url) {
        return fetch(url, { credentials: "same-origin", cache: "reload" })
          .then(function (res) { if (isCacheable(res)) return cache.put(url, res); })
          .catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== SHELL_CACHE && key.indexOf("rta-") === 0) {
          return caches.delete(key);
        }
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Network first, falling back to the cached copy when offline.
function networkFirst(request, cacheName, fallbackUrl) {
  return fetch(request).then(function (response) {
    if (isCacheable(response)) {
      var copy = response.clone();
      caches.open(cacheName).then(function (cache) { cache.put(fallbackUrl || request, copy); });
    }
    return response;
  }).catch(function () {
    return caches.match(fallbackUrl || request).then(function (hit) {
      return hit || Response.error();
    });
  });
}

// Cache first, refreshing the entry in the background for the next load.
function cacheFirst(request, cacheName) {
  return caches.match(request).then(function (hit) {
    var network = fetch(request).then(function (response) {
      if (isCacheable(response)) {
        var copy = response.clone();
        caches.open(cacheName).then(function (cache) { cache.put(request, copy); });
      }
      return response;
    }).catch(function () { return hit || Response.error(); });
    return hit || network;
  });
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  // The reference libraries behind the presets: live when there is a connection.
  if (url.origin === self.location.origin && url.pathname === "/api/db") {
    event.respondWith(networkFirst(request, SHELL_CACHE, "/api/db"));
    return;
  }

  // All other API traffic is always live — never cached, never served stale.
  if (url.origin === self.location.origin && url.pathname.indexOf("/api/") === 0) return;

  // Page loads: prefer the network so a new release is picked up immediately,
  // fall back to the cached shell when there's no connection.
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL_CACHE, "/"));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  }
});
