// NUR Ngaji Manager — service worker
// Naikkan VERSION setiap kali index.html dikemas kini supaya telefon ambil versi baru.
const VERSION = "nur-ngaji-v1.4.0";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache:"reload"})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(async keys => {
      // Sekali sahaja: versi 1.0–1.3 tiada butang kemas kini, jadi muat semula halaman lama secara automatik
      const lama = keys.some(k => /^nur-ngaji-v1\.[0-3]\./.test(k));
      await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
      await self.clients.claim();
      if (lama) for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
    })
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.searchParams.has("semak")) return; // semakan versi: terus ke pelayan

  // Halaman app: cuba rangkaian dulu (dapat versi terkini), jatuh balik ke cache bila offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req.url, { cache: "no-store", credentials: "same-origin" })
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); return res; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Fon Google & fail app: cache dulu, kemas kini di belakang
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
