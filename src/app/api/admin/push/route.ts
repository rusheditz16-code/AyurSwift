import { NextRequest, NextResponse } from 'next/server';
import {
  checkMemoryRateLimit,
  getTrustedClientIp,
  isRequestBodyTooLarge,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';
import {
  getAdminPushSubscribers,
  isWebPushConfigured,
  removeAdminPushSubscription,
  sendPushNotificationToDevice,
  upsertAdminPushSubscription,
  validatePushSubscription,
} from '@/lib/webPushServer';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/**
 * GET /api/admin/push
 * Admin-only: Returns Web Push configuration status and subscribed admin device count.
 */
export async function GET(request: NextRequest) {
  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const subs = await getAdminPushSubscribers();
  const endpointParam = (request.nextUrl.searchParams.get('endpoint') || '').trim();
  const isThisDeviceSubscribed = endpointParam
    ? subs.some((s) => s.endpoint === endpointParam)
    : false;

  return NextResponse.json(
    {
      success: true,
      configured: isWebPushConfigured(),
      subscriberCount: subs.length,
      isThisDeviceSubscribed,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/admin/push
 * Admin-only: Registers this phone/browser for instant new-order alerts, or sends a live test alert.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`admin_push_post:${ip}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many alert requests. Please wait a moment.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (isRequestBodyTooLarge(request, 8 * 1024)) {
    return NextResponse.json(
      { success: false, error: 'Payload too large.' },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Web Push VAPID keys are not configured on this server.' },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as {
      subscription?: unknown;
      action?: 'subscribe' | 'test';
    };

    const validSub = validatePushSubscription(body?.subscription);
    if (!validSub) {
      return NextResponse.json(
        { success: false, error: 'Invalid browser push subscription.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (body?.action === 'test') {
      const sendRes = await sendPushNotificationToDevice(validSub, {
        title: 'AyurSwift Mobile Alerts Active 🔔',
        body: 'Test successful! Your phone will buzz here instantly whenever a customer places an order.',
        orderId: '',
        url: '/admin',
        tag: `ayurswift-admin-test-${Date.now()}`,
      });
      return NextResponse.json(
        {
          success: sendRes.ok,
          sent: sendRes.ok,
          error: sendRes.ok ? undefined : 'Push delivery failed — try disabling & re-enabling alerts.',
        },
        { status: sendRes.ok ? 200 : 502, headers: NO_STORE_HEADERS }
      );
    }

    const { saved } = await upsertAdminPushSubscription(validSub);
    if (!saved) {
      return NextResponse.json(
        { success: false, error: 'Could not save admin notification subscription.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    await sendPushNotificationToDevice(validSub, {
      title: 'AyurSwift New-Order Alerts Enabled 🔔',
      body: 'You will get instant mobile notifications here whenever a customer places an order.',
      orderId: '',
      url: '/admin',
      tag: 'ayurswift-admin-welcome',
    });

    const subs = await getAdminPushSubscribers();
    return NextResponse.json(
      {
        success: true,
        subscriberCount: subs.length,
        isThisDeviceSubscribed: true,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid push subscription request.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * DELETE /api/admin/push
 * Admin-only: Unsubscribes this phone/browser from new-order admin alerts.
 */
export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const admin = await verifyAdminSessionStrict(request);
  if (!admin) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin sign-in required.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as { endpoint?: unknown };
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!endpoint || !endpoint.startsWith('https://') || endpoint.length > 600) {
      return NextResponse.json(
        { success: false, error: 'Invalid subscription endpoint.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    await removeAdminPushSubscription(endpoint);
    const subs = await getAdminPushSubscribers();
    return NextResponse.json(
      { success: true, subscriberCount: subs.length, isThisDeviceSubscribed: false },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to disable alerts.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
