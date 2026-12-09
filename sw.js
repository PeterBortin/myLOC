/* БАЛАЧКА · service worker: тримає оболонку (index.html) у кеші, щоб застосунок відкривався без мережі.
   Моделі сюди не потрапляють — вони лежать у Cache Storage окремо (transformers-cache, balachka-piper-v1). */
const SHELL = 'balachka-shell-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('balachka-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;            // моделі й CDN не чіпаємо
  const scope = new URL(self.registration.scope);
  const isShell = req.mode === 'navigate' || url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html';
  if (!isShell) return;
  // спершу кеш (миттєвий старт і офлайн), у фоні — свіжа версія на наступний запуск
  e.respondWith(
    caches.open(SHELL).then(async (cache) => {
      const hit = await cache.match('./');
      const net = fetch(req).then((res) => { if (res && res.ok) cache.put('./', res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      return res || new Response('Офлайн, а оболонки в кеші ще нема.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    })
  );
});
