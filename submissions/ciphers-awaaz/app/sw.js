const cacheName = "awaaz-shell-v2";
const shell = [
  "./index.html", "./styles.css", "./design.css", "./app.js", "./attachment.js", "./desk.js",
  "./dictation.js", "./escalation-slip.js", "./filing.js", "./guided.js", "./i18n.js",
  "./monitor.js", "./preferences.js", "./receipt-speech.js", "./routing.js", "./site.js",
  "./sync.js", "./tickets.js", "./tracking-speech.js", "./assets/awaaz.svg",
  "./assets/noto-naskh-arabic.woff2", "./assets/hero.webp", "./assets/water.webp",
  "./assets/electricity.webp", "./assets/hospital.webp", "./assets/sanitation.webp",
  "./assets/safety.webp", "./assets/guide.webp", "./assets/help.webp"
];
const staticURLs = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("awaaz-shell-") && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const root = new URL(self.registration.scope);
  if (request.mode === "navigate" && (url.pathname === root.pathname ||
      url.pathname === new URL("index.html", root).pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(new URL("index.html", root).href)));
  } else if (staticURLs.has(url.href)) {
    event.respondWith(caches.match(request).then(response => response || fetch(request)));
  }
});
