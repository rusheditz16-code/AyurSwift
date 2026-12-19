import { NextRequest, NextResponse } from 'next/server';
import {
  clearCustomerDeviceCookie,
  verifyCustomerDeviceSession,
} from '@/lib/customerSession';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const session = verifyCustomerDeviceSession(request);
  if (!session) {
    return NextResponse.json({ verified: false }, { headers: NO_STORE });
  }
  const maskedPhone =
    session.phone.length >= 4
      ? `+91 ••••• •${session.phone.slice(-4)}`
      : '+91 ••••••••••';

  return NextResponse.json(
    {
      verified: true,
      maskedPhone,
      orderCount: session.orderIds.length,
    },
    { headers: NO_STORE }
  );
}

export async function DELETE() {
  const res = NextResponse.json({ cleared: true }, { headers: NO_STORE });
  clearCustomerDeviceCookie(res);
  return res;
}
