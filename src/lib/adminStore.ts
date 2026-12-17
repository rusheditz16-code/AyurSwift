'use client';

import { Product, Order, MerchantSettings } from '@/types';
import { INITIAL_PRODUCTS } from '@/lib/initialData';
import {
  computeOrderBillingBreakdown,
  formatInvoiceNumber,
  getLegalPaymentStatusDisplay,
} from '@/lib/billing';
import {
  broadcastCatalogChange,
  saveStoredProducts,
  saveStoredSettings,
} from '@/lib/storefrontStore';

export async function saveSettingsToServer(
  settings: MerchantSettings,
  stepUp?: { stepUpPin?: string; stepUpTotp?: string }
): Promise<{
  ok: boolean;
  status: number;
  requiresStepUp?: boolean;
  settings?: MerchantSettings;
  error?: string;
}> {
  try {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        settings,
        ...(stepUp?.stepUpPin ? { stepUpPin: stepUp.stepUpPin } : {}),
        ...(stepUp?.stepUpTotp ? { stepUpTotp: stepUp.stepUpTotp } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      requiresStepUp?: boolean;
      settings?: MerchantSettings;
      error?: string;
    };
    if (!res.ok || !data.success || !data.settings) {
      return {
        ok: false,
        status: res.status,
        requiresStepUp: Boolean(data.requiresStepUp),
        error: data.error || `Could not save store settings (${res.status}).`,
      };
    }
    saveStoredSettings(data.settings);
    broadcastCatalogChange();
    return { ok: true, status: res.status, settings: data.settings };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network error while saving settings to server.',
    };
  }
}

export function resetToInitialProducts(): Product[] {
  if (typeof window !== 'undefined') {
    saveStoredProducts(INITIAL_PRODUCTS);
  }
  return INITIAL_PRODUCTS;
}

// Stage-aware smart WhatsApp notification link for Admin -> Customer
export function generateSmartAdminWhatsAppUrl(
  order: Order,
  stageOverride?: Order['orderStatus']
): string {
  const phoneDigits = order.customerPhone.replace(/\D/g, '');
  const cleanPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;

  const trackUrl = `https://ayurswift.in/?track=${encodeURIComponent(order.id)}`;
  let msg = '';
  const slotLine = order.deliverySlot ? `\n*Delivery Slot:* ${order.deliverySlot}` : '';
  const effectiveStatus = stageOverride || order.orderStatus;
  if (effectiveStatus === 'DISPATCHED') {
    msg =
      `Hi ${order.customerName}! 🌿 Your AyurSwift order *${order.id}* is *Out for Delivery* via ${
        order.deliveryType === 'RAPIDO_CITY' ? 'Bhavnagar Local Delivery ⚡' : 'Express Courier 📦'
      }!` +
      slotLine +
      (order.courierTracking ? `\n\n*Rider / Tracking:* ${order.courierTracking}` : '') +
      `\nTrack live anytime: ${trackUrl}`;
  } else if (effectiveStatus === 'DELIVERED') {
    msg = `Hi ${order.customerName}! 🌿 Your AyurSwift order *${order.id}* (₹${order.totalAmount}) has been *Delivered*. Thank you for choosing genuine Ayurveda! View bill anytime: ${trackUrl}`;
  } else if (effectiveStatus === 'CANCELLED') {
    msg = `Hi ${order.customerName}, your AyurSwift order *${order.id}* has been *Cancelled* as requested. Any prepaid UPI amount will be refunded promptly. Helpline: +91 96247 66242.`;
  } else if (effectiveStatus === 'PACKED') {
    msg =
      `Hi ${order.customerName}! 🌿 Your AyurSwift order *${order.id}*` +
      (order.paymentStatus === 'VERIFIED' ? ' (UPI Payment Verified ✓)' : '') +
      ` is *Packed & Ready* at our Bhavnagar store!` +
      slotLine +
      `\nTrack live: ${trackUrl}`;
  } else {
    msg =
      `Hi ${order.customerName}! 🌿 We have received your AyurSwift order *${order.id}* (₹${order.totalAmount}).` +
      slotLine +
      (order.paymentStatus === 'VERIFIED'
        ? '\nYour UPI payment is verified ✓ and we will pack it for your chosen slot.'
        : '\nOur store is verifying stock & payment for your chosen slot.') +
      `\nTrack live: ${trackUrl}`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

// Format Rapido drop info in 1 tap for rider dispatch
export function extractOrderGpsCoords(order: Order): string | null {
  const haystack = `${order.landmark || ''} ${order.deliveryAddress || ''}`;
  const m = haystack.match(/(-?\d{1,2}\.\d{3,7})\s*,\s*(-?\d{1,3}\.\d{3,7})/);
  if (!m) return null;
  return `${m[1]}, ${m[2]}`;
}

export function formatRapidoDropText(order: Order): string {
  const cleanPhone = order.customerPhone.replace(/\D/g, '').slice(-10);
  const slotPart = order.deliverySlot ? `\nSlot: ${order.deliverySlot}` : '';
  const gpsCoords = extractOrderGpsCoords(order);
  const gpsPart = gpsCoords
    ? `\nGPS Pin: ${gpsCoords}\nMap: https://maps.google.com/?q=${gpsCoords.replace(/\s+/g, '')}`
    : '';
  return `Drop to: ${order.customerName}
Phone: ${cleanPhone}${slotPart}
Address: ${order.deliveryAddress}${order.landmark ? ', Landmark: ' + order.landmark : ''}, ${order.city} - ${order.pincode}${gpsPart}
Order: ${order.id} | Collect: ${order.paymentMethod === 'COD' ? '₹' + order.totalAmount + ' (COD)' : 'PAID (UPI)'}`;
}

export interface ProductMutationResult {
  ok: boolean;
  status: number;
  error?: string;
  product?: Product;
  products?: Product[];
}

// Ultra-lightweight (~35-byte) live catalog version fingerprint check for near-0s cross-device sync
export async function fetchCatalogVersion(): Promise<string | null> {
  try {
    const res = await fetch(`/api/admin/products?version=1&_t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { success?: boolean; version?: string };
    return data?.success && typeof data.version === 'string' ? data.version : null;
  } catch {
    return null;
  }
}

// Ultra-fast (~50-byte) PATCH for 1-click Live/Hidden toggle and Quick Stock (+/-) without re-uploading images
export async function patchProductOnServer(
  id: string,
  patch: { isLive?: boolean; stockQuantity?: number }
): Promise<ProductMutationResult & { isLive?: boolean; stockQuantity?: number }> {
  try {
    const res = await fetch('/api/admin/products', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ id, ...patch }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      isLive?: boolean;
      stockQuantity?: number;
    };
    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: res.status,
        error: data.error || `Server error (${res.status}) while updating product.`,
      };
    }
    broadcastCatalogChange();
    return {
      ok: true,
      status: res.status,
      isLive: data.isLive,
      stockQuantity: data.stockQuantity,
    };
  } catch {
    return { ok: false, status: 0, error: 'Network error updating product on server.' };
  }
}

// Sync product changes through authenticated server API with detailed error reporting
export async function syncProductToServer(product: Product): Promise<ProductMutationResult> {
  try {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(product),
    });
    if (res.status === 413) {
      return {
        ok: false,
        status: 413,
        error: 'Product images are too large to upload. Try fewer or smaller photos.',
      };
    }
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      product?: Product;
    };
    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: res.status,
        error: data.error || `Server error (${res.status}) while saving product.`,
      };
    }
    broadcastCatalogChange();
    return { ok: true, status: res.status, product: data.product || product };
  } catch {
    return { ok: false, status: 0, error: 'Network error saving product to server.' };
  }
}

export async function deleteProductOnServer(productId: string): Promise<ProductMutationResult> {
  try {
    const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      cache: 'no-store',
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
    };
    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: res.status,
        error: data.error || `Server error (${res.status}) while deleting product.`,
      };
    }
    broadcastCatalogChange();
    return { ok: true, status: res.status };
  } catch {
    return { ok: false, status: 0, error: 'Network error deleting product from server.' };
  }
}

export async function restoreStarterCatalogOnServer(): Promise<ProductMutationResult> {
  try {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'SEED_STARTER' }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      products?: Product[];
    };
    if (!res.ok || !data.success) {
      return {
        ok: false,
        status: res.status,
        error: data.error || 'Could not restore starter catalog on server.',
      };
    }
    if (typeof window !== 'undefined' && Array.isArray(data.products)) {
      saveStoredProducts(data.products);
    }
    broadcastCatalogChange();
    return { ok: true, status: res.status, products: data.products };
  } catch {
    return { ok: false, status: 0, error: 'Network error restoring starter catalog.' };
  }
}

// -------------------------------------------------------------
// DAY-BY-DAY ORDER MANAGEMENT & BOOKKEEPING HELPERS
// -------------------------------------------------------------

export interface DayGroupedOrders {
  dateKey: string; // 'YYYY-MM-DD'
  displayDate: string; // e.g. 'Thursday, 19 Nov 2026'
  isToday: boolean;
  isYesterday: boolean;
  orders: Order[];
  totalRevenue: number;
  codAmount: number;
  upiAmount: number;
}

export function getIstDateKey(input: string | Date = new Date()): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export function groupOrdersByDate(orders: Order[]): DayGroupedOrders[] {
  const groupsMap = new Map<string, Order[]>();

  const now = new Date();
  const todayStr = getIstDateKey(now);
  const yesterdayStr = getIstDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  orders.forEach((o) => {
    const dateKey = getIstDateKey(o.createdAt || new Date());
    if (!groupsMap.has(dateKey)) {
      groupsMap.set(dateKey, []);
    }
    groupsMap.get(dateKey)!.push(o);
  });

  // Sort dates descending (newest day first)
  const sortedDateKeys = Array.from(groupsMap.keys()).sort((a, b) => b.localeCompare(a));

  return sortedDateKeys.map((dateKey) => {
    const dayOrders = groupsMap.get(dateKey) || [];
    // Sort orders inside day descending
    dayOrders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const dateObj = new Date(`${dateKey}T12:00:00+05:30`);
    const displayDate = dateObj.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });

    const isToday = dateKey === todayStr;
    const isYesterday = dateKey === yesterdayStr;

    const totalRevenue = dayOrders.reduce(
      (sum, o) => sum + (o.orderStatus !== 'CANCELLED' ? o.totalAmount : 0),
      0
    );
    const codAmount = dayOrders
      .filter((o) => o.paymentMethod === 'COD' && o.orderStatus !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const upiAmount = dayOrders
      .filter((o) => o.paymentMethod === 'UPI' && o.orderStatus !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return {
      dateKey,
      displayDate,
      isToday,
      isYesterday,
      orders: dayOrders,
      totalRevenue,
      codAmount,
      upiAmount,
    };
  });
}

export function getDailyOrderStats(orders: Order[], filterDateKey?: string) {
  const targetOrders = filterDateKey
    ? orders.filter((o) => getIstDateKey(o.createdAt || '') === filterDateKey)
    : orders;

  const validOrders = targetOrders.filter((o) => o.orderStatus !== 'CANCELLED');

  const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const codAmount = validOrders
    .filter((o) => o.paymentMethod === 'COD')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const upiAmount = validOrders
    .filter((o) => o.paymentMethod === 'UPI')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const newCount = targetOrders.filter((o) => o.orderStatus === 'NEW').length;
  const packedCount = targetOrders.filter((o) => o.orderStatus === 'PACKED').length;
  const dispatchedCount = targetOrders.filter((o) => o.orderStatus === 'DISPATCHED').length;
  const deliveredCount = targetOrders.filter((o) => o.orderStatus === 'DELIVERED').length;
  const cancelledCount = targetOrders.filter((o) => o.orderStatus === 'CANCELLED').length;

  return {
    totalOrders: targetOrders.length,
    validOrdersCount: validOrders.length,
    totalRevenue,
    codAmount,
    upiAmount,
    pendingActionCount: newCount + packedCount,
    newCount,
    packedCount,
    dispatchedCount,
    deliveredCount,
    cancelledCount,
  };
}

// 1-Click Export Orders to CSV (Spreadsheet / CA GST & Non-GST Bookkeeping format)
export function exportOrdersToCsv(orders: Order[], settings?: MerchantSettings): string {
  const headers = [
    'Invoice Number',
    'Order ID',
    'Date',
    'Time',
    'Billing Mode',
    'Customer Name',
    'Customer Phone',
    'Place of Supply (State)',
    'State Code',
    'Supply Type',
    'Delivery Type',
    'Delivery Slot',
    'Address',
    'Landmark',
    'City',
    'Pincode',
    'Items Summary',
    'Taxable Value (INR)',
    'CGST (INR)',
    'SGST (INR)',
    'IGST (INR)',
    'Subtotal (INR)',
    'Delivery Fee (INR)',
    'Total Amount (INR)',
    'Payment Method',
    'Payment Status',
    'Legal Payment Status',
    'Order Status',
    'Rapido Copied',
    'UTR / Ref',
    'Tracking / Rider',
  ];

  const rows = orders.map((o) => {
    const d = new Date(o.createdAt);
    const dateStr = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
    const timeStr = d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
    const invNo = formatInvoiceNumber(o.id, o.createdAt, o.invoiceNumber);
    const billing = computeOrderBillingBreakdown(o, settings);
    const payLegal = getLegalPaymentStatusDisplay(o);
    const itemsSummary = o.items
      .map((i) => `${i.quantity}x ${i.name} (${i.packSize})`)
      .join('; ');

    return [
      `"${invNo}"`,
      `"${o.id}"`,
      `"${dateStr}"`,
      `"${timeStr}"`,
      `"${billing.isGstInvoice ? 'GST_TAX_INVOICE' : 'NON_GST_CASH_MEMO'}"`,
      `"${(o.customerName || '').replace(/"/g, '""')}"`,
      `"${o.customerPhone}"`,
      `"${billing.placeOfSupply.state}"`,
      `"${billing.placeOfSupply.stateCode}"`,
      `"${billing.isIntraState ? 'INTRA_STATE_GUJARAT' : 'INTER_STATE'}"`,
      `"${o.deliveryType}"`,
      `"${(o.deliverySlot || '').replace(/"/g, '""')}"`,
      `"${(o.deliveryAddress || '').replace(/"/g, '""')}"`,
      `"${(o.landmark || '').replace(/"/g, '""')}"`,
      `"${o.city}"`,
      `"${o.pincode}"`,
      `"${itemsSummary.replace(/"/g, '""')}"`,
      billing.totalTaxableValue,
      billing.totalCgst,
      billing.totalSgst,
      billing.totalIgst,
      o.subtotal,
      o.deliveryFee,
      o.totalAmount,
      `"${o.paymentMethod}"`,
      `"${o.paymentStatus}"`,
      `"${payLegal.statusBadge}"`,
      `"${o.orderStatus}"`,
      o.rapidoCopied ? 'YES' : 'NO',
      `"${(o.utrNumber || '').replace(/"/g, '""')}"`,
      `"${(o.courierTracking || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
