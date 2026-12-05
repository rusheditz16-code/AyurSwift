/* AyurSwift Service Worker — Web Push Notifications, Deep-Linking & Immutable Image Cache */

const IMG_CACHE_NAME = 'ayurswift-img-cache-v1';
const MAX_CACHED_IMAGES = 200;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('ayurswift-img-cache-') && k !== IMG_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Cache-first ONLY for content-addressed immutable product images (/api/product-image/*)
// Never caches HTML pages, /api/catalog, /api/orders, or /admin.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch {
    return;
  }

  if (
    reqUrl.origin !== self.location.origin ||
    !reqUrl.pathname.startsWith('/api/product-image/')
  ) {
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
