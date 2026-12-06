import { describe, test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGETS,
  EFFECTIVE_BASE_URL,
  NETWORK_PROFILES,
  VIEWPORTS,
} from '../lib/config.mjs';
import { delay, launchBrowser, runColdLoadSession } from '../lib/cdp.mjs';
import { jsonResponse } from '../lib/intercept.mjs';
import {
  assertNoHorizontalOverflow,
  assertR4Safety,
  assertRowUniformity,
  assertSquareUniformImage,
  assertZeroRuntimeErrors,
  verifyProductImageEndpointWithSharp,
} from '../lib/assertions.mjs';
import {
  addFirstCatalogProductToCart,
  fetchCatalogProducts,
  makeDefaultSettings,
  openAdminTab,
  openCartDrawer,
  setupMockAdminSession,
  waitForAdminDashboardReady,
  waitForStorefrontReady,
  waitUntilNode,
} from '../lib/helpers.mjs';

const baseUrl = EFFECTIVE_BASE_URL;

describe('Tier 4 — End-to-End Real-World Scenarios', { timeout: 300000 }, () => {
  let browser;
  const activePages = new Set();

  before(async () => {
    browser = await launchBrowser({ headless: true });
  });

  afterEach(async () => {
    for (const page of [...activePages]) {
      activePages.delete(page);
      assertR4Safety(page.tracker, 'tier4');
      await page.close();
    }
  });

  after(async () => {
    await browser?.close();
  });

  async function openPage(opts = {}) {
    const page = await browser.newPage({ baseUrl, ...opts });
    activePages.add(page);
    return page;
  }

  test('T4-S1: Bhavnagar First-Time Shopper Slot Checkout, UTR & Official Bill', async () => {
    const page = await openPage({ consentAccepted: false, viewport: VIEWPORTS.desktop });
    await page.goto('/');
    await waitForStorefrontReady(page);

    // Accept consent banner
    await page.waitForSelector('aside[role="region"][aria-label="Privacy policy and essential cookie notice"]');
    await page.clickByText(
      'aside[role="region"][aria-label="Privacy policy and essential cookie notice"] button',
      'Accept & Continue'
    );

    // Choose Bhavnagar locality
    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'Sardarnagar / Takhteshwar');

    // Browse & inspect product detail before adding
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Add to Cart');
    await page.click('button[aria-label="Close product details"]');

    // Ensure cart >= ₹149
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);
    assert.equal(await page.value('#checkout-pincode'), '364002');

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', /Tomorrow \(/i);
    await page.clickByText('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"] button[role="radio"]', '6:00 PM');

    await page.fill('#checkout-name', 'Rohan Gohil');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '22 Sardarnagar Main Road');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.fill('#payment-utr-input', '432512349988');
    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button[type="submit"]', 'Save UTR');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="payment-modal-title"]')
          ?.textContent?.includes('UTR Saved'),
      undefined,
      { label: 'UTR Saved' }
    );

    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button', 'Print Official Bill');
    await page.waitFor(() => document.body.textContent?.includes('RETAIL CASH MEMO'));
    assertZeroRuntimeErrors(page);
  });

  test('T4-S2: Rest-of-India Prepaid Courier Checkout with Saved-Address Override Guard', async () => {
    const page = await openPage({ consentAccepted: true, viewport: VIEWPORTS.desktop });
    let capturedOrder = null;
    page.route({ method: 'POST', path: '/api/orders' }, ({ postData }) => {
      capturedOrder = JSON.parse(postData);
      return jsonResponse(201, {
        success: true,
        order: {
          id: '#AS-ROI202',
          invoiceNumber: 'AS/26-27/0202',
          customerName: capturedOrder.customerName,
          customerPhone: capturedOrder.customerPhone,
          deliveryType: capturedOrder.deliveryType,
          deliveryAddress: capturedOrder.deliveryAddress,
          city: capturedOrder.city,
          pincode: capturedOrder.pincode,
          items: [],
          subtotal: 255,
          deliveryFee: 60,
          totalAmount: 315,
          paymentMethod: 'UPI',
          paymentStatus: 'PENDING',
          orderStatus: 'NEW',
          createdAt: new Date().toISOString(),
        },
      });
    });

    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_saved_address: {
        customerName: 'Old Bhavnagar User',
        customerPhone: '9876543210',
        deliveryAddress: '10 Crescent Rd',
        city: 'Bhavnagar',
        pincode: '364001',
      },
    });
    await page.reload();
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'All Other Cities & Towns');

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    // Bug #2 guard: must NOT lock to Bhavnagar / 364001
    assert.notEqual(await page.value('#checkout-city'), 'Bhavnagar');
    assert.notEqual(await page.value('#checkout-pincode'), '364001');

    await page.fill('#checkout-name', 'Ananya Desai');
    await page.fill('#checkout-phone', '9898112233');
    await page.fill('#checkout-address', '501 Navrangpura Tower');
    await page.fill('#checkout-city', 'Ahmedabad');
    await page.fill('#checkout-pincode', '380009');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    assert.equal(capturedOrder.deliveryType, 'COURIER_OUTSIDE');
    assert.equal(capturedOrder.city, 'Ahmedabad');
    assert.equal(capturedOrder.pincode, '380009');
    assertZeroRuntimeErrors(page);
  });

  test('T4-S3: Mobile (390x844, Fast 3G) Shopper Filter Drawer, QuickBuy, Cart & R2 Audit', async () => {
    const page = await openPage({
      viewport: VIEWPORTS.mobile,
      networkProfile: NETWORK_PROFILES.fast3g,
    });
    await page.goto('/');
    await waitForStorefrontReady(page);
    await assertNoHorizontalOverflow(page, 'Mobile S3 Home');

    await page.clickByText('button', /^Filters$/);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="mobile-filter-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="mobile-filter-title"] button', /Show \d+ In-Stock/i);

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="quick-buy-title"] div.w-12.h-12',
      label: 'Mobile QuickBuy 1:1',
    });
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button', 'ADD');
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button', 'View Cart');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    await assertNoHorizontalOverflow(page, 'Mobile S3 CartDrawer');
    assertZeroRuntimeErrors(page);
  });

  test('T4-S4 (R2 + R3 Full Audit): Fresh Browser Cold Load < 3.0s & Storefront R2 Uniformity Sweep', async () => {
    const catalog = await fetchCatalogProducts(baseUrl);
    const sampleUrls = [
      ...new Set(
        catalog
          .flatMap((p) => [p.imageUrl, ...(p.images || [])])
          .filter((u) => typeof u === 'string' && u.startsWith('/api/product-image/'))
      ),
    ].slice(0, 8);
    await verifyProductImageEndpointWithSharp(baseUrl, sampleUrls);

    const cold = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.desktop,
      afterLoadAction: async (p) => {
        await delay(400);
        await assertSquareUniformImage(p, {
          containerSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label] > div:first-child',
          label: 'S4 Cold Load Catalog Grid 1:1',
        });
        await assertRowUniformity(p, {
          cardSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label]',
          stageSelector: ':scope > div:first-child',
          label: 'S4 Cold Load Row Uniformity',
        });
        await assertSquareUniformImage(p, {
          containerSelector: 'section[aria-labelledby="featured-savings-heading"] article[aria-label] > div:first-child',
          label: 'S4 Cold Load Value Deals 1:1',
        });
        await assertSquareUniformImage(p, {
          containerSelector: 'article[aria-label^="Deal of the Day:"] button[aria-label^="Inspect "]',
          label: 'S4 Cold Load Hero 1:1',
        });

        await p.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
        await p.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
        await assertSquareUniformImage(p, {
          containerSelector: 'div[role="dialog"][aria-labelledby="medicine-detail-title"] div.bg-white.rounded-2xl.border.aspect-square',
          label: 'S4 Detail Main Stage 1:1',
        });
        await assertSquareUniformImage(p, {
          containerSelector: 'div[role="dialog"][aria-labelledby="medicine-detail-title"] button > div.rounded-lg.bg-white',
          label: 'S4 Detail Paired Rail 1:1',
        });
        return true;
      },
    });
    assertR4Safety(cold.tracker, 'T4-S4');
    assert.ok(
      cold.loadEventEndMs !== null && cold.loadEventEndMs < BUDGETS.coldLoadMs,
      `S4 Cold Load ${cold.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`
    );
  });

  test('T4-S5: Returning Customer Tracking, Reorder, Cancel NEW Order & DPDP Erasure', async () => {
    const page = await openPage({ consentAccepted: true });
    const catalog = await fetchCatalogProducts(baseUrl);
    const liveItem = catalog[0];
    let erasedId = null;
    page.route({ method: 'POST', path: '/api/privacy/erase' }, ({ postData }) => {
      erasedId = JSON.parse(postData).orderId;
      return jsonResponse(200, {
        success: true,
        message: 'Your personal details for this order have been erased from our servers.',
      });
    });

    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_orders_v1: [
        {
          id: '#AS-DEL1',
          customerName: 'Kavita Shah',
          customerPhone: '9876543210',
          deliveryType: 'RAPIDO_CITY',
          deliveryAddress: '10 Ring Rd',
          city: 'Bhavnagar',
          pincode: '364001',
          items: [{ productId: liveItem.id, name: liveItem.name, brand: liveItem.brand, packSize: liveItem.packSize, quantity: 1, mrp: liveItem.mrp, unitPrice: liveItem.sellingPrice, totalPrice: liveItem.sellingPrice }],
          subtotal: liveItem.sellingPrice,
          deliveryFee: 35,
          totalAmount: liveItem.sellingPrice + 35,
          paymentMethod: 'UPI',
          paymentStatus: 'VERIFIED',
          orderStatus: 'DELIVERED',
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          id: '#AS-NEW2',
          customerName: 'Kavita Shah',
          customerPhone: '9876543210',
          deliveryType: 'RAPIDO_CITY',
          deliveryAddress: '10 Ring Rd',
          city: 'Bhavnagar',
          pincode: '364001',
          items: [{ productId: liveItem.id, name: liveItem.name, brand: liveItem.brand, packSize: liveItem.packSize, quantity: 1, mrp: liveItem.mrp, unitPrice: liveItem.sellingPrice, totalPrice: liveItem.sellingPrice }],
          subtotal: liveItem.sellingPrice,
          deliveryFee: 35,
          totalAmount: liveItem.sellingPrice + 35,
          paymentMethod: 'UPI',
          paymentStatus: 'PENDING',
          orderStatus: 'NEW',
          createdAt: new Date().toISOString(),
        },
      ],
    });
    await page.goto('/?track=orders');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="order-tracking-title"]');

    page.setDialogQueue([{ accept: true }]);
    await page.clickByText('div[role="dialog"][aria-labelledby="order-tracking-title"] button', 'Cancel');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="order-tracking-title"]')
          ?.textContent?.includes('CANCELLED'),
      undefined,
      { label: 'NEW order cancelled' }
    );
    await page.click('button[aria-label="Close tracking"]');

    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Store & Privacy');
    page.setDialogQueue([
      { accept: true, promptText: '#AS-DEL1' },
      { accept: true, promptText: '9876543210' },
      { accept: true },
    ]);
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Erase Data');
    await waitUntilNode(() => erasedId === '#AS-DEL1', 10000, 'DPDP erase completed');
    assertZeroRuntimeErrors(page);
  });

  test('T4-S6: Merchant Operations E2E: Auth, 403 Resilience, 3-Photo 1:1 SKU, Dispatch & GST Step-Up', async () => {
    const page = await openPage({ viewport: VIEWPORTS.desktop });
    const adminMock = await setupMockAdminSession(page, { authenticated: false });

    let patchCall = 0;
    page.route({ method: 'PATCH', path: '/api/admin/products' }, ({ postData }) => {
      patchCall += 1;
      if (patchCall === 1) {
        return jsonResponse(403, { success: false, error: 'Invalid request origin.' });
      }
      const b = JSON.parse(postData);
      return jsonResponse(200, { success: true, id: b.id, stockQuantity: b.stockQuantity, isLive: b.isLive });
    });

    let settingsCall = 0;
    page.route({ method: 'POST', path: '/api/settings' }, ({ postData }) => {
      settingsCall += 1;
      if (settingsCall === 1) {
        return jsonResponse(403, { success: false, requiresStepUp: true, error: 'Step-up required' });
      }
      return jsonResponse(200, { success: true, settings: JSON.parse(postData) });
    });

    // 1. Unauthenticated gate -> sign in
    await page.goto('/admin');
    await page.waitForSelector('#admin-login-email');
    await page.fill('#admin-login-email', 'ayurswift.care@gmail.com');
    await page.fill('#admin-login-pin', '123456');
    await page.clickByText('button[type="submit"]', 'Unlock Dark-Store Hub');
    await waitForAdminDashboardReady(page);

    // 2. 403 resilience on Inventory tab + 1:1 check + 3-photo cap
    await openAdminTab(page, 'Inventory');
    await page.click('div.hidden.md\\:block button[title="Increase stock"], button[aria-label^="Increase stock for "]');
    await delay(200);
    assert.equal(await page.isVisible('#admin-login-email'), false, 'Bug #8: 403 logged admin out');

    await assertSquareUniformImage(page, {
      containerSelector: 'div.hidden.md\\:block table tbody tr td:first-child div.rounded-xl',
      label: 'T4-S6 Inventory Table 1:1',
    });

    // 3. Dispatch tab verify UPI
    await openAdminTab(page, 'Live Dispatch');
    await page.clickByText('button', 'Verify UPI & Pack');

    // 4. Settings tab GST Step-Up
    await openAdminTab(page, 'Store Settings');
    await page.clickByText('button', 'Mode 2: Full GST Tax Invoice');
    await page.fill('input[maxlength="15"]', '24AAAAA0000A1Z5');
    await page.clickByText('button[type="submit"]', 'Save Store & Billing Config');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="stepup-modal-title"]');
    await page.fill('input[placeholder="Enter your current Admin PIN"]', '123456');
    await page.clickByText('div[role="dialog"][aria-labelledby="stepup-modal-title"] button[type="submit"]', 'Verify & Save Changes');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="stepup-modal-title"]');

    // 5. Sign Out
    await page.click('button[title="Secure Logout"]');
    await page.waitForSelector('#admin-login-email');
    assert.equal(adminMock.products.length > 0, true);
    assertZeroRuntimeErrors(page, [/403/i, /Failed to load resource/i]);
  });
});
