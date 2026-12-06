import sharp from 'sharp';

const MOCK_IMAGES_PROMISE = (async () => {
  const [square400, tall120x360, wide360x120] = await Promise.all([
    sharp({
      create: {
        width: 400,
        height: 400,
        channels: 4,
        background: { r: 236, g: 253, b: 243, alpha: 1 },
      },
    })
      .png()
      .toBuffer(),
    sharp({
      create: {
        width: 120,
        height: 360,
        channels: 4,
        background: { r: 220, g: 245, b: 230, alpha: 1 },
      },
    })
      .png()
      .toBuffer(),
    sharp({
      create: {
        width: 360,
        height: 120,
        channels: 4,
        background: { r: 220, g: 245, b: 230, alpha: 1 },
      },
    })
      .png()
      .toBuffer(),
  ]);
  return { square400, tall120x360, wide360x120 };
})();

export async function getMockImages() {
  return MOCK_IMAGES_PROMISE;
}

export const FORBIDDEN_EXTERNAL_HOST_RE =
  /(^|\.)supabase\.co$|(^|\.)ayurswift\.in$|(^|\.)vercel\.com$|(^|\.)vercel\.app$/i;

export const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function toHeaderPairs(headersObj = {}) {
  const pairs = [];
  for (const [name, value] of Object.entries(headersObj)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const v of value) pairs.push({ name, value: String(v) });
    } else {
      pairs.push({ name, value: String(value) });
    }
  }
  return pairs;
}

export function jsonResponse(status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
    body,
  };
}

export function binaryResponse(status, contentType, buffer, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=3600',
      ...extraHeaders,
    },
    bodyBuffer: Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer),
  };
}

export function createTracker() {
  return {
    requests: [],
    mutations: [],
    uninterceptedMutations: [],
    externalRequests: [],
    forbiddenExternalHosts: [],
    waUrlsOpened: [],
  };
}

export function makeDefaultOrder(reqBody, seq = 1) {
  const items = Array.isArray(reqBody?.items)
    ? reqBody.items.map((it, idx) => ({
        productId: String(it.productId || `prod-mock-${idx + 1}`),
        name: String(it.name || `Ayurvedic Remedy ${idx + 1}`),
        brand: String(it.brand || 'AyurSwift'),
        packSize: String(it.packSize || '100g'),
        quantity: Number(it.quantity || 1),
        mrp: Number(it.mrp || 250),
        unitPrice: Number(it.unitPrice || 215),
        totalPrice: Number(it.totalPrice || Number(it.unitPrice || 215) * Number(it.quantity || 1)),
      }))
    : [];
  const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0) || 215;
  const deliveryType = reqBody?.deliveryType === 'COURIER_OUTSIDE' ? 'COURIER_OUTSIDE' : 'RAPIDO_CITY';
  const deliveryFee = deliveryType === 'RAPIDO_CITY' ? (subtotal >= 399 ? 0 : 35) : 60;
  const slotLabel =
    deliveryType === 'RAPIDO_CITY'
      ? `${reqBody?.deliverySlotDate || '22 Nov 2026'} • ${reqBody?.deliverySlotId || '6:00 PM – 7:00 PM'}`
      : undefined;

  return {
    id: `#AS-E2E${String(seq).padStart(4, '0')}`,
    invoiceNumber: `AS/26-27/${String(900 + seq).padStart(4, '0')}`,
    customerName: String(reqBody?.customerName || 'E2E Test Customer'),
    customerPhone: String(reqBody?.customerPhone || '9876543210'),
    deliveryType,
    ...(slotLabel ? { deliverySlot: slotLabel } : {}),
    slotRescheduledCount: 0,
    deliveryAddress: String(reqBody?.deliveryAddress || '12 Waghawadi Road'),
    city: String(reqBody?.city || (deliveryType === 'RAPIDO_CITY' ? 'Bhavnagar' : 'Ahmedabad')),
    pincode: String(reqBody?.pincode || (deliveryType === 'RAPIDO_CITY' ? '364002' : '380001')),
    landmark: String(reqBody?.landmark || ''),
    items,
    subtotal,
    deliveryFee,
    totalAmount: subtotal + deliveryFee,
    paymentMethod: reqBody?.paymentMethod === 'COD' ? 'COD' : 'UPI',
    paymentStatus: 'PENDING',
    orderStatus: 'NEW',
    rapidoCopied: false,
    createdAt: new Date().toISOString(),
  };
}

export function createR4Router({ baseUrl, initialConsentAccepted = true, tracker = createTracker() }) {
  const baseOrigin = new URL(baseUrl).origin;
  const routes = [];
  const state = {
    consentAccepted: initialConsentAccepted,
    orderSeq: 0,
    orders: [],
  };

  function addRoute(matcher, handler) {
    routes.unshift({ matcher, handler });
  }

  function clearRoutes() {
    routes.length = 0;
  }

  async function fulfill(sendFn, sessionId, requestId, spec) {
    const bodyBuf = spec.bodyBuffer
      ? spec.bodyBuffer
      : Buffer.from(spec.body ?? '', 'utf8');

    await sendFn(
      'Fetch.fulfillRequest',
      {
        requestId,
        responseCode: spec.status ?? 200,
        responseHeaders: toHeaderPairs(spec.headers || {}),
        body: bodyBuf.toString('base64'),
      },
      sessionId
    );
  }

  async function handleDefaultMutation(method, pathname, parsedUrl, rawPostData) {
    let body = {};
    if (rawPostData) {
      try {
        body = JSON.parse(rawPostData);
      } catch {
        body = {};
      }
    }

    if (pathname === '/api/analytics' && method === 'POST') {
      return jsonResponse(200, { ok: true });
    }

    if (pathname === '/api/consent' && method === 'POST') {
      state.consentAccepted = true;
      return jsonResponse(
        200,
        { success: true, accepted: true, version: '2026-11-v1' },
        { 'Set-Cookie': 'ayurswift_consent=mock-e2e; Path=/; SameSite=Lax' }
      );
    }

    if (pathname === '/api/orders' && method === 'POST') {
      state.orderSeq += 1;
      const order = makeDefaultOrder(body, state.orderSeq);
      state.orders.unshift(order);
      return jsonResponse(201, {
        success: true,
        message: 'Order recorded securely',
        order,
      });
    }

    if (pathname === '/api/orders' && method === 'PUT') {
      const orderId = String(body?.orderId || state.orders[0]?.id || '#AS-E2E0001');
      const existing = state.orders.find((o) => o.id === orderId) || makeDefaultOrder({}, 1);
      const updated = {
        ...existing,
        id: orderId,
        ...(body?.utrNumber ? { utrNumber: `••••${String(body.utrNumber).slice(-4)}` } : {}),
        ...(body?.orderStatus ? { orderStatus: body.orderStatus } : {}),
        ...(body?.paymentStatus ? { paymentStatus: body.paymentStatus } : {}),
        ...(body?.courierTracking !== undefined ? { courierTracking: body.courierTracking } : {}),
        ...(body?.adminNote !== undefined ? { adminNote: body.adminNote } : {}),
      };
      return jsonResponse(200, {
        success: true,
        orderId,
        orderStatus: updated.orderStatus,
        paymentStatus: updated.paymentStatus,
        slotAutoShifted: false,
        order: updated,
      });
    }

    if (pathname === '/api/orders' && method === 'DELETE') {
      return jsonResponse(200, {
        success: true,
        id: parsedUrl.searchParams.get('id') || body?.id || '',
      });
    }

    if (pathname === '/api/privacy/erase' && method === 'POST') {
      return jsonResponse(200, {
        success: true,
        message: 'Your personal details for this order have been erased from our servers.',
      });
    }

    if (pathname === '/api/push/subscribe') {
      return jsonResponse(200, { success: true, linkedOrderIds: body?.orderIds || [] });
    }

    if (pathname === '/api/settings' && (method === 'POST' || method === 'PUT')) {
      return jsonResponse(200, { success: true, settings: body });
    }

    if (pathname === '/api/admin/auth' && method === 'POST') {
      return jsonResponse(401, {
        success: false,
        error: 'Invalid email address or security PIN. Access denied.',
      });
    }

    if (pathname === '/api/admin/auth' && method === 'DELETE') {
      return jsonResponse(200, { success: true, authenticated: false });
    }

    if (pathname === '/api/admin/reset/request' && method === 'POST') {
      return jsonResponse(200, {
        success: true,
        message: '6-digit recovery OTP sent to your authorized recovery Gmail.',
      });
    }

    if (pathname === '/api/admin/reset/confirm' && method === 'POST') {
      return jsonResponse(200, {
        success: true,
        message: 'Admin credentials updated.',
      });
    }

    if (pathname === '/api/admin/products') {
      if (method === 'PATCH') {
        return jsonResponse(200, {
          success: true,
          id: body?.id,
          isLive: body?.isLive,
          stockQuantity: body?.stockQuantity,
        });
      }
      if (method === 'POST') {
        const imgs = Array.isArray(body?.images) ? body.images.slice(0, 3) : [];
        return jsonResponse(200, {
          success: true,
          product: {
            ...body,
            id: body?.id || `prod-e2e-${Date.now()}`,
            images: imgs,
            imageUrl: imgs[0] || body?.imageUrl || '',
          },
        });
      }
      if (method === 'DELETE') {
        return jsonResponse(200, {
          success: true,
          id: parsedUrl.searchParams.get('id') || body?.id || '',
        });
      }
    }

    if (pathname.startsWith('/api/admin/')) {
      return jsonResponse(200, { success: true, mocked: true });
    }

    if (pathname === '/api/webhooks/upi-notify' && method === 'POST') {
      return jsonResponse(200, { success: true, matchedOrderId: '#AS-E2E0001' });
    }

    return jsonResponse(200, { success: true, mocked: true });
  }

  async function onRequestPaused(sendFn, sessionId, event) {
    const { requestId, request } = event;
    const method = (request.method || 'GET').toUpperCase();
    const rawUrl = request.url || '';

    if (/^(data|blob|about|chrome):/i.test(rawUrl)) {
      await sendFn('Fetch.continueRequest', { requestId }, sessionId).catch(() => {});
      return;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      await sendFn('Fetch.continueRequest', { requestId }, sessionId).catch(() => {});
      return;
    }

    const isLocalOrigin = parsedUrl.origin === baseOrigin;
    const pathname = parsedUrl.pathname;

    if (!isLocalOrigin) {
      tracker.externalRequests.push({ method, url: rawUrl, host: parsedUrl.hostname });
      if (FORBIDDEN_EXTERNAL_HOST_RE.test(parsedUrl.hostname)) {
        tracker.forbiddenExternalHosts.push({ method, url: rawUrl, host: parsedUrl.hostname });
      }
      if (/(^|\.)wa\.me$|whatsapp\.com$/i.test(parsedUrl.hostname)) {
        tracker.waUrlsOpened.push(rawUrl);
      }

      // Check custom routes first (e.g. mocked https:// image URLs)
      for (const route of routes) {
        if (matchesRoute(route.matcher, method, parsedUrl, rawUrl)) {
          const spec = await route.handler({
            method,
            url: rawUrl,
            parsedUrl,
            headers: request.headers || {},
            postData: request.postData || '',
          });
          if (spec) {
            await fulfill(sendFn, sessionId, requestId, spec).catch(() => {});
            return;
          }
        }
      }

      if (/fonts\.googleapis\.com$/i.test(parsedUrl.hostname)) {
        await fulfill(sendFn, sessionId, requestId, {
          status: 200,
          headers: { 'Content-Type': 'text/css; charset=utf-8' },
          body: '',
        }).catch(() => {});
        return;
      }

      if (/fonts\.gstatic\.com$/i.test(parsedUrl.hostname)) {
        await fulfill(sendFn, sessionId, requestId, {
          status: 200,
          headers: { 'Content-Type': 'font/woff2' },
          bodyBuffer: Buffer.alloc(0),
        }).catch(() => {});
        return;
      }

      if (/challenges\.cloudflare\.com$/i.test(parsedUrl.hostname)) {
        await fulfill(sendFn, sessionId, requestId, {
          status: 200,
          headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
          body: 'window.turnstile={render:function(){return "mock";},reset:function(){}};',
        }).catch(() => {});
        return;
      }

      if (/(^|\.)wa\.me$|whatsapp\.com$/i.test(parsedUrl.hostname)) {
        await fulfill(sendFn, sessionId, requestId, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
          body: '<!doctype html><html><body>WhatsApp E2E Intercept</body></html>',
        }).catch(() => {});
        return;
      }

      if (/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(rawUrl) || /mock-img/i.test(rawUrl)) {
        const imgs = await getMockImages();
        await fulfill(
          sendFn,
          sessionId,
          requestId,
          binaryResponse(200, 'image/png', imgs.square400)
        ).catch(() => {});
        return;
      }

      await fulfill(
        sendFn,
        sessionId,
        requestId,
        jsonResponse(200, { interceptedExternal: true, host: parsedUrl.hostname })
      ).catch(() => {});
      return;
    }

    // Local origin request
    for (const route of routes) {
      if (matchesRoute(route.matcher, method, parsedUrl, rawUrl)) {
        const spec = await route.handler({
          method,
          url: rawUrl,
          parsedUrl,
          headers: request.headers || {},
          postData: request.postData || '',
          state,
        });
        if (spec) {
          tracker.requests.push({
            method,
            pathname,
            url: rawUrl,
            intercepted: true,
            handlerType: 'custom',
          });
          if (MUTATING_METHODS.has(method) && pathname.startsWith('/api/')) {
            tracker.mutations.push({ method, pathname, url: rawUrl, intercepted: true });
          }
          await fulfill(sendFn, sessionId, requestId, spec).catch(() => {});
          return;
        }
      }
    }

    if (pathname === '/api/consent' && method === 'GET') {
      tracker.requests.push({
        method,
        pathname,
        url: rawUrl,
        intercepted: true,
        handlerType: 'default-consent',
      });
      await fulfill(
        sendFn,
        sessionId,
        requestId,
        jsonResponse(200, {
          success: true,
          accepted: state.consentAccepted,
          version: '2026-11-v1',
        })
      ).catch(() => {});
      return;
    }

    if (MUTATING_METHODS.has(method) && pathname.startsWith('/api/')) {
      tracker.requests.push({
        method,
        pathname,
        url: rawUrl,
        intercepted: true,
        handlerType: 'default-r4',
      });
      tracker.mutations.push({ method, pathname, url: rawUrl, intercepted: true });
      const spec = await handleDefaultMutation(method, pathname, parsedUrl, request.postData || '');
      await fulfill(sendFn, sessionId, requestId, spec).catch(() => {});
      return;
    }

    // Read-only local GET
    tracker.requests.push({
      method,
      pathname,
      url: rawUrl,
      intercepted: false,
      handlerType: 'passthrough',
    });
    if (MUTATING_METHODS.has(method) && pathname.startsWith('/api/')) {
      tracker.uninterceptedMutations.push({ method, pathname, url: rawUrl });
    }
    await sendFn('Fetch.continueRequest', { requestId }, sessionId).catch(() => {});
  }

  return {
    state,
    tracker,
    addRoute,
    clearRoutes,
    onRequestPaused,
  };
}

function matchesRoute(matcher, method, parsedUrl, rawUrl) {
  if (typeof matcher === 'function') {
    return matcher({ method, parsedUrl, url: rawUrl });
  }
  if (typeof matcher === 'string') {
    return parsedUrl.pathname === matcher;
  }
  if (matcher instanceof RegExp) {
    return matcher.test(rawUrl) || matcher.test(parsedUrl.pathname);
  }
  if (matcher && typeof matcher === 'object') {
    if (matcher.method && matcher.method.toUpperCase() !== method) return false;
    if (matcher.path && parsedUrl.pathname !== matcher.path) return false;
    if (matcher.pathPrefix && !parsedUrl.pathname.startsWith(matcher.pathPrefix)) return false;
    if (matcher.regex && !(matcher.regex.test(rawUrl) || matcher.regex.test(parsedUrl.pathname))) {
      return false;
    }
    return true;
  }
  return false;
}
