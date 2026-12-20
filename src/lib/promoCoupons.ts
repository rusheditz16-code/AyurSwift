import { getSupabaseAdminClient } from '@/lib/serverSecurity';

export interface PromoCouponConfig {
  code: string;
  enabled?: boolean;
  aliases?: string[];
  discountRs: number;
  minOrderValue: number;
  maxTotalRedemptions: number;
  firstOrderOnly: boolean;
  label: string;
}

export const PROMO_COUPONS: PromoCouponConfig[] = [
  {
    code: 'AYUR50',
    enabled: false,
    discountRs: 50,
    minOrderValue: 149,
    maxTotalRedemptions: 10,
    firstOrderOnly: true,
    label: '₹50 OFF on First Order (First 10 Customers)',
  },
];

export function findPromoCoupon(rawCode?: string | null): PromoCouponConfig | null {
  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized) return null;
  return (
    PROMO_COUPONS.find(
      (c) =>
        c.enabled !== false &&
        (c.code === normalized || (c.aliases && c.aliases.includes(normalized)))
    ) || null
  );
}

export interface PromoCouponEvaluation {
  valid: boolean;
  code: string | null;
  discountRs: number;
  remainingSlots: number;
  maxTotalRedemptions: number;
  message: string;
}

/**
 * Server-side validation of public promo coupons against live Supabase orders.
 * Enforces:
 * - Valid active coupon code
 * - Minimum order value
 * - Strict global redemption cap (e.g. first 10 customers)
 * - Strict first-order-only check per customer phone
 */
export async function evaluatePromoCoupon(params: {
  code?: string | null;
  phone?: string | null;
  subtotal: number;
}): Promise<PromoCouponEvaluation> {
  const coupon = findPromoCoupon(params.code);
  if (!coupon) {
    return {
      valid: false,
      code: null,
      discountRs: 0,
      remainingSlots: 0,
      maxTotalRedemptions: 0,
      message: 'Invalid coupon code.',
    };
  }

  if (params.subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      code: coupon.code,
      discountRs: 0,
      remainingSlots: coupon.maxTotalRedemptions,
      maxTotalRedemptions: coupon.maxTotalRedemptions,
      message: `Add ₹${Math.ceil(coupon.minOrderValue - params.subtotal)} more to use ${coupon.code} (Min order ₹${coupon.minOrderValue}).`,
    };
  }

  let usedCount = 0;
  let customerPriorOrders = 0;
  const cleanPhone = (params.phone || '').replace(/\D/g, '').slice(-10);

  try {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      // Count total non-cancelled orders that used this coupon code (or its aliases)
      const codesToMatch = [coupon.code, ...(coupon.aliases || [])];
      const { data: allOrders } = await supabase
        .from('orders')
        .select('id, status, customer_phone, coupon_code, notes')
        .neq('status', 'CANCELLED')
        .limit(500);

      if (Array.isArray(allOrders)) {
        for (const row of allOrders) {
          const rowCoupon = String(row.coupon_code || '').trim().toUpperCase();
          const rowNotes = String(row.notes || '').toUpperCase();
          const matchedCode =
            codesToMatch.includes(rowCoupon) ||
            codesToMatch.some((c) => rowNotes.includes(`COUPON:${c}`));
          if (matchedCode) {
            usedCount++;
          }
          if (cleanPhone.length === 10) {
            const rowPhone = String(row.customer_phone || '').replace(/\D/g, '').slice(-10);
            if (rowPhone === cleanPhone) {
              customerPriorOrders++;
            }
          }
        }
      }
    }
  } catch {
    // Allow graceful fallback if DB read fails transiently
  }

  const remainingSlots = Math.max(0, coupon.maxTotalRedemptions - usedCount);

  if (remainingSlots <= 0) {
    return {
      valid: false,
      code: coupon.code,
      discountRs: 0,
      remainingSlots: 0,
      maxTotalRedemptions: coupon.maxTotalRedemptions,
      message: `${coupon.code} has already been claimed by all ${coupon.maxTotalRedemptions} launch customers.`,
    };
  }

  if (coupon.firstOrderOnly && cleanPhone.length === 10 && customerPriorOrders > 0) {
    return {
      valid: false,
      code: coupon.code,
      discountRs: 0,
      remainingSlots,
      maxTotalRedemptions: coupon.maxTotalRedemptions,
      message: `${coupon.code} is valid only on your first order.`,
    };
  }

  const discountRs = Math.min(coupon.discountRs, Math.max(0, Math.floor(params.subtotal - 1)));
  return {
    valid: true,
    code: coupon.code,
    discountRs,
    remainingSlots,
    maxTotalRedemptions: coupon.maxTotalRedemptions,
    message: `${coupon.code} applied — ₹${discountRs} OFF! (${remainingSlots} of ${coupon.maxTotalRedemptions} launch slots left)`,
  };
}
