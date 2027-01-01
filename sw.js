/* Broad service worker */
var V = "broad-v4";
var META = "broad-meta"; /* favourite saved by index.html, never delete */
var SHELL = ["/", "/chat.html", "/icon-192.png", "/icon-512.png", "/badge-96.png", "/favicon.svg"];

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
      return Promise.all(keys.filter(function (k) { return k !== V && k !== META; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  var u = new URL(r.url);
  if (u.origin !== location.origin) return;

  /* manifest: always fresh, never cached */
  if (u.pathname === "/manifest.json") {
    e.respondWith(fetch(r, { cache: "no-store" }));
    return;
  }

  /* network first; each page and file is cached under its own path */
  var key = u.pathname === "/index.html" ? "/" : u.pathname;
  e.respondWith(
    fetch(r).then(function (res) {
      if (res.status === 200) {
        var cp = res.clone();
        e.waitUntil(caches.open(V).then(function (c) { return c.put(key, cp); }).catch(function () {}));
      }
      return res;
    }).catch(function () {
      return caches.match(key).then(function (hit) {
        if (hit) return hit;
        return r.mode === "navigate" ? caches.match("/") : Response.error();
      });
    })
  );
});

/* one place that draws every notification */
function notify(title, o) {
  o = o || {};
  return self.registration.showNotification(title, {
    body: o.body || "",
    icon: o.icon || "/icon-192.png",
    badge: "/badge-96.png",
    tag: o.tag,
    renotify: !!o.tag,
    vibrate: [200, 100, 200],
    data: { url: o.url || "/" }
  });
}

/* reminders from the broad-reminders Worker arrive as an empty push: ask it what is due */
var REMIND_API = "https://broad-reminders.menyabusiness6.workers.dev";
function remind() {
  return self.registration.pushManager.getSubscription().then(function (s) {
    return fetch(REMIND_API + "/due", { method: "POST", body: JSON.stringify({ endpoint: s.endpoint }) });
  }).then(function (r) { return r.json(); }).catch(function () { return []; }).then(function (list) {
    if (!Array.isArray(list) || !list.length) list = [{ name: "Broad", msg: "Your station is waiting." }];
    return Promise.all(list.map(function (i) {
      return notify(i.name, { body: i.msg, tag: "remind-" + i.name });
    }));
  });
}

/* push sent from the reminder Worker, a server or Firebase Console */
self.addEventListener("push", function (e) {
  if (!e.data) { e.waitUntil(remind()); return; }
  var p = {};
  try { p = e.data.json() || {}; } catch (x) { p = { notification: { body: e.data.text() } }; }
  var n = p.notification || {}, d = p.data || {};
  e.waitUntil(notify(n.title || d.title || "Broad", {
    body: n.body || d.body,
    icon: n.icon || d.icon,
    tag: n.tag || d.tag,
    url: (p.fcmOptions && p.fcmOptions.link) || d.url || n.click_action
  }));
});

/* favourite reminder, at most once a day */
self.addEventListener("periodicsync", function (e) {
  if (e.tag !== "broad-remind") return;
  e.waitUntil(caches.open(META).then(function (c) {
    return c.match("last").then(function (r) { return r ? r.text() : "0"; }).then(function (last) {
      if (Date.now() - Number(last) < 864e5) return;
      return c.match("fav").then(function (r) { return r ? r.json() : {}; }).then(function (f) {
        return notify(f.name ? f.name + " is waiting for you" : "Come back to Broad", {
          body: "Tap to watch or listen.",
          tag: "broad-remind",
          url: f.url
        }).then(function () { return c.put("last", new Response(String(Date.now()))); });
      });
    });
  }));
});

/* tap: open the right page */
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "/";
  var full = new URL(url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].url === full) return list[i].focus();
    return self.clients.openWindow(full);
  }));
});
