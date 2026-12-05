import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AnalyticsTracker } from '@/components/AnalyticsTracker';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-jakarta',
});

export const viewport: Viewport = {
  themeColor: '#0C831F',
  viewportFit: 'cover',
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
    <html lang="en" className={`h-full antialiased ${plusJakartaSans.variable}`}>
      <body className="min-h-full flex flex-col bg-[#F8F6F1] text-[#111827] font-sans selection:bg-[#DCFCE7] selection:text-[#0A5C16]">
        <AnalyticsTracker />
        <PwaInstallPrompt />
        {children}
      </body>
    </html>
  );
}
