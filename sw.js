/* O Envelope — service worker
   Troque VERSAO sempre que mudar este arquivo ou os ícones. */
const VERSAO = "envelope-v2";
const FONTES = "envelope-fontes";
const CAPAS = "envelope-capas";
const BASE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== FONTES && k !== CAPAS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Página: busca a versão nova na internet; se demorar ou estiver offline, abre a salva.
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(VERSAO);
      const rede = fetch(req).then(r => { if (r.ok) cache.put("./index.html", r.clone()); return r; });
      const limite = new Promise(res => setTimeout(res, 3500));
      try {
        const r = await Promise.race([rede, limite]);
        if (r) return r;
      } catch (_) {}
      const salva = await cache.match("./index.html");
      return salva || rede;
    })());
    return;
  }

  // Fontes do Google: usa a salva e atualiza por trás.
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com") {
    e.respondWith((async () => {
      const cache = await caches.open(FONTES);
      const salva = await cache.match(req);
      const rede = fetch(req).then(r => { if (r.ok || r.type === "opaque") cache.put(req, r.clone()); return r; }).catch(() => salva);
      return salva || rede;
    })());
    return;
  }

  // Capas dos filmes: guarda na primeira vez e depois abre direto do aparelho.
  if (url.origin === location.origin && url.pathname.includes("/posters/")) {
    e.respondWith((async () => {
      const cache = await caches.open(CAPAS);
      const salva = await cache.match(req);
      if (salva) return salva;
      const r = await fetch(req);
      if (r.ok) e.waitUntil(cache.put(req, r.clone()));
      return r;
    })());
    return;
  }

  // Ícones e manifest do próprio site.
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(s => s || fetch(req)));
  }
});
