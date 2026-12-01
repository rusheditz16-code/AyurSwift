import { NextRequest, NextResponse } from 'next/server';
import {
  checkMemoryRateLimit,
  getSupabaseAdminClient,
  getTrustedClientIp,
  isRequestBodyTooLarge,
  verifySameOrigin,
} from '@/lib/serverSecurity';
import {
  buildOrderPushPayload,
  isWebPushConfigured,
  removePushSubscription,
  sanitizeOrderIdList,
  sendPushNotificationToDevice,
  upsertPushSubscription,
  validatePushSubscription,
} from '@/lib/webPushServer';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/**
 * POST /api/push/subscribe
 * Stores or links a customer's Web Push subscription to their Order ID(s).
 * Protected by Same-Origin check, strict schema validation, DB order verification, and IP rate limit.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`push_sub_post:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many alert requests. Please try again in a minute.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  if (isRequestBodyTooLarge(request, 8 * 1024)) {
    return NextResponse.json(
      { success: false, error: 'Subscription payload too large.' },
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
      orderIds?: unknown;
      alertMode?: 'WELCOME' | 'PLACED' | 'NONE';
    };

    const validSub = validatePushSubscription(body?.subscription);
    if (!validSub) {
      return NextResponse.json(
        { success: false, error: 'Invalid browser push subscription.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const requestedIds = sanitizeOrderIdList(body?.orderIds);
    const { saved, linkedOrderIds } = await upsertPushSubscription(validSub, requestedIds);

    if (!saved) {
      return NextResponse.json(
        { success: false, error: 'Unable to save alert subscription right now.' },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Send instant confirmation push when user opts in or places a new order with alerts already active
    const alertMode = body?.alertMode || 'NONE';
    if (alertMode !== 'NONE' && linkedOrderIds.length > 0) {
      const targetId = linkedOrderIds[0];
      let orderInfo: {
        id: string;
        orderStatus: 'NEW' | 'PACKED' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
        paymentStatus: 'PENDING' | 'VERIFIED';
        totalAmount: number;
        deliveryType: 'RAPIDO_CITY' | 'COURIER_OUTSIDE';
        deliverySlot?: string;
      } = {
        id: targetId,
        orderStatus: 'NEW',
        paymentStatus: 'PENDING',
        totalAmount: 0,
        deliveryType: 'RAPIDO_CITY',
      };

      const supabase = getSupabaseAdminClient();
      if (supabase) {
        const { data: ordRow } = await supabase
          .from('orders')
          .select('id, order_status, payment_status, total_amount, delivery_type, delivery_slot')
          .eq('id', targetId)
          .maybeSingle();
        if (ordRow) {
          orderInfo = {
            id: String(ordRow.id),
            orderStatus: (ordRow.order_status as typeof orderInfo.orderStatus) || 'NEW',
            paymentStatus: (ordRow.payment_status as typeof orderInfo.paymentStatus) || 'PENDING',
            totalAmount: Number(ordRow.total_amount || 0),
            deliveryType: (ordRow.delivery_type as typeof orderInfo.deliveryType) || 'RAPIDO_CITY',
            deliverySlot: typeof ordRow.delivery_slot === 'string' ? ordRow.delivery_slot : undefined,
          };
        }
      }

      const stage = alertMode === 'WELCOME' ? 'SUBSCRIBED' : 'PLACED';
      await sendPushNotificationToDevice(validSub, buildOrderPushPayload(orderInfo, stage));
    }

    return NextResponse.json(
      { success: true, linkedOrderIds },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid push subscription request.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}

/**
 * DELETE /api/push/subscribe
 * Unsubscribes a device endpoint from AyurSwift order alerts.
 */
export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: 'Invalid request origin.' },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`push_sub_del:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests.' },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const body = (await request.json()) as { endpoint?: unknown };
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!endpoint || !endpoint.startsWith('https://') || endpoint.length > 600) {
      return NextResponse.json(
        { success: false, error: 'Valid HTTPS endpoint is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    await removePushSubscription(endpoint);
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to remove subscription.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
