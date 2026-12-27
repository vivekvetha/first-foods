/* Opens the page without signal. The log itself is kept by Firebase, not here. */
const CACHE = "first-foods-1", PAGE = ["/","/manifest.webmanifest","/icon-192.png"];
addEventListener("install",e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGE)).then(() => skipWaiting())));
addEventListener("activate",e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
const keep = async (key,res) => { if (res.ok) (await caches.open(CACHE)).put(key,res.clone()); return res; };
addEventListener("fetch",e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET") return;
  /* Firebase library files and fonts have a fixed version in their address, so the saved copy is always right. */
  if (u.host === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/") || u.host === "fonts.gstatic.com" || u.host === "fonts.googleapis.com")
    return e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => keep(e.request,r))));
  /* Everything of our own: newest first, saved copy only without signal. Never touch Google sign-in pages. */
  if (u.origin !== location.origin || u.pathname.startsWith("/__/") && u.pathname !== "/__/firebase/init.json") return;
  const key = e.request.mode === "navigate" ? "/" : e.request;
  e.respondWith(fetch(e.request).then(r => keep(key,r)).catch(async () => await caches.match(key) || Response.error()));
});
