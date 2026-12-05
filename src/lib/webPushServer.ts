import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { sendNotification, setVapidDetails } from 'web-push';
import { getSupabaseAdminClient, sanitizeText } from '@/lib/serverSecurity';
import { Order } from '@/types';

export interface ValidatedPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

interface StoredPushRecord {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  orderIds: string[];
  updatedAt: string;
}

export type OrderPushStage =
  | 'SUBSCRIBED'
  | 'PLACED'
  | 'PAYMENT_VERIFIED'
  | 'PACKED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

const MAX_ORDER_IDS_PER_DEVICE = 15;
const LOCAL_PUSH_FALLBACK_FILE = path.join(os.tmpdir(), 'ayurswift-push-subs.json');
let vapidConfigured = false;

export function isWebPushConfigured(): boolean {
  const pub = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  return Boolean(pub && priv);
}

function ensureVapidConfigured(): boolean {
  if (!isWebPushConfigured()) return false;
  if (!vapidConfigured) {
    const pub = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
    const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
    const subject = (process.env.VAPID_SUBJECT || 'mailto:ayurswift.care@gmail.com').trim();
    setVapidDetails(subject, pub, priv);
    vapidConfigured = true;
  }
  return true;
}

function hashEndpointId(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message && /push_subscriptions/i.test(error.message) && /exist|schema cache/i.test(error.message))
  );
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1' || lower.endsWith('.local')) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4Match) return false;
  const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function validatePushSubscription(raw: unknown): ValidatedPushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const endpointRaw = typeof obj.endpoint === 'string' ? obj.endpoint.trim() : '';
  if (!endpointRaw || endpointRaw.length > 600) return null;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointRaw);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'https:' || isPrivateOrLocalHostname(parsedUrl.hostname)) {
    return null;
  }

  const keysObj = obj.keys && typeof obj.keys === 'object' ? (obj.keys as Record<string, unknown>) : null;
  if (!keysObj) return null;
  const p256dh = typeof keysObj.p256dh === 'string' ? keysObj.p256dh.trim() : '';
  const auth = typeof keysObj.auth === 'string' ? keysObj.auth.trim() : '';
  if (
    !/^[A-Za-z0-9\-_]{32,200}={0,2}$/.test(p256dh) ||
    !/^[A-Za-z0-9\-_]{12,100}={0,2}$/.test(auth)
  ) {
    return null;
  }

  return {
    endpoint: parsedUrl.toString(),
    keys: { p256dh, auth },
  };
}

export function sanitizeOrderIdList(rawIds: unknown): string[] {
  if (!Array.isArray(rawIds)) return [];
  const unique = new Set<string>();
  for (const raw of rawIds) {
    if (typeof raw !== 'string') continue;
    const clean = sanitizeText(raw, 40).toUpperCase();
    if (/^#[A-Z0-9-]{4,32}$/.test(clean) || /^[A-Z0-9-]{6,32}$/.test(clean)) {
      unique.add(clean.startsWith('#') ? clean : `#${clean}`);
    }
    if (unique.size >= MAX_ORDER_IDS_PER_DEVICE) break;
  }
  return Array.from(unique);
}

function loadLocalSubs(): StoredPushRecord[] {
  try {
    if (!fs.existsSync(LOCAL_PUSH_FALLBACK_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LOCAL_PUSH_FALLBACK_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSubs(records: StoredPushRecord[]): void {
  try {
    fs.writeFileSync(LOCAL_PUSH_FALLBACK_FILE, JSON.stringify(records, null, 2), 'utf8');
  } catch {
    // Non-fatal fallback persistence error
  }
}

function mergeOrderIds(existingIds: string[], incomingIds: string[]): string[] {
  const merged = [...incomingIds, ...existingIds];
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const id of merged) {
    if (!seen.has(id)) {
      seen.add(id);
      deduped.push(id);
      if (deduped.length >= MAX_ORDER_IDS_PER_DEVICE) break;
    }
  }
  return deduped;
}

/**
 * Verifies that requested orderIds exist in our database before storing subscription links.
 */
async function filterExistingOrderIds(orderIds: string[]): Promise<string[]> {
  if (orderIds.length === 0) return [];
  const supabase = getSupabaseAdminClient();
  if (!supabase) return orderIds;

  const candidates = new Set<string>();
  orderIds.forEach((id) => {
    candidates.add(id);
    if (id.startsWith('#')) candidates.add(id.slice(1));
  });

  const { data, error } = await supabase
    .from('orders')
    .select('id')
    .in('id', Array.from(candidates));

  if (error || !Array.isArray(data)) return [];
  return data.map((row) => String(row.id));
}

export async function upsertPushSubscription(
  sub: ValidatedPushSubscription,
  requestedOrderIds: string[]
): Promise<{ saved: boolean; linkedOrderIds: string[] }> {
  const verifiedOrderIds = await filterExistingOrderIds(requestedOrderIds);
  const subId = hashEndpointId(sub.endpoint);
  const nowIso = new Date().toISOString();
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    const all = loadLocalSubs();
    const existing = all.find((r) => r.id === subId);
    const nextOrderIds = mergeOrderIds(existing?.orderIds || [], verifiedOrderIds);
    const nextRecord: StoredPushRecord = {
      id: subId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      orderIds: nextOrderIds,
      updatedAt: nowIso,
    };
    saveLocalSubs([nextRecord, ...all.filter((r) => r.id !== subId)].slice(0, 500));
    return { saved: true, linkedOrderIds: nextOrderIds };
  }

  // Primary: dedicated indexed `push_subscriptions` table
  const { data: existingRow, error: selectErr } = await supabase
    .from('push_subscriptions')
    .select('order_ids')
    .eq('id', subId)
    .maybeSingle();

  if (!selectErr) {
    const existingIds = Array.isArray(existingRow?.order_ids)
      ? (existingRow.order_ids as string[])
      : [];
    const nextOrderIds = mergeOrderIds(existingIds, verifiedOrderIds);

    const { error: upsertErr } = await supabase.from('push_subscriptions').upsert(
      {
        id: subId,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        order_ids: nextOrderIds,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );

    if (!upsertErr) {
      return { saved: true, linkedOrderIds: nextOrderIds };
    }
  }

  // Automatic fallback via store_settings (`id = 'push_<hash>'`) if table migration hasn't run yet
  if (isMissingTableError(selectErr)) {
    const fallbackKey = `push_${subId}`;
    const { data: fbRow } = await supabase
      .from('store_settings')
      .select('config')
      .eq('id', fallbackKey)
      .maybeSingle();

    const existingConfig =
      fbRow?.config && typeof fbRow.config === 'object'
        ? (fbRow.config as Record<string, unknown>)
        : {};
    const existingIds = Array.isArray(existingConfig.orderIds)
      ? (existingConfig.orderIds as string[])
      : [];
    const nextOrderIds = mergeOrderIds(existingIds, verifiedOrderIds);

    const { error: fbUpsertErr } = await supabase.from('store_settings').upsert(
      {
        id: fallbackKey,
        config: {
          endpoint: sub.endpoint,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          orderIds: nextOrderIds,
        },
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );

    return { saved: !fbUpsertErr, linkedOrderIds: nextOrderIds };
  }

  return { saved: false, linkedOrderIds: [] };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const subId = hashEndpointId(endpoint);
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    saveLocalSubs(loadLocalSubs().filter((r) => r.id !== subId));
    return;
  }

  const { error } = await supabase.from('push_subscriptions').delete().eq('id', subId);
  if (isMissingTableError(error)) {
    await supabase.from('store_settings').delete().eq('id', `push_${subId}`);
  }
}

async function getSubscriptionsForOrderId(orderId: string): Promise<StoredPushRecord[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return loadLocalSubs().filter((r) => r.orderIds.includes(orderId));
  }

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth, order_ids, updated_at')
    .contains('order_ids', [orderId]);

  if (!error && Array.isArray(data)) {
    return data.map((row) => ({
      id: String(row.id),
      endpoint: String(row.endpoint),
      p256dh: String(row.p256dh),
      auth: String(row.auth),
      orderIds: Array.isArray(row.order_ids) ? (row.order_ids as string[]) : [],
      updatedAt: String(row.updated_at || ''),
    }));
  }

  if (isMissingTableError(error)) {
    const { data: fbData } = await supabase
      .from('store_settings')
      .select('id, config, updated_at')
      .like('id', 'push_%');

    if (!Array.isArray(fbData)) return [];
    const results: StoredPushRecord[] = [];
    for (const row of fbData) {
      const cfg =
        row.config && typeof row.config === 'object'
          ? (row.config as Record<string, unknown>)
          : {};
      const orderIds = Array.isArray(cfg.orderIds) ? (cfg.orderIds as string[]) : [];
      if (orderIds.includes(orderId) && typeof cfg.endpoint === 'string') {
        results.push({
          id: String(row.id).replace(/^push_/, ''),
          endpoint: cfg.endpoint,
          p256dh: String(cfg.p256dh || ''),
          auth: String(cfg.auth || ''),
          orderIds,
          updatedAt: String(row.updated_at || ''),
        });
      }
    }
    return results;
  }

  return [];
}

export function buildOrderPushPayload(
  order: Pick<
    Order,
    'id' | 'orderStatus' | 'paymentStatus' | 'totalAmount' | 'deliveryType' | 'deliverySlot' | 'courierTracking'
  >,
  stageOverride?: OrderPushStage
): { title: string; body: string; orderId: string; url: string; tag: string } {
  const stage: OrderPushStage =
    stageOverride ||
    (order.orderStatus === 'NEW' ? 'PLACED' : (order.orderStatus as OrderPushStage));

  const slotText = order.deliverySlot ? ` Slot: ${order.deliverySlot}.` : '';
  const url = `/?track=${encodeURIComponent(order.id)}`;
  const tag = `ayurswift-order-${order.id}`;

  switch (stage) {
    case 'SUBSCRIBED':
      return {
        title: `Live Alerts Active (${order.id}) 🔔`,
        body: `You'll receive instant phone alerts as soon as your order is Packed, On the way, and Delivered.`,
        orderId: order.id,
        url,
        tag: `${tag}-subscribed`,
      };
    case 'PAYMENT_VERIFIED':
      return {
        title: `UPI Payment Verified (${order.id}) ✓`,
        body: `₹${order.totalAmount} received! Your Ayurvedic order is queued for fresh packing.${slotText}`,
        orderId: order.id,
        url,
        tag,
      };
    case 'PACKED':
      return {
        title: `Order ${order.id} Packed 📦`,
        body: `Your order is packed & sealed fresh at our store. Dispatching soon!${slotText}`,
        orderId: order.id,
        url,
        tag,
      };
    case 'DISPATCHED': {
      const modeText =
        order.deliveryType === 'RAPIDO_CITY' ? 'with Rapido rider' : 'via Express Courier';
      const trackingPart = order.courierTracking ? ` Ref: ${order.courierTracking}.` : '';
      return {
        title: `Order ${order.id} is On the Way 🛵`,
        body: `Out for delivery ${modeText}!${trackingPart} Tap to track live.`,
        orderId: order.id,
        url,
        tag,
      };
    }
    case 'DELIVERED':
      return {
        title: `Order ${order.id} Delivered ✅`,
        body: `Delivered safely (₹${order.totalAmount}). Tap anytime to view or download your official bill.`,
        orderId: order.id,
        url,
        tag,
      };
    case 'CANCELLED':
      return {
        title: `Order ${order.id} Cancelled`,
        body: `Your order has been cancelled. Any prepaid UPI amount will be refunded promptly.`,
        orderId: order.id,
        url,
        tag,
      };
    case 'PLACED':
    default:
      return {
        title: `Order ${order.id} Confirmed 🌿`,
        body: `Order for ₹${order.totalAmount} placed!${slotText} We will notify you when it is packed.`,
        orderId: order.id,
        url,
        tag,
      };
  }
}

export async function sendPushNotificationToDevice(
  sub: ValidatedPushSubscription,
  payload: ReturnType<typeof buildOrderPushPayload>
): Promise<{ ok: boolean; expired?: boolean }> {
  if (!ensureVapidConfigured()) return { ok: false };
  try {
    await sendNotification(
      {
        endpoint: sub.endpoint,
        keys: sub.keys,
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 12, urgency: 'high' } // High-priority FCM delivery so Android rings immediately even in Doze mode
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err
        ? Number((err as { statusCode?: unknown }).statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      await removePushSubscription(sub.endpoint);
      return { ok: false, expired: true };
    }
    return { ok: false };
  }
}

/**
 * Broadcasts an order milestone notification to every browser/phone subscribed to this order.
 * Safe and non-throwing, bounded by a short timeout so admin/customer APIs never stall.
 */
export async function notifyOrderStatusPush(
  order: Pick<
    Order,
    'id' | 'orderStatus' | 'paymentStatus' | 'totalAmount' | 'deliveryType' | 'deliverySlot' | 'courierTracking'
  >,
  stageOverride?: OrderPushStage
): Promise<{ sent: number }> {
  if (!ensureVapidConfigured()) return { sent: 0 };

  const task = (async () => {
    try {
      const subs = await getSubscriptionsForOrderId(order.id);
      if (subs.length === 0) return { sent: 0 };

      const payload = buildOrderPushPayload(order, stageOverride);
      const results = await Promise.allSettled(
        subs.map((rec) =>
          sendPushNotificationToDevice(
            { endpoint: rec.endpoint, keys: { p256dh: rec.p256dh, auth: rec.auth } },
            payload
          )
        )
      );

      let sent = 0;
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value.ok) sent++;
      }
      return { sent };
    } catch {
      return { sent: 0 };
    }
  })();

  const timeout = new Promise<{ sent: number }>((resolve) =>
    setTimeout(() => resolve({ sent: 0 }), 2500)
  );
  return Promise.race([task, timeout]);
}

// ==============================================================================
// Admin New-Order Mobile Push Alerts (reuses `push_subscriptions` with reserved tag)
// ==============================================================================

export const ADMIN_PUSH_CHANNEL_TAG = 'ADMIN_NEW_ORDERS';

export async function upsertAdminPushSubscription(
  sub: ValidatedPushSubscription
): Promise<{ saved: boolean }> {
  const subId = hashEndpointId(sub.endpoint);
  const nowIso = new Date().toISOString();
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    const all = loadLocalSubs();
    const existing = all.find((r) => r.id === subId);
    const nextOrderIds = mergeOrderIds(existing?.orderIds || [], [ADMIN_PUSH_CHANNEL_TAG]);
    const nextRecord: StoredPushRecord = {
      id: subId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      orderIds: nextOrderIds,
      updatedAt: nowIso,
    };
    saveLocalSubs([nextRecord, ...all.filter((r) => r.id !== subId)].slice(0, 500));
    return { saved: true };
  }

  const { data: existingRow, error: selectErr } = await supabase
    .from('push_subscriptions')
    .select('order_ids')
    .eq('id', subId)
    .maybeSingle();

  if (!selectErr) {
    const existingIds = Array.isArray(existingRow?.order_ids)
      ? (existingRow.order_ids as string[])
      : [];
    const nextOrderIds = mergeOrderIds(existingIds, [ADMIN_PUSH_CHANNEL_TAG]);
    const { error: upsertErr } = await supabase.from('push_subscriptions').upsert(
      {
        id: subId,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        order_ids: nextOrderIds,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );
    return { saved: !upsertErr };
  }

  // Automatic fallback via store_settings (`id = 'push_<hash>'`) if `push_subscriptions` table hasn't been migrated yet
  if (isMissingTableError(selectErr)) {
    const fallbackKey = `push_${subId}`;
    const { data: fbRow } = await supabase
      .from('store_settings')
      .select('config')
      .eq('id', fallbackKey)
      .maybeSingle();

    const existingConfig =
      fbRow?.config && typeof fbRow.config === 'object'
        ? (fbRow.config as Record<string, unknown>)
        : {};
    const existingIds = Array.isArray(existingConfig.orderIds)
      ? (existingConfig.orderIds as string[])
      : [];
    const nextOrderIds = mergeOrderIds(existingIds, [ADMIN_PUSH_CHANNEL_TAG]);

    const { error: fbUpsertErr } = await supabase.from('store_settings').upsert(
      {
        id: fallbackKey,
        config: {
          endpoint: sub.endpoint,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          orderIds: nextOrderIds,
        },
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );
    return { saved: !fbUpsertErr };
  }

  return { saved: false };
}

export async function removeAdminPushSubscription(endpoint: string): Promise<void> {
  const subId = hashEndpointId(endpoint);
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    const all = loadLocalSubs();
    const next = all
      .map((r) =>
        r.id === subId
          ? { ...r, orderIds: r.orderIds.filter((id) => id !== ADMIN_PUSH_CHANNEL_TAG) }
          : r
      )
      .filter((r) => r.orderIds.length > 0);
    saveLocalSubs(next);
    return;
  }

  const { data: existingRow, error: selectErr } = await supabase
    .from('push_subscriptions')
    .select('order_ids')
    .eq('id', subId)
    .maybeSingle();

  if (!selectErr) {
    const remaining = Array.isArray(existingRow?.order_ids)
      ? (existingRow.order_ids as string[]).filter((id) => id !== ADMIN_PUSH_CHANNEL_TAG)
      : [];

    if (remaining.length === 0) {
      await supabase.from('push_subscriptions').delete().eq('id', subId);
    } else {
      await supabase
        .from('push_subscriptions')
        .update({ order_ids: remaining, updated_at: new Date().toISOString() })
        .eq('id', subId);
    }
    return;
  }

  if (isMissingTableError(selectErr)) {
    const fallbackKey = `push_${subId}`;
    const { data: fbRow } = await supabase
      .from('store_settings')
      .select('config')
      .eq('id', fallbackKey)
      .maybeSingle();

    const cfg =
      fbRow?.config && typeof fbRow.config === 'object'
        ? (fbRow.config as Record<string, unknown>)
        : {};
    const remaining = Array.isArray(cfg.orderIds)
      ? (cfg.orderIds as string[]).filter((id) => id !== ADMIN_PUSH_CHANNEL_TAG)
      : [];

    if (remaining.length === 0) {
      await supabase.from('store_settings').delete().eq('id', fallbackKey);
    } else {
      await supabase
        .from('store_settings')
        .update({
          config: { ...cfg, orderIds: remaining },
          updated_at: new Date().toISOString(),
        })
        .eq('id', fallbackKey);
    }
  }
}

export async function getAdminPushSubscribers(): Promise<StoredPushRecord[]> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return loadLocalSubs().filter((r) => r.orderIds.includes(ADMIN_PUSH_CHANNEL_TAG));
  }

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth, order_ids, updated_at')
    .contains('order_ids', [ADMIN_PUSH_CHANNEL_TAG])
    .limit(50);

  if (!error && Array.isArray(data)) {
    return data.map((row) => ({
      id: String(row.id),
      endpoint: String(row.endpoint),
      p256dh: String(row.p256dh),
      auth: String(row.auth),
      orderIds: Array.isArray(row.order_ids) ? (row.order_ids as string[]) : [],
      updatedAt: String(row.updated_at || ''),
    }));
  }

  if (isMissingTableError(error)) {
    const { data: fbData } = await supabase
      .from('store_settings')
      .select('id, config, updated_at')
      .like('id', 'push_%');

    if (!Array.isArray(fbData)) return [];
    const results: StoredPushRecord[] = [];
    for (const row of fbData) {
      const cfg =
        row.config && typeof row.config === 'object'
          ? (row.config as Record<string, unknown>)
          : {};
      const orderIds = Array.isArray(cfg.orderIds) ? (cfg.orderIds as string[]) : [];
      if (orderIds.includes(ADMIN_PUSH_CHANNEL_TAG) && typeof cfg.endpoint === 'string') {
        results.push({
          id: String(row.id).replace(/^push_/, ''),
          endpoint: cfg.endpoint,
          p256dh: String(cfg.p256dh || ''),
          auth: String(cfg.auth || ''),
          orderIds,
          updatedAt: String(row.updated_at || ''),
        });
      }
    }
    return results;
  }

  return [];
}

export function buildAdminNewOrderPushPayload(
  order: Pick<
    Order,
    'id' | 'customerName' | 'totalAmount' | 'deliveryType' | 'deliverySlot' | 'items'
  >
) {
  const itemCount = Array.isArray(order.items)
    ? order.items.reduce((sum, it) => sum + Math.max(1, Number(it.quantity || 1)), 0)
    : 0;
  const deliveryText =
    order.deliveryType === 'RAPIDO_CITY'
      ? order.deliverySlot
        ? `Slot: ${order.deliverySlot}`
        : 'Bhavnagar Slot'
      : 'All-India Courier';

  return {
    title: `New Order ₹${order.totalAmount} • ${order.id}`,
    body: `${order.customerName} (${itemCount} ${itemCount === 1 ? 'item' : 'items'}) • ${deliveryText} — Tap to open Admin Dispatch`,
    orderId: order.id,
    url: '/admin',
    tag: `ayurswift-admin-new-${order.id}`,
  };
}

/**
 * Notifies every subscribed Admin phone/browser immediately when a customer places an order.
 * Safe and non-throwing, bounded by a 3.5s timeout so customer checkout stays snappy.
 */
export async function notifyAdminsNewOrderPush(
  order: Pick<
    Order,
    'id' | 'customerName' | 'totalAmount' | 'deliveryType' | 'deliverySlot' | 'items'
  >
): Promise<{ sent: number }> {
  if (!ensureVapidConfigured()) return { sent: 0 };

  const task = (async () => {
    try {
      const subs = await getAdminPushSubscribers();
      if (subs.length === 0) return { sent: 0 };

      const payload = buildAdminNewOrderPushPayload(order);
      const results = await Promise.allSettled(
        subs.map((rec) =>
          sendPushNotificationToDevice(
            { endpoint: rec.endpoint, keys: { p256dh: rec.p256dh, auth: rec.auth } },
            payload
          )
        )
      );

      let sent = 0;
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value.ok) sent++;
      }
      return { sent };
    } catch {
      return { sent: 0 };
    }
  })();

  const timeout = new Promise<{ sent: number }>((resolve) =>
    setTimeout(() => resolve({ sent: 0 }), 3500)
  );
  return Promise.race([task, timeout]);
}
