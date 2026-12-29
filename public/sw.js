// AutoLab · service worker básico: la app abre aunque la red falle.
// Nunca guarda en caché la API (datos personales y del taller).
const CACHE = "autolab-v3";
const BASE = ["/", "/bot.js", "/bot.css", "/extras.js", "/vendor/qrcode.js", "/vendor/jsQR.js", "/vehiculo.html", "/cotizacion.html", "/icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/fotos/")) return;
  const pagina = e.request.mode === "navigate";
  // Páginas: primero la red (siempre lo más nuevo); si no hay conexión, la copia guardada
  if (pagina) {
    e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); if (r.ok && url.pathname === "/") caches.open(CACHE).then(c => c.put("/", copia)); return r; })
      .catch(() => caches.match(url.pathname.startsWith("/v/") ? "/vehiculo.html" : url.pathname.startsWith("/c/") ? "/cotizacion.html" : "/")));
    return;
  }
  // Archivos: la copia guardada y se actualiza en segundo plano
  e.respondWith(caches.match(e.request).then(guardado => {
    const red = fetch(e.request).then(r => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); } return r; }).catch(() => guardado);
    return guardado || red;
  }));
});
