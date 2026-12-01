import { NextRequest, NextResponse } from 'next/server';
import {
  checkMemoryRateLimit,
  getSupabaseAdminClient,
  getTrustedClientIp,
  purgeExpiredSecurityRows,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';
import { PRODUCT_IMAGES_BUCKET } from '@/lib/productImages';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

async function buildStorageStats() {
  const supabase = getSupabaseAdminClient();
  const hasServiceRoleKey = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());

  if (!supabase) {
    return {
      configured: false,
      hasServiceRoleKey,
      dbImagesCount: 0,
      bucketImagesCount: 0,
      dbImageBytes: 0,
      dbBase64Bytes: 0,
      expiredRateLimits: 0,
      expiredOtps: 0,
    };
  }

  const nowIso = new Date().toISOString();
  const [imgRes, rlRes, otpRes] = await Promise.all([
    supabase.from('product_images').select('id, byte_size, data_b64'),
    supabase.from('rate_limits').select('key', { count: 'exact', head: true }).lt('reset_at', nowIso),
    supabase
      .from('admin_otps')
      .select('id', { count: 'exact', head: true })
      .or(`expires_at.lt.${nowIso},used.eq.true`),
  ]);

  let dbImagesCount = 0;
  let bucketImagesCount = 0;
  let dbImageBytes = 0;
  let dbBase64Bytes = 0;

  for (const row of imgRes.data || []) {
    const b64 = typeof row.data_b64 === 'string' ? row.data_b64 : '';
    if (b64.length > 0) {
      dbImagesCount++;
      dbImageBytes += Number(row.byte_size || 0);
      dbBase64Bytes += b64.length;
    } else {
      bucketImagesCount++;
    }
  }

  return {
    configured: true,
    hasServiceRoleKey,
    dbImagesCount,
    bucketImagesCount,
    dbImageBytes,
    dbBase64Bytes,
    expiredRateLimits: rlRes.count || 0,
    expiredOtps: otpRes.count || 0,
  };
}

/**
 * GET /api/admin/storage-optimize
 * Admin-only: Returns live Postgres vs Storage bucket image footprint and expired security rows.
 */
export async function GET(request: NextRequest) {
  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const stats = await buildStorageStats();
  return NextResponse.json({ success: true, stats }, { headers: NO_STORE_HEADERS });
}

/**
 * POST /api/admin/storage-optimize
 * Admin-only: Purges expired rate_limits/admin_otps rows and (when SUPABASE_SERVICE_ROLE_KEY
 * is set) offloads Postgres data_b64 images into the `product-images` Supabase Storage bucket.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`admin_storage_opt:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Please wait a moment before running optimization again.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { success: false, error: 'Supabase is not configured on this server.' },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const purged = await purgeExpiredSecurityRows(supabase);

  let migratedCount = 0;
  let migrationBlockedReason: string | null = null;
  const hasServiceRoleKey = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());

  if (!hasServiceRoleKey) {
    migrationBlockedReason =
      'SUPABASE_SERVICE_ROLE_KEY is not set in Vercel environment variables, so Supabase Storage bucket upload is locked by RLS.';
  } else {
    const { data: pendingRows } = await supabase
      .from('product_images')
      .select('id, content_type, data_b64')
      .neq('data_b64', '')
      .limit(25);

    for (const row of pendingRows || []) {
      const b64 = typeof row.data_b64 === 'string' ? row.data_b64 : '';
      if (!b64) continue;
      const bytes = Buffer.from(b64, 'base64');
      const contentType =
        typeof row.content_type === 'string' ? row.content_type : 'image/webp';

      const { error: uploadErr } = await supabase.storage
        .from(PRODUCT_IMAGES_BUCKET)
        .upload(String(row.id), bytes, {
          contentType,
          upsert: true,
          cacheControl: '31536000',
        });

      if (uploadErr) {
        migrationBlockedReason = uploadErr.message;
        break;
      }

      const { error: clearErr } = await supabase
        .from('product_images')
        .update({ data_b64: '' })
        .eq('id', row.id);

      if (!clearErr) {
        migratedCount++;
      }
    }
  }

  const stats = await buildStorageStats();
  return NextResponse.json(
    {
      success: true,
      purged,
      migratedCount,
      migrationBlockedReason,
      stats,
    },
    { headers: NO_STORE_HEADERS }
  );
}
