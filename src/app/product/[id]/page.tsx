import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCachedPublicCatalog } from '@/lib/catalogCache';
import { INITIAL_PRODUCTS } from '@/lib/initialData';
import { normalizeProductMetadata } from '@/lib/productUtils';

const SITE_URL = 'https://www.ayurswift.in';

export const instant = false;

async function findProductById(id: string) {
  const decodedId = decodeURIComponent(id);
  const catalogResult = await getCachedPublicCatalog().catch(() => null);
  const list =
    catalogResult?.products ??
    INITIAL_PRODUCTS.map((p) => normalizeProductMetadata({ ...p, agencyCostPrice: 0 }));

  return list.find((p) => p.id === decodedId) || null;
}

function toAbsoluteImageUrl(rawUrl?: string | null): string {
  if (!rawUrl || !rawUrl.trim()) return `${SITE_URL}/ayurswift-icon.png`;
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
  return `${SITE_URL}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await findProductById(id);

  if (!product) {
    return {
      title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy',
      description: 'Order genuine Ayurvedic & wellness essentials on AyurSwift.',
      openGraph: {
        title: 'AyurSwift | Authentic Ayurvedic & OTC Pharmacy',
        description: 'Order genuine Ayurvedic & wellness essentials on AyurSwift.',
        url: SITE_URL,
        images: [{ url: `${SITE_URL}/ayurswift-icon.png`, width: 512, height: 512, alt: 'AyurSwift Logo' }],
      },
    };
  }

  const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.id)}`;
  const primaryImage = toAbsoluteImageUrl(product.imageUrl);
  const discountPct =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const title = `${product.name} — ₹${product.sellingPrice} | AyurSwift`;
  const description =
    discountPct > 0
      ? `Save ${discountPct}% (MRP ₹${product.mrp}) • ${product.packSize} by ${product.brand}. Genuine Ayurvedic care on AyurSwift.`
      : `${product.packSize} by ${product.brand} • Genuine Ayurvedic care on AyurSwift.`;

  return {
    title,
    description,
    openGraph: {
      type: 'website',
      url: productUrl,
      siteName: 'AyurSwift',
      title,
      description,
      images: [
        {
          url: primaryImage,
          width: 800,
          height: 800,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [primaryImage],
    },
  };
}

export default async function ProductShareRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/?product=${encodeURIComponent(decodeURIComponent(id))}`);
}
