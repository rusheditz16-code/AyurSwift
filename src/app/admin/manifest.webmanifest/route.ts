import { NextResponse } from 'next/server';

export function GET() {
  const manifest = {
    id: '/admin',
    name: 'AyurSwift Admin Hub',
    short_name: 'AyurSwift Admin',
    description: 'AyurSwift Dark-Store Command & Order Dispatch App',
    start_url: '/admin',
    scope: '/admin',
    display: 'standalone',
    background_color: '#090D16',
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
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
