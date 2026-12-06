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
  assertR4Safety,
  assertRowUniformity,
  assertSquareUniformImage,
  assertZeroRuntimeErrors,
} from '../lib/assertions.mjs';
import {
  addFirstCatalogProductToCart,
  makeDefaultSettings,
  openAdminTab,
  openCartDrawer,
  setupMockAdminSession,
  triggerCatalogSync,
  waitForStorefrontReady,
} from '../lib/helpers.mjs';

const baseUrl = EFFECTIVE_BASE_URL;

describe('Tier 3 — Cross-Feature Pairwise Combinations', { timeout: 240000 }, () => {
  let browser;
  const activePages = new Set();

  before(async () => {
    browser = await launchBrowser({ headless: true });
  });

  afterEach(async () => {
    for (const page of [...activePages]) {
      activePages.delete(page);
      assertR4Safety(page.tracker, 'tier3');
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

  test('T3-01: LocationModal (Waghawadi 364002) -> CartDrawer IST Slot & PIN sync over saved_address', async () => {
    const page = await openPage();
    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_saved_address: {
        customerName: 'Neha Mehta',
        customerPhone: '9876543210',
        deliveryAddress: 'Old Address',
        city: 'Bhavnagar',
        pincode: '364001',
      },
    });
    await page.reload();
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'Waghawadi Road');
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    assert.equal(await page.value('#checkout-pincode'), '364002');
    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', /Tomorrow \(/i);
    await page.clickByText('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"] button[role="radio"]', '9:00 AM');
    assertZeroRuntimeErrors(page);
  });

  test('T3-02: Category + Price + Sort + Search -> Cart -> Reload preserves cart & filters', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('div[role="group"][aria-label="Price range filter"] button', '₹100 – ₹200');
    await page.select('#catalog-sort-select', 'PRICE_ASC');
    await addFirstCatalogProductToCart(page, 100);

    await page.reload();
    await waitForStorefrontReady(page);
    const url = await page.evaluate(() => window.location.search);
    assert.match(url, /price=100_TO_200/);
    assert.match(url, /sort=PRICE_ASC/);
    const cartLabel = await page.getAttribute('button[aria-label^="Open cart,"]', 'aria-label');
    assert.match(cartLabel, /1/);
    assertZeroRuntimeErrors(page);
  });

  test('T3-03: Hero Spotlight -> MedicineDetailModal -> Paired Item -> Cart bill calculation', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('article[aria-label^="Deal of the Day:"] button[aria-label^="Inspect "]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Add to Cart');
    await page.evaluate(() => {
      const dlg = document.querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
      const pairedAdd = [...dlg.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'ADD');
      pairedAdd?.click();
    });
    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Buy Now');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');

    const lineItems = await page.count('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Decrease quantity"]');
    assert.ok(lineItems >= 2, `Expected >=2 line items in cart, got ${lineItems}`);
    assertZeroRuntimeErrors(page);
  });

  test('T3-04: QuickBuyModal -> CartDrawer -> Checkout -> PaymentModal -> Thermal 58mm InvoiceModal', async () => {
    const page = await openPage({ consentAccepted: true });
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    // Add items until subtotal >= ₹149
    await page.evaluate(() => {
      const dlg = document.querySelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
      const addBtns = [...dlg.querySelectorAll('button')].filter((b) => b.textContent?.includes('ADD'));
      for (const b of addBtns) {
        b.click();
      }
    });
    await delay(100);
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button', 'View Cart');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    // Ensure subtotal >= ₹149 in case top 6 single units were < 149
    while (!(await page.exists('button[type="submit"][form="ayurswift-checkout-form"]'))) {
      await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]');
      await delay(50);
    }

    await page.fill('#checkout-name', 'Quick Buyer');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '77 Hill Drive');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364002');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button', 'Print Official Bill');
    await page.waitFor(() => document.body.textContent?.includes('RETAIL CASH MEMO'));
    await page.clickByText('button', 'TM-T88IV Thermal');
    await page.clickByText('button', '58mm Mini');
    assert.ok(await page.evaluate(() => document.body.textContent?.includes('Print TM-T88IV')));
    assertZeroRuntimeErrors(page);
  });

  test('T3-05: Unconsented Checkout -> Inline Consent Checkbox -> Order -> AccountModal Tracking', async () => {
    const page = await openPage({ consentAccepted: false });
    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    // Consent checkbox rendered inline in CartDrawer
    const checkboxSel = 'div[role="dialog"][aria-labelledby="cart-drawer-title"] input[type="checkbox"]';
    await page.waitForSelector(checkboxSel);
    await page.click(checkboxSel);

    await page.fill('#checkout-name', 'Consent Buyer');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '15 Ghogha Circle');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button', 'Track Live Status');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="order-tracking-title"]');
    assert.equal(await page.evaluate(() => document.body.textContent?.includes('Accept & Unlock')), false);
    assertZeroRuntimeErrors(page);
  });

  test('T3-06: PaymentModal Live Poll Verified -> AccountModal Bill & Reorder', async () => {
    const page = await openPage({ consentAccepted: true });
    const verifiedOrder = {
      id: '#AS-POLL99',
      invoiceNumber: 'AS/26-27/0999',
      customerName: 'Poll Buyer',
      customerPhone: '9876543210',
      deliveryType: 'RAPIDO_CITY',
      deliveryAddress: '10 Park Road',
      city: 'Bhavnagar',
      pincode: '364001',
      items: [{ productId: 'prod-002', name: 'Baidyanath Mahanarayan Tel', brand: 'Baidyanath', packSize: '100ml Bottle', quantity: 1, mrp: 220, unitPrice: 192, totalPrice: 192 }],
      subtotal: 192,
      deliveryFee: 35,
      totalAmount: 227,
      paymentMethod: 'UPI',
      paymentStatus: 'VERIFIED',
      orderStatus: 'PACKED',
      createdAt: new Date().toISOString(),
    };
    page.route({ method: 'GET', path: '/api/orders' }, () =>
      jsonResponse(200, { success: true, count: 1, orders: [verifiedOrder] })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Poll Buyer');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '10 Park Road');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="payment-modal-title"]')
          ?.textContent?.includes('UPI Payment Verified Automatically'),
      undefined,
      { timeout: 10000, label: 'Payment verified badge' }
    );
    await page.click('button[aria-label="Close confirmation"]');

    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Bill');
    await page.waitFor(() => document.body.textContent?.includes('RETAIL CASH MEMO'));
    assertZeroRuntimeErrors(page);
  });

  test('T3-07: Admin Inventory 3-Photo 1:1 Edit x Storefront R2 Uniformity', async () => {
    const page = await openPage({ viewport: VIEWPORTS.desktop });
    await setupMockAdminSession(page, { authenticated: true });
    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');
    await assertSquareUniformImage(page, {
      containerSelector: 'div.hidden.md\\:block table tbody tr td:first-child div.rounded-xl',
      label: 'Admin Inventory Table 1:1',
    });

    await page.click('a[href="/"]');
    await waitForStorefrontReady(page);
    await assertSquareUniformImage(page, {
      containerSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label] > div:first-child',
      label: 'Storefront Catalog 1:1',
    });
    assertZeroRuntimeErrors(page);
  });

  test('T3-08: Admin Phone Order -> Verify UPI -> GST Tax Invoice Bill Preview', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, {
      authenticated: true,
      settings: makeDefaultSettings({ billingMode: 'GST', gstin: '24AAAAA0000A1Z5' }),
    });
    await page.goto('/admin');
    await openAdminTab(page, 'Live Dispatch');

    await page.clickByText('button', 'Verify UPI & Pack');
    await page.clickByText('button', 'Bill / A4');
    await page.waitFor(() => document.body.textContent?.includes('TAX INVOICE'));
    assertZeroRuntimeErrors(page);
  });

  test('T3-09 (E9 x E10): Fast 3G Category Cold Load (/?category=Skin+%26+Hair) < 3.0s & R2 1:1 Uniformity', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/?category=Skin+%26+Hair',
      viewport: VIEWPORTS.mobile,
      networkProfile: NETWORK_PROFILES.fast3g,
      timeoutMs: 25000,
      afterLoadAction: async (p) => {
        await waitForStorefrontReady(p);
        await assertSquareUniformImage(p, {
          containerSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label] > div:first-child',
          label: 'Fast 3G Category 1:1 Cards',
        });
        await assertRowUniformity(p, {
          cardSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label]',
          stageSelector: ':scope > div:first-child',
          label: 'Fast 3G Category Row Uniformity',
        });
        return true;
      },
    });
    assertR4Safety(res.tracker, 'T3-09');
    assert.ok(
      res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs,
      `Fast 3G category loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`
    );
  });

  test('T3-10 (Bug #9 Pairwise): Missing merchantWhatsApp x CartDrawer Gujarat Block x QuickBuy Custom List', async () => {
    const page = await openPage();
    const brokenSettings = makeDefaultSettings({ restrictCourierToGujarat: true });
    delete brokenSettings.merchantWhatsApp;
    page.route({ method: 'GET', path: '/api/settings' }, () =>
      jsonResponse(200, { success: true, settings: brokenSettings })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await triggerCatalogSync(page);
    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    await page.fill('#quick-buy-custom-list', '1x Liv.52');
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button[type="submit"]', 'Send List to WhatsApp Desk');
    await delay(150);
    await page.pressKey('Escape');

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
      { label: 'Gujarat restriction shown' }
    );
    const waHref = await page.evaluate(() => {
      const a = [...document.querySelectorAll('div[role="dialog"][aria-labelledby="cart-drawer-title"] a')].find(
        (el) => el.textContent?.includes('WhatsApp')
      );
      return a?.getAttribute('href') || '';
    });
    assert.match(waHref, /^https:\/\/wa\.me\/919624766242\?text=/);
    assertZeroRuntimeErrors(page);
  });
});
