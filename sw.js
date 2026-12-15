const prefix = "devdock:" + self.registration.scope + ":";
const version = prefix + "v2.0.0";
const assets = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.svg",
  "./style.css",
  "./app.js",
  "./assets/icons.js",
  "./assets/vendor.js",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/inter.woff2",
  "./assets/viet.woff2",
  "./assets/mono.woff2",
  "./core/storage.js",
  "./core/registry.js",
  "./core/fs-sync.js",
  "./core/markdown.js",
  "./core/mermaid-mini.js",
  "./core/zip.js",
  "./core/starter.js",
  "./editor/block-editor.js",
  "./tools/payload.js",
  "./tools/curl.js",
  "./tools/crypto.js",
  "./tools/time.js",
  "./tools/binder.js",
  "./tools/in.js",
  "./tools/regex.js",
  "./core/regex-worker.js",
  "./assets/pattern.js",
];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        assets.map((path) => new Request(path, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== version)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method === "GET" && req.url.startsWith(self.registration.scope))
    event.respondWith(
      caches
        .open(version)
        .then(
          async (c) =>
            (await c.match(req, { ignoreSearch: true })) || fetch(req),
        ),
    );
});
