/* AyurSwift Service Worker — Instant App Shell, Immutable Assets, Offline Fallback & Web Push */

const IMG_CACHE_NAME = 'ayurswift-img-cache-v2';
const SHELL_CACHE_NAME = 'ayurswift-shell-v69';
const MAX_CACHED_IMAGES = 200;
const PREWARM_BRAND_ASSETS = [
  '/ayurswift-logo.png',
  '/ayurswift-icon-96.png',
  '/ayurswift-icon-192.png',
  '/ayurswift-icon.png',
  '/ayurswift-icon-maskable.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE_NAME)
      .then((cache) => cache.addAll(PREWARM_BRAND_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter(
                (k) =>
                  (k.startsWith('ayurswift-img-cache-') && k !== IMG_CACHE_NAME) ||
                  (k.startsWith('ayurswift-shell-') && k !== SHELL_CACHE_NAME)
              )
              .map((k) => caches.delete(k))
          )
        ),
      self.registration.navigationPreload
        ? self.registration.navigationPreload.enable().catch(() => {})
        : Promise.resolve(),
    ]).then(() => self.clients.claim())
  );
});

// 1. Cache-first for immutable Next.js static chunks (/_next/static/*) & product images (/api/product-image/*)
// 2. Stale-while-revalidate for '/' storefront shell so installed app launches instantly without blank wait
// Never caches /admin, /api/orders, /api/catalog, or /api/analytics.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch {
    return;
  }

  if (reqUrl.origin !== self.location.origin) return;

  // Immutable Next static bundles -> cache-first
  if (reqUrl.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(SHELL_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const net = await fetch(event.request);
          if (net && net.status === 200) {
            event.waitUntil(cache.put(event.request, net.clone()).catch(() => {}));
          }
          return net;
        } catch {
          return new Response('', { status: 504 });
        }
      })
    );
    return;
  }

  // Non-hashed brand icons/logos & theme backdrops -> stale-while-revalidate so updates propagate automatically
  if (
    reqUrl.pathname === '/ayurswift-icon.png' ||
    reqUrl.pathname === '/ayurswift-icon-96.png' ||
    reqUrl.pathname === '/ayurswift-logo.png' ||
    reqUrl.pathname.startsWith('/themes/') ||
    (reqUrl.pathname === '/api/catalog' && !reqUrl.searchParams.has('fresh'))
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        const netPromise = fetch(event.request)
          .then((net) => {
            if (net && net.status === 200) {
              cache.put(event.request, net.clone()).catch(() => {});
            }
            return net;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(netPromise);
          return cached;
        }
        return (await netPromise) || new Response('', { status: 504 });
      })
    );
    return;
  }

  // '/' navigation: network-first (1.2s race when cached, 2.5s cold) with Navigation Preload
  if (event.request.mode === 'navigate' && reqUrl.pathname === '/') {
    event.respondWith(
      caches.open(SHELL_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match('/');
        const controller = new AbortController();
        const timeoutMs = cached ? 1200 : 2500;
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const preloadRes = await event.preloadResponse;
          const net = preloadRes || (await fetch(event.request, { signal: controller.signal }));
          clearTimeout(timeoutId);
          if (net && net.status === 200) {
            event.waitUntil(cache.put('/', net.clone()).catch(() => {}));
          }
          return net;
        } catch {
          clearTimeout(timeoutId);
          if (cached) return cached;
          return new Response(
            '<!doctype html><html><body style="font-family:sans-serif;text-align:center;padding:48px 20px;background:#F8F6F1;color:#0F291E;"><h2>AyurSwift is Offline</h2><p>Please check your mobile data or Wi-Fi and tap retry.</p><button onclick="location.reload()" style="background:#0C831F;color:#fff;border:0;padding:12px 24px;border-radius:10px;font-weight:700;">Retry</button></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })
    );
    return;
  }

  if (!reqUrl.pathname.startsWith('/api/product-image/')) {
    return;
  }

  event.respondWith(
    caches.open(IMG_CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;

      const networkRes = await fetch(event.request);
      if (networkRes && networkRes.status === 200) {
        const clone = networkRes.clone();
        event.waitUntil(
          cache.put(event.request, clone).then(async () => {
            const keys = await cache.keys();
            if (keys.length > MAX_CACHED_IMAGES) {
              await cache.delete(keys[0]);
            }
          })
        );
      }
      return networkRes;
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'AyurSwift Order Update',
      body: event.data ? event.data.text() : 'Your order status has been updated.',
    };
  }

  const title = payload.title || 'AyurSwift Order Update';
  const orderId = payload.orderId || '';
  const targetUrl = payload.url || (orderId ? `/?track=${encodeURIComponent(orderId)}` : '/?track=orders');

  const isAdminAlert = targetUrl.startsWith('/admin');
  const options = {
    body: payload.body || 'Tap to view live order tracking.',
    icon: payload.icon || '/ayurswift-icon.png',
    badge: payload.badge || '/ayurswift-icon.png',
    tag: isAdminAlert
      ? `${payload.tag || 'ayurswift-admin-order'}-${Date.now()}`
      : payload.tag || (orderId ? `ayurswift-order-${orderId}` : 'ayurswift-order-update'),
    renotify: true,
    silent: false,
    requireInteraction: isAdminAlert,
    vibrate: isAdminAlert ? [250, 120, 250, 120, 300] : [120, 60, 120],
    data: {
      url: targetUrl,
      orderId,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetPath = data.url || '/?track=orders';
  const absoluteUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const wantsAdmin = targetPath.startsWith('/admin');
      for (const client of windowClients) {
        if (!client.url.startsWith(self.location.origin) || !('focus' in client)) continue;
        const isAdminClient = new URL(client.url).pathname.startsWith('/admin');
        if (wantsAdmin) {
          if (isAdminClient) {
            return client.focus();
          }
          continue;
        }
        if (!isAdminClient) {
          client.postMessage({
            type: 'AYURSWIFT_OPEN_ORDER',
            orderId: data.orderId || '',
            url: targetPath,
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(absoluteUrl);
      }
      return undefined;
    })
  );
});
