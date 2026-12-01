import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';
import { PRODUCT_IMAGE_KEY_REGEX } from '@/lib/productImages';
import { getCachedProductImage } from '@/lib/productImageCache';

const IMMUTABLE_CDN_HEADERS = {
  'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
  'CDN-Cache-Control': 'public, s-maxage=31536000, immutable',
  'Vercel-CDN-Cache-Control': 'public, s-maxage=31536000, immutable',
  'X-Content-Type-Options': 'nosniff',
};

const NOT_FOUND_HEADERS = {
  'Cache-Control': 'public, max-age=10, s-maxage=10',
  'X-Content-Type-Options': 'nosniff',
};

/**
 * GET /api/product-image/[key]
 * Serves content-addressed product photos via a 4-layer cache:
 * Service Worker Cache Storage -> Browser HTTP Cache -> Vercel Edge CDN -> Next.js `'use cache'`.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  const { key } = await context.params;
  if (!key || !PRODUCT_IMAGE_KEY_REGEX.test(key)) {
    return new NextResponse('Invalid image key', { status: 400, headers: NOT_FOUND_HEADERS });
  }

  const etag = `"${key}"`;
  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch && (ifNoneMatch === etag || ifNoneMatch === `W/${etag}`)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ...IMMUTABLE_CDN_HEADERS,
        ETag: etag,
      },
    });
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return new NextResponse('Image storage unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  try {
    const cached = await getCachedProductImage(key);
    if (!cached) {
      return new NextResponse('Image not found', { status: 404, headers: NOT_FOUND_HEADERS });
    }

    const bytes = Buffer.from(cached.dataB64, 'base64');

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        ...IMMUTABLE_CDN_HEADERS,
        'Content-Type': cached.contentType,
        'Content-Length': String(bytes.byteLength),
        ETag: etag,
      },
    });
  } catch {
    return new NextResponse('Image service error', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
