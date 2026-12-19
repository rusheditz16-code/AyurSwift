import { NextRequest, NextResponse } from 'next/server';
import { evaluatePromoCoupon } from '@/lib/promoCoupons';
import { checkMemoryRateLimit, getTrustedClientIp } from '@/lib/serverSecurity';

export async function GET(request: NextRequest) {
  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`coupon-validate:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        valid: false,
        error: 'Too many coupon attempts. Please wait a few minutes and try again.',
      },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const code = (request.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
  const subtotal = Number(request.nextUrl.searchParams.get('subtotal') || '0');
  const phone = (request.nextUrl.searchParams.get('phone') || '').trim();

  if (!code) {
    // Keep offline-marketed promo codes private; never enumerate them publicly
    return NextResponse.json({ promos: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const result = await evaluatePromoCoupon({
    code,
    subtotal: Number.isFinite(subtotal) ? subtotal : 0,
    phone,
  });

  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
