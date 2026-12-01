/* AyurSwift Service Worker — Web Push Notifications & Live Order Deep-Linking */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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

  const options = {
    body: payload.body || 'Tap to view live order tracking.',
    icon: payload.icon || '/ayurswift-icon.png',
    badge: payload.badge || '/ayurswift-icon.png',
    tag: payload.tag || (orderId ? `ayurswift-order-${orderId}` : 'ayurswift-order-update'),
    renotify: true,
    vibrate: [120, 60, 120],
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
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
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
