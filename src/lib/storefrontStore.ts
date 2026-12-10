'use client';

import {
  Product,
  Order,
  MerchantSettings,
  DeliveryType,
  PaymentMethod,
  BillingMode,
} from '@/types';
import { DEFAULT_SETTINGS, isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { deduplicatePublicCatalog, normalizeProductMetadata } from '@/lib/productUtils';

const STORAGE_KEYS = {
  PRODUCTS: 'ayurswift_products_v3',
  ORDERS: 'ayurswift_orders_v1',
  SETTINGS: 'ayurswift_settings_v2',
  CART: 'ayurswift_cart_v1',
  CATALOG_PING: 'ayurswift_catalog_ping',
};

export const CATALOG_SYNC_CHANNEL = 'ayurswift_catalog_sync';

/**
 * Instant (~0ms) cross-tab storefront notification via BroadcastChannel + 13-byte storage ping.
 * Never throws even if browser storage is full or restricted.
 */
export function broadcastCatalogChange(): void {
  if (typeof window === 'undefined') return;
  const ts = String(Date.now());
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CATALOG_SYNC_CHANNEL);
      ch.postMessage({ type: 'CATALOG_UPDATED', ts });
      ch.close();
    }
  } catch {}
  try {
    localStorage.setItem(STORAGE_KEYS.CATALOG_PING, ts);
  } catch {}
}

// Retrieve settings (automatically strips any legacy plain-text adminPin)
export function getStoredSettings(): MerchantSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const hasLegacyPin = 'adminPin' in parsed;
    const needsMigration =
      hasLegacyPin ||
      parsed.merchantUpiId === 'ayurswift@okhdfcbank' ||
      parsed.merchantWhatsApp === '919876543210' ||
      !parsed.adminEmail ||
      !parsed.merchantUpiId;

    const billingMode: BillingMode = parsed.billingMode === 'GST' ? 'GST' : 'NON_GST';

    const clean: MerchantSettings = {
      ...DEFAULT_SETTINGS,
      storeName: typeof parsed.storeName === 'string' ? parsed.storeName : DEFAULT_SETTINGS.storeName,
      tagline: typeof parsed.tagline === 'string' ? parsed.tagline : DEFAULT_SETTINGS.tagline,
      merchantWhatsApp:
        typeof parsed.merchantWhatsApp === 'string' && parsed.merchantWhatsApp !== '919876543210'
          ? parsed.merchantWhatsApp
          : DEFAULT_SETTINGS.merchantWhatsApp,
      merchantUpiId:
        typeof parsed.merchantUpiId === 'string' && parsed.merchantUpiId !== 'ayurswift@okhdfcbank'
          ? parsed.merchantUpiId
          : DEFAULT_SETTINGS.merchantUpiId,
      merchantUpiName:
        typeof parsed.merchantUpiName === 'string'
          ? parsed.merchantUpiName
          : DEFAULT_SETTINGS.merchantUpiName,
      minOrderValue:
        typeof parsed.minOrderValue === 'number'
          ? parsed.minOrderValue
          : DEFAULT_SETTINGS.minOrderValue,
      cityDeliveryFee:
        typeof parsed.cityDeliveryFee === 'number'
          ? parsed.cityDeliveryFee
          : DEFAULT_SETTINGS.cityDeliveryFee,
      cityFreeDeliveryAbove:
        typeof parsed.cityFreeDeliveryAbove === 'number'
          ? parsed.cityFreeDeliveryAbove
          : DEFAULT_SETTINGS.cityFreeDeliveryAbove,
      courierDeliveryFee:
        typeof parsed.courierDeliveryFee === 'number'
          ? parsed.courierDeliveryFee
          : DEFAULT_SETTINGS.courierDeliveryFee,
      adminEmail:
        typeof parsed.adminEmail === 'string' && parsed.adminEmail
          ? parsed.adminEmail
          : DEFAULT_SETTINGS.adminEmail,
      billingMode,
      legalBusinessName:
        typeof parsed.legalBusinessName === 'string' && parsed.legalBusinessName
          ? parsed.legalBusinessName
          : DEFAULT_SETTINGS.legalBusinessName,
      proprietorName:
        typeof parsed.proprietorName === 'string'
          ? parsed.proprietorName
          : DEFAULT_SETTINGS.proprietorName,
      storeAddress:
        typeof parsed.storeAddress === 'string' && parsed.storeAddress
          ? parsed.storeAddress
          : DEFAULT_SETTINGS.storeAddress,
      storeStateCode:
        typeof parsed.storeStateCode === 'string' && parsed.storeStateCode
          ? parsed.storeStateCode
          : DEFAULT_SETTINGS.storeStateCode,
      gstin:
        typeof parsed.gstin === 'string'
          ? parsed.gstin.toUpperCase()
          : DEFAULT_SETTINGS.gstin,
      defaultGstRate:
        typeof parsed.defaultGstRate === 'number'
          ? parsed.defaultGstRate
          : DEFAULT_SETTINGS.defaultGstRate,
      udyamNumber:
        typeof parsed.udyamNumber === 'string'
          ? parsed.udyamNumber
          : DEFAULT_SETTINGS.udyamNumber,
      fssaiNumber:
        typeof parsed.fssaiNumber === 'string'
          ? parsed.fssaiNumber
          : DEFAULT_SETTINGS.fssaiNumber,
      ayushLicenseNote:
        typeof parsed.ayushLicenseNote === 'string'
          ? parsed.ayushLicenseNote
          : DEFAULT_SETTINGS.ayushLicenseNote,
      restrictCourierToGujarat:
        typeof parsed.restrictCourierToGujarat === 'boolean'
          ? parsed.restrictCourierToGujarat
          : DEFAULT_SETTINGS.restrictCourierToGujarat,
      thermalPaperWidth:
        parsed.thermalPaperWidth === '58mm' || parsed.thermalPaperWidth === '80mm'
          ? parsed.thermalPaperWidth
          : DEFAULT_SETTINGS.thermalPaperWidth,
      thermalCompactMode:
        typeof parsed.thermalCompactMode === 'boolean'
          ? parsed.thermalCompactMode
          : DEFAULT_SETTINGS.thermalCompactMode,
      thermalShowAddress:
        typeof parsed.thermalShowAddress === 'boolean'
          ? parsed.thermalShowAddress
          : DEFAULT_SETTINGS.thermalShowAddress,
      thermalShowLogo:
        typeof parsed.thermalShowLogo === 'boolean'
          ? parsed.thermalShowLogo
          : DEFAULT_SETTINGS.thermalShowLogo,
    };

    if (needsMigration) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(clean));
    }
    return clean;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveStoredSettings(settings: MerchantSettings) {
  if (typeof window === 'undefined') return;
  try {
    const { ...safeSettings } = settings;
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(safeSettings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

let inFlightSettingsPromise: Promise<MerchantSettings | null> | null = null;

export async function fetchLiveSettingsFromServer(
  forceFresh = false
): Promise<MerchantSettings | null> {
  if (!forceFresh && inFlightSettingsPromise) {
    return inFlightSettingsPromise;
  }

  const runFetch = async (): Promise<MerchantSettings | null> => {
    const url = forceFresh ? `/api/settings?fresh=1&_t=${Date.now()}` : '/api/settings';
    const opts: RequestInit = forceFresh ? { cache: 'no-store' } : {};
    try {
      const res = await fetch(url, opts);
      if (!res.ok) return null;
      const data = (await res.json()) as {
        success?: boolean;
        settings?: MerchantSettings;
      };
      if (data?.success && data.settings) {
        saveStoredSettings(data.settings);
        return data.settings;
      }
    } catch {
      // Fallback cleanly to local cached settings
    }
    return null;
  };

  if (forceFresh) {
    return runFetch();
  }

  inFlightSettingsPromise = runFetch().finally(() => {
    inFlightSettingsPromise = null;
  });
  return inFlightSettingsPromise;
}

// Retrieve cached products (respects explicit empty array [] after server sync)
export function getStoredProducts(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    if (raw === null) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const cleaned: Product[] = deduplicatePublicCatalog(
      parsed.map((p: Product) => {
        const cleanImg = isVerifiedProductImageUrl(p.imageUrl) ? p.imageUrl : '';
        const cleanImages = Array.isArray(p.images)
          ? p.images.filter((u) => isVerifiedProductImageUrl(u))
          : [];

        return normalizeProductMetadata({
          ...p,
          imageUrl: cleanImg,
          images: cleanImages,
        });
      })
    );

    return cleaned;
  } catch {
    return [];
  }
}

export function saveStoredProducts(products: Product[]) {
  if (typeof window === 'undefined') return;
  // Deduplicate imageUrl vs images[0] and catch QuotaExceededError so localStorage NEVER blocks server writes!
  try {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  } catch {
    try {
      // Fallback: cache slimmed catalog (cover image only, no extra base64 gallery duplicates)
      const slim = products.map((p) => ({
        ...p,
        images: p.imageUrl ? [p.imageUrl] : [],
      }));
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(slim));
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      } catch {}
    }
  }
}

// Retrieve orders
export function getStoredOrders(): Order[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ORDERS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveStoredOrders(orders: Order[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
  } catch {
    // Never abort order flow on storage quota errors
  }
}

export interface PlaceOrderPayload {
  customerName: string;
  customerPhone: string;
  deliveryType: DeliveryType;
  deliverySlotId?: string;
  deliverySlotDate?: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  landmark?: string;
  paymentMethod: PaymentMethod;
  items: { productId: string; quantity: number }[];
  idempotencyKey?: string;
  guardToken?: string;
  guardSolution?: string;
  website?: string; // honeypot field
  useCoins?: boolean;
  couponCode?: string;
}

/**
 * Places a new order strictly through the server API so prices, fees, stock,
 * and unpredictable random Order IDs are computed authoritatively on the server.
 */
export async function placeOrderOnServer(payload: PlaceOrderPayload): Promise<Order> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    order?: Order;
    error?: string;
  };

  if (!res.ok || !data.success || !data.order) {
    throw new Error(data.error || 'Could not confirm your order on the server. Please try again.');
  }

  const existing = getStoredOrders();
  const next = [data.order, ...existing.filter((o) => o.id !== data.order!.id)];
  saveStoredOrders(next);
  broadcastCatalogChange();
  return data.order;
}

// Cross-device order lookup by exact 10-digit phone number or exact Order ID
export async function lookupOrdersCrossDevice(query: string): Promise<Order[]> {
  const cleanQ = query.trim();
  if (!cleanQ) return [];

  const local = getStoredOrders();
  const digitsQ = cleanQ.replace(/\D/g, '');
  const cleanStrQ = cleanQ.toLowerCase().replace(/[^a-z0-9]/g, '');

  const localMatches = local.filter((o) => {
    const cleanId = o.id.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanPhone = o.customerPhone.replace(/\D/g, '');
    const cleanInv = (o.invoiceNumber || '').toLowerCase();
    return (
      (cleanStrQ.length >= 6 && cleanId === cleanStrQ) ||
      (cleanInv && cleanInv === cleanQ.toLowerCase()) ||
      (digitsQ.length === 10 && cleanPhone.slice(-10) === digitsQ)
    );
  });

  try {
    const res = await fetch(`/api/orders?q=${encodeURIComponent(cleanQ)}`);
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.orders) && data.orders.length > 0) {
        const mergedResults = (data.orders as Order[]).map((srvOrder) => {
          const existingLocal = local.find((lo) => lo.id === srvOrder.id);
          if (!existingLocal) return srvOrder;
          // Preserve unmasked local customer PII while applying authoritative live server statuses
          const hasUnmaskedPhone =
            existingLocal.customerPhone.replace(/\D/g, '').length === 10;
          if (!hasUnmaskedPhone) return srvOrder;
          return {
            ...existingLocal,
            invoiceNumber: srvOrder.invoiceNumber ?? existingLocal.invoiceNumber,
            orderStatus: srvOrder.orderStatus,
            paymentStatus: srvOrder.paymentStatus,
            deliverySlot: srvOrder.deliverySlot ?? existingLocal.deliverySlot,
            slotRescheduledCount:
              srvOrder.slotRescheduledCount ?? existingLocal.slotRescheduledCount,
            courierTracking: srvOrder.courierTracking ?? existingLocal.courierTracking,
            utrNumber:
              existingLocal.utrNumber && !existingLocal.utrNumber.includes('•')
                ? existingLocal.utrNumber
                : srvOrder.utrNumber ?? existingLocal.utrNumber,
          };
        });

        if (typeof window !== 'undefined') {
          const mergedMap = new Map<string, Order>();
          local.forEach((o) => mergedMap.set(o.id, o));
          mergedResults.forEach((o) => mergedMap.set(o.id, o));
          const merged = Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          saveStoredOrders(merged);
        }
        return mergedResults;
      }
    }
  } catch {
    // Fallback cleanly to local matches
  }

  return localMatches;
}

// Check server for real-time status updates (orderStatus, paymentStatus, utrNumber, courierTracking)
export async function syncOrderStatuses(): Promise<Order[]> {
  const local = getStoredOrders();
  if (typeof window === 'undefined' || local.length === 0) return local;

  try {
    const ids = local.map((o) => o.id).filter(Boolean).slice(0, 20).join(',');
    if (!ids) return local;
    const res = await fetch(`/api/orders?ids=${encodeURIComponent(ids)}&_t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        const serverMap = new Map<string, Order>();
        data.orders.forEach((o: Order) => serverMap.set(o.id, o));

        let changed = false;
        const updated = local.map((locOrder) => {
          const srv = serverMap.get(locOrder.id);
          if (
            srv &&
            (srv.orderStatus !== locOrder.orderStatus ||
              srv.paymentStatus !== locOrder.paymentStatus ||
              srv.invoiceNumber !== locOrder.invoiceNumber ||
              srv.courierTracking !== locOrder.courierTracking ||
              srv.deliverySlot !== locOrder.deliverySlot ||
              (srv.slotRescheduledCount ?? 0) !== (locOrder.slotRescheduledCount ?? 0) ||
              (srv.utrNumber && !locOrder.utrNumber))
          ) {
            changed = true;
            return {
              ...locOrder,
              invoiceNumber: srv.invoiceNumber ?? locOrder.invoiceNumber,
              orderStatus: srv.orderStatus,
              paymentStatus: srv.paymentStatus,
              deliverySlot: srv.deliverySlot ?? locOrder.deliverySlot,
              slotRescheduledCount: srv.slotRescheduledCount ?? locOrder.slotRescheduledCount,
              courierTracking: srv.courierTracking ?? locOrder.courierTracking,
              utrNumber: locOrder.utrNumber || srv.utrNumber,
            };
          }
          return locOrder;
        });

        if (changed) {
          saveStoredOrders(updated);
          return updated;
        }
      }
    }
  } catch {}

  return local;
}

// Customer submits UPI UTR / transaction reference verified by matching 10-digit phone
export async function submitOrderUtr(
  orderId: string,
  customerPhone: string,
  utrNumber: string
): Promise<Order | null> {
  const cleanUtr = utrNumber.replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
  if (cleanUtr.length < 6) {
    throw new Error('Please enter a valid 6+ character UPI Ref / UTR number.');
  }

  const res = await fetch('/api/orders', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId,
      customerPhone,
      utrNumber: cleanUtr,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    success?: boolean;
    order?: Order;
    error?: string;
  };

  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Could not save UTR number. Please verify your mobile number.');
  }

  if (typeof window !== 'undefined') {
    const current = getStoredOrders();
    const updated = current.map((o) =>
      o.id === orderId
        ? {
            ...o,
            utrNumber: cleanUtr,
            ...(data.order?.paymentStatus ? { paymentStatus: data.order.paymentStatus } : {}),
            ...(data.order?.deliverySlot ? { deliverySlot: data.order.deliverySlot } : {}),
            ...(data.order?.slotRescheduledCount !== undefined
              ? { slotRescheduledCount: data.order.slotRescheduledCount }
              : {}),
          }
        : o
    );
    saveStoredOrders(updated);
    return updated.find((o) => o.id === orderId) || data.order || null;
  }

  return data.order || null;
}

// Generate UPI Payment URI (Universal Bharat QR / UPI Intent standard)
export function generateUpiUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  orderId: string;
  includeAmount?: boolean;
}): string {
  // UPI VPA must preserve the '@' symbol (e.g. 9624766242@fam) for NPCI and mobile scanners
  const cleanUpi = params.upiId.trim();
  const cleanName = encodeURIComponent(params.payeeName.trim() || 'AyurSwift');
  if (params.includeAmount && params.amount > 0) {
    const cleanAmount = params.amount.toFixed(2);
    const note = encodeURIComponent(`AyurSwift Order ${params.orderId}`);
    return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&am=${cleanAmount}&cu=INR&tn=${note}`;
  }
  return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&cu=INR`;
}

// Format WhatsApp Order Message with direct intent link
export function generateWhatsAppOrderUrl(order: Order, merchantWhatsApp: string): string {
  let phone = merchantWhatsApp.replace(/\D/g, '');
  if (phone.length === 10) {
    phone = `91${phone}`;
  }
  const itemsText = order.items
    .map((i) => `• ${i.name} (${i.packSize}) x ${i.quantity} = ₹${i.totalPrice}`)
    .join('\n');

  const deliveryTypeLabel =
    order.deliveryType === 'RAPIDO_CITY'
      ? '🕒 Bhavnagar Slot Delivery'
      : '📦 Outside-City (Speed Post / Courier)';

  const slotLine = order.deliverySlot ? `\n*Delivery Slot:* ${order.deliverySlot}` : '';

  const paymentLabel =
    order.paymentMethod === 'COD'
      ? '💵 Cash on Delivery (COD)'
      : '📱 100% Prepaid UPI';

  const message = `🌿 *New Order Placed - AyurSwift*
━━━━━━━━━━━━━━━━━━
*Order ID:* ${order.id}
*Customer:* ${order.customerName}
*Phone:* ${order.customerPhone}

*Delivery Type:* ${deliveryTypeLabel}${slotLine}
*Delivery Address:*
${order.deliveryAddress}${order.landmark ? '\nLandmark: ' + order.landmark : ''}
${order.city} - ${order.pincode}

*Order Items:*
${itemsText}

*Subtotal:* ₹${order.subtotal}
*Delivery Fee:* ${order.deliveryFee === 0 ? 'FREE' : '₹' + order.deliveryFee}
*Total Payable:* ₹${order.totalAmount}
*Payment Method:* ${paymentLabel}
━━━━━━━━━━━━━━━━━━
_Please confirm dispatch time!_`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

// Fetch live product catalog:
// - Normal customer browsing: hits Vercel Edge CDN-cached /api/catalog with ETag 304 & in-flight deduplication
// - Same-browser Admin->Storefront instant sync (forceFresh=true): hits uncached /api/admin/products?public=1
// - Admin hub (isAdmin=true): hits uncached /api/admin/products with full stock & wholesale cost
let inFlightPublicCatalogPromise: Promise<Product[] | null> | null = null;
let lastCatalogEtag: string | null = null;
let lastCatalogProducts: Product[] | null = null;

export async function fetchLiveCatalogFromServer(
  isAdmin = false,
  forceFresh = false
): Promise<Product[] | null> {
  if (!isAdmin && !forceFresh && inFlightPublicCatalogPromise) {
    return inFlightPublicCatalogPromise;
  }

  const runFetch = async (): Promise<Product[] | null> => {
    const url = isAdmin
      ? `/api/admin/products?_t=${Date.now()}`
      : forceFresh
      ? `/api/admin/products?public=1&_t=${Date.now()}`
      : '/api/catalog';

    const fetchOpts: RequestInit = isAdmin || forceFresh
      ? { cache: 'no-store' }
      : lastCatalogEtag
      ? { headers: { 'If-None-Match': lastCatalogEtag } }
      : {};
    const maxAttempts = isAdmin ? 1 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 9000) : null;
      try {
        const res = await fetch(
          url,
          controller ? { ...fetchOpts, signal: controller.signal } : fetchOpts
        );
        if (!isAdmin && !forceFresh && res.status === 304 && lastCatalogProducts) {
          return lastCatalogProducts;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.success && Array.isArray(data.products)) {
            const nextEtag =
              res.headers.get('etag') ||
              (typeof data.version === 'string' && data.version ? `"${data.version}"` : null);
            if (!isAdmin && !forceFresh && nextEtag && nextEtag === lastCatalogEtag && lastCatalogProducts) {
              return lastCatalogProducts;
            }
            const normalized = (data.products as Product[]).map(normalizeProductMetadata);
            const finalProds = isAdmin ? normalized : deduplicatePublicCatalog(normalized);
            if (!isAdmin) {
              lastCatalogEtag = forceFresh ? null : nextEtag;
              lastCatalogProducts = finalProds;
            }
            if (typeof window !== 'undefined') {
              saveStoredProducts(finalProds);
            }
            return finalProds;
          }
        }
        if (res.status < 500) return null;
      } catch {
        // Transient network hiccup or 9s timeout — retry once for shoppers
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }

      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    return null;
  };

  if (isAdmin || forceFresh) {
    return runFetch();
  }

  inFlightPublicCatalogPromise = runFetch().finally(() => {
    inFlightPublicCatalogPromise = null;
  });
  return inFlightPublicCatalogPromise;
}
