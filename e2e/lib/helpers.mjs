import { jsonResponse } from './intercept.mjs';
import { delay } from './cdp.mjs';

export function makeDefaultSettings(overrides = {}) {
  return {
    storeName: 'AyurSwift',
    tagline: 'Tradition Meets Speed',
    merchantWhatsApp: '919624766242',
    merchantUpiId: '9624766242@fam',
    merchantUpiName: 'AyurSwift',
    minOrderValue: 149,
    cityDeliveryFee: 35,
    cityFreeDeliveryAbove: 399,
    courierDeliveryFee: 60,
    adminEmail: 'ayurswift.care@gmail.com',
    billingMode: 'NON_GST',
    legalBusinessName: 'AyurSwift Wellness & Ayurvedic Store',
    proprietorName: 'Rushiraj Dabhi',
    storeAddress: 'Bhavnagar City, Dist. Bhavnagar, Gujarat - 364001',
    storeStateCode: '24',
    gstin: '',
    defaultGstRate: 12,
    udyamNumber: '',
    fssaiNumber: '',
    ayushLicenseNote: 'Retail sale of sealed manufacturer-packed Ayurvedic & Personal Care goods',
    restrictCourierToGujarat: false,
    thermalPaperWidth: '80mm',
    thermalCompactMode: true,
    thermalShowAddress: true,
    thermalShowLogo: true,
    ...overrides,
  };
}

export function makeAdminOrdersFixture() {
  const nowIso = new Date().toISOString();
  return [
    {
      id: '#AS-ADM1001',
      invoiceNumber: 'AS/26-27/0101',
      customerName: 'Aarav Patel',
      customerPhone: '9876543210',
      deliveryType: 'RAPIDO_CITY',
      deliverySlot: '22 Nov 2026 • 6:00 PM – 7:00 PM',
      slotRescheduledCount: 0,
      deliveryAddress: '14 Waghawadi Road',
      city: 'Bhavnagar',
      pincode: '364002',
      landmark: 'Near Takhteshwar',
      items: [
        {
          productId: 'prod-002',
          name: 'Baidyanath Mahanarayan Tel',
          brand: 'Baidyanath',
          packSize: '100ml Bottle',
          quantity: 1,
          mrp: 220,
          unitPrice: 192,
          totalPrice: 192,
          hsnCode: '30049011',
          gstRate: 12,
        },
      ],
      subtotal: 192,
      deliveryFee: 35,
      totalAmount: 227,
      paymentMethod: 'UPI',
      paymentStatus: 'PENDING',
      orderStatus: 'NEW',
      utrNumber: '432512345678',
      rapidoCopied: false,
      createdAt: nowIso,
    },
    {
      id: '#AS-ADM1002',
      invoiceNumber: 'AS/26-27/0102',
      customerName: 'Meera Shah',
      customerPhone: '9898112233',
      deliveryType: 'COURIER_OUTSIDE',
      slotRescheduledCount: 0,
      deliveryAddress: '204 Satellite Road',
      city: 'Ahmedabad',
      pincode: '380015',
      landmark: '',
      items: [
        {
          productId: 'prod-003',
          name: 'Dr. Ortho Ayurvedic Pain Relief Oil',
          brand: 'Dr. Ortho',
          packSize: '120ml Bottle',
          quantity: 1,
          mrp: 295,
          unitPrice: 255,
          totalPrice: 255,
          hsnCode: '30049011',
          gstRate: 12,
        },
      ],
      subtotal: 255,
      deliveryFee: 60,
      totalAmount: 315,
      paymentMethod: 'UPI',
      paymentStatus: 'VERIFIED',
      orderStatus: 'PACKED',
      utrNumber: '998877665544',
      rapidoCopied: false,
      createdAt: nowIso,
    },
  ];
}

export function makeAdminSecurityPayload() {
  return {
    success: true,
    posture: {
      mfaEnabled: true,
      backupCodesRemaining: 8,
      minTokenVersion: 1,
      sessionEmail: 'ayurswift.care@gmail.com',
      sessionExpiresAt: Date.now() + 8 * 3600 * 1000,
      sessionMfaVerified: true,
      stepUpActive: false,
      currentDevice: 'Chrome Headless E2E',
      currentIp: '127.0.0.1',
      emailAlertsConfigured: true,
      turnstileConfigured: false,
      recoveryEmailCount: 2,
      allowedEmails: ['ayurswift.care@gmail.com'],
      passkeyCount: 0,
    },
    auditLogs: [
      {
        id: 'audit-1',
        ts: new Date().toISOString(),
        category: 'AUTH',
        severity: 'info',
        action: 'LOGIN_SUCCESS',
        actorEmail: 'ayurswift.care@gmail.com',
        ip: '127.0.0.1',
        device: 'Chrome E2E',
        summary: 'Admin session verified',
      },
    ],
  };
}

export function makeAdminSupabasePayload(productCount = 20) {
  return {
    success: true,
    diagnostics: {
      connected: true,
      authMode: 'service_role',
      projectRef: 'e2e-mock-ref',
      region: 'ap-south-1',
      latencyMs: 12,
      pgVersion: '15.8',
      activeConnections: 2,
      dbBytes: 4200000,
      diagnosticsRpcInstalled: true,
      tables: [
        { tableName: 'products', estRows: productCount, totalBytes: 128000 },
        { tableName: 'orders', estRows: 2, totalBytes: 64000 },
      ],
      imageFootprint: {
        totalImages: productCount,
        dbImagesCount: productCount,
        bucketImagesCount: 0,
        dbImageBytes: 512000,
        dbBase64Bytes: 0,
        orphanImagesCount: 0,
        orphanImageBytes: 0,
      },
      securityRows: { expiredRateLimits: 0, expiredOtps: 0 },
      storeReadiness: {
        hasCustomAddress: true,
        hasProprietorName: true,
        billingMode: 'NON_GST',
        merchantUpiId: '9624766242@fam',
        merchantWhatsApp: '919624766242',
        minOrderValue: 149,
        storeAddress: 'Bhavnagar City, Gujarat - 364001',
        proprietorName: 'Rushiraj Dabhi',
      },
      envReadiness: {
        supabaseUrl: true,
        supabaseAnonKey: true,
        serviceRoleKey: true,
        adminSessionSecret: true,
        otpEmailConfigured: true,
        webPushConfigured: true,
        turnstileConfigured: false,
      },
      checkedAt: new Date().toISOString(),
    },
  };
}

let cachedCatalogProducts = null;
export async function fetchCatalogProducts(baseUrl) {
  if (cachedCatalogProducts) return cachedCatalogProducts;
  try {
    const res = await fetch(`${baseUrl}/api/catalog`);
    const data = await res.json();
    if (res.ok && Array.isArray(data?.products) && data.products.length > 0) {
      cachedCatalogProducts = data.products;
      return cachedCatalogProducts;
    }
  } catch {}
  return [];
}

export async function waitUntilNode(predicate, timeoutMs = 10000, label = 'node condition') {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await delay(50);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}`);
}

export function mockPublicCatalogRoute(page, handler) {
  page.route({ method: 'GET', path: '/api/catalog' }, handler);
  page.route(
    ({ method, parsedUrl }) =>
      method === 'GET' &&
      parsedUrl.pathname === '/api/admin/products' &&
      parsedUrl.searchParams.get('public') === '1',
    handler
  );
}

export async function triggerCatalogSync(page) {
  await delay(100);
  await page.evaluate(() => {
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'ayurswift_catalog_ping',
        newValue: String(Date.now()),
      })
    );
  });
  await delay(400);
}

export async function waitForAdminDashboardReady(page) {
  await page.waitFor(
    () =>
      Boolean(document.querySelector('aside button')) &&
      /(Dark-Store Overview|Live Dispatch & Orders|Inventory & Margins|Store Configuration|Enterprise Security Center|Supabase & Uptime Tools)/.test(
        document.body.textContent || ''
      ),
    undefined,
    { timeout: 12000, label: 'Admin Dashboard & Sidebar hydrated' }
  );
}

export async function openAdminTab(page, tabLabel) {
  await waitForAdminDashboardReady(page);
  await page.clickByText('aside button', tabLabel);
  if (tabLabel === 'Inventory') {
    await page.waitFor(
      () =>
        document.body.textContent?.includes('Inventory & Margins') &&
        Boolean(document.querySelector('div.hidden.md\\:block table, div.md\\:hidden')),
      undefined,
      { timeout: 12000, label: 'AdminInventoryTab chunk loaded' }
    );
  } else if (tabLabel === 'Live Dispatch') {
    await page.waitFor(
      () =>
        document.body.textContent?.includes('Live Dispatch & Orders') &&
        [...document.querySelectorAll('button')].some((b) => /Phone Order/i.test(b.textContent || '')),
      undefined,
      { timeout: 12000, label: 'AdminDispatchTab chunk loaded' }
    );
  } else if (tabLabel === 'Store Settings') {
    await page.waitFor(
      () =>
        document.body.textContent?.includes('Store Configuration') &&
        [...document.querySelectorAll('button[type="submit"]')].some((b) =>
          /Save Store & Billing Config/i.test(b.textContent || '')
        ),
      undefined,
      { timeout: 12000, label: 'AdminSettingsTab chunk loaded' }
    );
  } else if (tabLabel === 'Security Center') {
    await page.waitFor(
      () =>
        document.body.textContent?.includes('Enterprise Security Center') &&
        document.body.textContent?.includes('Audit Log'),
      undefined,
      { timeout: 12000, label: 'AdminSecurityTab chunk loaded' }
    );
  } else if (tabLabel === 'Supabase Tools') {
    await page.waitFor(
      () =>
        document.body.textContent?.includes('Supabase & Uptime Tools') &&
        [...document.querySelectorAll('button')].some((b) => /Ping DB/i.test(b.textContent || '')),
      undefined,
      { timeout: 12000, label: 'AdminSupabaseTab chunk loaded' }
    );
  }
}

export async function waitForStorefrontReady(page) {
  await page.waitForSelector('section[aria-labelledby="catalog-section-heading"]', {
    timeout: 12000,
  });
  await page.waitFor(
    () => {
      const cards = document.querySelectorAll(
        'section[aria-labelledby="catalog-section-heading"] article[aria-label]'
      );
      return cards.length > 0;
    },
    undefined,
    { timeout: 12000, label: 'catalog product cards rendered' }
  );
  // Wait for /api/catalog hydration when catalog images/live state settle
  await page
    .waitFor(
      () => {
        const imgs = [
          ...document.querySelectorAll(
            'section[aria-labelledby="catalog-section-heading"] article[aria-label] img'
          ),
        ];
        if (imgs.length === 0) return true;
        return imgs.slice(0, 4).every((i) => i.complete);
      },
      undefined,
      { timeout: 8000, label: 'top catalog images settled' }
    )
    .catch(() => {});
}

export async function addFirstCatalogProductToCart(page, minPrice = 0) {
  const findAndAdd = async () =>
    page.evaluate((minP) => {
      const cards = [
        ...document.querySelectorAll(
          'section[aria-labelledby="catalog-section-heading"] article[aria-label]'
        ),
      ];
      for (const card of cards) {
        const priceSpans = [...card.querySelectorAll('span.tabular-nums')];
        const sellingSpan = priceSpans.find((s) => /^\s*₹\s*\d+/.test(s.textContent || ''));
        const priceMatch = sellingSpan ? /₹\s*(\d+)/.exec(sellingSpan.textContent || '') : null;
        const price = priceMatch ? Number(priceMatch[1]) : 0;
        const addBtn = card.querySelector('button[aria-label^="Add "][aria-label$=" to cart"]');
        if (addBtn && price >= minP) {
          addBtn.scrollIntoView({ block: 'center' });
          addBtn.click();
          return {
            ariaLabel: card.getAttribute('aria-label') || '',
            price,
          };
        }
      }
      return null;
    }, minPrice);

  let added = await findAndAdd();
  for (let pageExpand = 0; !added && pageExpand < 6; pageExpand += 1) {
    const expanded = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Load More Remedies/i.test(b.textContent || '')
      );
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    if (!expanded) break;
    await delay(150);
    added = await findAndAdd();
  }

  if (!added && minPrice > 0) {
    // Fallback if catalog has no single SKU >= minPrice: pick highest-priced visible item and increment qty
    const picked = await page.evaluate(() => {
      const cards = [
        ...document.querySelectorAll(
          'section[aria-labelledby="catalog-section-heading"] article[aria-label]'
        ),
      ];
      let best = null;
      for (const card of cards) {
        const priceSpans = [...card.querySelectorAll('span.tabular-nums')];
        const sellingSpan = priceSpans.find((s) => /^\s*₹\s*\d+/.test(s.textContent || ''));
        const priceMatch = sellingSpan ? /₹\s*(\d+)/.exec(sellingSpan.textContent || '') : null;
        const price = priceMatch ? Number(priceMatch[1]) : 0;
        const addBtn = card.querySelector('button[aria-label^="Add "][aria-label$=" to cart"]');
        if (addBtn && price > 0 && (!best || price > best.price)) {
          best = { card, addBtn, price, ariaLabel: card.getAttribute('aria-label') || '' };
        }
      }
      if (!best) return null;
      best.addBtn.scrollIntoView({ block: 'center' });
      best.addBtn.click();
      return { ariaLabel: best.ariaLabel, price: best.price };
    });
    if (picked) {
      const neededQty = Math.ceil(minPrice / picked.price);
      for (let q = 1; q < neededQty; q += 1) {
        await delay(60);
        const incClicked = await page.evaluate((lbl) => {
          const card = [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article[aria-label]')].find(
            (c) => c.getAttribute('aria-label') === lbl
          );
          const inc = card?.querySelector('button[aria-label^="Increase quantity for "]');
          if (inc && !inc.hasAttribute('disabled')) {
            inc.click();
            return true;
          }
          return false;
        }, picked.ariaLabel);
        if (!incClicked) break;
      }
      if (picked.price * neededQty >= minPrice) {
        added = picked;
      }
    }
  }

  if (!added) {
    throw new Error(`No catalog product with ADD button and price >= ₹${minPrice} found`);
  }
  await delay(100);
  return added;
}

export async function openCartDrawer(page) {
  const hasDesktopCart = await page.isVisible('button[aria-label^="Open cart,"]');
  if (hasDesktopCart) {
    await page.click('button[aria-label^="Open cart,"]');
  } else {
    await page.clickByText('nav[aria-label="Mobile Navigation"] button', 'Cart');
  }
  await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
}

export async function setupMockAdminSession(page, opts = {}) {
  const catalog = await fetchCatalogProducts(page.baseUrl);
  const products =
    opts.products ||
    (catalog.length > 0
      ? catalog.map((p, idx) => ({
          ...p,
          agencyCostPrice: Math.max(10, Math.round(p.sellingPrice * 0.72)),
          stockQuantity: idx === 0 ? 3 : Math.max(2, p.stockQuantity || 10),
        }))
      : [
          {
            id: 'prod-adm-1',
            name: 'Zandu Balm Ultra Fast Relief',
            brand: 'Zandu',
            category: 'Joint & Muscle Pain',
            manufacturer: 'Emami Ltd.',
            form: 'Balm',
            packSize: '25g Jar',
            agencyCostPrice: 60,
            mrp: 85,
            sellingPrice: 75,
            stockQuantity: 3,
            isLive: true,
            imageUrl: '',
            images: [],
          },
          {
            id: 'prod-adm-2',
            name: 'Dabur Chyawanprash 2X',
            brand: 'Dabur',
            category: 'Immunity & Cold',
            manufacturer: 'Dabur India Ltd.',
            form: 'Avaleha',
            packSize: '500g Jar',
            agencyCostPrice: 155,
            mrp: 245,
            sellingPrice: 215,
            stockQuantity: 15,
            isLive: true,
            imageUrl: '',
            images: [],
          },
        ]);

  const orders = opts.orders || makeAdminOrdersFixture();
  const settings = opts.settings || makeDefaultSettings();
  let authenticated = opts.authenticated !== false;

  page.route({ method: 'GET', path: '/api/admin/auth' }, () =>
    jsonResponse(200, {
      authenticated,
      configured: true,
      mfaEnabled: false,
      email: authenticated ? 'ayurswift.care@gmail.com' : undefined,
      expiresAt: authenticated ? Date.now() + 3600 * 1000 : undefined,
      mfaVerified: authenticated,
      stepUpActive: false,
    })
  );

  page.route({ method: 'POST', path: '/api/admin/auth' }, () => {
    authenticated = true;
    return jsonResponse(200, {
      success: true,
      authenticated: true,
      email: 'ayurswift.care@gmail.com',
      mfaEnabled: false,
      mfaVerified: true,
    });
  });

  page.route({ method: 'DELETE', path: '/api/admin/auth' }, () => {
    authenticated = false;
    return jsonResponse(200, { success: true, authenticated: false });
  });

  page.route({ method: 'GET', path: '/api/admin/products' }, () => {
    if (!authenticated) {
      return jsonResponse(401, { success: false, error: 'Unauthorized' });
    }
    return jsonResponse(200, { success: true, source: 'supabase', products });
  });

  page.route({ method: 'GET', path: '/api/orders' }, ({ parsedUrl }) => {
    if (parsedUrl.searchParams.get('limit')) {
      return jsonResponse(200, { success: true, count: orders.length, orders });
    }
    return jsonResponse(200, { success: true, count: orders.length, orders });
  });

  page.route({ method: 'GET', path: '/api/settings' }, () =>
    jsonResponse(200, { success: true, settings })
  );

  page.route({ method: 'GET', path: '/api/analytics' }, () =>
    jsonResponse(200, {
      success: true,
      analytics: {
        activeVisitors: 5,
        todayVisitors: 38,
        totalVisits: 412,
        pwaInstalls: 9,
        standaloneVisits: 14,
      },
    })
  );

  page.route({ method: 'GET', path: '/api/admin/security' }, () =>
    jsonResponse(200, makeAdminSecurityPayload())
  );

  page.route({ method: 'GET', path: '/api/admin/passkey' }, () =>
    jsonResponse(200, {
      success: true,
      passkeys: [],
      allowedEmails: ['ayurswift.care@gmail.com'],
    })
  );

  page.route({ method: 'GET', path: '/api/admin/supabase' }, () =>
    jsonResponse(200, makeAdminSupabasePayload(products.length))
  );

  page.route({ method: 'GET', path: '/api/admin/push' }, () =>
    jsonResponse(200, { success: true, configured: false, subscriptionCount: 0 })
  );

  page.route({ method: 'GET', path: '/api/webhooks/upi-notify' }, () =>
    jsonResponse(200, { success: true, configured: true, recentCredits: [] })
  );

  return {
    products,
    orders,
    settings,
    setAuthenticated: (val) => {
      authenticated = val;
    },
  };
}
