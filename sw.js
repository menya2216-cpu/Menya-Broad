/* Broad service worker */
var V = "broad-v1";
var SHELL = ["/", "/icon-192.png", "/icon-512.png", "/favicon.svg"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.origin !== location.origin) return;

  /* manifest: always fresh, never cached */
  if (u.pathname === "/manifest.json") {
    e.respondWith(fetch(r, { cache: "no-store" }));
    return;
  }

  /* pages: network first, cached shell if offline */
  if (r.mode === "navigate") {
    e.respondWith(
      fetch(r).then(function (res) {
        var cp = res.clone();
        caches.open(V).then(function (c) { c.put("/", cp); });
        return res;
      }).catch(function () { return caches.match("/"); })
    );
    return;
  }

  /* other files: network first, cache as offline fallback */
  e.respondWith(
    fetch(r).then(function (res) {
      var cp = res.clone();
      caches.open(V).then(function (c) { c.put(r, cp); });
      return res;
    }).catch(function () { return caches.match(r); })
  );
});
