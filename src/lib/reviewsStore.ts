import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getSupabaseAdminClient, sanitizeText } from '@/lib/serverSecurity';
import {
  grantReviewScratchCard,
  normalizeLoyaltyPhone,
  type ScratchCardRecord,
} from '@/lib/loyaltyStore';

const REVIEWS_ROW_ID = 'app_reviews_v1';

export type ReviewStatus = 'APPROVED' | 'PENDING' | 'HIDDEN';

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  customerName: string;
  customerPhoneMasked: string;
  city: string;
  rating: number;
  tags: string[];
  comment: string;
  verifiedBuyer: boolean;
  orderId?: string;
  status: ReviewStatus;
  adminReply?: string;
  createdAt: string;
}

export interface ProductReviewSummary {
  avg: number;
  count: number;
}

interface StoredReviewsState {
  reviews: ProductReview[];
  updatedAt: string;
}

export const ALLOWED_REVIEW_TAGS = [
  'Fast Delivery',
  'Genuine Pack',
  'Effective Relief',
  'Great Value',
  'Good Packaging',
] as const;

function getLocalReviewsPath(): string {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    return path.join(os.tmpdir(), 'ayurswift_reviews_v1.json');
  }
  return path.join(process.cwd(), '.reviews_v1.json');
}

function maskPhone(phone10: string): string {
  if (phone10.length !== 10) return '••••••••••';
  return `${phone10.slice(0, 2)}••••••${phone10.slice(-2)}`;
}

async function readReviewsState(): Promise<StoredReviewsState> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('config')
        .eq('id', REVIEWS_ROW_ID)
        .maybeSingle();
      if (!error && data && data.config && typeof data.config === 'object') {
        const cfg = data.config as Partial<StoredReviewsState>;
        return {
          reviews: Array.isArray(cfg.reviews) ? cfg.reviews : [],
          updatedAt: typeof cfg.updatedAt === 'string' ? cfg.updatedAt : '',
        };
      }
    } catch {
      // Fallback to local
    }
  }
  try {
    const p = getLocalReviewsPath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Partial<StoredReviewsState>;
      return {
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
  } catch {}
  return { reviews: [], updatedAt: '' };
}

async function writeReviewsState(state: StoredReviewsState): Promise<void> {
  state.updatedAt = new Date().toISOString();
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase
        .from('store_settings')
        .upsert(
          { id: REVIEWS_ROW_ID, config: state, updated_at: state.updatedAt },
          { onConflict: 'id' }
        );
      return;
    } catch {
      // Fallback to local
    }
  }
  try {
    fs.writeFileSync(getLocalReviewsPath(), JSON.stringify(state), 'utf-8');
  } catch {}
}

async function findVerifiedOrderForProduct(
  phone10: string,
  productId: string
): Promise<{ orderId: string; city: string } | null> {
  if (!phone10 || phone10.length !== 10 || !productId) return null;
  const supabase = getSupabaseAdminClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('id, customer_phone, city, items, order_status, payment_status')
      .neq('order_status', 'CANCELLED')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (error || !Array.isArray(data)) return null;

    for (const row of data) {
      const p = normalizeLoyaltyPhone(String(row.customer_phone || ''));
      if (p !== phone10) continue;
      const st = String(row.order_status || '');
      const pay = String(row.payment_status || '');
      if (st !== 'DELIVERED' && pay !== 'VERIFIED') continue;
      const items = Array.isArray(row.items) ? (row.items as Array<{ productId?: string }>) : [];
      if (items.some((i) => i && i.productId === productId)) {
        return {
          orderId: String(row.id || ''),
          city: sanitizeText(String(row.city || 'Bhavnagar'), 40) || 'Bhavnagar',
        };
      }
    }
  } catch {}
  return null;
}

export async function getApprovedReviewSummaries(): Promise<Record<string, ProductReviewSummary>> {
  const state = await readReviewsState();
  const totals: Record<string, { sum: number; count: number }> = {};
  for (const r of state.reviews) {
    if (r.status !== 'APPROVED') continue;
    if (!totals[r.productId]) totals[r.productId] = { sum: 0, count: 0 };
    totals[r.productId].sum += r.rating;
    totals[r.productId].count += 1;
  }
  const out: Record<string, ProductReviewSummary> = {};
  for (const [pid, t] of Object.entries(totals)) {
    out[pid] = {
      avg: Math.round((t.sum / t.count) * 10) / 10,
      count: t.count,
    };
  }
  return out;
}

export async function getApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  const state = await readReviewsState();
  return state.reviews
    .filter((r) => r.productId === productId && r.status === 'APPROVED')
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
    .slice(0, 50);
}

export async function getAllReviewsForAdmin(): Promise<ProductReview[]> {
  const state = await readReviewsState();
  return [...state.reviews].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
}

export async function submitProductReview(params: {
  productId: string;
  productName: string;
  customerName: string;
  customerPhone: string;
  city?: string;
  rating: number;
  tags?: string[];
  comment: string;
}): Promise<{ review: ProductReview; scratchCard: ScratchCardRecord | null }> {
  const phone10 = normalizeLoyaltyPhone(params.customerPhone);
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));
  const cleanName = sanitizeText(params.customerName, 50) || 'AyurSwift Customer';
  const cleanComment = sanitizeText(params.comment, 400);
  const cleanProductId = sanitizeText(params.productId, 80);
  const cleanProductName = sanitizeText(params.productName, 100);
  const allowedSet = new Set<string>(ALLOWED_REVIEW_TAGS);
  const cleanTags = Array.isArray(params.tags)
    ? params.tags.filter((t) => allowedSet.has(t)).slice(0, 3)
    : [];

  const verifiedOrder = await findVerifiedOrderForProduct(phone10, cleanProductId);
  const verifiedBuyer = Boolean(verifiedOrder);

  const review: ProductReview = {
    id: `rev_${crypto.randomBytes(6).toString('hex')}`,
    productId: cleanProductId,
    productName: cleanProductName,
    customerName: cleanName,
    customerPhoneMasked: maskPhone(phone10),
    city: verifiedOrder?.city || sanitizeText(params.city || 'Bhavnagar', 40) || 'Bhavnagar',
    rating: cleanRating,
    tags: cleanTags,
    comment: cleanComment,
    verifiedBuyer,
    orderId: verifiedOrder?.orderId,
    status: verifiedBuyer ? 'APPROVED' : 'PENDING',
    createdAt: new Date().toISOString(),
  };

  const state = await readReviewsState();
  state.reviews.unshift(review);
  state.reviews = state.reviews.slice(0, 500);
  await writeReviewsState(state);

  let scratchCard: ScratchCardRecord | null = null;
  if (verifiedBuyer && verifiedOrder) {
    scratchCard = await grantReviewScratchCard({
      phone: phone10,
      orderId: verifiedOrder.orderId,
      productId: cleanProductId,
      productName: cleanProductName,
    });
  }

  return { review, scratchCard };
}

export async function moderateReview(params: {
  id: string;
  status?: ReviewStatus;
  adminReply?: string;
}): Promise<ProductReview | null> {
  const state = await readReviewsState();
  const rev = state.reviews.find((r) => r.id === params.id);
  if (!rev) return null;
  if (params.status && (params.status === 'APPROVED' || params.status === 'PENDING' || params.status === 'HIDDEN')) {
    rev.status = params.status;
  }
  if (params.adminReply !== undefined) {
    const cleanReply = sanitizeText(params.adminReply, 300);
    rev.adminReply = cleanReply || undefined;
  }
  await writeReviewsState(state);
  return rev;
}

export async function deleteReviewById(id: string): Promise<boolean> {
  const state = await readReviewsState();
  const before = state.reviews.length;
  state.reviews = state.reviews.filter((r) => r.id !== id);
  if (state.reviews.length === before) return false;
  await writeReviewsState(state);
  return true;
}
