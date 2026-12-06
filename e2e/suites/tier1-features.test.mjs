import { describe, test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUDGETS,
  EFFECTIVE_BASE_URL,
  NETWORK_PROFILES,
  TIMEOUTS,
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

describe('Tier 1 — Core Feature Coverage (E1–E10)', { timeout: 300000 }, () => {
  let browser;
  const activePages = new Set();

  before(async () => {
    browser = await launchBrowser({ headless: true });
  });

  afterEach(async () => {
    for (const page of [...activePages]) {
      activePages.delete(page);
      assertR4Safety(page.tracker, 'tier1');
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
  // E1: Storefront Browsing, Hero, Categories & Navigation (5 tests)
  // =========================================================================
  test('E1-T1-01: Header, announcement bar, Hero h1 & Quick Actions render', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    assert.ok(await page.isVisible('a[aria-label="AyurSwift Home"]'));
    assert.ok(await page.isVisible('button[aria-label^="Change delivery location. Currently"]'));
    assert.ok(await page.isVisible('section[aria-label="AyurSwift pharmacy highlights"] h1'));
    const h1Text = await page.textContent('section[aria-label="AyurSwift pharmacy highlights"] h1');
    assert.match(h1Text, /Authentic Ayurvedic Care/i);

    assert.ok(await page.isVisible('section[aria-label="Quick pharmacy actions"]'));
    for (const label of ['Value Deals', 'WhatsApp Order', 'Track & Bill', 'Delivery Slots']) {
      const hasBtn = await page.evaluate((lbl) =>
        [...document.querySelectorAll('section[aria-label="Quick pharmacy actions"] button')].some(
          (b) => b.textContent?.includes(lbl)
        ),
        label
      );
      assert.ok(hasBtn, `Expected Quick Action button "${label}"`);
    }
    assertZeroRuntimeErrors(page);
  });

  test('E1-T1-02: Hero Spotlight carousel navigation, Inspect & Add to Cart', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    const firstDeal = await page.getAttribute('article[aria-label^="Deal of the Day:"]', 'aria-label');
    assert.ok(firstDeal, 'Expected Deal of the Day article');

    if (await page.isVisible('button[aria-label="Next featured product"]')) {
      await page.click('button[aria-label="Next featured product"]');
      await delay(100);
      await page.click('button[aria-label="Previous featured product"]');
    }

    await page.click('article[aria-label^="Deal of the Day:"] button[aria-label^="Add "][aria-label$=" to cart"]');
    await page.waitForSelector('button[aria-label^="Open cart,"]');
    const cartLabel = await page.getAttribute('button[aria-label^="Open cart,"]', 'aria-label');
    assert.match(cartLabel, /1/);

    await page.click('article[aria-label^="Deal of the Day:"] button[aria-label^="Inspect "]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    assertZeroRuntimeErrors(page);
  });

  test('E1-T1-03: Category pill strip & Health Conditions hide Hero when filter active', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    assert.ok(await page.isVisible('nav[aria-label="Medicine Categories"]'));
    await page.clickByText('nav[aria-label="Medicine Categories"] button', /Joint|Pain/i);

    await page.waitFor(
      () => !document.querySelector('section[aria-label="AyurSwift pharmacy highlights"]'),
      undefined,
      { label: 'Hero hidden when category filter active' }
    );
    const url = await page.evaluate(() => window.location.search);
    assert.match(url, /category=/i);

    await page.clickByText('nav[aria-label="Medicine Categories"] button', 'All Medicines');
    await page.waitForSelector('section[aria-label="AyurSwift pharmacy highlights"]');
    assertZeroRuntimeErrors(page);
  });

  test('E1-T1-04: Value Deals shelf & Catalog initial 12-card pagination + Load More', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    assert.ok(await page.isVisible('section[aria-labelledby="featured-savings-heading"]'));
    const initialCards = await page.count(
      'section[aria-labelledby="catalog-section-heading"] article[aria-label]'
    );
    assert.ok(initialCards >= 1 && initialCards <= 12, `Initial cards expected <= 12, got ${initialCards}`);

    const hasLoadMore = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => /Load More Remedies/i.test(b.textContent || ''))
    );
    if (hasLoadMore) {
      await page.clickByText('button', /Load More Remedies/i);
      await page.waitFor(
        (prevCount) =>
          document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article[aria-label]').length >
          prevCount,
        initialCards,
        { label: 'more catalog cards loaded' }
      );
    }
    assertZeroRuntimeErrors(page);
  });

  test('E1-T1-05: WhatsApp callback form, Floating Cart Pill & Mobile Bottom Nav', async () => {
    const page = await openPage({ viewport: VIEWPORTS.mobile });
    await page.goto('/');
    await waitForStorefrontReady(page);

    assert.ok(await page.isVisible('nav[aria-label="Mobile Navigation"]'));
    for (const lbl of ['Home', 'Filters', 'Cart', 'Orders', 'Account']) {
      const ok = await page.evaluate((t) =>
        [...document.querySelectorAll('nav[aria-label="Mobile Navigation"] button')].some((b) =>
          b.textContent?.includes(t)
        ),
        lbl
      );
      assert.ok(ok, `Missing mobile nav button "${lbl}"`);
    }

    await addFirstCatalogProductToCart(page);
    await page.waitFor(
      () =>
        [...document.querySelectorAll('button')].some((b) =>
          /items? • ₹/i.test((b.textContent || '').replace(/\s+/g, ' '))
        ),
      undefined,
      { label: 'floating cart pill visible' }
    );

    await page.fill('#whatsapp-callback-phone', '9876543210');
    await page.clickByText('section[aria-labelledby="whatsapp-assist-heading"] button[type="submit"]', 'Order on WhatsApp');
    await delay(200);
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E2: Search, Filters & /?focus=search (5 tests)
  // =========================================================================
  test('E2-T1-01: Catalog search input filters cards, syncs ?q= & clears cleanly', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    const firstCardTitle = await page.evaluate(
      () =>
        document
          .querySelector('section[aria-labelledby="catalog-section-heading"] article h3')
          ?.textContent?.trim() || 'Balm'
    );
    const term = firstCardTitle.split(/\s+/)[0];

    await page.fill('#catalog-search-input', term);
    await page.waitFor(
      () => new URLSearchParams(window.location.search).has('q'),
      undefined,
      { label: '?q= URL sync' }
    );
    const count = await page.count('section[aria-labelledby="catalog-section-heading"] article[aria-label]');
    assert.ok(count >= 1, `Expected at least 1 match for "${term}"`);

    await page.click('button[aria-label="Clear search"]');
    await page.waitFor(
      () => !new URLSearchParams(window.location.search).has('q'),
      undefined,
      { label: '?q= cleared' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E2-T1-02: "/" shortcut focuses search & opens Search suggestions popover', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.pressKey('/');
    await page.waitForSelector('div[role="region"][aria-label="Search suggestions"]');
    const activeId = await page.evaluate(() => document.activeElement?.id || '');
    assert.equal(activeId, 'catalog-search-input');
    assertZeroRuntimeErrors(page);
  });

  test('E2-T1-03: Symptom relief pills filter catalog and sync ?symptom= in URL', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('div[role="region"][aria-label="Filter by relief need"] button', 'Joint & Muscle Pain');
    await page.waitFor(
      () => new URLSearchParams(window.location.search).get('symptom') === 'PAIN_JOINT',
      undefined,
      { label: '?symptom=PAIN_JOINT synced' }
    );
    const count = await page.count('section[aria-labelledby="catalog-section-heading"] article[aria-label]');
    assert.ok(count >= 1);
    assertZeroRuntimeErrors(page);
  });

  test('E2-T1-04: Desktop category/brand selects, price chips & sort reorder products', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('div[role="group"][aria-label="Price range filter"] button', 'Under ₹100');
    await page.select('#catalog-sort-select', 'PRICE_ASC');

    await page.waitFor(
      () => {
        const p = new URLSearchParams(window.location.search);
        return p.get('price') === 'UNDER_100' && p.get('sort') === 'PRICE_ASC';
      },
      undefined,
      { label: 'price & sort URL sync' }
    );

    const prices = await page.evaluate(() =>
      [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article')].map((a) => {
        const m = /₹\s*(\d+)/.exec(a.textContent || '');
        return m ? Number(m[1]) : 0;
      })
    );
    assert.ok(prices.length > 0);
    for (let i = 1; i < prices.length; i++) {
      assert.ok(prices[i] >= prices[i - 1], `Expected ascending prices, got ${prices.join(',')}`);
    }
    assertZeroRuntimeErrors(page);
  });

  test('E2-T1-05: MobileFilterDrawer opens on mobile, applies filter & Clear all resets', async () => {
    const page = await openPage({ viewport: VIEWPORTS.mobile });
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('button', /^Filters$/);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="mobile-filter-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="mobile-filter-title"] button', 'Under ₹100');
    await page.clickByText('div[role="dialog"][aria-labelledby="mobile-filter-title"] button', /Show \d+ In-Stock/i);
    await page.waitForHidden('div[role="dialog"][aria-labelledby="mobile-filter-title"]');

    await page.clickByText('button', 'Clear all');
    await page.waitFor(
      () => !new URLSearchParams(window.location.search).has('price'),
      undefined,
      { label: 'filters cleared' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E3: Product Detail Modal, Gallery, Paired Items & Quick Buy (5 tests)
  // =========================================================================
  test('E3-T1-01: MedicineDetailModal opens with clinical sections', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    const modalText = await page.textContent('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
    for (const section of ['Form', 'Pack Size', 'Primary Indications & Benefits', 'Dosage & Method of Use', 'Composition / Key Ingredients']) {
      assert.ok(modalText.includes(section), `Missing clinical section "${section}"`);
    }
    assertZeroRuntimeErrors(page);
  });

  test('E3-T1-02: MedicineDetailModal zoom toggle & multi-image thumbnails', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    // Click first card with a verified image
    await page.evaluate(() => {
      const card = [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article')].find(
        (a) => a.querySelector('img')
      );
      if (!card) throw new Error('No product card with <img> found');
      card.querySelector('button[aria-label^="View clinical details"]').click();
    });
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await page.click('button[aria-label="Zoom pack label"]');
    await page.waitForSelector('button[aria-label="Reset label zoom"]');
    await page.click('button[aria-label="Reset label zoom"]');
    await page.waitForSelector('button[aria-label="Zoom pack label"]');

    const thumbCount = await page.count('button[aria-label^="View image "]');
    if (thumbCount > 1) {
      await page.click('button[aria-label^="View image 2 "]');
    }
    assertZeroRuntimeErrors(page);
  });

  test('E3-T1-03: MedicineDetailModal Paired Items Rail adds item to cart', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    const hasPairedAdd = await page.evaluate(() => {
      const dlg = document.querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
      const addBtns = [...dlg.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'ADD');
      if (addBtns.length > 0) {
        addBtns[0].click();
        return true;
      }
      return false;
    });
    assert.ok(hasPairedAdd, 'Expected paired item ADD button inside MedicineDetailModal');
    await page.click('button[aria-label="Close product details"]');
    const cartLabel = await page.getAttribute('button[aria-label^="Open cart,"]', 'aria-label');
    assert.match(cartLabel, /1/);
    assertZeroRuntimeErrors(page);
  });

  test('E3-T1-04: MedicineDetailModal Add to Cart stepper & Buy Now opens CartDrawer', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Add to Cart');
    await page.waitForSelector('div[role="group"][aria-label="Quantity in cart"]');

    await page.clickByText('div[role="dialog"][aria-labelledby="medicine-detail-title"] button', 'Buy Now');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assertZeroRuntimeErrors(page);
  });

  test('E3-T1-05: QuickBuyModal 1-tap add & custom WhatsApp list submission', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');

    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button', 'ADD');
    await page.fill('#quick-buy-custom-list', '2x Zandu Balm 25g');
    await page.clickByText('div[role="dialog"][aria-labelledby="quick-buy-title"] button[type="submit"]', 'Send List to WhatsApp Desk');
    await page.waitFor(
      () => document.querySelector('div[role="dialog"][aria-labelledby="quick-buy-title"]')?.textContent?.includes('Opening WhatsApp'),
      undefined,
      { label: 'WhatsApp confirmation state' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E4: Shopping Cart, Quantity Controls, Upsells & Persistence (5 tests)
  // =========================================================================
  test('E4-T1-01: Empty CartDrawer shows empty state & Start Shopping closes drawer', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await openCartDrawer(page);
    const txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.match(txt, /Your cart is empty/i);

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'Start Shopping');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assertZeroRuntimeErrors(page);
  });

  test('E4-T1-02: Non-empty CartDrawer displays savings banner, progress bar & Bill Details', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    const txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.match(txt, /Your total savings on this order/i);
    assert.match(txt, /Items total/i);
    assert.match(txt, /Grand total/i);
    assertZeroRuntimeErrors(page);
  });

  test('E4-T1-03: CartDrawer +/- controls update totals and remove item at qty 0', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page);
    await openCartDrawer(page);

    const beforeTotal = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Increase quantity"]');
    await page.waitFor(
      (prev) =>
        document.querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')?.textContent !== prev,
      beforeTotal,
      { label: 'cart total updated after +' }
    );

    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Decrease quantity"]');
    await page.click('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Decrease quantity"]');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Your cart is empty'),
      undefined,
      { label: 'cart emptied at qty 0' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E4-T1-04: CartDrawer "Before you checkout" upsell rail adds item into cart', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page);
    await openCartDrawer(page);

    const beforeItems = await page.count('div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Decrease quantity"]');
    await page.evaluate(() => {
      const dlg = document.querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
      const upsellAdd = [...dlg.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'ADD');
      if (!upsellAdd) throw new Error('No upsell ADD button found');
      upsellAdd.click();
    });
    await page.waitFor(
      (prev) =>
        document.querySelectorAll(
          'div[role="dialog"][aria-labelledby="cart-drawer-title"] button[aria-label="Decrease quantity"]'
        ).length > prev,
      beforeItems,
      { label: 'upsell item added' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E4-T1-05: Cart persists in sessionStorage across reload and Clear removes it', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page);
    const saved = await page.getSessionStorage('ayurswift_cart');
    assert.ok(saved && JSON.parse(saved).length === 1);

    await page.reload();
    await waitForStorefrontReady(page);
    await page.waitFor(
      () => /1/.test(document.querySelector('button[aria-label^="Open cart,"]')?.getAttribute('aria-label') || ''),
      undefined,
      { label: 'cart count restored after reload' }
    );
    const cartLabel = await page.getAttribute('button[aria-label^="Open cart,"]', 'aria-label');
    assert.match(cartLabel, /1/);

    await openCartDrawer(page);
    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'Clear');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Your cart is empty'),
      undefined,
      { label: 'cart cleared' }
    );
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E5: Location Selection, IST Delivery Slots & City/PIN Sync (5 tests)
  // =========================================================================
  test('E5-T1-01: LocationModal searches locality & updates header + sessionStorage', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.fill('#location-locality-search', '364002');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'Waghawadi Road');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="location-modal-title"]');

    const locText = await page.textContent('button[aria-label^="Change delivery location. Currently"]');
    assert.match(locText, /Waghawadi Road/);
    const locRaw = await page.getSessionStorage('ayurswift_location');
    assert.equal(JSON.parse(locRaw).pincode, '364002');
    assertZeroRuntimeErrors(page);
  });

  test('E5-T1-02: LocationModal "All Other Cities & Towns" switches to COURIER_OUTSIDE', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('button[aria-label^="Change delivery location. Currently"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="location-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="location-modal-title"] button', 'All Other Cities & Towns');

    const locText = await page.textContent('button[aria-label^="Change delivery location. Currently"]');
    assert.match(locText, /Courier 2–4 days|Rest of India/i);
    assertZeroRuntimeErrors(page);
  });

  test('E5-T1-03: CartDrawer switches between Bhavnagar Slots (₹35) & All-India Courier (₹60)', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'All-India Courier');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('Courier shipping'),
      undefined,
      { label: 'Courier shipping fee shown' }
    );

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'Bhavnagar Slots');
    await page.waitForSelector('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"]');
    assertZeroRuntimeErrors(page);
  });

  test('E5-T1-04: CartDrawer IST slot radiogroup selects Tomorrow slot cleanly', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', /Tomorrow \(/i);
    const radioCount = await page.count('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"] button[role="radio"]');
    assert.equal(radioCount, 4);

    await page.clickByText(
      'div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"] button[role="radio"]',
      '6:00 PM'
    );
    const checked = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button[role="radio"]')].find((b) =>
        b.textContent?.includes('6:00 PM')
      );
      return btn?.getAttribute('aria-checked');
    });
    assert.equal(checked, 'true');
    assertZeroRuntimeErrors(page);
  });

  test('E5-T1-05: Non-364xxx PIN in Bhavnagar Slots offers "Switch to Courier"', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-pincode', '380001');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]')
          ?.textContent?.includes('is outside Bhavnagar city slots.'),
      undefined,
      { label: 'outside Bhavnagar warning' }
    );
    await page.clickByText('div[role="dialog"][aria-labelledby="cart-drawer-title"] button', 'Switch to Courier');
    await page.waitForHidden('div[role="radiogroup"][aria-label="Bhavnagar delivery time slots"]');
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E6: Checkout, Min-Order, Payment & Invoice (5 tests)
  // =========================================================================
  test('E6-T1-01: Below ₹149 min order hides Place Order and renders + Add Items', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    // Find an item under ₹149
    const added = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('section[aria-labelledby="catalog-section-heading"] article')];
      for (const c of cards) {
        const m = /₹\s*(\d+)/.exec(c.textContent || '');
        const p = m ? Number(m[1]) : 999;
        if (p > 0 && p < 149) {
          c.querySelector('button[aria-label^="Add "][aria-label$=" to cart"]').click();
          return p;
        }
      }
      return null;
    });
    assert.ok(added !== null && added < 149, 'Expected at least 1 product priced < ₹149');
    await openCartDrawer(page);

    assert.equal(await page.exists('button[type="submit"][form="ayurswift-checkout-form"]'), false);
    const txt = await page.textContent('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assert.match(txt, /\+ Add Items/);
    assertZeroRuntimeErrors(page);
  });

  test('E6-T1-02: Valid checkout submits intercepted POST /api/orders with guard & opens PaymentModal', async () => {
    const page = await openPage({ consentAccepted: true });
    let capturedOrderPayload = null;
    page.route({ method: 'POST', path: '/api/orders' }, ({ postData }) => {
      capturedOrderPayload = JSON.parse(postData);
      return jsonResponse(201, {
        success: true,
        message: 'Order recorded securely',
        order: {
          id: '#AS-T1CHK1',
          invoiceNumber: 'AS/26-27/0150',
          customerName: capturedOrderPayload.customerName,
          customerPhone: capturedOrderPayload.customerPhone,
          deliveryType: capturedOrderPayload.deliveryType,
          deliverySlot: '22 Nov 2026 • 6:00 PM – 7:00 PM',
          deliveryAddress: capturedOrderPayload.deliveryAddress,
          city: capturedOrderPayload.city,
          pincode: capturedOrderPayload.pincode,
          items: [
            {
              productId: capturedOrderPayload.items[0].productId,
              name: 'Ayurvedic Remedy',
              brand: 'AyurSwift',
              packSize: '100g',
              quantity: capturedOrderPayload.items[0].quantity,
              mrp: 250,
              unitPrice: 215,
              totalPrice: 215,
            },
          ],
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

    await page.fill('#checkout-name', 'Kiran Joshi');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Crescent Circle, Bhavnagar');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');

    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    assert.ok(capturedOrderPayload, 'Expected POST /api/orders to be sent');
    assert.ok(capturedOrderPayload.guardToken && capturedOrderPayload.guardSolution);
    assert.equal(capturedOrderPayload.website, '');
    assertZeroRuntimeErrors(page);
  });

  test('E6-T1-03: PaymentModal submits UTR via PUT /api/orders and displays UTR Saved', async () => {
    const page = await openPage({ consentAccepted: true });
    let putPayload = null;
    page.route({ method: 'PUT', path: '/api/orders' }, ({ postData }) => {
      putPayload = JSON.parse(postData);
      return jsonResponse(200, {
        success: true,
        orderId: putPayload.orderId,
        orderStatus: 'NEW',
        paymentStatus: 'PENDING',
        slotAutoShifted: false,
        order: { id: putPayload.orderId, utrNumber: '••••5678', paymentStatus: 'PENDING', orderStatus: 'NEW' },
      });
    });

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Kiran Joshi');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Crescent Circle');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.fill('#payment-utr-input', '432512345678');
    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button[type="submit"]', 'Save UTR');
    await page.waitFor(
      () =>
        document
          .querySelector('div[role="dialog"][aria-labelledby="payment-modal-title"]')
          ?.textContent?.includes('UTR Saved'),
      undefined,
      { label: 'UTR Saved badge' }
    );
    assert.equal(putPayload.utrNumber, '432512345678');
    assertZeroRuntimeErrors(page);
  });

  test('E6-T1-04: PaymentModal live polling transitions to UPI Payment Verified Automatically', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'GET', path: '/api/orders' }, ({ parsedUrl }) => {
      const id = parsedUrl.searchParams.get('ids') || '#AS-E2E0001';
      return jsonResponse(200, {
        success: true,
        count: 1,
        orders: [
          {
            id,
            paymentMethod: 'UPI',
            paymentStatus: 'VERIFIED',
            orderStatus: 'PACKED',
            createdAt: new Date().toISOString(),
            items: [],
            subtotal: 215,
            deliveryFee: 35,
            totalAmount: 250,
            customerName: 'Kiran Joshi',
            customerPhone: '9876543210',
            deliveryAddress: '21 Crescent Circle',
            city: 'Bhavnagar',
            pincode: '364001',
            deliveryType: 'RAPIDO_CITY',
          },
        ],
      });
    });

    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Kiran Joshi');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Crescent Circle');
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
      { timeout: 10000, label: 'PaymentModal auto-verified via polling' }
    );
    assertZeroRuntimeErrors(page);
  });

  test('E6-T1-05: InvoiceModal renders Retail Cash Memo & switches Thermal 80mm/58mm vs A4', async () => {
    const page = await openPage({ consentAccepted: true });
    await page.goto('/');
    await waitForStorefrontReady(page);
    await addFirstCatalogProductToCart(page, 149);
    await openCartDrawer(page);

    await page.fill('#checkout-name', 'Kiran Joshi');
    await page.fill('#checkout-phone', '9876543210');
    await page.fill('#checkout-address', '21 Crescent Circle');
    await page.fill('#checkout-city', 'Bhavnagar');
    await page.fill('#checkout-pincode', '364001');
    await page.click('button[type="submit"][form="ayurswift-checkout-form"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="payment-modal-title"]', {
      timeout: 12000,
    });

    await page.clickByText('div[role="dialog"][aria-labelledby="payment-modal-title"] button', 'Print Official Bill');
    await page.waitFor(
      () => document.body.textContent?.includes('RETAIL CASH MEMO'),
      undefined,
      { label: 'InvoiceModal opened' }
    );

    await page.clickByText('button', 'TM-T88IV Thermal');
    await page.clickByText('button', '58mm Mini');
    await page.clickByText('button', 'Standard A4');
    assert.ok(await page.evaluate(() => document.body.textContent?.includes('Print / A4 PDF')));
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E7: Customer Account, Order Tracking, Privacy/Terms & Erasure (5 tests)
  // =========================================================================
  test('E7-T1-01: Unconsented visitor accepts ConsentBanner and persists consent', async () => {
    const page = await openPage({ consentAccepted: false });
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.waitForSelector('aside[role="region"][aria-label="Privacy policy and essential cookie notice"]');
    await page.clickByText(
      'aside[role="region"][aria-label="Privacy policy and essential cookie notice"] button',
      'Accept & Continue'
    );
    await page.waitForHidden('aside[role="region"][aria-label="Privacy policy and essential cookie notice"]');
    const stored = await page.getLocalStorage('ayurswift_consent_v1');
    assert.equal(stored, '2026-11-v1');
    assertZeroRuntimeErrors(page);
  });

  test('E7-T1-02: AccountModal switches tabs & looks up orders by ID/mobile', async () => {
    const page = await openPage({ consentAccepted: true });
    page.route({ method: 'GET', path: '/api/orders' }, () =>
      jsonResponse(200, {
        success: true,
        count: 1,
        orders: [
          {
            id: '#AS-ACC1001',
            customerName: 'Riya Mehta',
            customerPhone: '98••••3210',
            deliveryType: 'RAPIDO_CITY',
            deliveryAddress: 'Bhavnagar',
            city: 'Bhavnagar',
            pincode: '364001',
            items: [{ productId: 'p1', name: 'Zandu Balm', brand: 'Zandu', packSize: '25g', quantity: 2, mrp: 85, unitPrice: 75, totalPrice: 150 }],
            subtotal: 150,
            deliveryFee: 35,
            totalAmount: 185,
            paymentMethod: 'UPI',
            paymentStatus: 'PENDING',
            orderStatus: 'NEW',
            createdAt: new Date().toISOString(),
          },
        ],
      })
    );

    await page.goto('/');
    await waitForStorefrontReady(page);
    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');

    await page.fill('#account-order-lookup', '#AS-ACC1001');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button[type="submit"]', 'Track');
    await page.waitFor(
      () => document.querySelector('div[role="dialog"][aria-labelledby="account-modal-title"]')?.textContent?.includes('#AS-ACC1001'),
      undefined,
      { label: 'AccountModal lookup result' }
    );

    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Store & Privacy');
    const txt = await page.textContent('div[role="dialog"][aria-labelledby="account-modal-title"]');
    assert.match(txt, /Server Data Erasure \(DPDP\)/);
    assertZeroRuntimeErrors(page);
  });

  test('E7-T1-03: /?track=orders opens OrderTrackingModal, strips ?track & supports Reorder', async () => {
    const page = await openPage({ consentAccepted: true });
    const catalog = await fetchCatalogProducts(baseUrl);
    const item = catalog[0] || { id: 'prod-001', name: 'Zandu Balm', brand: 'Zandu', packSize: '25g Jar', sellingPrice: 75, mrp: 85 };

    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_orders_v1: [
        {
          id: '#AS-TRK1',
          customerName: 'Dev Shah',
          customerPhone: '9876543210',
          deliveryType: 'RAPIDO_CITY',
          deliveryAddress: '10 Main Road',
          city: 'Bhavnagar',
          pincode: '364001',
          items: [
            {
              productId: item.id,
              name: item.name,
              brand: item.brand,
              packSize: item.packSize,
              quantity: 1,
              mrp: item.mrp,
              unitPrice: item.sellingPrice,
              totalPrice: item.sellingPrice,
            },
          ],
          subtotal: item.sellingPrice,
          deliveryFee: 35,
          totalAmount: item.sellingPrice + 35,
          paymentMethod: 'UPI',
          paymentStatus: 'PENDING',
          orderStatus: 'NEW',
          createdAt: new Date().toISOString(),
        },
      ],
    });

    await page.goto('/?track=orders');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="order-tracking-title"]');
    const searchParam = await page.evaluate(() => new URLSearchParams(window.location.search).get('track'));
    assert.equal(searchParam, null);

    await page.clickByText('div[role="dialog"][aria-labelledby="order-tracking-title"] button', 'Reorder');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="cart-drawer-title"]');
    assertZeroRuntimeErrors(page);
  });

  test('E7-T1-04: CustomerOrderCard Cancel updates NEW order to CANCELLED via PUT /api/orders', async () => {
    const page = await openPage({ consentAccepted: true });
    let cancelledId = null;
    page.route({ method: 'PUT', path: '/api/orders' }, ({ postData }) => {
      const b = JSON.parse(postData);
      cancelledId = b.orderId;
      return jsonResponse(200, {
        success: true,
        orderId: b.orderId,
        orderStatus: 'CANCELLED',
        paymentStatus: 'PENDING',
        slotAutoShifted: false,
        order: { id: b.orderId, orderStatus: 'CANCELLED', paymentStatus: 'PENDING' },
      });
    });

    await page.goto('/');
    await page.setLocalStorage({
      ayurswift_orders_v1: [
        {
          id: '#AS-CAN1',
          customerName: 'Dev Shah',
          customerPhone: '9876543210',
          deliveryType: 'RAPIDO_CITY',
          deliveryAddress: '10 Main Road',
          city: 'Bhavnagar',
          pincode: '364001',
          items: [{ productId: 'prod-001', name: 'Zandu Balm', brand: 'Zandu', packSize: '25g', quantity: 2, mrp: 85, unitPrice: 75, totalPrice: 150 }],
          subtotal: 150,
          deliveryFee: 35,
          totalAmount: 185,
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
      { label: 'order status changed to CANCELLED' }
    );
    assert.equal(cancelledId, '#AS-CAN1');
    assertZeroRuntimeErrors(page);
  });

  test('E7-T1-05: /privacy, /terms pages render & DPDP Erasure posts to /api/privacy/erase', async () => {
    const page = await openPage({ consentAccepted: true });
    let erasePayload = null;
    page.route({ method: 'POST', path: '/api/privacy/erase' }, ({ postData }) => {
      erasePayload = JSON.parse(postData);
      return jsonResponse(200, {
        success: true,
        message: 'Your personal details for this order have been erased from our servers.',
      });
    });

    await page.goto('/privacy');
    assert.match(await page.textContent('h1'), /Privacy Policy/i);
    await page.click('a[href="/terms"]');
    await page.waitFor(() => window.location.pathname === '/terms', undefined, { label: '/terms nav' });
    assert.match(await page.textContent('h1'), /Terms of Service/i);

    await page.goto('/');
    await waitForStorefrontReady(page);
    await page.click('button[aria-label="Track orders and account"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="account-modal-title"]');
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Store & Privacy');

    page.setDialogQueue([
      { accept: true, promptText: '#AS-DPDP1' },
      { accept: true, promptText: '9876543210' },
      { accept: true },
    ]);
    await page.clickByText('div[role="dialog"][aria-labelledby="account-modal-title"] button', 'Erase Data');
    await waitUntilNode(() => Boolean(erasePayload), 10000, 'POST /api/privacy/erase fired');
    assert.equal(erasePayload.orderId, '#AS-DPDP1');
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E8: Admin Portal Auth, Dispatch, Inventory & Settings (5 tests)
  // =========================================================================
  test('E8-T1-01: Unauthenticated /admin locks dashboard & real APIs reject unauth requests', async () => {
    const page = await openPage();
    await page.goto('/admin');
    await page.waitForSelector('#admin-login-email');
    assert.ok(await page.isVisible('#admin-login-pin'));
    assert.ok(await page.isVisible('button[type="submit"]'));
    assert.equal(await page.evaluate(() => document.body.textContent?.includes('Live Dispatch')), false);

    const [authRes, prodRes, ordRes] = await Promise.all([
      fetch(`${baseUrl}/api/admin/auth`),
      fetch(`${baseUrl}/api/admin/products`),
      fetch(`${baseUrl}/api/orders?limit=100`),
    ]);
    const authJson = await authRes.json();
    assert.equal(authJson.authenticated, false);
    assert.equal(prodRes.status, 401);
    assert.equal(ordRes.status, 403);
    assertZeroRuntimeErrors(page);
  });

  test('E8-T1-02: Admin login toggles Show PIN, handles 2FA TOTP step & unlocks 6 tabs', async () => {
    const page = await openPage();
    const adminMock = await setupMockAdminSession(page, { authenticated: false });
    let loginAttempt = 0;
    page.route({ method: 'POST', path: '/api/admin/auth' }, () => {
      loginAttempt += 1;
      if (loginAttempt === 1) {
        return jsonResponse(200, { success: true, authenticated: false, mfaRequired: true });
      }
      adminMock.setAuthenticated(true);
      return jsonResponse(200, {
        success: true,
        authenticated: true,
        email: 'ayurswift.care@gmail.com',
        mfaEnabled: true,
        mfaVerified: true,
      });
    });

    await page.goto('/admin');
    await page.waitForSelector('#admin-login-email');
    await page.click('button[aria-label="Show PIN"]');
    assert.equal(await page.getAttribute('#admin-login-pin', 'type'), 'text');
    await page.click('button[aria-label="Hide PIN"]');
    assert.equal(await page.getAttribute('#admin-login-pin', 'type'), 'password');

    await page.fill('#admin-login-email', 'ayurswift.care@gmail.com');
    await page.fill('#admin-login-pin', '123456');
    await page.clickByText('button[type="submit"]', 'Unlock Dark-Store Hub');
    await page.waitForSelector('#admin-login-totp');

    await page.fill('#admin-login-totp', '123456');
    await page.clickByText('button[type="submit"]', /Verify|Unlock/i);
    await waitForAdminDashboardReady(page);
    for (const tab of ['Overview', 'Live Dispatch', 'Inventory', 'Store Settings', 'Security Center', 'Supabase Tools']) {
      assert.ok(await page.evaluate((t) => document.body.textContent?.includes(t), tab), `Missing tab ${tab}`);
    }
    assertZeroRuntimeErrors(page);
  });

  test('E8-T1-03: Admin Live Dispatch switches Board/List, verifies UPI & logs Phone Order', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, { authenticated: true });
    let createdPhoneOrder = null;
    page.route({ method: 'POST', path: '/api/orders' }, ({ postData }) => {
      const b = JSON.parse(postData);
      createdPhoneOrder = {
        id: '#AS-PHN99',
        invoiceNumber: 'AS/26-27/0199',
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        deliveryType: b.deliveryType,
        deliverySlot: '22 Nov 2026 • 6:00 PM – 7:00 PM',
        deliveryAddress: b.deliveryAddress,
        city: b.city,
        pincode: b.pincode,
        items: [{ productId: b.items[0].productId, name: 'Phone SKU', brand: 'Zandu', packSize: '25g', quantity: b.items[0].quantity, mrp: 85, unitPrice: 75, totalPrice: 75 }],
        subtotal: 75,
        deliveryFee: 35,
        totalAmount: 110,
        paymentMethod: b.paymentMethod,
        paymentStatus: 'PENDING',
        orderStatus: 'NEW',
        createdAt: new Date().toISOString(),
      };
      return jsonResponse(201, { success: true, order: createdPhoneOrder });
    });

    await page.goto('/admin');
    await openAdminTab(page, 'Live Dispatch');

    await page.clickByText('button', 'Day List');
    await page.clickByText('button', 'Board');
    await page.clickByText('button', 'Verify UPI & Pack');

    await page.clickByText('button', /Phone Order/i);
    await page.waitFor(() => document.body.textContent?.includes('Log Phone / WhatsApp Order'));

    await page.evaluate(() => {
      const h3 = [...document.querySelectorAll('h3')].find((el) =>
        /Log Phone \/ WhatsApp Order/i.test(el.textContent || '')
      );
      const modal = h3?.closest('div.fixed') || document;
      const setVal = (el, v) => {
        const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        desc.set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const nameInput = modal.querySelector('input[placeholder="Full name"]');
      const phoneInput = modal.querySelector('input[placeholder="9876543210"]');
      const addrInput = modal.querySelector('input[placeholder*="House/Flat"]');
      if (nameInput) setVal(nameInput, 'Phone Buyer');
      if (phoneInput) setVal(phoneInput, '9876501234');
      if (addrInput) setVal(addrInput, '45 Kalubha Road');
      const plusBtn = [...modal.querySelectorAll('div.max-h-44 button')].find((b) =>
        Boolean(b.querySelector('svg.lucide-plus'))
      );
      if (!plusBtn) throw new Error('Could not find SKU + button in AdminCreateOrderModal');
      plusBtn.click();
    });

    await page.clickByText('button[type="submit"]', 'Create Order');
    await waitUntilNode(() => Boolean(createdPhoneOrder), 10000, 'Phone Order created');
    assertZeroRuntimeErrors(page);
  });

  test('E8-T1-04: Admin Inventory filters, increments stock & creates SKU via ProductDrawer', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, { authenticated: true });
    let createdSku = null;
    page.route({ method: 'POST', path: '/api/admin/products' }, ({ postData }) => {
      createdSku = JSON.parse(postData);
      return jsonResponse(200, {
        success: true,
        product: { ...createdSku, id: 'prod-new-e2e' },
      });
    });

    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');

    await page.click('div.hidden.md\\:block button[title="Increase stock"], button[aria-label^="Increase stock for "]');
    await page.clickByText('button', 'Add SKU');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="admin-product-drawer-title"]');

    await page.fill('#admin-sku-name', 'E2E Test Ashwagandha');
    await page.select('#admin-sku-brand', 'Dabur');
    await page.fill('#admin-sku-pack', '60 Tablets');
    await page.fill('#admin-sku-mrp', '200');
    await page.fill('#admin-sku-sell', '175');
    await page.fill('#admin-sku-stock', '12');
    await page.click('button[type="submit"][form="admin-sku-form"]');

    await waitUntilNode(() => Boolean(createdSku), 10000, 'New SKU submitted');
    assert.equal(createdSku.name, 'E2E Test Ashwagandha');
    assertZeroRuntimeErrors(page);
  });

  test('E8-T1-05: Admin Store Settings Step-Up modal, Security Center, Supabase Tools & Sign Out', async () => {
    const page = await openPage();
    await setupMockAdminSession(page, { authenticated: true });
    let settingsCalls = 0;
    page.route({ method: 'POST', path: '/api/settings' }, ({ postData }) => {
      settingsCalls += 1;
      if (settingsCalls === 1) {
        return jsonResponse(403, { success: false, requiresStepUp: true, error: 'Step-up required' });
      }
      return jsonResponse(200, { success: true, settings: JSON.parse(postData) });
    });

    await page.goto('/admin');
    await openAdminTab(page, 'Store Settings');

    await page.clickByText('button', 'Mode 2: Full GST Tax Invoice');
    await page.fill('input[maxlength="15"]', '24AAAAA0000A1Z5');
    await page.clickByText('button[type="submit"]', 'Save Store & Billing Config');

    await page.waitForSelector('div[role="dialog"][aria-labelledby="stepup-modal-title"]');
    await page.fill('input[placeholder="Enter your current Admin PIN"]', '123456');
    await page.clickByText('div[role="dialog"][aria-labelledby="stepup-modal-title"] button[type="submit"]', 'Verify & Save Changes');
    await page.waitForHidden('div[role="dialog"][aria-labelledby="stepup-modal-title"]');
    assert.equal(settingsCalls, 2);

    await openAdminTab(page, 'Security Center');
    await openAdminTab(page, 'Supabase Tools');

    await page.click('button[title="Secure Logout"]');
    await page.waitForSelector('#admin-login-email');
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E9: Uniform 1:1 Product Image Display (R2) (5 tests)
  // =========================================================================
  test('E9-T1-01: Catalog Grid & Value Deals Shelf pass 1:1 square & <=2px row uniformity', async () => {
    const page = await openPage({ viewport: VIEWPORTS.desktop });
    await page.goto('/');
    await waitForStorefrontReady(page);

    await assertSquareUniformImage(page, {
      containerSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label] > div:first-child',
      label: 'Catalog Grid 1:1 Stage',
      requireAtLeastOneImg: true,
    });
    await assertRowUniformity(page, {
      cardSelector: 'section[aria-labelledby="catalog-section-heading"] article[aria-label]',
      stageSelector: ':scope > div:first-child',
      label: 'Catalog Grid Row Uniformity',
    });
    await assertSquareUniformImage(page, {
      containerSelector: 'section[aria-labelledby="featured-savings-heading"] article[aria-label] > div:first-child',
      label: 'Value Deals Shelf 1:1 Stage',
      requireAtLeastOneImg: true,
    });
    assertZeroRuntimeErrors(page);
  });

  test('E9-T1-02: Hero Showcase, Search Suggestions & QuickBuyModal pass 1:1 image uniformity', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await assertSquareUniformImage(page, {
      containerSelector: 'article[aria-label^="Deal of the Day:"] button[aria-label^="Inspect "]',
      label: 'Hero Deal Spotlight',
    });

    await page.fill('#catalog-search-input', 'a');
    await page.waitForSelector('div[role="region"][aria-label="Search suggestions"]');
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="region"][aria-label="Search suggestions"] button > div:first-child',
      label: 'Header Search Suggestions',
    });
    await page.pressKey('Escape');

    await page.clickByText('header button', /Quick/i);
    await page.waitForSelector('div[role="dialog"][aria-labelledby="quick-buy-title"]');
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="quick-buy-title"] div.w-12.h-12',
      label: 'QuickBuyModal Thumbnails',
    });
    assertZeroRuntimeErrors(page);
  });

  test('E9-T1-03: MedicineDetailModal main stage, thumbnails & Paired Rail are 1:1 on Desktop & Mobile', async () => {
    const page = await openPage({ viewport: VIEWPORTS.desktop });
    await page.goto('/');
    await waitForStorefrontReady(page);

    await page.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
    await page.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');

    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="medicine-detail-title"] div.bg-white.rounded-2xl.border.aspect-square',
      label: 'Detail Modal Main Stage (Desktop)',
    });
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="medicine-detail-title"] button > div.rounded-lg.bg-white',
      label: 'Detail Modal Paired Rail (Desktop)',
    });

    await page.setViewport(VIEWPORTS.mobile);
    await delay(100);
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="medicine-detail-title"] div.bg-white.rounded-2xl.border.aspect-square',
      label: 'Detail Modal Main Stage (Mobile)',
    });
    assertZeroRuntimeErrors(page);
  });

  test('E9-T1-04: CartDrawer line items, Upsell Rail & Floating Pill pass 1:1 image uniformity', async () => {
    const page = await openPage();
    await page.goto('/');
    await waitForStorefrontReady(page);

    await addFirstCatalogProductToCart(page);
    await openCartDrawer(page);

    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="cart-drawer-title"] div.w-13.h-13.rounded-xl',
      label: 'CartDrawer Line Items',
    });
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="cart-drawer-title"] div.w-\\[126px\\] > div:first-child > div:first-child',
      label: 'CartDrawer Upsell Rail',
    });
    assertZeroRuntimeErrors(page);
  });

  test('E9-T1-05: Admin Inventory (Desktop + Mobile) & ProductDrawer gallery/Add tile are 1:1 object-contain', async () => {
    const page = await openPage({ viewport: VIEWPORTS.desktop });
    await setupMockAdminSession(page, { authenticated: true });
    await page.goto('/admin');
    await openAdminTab(page, 'Inventory');

    await assertSquareUniformImage(page, {
      containerSelector: 'div.hidden.md\\:block table tbody tr td:first-child div.rounded-xl',
      label: 'Admin Inventory Desktop Table Thumbnails',
    });

    // Open Edit SKU on an item that has an image
    await page.evaluate(() => {
      const btn = document.querySelector('button[aria-label^="Edit "]') || document.querySelector('button[title="Edit SKU"]');
      if (!btn) throw new Error('No Edit SKU button found');
      btn.click();
    });
    await page.waitForSelector('div[role="dialog"][aria-labelledby="admin-product-drawer-title"]');
    await page.fill('#admin-sku-image-url', 'https://mock-images.local/sample-pack.png');
    await page.clickByText('div[role="dialog"][aria-labelledby="admin-product-drawer-title"] button', 'Add URL');

    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="admin-product-drawer-title"] div.grid.grid-cols-4 > div',
      label: 'AdminProductDrawer Gallery Previews',
      requireSquareNatural: false,
    });
    await assertSquareUniformImage(page, {
      containerSelector: 'div[role="dialog"][aria-labelledby="admin-product-drawer-title"] div.grid.grid-cols-4 > button',
      label: 'AdminProductDrawer + Add Tile',
    });

    await page.click('button[aria-label="Close product editor"]').catch(async () => {
      await page.pressKey('Escape');
    });
    await page.setViewport(VIEWPORTS.mobile);
    await delay(150);
    await assertSquareUniformImage(page, {
      containerSelector: 'div.md\\:hidden div.rounded-xl.overflow-hidden',
      label: 'Admin Inventory Mobile Card Thumbnails',
      allowZeroMatches: false,
    });
    assertZeroRuntimeErrors(page);
  });

  // =========================================================================
  // E10: Fast Initial Cold Load < 3.0s & SSR / R4 Local-Only (5 tests)
  // =========================================================================
  test('E10-T1-01: Homepage / Desktop cold load completes < 3.0s (FCP < 1.5s, LCP < 2.5s)', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.desktop,
    });
    assertR4Safety(res.tracker, 'E10-T1-01');
    assert.equal(res.errors.length, 0, `Errors: ${res.errors.join(' | ')}`);
    assert.ok(res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs, `Desktop loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`);
    assert.ok(res.aboveFoldImagesReadyMs < BUDGETS.coldLoadMs, `aboveFoldImagesReadyMs=${res.aboveFoldImagesReadyMs}ms >= ${BUDGETS.coldLoadMs}ms`);
    if (res.fcpMs !== null) {
      assert.ok(res.fcpMs < BUDGETS.fcpDesktopMs, `Desktop FCP=${res.fcpMs}ms >= ${BUDGETS.fcpDesktopMs}ms`);
    }
    if (res.lcpMs !== null) {
      assert.ok(res.lcpMs < BUDGETS.lcpDesktopMs, `Desktop LCP=${res.lcpMs}ms >= ${BUDGETS.lcpDesktopMs}ms`);
    }
  });

  test('E10-T1-02: Homepage / Mobile (390x844) Fast 3G cold load completes < 3.0s', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.mobile,
      networkProfile: NETWORK_PROFILES.fast3g,
      timeoutMs: 25000,
    });
    assertR4Safety(res.tracker, 'E10-T1-02');
    assert.equal(res.errors.length, 0);
    assert.ok(res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs, `Mobile 3G loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`);
    assert.ok(res.aboveFoldImagesReadyMs < BUDGETS.coldLoadMs, `Mobile 3G aboveFoldImagesReadyMs=${res.aboveFoldImagesReadyMs}ms >= ${BUDGETS.coldLoadMs}ms`);
    if (res.fcpMs !== null) {
      assert.ok(res.fcpMs < BUDGETS.fcpMobile3gMs, `Mobile 3G FCP=${res.fcpMs}ms >= ${BUDGETS.fcpMobile3gMs}ms`);
    }
    if (res.lcpMs !== null) {
      assert.ok(res.lcpMs < BUDGETS.lcpMobile3gMs, `Mobile 3G LCP=${res.lcpMs}ms >= ${BUDGETS.lcpMobile3gMs}ms`);
    }
  });

  test('E10-T1-03: Category page /?category=Joint+%26+Muscle+Pain cold load completes < 3.0s', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/?category=Joint+%26+Muscle+Pain',
      viewport: VIEWPORTS.desktop,
      afterLoadAction: async (p) => {
        await p.waitFor(
          () => /Joint & Muscle Pain/i.test(document.getElementById('catalog-section-heading')?.textContent || ''),
          undefined,
          { timeout: 3000, label: 'category heading hydrated' }
        );
        return p.textContent('#catalog-section-heading');
      },
    });
    assertR4Safety(res.tracker, 'E10-T1-03');
    assert.match(res.actionResult || '', /Joint & Muscle Pain/i);
    assert.ok(res.loadEventEndMs !== null && res.loadEventEndMs < BUDGETS.coldLoadMs, `Category loadEventEndMs=${res.loadEventEndMs}ms >= ${BUDGETS.coldLoadMs}ms`);
  });

  test('E10-T1-04: Cold load + opening Product Detail modal renders image < 3.0s total', async () => {
    const res = await runColdLoadSession({
      baseUrl,
      routePath: '/',
      viewport: VIEWPORTS.desktop,
      afterLoadAction: async (p, t0) => {
        await p.click('section[aria-labelledby="catalog-section-heading"] article button[aria-label^="View clinical details"]');
        await p.waitForSelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
        await p.waitFor(() => {
          const dlg = document.querySelector('div[role="dialog"][aria-labelledby="medicine-detail-title"]');
          const img = dlg?.querySelector('img');
          return img ? img.complete && img.naturalWidth > 0 : Boolean(dlg?.querySelector('svg'));
        }, undefined, { timeout: 5000, label: 'detail visual ready' });
        return Date.now() - t0;
      },
    });
    assertR4Safety(res.tracker, 'E10-T1-04');
    assert.ok(res.actionResult < BUDGETS.coldLoadMs, `Cold load + Product Detail open took ${res.actionResult}ms >= ${BUDGETS.coldLoadMs}ms`);
  });

  test('E10-T1-05: Raw SSR HTML includes live catalog product images (no INITIAL_PRODUCTS SVG flash) & R4 local-only', async () => {
    const catalog = await fetchCatalogProducts(baseUrl);
    assert.ok(catalog.length > 0, 'Expected live /api/catalog products');

    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    const decodedHtml = html
      .replace(/&amp;/g, '&')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&quot;/g, '"');

    assert.match(html, /\/api\/product-image\//, 'SSR HTML must contain /api/product-image/ URLs (no CSR waterfall)');
    const matchedLive = catalog.some((p) => decodedHtml.includes(p.name));
    assert.ok(matchedLive, 'SSR HTML must include live catalog product names');
    const nonLucideSvgs = (html.match(/<svg\b[^>]*>/gi) || []).filter(
      (tag) => !/\blucide\b/i.test(tag)
    );
    assert.equal(
      nonLucideSvgs.length,
      0,
      `Expected 0 MedicinePackVisual <svg> tags in SSR HTML, found ${nonLucideSvgs.length}`
    );
  });
});
