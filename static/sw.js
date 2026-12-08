const shell = 'colonias-shell-8b9e52738d200ff6';
const files = [
  '/', '/app.js', '/foto.js', '/storage.js', '/collection.js', '/design.js', '/style.css', '/manifest.json', '/icon.svg',
  '/icon-180.png', '/icon-192.png', '/icon-512.png', '/theme.css',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell);
    await cache.addAll(files.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('colonias-shell-') && key !== shell) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/s/')) return;
  if (!files.includes(url.pathname) || (url.pathname === '/' && request.mode !== 'navigate')) return;
  event.respondWith((async () => {
    const cache = await caches.open(shell);
    let response;
    try {
      response = await fetch(request, { cache: 'no-cache' });
    } catch (error) {
      const cached = await cache.match(url.pathname);
      if (cached) return cached;
      throw error;
    }
    if (response.ok) {
      try { await cache.put(url.pathname, response.clone()); }
      catch (error) { console.warn('No se pudo actualizar la caché del shell.', error); }
    }
    return response;
  })());
});
