import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'ayur_device_session';
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
const MAX_TRACKED_ORDER_IDS = 20;

export interface CustomerDeviceSession {
  phone: string;
  orderIds: string[];
  iat: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'ayurswift-dev-fallback-secret-change-in-prod';
  return secret;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCustomerDeviceSession(
  request: NextRequest
): CustomerDeviceSession | null {
  try {
    const raw = request.cookies.get(COOKIE_NAME)?.value;
    if (!raw || !raw.includes('.')) return null;
    const [encoded, sig] = raw.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = signPayload(encoded);
    if (!safeEqual(sig, expectedSig)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as CustomerDeviceSession;

    if (!parsed || typeof parsed.phone !== 'string' || !Array.isArray(parsed.orderIds)) {
      return null;
    }
    if (Date.now() - Number(parsed.iat || 0) > MAX_AGE_SECONDS * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function issueCustomerDeviceCookie(
  request: NextRequest,
  response: NextResponse,
  phone: string,
  orderId: string
): void {
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  if (cleanPhone.length < 10) return;

  const existing = verifyCustomerDeviceSession(request);
  const mergedOrderIds = Array.from(
    new Set([
      orderId,
      ...(existing && existing.phone === cleanPhone ? existing.orderIds : []),
    ])
  ).slice(0, MAX_TRACKED_ORDER_IDS);

  const payload: CustomerDeviceSession = {
    phone: cleanPhone,
    orderIds: mergedOrderIds,
    iat: Date.now(),
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);

  response.cookies.set({
    name: COOKIE_NAME,
    value: `${encoded}.${sig}`,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  });
}

export function clearCustomerDeviceCookie(response: NextResponse): void {
  response.cookies.set({
    name: COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
}
