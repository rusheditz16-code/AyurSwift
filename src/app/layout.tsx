import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Fraunces, Cormorant_Garamond } from 'next/font/google';
import './globals.css';
import { AnalyticsTracker } from '@/components/AnalyticsTracker';
import { LuxuryEntranceSplash } from '@/components/LuxuryEntranceSplash';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: 'variable',
  display: 'swap',
  preload: true,
  variable: '--font-jakarta',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  preload: true,
  variable: '--font-fraunces',
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  style: ['normal', 'italic'],
  display: 'swap',
  preload: true,
  variable: '--font-cormorant',
});

export const viewport: Viewport = {
  themeColor: '#F8F6F1',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.ayurswift.in'),
  title: 'AyurSwift — Authentic Ayurvedic Store & Fast Bhavnagar Delivery',
  description:
    'AyurSwift (ayurswift.in) — Order genuine Ayurvedic & everyday wellness essentials with fast Bhavnagar slot delivery and 2–4 day All-India tracked courier.',
  applicationName: 'AyurSwift',
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AyurSwift',
  },
  alternates: {
    canonical: 'https://www.ayurswift.in',
  },
  keywords: [
    'AyurSwift',
    'AyurSwift Bhavnagar',
    'Ayurvedic pharmacy Bhavnagar',
    'online Ayurvedic store India',
    'Ayurvedic medicine delivery Bhavnagar',
    'herbal wellness store',
    'OTC pharmacy Bhavnagar',
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://www.ayurswift.in',
    siteName: 'AyurSwift',
    title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy',
    description:
      'Genuine Ayurvedic & everyday wellness essentials with scheduled Bhavnagar slot delivery and All-India tracked courier.',
    images: [
      {
        url: 'https://www.ayurswift.in/ayurswift-icon.png',
        width: 512,
        height: 512,
        alt: 'AyurSwift — Tradition Meets Speed',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy',
    description:
      'Genuine Ayurvedic & wellness essentials delivered in Bhavnagar slots or 2–4 day All-India courier.',
    images: ['https://www.ayurswift.in/ayurswift-icon.png'],
  },
  icons: {
    icon: [
      { url: '/ayurswift-icon-96.png?v=festive2026', sizes: '96x96', type: 'image/png' },
      { url: '/ayurswift-icon-192.png?v=festive2026', sizes: '192x192', type: 'image/png' },
      { url: '/ayurswift-icon.png?v=festive2026', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/ayurswift-icon-96.png?v=festive2026',
    apple: [
      { url: '/apple-touch-icon.png?v=festive2026', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'LocalBusiness', 'Pharmacy'],
        '@id': 'https://www.ayurswift.in/#organization',
        name: 'AyurSwift',
        alternateName: 'AyurSwift Pharmacy',
        url: 'https://www.ayurswift.in',
        logo: 'https://www.ayurswift.in/ayurswift-icon.png',
        image: 'https://www.ayurswift.in/ayurswift-logo.png',
        description:
          'Authentic Ayurvedic & OTC Pharmacy offering scheduled Bhavnagar slot delivery and 2–4 day All-India tracked courier.',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Bhavnagar',
          addressRegion: 'GJ',
          addressCountry: 'IN',
        },
        areaServed: [
          { '@type': 'City', name: 'Bhavnagar' },
          { '@type': 'Country', name: 'India' },
        ],
      },
      {
        '@type': 'WebSite',
        '@id': 'https://www.ayurswift.in/#website',
        url: 'https://www.ayurswift.in',
        name: 'AyurSwift',
        alternateName: ['AyurSwift India', 'AyurSwift Bhavnagar', 'ayurswift.in'],
        publisher: { '@id': 'https://www.ayurswift.in/#organization' },
        potentialAction: {
          '@type': 'SearchAction',
          target: 'https://www.ayurswift.in/?q={search_term_string}',
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <html lang="en" className={`h-full antialiased ${plusJakartaSans.variable} ${fraunces.variable} ${cormorantGaramond.variable}`}>
      <body className="min-h-full flex flex-col bg-[#F9F6F0] text-[#181B18] font-sans selection:bg-[#E3F1EC] selection:text-[#134E3A]">
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ayurDeferredPrompt=e;window.dispatchEvent(new Event('ayur-install-ready'));});window.addEventListener('appinstalled',function(){window.__ayurDeferredPrompt=null;});`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AnalyticsTracker />
        <LuxuryEntranceSplash />
        {children}
      </body>
    </html>
  );
}
