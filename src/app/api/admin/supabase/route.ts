import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { invalidatePublicCatalogCache } from '@/lib/catalogCache';
import { DEFAULT_SETTINGS } from '@/lib/initialData';
import { extractProductImageKey } from '@/lib/productImages';
import { invalidatePublicSettingsCache } from '@/lib/settingsCache';
import {
  checkMemoryRateLimit,
  getSupabaseAdminClient,
  getTrustedClientIp,
  purgeExpiredSecurityRows,
  recordAdminAuditEvent,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const KNOWN_TABLES = [
  'products',
  'product_images',
  'orders',
  'store_settings',
  'upi_webhook_credits',
  'push_subscriptions',
  'rate_limits',
  'admin_otps',
] as const;

export interface SupabaseTableInfo {
  tableName: string;
  estRows: number;
  totalBytes: number | null;
}

export interface SupabaseEnvReadiness {
  supabaseUrl: boolean;
  supabaseAnonKey: boolean;
  serviceRoleKey: boolean;
  adminSessionSecret: boolean;
  otpEmailConfigured: boolean;
  webPushConfigured: boolean;
  turnstileConfigured: boolean;
}

export interface SupabaseDiagnosticsPayload {
  connected: boolean;
  authMode: 'service_role' | 'hmac_bridge' | 'unconfigured';
  projectRef: string | null;
  region: string;
  latencyMs: number;
  pgVersion: string | null;
  activeConnections: number | null;
  dbBytes: number | null;
  diagnosticsRpcInstalled: boolean;
  tables: SupabaseTableInfo[];
  imageFootprint: {
    totalImages: number;
    dbImagesCount: number;
    bucketImagesCount: number;
    dbImageBytes: number;
    dbBase64Bytes: number;
    orphanImagesCount: number;
    orphanImageBytes: number;
  };
  securityRows: {
    expiredRateLimits: number;
    expiredOtps: number;
  };
  storeReadiness: {
    hasCustomAddress: boolean;
    hasProprietorName: boolean;
    billingMode: string;
    merchantUpiId: string;
    merchantWhatsApp: string;
    minOrderValue: number;
    storeAddress: string;
    proprietorName: string;
  };
  envReadiness: SupabaseEnvReadiness;
  checkedAt: string;
}

function extractProjectRef(): string | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    const match = /^([a-z0-9-]+)\.supabase\.co$/i.exec(host);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

function getEnvReadiness(): SupabaseEnvReadiness {
  const supabaseUrl = Boolean((process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim());
  const supabaseAnonKey = Boolean((process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim());
  const serviceRoleKey = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());
  const adminSessionSecret = (process.env.ADMIN_SESSION_SECRET || '').trim().length >= 32;
  const otpEmailConfigured = Boolean(
    ((process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim()) ||
      (process.env.RESEND_API_KEY || '').trim()
  );
  const webPushConfigured = Boolean(
    (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim() &&
      (process.env.VAPID_PRIVATE_KEY || '').trim()
  );
  const turnstileConfigured = Boolean(
    (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim() &&
      (process.env.TURNSTILE_SECRET_KEY || '').trim()
  );

  return {
    supabaseUrl,
    supabaseAnonKey,
    serviceRoleKey,
    adminSessionSecret,
    otpEmailConfigured,
    webPushConfigured,
    turnstileConfigured,
  };
}

function collectReferencedImageKeys(
  productRows: Array<{ image_url?: unknown; images?: unknown }>
): Set<string> {
  const keys = new Set<string>();
  const addUrl = (raw: unknown) => {
    if (typeof raw !== 'string' || !raw.trim()) return;
    const key = extractProductImageKey(raw);
    if (key) keys.add(key);
  };

  for (const row of productRows) {
    addUrl(row.image_url);
    if (Array.isArray(row.images)) {
      for (const item of row.images) {
        addUrl(item);
      }
    }
  }
  return keys;
}

async function inspectImageFootprint(supabase: SupabaseClient) {
  const [prodRes, imgRes] = await Promise.all([
    supabase.from('products').select('id, image_url, images'),
    supabase.from('product_images').select('id, byte_size, data_b64'),
  ]);

  const prodRows = Array.isArray(prodRes.data) ? prodRes.data : [];
  const imgRows = Array.isArray(imgRes.data) ? imgRes.data : [];
  const referencedKeys = collectReferencedImageKeys(prodRows);
  const canAuditOrphans = !prodRes.error && prodRows.length > 0;

  let dbImagesCount = 0;
  let bucketImagesCount = 0;
  let dbImageBytes = 0;
  let dbBase64Bytes = 0;
  let orphanImagesCount = 0;
  let orphanImageBytes = 0;
  const orphanIds: string[] = [];

  for (const row of imgRows) {
    const id = String(row.id || '');
    const byteSize = Number(row.byte_size || 0);
    const b64 = typeof row.data_b64 === 'string' ? row.data_b64 : '';

    if (b64.length > 0) {
      dbImagesCount++;
      dbImageBytes += byteSize;
      dbBase64Bytes += b64.length;
    } else {
      bucketImagesCount++;
    }

    if (canAuditOrphans && id && !referencedKeys.has(id)) {
      orphanImagesCount++;
      orphanImageBytes += byteSize;
      orphanIds.push(id);
    }
  }

  return {
    totalImages: imgRows.length,
    dbImagesCount,
    bucketImagesCount,
    dbImageBytes,
    dbBase64Bytes,
    orphanImagesCount,
    orphanImageBytes,
    orphanIds,
  };
}

async function gatherDiagnostics(supabase: SupabaseClient | null): Promise<SupabaseDiagnosticsPayload> {
  const envReadiness = getEnvReadiness();
  const authMode: SupabaseDiagnosticsPayload['authMode'] = !supabase
    ? 'unconfigured'
    : envReadiness.serviceRoleKey
      ? 'service_role'
      : 'hmac_bridge';

  const projectRef = extractProjectRef();
  const region = process.env.VERCEL_REGION || 'local';

  if (!supabase) {
    return {
      connected: false,
      authMode,
      projectRef,
      region,
      latencyMs: 0,
      pgVersion: null,
      activeConnections: null,
      dbBytes: null,
      diagnosticsRpcInstalled: false,
      tables: [],
      imageFootprint: {
        totalImages: 0,
        dbImagesCount: 0,
        bucketImagesCount: 0,
        dbImageBytes: 0,
        dbBase64Bytes: 0,
        orphanImagesCount: 0,
        orphanImageBytes: 0,
      },
      securityRows: { expiredRateLimits: 0, expiredOtps: 0 },
      storeReadiness: {
        hasCustomAddress: false,
        hasProprietorName: false,
        billingMode: DEFAULT_SETTINGS.billingMode || 'NON_GST',
        merchantUpiId: DEFAULT_SETTINGS.merchantUpiId,
        merchantWhatsApp: DEFAULT_SETTINGS.merchantWhatsApp,
        minOrderValue: DEFAULT_SETTINGS.minOrderValue ?? 149,
        storeAddress: DEFAULT_SETTINGS.storeAddress || '',
        proprietorName: DEFAULT_SETTINGS.proprietorName || '',
      },
      envReadiness,
      checkedAt: new Date().toISOString(),
    };
  }

  const pingStart = Date.now();
  const { error: pingError } = await supabase.from('products').select('id', { head: true }).limit(1);
  const latencyMs = Date.now() - pingStart;

  const nowIso = new Date().toISOString();

  const [rpcRes, imageAudit, rlExpiredRes, otpExpiredRes, settingsRes, ...countResults] =
    await Promise.all([
      supabase.rpc('get_supabase_admin_diagnostics'),
      inspectImageFootprint(supabase),
      supabase.from('rate_limits').select('key', { count: 'exact', head: true }).lt('reset_at', nowIso),
      supabase
        .from('admin_otps')
        .select('id', { count: 'exact', head: true })
        .or(`expires_at.lt.${nowIso},used.eq.true`),
      supabase.from('store_settings').select('config').eq('id', 'primary').maybeSingle(),
      ...KNOWN_TABLES.map((tbl) =>
        supabase.from(tbl).select('*', { count: 'exact', head: true }).then((res) => ({
          tableName: tbl,
          count: res.error ? null : res.count ?? 0,
        }))
      ),
    ]);

  let diagnosticsRpcInstalled = false;
  let pgVersion: string | null = null;
  let activeConnections: number | null = null;
  let dbBytes: number | null = null;
  const rpcByteMap = new Map<string, number>();
  const rpcRowMap = new Map<string, number>();

  if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
    diagnosticsRpcInstalled = true;
    const d = rpcRes.data as {
      db_bytes?: unknown;
      pg_version?: unknown;
      active_connections?: unknown;
      tables?: Array<{ table_name?: unknown; est_rows?: unknown; total_bytes?: unknown }>;
    };
    if (typeof d.pg_version === 'string') pgVersion = d.pg_version;
    if (Number.isFinite(Number(d.active_connections))) {
      activeConnections = Number(d.active_connections);
    }
    if (Number.isFinite(Number(d.db_bytes))) dbBytes = Number(d.db_bytes);
    if (Array.isArray(d.tables)) {
      for (const t of d.tables) {
        const name = typeof t.table_name === 'string' ? t.table_name : '';
        if (!name) continue;
        rpcRowMap.set(name, Number(t.est_rows ?? 0));
        rpcByteMap.set(name, Number(t.total_bytes ?? 0));
      }
    }
  }

  const countMap = new Map<string, number>();
  for (const r of countResults) {
    if (r.count !== null) countMap.set(r.tableName, r.count);
  }

  const allTableNames = Array.from(new Set([...KNOWN_TABLES, ...rpcRowMap.keys()]));
  const tables: SupabaseTableInfo[] = allTableNames
    .map((tableName) => ({
      tableName,
      estRows: countMap.get(tableName) ?? rpcRowMap.get(tableName) ?? 0,
      totalBytes: rpcByteMap.has(tableName) ? rpcByteMap.get(tableName) ?? 0 : null,
    }))
    .sort((a, b) => (b.totalBytes ?? b.estRows) - (a.totalBytes ?? a.estRows));

  const rawCfg =
    settingsRes.data && typeof settingsRes.data.config === 'object' && settingsRes.data.config
      ? (settingsRes.data.config as Record<string, unknown>)
      : {};
  const storeAddress =
    typeof rawCfg.storeAddress === 'string' && rawCfg.storeAddress.trim()
      ? rawCfg.storeAddress.trim()
      : DEFAULT_SETTINGS.storeAddress || '';
  const proprietorName =
    typeof rawCfg.proprietorName === 'string' ? rawCfg.proprietorName.trim() : '';
  const billingMode =
    rawCfg.billingMode === 'GST' ? 'GST' : DEFAULT_SETTINGS.billingMode || 'NON_GST';
  const merchantUpiId =
    typeof rawCfg.merchantUpiId === 'string' && rawCfg.merchantUpiId.trim()
      ? rawCfg.merchantUpiId.trim()
      : DEFAULT_SETTINGS.merchantUpiId;
  const merchantWhatsApp =
    typeof rawCfg.merchantWhatsApp === 'string' && rawCfg.merchantWhatsApp.trim()
      ? rawCfg.merchantWhatsApp.trim()
      : DEFAULT_SETTINGS.merchantWhatsApp;
  const minOrderValue =
    Number.isFinite(Number(rawCfg.minOrderValue))
      ? Number(rawCfg.minOrderValue)
      : DEFAULT_SETTINGS.minOrderValue ?? 149;

  return {
    connected: !pingError,
    authMode,
    projectRef,
    region,
    latencyMs,
    pgVersion,
    activeConnections,
    dbBytes,
    diagnosticsRpcInstalled,
    tables,
    imageFootprint: {
      totalImages: imageAudit.totalImages,
      dbImagesCount: imageAudit.dbImagesCount,
      bucketImagesCount: imageAudit.bucketImagesCount,
      dbImageBytes: imageAudit.dbImageBytes,
      dbBase64Bytes: imageAudit.dbBase64Bytes,
      orphanImagesCount: imageAudit.orphanImagesCount,
      orphanImageBytes: imageAudit.orphanImageBytes,
    },
    securityRows: {
      expiredRateLimits: rlExpiredRes.count || 0,
      expiredOtps: otpExpiredRes.count || 0,
    },
    storeReadiness: {
      hasCustomAddress:
        Boolean(storeAddress) &&
        storeAddress !== (DEFAULT_SETTINGS.storeAddress || '').trim(),
      hasProprietorName: Boolean(proprietorName),
      billingMode,
      merchantUpiId,
      merchantWhatsApp,
      minOrderValue,
      storeAddress,
      proprietorName,
    },
    envReadiness,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * GET /api/admin/supabase
 * Admin-only: Live Supabase telemetry, table row/size audit, orphan images & env readiness.
 */
export async function GET(request: NextRequest) {
  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const supabase = getSupabaseAdminClient();
  const diagnostics = await gatherDiagnostics(supabase);

  return NextResponse.json(
    { success: true, diagnostics },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/admin/supabase
 * Admin-only Supabase tools: ping | flush_cache | purge_security | cleanup_orphans | export_backup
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
  const rl = checkMemoryRateLimit(`admin_supabase_post:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many Supabase tool requests. Please wait a moment.' },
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

  try {
    const body = (await request.json().catch(() => ({}))) as { action?: unknown };
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'ping') {
      const start = Date.now();
      const { error } = await supabase.from('products').select('id', { head: true }).limit(1);
      const latencyMs = Date.now() - start;
      return NextResponse.json(
        {
          success: !error,
          ok: !error,
          latencyMs,
          checkedAt: new Date().toISOString(),
          error: error ? error.message : undefined,
        },
        { status: error ? 503 : 200, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'flush_cache') {
      invalidatePublicCatalogCache();
      invalidatePublicSettingsCache();
      await recordAdminAuditEvent({
        request,
        actorEmail: admin.email,
        category: 'CATALOG',
        severity: 'info',
        action: 'SUPABASE_CACHE_FLUSH',
        summary: 'Flushed Next.js public catalog & store settings caches from Supabase Tools.',
      });
      return NextResponse.json(
        {
          success: true,
          message: 'Storefront catalog & settings server caches flushed.',
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'purge_security') {
      const purged = await purgeExpiredSecurityRows(supabase);
      await recordAdminAuditEvent({
        request,
        actorEmail: admin.email,
        category: 'SECURITY',
        severity: 'info',
        action: 'SUPABASE_SECURITY_PURGE',
        summary: `Purged ${purged.rateLimitsDeleted} expired rate limits & ${purged.otpsDeleted} expired OTPs.`,
      });
      const diagnostics = await gatherDiagnostics(supabase);
      return NextResponse.json(
        {
          success: true,
          purged,
          diagnostics,
          message: `Purged ${purged.rateLimitsDeleted + purged.otpsDeleted} expired rows.`,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'cleanup_orphans') {
      const audit = await inspectImageFootprint(supabase);
      let deletedCount = 0;
      let reclaimedBytes = 0;

      if (audit.orphanIds.length > 0) {
        const BATCH_SIZE = 50;
        for (let i = 0; i < audit.orphanIds.length; i += BATCH_SIZE) {
          const batch = audit.orphanIds.slice(i, i + BATCH_SIZE);
          const { error: delErr } = await supabase
            .from('product_images')
            .delete()
            .in('id', batch);
          if (delErr) {
            return NextResponse.json(
              { success: false, error: delErr.message || 'Failed to delete orphan images.' },
              { status: 500, headers: NO_STORE_HEADERS }
            );
          }
          deletedCount += batch.length;
        }
        reclaimedBytes = audit.orphanImageBytes;
        invalidatePublicCatalogCache();
        await recordAdminAuditEvent({
          request,
          actorEmail: admin.email,
          category: 'CATALOG',
          severity: 'info',
          action: 'SUPABASE_ORPHAN_IMAGES_CLEANED',
          summary: `Removed ${deletedCount} unreferenced product_images rows (~${Math.round(reclaimedBytes / 1024)} KB).`,
        });
      }

      const diagnostics = await gatherDiagnostics(supabase);
      return NextResponse.json(
        {
          success: true,
          deletedCount,
          reclaimedBytes,
          diagnostics,
          message:
            deletedCount > 0
              ? `Removed ${deletedCount} orphaned image rows.`
              : 'Zero orphaned images found — storage is already clean.',
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'export_backup') {
      const [productsRes, ordersRes, settingsRes, creditsRes] = await Promise.all([
        supabase
          .from('products')
          .select(
            'id, name, brand, category, manufacturer, form, pack_size, agency_cost_price, mrp, selling_price, stock_quantity, is_live, image_url, images, indications, dosage, composition, safety_advice, badge_text, hsn_code, gst_rate, batch_no, expiry_date, created_at, updated_at'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('orders')
          .select(
            'id, invoice_number, customer_name, customer_phone, delivery_type, delivery_slot, slot_rescheduled_count, delivery_address, landmark, city, pincode, items, subtotal, delivery_fee, total_amount, payment_method, payment_status, order_status, utr_number, courier_tracking, admin_note, created_at, updated_at'
          )
          .order('created_at', { ascending: false }),
        // Strictly export only the public store config record (never admin vault/audit rows)
        supabase.from('store_settings').select('id, config, updated_at').eq('id', 'primary').maybeSingle(),
        supabase
          .from('upi_webhook_credits')
          .select('txn_id, amount, sender_name, order_id_hint, matched_order_id, raw_summary, received_at')
          .order('received_at', { ascending: false })
          .limit(500),
      ]);

      const products = Array.isArray(productsRes.data) ? productsRes.data : [];
      const orders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
      const storeSettings = settingsRes.data || null;
      const upiWebhookCredits = Array.isArray(creditsRes.data) ? creditsRes.data : [];

      await recordAdminAuditEvent({
        request,
        actorEmail: admin.email,
        category: 'SECURITY',
        severity: 'info',
        action: 'SUPABASE_JSON_BACKUP_EXPORTED',
        summary: `Exported JSON backup (${products.length} products, ${orders.length} orders).`,
      });

      return NextResponse.json(
        {
          success: true,
          backup: {
            exportedAt: new Date().toISOString(),
            projectRef: extractProjectRef(),
            counts: {
              products: products.length,
              orders: orders.length,
              upiWebhookCredits: upiWebhookCredits.length,
            },
            data: {
              products,
              orders,
              storeSettings,
              upiWebhookCredits,
            },
          },
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported Supabase action.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Supabase operation failed.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
