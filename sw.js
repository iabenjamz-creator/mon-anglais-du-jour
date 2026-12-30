/* Service worker : l'app marche hors ligne.
   - Les fichiers de l'app sont mis en cache à l'installation.
   - Les leçons (data/lessons.json) : on essaie le réseau d'abord, sinon le cache.
   - Les polices Google : cache en arrière-plan.
   Le numéro de version change à chaque mise à jour de l'app. */

const VERSION = "v2.6.1";
const SHELL = `mad-shell-${VERSION}`;
const DATA = "mad-data";
const FONTS = "mad-fonts";
const SHELL_FILES = ["./", "./index.html", "./style.css", "./app.js", "./manifest.webmanifest", "./icons/icon.svg", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  // La nouvelle version prend la main tout de suite : la page se recharge seule (voir app.js).
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("mad-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Les fichiers audio : laissés au navigateur (Safari les lit par morceaux, un cache les casserait).
  if (url.origin === location.origin && url.pathname.includes("/audio/") && url.pathname.endsWith(".m4a")) return;
  // Les leçons : réseau d'abord (toujours la version du jour), cache sinon.
  if (url.origin === location.origin && (url.pathname.endsWith("/data/lessons.json") || url.pathname.endsWith("/audio/index.json"))) {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(DATA).then(c => c.put(url.pathname, copy)); return r; }).catch(() => caches.open(DATA).then(c => c.match(url.pathname)).then(r => r || new Response("{}", { headers: { "Content-Type": "application/json" } }))));
    return;
  }
  // Les polices : ce qu'on a en cache, et on rafraîchit derrière.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(async c => { const hit = await c.match(req); const net = fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => hit); return hit || net; }));
    return;
  }
  // L'app elle-même : cache d'abord, réseau sinon (et on garde la réponse).
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(req, copy)); } return r; })));
  }
});
