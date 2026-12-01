import { cacheLife, cacheTag } from 'next/cache';
import { getSupabaseAdminClient } from '@/lib/serverSecurity';
import { PRODUCT_IMAGES_BUCKET } from '@/lib/productImages';

export interface CachedImagePayload {
  contentType: string;
  dataB64: string;
}

/**
 * Server-cached product image loader (`'use cache'`) backed by Supabase Storage bucket
 * (preferred) and Postgres `public.product_images` fallback.
 * Content-addressed SHA-256 keys guarantee immutability, eliminating repeat DB/Storage egress.
 */
export async function getCachedProductImage(
  key: string
): Promise<CachedImagePayload | null> {
  'use cache';
  cacheTag('product-images', `product-image:${key}`);
  cacheLife({ stale: 86400, revalidate: 604800, expire: 2592000 });

  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;

  // 1. Prefer Supabase Storage bucket (1 GB free, 0 Postgres DB footprint)
  try {
    const { data: storageBlob, error: storageErr } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .download(key);

    if (!storageErr && storageBlob) {
      const arrayBuffer = await storageBlob.arrayBuffer();
      const bytes = Buffer.from(arrayBuffer);
      const contentType =
        typeof storageBlob.type === 'string' &&
        /^image\/(webp|jpeg|png)$/.test(storageBlob.type)
          ? storageBlob.type
          : 'image/webp';

      return {
        contentType,
        dataB64: bytes.toString('base64'),
      };
    }
  } catch {
    // Fall through cleanly to Postgres fallback
  }

  // 2. Fallback to Postgres product_images row
  const { data, error } = await supabase
    .from('product_images')
    .select('content_type, data_b64')
    .eq('id', key)
    .maybeSingle();

  if (error || !data || typeof data.data_b64 !== 'string' || !data.data_b64) {
    return null;
  }

  const contentType =
    typeof data.content_type === 'string' &&
    /^image\/(webp|jpeg|png)$/.test(data.content_type)
      ? data.content_type
      : 'image/webp';

  return {
    contentType,
    dataB64: data.data_b64,
  };
}
