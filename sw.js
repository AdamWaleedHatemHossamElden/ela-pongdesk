// Cache only this app's static files. Never intercept other GitHub Pages projects.
const prefix = "ela-pongdesk-static-";
const cacheName = prefix + "8";
const root = self.registration.scope;
const urls = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "reports.js",
  "desk.css",
  "desk.js",
  "engine.js",
  "challonge.js",
  "cloud-config.js",
  "vendor/supabase.js",
  "sync.js",
  "cloud.js",
  "mark.svg",
  "ela-logo.png",
  "banner.svg",
  "empty.svg",
  "fonts/dm-sans-latin-400-normal.woff2",
  "fonts/dm-sans-latin-500-normal.woff2",
  "fonts/dm-sans-latin-700-normal.woff2",
  "fonts/barlow-condensed-latin-800-italic.woff2",
  "fonts/barlow-condensed-latin-900-italic.woff2",
].map((path) => new URL(path, root).href);
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(urls.map((url) => new Request(url, { cache: "reload" })))),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith(prefix) && k !== cacheName).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  if (event.request.method !== "GET" || !urls.includes(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(url.href)) || fetch(event.request);
    })(),
  );
});
