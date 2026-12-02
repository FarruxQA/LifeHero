// Сначала сеть, чтобы обновления доходили сразу; кэш нужен для работы без интернета.
// Любой новый файл игры добавляй в FILES и поднимай CACHE_NAME (см. CLAUDE.md).
const CACHE_NAME = 'lifehero-v15';
const FILES = [
  './', 'index.html', 'style.css', 'logic.js', 'avatar.js', 'pixel.js', 'pets.js', 'sound.js', 'share.js', 'duel.js', 'app.js', 'icons.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lifehero-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(e.request, copy)));
      }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
