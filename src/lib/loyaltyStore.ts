import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getSupabaseAdminClient, normalizeIndianPhone, sanitizeText } from '@/lib/serverSecurity';

const LOYALTY_ROW_ID = 'app_loyalty_v1';
export const COINS_PER_RUPEE = 100; // 100 Coins = ₹1
export const MAX_REVIEW_COINS = 500; // Up to 500 Coins (₹5) per verified review
export const MAX_COIN_DISCOUNT_PCT = 0.2; // Max 20% of subtotal via coins
export const FREE_DELIVERY_EVERY_N_ORDERS = 5; // Every 5th order = FREE delivery
export const VIP_COUPON_EVERY_N_ORDERS = 10; // Every 10th order = VIP Scratch Card up to ₹100
export const VIP_COUPON_MIN_ORDER = 149;

export type ScratchCardType = 'REVIEW_COINS' | 'VIP_COUPON';

export interface ScratchCardRecord {
  id: string;
  type: ScratchCardType;
  title: string;
  subtitle: string;
  scratched: boolean;
  rewardCoins?: number;
  couponCode?: string;
  couponAmount?: number;
  sourceKey: string;
  createdAt: string;
  scratchedAt?: string;
}

export interface LoyaltyCouponRecord {
  code: string;
  amount: number;
  minOrderValue: number;
  used: boolean;
  usedOrderId?: string;
  createdAt: string;
  usedAt?: string;
}

interface CustomerLoyaltyRecord {
  phone: string;
  coinsBalance: number;
  totalCoinsEarned: number;
  vipMilestonesGranted: number;
  scratchCards: ScratchCardRecord[];
  coupons: LoyaltyCouponRecord[];
  updatedAt: string;
}

interface StoredLoyaltyState {
  customers: Record<string, CustomerLoyaltyRecord>;
  updatedAt: string;
}

export interface CustomerLoyaltySummary {
  phone: string;
  coinsBalance: number;
  coinsValueRs: number;
  completedOrdersCount: number;
  isNextOrderFreeDelivery: boolean;
  ordersUntilFreeDelivery: number;
  ordersUntilVipScratch: number;
  unscratchedCards: ScratchCardRecord[];
  activeCoupons: LoyaltyCouponRecord[];
}

function getLocalLoyaltyPath(): string {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    return path.join(os.tmpdir(), 'ayurswift_loyalty_v1.json');
  }
  return path.join(process.cwd(), '.loyalty_v1.json');
}

export function normalizeLoyaltyPhone(raw: string): string {
  const digits = (normalizeIndianPhone(raw || '') || raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length >= 10) return digits.slice(-10);
  return '';
}

/**
 * Weighted random coin reward for Verified Buyer reviews (up to 500 coins = ₹5).
 * 65%: 150–300 coins | 25%: 301–420 coins | 10%: 421–500 coins
 */
export function rollReviewRewardCoins(): number {
  const bucket = crypto.randomInt(1, 101);
  if (bucket <= 65) return crypto.randomInt(150, 301);
  if (bucket <= 90) return crypto.randomInt(301, 421);
  return crypto.randomInt(421, MAX_REVIEW_COINS + 1);
}

/**
 * Weighted random VIP coupon amount for every 10th order (up to ₹100).
 * Profit-safe distribution:
 * 70%: ₹40–₹50 | 20%: ₹51–₹70 | 8%: ₹71–₹85 | 2%: ₹86–₹100
 */
export function rollVipCouponAmount(): number {
  const bucket = crypto.randomInt(1, 101);
  if (bucket <= 70) return crypto.randomInt(40, 51);
  if (bucket <= 90) return crypto.randomInt(51, 71);
  if (bucket <= 98) return crypto.randomInt(71, 86);
  return crypto.randomInt(86, 101);
}

function generateVipCouponCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `AYURVIP-${suffix}`;
}

export function computeLoyaltyMilestones(completedOrdersCount: number) {
  const safeCount = Math.max(0, Math.floor(completedOrdersCount));
  const nextOrderNumber = safeCount + 1;
  const isNextOrderFreeDelivery = nextOrderNumber % FREE_DELIVERY_EVERY_N_ORDERS === 0;
  const mod5 = safeCount % FREE_DELIVERY_EVERY_N_ORDERS;
  const ordersUntilFreeDelivery = isNextOrderFreeDelivery
    ? 0
    : FREE_DELIVERY_EVERY_N_ORDERS - 1 - mod5;
  const mod10 = safeCount % VIP_COUPON_EVERY_N_ORDERS;
  const ordersUntilVipScratch = VIP_COUPON_EVERY_N_ORDERS - mod10;
  return {
    isNextOrderFreeDelivery,
    ordersUntilFreeDelivery,
    ordersUntilVipScratch,
  };
}

export function computeRedeemableCoinDiscount(params: {
  coinsBalance: number;
  subtotal: number;
}): { coinsToUse: number; discountRs: number } {
  const { coinsBalance, subtotal } = params;
  if (coinsBalance < COINS_PER_RUPEE || subtotal < VIP_COUPON_MIN_ORDER) {
    return { coinsToUse: 0, discountRs: 0 };
  }
  const maxRsFromCoins = Math.floor(coinsBalance / COINS_PER_RUPEE);
  const maxRsByCap = Math.max(1, Math.floor(subtotal * MAX_COIN_DISCOUNT_PCT));
  const discountRs = Math.min(maxRsFromCoins, maxRsByCap);
  return {
    coinsToUse: discountRs * COINS_PER_RUPEE,
    discountRs,
  };
}

async function readLoyaltyState(): Promise<StoredLoyaltyState> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', LOYALTY_ROW_ID)
        .maybeSingle();
      if (!error && data && data.config && typeof data.config === 'object') {
        const cfg = data.config as Partial<StoredLoyaltyState>;
        return {
          customers: cfg.customers && typeof cfg.customers === 'object' ? cfg.customers : {},
          updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : '',
        };
      }
    } catch {
      // Fallback to local file
    }
  }
  try {
    const p = getLocalLoyaltyPath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Partial<StoredLoyaltyState>;
      return {
        customers: parsed.customers && typeof parsed.customers === 'object' ? parsed.customers : {},
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
  } catch {}
  return { customers: {}, updatedAt: '' };
}

async function writeLoyaltyState(state: StoredLoyaltyState): Promise<void> {
  state.updatedAt = new Date().toISOString();
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase
        .from('store_settings')
        .upsert(
          { id: LOYALTY_ROW_ID, config: state, updated_at: state.updatedAt },
          { onConflict: 'id' }
        );
      return;
    } catch {
      // Fallback to local file
    }
  }
  try {
    fs.writeFileSync(getLocalLoyaltyPath(), JSON.stringify(state), 'utf-8');
  } catch {}
}

function getOrInitCustomer(state: StoredLoyaltyState, phone10: string): CustomerLoyaltyRecord {
  if (!state.customers[phone10]) {
    state.customers[phone10] = {
      phone: phone10,
      coinsBalance: 0,
      totalCoinsEarned: 0,
      vipMilestonesGranted: 0,
      scratchCards: [],
      coupons: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return state.customers[phone10];
}

export async function countCustomerCompletedOrders(phone10: string): Promise<number> {
  if (!phone10 || phone10.length !== 10) return 0;
  const supabase = getSupabaseAdminClient();
  if (!supabase) return 0;
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('id, customer_phone, order_status, payment_status')
      .neq('order_status', 'CANCELLED')
      .limit(2000);
    if (error || !Array.isArray(data)) return 0;
    let count = 0;
    for (const row of data) {
      const p = normalizeLoyaltyPhone(String(row.customer_phone || ''));
      if (p !== phone10) continue;
      const st = String(row.order_status || '');
      const pay = String(row.payment_status || '');
      if (st === 'DELIVERED' || pay === 'VERIFIED') {
        count += 1;
      }
    }
    return count;
  } catch {
    return 0;
  }
}

export async function getCustomerLoyaltySummary(rawPhone: string): Promise<CustomerLoyaltySummary | null> {
  const phone10 = normalizeLoyaltyPhone(rawPhone);
  if (!phone10) return null;

  const [state, completedOrdersCount] = await Promise.all([
    readLoyaltyState(),
    countCustomerCompletedOrders(phone10),
  ]);

  const customer = getOrInitCustomer(state, phone10);
  const earnedVipMilestones = Math.floor(completedOrdersCount / VIP_COUPON_EVERY_N_ORDERS);
  let dirty = false;

  while (customer.vipMilestonesGranted < earnedVipMilestones) {
    customer.vipMilestonesGranted += 1;
    const milestoneNum = customer.vipMilestonesGranted * VIP_COUPON_EVERY_N_ORDERS;
    const sourceKey = `vip:${milestoneNum}`;
    if (!customer.scratchCards.some((c) => c.sourceKey === sourceKey)) {
      const amount = rollVipCouponAmount();
      const code = generateVipCouponCode();
      customer.scratchCards.unshift({
        id: `sc_${crypto.randomBytes(6).toString('hex')}`,
        type: 'VIP_COUPON',
        title: `${milestoneNum}th Order VIP Gift`,
        subtitle: 'Scratch to reveal up to ₹100 OFF coupon!',
        scratched: false,
        couponCode: code,
        couponAmount: amount,
        sourceKey,
        createdAt: new Date().toISOString(),
      });
      dirty = true;
    }
  }

  if (dirty) {
    customer.updatedAt = new Date().toISOString();
    await writeLoyaltyState(state);
  }

  const milestones = computeLoyaltyMilestones(completedOrdersCount);
  return {
    phone: phone10,
    coinsBalance: customer.coinsBalance,
    coinsValueRs: Math.floor(customer.coinsBalance / COINS_PER_RUPEE),
    completedOrdersCount,
    ...milestones,
    unscratchedCards: customer.scratchCards.filter((c) => !c.scratched).slice(0, 10),
    activeCoupons: customer.coupons.filter((c) => !c.used).slice(0, 10),
  };
}

export async function grantReviewScratchCard(params: {
  phone: string;
  orderId: string;
  productId: string;
  productName: string;
}): Promise<ScratchCardRecord | null> {
  const phone10 = normalizeLoyaltyPhone(params.phone);
  if (!phone10) return null;

  const state = await readLoyaltyState();
  const customer = getOrInitCustomer(state, phone10);
  const sourceKey = `review:${params.orderId}:${params.productId}`;

  const existing = customer.scratchCards.find((c) => c.sourceKey === sourceKey);
  if (existing) return existing;

  const rewardCoins = rollReviewRewardCoins();
  const card: ScratchCardRecord = {
    id: `sc_${crypto.randomBytes(6).toString('hex')}`,
    type: 'REVIEW_COINS',
    title: 'Verified Review Reward',
    subtitle: `Thanks for reviewing ${sanitizeText(params.productName, 40)}!`,
    scratched: false,
    rewardCoins,
    sourceKey,
    createdAt: new Date().toISOString(),
  };

  customer.scratchCards.unshift(card);
  customer.scratchCards = customer.scratchCards.slice(0, 50);
  customer.updatedAt = new Date().toISOString();
  await writeLoyaltyState(state);
  return card;
}

export async function scratchRewardCard(params: {
  phone: string;
  cardId: string;
}): Promise<{ card: ScratchCardRecord; coinsBalance: number } | null> {
  const phone10 = normalizeLoyaltyPhone(params.phone);
  if (!phone10 || !params.cardId) return null;

  const state = await readLoyaltyState();
  const customer = getOrInitCustomer(state, phone10);
  const card = customer.scratchCards.find((c) => c.id === params.cardId);
  if (!card) return null;

  if (!card.scratched) {
    card.scratched = true;
    card.scratchedAt = new Date().toISOString();
    if (card.type === 'REVIEW_COINS' && card.rewardCoins && card.rewardCoins > 0) {
      customer.coinsBalance += card.rewardCoins;
      customer.totalCoinsEarned += card.rewardCoins;
    } else if (card.type === 'VIP_COUPON' && card.couponCode && card.couponAmount) {
      if (!customer.coupons.some((cp) => cp.code === card.couponCode)) {
        customer.coupons.unshift({
          code: card.couponCode,
          amount: card.couponAmount,
          minOrderValue: VIP_COUPON_MIN_ORDER,
          used: false,
          createdAt: new Date().toISOString(),
        });
      }
    }
    customer.updatedAt = new Date().toISOString();
    await writeLoyaltyState(state);
  }

  return { card, coinsBalance: customer.coinsBalance };
}

export async function evaluateCheckoutRewards(params: {
  phone: string;
  subtotal: number;
  baseDeliveryFee: number;
  useCoins?: boolean;
  couponCode?: string;
}): Promise<{
  freeDeliveryApplied: boolean;
  effectiveDeliveryFee: number;
  coinsUsed: number;
  coinDiscountRs: number;
  couponCodeApplied: string | null;
  couponDiscountRs: number;
}> {
  const phone10 = normalizeLoyaltyPhone(params.phone);
  if (!phone10) {
    return {
      freeDeliveryApplied: false,
      effectiveDeliveryFee: params.baseDeliveryFee,
      coinsUsed: 0,
      coinDiscountRs: 0,
      couponCodeApplied: null,
      couponDiscountRs: 0,
    };
  }

  const [state, completedOrdersCount] = await Promise.all([
    readLoyaltyState(),
    countCustomerCompletedOrders(phone10),
  ]);
  const customer = getOrInitCustomer(state, phone10);
  const { isNextOrderFreeDelivery } = computeLoyaltyMilestones(completedOrdersCount);

  const freeDeliveryApplied = isNextOrderFreeDelivery && params.baseDeliveryFee > 0;
  const effectiveDeliveryFee = freeDeliveryApplied ? 0 : params.baseDeliveryFee;

  let couponCodeApplied: string | null = null;
  let couponDiscountRs = 0;
  const cleanCode = sanitizeText(params.couponCode || '', 24).toUpperCase();
  if (cleanCode) {
    const matched = customer.coupons.find(
      (c) => !c.used && c.code.toUpperCase() === cleanCode && params.subtotal >= c.minOrderValue
    );
    if (matched) {
      couponCodeApplied = matched.code;
      couponDiscountRs = Math.min(matched.amount, Math.max(0, params.subtotal - 1));
    }
  }

  let coinsUsed = 0;
  let coinDiscountRs = 0;
  if (params.useCoins) {
    const remainingSubtotal = Math.max(0, params.subtotal - couponDiscountRs);
    const calc = computeRedeemableCoinDiscount({
      coinsBalance: customer.coinsBalance,
      subtotal: remainingSubtotal,
    });
    coinsUsed = calc.coinsToUse;
    coinDiscountRs = calc.discountRs;
  }

  return {
    freeDeliveryApplied,
    effectiveDeliveryFee,
    coinsUsed,
    coinDiscountRs,
    couponCodeApplied,
    couponDiscountRs,
  };
}

export async function consumeCheckoutRewards(params: {
  phone: string;
  orderId: string;
  coinsUsed: number;
  couponCodeApplied: string | null;
}): Promise<void> {
  const phone10 = normalizeLoyaltyPhone(params.phone);
  if (!phone10 || (params.coinsUsed <= 0 && !params.couponCodeApplied)) return;

  const state = await readLoyaltyState();
  const customer = getOrInitCustomer(state, phone10);

  if (params.coinsUsed > 0) {
    customer.coinsBalance = Math.max(0, customer.coinsBalance - params.coinsUsed);
  }
  if (params.couponCodeApplied) {
    const cp = customer.coupons.find(
      (c) => !c.used && c.code.toUpperCase() === params.couponCodeApplied!.toUpperCase()
    );
    if (cp) {
      cp.used = true;
      cp.usedOrderId = params.orderId;
      cp.usedAt = new Date().toISOString();
    }
  }
  customer.updatedAt = new Date().toISOString();
  await writeLoyaltyState(state);
}
