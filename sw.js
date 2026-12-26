// Keeps the installed app up to date. The newest page is always tried first; the last good copy is only for
// when there's no signal or it's too slow. The map library never changes, so it's kept.
const KEEP = "blue-light-map-1", PAGE = new URL("./", self.registration.scope).href;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(KEEP).then((c) => c.add(new Request(PAGE, { cache: "no-cache" }))));
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("blue-light-map-") && k !== KEEP) await caches.delete(k);
  await self.clients.claim();
})()));

async function page(event) {
  const c = await caches.open(KEEP);
  const fresh = fetch(PAGE, { cache: "no-cache" }).then(async (r) => { if (!r.ok) throw new Error(r.status); await c.put(PAGE, r.clone()); return r; });
  event.waitUntil(fresh.catch(() => {}));
  const slow = new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000));
  try { return await Promise.race([fresh, slow]); } catch { return (await c.match(PAGE)) || fresh; }
}
async function library(req) {
  const c = await caches.open(KEEP), kept = await c.match(req);
  if (kept) return kept;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") await c.put(req, r.clone());
  return r;
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate" && [PAGE, PAGE + "index.html"].includes(u.origin + u.pathname)) e.respondWith(page(e));
  else if (u.origin === "https://unpkg.com") e.respondWith(library(e.request));
});
