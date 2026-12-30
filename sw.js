// IDentidad nueveonce: funcionamiento sin conexión.
// Los datos, las fotos y los diseños nunca pasan por aquí: se quedan en el navegador.
const CACHE = "identidad-v3";
const MARCA = "<title>IDentidad nueveonce</title>";
const EXTRAS = ["./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./heic.js"];

// Solo se guarda la app de verdad: nunca un error ni la página de acceso de un wifi.
async function esLaApp(res) {
  if (!res || !res.ok || res.redirected || res.type !== "basic") return false;
  return (await res.clone().text()).slice(0, 20000).includes(MARCA);
}
async function guardada() { return (await caches.open(CACHE)).match("./index.html"); }

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), res = await fetch("./index.html", { cache: "no-cache" });
    if (!(await esLaApp(res))) throw new Error("La respuesta no es la app");
    await c.put("./index.html", res);
    await Promise.all(EXTRAS.map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("identidad-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(new URL("./", location.href).pathname)) return;
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      let res = null;
      try { res = await fetch(req); } catch (err) {}
      if (await esLaApp(res)) { const c = await caches.open(CACHE); await c.put("./index.html", res.clone()); return res; }
      return (await guardada()) || res || Response.error();
    })());
    return;
  }
  // Íconos: responde lo guardado y lo actualiza por detrás.
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(req);
    const red = fetch(req).then(r => { if (r.ok && r.type === "basic") c.put(req, r.clone()); return r; });
    if (hit) { e.waitUntil(red.catch(() => {})); return hit; }
    return red;
  })());
});
