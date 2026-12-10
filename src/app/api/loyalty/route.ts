import { NextRequest, NextResponse } from 'next/server';
import {
  getCustomerLoyaltySummary,
  normalizeLoyaltyPhone,
  scratchRewardCard,
} from '@/lib/loyaltyStore';
import {
  checkMemoryRateLimit,
  getTrustedClientIp,
  verifySameOrigin,
} from '@/lib/serverSecurity';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const phone10 = normalizeLoyaltyPhone(searchParams.get('phone') || '');
  if (!phone10) {
    return NextResponse.json(
      { success: false, error: 'Valid 10-digit mobile number required.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const summary = await getCustomerLoyaltySummary(phone10);
  if (!summary) {
    return NextResponse.json({ success: false, error: 'Could not load rewards.' }, { status: 500, headers: NO_STORE_HEADERS });
  }
  return NextResponse.json({ success: true, loyalty: summary }, { headers: NO_STORE_HEADERS });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ success: false, error: 'Invalid origin' }, { status: 403, headers: NO_STORE_HEADERS });
  }
  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`loyalty_scratch:${ip}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429, headers: NO_STORE_HEADERS });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      phone?: string;
      cardId?: string;
    };
    if (body.action !== 'scratch' || !body.phone || !body.cardId) {
      return NextResponse.json({ success: false, error: 'Invalid scratch request' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const result = await scratchRewardCard({
      phone: body.phone,
      cardId: body.cardId,
    });
    if (!result) {
      return NextResponse.json({ success: false, error: 'Scratch card not found' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(
      { success: true, card: result.card, coinsBalance: result.coinsBalance },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json({ success: false, error: 'Could not scratch card' }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
