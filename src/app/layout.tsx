import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#0C831F',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.ayurswift.in'),
  title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy — Scheduled Bhavnagar Slot Delivery',
  description:
    'Order genuine Ayurvedic & everyday wellness essentials. Choose flexible Bhavnagar delivery slots (9–10 AM, 10–11 AM, 6–7 PM, 7–8 PM) or 2–4 day All-India tracked courier.',
  applicationName: 'AyurSwift',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AyurSwift',
  },
  alternates: {
    canonical: 'https://www.ayurswift.in',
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
        url: '/ayurswift-logo.png',
        width: 1200,
        height: 630,
        alt: 'AyurSwift — Tradition Meets Speed',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy',
    description:
      'Genuine Ayurvedic & wellness essentials delivered in Bhavnagar slots or 2–4 day All-India courier.',
    images: ['/ayurswift-logo.png'],
  },
  icons: {
    icon: '/ayurswift-icon.png',
    apple: '/ayurswift-icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* App Router root layout loads font globally without blocking offline builds */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8F6F1] text-[#111827] font-sans selection:bg-[#DCFCE7] selection:text-[#0A5C16]">
        {children}
      </body>
    </html>
  );
}
