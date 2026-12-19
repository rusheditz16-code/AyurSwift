import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'AyurSwift — Ayurvedic & OTC Pharmacy',
    short_name: 'AyurSwift',
    description:
      'Authentic Ayurvedic & OTC medicines delivered to your door with real-time order alerts.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    prefer_related_applications: false,
    background_color: '#F8F6F1',
    theme_color: '#F8F6F1',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/ayurswift-icon-192.png?v=festive2026',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/ayurswift-icon.png?v=festive2026',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/ayurswift-icon-maskable.png?v=festive2026',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Search Medicines',
        short_name: 'Search',
        url: '/?focus=search',
        icons: [{ src: '/ayurswift-icon-192.png?v=festive2026', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'My Orders',
        short_name: 'Orders',
        url: '/?track=orders',
        icons: [{ src: '/ayurswift-icon-192.png?v=festive2026', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
