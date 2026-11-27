const CACHE_NAME = 'cenaverano-offline-v1';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key.startsWith('cenaverano-offline-') && key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    const isSameOrigin = url.origin === self.location.origin;

    // Navegación principal (HTML): Red primero para recibir mejoras, con respaldo total desde caché offline
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                    }
                    return res;
                })
                .catch(async () => {
                    const cache = await caches.open(CACHE_NAME);
                    return (
                        (await cache.match(req, { ignoreSearch: true })) ||
                        (await cache.match('./cenaverano.html')) ||
                        (await cache.match('./index.html')) ||
                        (await cache.match('./'))
                    );
                })
        );
        return;
    }

    // Recursos locales (audios MP3, fondo, músicas, Tailwind, QR): Caché primero para 0 latencia y 100% offline
    if (isSameOrigin) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                const cached = await cache.match(req, { ignoreSearch: true });
                if (cached) return cached;

                try {
                    const res = await fetch(req);
                    if (res && res.ok) {
                        cache.put(req, res.clone());
                    }
                    return res;
                } catch (err) {
                    return new Response('', { status: 503, statusText: 'Offline' });
                }
            })
        );
    }
});
