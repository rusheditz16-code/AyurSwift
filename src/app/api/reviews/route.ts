import { NextRequest, NextResponse } from 'next/server';
import {
  deleteReviewById,
  getAllReviewsForAdmin,
  getApprovedProductReviews,
  getApprovedReviewSummaries,
  moderateReview,
  submitProductReview,
  type ReviewStatus,
} from '@/lib/reviewsStore';
import {
  checkMemoryRateLimit,
  getTrustedClientIp,
  isRequestBodyTooLarge,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';

const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=120',
};
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const isAdmin = searchParams.get('admin') === '1';
  if (isAdmin) {
    const auth = await verifyAdminSessionStrict(request);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
    }
    const reviews = await getAllReviewsForAdmin();
    return NextResponse.json({ success: true, reviews }, { headers: NO_STORE_HEADERS });
  }

  const summaryOnly = searchParams.get('summary') === '1';
  if (summaryOnly) {
    const summaries = await getApprovedReviewSummaries();
    return NextResponse.json({ success: true, summaries }, { headers: PUBLIC_CACHE_HEADERS });
  }

  const productId = (searchParams.get('productId') || '').trim();
  if (!productId) {
    const summaries = await getApprovedReviewSummaries();
    return NextResponse.json({ success: true, summaries }, { headers: PUBLIC_CACHE_HEADERS });
  }

  const reviews = await getApprovedProductReviews(productId);
  return NextResponse.json({ success: true, reviews }, { headers: PUBLIC_CACHE_HEADERS });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403, headers: NO_STORE_HEADERS });
  }
  if (isRequestBodyTooLarge(request, 16_000)) {
    return NextResponse.json({ success: false, error: 'Payload too large' }, { status: 413, headers: NO_STORE_HEADERS });
  }
  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`review_submit:${ip}`, 8, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many reviews submitted. Please try again later.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as {
      productId?: string;
      productName?: string;
      customerName?: string;
      customerPhone?: string;
      city?: string;
      rating?: number;
      tags?: string[];
      comment?: string;
    };

    if (!body.productId || !body.customerName?.trim() || !body.comment?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please enter your name, rating, and a short review.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await submitProductReview({
      productId: body.productId,
      productName: body.productName || 'AyurSwift Remedy',
      customerName: body.customerName,
      customerPhone: body.customerPhone || '',
      city: body.city,
      rating: Number(body.rating || 5),
      tags: Array.isArray(body.tags) ? body.tags : [],
      comment: body.comment,
    });

    return NextResponse.json(
      {
        success: true,
        review: result.review,
        scratchCard: result.scratchCard,
      },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Could not submit review right now.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verifyAdminSessionStrict(request);
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }
  try {
    const body = (await request.json()) as {
      id?: string;
      status?: ReviewStatus;
      adminReply?: string;
    };
    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Review id required' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const updated = await moderateReview({
      id: body.id,
      status: body.status,
      adminReply: body.adminReply,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Review not found' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ success: true, review: updated }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to update review' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminSessionStrict(request);
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ success: false, error: 'Review id required' }, { status: 400, headers: NO_STORE_HEADERS });
  }
  const ok = await deleteReviewById(id);
  return NextResponse.json({ success: ok }, { headers: NO_STORE_HEADERS });
}
