const shell = 'colonias-shell-v1';
const files = [
  '/', '/app.js', '/storage.js', '/collection.js', '/design.js', '/style.css', '/manifest.json', '/icon.svg',
  '/icon-180.png', '/icon-192.png', '/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell);
    await cache.addAll(files);
    for (const file of ['/theme.css']) {
      const response = await fetch(file, { cache: 'reload' });
      if (response.ok) await cache.put(file, response);
    }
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
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(request).catch(() => caches.match('/')));
  } else if (files.includes(url.pathname) || ['/theme.css'].includes(url.pathname)) {
    event.respondWith((async () => (await caches.match(url.pathname)) || fetch(request))());
  }
});
