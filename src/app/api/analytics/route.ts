import { NextRequest, NextResponse } from 'next/server';
import { getAnalyticsSummary, recordAnalyticsEvent } from '@/lib/analyticsStore';
import {
  checkMemoryRateLimit,
  getTrustedClientIp,
  verifyAdminSessionStrict,
  verifySameOrigin,
} from '@/lib/serverSecurity';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

const VALID_PLATFORMS = new Set(['android', 'ios', 'desktop', 'unknown']);

/**
 * GET /api/analytics
 * Strictly admin-authenticated endpoint returning live active users,
 * today/month/year visitors, and total/today/month/year PWA app downloads.
 */
export async function GET(request: NextRequest) {
  const session = await verifyAdminSessionStrict(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const summary = await getAnalyticsSummary();
  return NextResponse.json(
    { success: true, analytics: summary },
    { headers: NO_STORE_HEADERS }
  );
}

/**
 * POST /api/analytics
 * Records anonymous storefront/PWA heartbeats and app install events.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const ip = getTrustedClientIp(request);
  const rl = checkMemoryRateLimit(`analytics_ip:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = (await request.json()) as {
      deviceId?: unknown;
      event?: unknown;
      isStandalone?: unknown;
      platform?: unknown;
    };

    const deviceId =
      typeof body?.deviceId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(body.deviceId)
        ? body.deviceId
        : '';
    if (!deviceId) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const event = body?.event === 'install' ? 'install' : 'heartbeat';
    const isStandalone = Boolean(body?.isStandalone);
    const platform =
      typeof body?.platform === 'string' && VALID_PLATFORMS.has(body.platform)
        ? body.platform
        : 'unknown';

    await recordAnalyticsEvent({ deviceId, event, isStandalone, platform });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
