import { after, NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DeliveryType, Order, PaymentMethod, Product } from '@/types';
type OrderItem = Order['items'][number];
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from '@/lib/initialData';
import { formatInvoiceNumber, isGujaratPincode } from '@/lib/billing';
import { invalidatePublicCatalogCache } from '@/lib/catalogCache';
import { getCachedPublicSettings } from '@/lib/settingsCache';
import {
  getNextAvailableSlot,
  isDeliverySlotStarted,
  validateDeliverySlotSelection,
} from '@/lib/deliverySlots';
import { doesSenderMatchCustomerName } from '@/lib/upiNotificationParser';
import { consumeCheckoutRewards, evaluateCheckoutRewards } from '@/lib/loyaltyStore';
import { evaluatePromoCoupon } from '@/lib/promoCoupons';
import { notifyAdminsNewOrderPush, notifyOrderStatusPush } from '@/lib/webPushServer';
import { issueCustomerDeviceCookie } from '@/lib/customerSession';
import {
  checkMemoryRateLimit,
  generateSecureOrderId,
  getSupabaseAdminClient,
  getTrustedClientIp,
  isRequestBodyTooLarge,
  logSecurityEvent,
  maskIpForLog,
  normalizeIndianPhone,
  recordAdminAuditEvent,
  sanitizeText,
  verifyAdminSessionStrict,
  verifyAndConsumeCheckoutGuard,
  verifyConsentCookie,
  verifySameOrigin,
  verifyTurnstileIfConfigured,
} from '@/lib/serverSecurity';

const ALLOWED_ORDER_STATUSES = new Set<Order['orderStatus']>([
  'NEW',
  'PACKED',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
]);

const ALLOWED_PAYMENT_STATUSES = new Set<Order['paymentStatus']>(['PENDING', 'VERIFIED']);
const ALLOWED_DELIVERY_TYPES = new Set<DeliveryType>(['RAPIDO_CITY', 'COURIER_OUTSIDE']);
const ALLOWED_PAYMENT_METHODS = new Set<PaymentMethod>(['UPI', 'COD']);

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

interface PublicOrderView extends Omit<Order, 'rapidoCopied' | 'adminNote'> {
  rapidoCopied: false;
  adminNote?: undefined;
}

/**
 * Customer Privacy Masking (India DPDP Act Compliance)
 * Masks phone, street address, landmark, full UTR, and strips internal dispatch/admin fields.
 */
function maskOrderForPublic(order: Order): PublicOrderView {
  const cleanPhone = order.customerPhone.replace(/\D/g, '');
  const maskedPhone =
    cleanPhone.length >= 6
      ? `${cleanPhone.slice(0, 2)}••••••${cleanPhone.slice(-2)}`
      : '••••••••••';

  let maskedAddress = order.deliveryAddress;
  if (maskedAddress !== '[REDACTED]') {
    const parts = order.deliveryAddress.split(',');
    if (parts.length > 1) {
      maskedAddress = `••••, ${parts.slice(1).join(',').trim()}`;
    } else if (order.deliveryAddress.length > 8) {
      maskedAddress = `•••• ${order.deliveryAddress.slice(6)}`;
    }
  }

  let maskedUtr: string | undefined = order.utrNumber;
  if (order.utrNumber) {
    const cleanUtr = order.utrNumber.replace(/[^a-zA-Z0-9]/g, '');
    maskedUtr = cleanUtr.length >= 6 ? `••••${cleanUtr.slice(-4)}` : '••••';
  }

  return {
    ...order,
    customerPhone: maskedPhone,
    deliveryAddress: maskedAddress,
    landmark: order.landmark ? '••••' : undefined,
    utrNumber: maskedUtr,
    courierTracking: order.courierTracking,
    adminNote: undefined,
    rapidoCopied: false,
  };
}

let memoryOrders: Order[] = [];

// Short-TTL bounded idempotency cache to stop double-tap / 4G retry duplicate orders
interface IdempotencyEntry {
  order: Order;
  expiresAt: number;
}
const recentIdempotentOrders = new Map<string, IdempotencyEntry>();
const IDEMPOTENCY_TTL_MS = 120_000;
const MAX_IDEMPOTENCY_ENTRIES = 2_000;

// Throttle global unpaid-slot reconciliation sweep to at most once per 60s per instance
let lastGlobalUnpaidSweepMs = 0;
const GLOBAL_UNPAID_SWEEP_INTERVAL_MS = 60_000;

function getIdempotentOrder(key: string): Order | null {
  const now = Date.now();
  const entry = recentIdempotentOrders.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    recentIdempotentOrders.delete(key);
    return null;
  }
  return entry.order;
}

function storeIdempotentOrder(key: string, order: Order): void {
  const now = Date.now();
  if (recentIdempotentOrders.size >= MAX_IDEMPOTENCY_ENTRIES) {
    for (const [k, v] of recentIdempotentOrders.entries()) {
      if (v.expiresAt <= now) recentIdempotentOrders.delete(k);
    }
    if (recentIdempotentOrders.size >= MAX_IDEMPOTENCY_ENTRIES) {
      recentIdempotentOrders.clear();
    }
  }
  recentIdempotentOrders.set(key, { order, expiresAt: now + IDEMPOTENCY_TTL_MS });
}

function getStorageFilePath(): string {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    return path.join(os.tmpdir(), 'ayurswift_orders_store.json');
  }
  return path.join(process.cwd(), '.orders_store.json');
}

function loadOrdersFromFile(): Order[] {
  try {
    const filePath = getStorageFilePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt local file fallback
  }
  return [];
}

function saveOrdersToFile(orders: Order[]): void {
  try {
    const filePath = getStorageFilePath();
    fs.writeFileSync(filePath, JSON.stringify(orders, null, 2), 'utf-8');
  } catch {
    // Ignore read-only disk fallback
  }
}

function mapDbRowToOrder(row: Record<string, unknown>): Order {
  return {
    id: String(row.id || ''),
    invoiceNumber: row.invoice_number ? String(row.invoice_number) : undefined,
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    deliveryType: (row.delivery_type as DeliveryType) || 'RAPIDO_CITY',
    deliverySlot: row.delivery_slot ? String(row.delivery_slot) : undefined,
    slotRescheduledCount: Number(row.slot_rescheduled_count ?? 0) || 0,
    deliveryAddress: String(row.delivery_address || ''),
    city: String(row.city || ''),
    pincode: String(row.pincode || ''),
    landmark: row.landmark ? String(row.landmark) : '',
    items: Array.isArray(row.items) ? (row.items as OrderItem[]) : [],
    subtotal: Number(row.subtotal) || 0,
    deliveryFee: Number(row.delivery_fee) || 0,
    totalAmount: Number(row.total_amount) || 0,
    paymentMethod: (row.payment_method as PaymentMethod) || 'UPI',
    paymentStatus: (row.payment_status as Order['paymentStatus']) || 'PENDING',
    orderStatus: (row.order_status as Order['orderStatus']) || 'NEW',
    rapidoCopied: Boolean(row.rapido_copied),
    utrNumber: row.utr_number ? String(row.utr_number) : undefined,
    courierTracking: row.courier_tracking ? String(row.courier_tracking) : undefined,
    adminNote: row.admin_note ? String(row.admin_note) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapOrderToDbRow(order: Order) {
  return {
    id: order.id,
    invoice_number: order.invoiceNumber || null,
    customer_name: order.customerName,
    customer_phone: order.customerPhone,
    delivery_type: order.deliveryType,
    delivery_slot: order.deliverySlot || null,
    slot_rescheduled_count: order.slotRescheduledCount ?? 0,
    delivery_address: order.deliveryAddress,
    city: order.city,
    pincode: order.pincode,
    landmark: order.landmark || null,
    items: order.items,
    subtotal: order.subtotal,
    delivery_fee: order.deliveryFee,
    total_amount: order.totalAmount,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    order_status: order.orderStatus,
    rapido_copied: order.rapidoCopied,
    utr_number: order.utrNumber || null,
    courier_tracking: order.courierTracking || null,
    admin_note: order.adminNote || null,
    created_at: order.createdAt,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Restores product stock atomically via single Postgres RPC `restore_order_stock`
 * and invalidates the cached public catalog so revived stock appears immediately.
 */
async function restoreStockForOrder(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  items: Array<{ productId: string; quantity: number }>
): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) return;
  const payload = items.map((i) => ({
    productId: i.productId,
    quantity: i.quantity,
  }));
  const { error } = await supabase.rpc('restore_order_stock', { p_items: payload });
  if (error) {
    console.warn('Supabase restore_order_stock RPC failed:', error.message);
    return;
  }
  invalidatePublicCatalogCache();
}

/**
 * Option A Automated Slot Protection for Unpaid UPI Orders:
 * - If a Bhavnagar local UPI order is still NEW + paymentStatus PENDING + NO UTR submitted
 *   once its chosen slot begins:
 *     1) First missed slot (slotRescheduledCount === 0): Auto-moves to the next available slot
 *        so the customer still has time to pay without disrupting the ongoing slot.
 *     2) Second missed slot (slotRescheduledCount >= 1): Auto-cancels the unpaid order and
 *        atomically restores all ordered product stock back to Supabase.
 * - Never auto-cancels any order where the customer already submitted a UTR!
 */
async function reconcileUnpaidSlotOrders(
  orders: Order[],
  now: Date = new Date(),
  skipAutoCancelOrderId?: string
): Promise<Order[]> {
  if (orders.length === 0) return orders;
  const supabase = getSupabaseAdminClient();
  const nowIso = now.toISOString();

  return Promise.all(
    orders.map(async (order) => {
      if (skipAutoCancelOrderId && order.id === skipAutoCancelOrderId) {
        return order;
      }
      const isUnpaidActiveSlotOrder =
        order.deliveryType === 'RAPIDO_CITY' &&
        order.paymentMethod === 'UPI' &&
        order.paymentStatus === 'PENDING' &&
        order.orderStatus === 'NEW' &&
        !order.utrNumber &&
        Boolean(order.deliverySlot) &&
        isDeliverySlotStarted(order.deliverySlot, now);

      if (!isUnpaidActiveSlotOrder) return order;

      const rescheduleCount = Number(order.slotRescheduledCount ?? 0);

      if (rescheduleCount === 0) {
        const nextSlot = getNextAvailableSlot(now).canonicalValue;
        const shiftedOrder: Order = {
          ...order,
          deliverySlot: nextSlot,
          slotRescheduledCount: 1,
        };
        if (supabase) {
          await supabase
            .from('orders')
            .update({
              delivery_slot: nextSlot,
              slot_rescheduled_count: 1,
              updated_at: nowIso,
            })
            .eq('id', order.id)
            .eq('order_status', 'NEW')
            .eq('payment_status', 'PENDING')
            .is('utr_number', null);
        }
        logSecurityEvent('order_unpaid_slot_auto_moved', {
          orderId: order.id,
          nextSlot,
        });
        return shiftedOrder;
      }

      const cancelNote =
        order.adminNote || 'Auto-cancelled: UPI payment not completed before rescheduled slot started';
      const cancelledOrder: Order = {
        ...order,
        orderStatus: 'CANCELLED',
        adminNote: cancelNote,
      };
      if (supabase) {
        // Conditional update prevents double stock restoration if two requests race
        const { data: updatedRow, error: cancelErr } = await supabase
          .from('orders')
          .update({
            order_status: 'CANCELLED',
            admin_note: cancelNote,
            updated_at: nowIso,
          })
          .eq('id', order.id)
          .eq('order_status', 'NEW')
          .eq('payment_status', 'PENDING')
          .is('utr_number', null)
          .select('id')
          .maybeSingle();

        if (!cancelErr && updatedRow) {
          await restoreStockForOrder(supabase, order.items);
        }
      }
      logSecurityEvent('order_unpaid_auto_cancelled', {
        orderId: order.id,
      });
      return cancelledOrder;
    })
  );
}

/**
 * Throttled background sweep (max once every 60s) targeting ONLY unpaid active UPI Bhavnagar orders
 * using the partial index `idx_orders_unpaid_active` (zero full-table scan).
 */
async function runThrottledUnpaidSlotSweep(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>
): Promise<void> {
  const nowMs = Date.now();
  if (nowMs - lastGlobalUnpaidSweepMs < GLOBAL_UNPAID_SWEEP_INTERVAL_MS) return;
  lastGlobalUnpaidSweepMs = nowMs;

  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('order_status', 'NEW')
      .eq('payment_status', 'PENDING')
      .eq('delivery_type', 'RAPIDO_CITY')
      .eq('payment_method', 'UPI')
      .is('utr_number', null)
      .limit(100);

    if (!error && Array.isArray(data) && data.length > 0) {
      const candidates = data.map((row) => mapDbRowToOrder(row as Record<string, unknown>));
      await reconcileUnpaidSlotOrders(candidates, new Date(nowMs));
    }
  } catch {
    // Non-fatal sweeper failure
  }
}

function loadLocalFallbackOrders(): Order[] {
  const diskOrders = loadOrdersFromFile();
  const map = new Map<string, Order>();
  [...memoryOrders, ...diskOrders].forEach((o) => {
    if (o && o.id && !map.has(o.id)) map.set(o.id, o);
  });
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Fallback in-memory catalog loader (only used when Supabase is not configured in local dev).
 */
function loadFallbackCatalog(): Map<string, Product> {
  const catalog = new Map<string, Product>();
  INITIAL_PRODUCTS.forEach((p) => catalog.set(p.id, p));
  return catalog;
}

function normalizeOrderIdForCompare(id: string): string {
  return id.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildCanonicalOrderIdCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  const candidates = new Set<string>();
  if (trimmed) {
    candidates.add(trimmed);
    candidates.add(trimmed.toUpperCase());
  }
  const clean = normalizeOrderIdForCompare(trimmed);
  if (clean.startsWith('as') && clean.length >= 6) {
    candidates.add(`#AS-${clean.slice(2).toUpperCase()}`);
  }
  return Array.from(candidates);
}

/**
 * GET /api/orders
 * - Verified admin cookie: returns paginated full order ledger (?limit=50&offset=0) via indexed range query.
 * - Public lookup: requires exact full Order ID (?q=#AS-XXXXXXXX) or exact 10-digit phone,
 *   or exact ID list (?ids=...), executed via indexed PK/phone lookup (never scans 500 rows), always masked.
 */
export async function GET(request: NextRequest) {
  const ip = getTrustedClientIp(request);
  const adminSession = await verifyAdminSessionStrict(request);
  const isAdmin = Boolean(adminSession);
  const rl = isAdmin
    ? checkMemoryRateLimit(`orders_get_admin:${ip}`, 180, 60_000)
    : checkMemoryRateLimit(`orders_get:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again in 1 minute.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = sanitizeText(searchParams.get('q'), 64);
  const idsParam = sanitizeText(searchParams.get('ids'), 600);
  const limitParam = Number(searchParams.get('limit') || 50);
  const offsetParam = Number(searchParams.get('offset') || 0);

  const supabase = getSupabaseAdminClient();

  // 1. Authorized Admin: paginated unmasked ledger (indexed created_at DESC range query)
  if (isAdmin && !q && !idsParam) {
    const safeLimit = Math.min(Math.max(1, Math.floor(limitParam || 50)), 100);
    const safeOffset = Math.max(0, Math.floor(offsetParam || 0));

    if (supabase) {
      await runThrottledUnpaidSlotSweep(supabase);
      const { data, count, error } = await supabase
        .from('orders')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(safeOffset, safeOffset + safeLimit - 1);

      if (error || !Array.isArray(data)) {
        return NextResponse.json(
          { success: false, error: 'Unable to load orders from database.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      const page = await reconcileUnpaidSlotOrders(
        data.map((row) => mapDbRowToOrder(row as Record<string, unknown>))
      );

      return NextResponse.json(
        {
          success: true,
          count: page.length,
          total: typeof count === 'number' ? count : page.length,
          limit: safeLimit,
          offset: safeOffset,
          orders: page,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const fallbackAll = await reconcileUnpaidSlotOrders(loadLocalFallbackOrders());
    const page = fallbackAll.slice(safeOffset, safeOffset + safeLimit);
    return NextResponse.json(
      {
        success: true,
        count: page.length,
        total: fallbackAll.length,
        limit: safeLimit,
        offset: safeOffset,
        orders: page,
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  // 2. Client Status Sync by exact Order IDs (?ids=#AS-XXXX,#AS-YYYY) — Primary Key IN lookup (< 5ms)
  if (idsParam) {
    const rawTokens = idsParam
      .split(',')
      .map((s) => s.trim())
      .filter((s) => normalizeOrderIdForCompare(s).length >= 6)
      .slice(0, 20);

    if (rawTokens.length === 0) {
      return NextResponse.json(
        { success: true, count: 0, orders: [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    let matched: Order[] = [];
    if (supabase) {
      const candidateIds = Array.from(
        new Set(rawTokens.flatMap(buildCanonicalOrderIdCandidates))
      );
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .in('id', candidateIds)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        matched = await reconcileUnpaidSlotOrders(
          data.map((row) => mapDbRowToOrder(row as Record<string, unknown>))
        );
      }
    } else {
      const idSet = new Set(rawTokens.map(normalizeOrderIdForCompare));
      matched = await reconcileUnpaidSlotOrders(
        loadLocalFallbackOrders().filter((o) => idSet.has(normalizeOrderIdForCompare(o.id)))
      );
    }

    const safeOrders = isAdmin ? matched : matched.map(maskOrderForPublic);
    return NextResponse.json(
      {
        success: true,
        count: safeOrders.length,
        orders: safeOrders,
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  // 3. Unauthenticated unscoped ledger query: BLOCKED
  if (!q) {
    return NextResponse.json(
      {
        success: false,
        error: 'Unauthorized: Merchant sign-in required to query order ledger.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  // 4. Strict Exact Indexed Lookup (NO partial/substring matching, NO 500-row scan!)
  // Require signed Privacy & Cookie Consent cookie for public order search to stop unconsented scraping bots
  if (!isAdmin && !verifyConsentCookie(request)) {
    return NextResponse.json(
      {
        success: false,
        code: 'CONSENT_REQUIRED',
        error: 'Please accept our Privacy Policy & Essential Cookies to track orders.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const cleanIdQuery = normalizeOrderIdForCompare(q);
  const phoneQuery = normalizeIndianPhone(q);
  const isInvoiceQuery = /^as\/\d{2}-\d{2}\//i.test(q.trim());

  let matched: Order[] = [];
  if (supabase) {
    if (phoneQuery) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('customer_phone', phoneQuery)
        .order('created_at', { ascending: false })
        .limit(20);
      if (!error && Array.isArray(data)) {
        matched = data.map((row) => mapDbRowToOrder(row as Record<string, unknown>));
      }
    } else if (isInvoiceQuery) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('invoice_number', q.trim().toUpperCase())
        .limit(20);
      if (!error && Array.isArray(data)) {
        matched = data.map((row) => mapDbRowToOrder(row as Record<string, unknown>));
      }
    } else if (cleanIdQuery.length >= 6) {
      const candidateIds = buildCanonicalOrderIdCandidates(q);
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .in('id', candidateIds)
        .limit(20);
      if (!error && Array.isArray(data)) {
        matched = data.map((row) => mapDbRowToOrder(row as Record<string, unknown>));
      }
    }
    matched = await reconcileUnpaidSlotOrders(matched);
  } else {
    const fallbackAll = await reconcileUnpaidSlotOrders(loadLocalFallbackOrders());
    matched = fallbackAll.filter((order) => {
      const cleanOrderId = normalizeOrderIdForCompare(order.id);
      const orderPhone = normalizeIndianPhone(order.customerPhone);
      if (isInvoiceQuery && (order.invoiceNumber || '').toUpperCase() === q.trim().toUpperCase()) {
        return true;
      }
      if (cleanIdQuery.length >= 6 && cleanOrderId === cleanIdQuery) return true;
      if (phoneQuery && orderPhone === phoneQuery) return true;
      return false;
    });
  }

  const capped = matched.slice(0, 20);
  const returnedOrders = isAdmin ? capped : capped.map(maskOrderForPublic);

  return NextResponse.json(
    {
      success: true,
      count: returnedOrders.length,
      orders: returnedOrders,
    },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/orders
 * Creates a single new customer order with:
 * - Atomic Postgres stock reservation RPC (FOR UPDATE row locking — zero overselling at 2k users)
 * - Short-TTL idempotency protection (stops double-tap duplicate orders)
 * - Automatic stock compensation rollback if order insert fails
 * - 100% server-verified pricing, strict validation, bot check, and random Order ID
 */
export async function POST(request: NextRequest) {
  if (isRequestBodyTooLarge(request, 65_536)) {
    return NextResponse.json(
      { success: false, error: 'Order request payload is too large.' },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const adminSessionPre = await verifyAdminSessionStrict(request);
  const rl = adminSessionPre
    ? checkMemoryRateLimit(`orders_post_admin:${ip}`, 60, 60_000)
    : checkMemoryRateLimit(`orders_post:${ip}`, 20, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Order submission limit reached. Please wait a few minutes.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifySameOrigin(request)) {
    logSecurityEvent('order_origin_rejected', { ip: maskIpForLog(ip) });
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Invalid order request format.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const isAdmin = Boolean(adminSessionPre);

    // Bot protection: hidden honeypot field must remain blank
    const honeypot = sanitizeText(body.website ?? body._hp, 100);
    if (honeypot) {
      logSecurityEvent('order_bot_honeypot_triggered', { ip: maskIpForLog(ip) });
      return NextResponse.json(
        { success: false, error: 'Order validation failed.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Require HMAC-signed Privacy & Essential Cookie Consent on customer orders
    if (!isAdmin && !verifyConsentCookie(request)) {
      logSecurityEvent('order_consent_missing', { ip: maskIpForLog(ip) });
      return NextResponse.json(
        {
          success: false,
          code: 'CONSENT_REQUIRED',
          error: 'Please accept our Privacy Policy & Essential Cookies before placing your order.',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (!isAdmin) {
      const turnstileOk = await verifyTurnstileIfConfigured(body.turnstileToken, ip);
      if (!turnstileOk) {
        logSecurityEvent('order_bot_turnstile_failed', { ip: maskIpForLog(ip) });
        return NextResponse.json(
          { success: false, error: 'Bot verification failed. Please retry.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    // Strict input validation (allowlisted fields only)
    const customerName = sanitizeText(body.customerName, 80);
    const customerPhone = normalizeIndianPhone(body.customerPhone);
    const deliveryType = body.deliveryType as DeliveryType;
    const deliveryAddress = sanitizeText(body.deliveryAddress, 250);
    const city = sanitizeText(body.city, 60);
    const pincodeRaw = sanitizeText(body.pincode, 10).replace(/\D/g, '');
    const landmark = body.landmark ? sanitizeText(body.landmark, 100) : undefined;
    const paymentMethod = body.paymentMethod as PaymentMethod;
    const rawItems = body.items;
    const idempotencyKey = sanitizeText(body.idempotencyKey, 64);

    if (customerName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid customer name.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!customerPhone) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 10-digit Indian mobile number.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!ALLOWED_DELIVERY_TYPES.has(deliveryType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid delivery option selected.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (deliveryAddress.length < 5) {
      return NextResponse.json(
        { success: false, error: 'Please enter a complete delivery address.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (city.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid city.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!/^\d{6}$/.test(pincodeRaw)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 6-digit pincode.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment method.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (deliveryType === 'COURIER_OUTSIDE' && paymentMethod === 'COD') {
      return NextResponse.json(
        { success: false, error: 'Outside-city courier orders require prepaid UPI payment.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const liveSettings = await getCachedPublicSettings().catch(() => DEFAULT_SETTINGS);

    if (
      deliveryType === 'COURIER_OUTSIDE' &&
      liveSettings.restrictCourierToGujarat &&
      !isGujaratPincode(pincodeRaw)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Outside-Gujarat courier is currently paused. Please enter a Gujarat PIN code (36xxxx–39xxxx) or message us on WhatsApp.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Deduplicate rapid retries / double-taps carrying the same idempotencyKey
    const idempCacheKey = idempotencyKey ? `${customerPhone}:${idempotencyKey}` : '';
    if (idempCacheKey) {
      const existingOrder = getIdempotentOrder(idempCacheKey);
      if (existingOrder) {
        return NextResponse.json(
          {
            success: true,
            message: 'Order already confirmed',
            deduplicated: true,
            order: existingOrder,
          },
          { status: 200, headers: NO_STORE_HEADERS }
        );
      }
    }

    // Invisible cryptographic anti-bot handshake (signed nonce + 12-bit SHA-256 micro-PoW + >=1.2s human timing)
    if (!isAdmin) {
      const guardCheck = verifyAndConsumeCheckoutGuard(body.guardToken, body.guardSolution);
      if (!guardCheck.ok) {
        logSecurityEvent('order_checkout_guard_failed', {
          ip: maskIpForLog(ip),
          reason: guardCheck.reason,
        });
        return NextResponse.json(
          {
            success: false,
            code: 'GUARD_RETRY',
            error: guardCheck.reason || 'Security verification failed. Please tap Place Order again.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }
    }

    // Validate scheduled delivery slot for Bhavnagar local orders
    let resolvedDeliverySlot: string | undefined;
    if (deliveryType === 'RAPIDO_CITY') {
      const hasSlotSelection =
        typeof body.deliverySlotId === 'string' && body.deliverySlotId.trim().length > 0;
      if (hasSlotSelection) {
        const slotCheck = validateDeliverySlotSelection(
          body.deliverySlotId,
          body.deliverySlotDate,
          new Date(),
          isAdmin
        );
        if (!slotCheck.ok) {
          return NextResponse.json(
            { success: false, error: slotCheck.error },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        resolvedDeliverySlot = slotCheck.canonicalValue;
      } else {
        resolvedDeliverySlot = getNextAvailableSlot(new Date()).canonicalValue;
      }
    }

    if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 30) {
      return NextResponse.json(
        { success: false, error: 'Order must contain between 1 and 30 valid items.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Validate & consolidate item quantities cleanly before touching database
    const itemQtyMap = new Map<string, number>();
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') {
        return NextResponse.json(
          { success: false, error: 'Invalid item in order.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const itemObj = rawItem as Record<string, unknown>;
      const productId = sanitizeText(itemObj.productId, 64);
      const qty = Number(itemObj.quantity);

      if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 20) {
        return NextResponse.json(
          { success: false, error: 'Each item must have an integer quantity between 1 and 20.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const nextQty = (itemQtyMap.get(productId) || 0) + qty;
      if (nextQty > 20) {
        return NextResponse.json(
          { success: false, error: 'Maximum 20 units per product allowed in a single order.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      itemQtyMap.set(productId, nextQty);
    }

    const normalizedRequestItems = Array.from(itemQtyMap.entries()).map(
      ([productId, quantity]) => ({ productId, quantity })
    );

    const supabase = getSupabaseAdminClient();
    const verifiedItems: OrderItem[] = [];
    let subtotal = 0;
    let stockReservedInDb = false;

    // Anti-hoarding shield: cap active unpaid orders (without UTR) at 2 per phone number
    // Prevents bots/attackers from locking up live inventory without paying
    if (supabase && !isAdmin) {
      const { count: unpaidCount } = await supabase
        .from('orders')
        .select('id', { head: true, count: 'exact' })
        .eq('customer_phone', customerPhone)
        .eq('order_status', 'NEW')
        .eq('payment_status', 'PENDING')
        .is('utr_number', null);

      if (typeof unpaidCount === 'number' && unpaidCount >= 2) {
        logSecurityEvent('order_unpaid_hoarding_cap_hit', { ip: maskIpForLog(ip) });
        return NextResponse.json(
          {
            success: false,
            error:
              'You already have 2 pending unpaid orders. Please submit your UPI UTR or cancel a pending order before placing a new one.',
          },
          { status: 429, headers: NO_STORE_HEADERS }
        );
      }
    }

    const createdAtIso = new Date().toISOString();
    let precomputedSeqInvoice: string | null = null;

    if (supabase) {
      // Run atomic stock reservation and invoice sequence generation in parallel (saves 1 full DB round-trip!)
      const [rpcResponse, seqInvResponse] = await Promise.all([
        supabase.rpc('reserve_order_stock', {
          p_items: normalizedRequestItems,
        }),
        supabase.rpc('next_invoice_number', {
          p_created_at: createdAtIso,
        }),
      ]);
      const { data: rpcRaw, error: rpcErr } = rpcResponse;
      if (typeof seqInvResponse?.data === 'string' && seqInvResponse.data.trim()) {
        precomputedSeqInvoice = seqInvResponse.data.trim();
      }

      if (rpcErr) {
        console.warn('Supabase reserve_order_stock RPC error:', rpcErr.message);
        return NextResponse.json(
          { success: false, error: 'Unable to verify store inventory right now. Please try again.' },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }

      const rpcResult = (rpcRaw || {}) as {
        ok?: boolean;
        error?: string;
        items?: Array<Record<string, unknown>>;
      };

      if (!rpcResult.ok || !Array.isArray(rpcResult.items) || rpcResult.items.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: rpcResult.error || 'One or more requested items are currently unavailable.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      stockReservedInDb = true;

      for (const it of rpcResult.items) {
        const unitPrice = Number(it.unitPrice ?? 0);
        const qty = Number(it.quantity ?? 0);
        const totalPrice = Number((unitPrice * qty).toFixed(2));
        subtotal = Number((subtotal + totalPrice).toFixed(2));
        const rawGstRate =
          it.gstRate !== null && it.gstRate !== undefined && Number.isFinite(Number(it.gstRate))
            ? Number(it.gstRate)
            : undefined;
        verifiedItems.push({
          productId: String(it.productId || ''),
          name: String(it.name || ''),
          brand: String(it.brand || ''),
          packSize: String(it.packSize || ''),
          quantity: qty,
          mrp: Number(it.mrp ?? 0),
          unitPrice,
          totalPrice,
          ...(it.hsnCode ? { hsnCode: String(it.hsnCode) } : {}),
          ...(rawGstRate !== undefined ? { gstRate: rawGstRate } : {}),
          ...(it.batchNo ? { batchNo: String(it.batchNo) } : {}),
          ...(it.expiryDate ? { expiryDate: String(it.expiryDate) } : {}),
        });
      }
    } else {
      // Offline / local fallback without Supabase
      const catalog = loadFallbackCatalog();
      for (const reqItem of normalizedRequestItems) {
        const product = catalog.get(reqItem.productId);
        if (!product || !product.isLive || product.stockQuantity <= 0) {
          return NextResponse.json(
            { success: false, error: 'One or more requested items are currently unavailable.' },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        if (reqItem.quantity > product.stockQuantity) {
          return NextResponse.json(
            {
              success: false,
              error: `Only ${product.stockQuantity} unit(s) left for ${product.name}.`,
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        const unitPrice = product.sellingPrice;
        const totalPrice = Number((unitPrice * reqItem.quantity).toFixed(2));
        subtotal = Number((subtotal + totalPrice).toFixed(2));
        verifiedItems.push({
          productId: product.id,
          name: product.name,
          brand: product.brand,
          packSize: product.packSize,
          quantity: reqItem.quantity,
          mrp: product.mrp,
          unitPrice,
          totalPrice,
          ...(product.hsnCode ? { hsnCode: product.hsnCode } : {}),
          ...(typeof product.gstRate === 'number' ? { gstRate: product.gstRate } : {}),
          ...(product.batchNo ? { batchNo: product.batchNo } : {}),
          ...(product.expiryDate ? { expiryDate: product.expiryDate } : {}),
        });
      }
    }

    const minOrderValue = liveSettings.minOrderValue ?? 149;
    if (!isAdmin && minOrderValue > 0 && subtotal < minOrderValue) {
      return NextResponse.json(
        {
          success: false,
          error: `Minimum order value is ₹${minOrderValue}. Please add ₹${Math.ceil(
            minOrderValue - subtotal
          )} more worth of items.`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const baseDeliveryFee =
      deliveryType === 'RAPIDO_CITY'
        ? subtotal >= liveSettings.cityFreeDeliveryAbove
          ? 0
          : liveSettings.cityDeliveryFee
        : liveSettings.courierDeliveryFee;

    const rewards = isAdmin
      ? {
          freeDeliveryApplied: false,
          effectiveDeliveryFee: baseDeliveryFee,
          coinsUsed: 0,
          coinDiscountRs: 0,
          couponCodeApplied: null as string | null,
          couponDiscountRs: 0,
        }
      : await evaluateCheckoutRewards({
          phone: customerPhone,
          subtotal,
          baseDeliveryFee,
          useCoins: Boolean(body.useCoins),
          couponCode: typeof body.couponCode === 'string' ? body.couponCode : undefined,
        });

    const deliveryFee = rewards.effectiveDeliveryFee;
    let promoCouponCodeApplied: string | null = null;
    let promoCouponDiscountRs = 0;
    if (!isAdmin && !rewards.couponCodeApplied && typeof body.couponCode === 'string' && body.couponCode.trim()) {
      const promoCheck = await evaluatePromoCoupon({
        code: body.couponCode,
        phone: customerPhone,
        subtotal,
      });
      if (promoCheck.valid && promoCheck.code && promoCheck.discountRs > 0) {
        promoCouponCodeApplied = promoCheck.code;
        promoCouponDiscountRs = promoCheck.discountRs;
      }
    }
    const rewardDiscount = Number(
      (rewards.coinDiscountRs + rewards.couponDiscountRs + promoCouponDiscountRs).toFixed(2)
    );
    const totalAmount = Math.max(1, Number((subtotal + deliveryFee - rewardDiscount).toFixed(2)));
    const adminNote = isAdmin && body.adminNote ? sanitizeText(body.adminNote, 250) : undefined;
    const promoAuditNote = promoCouponCodeApplied ? `COUPON:${promoCouponCodeApplied}` : undefined;
    const combinedAdminNote = [adminNote, promoAuditNote].filter(Boolean).join(' | ') || undefined;
    const orderId = generateSecureOrderId();
    const assignedInvoiceNumber = precomputedSeqInvoice || formatInvoiceNumber(orderId, createdAtIso);

    const newOrder: Order = {
      id: orderId,
      invoiceNumber: assignedInvoiceNumber,
      customerName,
      customerPhone,
      deliveryType,
      ...(resolvedDeliverySlot ? { deliverySlot: resolvedDeliverySlot } : {}),
      deliveryAddress,
      city,
      pincode: pincodeRaw,
      landmark,
      items: verifiedItems,
      subtotal,
      deliveryFee,
      totalAmount,
      paymentMethod,
      paymentStatus: 'PENDING',
      orderStatus: 'NEW',
      rapidoCopied: false,
      ...(combinedAdminNote ? { adminNote: combinedAdminNote } : {}),
      createdAt: createdAtIso,
    };

    if (supabase) {
      const { error: dbErr } = await supabase
        .from('orders')
        .insert(mapOrderToDbRow(newOrder));

      if (dbErr) {
        console.warn('Supabase insert error in POST /api/orders:', dbErr.message);
        // Immediately restore reserved stock so inventory is NEVER leaked on insert failure
        if (stockReservedInDb) {
          await restoreStockForOrder(supabase, normalizedRequestItems);
        }
        return NextResponse.json(
          {
            success: false,
            error: 'Unable to save your order right now. Please tap Place Order again.',
          },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      invalidatePublicCatalogCache();
    } else {
      const currentOrders = loadOrdersFromFile();
      const updated = [newOrder, ...currentOrders.filter((o) => o.id !== newOrder.id)];
      memoryOrders = updated;
      saveOrdersToFile(updated);
    }

    if (!isAdmin && (rewards.coinsUsed > 0 || rewards.couponCodeApplied)) {
      await consumeCheckoutRewards({
        phone: customerPhone,
        orderId,
        coinsUsed: rewards.coinsUsed,
        couponCodeApplied: rewards.couponCodeApplied,
      }).catch(() => {});
    }

    if (idempCacheKey) {
      storeIdempotentOrder(idempCacheKey, newOrder);
    }

    logSecurityEvent(isAdmin ? 'admin_manual_order_created' : 'order_created', {
      orderId: newOrder.id,
      totalAmount: newOrder.totalAmount,
      paymentMethod: newOrder.paymentMethod,
      ip: maskIpForLog(ip),
    });

    // Always notify subscribed Admin phones in the background (non-blocking via Next.js after())
    // Works for both real customer orders and sample test orders placed while logged into /admin
    after(async () => {
      await notifyAdminsNewOrderPush(newOrder).catch(() => {});
    });

    const createdResponse = NextResponse.json(
      {
        success: true,
        message: 'Order recorded securely',
        order: newOrder,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
    issueCustomerDeviceCookie(request, createdResponse, newOrder.customerPhone, newOrder.id);
    return createdResponse;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to process order right now. Please try again.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * PUT /api/orders
 * - Admin (verified HttpOnly cookie + Same-Origin): updates orderStatus, paymentStatus,
 *   courierTracking, adminNote, utrNumber, and rapidoCopied atomically via single-row PK lookup.
 * - Customer (unauthenticated, verified by matching 10-digit phone):
 *   ONLY allows cancelling a NEW order OR submitting a UPI UTR reference on a UPI order.
 */
export async function PUT(request: NextRequest) {
  const ip = getTrustedClientIp(request);
  const adminQuick = await verifyAdminSessionStrict(request);
  const rl = adminQuick
    ? checkMemoryRateLimit(`orders_put_admin:${ip}`, 180, 60_000)
    : checkMemoryRateLimit(`orders_put:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (isRequestBodyTooLarge(request, 16_384)) {
    return NextResponse.json(
      { success: false, error: 'Request payload is too large.' },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  if (!adminQuick && !verifyConsentCookie(request)) {
    return NextResponse.json(
      {
        success: false,
        code: 'CONSENT_REQUIRED',
        error: 'Please accept our Privacy Policy & Essential Cookies to update your order.',
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as {
      orderId?: unknown;
      orderStatus?: unknown;
      paymentStatus?: unknown;
      customerPhone?: unknown;
      utrNumber?: unknown;
      courierTracking?: unknown;
      adminNote?: unknown;
      rapidoCopied?: unknown;
    };

    const orderId = sanitizeText(body?.orderId, 32);
    const orderStatus =
      typeof body?.orderStatus === 'string'
        ? (body.orderStatus as Order['orderStatus'])
        : undefined;
    const paymentStatus =
      typeof body?.paymentStatus === 'string'
        ? (body.paymentStatus as Order['paymentStatus'])
        : undefined;

    const hasUtr = typeof body?.utrNumber === 'string';
    const cleanUtr = hasUtr
      ? String(body.utrNumber).replace(/[^a-zA-Z0-9]/g, '').slice(0, 32)
      : undefined;

    const hasCourierTracking = typeof body?.courierTracking === 'string';
    const cleanCourierTracking = hasCourierTracking
      ? sanitizeText(body.courierTracking, 120)
      : undefined;

    const hasAdminNote = typeof body?.adminNote === 'string';
    const cleanAdminNote = hasAdminNote ? sanitizeText(body.adminNote, 250) : undefined;

    const hasRapidoCopied = typeof body?.rapidoCopied === 'boolean';
    const rapidoCopiedVal = hasRapidoCopied ? Boolean(body.rapidoCopied) : undefined;

    if (
      !orderId ||
      (!orderStatus &&
        !paymentStatus &&
        !hasUtr &&
        !hasCourierTracking &&
        !hasAdminNote &&
        !hasRapidoCopied)
    ) {
      return NextResponse.json(
        { success: false, error: 'Valid orderId and at least one update field are required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (orderStatus && !ALLOWED_ORDER_STATUSES.has(orderStatus)) {
      return NextResponse.json(
        { success: false, error: 'Invalid orderStatus value.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    if (paymentStatus && !ALLOWED_PAYMENT_STATUSES.has(paymentStatus)) {
      return NextResponse.json(
        { success: false, error: 'Invalid paymentStatus value.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const adminSession = await verifyAdminSessionStrict(request);
    const isAdmin = Boolean(adminSession);

    if (isAdmin && !verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: 'Invalid request origin.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseAdminClient();
    let existing: Order | undefined;

    if (supabase) {
      // Single-row Primary Key lookup (< 5ms, never scans 500 orders!)
      const { data: row, error: fetchErr } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (fetchErr) {
        return NextResponse.json(
          { success: false, error: 'Unable to look up order right now.' },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }
      if (row) {
        const mapped = mapDbRowToOrder(row as Record<string, unknown>);
        const [reconciled] = await reconcileUnpaidSlotOrders(
          [mapped],
          new Date(),
          hasUtr && cleanUtr ? orderId : undefined
        );
        existing = reconciled;
      }
    } else {
      const localOrders = await reconcileUnpaidSlotOrders(
        loadLocalFallbackOrders(),
        new Date(),
        hasUtr && cleanUtr ? orderId : undefined
      );
      existing = localOrders.find((o) => o.id === orderId);
    }

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Order not found.' },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    if (!isAdmin) {
      if (paymentStatus || hasCourierTracking || hasAdminNote || hasRapidoCopied) {
        return NextResponse.json(
          {
            success: false,
            error: 'Only administrators can update fulfillment, tracking, or payment verification.',
          },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      if (orderStatus && orderStatus !== 'CANCELLED') {
        return NextResponse.json(
          { success: false, error: 'Only administrators can update order dispatch stages.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      if (orderStatus !== 'CANCELLED' && !hasUtr) {
        return NextResponse.json(
          { success: false, error: 'Only administrators can perform that update.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      const suppliedPhone = normalizeIndianPhone(body?.customerPhone);
      const storedPhone = normalizeIndianPhone(existing.customerPhone);
      if (!suppliedPhone || !storedPhone || suppliedPhone !== storedPhone) {
        logSecurityEvent('order_customer_ownership_denied', {
          orderId,
          ip: maskIpForLog(ip),
        });
        return NextResponse.json(
          { success: false, error: 'Registered phone verification required to update this order.' },
          { status: 403, headers: NO_STORE_HEADERS }
        );
      }

      if (orderStatus === 'CANCELLED' && existing.orderStatus !== 'NEW') {
        return NextResponse.json(
          {
            success: false,
            error: 'Order is already packed or dispatched and cannot be cancelled.',
          },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      if (hasUtr) {
        if (existing.paymentMethod !== 'UPI' || existing.orderStatus === 'CANCELLED') {
          return NextResponse.json(
            { success: false, error: 'UTR can only be submitted for active UPI orders.' },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        if (!cleanUtr || cleanUtr.length < 6 || cleanUtr.length > 32) {
          return NextResponse.json(
            {
              success: false,
              error: 'Please enter a valid 6 to 32 character alphanumeric UPI Ref / UTR.',
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
      }
    }

    // If customer submits a late UTR after their booked slot has already started, auto-move to next open slot
    let slotAutoShifted = false;
    let nextSlotForLateUtr: string | undefined;
    let nextRescheduleCount: number | undefined;
    if (
      hasUtr &&
      cleanUtr &&
      existing.deliveryType === 'RAPIDO_CITY' &&
      existing.orderStatus === 'NEW' &&
      existing.deliverySlot &&
      isDeliverySlotStarted(existing.deliverySlot, new Date())
    ) {
      nextSlotForLateUtr = getNextAvailableSlot(new Date()).canonicalValue;
      nextRescheduleCount = (existing.slotRescheduledCount ?? 0) + 1;
      slotAutoShifted = true;
    }

    // Check if an unmatched FamApp webhook credit is already waiting in public.upi_webhook_credits for this order
    let autoVerifiedByWebhook = false;
    let webhookCombinedUtr: string | undefined;
    let webhookAutoNote: string | undefined;

    if (
      supabase &&
      hasUtr &&
      cleanUtr &&
      existing.paymentMethod === 'UPI' &&
      existing.paymentStatus === 'PENDING' &&
      !paymentStatus
    ) {
      try {
        const since24hIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: unmatchedCredits } = await supabase
          .from('upi_webhook_credits')
          .select('txn_id, amount, sender_name, order_id_hint, raw_summary, received_at')
          .is('matched_order_id', null)
          .eq('amount', existing.totalAmount)
          .gte('received_at', since24hIso)
          .order('received_at', { ascending: false })
          .limit(10);

        if (Array.isArray(unmatchedCredits) && unmatchedCredits.length > 0) {
          const credits = unmatchedCredits as Array<{
            txn_id: string;
            amount: number;
            sender_name: string;
            order_id_hint: string | null;
            raw_summary: string;
            received_at: string;
          }>;

          const matchedCredit =
            credits.find((c) => c.txn_id.toUpperCase() === cleanUtr.toUpperCase()) ||
            credits.find(
              (c) =>
                c.order_id_hint &&
                c.order_id_hint.toUpperCase() === existing.id.toUpperCase()
            ) ||
            credits.find((c) =>
              doesSenderMatchCustomerName(c.sender_name, existing.customerName)
            ) ||
            (credits.length === 1 &&
            Date.now() - new Date(credits[0].received_at).getTime() <= 45 * 60 * 1000
              ? credits[0]
              : undefined);

          if (matchedCredit) {
            const { data: claimed } = await supabase
              .from('upi_webhook_credits')
              .update({ matched_order_id: existing.id })
              .eq('txn_id', matchedCredit.txn_id)
              .is('matched_order_id', null)
              .select('txn_id')
              .maybeSingle();

            if (claimed) {
              autoVerifiedByWebhook = true;
              webhookCombinedUtr =
                cleanUtr.toUpperCase() === matchedCredit.txn_id.toUpperCase()
                  ? matchedCredit.txn_id
                  : `${cleanUtr} • ${matchedCredit.txn_id}`;
              const notePiece = sanitizeText(
                `Auto-verified via FamApp: ${matchedCredit.raw_summary}`,
                240
              );
              webhookAutoNote = existing.adminNote
                ? sanitizeText(`${existing.adminNote} | ${notePiece}`, 250)
                : notePiece;
            }
          }
        }
      } catch {
        // Non-fatal webhook credit lookup error
      }
    }

    const effectivePaymentStatus =
      paymentStatus || (autoVerifiedByWebhook ? 'VERIFIED' : undefined);
    const effectiveUtr = webhookCombinedUtr || cleanUtr;
    const effectiveAdminNote = hasAdminNote
      ? cleanAdminNote
      : webhookAutoNote !== undefined
      ? webhookAutoNote
      : undefined;

    const updatedOrder: Order = {
      ...existing,
      ...(orderStatus ? { orderStatus } : {}),
      ...(effectivePaymentStatus ? { paymentStatus: effectivePaymentStatus } : {}),
      ...(hasUtr ? { utrNumber: effectiveUtr || undefined } : {}),
      ...(nextSlotForLateUtr ? { deliverySlot: nextSlotForLateUtr } : {}),
      ...(nextRescheduleCount !== undefined ? { slotRescheduledCount: nextRescheduleCount } : {}),
      ...(hasCourierTracking ? { courierTracking: cleanCourierTracking || undefined } : {}),
      ...(effectiveAdminNote !== undefined ? { adminNote: effectiveAdminNote || undefined } : {}),
      ...(hasRapidoCopied ? { rapidoCopied: rapidoCopiedVal } : {}),
    };

    if (supabase) {
      const dbPatch: Record<string, string | number | boolean | null> = {
        updated_at: new Date().toISOString(),
      };
      if (orderStatus) dbPatch.order_status = orderStatus;
      if (effectivePaymentStatus) dbPatch.payment_status = effectivePaymentStatus;
      if (hasUtr) dbPatch.utr_number = effectiveUtr || null;
      if (nextSlotForLateUtr) dbPatch.delivery_slot = nextSlotForLateUtr;
      if (nextRescheduleCount !== undefined) dbPatch.slot_rescheduled_count = nextRescheduleCount;
      if (hasCourierTracking) dbPatch.courier_tracking = cleanCourierTracking || null;
      if (effectiveAdminNote !== undefined) dbPatch.admin_note = effectiveAdminNote || null;
      if (hasRapidoCopied) dbPatch.rapido_copied = Boolean(rapidoCopiedVal);

      const isCancellingFromActive =
        existing.orderStatus !== 'CANCELLED' && orderStatus === 'CANCELLED';

      let updateQuery = supabase.from('orders').update(dbPatch).eq('id', orderId);
      if (isCancellingFromActive) {
        // Conditional guard prevents double stock restoration if cancelled twice concurrently
        updateQuery = updateQuery.neq('order_status', 'CANCELLED');
      }

      const { data: updatedRow, error: dbErr } = await updateQuery.select('id').maybeSingle();
      if (dbErr) {
        console.warn('Supabase update error in PUT /api/orders:', dbErr.message);
        return NextResponse.json(
          { success: false, error: 'Unable to save order update right now.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }

      if (isCancellingFromActive && updatedRow) {
        await restoreStockForOrder(supabase, existing.items);
      }
    } else {
      const updatedOrders = loadLocalFallbackOrders().map((o) =>
        o.id === orderId ? updatedOrder : o
      );
      memoryOrders = updatedOrders;
      saveOrdersToFile(updatedOrders);
    }

    const eventType = isAdmin
      ? 'admin_order_updated'
      : orderStatus === 'CANCELLED'
      ? 'customer_order_cancelled'
      : 'customer_utr_submitted';

    if (isAdmin && adminSession) {
      await recordAdminAuditEvent({
        request,
        actorEmail: adminSession.email,
        category: 'ORDERS',
        severity:
          existing.paymentStatus !== updatedOrder.paymentStatus ? 'warn' : 'info',
        action:
          existing.paymentStatus !== updatedOrder.paymentStatus
            ? 'ORDER_PAYMENT_UPDATED'
            : 'ORDER_UPDATED',
        summary: `Order ${orderId}: Status ${updatedOrder.orderStatus}, Payment ${updatedOrder.paymentStatus}`,
      });
    } else {
      logSecurityEvent(eventType, {
        orderId,
        orderStatus: updatedOrder.orderStatus,
        paymentStatus: updatedOrder.paymentStatus,
        ip: maskIpForLog(ip),
      });
    }

    if (existing.orderStatus !== updatedOrder.orderStatus) {
      await notifyOrderStatusPush(updatedOrder);
    } else if (
      existing.paymentStatus !== 'VERIFIED' &&
      updatedOrder.paymentStatus === 'VERIFIED'
    ) {
      await notifyOrderStatusPush(updatedOrder, 'PAYMENT_VERIFIED');
    }

    return NextResponse.json(
      {
        success: true,
        orderId,
        orderStatus: updatedOrder.orderStatus,
        paymentStatus: updatedOrder.paymentStatus,
        slotAutoShifted,
        order: isAdmin ? updatedOrder : maskOrderForPublic(updatedOrder),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to update order right now.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * DELETE /api/orders?id=...
 * Admin only: Removes an order directly by PK (verified HttpOnly cookie + Same-Origin).
 */
export async function DELETE(request: NextRequest) {
  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`orders_delete:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const adminSession = await verifyAdminSessionStrict(request);
  if (!adminSession) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin authentication required.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const orderId = sanitizeText(new URL(request.url).searchParams.get('id'), 32);
    if (!orderId) {
      return NextResponse.json(
        { success: false, error: 'id query parameter required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const supabase = getSupabaseAdminClient();
    if (supabase) {
      const { error: dbErr } = await supabase.from('orders').delete().eq('id', orderId);
      if (dbErr) {
        console.warn('Supabase delete error in DELETE /api/orders:', dbErr.message);
        return NextResponse.json(
          { success: false, error: 'Failed to delete order from database.' },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      }
    } else {
      const updated = loadLocalFallbackOrders().filter((o) => o.id !== orderId);
      memoryOrders = updated;
      saveOrdersToFile(updated);
    }

    await recordAdminAuditEvent({
      request,
      actorEmail: adminSession.email,
      category: 'ORDERS',
      severity: 'warn',
      action: 'ORDER_DELETED',
      summary: `Deleted order ${orderId}`,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Order removed securely.',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to delete order right now.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
