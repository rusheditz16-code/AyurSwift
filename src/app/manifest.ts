import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AyurSwift — Ayurvedic & OTC Pharmacy',
    short_name: 'AyurSwift',
    description:
      'Authentic Ayurvedic & OTC medicines delivered to your door with real-time order alerts.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F6F1',
    theme_color: '#0C831F',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/ayurswift-icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/ayurswift-icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
