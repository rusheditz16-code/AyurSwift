import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AyurSwift Admin Hub',
  applicationName: 'AyurSwift Admin',
  manifest: '/admin/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'AyurSwift Admin',
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
