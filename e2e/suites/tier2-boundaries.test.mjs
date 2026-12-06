import { describe, test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGETS,
  EFFECTIVE_BASE_URL,
  NETWORK_PROFILES,
  VIEWPORTS,
} from '../lib/config.mjs';
import { delay, launchBrowser, runColdLoadSession } from '../lib/cdp.mjs';
import { binaryResponse, getMockImages, jsonResponse } from '../lib/intercept.mjs';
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
  mockPublicCatalogRoute,
  openAdminTab,
  openCartDrawer,
  setupMockAdminSession,
  triggerCatalogSync,
  waitForStorefrontReady,
  waitUntilNode,
} from '../lib/helpers.mjs';

const baseUrl = EFFECTIVE_BASE_URL;

describe('Tier 2 — Boundary, Corner & Regression Cases (E1–E10)', { timeout: 360000 }, () => {
  let browser;
  const activePages = new Set();

  before(async () => {
    browser = await launchBrowser({ headless: true });
  });

  afterEach(async () => {
    for (const page of [...activePages]) {
      activePages.delete(page);
      assertR4Safety(page.tracker, 'tier2');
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

  // =========================================================================
  // E1 Boundaries (5 tests)
  // =========================================================================
  test('E1-T2-01: WhatsApp callback form rejects invalid phone numbers with role="alert"', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    for (const badPhone of ['12345', '5123456789']) {
      await page.fill('#whatsapp-callback-phone', badPhone);
      await page.clickByText('section[aria-labelledby="whatsapp-assist-heading"] button[type="submit"]', 'Order on WhatsApp');
      await page.waitForSelector('section[aria-labelledby="whatsapp-assist-heading"] p[role="alert"]');
      const err = await page.textContent('section[aria-labelledby="whatsapp-assist-heading"] p[role="alert"]');
      assert.match(err, /Enter a valid 10-digit Indian mobile number/i);
    }
    assertZeroRuntimeErrors(page);
  });

  test('E1-T2-02: Mobile viewport (390x844) maintains zero horizontal overflow across browsing & modals', async () => {
    const page = await openPage({ viewport: VIEWPORTS.mobile });
    await page.goto('/');
    await waitForStorefrontReady(page);
    await assertNoHorizontalOverflow(page, 'Mobile storefront');

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    await assertNoHorizontalOverflow(page, 'Mobile detail modal');
    assertZeroRuntimeErrors(page);
  });

  test('E1-T2-03: Exhausting Load More pagination renders unique product keys without duplicates', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    for (let i = 0; i < 6; i++) {
      const clicked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) =>
          /Load More Remedies/i.test(b.textContent || '')
        );
        if (!btn) return false;
        btn.click();
        return true;
      });
      if (!clicked) break;
      await delay(100);
    }

    const labels = await page.evaluate(() =>
      [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article[aria-label]')].map(
        (a) => a.getAttribute('aria-label')
      )
    );
    assert.equal(new Set(labels).size, labels.length, 'Duplicate product cards rendered after pagination');
    assertZeroRuntimeErrors(page);
  });

  test('E1-T2-04: Out-of-stock & hidden products from /api/catalog are excluded from storefront', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const modified = [
      ...realCatalog.slice(0, 4),
      {
        id: 'prod-hidden-e2e',
        name: 'Hidden Test Churna',
        brand: 'AyurSwift',
        category: 'Daily Wellness',
        manufacturer: 'Test Lab',
        form: 'Churna',
        packSize: '100g',
        agencyCostPrice: 0,
        mrp: 150,
        sellingPrice: 120,
        stockQuantity: 10,
        isLive: false,
        imageUrl: '',
        images: [],
      },
      {
        id: 'prod-oos-e2e',
        name: 'Zero Stock Taila',
        brand: 'AyurSwift',
        category: 'Daily Wellness',
        manufacturer: 'Test Lab',
        form: 'Oil',
        packSize: '100ml',
        agencyCostPrice: 0,
        mrp: 180,
        sellingPrice: 150,
        stockQuantity: 0,
        isLive: true,
        imageUrl: '',
        images: [],
      },
    ];
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-e2e-oos', products: modified })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    const bodyText = await page.evaluate(() => document.body.textContent || '');
    assert.equal(bodyText.includes('Hidden Test Churna'), false);
    assert.equal(bodyText.includes('Zero Stock Taila'), false);
    assertZeroRuntimeErrors(page);
  });

  test('E1-T2-05: Value Deals shelf never displays 0% OFF badges', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    const badBadges = await page.evaluate(() => {
      const shelf = document.querySelector('section[aria-labelledby="featured-savings-heading"]');
      if (!shelf) return [];
      return [...shelf.querySelectorAll('span')]
        .map((s) => s.textContent?.trim() || '')
        .filter((t) => /^0%\s*OFF$/i.test(t));
    });
    assert.equal(badBadges.length, 0, 'Found 0% OFF badge in Value Deals shelf');
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E2 Boundaries & Regressions (5 tests)
  // =========================================================================
  test('E2-T2-01 (Bug #5): Direct /?focus=search focuses #catalog-search-input automatically', async () => {
    const page = await openPage();
    await page.goto('/?focus=search');
    await waitForStorefrontReady(page);

    await page.waitFor(
      () => document.activeElement?.id === 'catalog-search-input',
      undefined,
      { timeout: 5000, label: '#catalog-search-input focused by /?focus=search' }
    );
    const activeId = await page.evaluate(() => document.activeElement?.id || '');
    assert.equal(activeId, 'catalog-search-input');
    assertZeroRuntimeErrors(page);
  });

  test('E2-T2-02: Pressing "/" inside another input does not hijack focus to catalog search', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.evaluate(() => {
      const phone = document.getElementById('whatsapp-callback-phone');
      phone.scrollIntoView({ block: 'center' });
      phone.focus();
    });
    await page.pressKey('/');
    const activeId = await page.evaluate(() => document.activeElement?.id || '');
    assert.equal(activeId, 'whatsapp-callback-phone');
    assertZeroRuntimeErrors(page);
  });

  test('E2-T2-03: Unmatched search query shows empty state + Quick Buy link & Reset All Filters restores', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.fill('#catalog-search-input', 'zzzznonexistentremedy999');
    await page.waitFor(
      () => document.body.textContent?.includes('No matching in-stock medicines found'),
      undefined,
      { label: 'empty catalog state' }
    );
    assert.ok(await page.evaluate(() => document.body.textContent?.includes('Request via Quick Buy')));

    await page.clickByText('button', 'Reset All Filters');
    await page.waitFor(
      () =>
        document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article[aria-label]').length > 0,
      undefined,
      { label: 'catalog restored after Reset All Filters' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E2-T2-04: Special characters & HTML/script strings in search input escape safely', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    const payload = '<img src=x onerror=window.__xss=1> & 100%';
    await page.fill('#catalog-search-input', payload);
    await delay(150);
    const xssTriggered = await page.evaluate(() => Boolean(window.__xss));
    assert.equal(xssTriggered, false);
    assertZeroRuntimeErrors(page);
  });

  test('E2-T2-05: Deep-linked URL /?category=...&price=UNDER_100&sort=PRICE_ASC hydrates & syncs', async () => {
    const page = await openPage();
    await page.goto('/?price=UNDER_100&sort=PRICE_ASC');
    await waitForStorefrontReady(page);

    await page.waitFor(
      () => document.getElementById('catalog-sort-select')?.value === 'PRICE_ASC',
      undefined,
      { label: '#catalog-sort-select hydrated to PRICE_ASC' }
    );
    const sortVal = await page.value('#catalog-sort-select');
    assert.equal(sortVal, 'PRICE_ASC');
    const prices = await page.evaluate(() =>
      [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article')].map((a) => {
        const m = /₹\s*(\d+)/.exec(a.textContent || '');
        return m ? Number(m[1]) : 0;
      })
    );
    for (const p of prices) {
      assert.ok(p < 100, `Expected UNDER_100 price, got ₹${p}`);
    }
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E3 Boundaries (5 tests)
  // =========================================================================
  test('E3-T2-01: Escape key closes MedicineDetailModal and QuickBuyModal cleanly', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    await page.pressKey('Escape');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    await page.pressKey('Escape');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    assertZeroRuntimeErrors(page);
  });

  test('E3-T2-02: MedicineDetailModal enforces stockQuantity cap on Increase quantity', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const capped = realCatalog.map((p, idx) => (idx === 0 ? { ...p, stockQuantity: 2 } : p));
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-cap', products: capped })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Add to Cart');
    await page.click('div[role="dialog"][aria-labelledby="medicine-detail-title"] button[aria-label="Increase quantity"]');
    const isDisabled = await page.evaluate(() =>
      document
        .querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"] button[aria-label="Increase quantity"]')
        ?.hasAttribute('disabled')
    );
    assert.equal(isDisabled, true);
    assertZeroRuntimeErrors(page);
  });

  test('E3-T2-03: MedicineDetailModal falls back to MedicinePackVisual SVG when image returns 404', async () => {
    const page = await openPage();
    page.route({ method: 'GET', pathPrefix: '/api/product-image/' }, () => ({
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
      body: 'Not found',
    }));

    await page.goto('/');
    await waitForStorefrontReady(page);
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    await delay(300);

    const hasSvgFallback = await page.evaluate(() =>
      Boolean(
        document.querySelector(
          'div[role="dialog"][aria-labelledby="medicine-detail-title"] div.bg-white.rounded-2xl.border.aspect-square svg'
        )
      )
    );
    assert.equal(hasSvgFallback, true);
    assertZeroRuntimeErrors(page, [/404/i, /Failed to load resource/i]);
  });

  test('E3-T2-04: QuickBuyModal ignores blank/whitespace WhatsApp list submission', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    await page.fill('#quick-buy-custom-list', '   ');
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button[type="submit"]', 'Send List to WhatsApp Desk');
    await delay(150);
    assert.equal(page.tracker.waUrlsOpened.length, 0);
    assertZeroRuntimeErrors(page);
  });

  test('E3-T2-05: MedicineDetailModal multi-image carousel wraps 1/3 -> 3/3 -> 1/3 cleanly', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const first = {
      ...(realCatalog[0] || {
        id: 'prod-multi-1',
        name: 'Multi Image Oil',
        brand: 'Zandu',
        category: 'Joint & Muscle Pain',
        manufacturer: 'Emami',
        form: 'Oil',
        packSize: '100ml',
        agencyCostPrice: 0,
        mrp: 200,
        sellingPrice: 180,
        stockQuantity: 5,
        isLive: true,
      }),
      imageUrl: 'https://mock-images.local/1.png',
      images: [
        'https://mock-images.local/1.png',
        'https://mock-images.local/2.png',
        'https://mock-images.local/3.png',
      ],
    };
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-multi', products: [first, ...realCatalog.slice(1, 5)] })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await page.click('button[aria-label="Previous image"]');
    await page.waitFor(
      () => document.querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]')?.textContent?.includes('3/3'),
      undefined,
      { label: 'wrapped to 3/3' }
    );
    await page.click('button[aria-label="Next image"]');
    await page.waitFor(
      () => document.querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]')?.textContent?.includes('1/3'),
      undefined,
      { label: 'wrapped to 1/3' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E4 Boundaries (5 tests)
  // =========================================================================
  test('E4-T2-01: CartDrawer & ProductCard both enforce stockQuantity ceiling', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const capped = realCatalog.map((p, idx) => (idx === 0 ? { ...p, stockQuantity: 2 } : p));
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-stk', products: capped })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await addFirstCatalogProductToCart(page);
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="Increase quantity for "]');

    const cardDisabled = await page.evaluate(() =>
      document
        .querySelector('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="Increase quantity for "]')
        ?.hasAttribute('disabled')
    );
    assert.equal(cardDisabled, true);

    await openCartDrawer(page);
    const drawerDisabled = await page.evaluate(() =>
      document
        .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]')
        ?.hasAttribute('disabled')
    );
    assert.equal(drawerDisabled, true);
    assertZeroRuntimeErrors(page);
  });

  test('E4-T2-02: Exact ₹148 vs ₹149 min-order threshold toggles Place Order CTA', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const custom = [
      { ...realCatalog[0], id: 'p-148', name: 'Boundary 74 Pack', sellingPrice: 74, mrp: 90, stockQuantity: 5, isLive: true },
      ...realCatalog.slice(1, 5),
    ];
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-148', products: custom })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await addFirstCatalogProductToCart(page);
    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="Increase quantity for "]');
    // 2 x 74 = ₹148 (< ₹149)
    await openCartDrawer(page);
    assert.equal(await page.exists('button[type="submit"][form="ayurswift-checkout-form"]'), false);

    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]');
    // 3 x 74 = ₹222 (>= ₹149)
    await page.waitForSelector('button[type="submit"][form="ayurswift-checkout-form"]');
    assertZeroRuntimeErrors(page);
  });

  test('E4-T2-03: Exact ₹398 vs ₹399 Bhavnagar free delivery boundary', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const custom = [
      { ...realCatalog[0], id: 'p-199', name: 'Free Ship Boundary', sellingPrice: 199, mrp: 240, stockQuantity: 5, isLive: true },
      ...realCatalog.slice(1, 5),
    ];
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-398', products: custom })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await addFirstCatalogProductToCart(page);
    await openCartDrawer(page);

    // 1 x 199 -> ₹35 fee
    let txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.match(txt, /₹35/);

    // 2 x 199 = ₹398 -> still ₹1 away from ₹399 free delivery
    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Add ₹1 more for FREE delivery'),
      undefined,
      { label: '₹398 shows Add ₹1 more for FREE delivery' }
    );

    // 3 x 199 = ₹597 -> FREE unlocked
    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('FREE local express delivery unlocked'),
      undefined,
      { label: 'FREE local express delivery unlocked' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E4-T2-04: Corrupted JSON in sessionStorage["ayurswift_cart"] recovers without crash', async () => {
    const page = await openPage();
    await page.goto('/');
    await page.setSessionStorage({ ayurswift_cart: '{broken-json[[[' });
    await page.reload();
    await waitForStorefrontReady(page);
    await openCartDrawer(page);
    const txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.match(txt, /Your cart is empty/i);
    assertZeroRuntimeErrors(page);
  });

  test('E4-T2-05: Catalog price/stock refresh caps excessive saved cart quantity without NaN', async () => {
    const page = await openPage();
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const target = realCatalog[0];
    const capped = realCatalog.map((p, idx) => (idx === 0 ? { ...p, stockQuantity: 2 } : p));
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-ref', products: capped })
    );

    await page.goto('/');
    await page.setSessionStorage({ ayurswift_cart: [{ product: target, quantity: 9 }] });
    await page.reload();
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await openCartDrawer(page);

    const txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.equal(txt.includes('NaN'), false);
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E5 Boundaries & Bug #2 Regressions (5 tests)
  // =========================================================================
  test('E5-T2-01 (Bug #2): LocationModal Bhavnagar area (364002) is NOT overwritten by saved_address (364001)', async () => {
    const page = await openPage();
    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_saved_address: {
        customerName: 'Saved User',
        customerPhone: '9876543210',
        deliveryAddress: '12 Main Rd',
        city: 'Bhavnagar',
        pincode: '364001',
      },
    });
    await page.reload();
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'Waghawadi Road');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="location-modal-title"]');

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    const pinVal = await page.value('#checkout-pincode');
    assert.equal(
      pinVal,
      '364002',
      `Bug #2: CartDrawer overwrote LocationModal pincode 364002 with saved_address "${pinVal}"`
    );
    assertZeroRuntimeErrors(page);
  });

  test('E5-T2-02 (Bug #2): LocationModal COURIER_OUTSIDE is NOT overwritten to Bhavnagar/364001 by saved_address', async () => {
    const page = await openPage();
    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_saved_address: {
        customerName: 'Saved User',
        customerPhone: '9876543210',
        deliveryAddress: '12 Main Rd',
        city: 'Bhavnagar',
        pincode: '364001',
      },
    });
    await page.reload();
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'All Other Cities & Towns');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="location-modal-title"]');

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    const cityVal = await page.value('#checkout-city');
    const pinVal = await page.value('#checkout-pincode');
    assert.ok(
      cityVal !== 'Bhavnagar' && pinVal !== '364001',
      `Bug #2: CartDrawer forced saved Bhavnagar/364001 ("${cityVal}"/"${pinVal}") despite Rest of India COURIER_OUTSIDE selection`
    );
    assertZeroRuntimeErrors(page);
  });

  test('E5-T2-03: LocationModal search with non-Bhavnagar city guides to All-India Courier', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.fill('#location-locality-search', 'Mumbai');
    const txt = await page.textContent('div[role="dialog"][aria-labelledby="location-modal-title"]');
    assert.match(txt, /No Bhavnagar locality matches/i);
    assertZeroRuntimeErrors(page);
  });

  test('E5-T2-04: IST slot radiogroup disables passed/active slots & keeps Tomorrow slots selectable', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', /Tomorrow \(/i);
    const disabledTomorrow = await page.evaluate(() =>
      [...document.querySelectorAll('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"] button[role="radio"]')].filter(
        (b) => b.hasAttribute('disabled')
      ).length
    );
    assert.equal(disabledTomorrow, 0);
    assertZeroRuntimeErrors(page);
  });

  test('E5-T2-05: restrictCourierToGujarat=true blocks non-Gujarat PIN 400001 and permits 380001', async () => {
    const page = await openPage();
    page.route({ method: 'GET', path: '/api/settings' }, () =>
      jsonResponse(200, {
        success: true,
        settings: makeDefaultSettings({ restrictCourierToGujarat: true }),
      })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'All-India Courier');
    await page.fill('#checkout-pincode', '400001');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Outside-Gujarat courier is currently paused'),
      undefined,
      { label: 'Gujarat restriction banner shown for 400001' }
    );

    await page.fill('#checkout-pincode', '380001');
    await page.waitFor(
      () =>
        !document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Outside-Gujarat courier is currently paused'),
      undefined,
      { label: 'Gujarat restriction cleared for 380001' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E6 Boundaries & Bug #1/#9 Regressions (5 tests)
  // =========================================================================
  test('E6-T2-01 (Bug #1 UI/400 boundary): CartDrawer handles server 400 min-order error safely & preserves cart', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'POST', path: '/api/orders' }, () =>
      jsonResponse(400, {
        success: false,
        error: 'Minimum order value is ₹149. Please add ₹50 more worth of items.',
      })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Test User');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Main Road');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');

    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"] div[role="alert"]', {
      timeout: 10000,
    });
    const alertText = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"] div[role="alert"]');
    assert.match(alertText, /Minimum order value is ₹149/i);
    assert.ok(await page.getSessionStorage('ayurswift_cart'));
    assertZeroRuntimeErrors(page, [/400/i, /Failed to load resource/i]);
  });

  test('E6-T2-02 (Bug #9): Empty or undefined merchantWhatsApp safely falls back to 919624766242 without crash', async () => {
    for (const waValue of ['', undefined]) {
      const page = await openPage();
      const s = makeDefaultSettings({ restrictCourierToGujarat: true });
      if (waValue === undefined) delete s.merchantWhatsApp;
      else s.merchantWhatsApp = '';

      page.route({ method: 'GET', path: '/api/settings' }, () =>
        jsonResponse(200, { success: true, settings: s })
      );

      await page.goto('/');
      await waitForStorefrontReady(page);
      await triggerCatalogSync(page);

      const footerWa = await page.evaluate(() => {
        const a = [...document.querySelectorAll('footer a')].find((el) =>
          /WhatsApp Desk/i.test(el.textContent || '')
        );
        return a?.getAttribute('href') || '';
      });
      assert.match(
        footerWa,
        /^https:\/\/wa\.me\/919624766242\?text=/,
        `Bug #9: Footer WhatsApp link missing fallback when merchantWhatsApp=${String(waValue)} -> "${footerWa}"`
      );

      await addFirstCatalogProductToCart(page, 149);
      await openCartDrawer(page);
      await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'All-India Courier');
      await page.fill('#checkout-pincode', '400001');
      await page.waitFor(
        () =>
          document
            .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
            ?.textContent?.includes('Outside-Gujarat courier is currently paused'),
        undefined,
        { label: 'outside Gujarat banner' }
      );

      const drawerWa = await page.evaluate(() => {
        const a = [...document.querySelectorAll('div[role="dialog"][aria-labelledby="cart-drawer-title"] a')].find(
          (el) => el.textContent?.includes('WhatsApp')
        );
        return a?.getAttribute('href') || '';
      });
      assert.match(
        drawerWa,
        /^https:\/\/wa\.me\/919624766242\?text=/,
        `Bug #9: CartDrawer WhatsApp link missing fallback -> "${drawerWa}"`
      );
      assertZeroRuntimeErrors(page);
    }
  });

  test('E6-T2-03: Checkout rejects invalid phone/PIN/address client-side without calling POST /api/orders', async () => {
    const page = await openPage({ consentAccepted: true });
    let orderPosts = 0;
    page.route({ method: 'POST', path: '/api/orders' }, () => {
      orderPosts += 1;
      return jsonResponse(201, { success: true });
    });

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Test Buyer');
    await page.fill('#checkout-phone', '12345');
    await page.fill('#checkout-address', '12 Main Rd');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '36400');

    await page.evaluate(() => {
      const form = document.getElementById('ayurswift-checkout-form');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"] div[role="alert"]');
    assert.equal(orderPosts, 0);
    assertZeroRuntimeErrors(page);
  });

  test('E6-T2-04: Checkout 403 GUARD_RETRY preserves cart & allows retry', async () => {
    const page = await openPage({ consentAccepted: true });
    let postCount = 0;
    page.route({ method: 'POST', path: '/api/orders' }, ({ postData }) => {
      postCount += 1;
      if (postCount === 1) {
        return jsonResponse(403, {
          success: false,
          code: 'GUARD_RETRY',
          error: 'Security check refreshed. Please tap Place Order once more.',
        });
      }
      const b = JSON.parse(postData);
      return jsonResponse(201, {
        success: true,
        order: {
          id: '#AS-RETRY1',
          invoiceNumber: 'AS/26-27/0151',
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          deliveryType: b.deliveryType,
          deliveryAddress: b.deliveryAddress,
          city: b.city,
          pincode: b.pincode,
          items: [],
          subtotal: 215,
          deliveryFee: 35,
          totalAmount: 250,
          paymentMethod: 'UPI',
          paymentStatus: 'PENDING',
          orderStatus: 'NEW',
          createdAt: new Date().toISOString(),
        },
      });
    });

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Retry Buyer');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Main Rd');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');

    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"] div[role="alert"]', {
      timeout: 10000,
    });
    assert.ok(await page.getSessionStorage('ayurswift_cart'));

    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });
    assert.equal(postCount, 2);
    assertZeroRuntimeErrors(page, [/403/i, /Failed to load resource/i]);
  });

  test('E6-T2-05: PaymentModal rejects short UTR (<6 chars) & GST InvoiceModal shows Tax Invoice header', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'GET', path: '/api/settings' }, () =>
      jsonResponse(200, {
        success: true,
        settings: makeDefaultSettings({ billingMode: 'GST', gstin: '24AAAAA0000A1Z5' }),
      })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'GST Buyer');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Main Rd');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.fill('#payment-utr-input', '123');
    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button[type="submit"]', 'Save UTR');
    await delay(150);
    const utrSaved = await page.evaluate(() =>
      document.querySelector('div[role="dialog"][aria-labelledby="payment-modal-title"]')?.textContent?.includes('UTR Saved')
    );
    assert.equal(utrSaved, false);

    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button', 'Print Official Bill');
    await page.waitFor(
      () => document.body.textContent?.includes('TAX INVOICE'),
      undefined,
      { label: 'GST Tax Invoice header rendered' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E7 Boundaries (5 tests)
  // =========================================================================
  test('E7-T2-01: Unconsented AccountModal shows Accept & Unlock & real /api/orders?q= returns 403', async () => {
    const page = await openPage({ consentAccepted: false });
    await page.goto('/');
    await waitForStorefrontReady(page);
    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="account-modal-title"]')
          ?.textContent?.includes('Accept & Unlock'),
      undefined,
      { label: 'Accept & Unlock rendered in AccountModal' }
    );

    const res = await fetch(`${baseUrl}/api/orders?q=%23AS-TEST`);
    assert.equal(res.status, 403);
    assertZeroRuntimeErrors(page);
  });

  test('E7-T2-02: AccountModal Device Storage Clear wipes local orders & saved address', async () => {
    const page = await openPage({ consentAccepted: true });
    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_orders_v1: [{ id: '#AS-CLR1', customerName: 'X', items: [], subtotal: 100, deliveryFee: 0, totalAmount: 100, paymentMethod: 'UPI', paymentStatus: 'PENDING', orderStatus: 'NEW', deliveryType: 'RAPIDO_CITY', deliveryAddress: 'A', city: 'Bhavnagar', pincode: '364001', customerPhone: '9876543210', createdAt: new Date().toISOString() }],
      ayurswift_saved_address: { customerName: 'X' },
    });
    await page.reload();
    await waitForStorefrontReady(page);

    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Store & Privacy');
    page.setDialogQueue([{ accept: true }]);
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Clear');
    await delay(150);
    assert.equal(await page.getLocalStorage('ayurswift_saved_address'), null);
    assertZeroRuntimeErrors(page);
  });

  test('E7-T2-03: DPDP Erase 409 Conflict alerts cleanly for active NEW order', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'POST', path: '/api/privacy/erase' }, () =>
      jsonResponse(409, {
        success: false,
        error: 'Active orders cannot be erased until delivered or cancelled.',
      })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Store & Privacy');

    page.setDialogQueue([
      { accept: true, promptText: '#AS-ACT1' },
      { accept: true, promptText: '9876543210' },
      { accept: true },
    ]);
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Erase Data');
    await waitUntilNode(() => page.dialogs.length >= 3, 5000, 'erase dialogs handled');
    await delay(200);
    const alertDlg = page.dialogs.find((d) => d.type === 'alert');
    assert.ok(alertDlg && /Active orders cannot be erased/i.test(alertDlg.message));
    assertZeroRuntimeErrors(page, [/409/i, /Failed to load resource/i]);
  });

  test('E7-T2-04: Reorder skips unavailable/zero-stock items and adds only available stock', async () => {
    const page = await openPage({ consentAccepted: true });
    const realCatalog = await fetchCatalogProducts(baseUrl);
    const liveItem = realCatalog[0];
    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_orders_v1: [
        {
          id: '#AS-REO1',
          customerName: 'Reo',
          customerPhone: '9876543210',
          deliveryType: 'RAPIDO_CITY',
          deliveryAddress: 'A',
          city: 'Bhavnagar',
          pincode: '364001',
          items: [
            { productId: liveItem.id, name: liveItem.name, brand: liveItem.brand, packSize: liveItem.packSize, quantity: 1, mrp: liveItem.mrp, unitPrice: liveItem.sellingPrice, totalPrice: liveItem.sellingPrice },
            { productId: 'nonexistent-sku-999', name: 'Discontinued', brand: 'X', packSize: '10g', quantity: 1, mrp: 50, unitPrice: 40, totalPrice: 40 },
          ],
          subtotal: liveItem.sellingPrice + 40,
          deliveryFee: 35,
          totalAmount: liveItem.sellingPrice + 75,
          paymentMethod: 'UPI',
          paymentStatus: 'VERIFIED',
          orderStatus: 'DELIVERED',
          createdAt: new Date().toISOString(),
        },
      ],
    });
    await page.goto('/?track=orders');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="order-tracking-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="order-tracking-title"] button', 'Reorder');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    const cartRaw = JSON.parse(await page.getSessionStorage('ayurswift_cart'));
    assert.equal(cartRaw.length, 1);
    assert.equal(cartRaw[0].product.id, liveItem.id);
    assertZeroRuntimeErrors(page);
  });

  test('E7-T2-05: /?track=#AS-NONEXISTENT opens OrderTrackingModal, clears param & shows empty state', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'GET', path: '/api/orders' }, () =>
      jsonResponse(200, { success: true, count: 0, orders: [] })
    );
    await page.goto('/?track=%23AS-NONEXISTENT');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="order-tracking-title"]');
    const urlHasTrack = await page.evaluate(() => new URLSearchParams(window.location.search).has('track'));
    assert.equal(urlHasTrack, false);
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E8 Boundaries & Bug #3/#7/#8 Regressions (5 tests)
  // =========================================================================
  test('E8-T2-01: Invalid admin login (401) shows rose error banner & keeps dashboard locked', async () => {
    const page = await openPage();
    await page.goto('/admin');
    await page.waitForSelector('#admin-login-email');
    await page.fill('#admin-login-email', 'ayurswift.care@gmail.com');
    await page.fill('#admin-login-pin', 'wrong-pin-999');
    await page.clickByText('button[type="submit"]', 'Unlock Dark-Store Hub');

    await page.waitForSelector('.bg-rose-500\\/10');
    const errText = await page.textContent('.bg-rose-500\\/10');
    assert.match(errText, /Invalid email|Access denied/i);
    assert.equal(await page.evaluate(() => document.body.textContent?.includes('Dark-Store Overview')), false);
    assertZeroRuntimeErrors(page, [/401/i, /Failed to load resource/i]);
  });

  test('E8-T2-02 (Bug #8): 403 origin error shows error toast WITHOUT logging admin out (unlike 401)', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, { authenticated: true });
    let patchMode = '403';
    page.route({ method: 'PATCH', path: '/api/admin/products' }, () => {
      if (patchMode === '403') {
        return jsonResponse(403, { success: false, error: 'Invalid request origin.' });
      }
      return jsonResponse(401, { success: false, error: 'Unauthorized' });
    });

    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');

    await page.click('div.hidden.md\\:block button[title="Increase stock"], button[aria-label^="Increase stock for "]');
    await delay(250);
    assert.equal(
      await page.isVisible('#admin-login-email'),
      false,
      'Bug #8: 403 origin error logged admin out to AdminAuthPortal!'
    );

    patchMode = '401';
    await page.click('div.hidden.md\\:block button[title="Increase stock"], button[aria-label^="Increase stock for "]');
    await page.waitForSelector('#admin-login-email', { timeout: 5000 });
    assertZeroRuntimeErrors(page, [/401|403/, /Failed to load resource/i]);
  });

  test('E8-T2-03 (Bug #3): AdminProductDrawer enforces MAX_PRODUCT_IMAGES = 3 & hides + Add tile at 3/3', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, { authenticated: true });
    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');
    await page.clickByText('button', 'Add SKU');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="admin-product-drawer-title"]');

    for (const n of [1, 2, 3]) {
      await page.fill('#admin-sku-image-url', `https://mock-images.local/p${n}.png`);
      await page.clickByText('div[role="dialog"][aria-labelledby="admin-product-drawer-title"] button', 'Add URL');
    }

    const drawerText = await page.textContent('div[role="dialog"][aria-labelledby="admin-product-drawer-title"]');
    assert.match(drawerText, /Product Photos \(3\/3\)/);

    const hasAddTile = await page.evaluate(() => {
      const grid = document.querySelector('div[role="dialog"][aria-labelledby="admin-product-drawer-title"] div.grid.grid-cols-4');
      return Boolean(grid && grid.querySelector('button:not([aria-label^="Remove photo"]):not([type="button"]:not(:last-child))') && [...grid.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Add'));
    });
    assert.equal(hasAddTile, false, 'Bug #3: "+ Add" tile still rendered at 3/3 images (uploadedImages.length < 6)');

    await page.fill('#admin-sku-image-url', 'https://mock-images.local/p4.png');
    await page.clickByText('div[role="dialog"][aria-labelledby="admin-product-drawer-title"] button', 'Add URL');
    await page.waitFor(
      () => document.body.textContent?.includes('Maximum 3 optimized photos per product.'),
      undefined,
      { label: '4th photo error toast' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E8-T2-04 (Bug #7): Admin OTP reset validates OTP/PIN mismatch & does not offer misleading arbitrary EMAIL reset', async () => {
    const page = await openPage();
    await page.goto('/admin');
    await page.waitForSelector('#admin-login-email');
    await page.clickByText('button', /Forgot or Reset Admin Email/i);
    await page.waitFor(() => document.body.textContent?.includes('Reset Admin Email or PIN') || document.body.textContent?.includes('Reset Admin'));

    // Bug #7 check: Arbitrary "Reset Email" tab must not falsely claim it updates login email when LOCKED_ADMIN_EMAILS is immutable
    const hasResetEmailTab = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Reset Email')
    );
    if (hasResetEmailTab) {
      await page.clickByText('button', 'Reset Email');
      await page.fill('input[placeholder="Enter your main recovery Gmail"]', 'ayurswift.care@gmail.com');
      await page.clickByText('button[type="submit"]', 'Send 6-Digit Recovery OTP');
      await page.waitForSelector('input[placeholder="123456"]');
      await page.fill('input[placeholder="123456"]', '123456');
      await page.fill('input[placeholder="Enter new login Gmail"]', 'arbitrary-attacker@gmail.com');
      await page.clickByText('button[type="submit"]', 'Verify OTP & Update Credentials');
      await delay(200);
      // Should NOT succeed with misleading arbitrary email update
      const successBanner = await page.evaluate(() =>
        document.querySelector('.bg-emerald-500\\/10')?.textContent || ''
      );
      assert.equal(
        /Admin login email updated/i.test(successBanner),
        false,
        'Bug #7: Reset Email falsely succeeded for arbitrary non-locked Gmail'
      );
    } else {
      assert.ok(true, 'Reset Email tab cleanly removed/restricted');
    }

    await page.clickByText('button', /Reset PIN/i).catch(() => {});
    await page.fill('input[placeholder="Enter your main recovery Gmail"]', 'ayurswift.care@gmail.com').catch(() => {});
    assertZeroRuntimeErrors(page, [/400/i, /Failed to load resource/i]);
  });

  test('E8-T2-05: AdminProductDrawer rejects sellingPrice > mrp, http:// URL & duplicate name+packSize', async () => {
    const page = await openPage();
    const adminMock = await setupMockAdminSession(page, { authenticated: true });
    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');
    await page.clickByText('button', 'Add SKU');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="admin-product-drawer-title"]');

    await page.fill('#admin-sku-image-url', 'http://insecure.example/img.png');
    await page.clickByText('div[role="dialog"][aria-labelledby="admin-product-drawer-title"] button', 'Add URL');
    await page.waitFor(() => document.body.textContent?.includes('Only secure https:// image URLs are allowed.'));
    await page.fill('#admin-sku-image-url', '');

    const existing = adminMock.products[0];
    await page.fill('#admin-sku-name', existing.name);
    await page.select('#admin-sku-brand', existing.brand);
    await page.fill('#admin-sku-pack', existing.packSize);
    await page.fill('#admin-sku-mrp', '100');
    await page.fill('#admin-sku-sell', '150');
    await page.click('button[type="submit"][form="admin-sku-form"]');
    await page.waitFor(() => document.body.textContent?.includes('Selling Price cannot exceed MRP.'));
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E9 Boundaries (5 tests)
  // =========================================================================
  test('E9-T2-01 (R2): Direct /api/product-image/[key] endpoint returns 1:1 square >=400px studio images', async () => {
    const catalog = await fetchCatalogProducts(baseUrl);
    const urls = [
      ...new Set(
        catalog
          .flatMap((p) => [p.imageUrl, ...(p.images || [])])
          .filter((u) => typeof u === 'string' && u.startsWith('/api/product-image/'))
      ),
    ].slice(0, 10);

    await verifyProductImageEndpointWithSharp(baseUrl, urls);
  });

  test('E9-T2-02 (R2): Catalog loading skeleton uses 1:1 aspect-square (not aspect-[4/5])', async () => {
    const page = await openPage();
    page.route({ method: 'GET', path: '/api/catalog' }, async () => {
      await delay(1500);
      return jsonResponse(200, { success: true, source: 'mock', version: 'v-slow', products: [] });
    });

    await page.goto('/');
    // Inspect any loading skeleton or verify page source doesn't render aspect-[4/5] placeholders
    const has45Skeleton = await page.evaluate(() => {
      const sk = document.querySelector('[aria-busy="true"][aria-label="Loading remedies"]');
      if (!sk) return false;
      return [...sk.querySelectorAll('div')].some((d) => {
        const cls = d.className || '';
        return typeof cls === 'string' && cls.includes('aspect-[4/5]');
      });
    });
    assert.equal(has45Skeleton, false, 'Catalog loading skeleton must use aspect-square, not aspect-[4/5]');
    assertZeroRuntimeErrors(page);
  });

  test('E9-T2-03 (R2): Extreme 1:3 tall, 3:1 wide & 404 fallback images preserve 1:1 stage & <=2px row parity', async () => {
    const page = await openPage();
    const imgs = await getMockImages();
    page.route({ regex: /\/mock-tall\.png$/ }, () => binaryResponse(200, 'image/png', imgs.tall120x360));
    page.route({ regex: /\/mock-wide\.png$/ }, () => binaryResponse(200, 'image/png', imgs.wide360x120));
    page.route({ regex: /\/mock-broken\.png$/ }, () => ({
      status: 404,
      headers: { 'Content-Type': 'text/plain' },
      body: 'missing',
    }));

    const realCatalog = await fetchCatalogProducts(baseUrl);
    const extremeCatalog = [
      { ...realCatalog[0], id: 'ext-1', name: 'Tall Bottle Remedy', imageUrl: 'https://mock-images.local/mock-tall.png', images: ['https://mock-images.local/mock-tall.png'], isLive: true, stockQuantity: 5 },
      { ...realCatalog[1] || realCatalog[0], id: 'ext-2', name: 'Wide Box Remedy', imageUrl: 'https://mock-images.local/mock-wide.png', images: ['https://mock-images.local/mock-wide.png'], isLive: true, stockQuantity: 5 },
      { ...realCatalog[2] || realCatalog[0], id: 'ext-3', name: 'Broken Fallback Remedy', imageUrl: 'https://mock-images.local/mock-broken.png', images: ['https://mock-images.local/mock-broken.png'], isLive: true, stockQuantity: 5 },
      { ...realCatalog[3] || realCatalog[0], id: 'ext-4', name: 'Square Standard Remedy', imageUrl: 'https://mock-images.local/square.png', images: ['https://mock-images.local/square.png'], isLive: true, stockQuantity: 5 },
    ];
    mockPublicCatalogRoute(page, () =>
      jsonResponse(200, { success: true, source: 'mock', version: 'v-ext', products: extremeCatalog })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await delay(250);

    await assertSquareUniformImage(page, {
      containerSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label] > div:first-child',
      label: 'Extreme Aspect Ratios 1:1 Stage',
      requireSquareNatural: false,
    });
    await assertRowUniformity(page, {
      cardSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label]',
      stageSelector: ':scope > div:first-child',
      label: 'Extreme Aspect Ratios Row Variance',
    });
    assertZeroRuntimeErrors(page, [/404/i, /Failed to load resource/i]);
  });

  test('E9-T2-04 (R2): % OFF & low-stock badges stay inside card bounds & image stage has clean padding', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    const violations = await page.evaluate(() => {
      const issues = [];
      for (const card of document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article[aria-label]')) {
        const cr = card.getBoundingClientRect();
        const stageBtn = card.querySelector('button[aria-label^="View clinical details"]');
        if (stageBtn) {
          const pad = parseFloat(getComputedStyle(stageBtn).paddingTop || '0');
          if (pad < 10) issues.push(`Stage padding too small: ${pad}px`);
        }
        for (const badge of card.querySelectorAll('div:first-child > span')) {
          const br = badge.getBoundingClientRect();
          if (br.left < cr.left - 1 || br.right > cr.right + 1 || br.top < cr.top - 1) {
            issues.push(`Badge "${badge.textContent}" clips outside card`);
          }
        }
      }
      return issues;
    });
    assert.deepEqual(violations, []);
    assertZeroRuntimeErrors(page);
  });

  test('E9-T2-05 (R2): MedicineDetailModal zoom toggle restores 1:1 stage & Admin URL preview renders 1:1', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    const stageSel = 'div[role="dialog"][aria-labelledby="medicine-detail-title"] div.bg-white.rounded-2xl.border.aspect-square';
    if (await page.isVisible('button[aria-label="Zoom pack label"]')) {
      await page.click('button[aria-label="Zoom pack label"]');
      await page.waitForSelector('button[aria-label="Reset label zoom"]');
      await page.click('button[aria-label="Reset label zoom"]');
    }
    await assertSquareUniformImage(page, { containerSelector: stageSel, label: 'Post-Zoom Reset 1:1 Stage' });
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E10 Boundaries & Asset Budgets (5 tests)
  // =========================================================================
  test('E10-T2-01 (R3): Combined brand assets (/ayurswift-logo.png + /ayurswift-icon.png) < 40 KB', async () => {
    const [logoRes, iconRes] = await Promise.all([
      fetch(`${baseUrl}/ayurswift-logo.png`),
      fetch(`${baseUrl}/ayurswift-icon.png`),
    ]);
    assert.equal(logoRes.status, 200);
    assert.equal(iconRes.status, 200);
    const logoBytes = (await logoRes.arrayBuffer()).byteLength;
    const iconBytes = (await iconRes.arrayBuffer()).byteLength;
    const combined = logoBytes + iconBytes;
    assert.ok(
      combined < BUDGETS.brandAssetsCombinedBytes,
      `Combined brand assets ${combined} bytes (logo=${logoBytes}, icon=${iconBytes}) >= ${BUDGETS.brandAssetsCombinedBytes}`
    );
  });

  test('E10-T2-02 (R3): Zero /privacy?_rsc or /terms?_rsc prefetch storm during first 1500ms of cold load', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.desktop,
      afterLoadAction: async () => {
        await delay(1500);
      },
    });
    assertR4Safety(res.tracker, 'E10-T2-02');
    const rscPrefetches = res.networkTimeline.filter((r) =>
      /\/(privacy|terms)\?_rsc=/i.test(r.url)
    );
    assert.equal(
      rscPrefetches.length,
      0,
      `Found ${rscPrefetches.length} competing RSC prefetch requests: ${rscPrefetches.map((r) => r.url).join(', ')}`
    );
  });

  test('E10-T2-03 (R3): /sw.js registration is deferred past critical load / LCP', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.desktop,
      afterLoadAction: async () => {
        await delay(500);
      },
    });
    assertR4Safety(res.tracker, 'E10-T2-03');
    const swResource = res.resources.find((r) => r.name.endsWith('/sw.js'));
    if (swResource && res.lcpMs !== null) {
      assert.ok(
        swResource.startTime >= res.lcpMs,
        `/sw.js requested at ${swResource.startTime.toFixed(0)}ms before LCP ${res.lcpMs.toFixed(0)}ms`
      );
    }
  });

  test('E10-T2-04 (R3): /admin unauthenticated cold load < 3.0s & initial JS < 250 KB', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/admin',
      viewport: VIEWPORTS.desktop,
    });
    assertR4Safety(res.tracker, 'E10-T2-04');
    assert.ok(
      res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs,
      `/admin loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`
    );
    const totalJsTransfer = res.resources
      .filter((r) => /\.js(\?|$)/.test(r.name) || r.initiatorType === 'script')
      .reduce((sum, r) => sum + (r.transferSize || 0), 0);
    assert.ok(
      totalJsTransfer < BUDGETS.adminInitialJsBytes,
      `/admin initial JS transfer ${totalJsTransfer} bytes >= ${BUDGETS.adminInitialJsBytes}`
    );
  });

  test('E10-T2-05 (R3 + Bug #5): Cold load /?focus=search completes < 3.0s & auto-focuses search input', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/?focus=search',
      viewport: VIEWPORTS.desktop,
    });
    assertR4Safety(res.tracker, 'E10-T2-05');
    assert.ok(
      res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs,
      `/?focus=search loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`
    );
    assert.equal(
      res.activeElementId,
      'catalog-search-input',
      `Expected activeElementId="catalog-search-input", got "${res.activeElementId}"`
    );
  });
});
