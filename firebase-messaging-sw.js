/* Broad push notifications (Firebase Cloud Messaging).
   Upload to the same folder as index.html (site root). */

/* open Broad when a notification is tapped (must stay above the Firebase imports) */
self.addEventListener("notificationclick", function (e) {
  e.stopImmediatePropagation();
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});

/* show every push with the Broad name and logo (must stay above the Firebase imports) */
self.addEventListener("push", function (e) {
  var p = {};
  try { p = e.data.json(); } catch (x) {}
  var n = p.notification || p.data || {};
  if (!n.title && !n.body) return;
  e.stopImmediatePropagation();
  e.waitUntil(self.registration.showNotification(n.title || "Broad", {
    body: n.body || "",
    icon: "/icon-512.png",
    badge: "/badge.png",
    image: n.image
  }));
});

importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBlTdpm_8Ii0Xsn7-je4p_7C6KOgQ0hMac",
  authDomain: "broadchat-37c1e.firebaseapp.com",
  projectId: "broadchat-37c1e",
  storageBucket: "broadchat-37c1e.firebasestorage.app",
  messagingSenderId: "676270123868",
  appId: "1:676270123868:web:ae8e8cba2fb72dd42def99",
  measurementId: "G-PNY53XE2VS"
});

/* Firebase shows console notifications by itself when Broad is closed or in the background */
firebase.messaging();
