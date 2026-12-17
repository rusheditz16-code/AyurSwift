import { NextRequest, NextResponse } from 'next/server';
import { evaluatePromoCoupon, PROMO_COUPONS } from '@/lib/promoCoupons';

export async function GET(request: NextRequest) {
  const code = (request.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
  const subtotal = Number(request.nextUrl.searchParams.get('subtotal') || '0');
  const phone = (request.nextUrl.searchParams.get('phone') || '').trim();

  if (!code) {
    // Return active public promo summary
    const primary = PROMO_COUPONS[0];
    if (!primary) {
      return NextResponse.json({ promos: [] });
    }
    const status = await evaluatePromoCoupon({
      code: primary.code,
      subtotal: Math.max(subtotal, primary.minOrderValue),
      phone,
    });
    return NextResponse.json({
      promos: [
        {
          code: primary.code,
          discountRs: primary.discountRs,
          minOrderValue: primary.minOrderValue,
          remainingSlots: status.remainingSlots,
          maxTotalRedemptions: primary.maxTotalRedemptions,
          label: primary.label,
        },
      ],
    });
  }

  const result = await evaluatePromoCoupon({
    code,
    subtotal: Number.isFinite(subtotal) ? subtotal : 0,
    phone,
  });

  return NextResponse.json(result);
}
