import test from 'node:test';
import assert from 'node:assert/strict';
import { smartSearchProducts } from '@/lib/searchUtils';
import { exportInventoryToCsv, parseInventoryCsvUpdates } from '@/lib/inventoryCsv';
import { autoSuggestProductMetadata } from '@/lib/productUtils';
import { filterProductsForTheme, STORE_THEMES } from '@/lib/storeThemes';
import { tStore } from '@/lib/i18n';
import { generateReferralCode, getCustomerStreakBadge } from '@/lib/customerPrefs';
import type { Product } from '@/types';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'sku-1',
    name: 'Kofjit Herbal Cough Syrup',
    brand: 'Kofjit',
    category: 'Immunity & Cold',
    packSize: '100 ml',
    form: 'Syrup',
    agencyCostPrice: 20,
    mrp: 100,
    sellingPrice: 40,
    stockQuantity: 15,
    isLive: true,
    composition: 'Honey, Vasaka, Sitopaladi',
    indications: 'Relieves cough and sore throat',
    dosage: '1-2 tsp twice daily',
    manufacturer: 'AyurSwift Partner',
    imageUrl: '/api/product-image/img_test_1',
    ...overrides,
  };
}

test('smartSearchProducts handles typos, Hindi/English symptom synonyms, and exact prefix ranking', () => {
  const catalog: Product[] = [
    makeProduct({ id: 'p1', name: 'Kofjit Herbal Cough Syrup', category: 'Immunity & Cold' }),
    makeProduct({
      id: 'p2',
      name: 'Sodacool Powder (Nimbu Masala)',
      brand: 'Sodacool',
      category: 'Digestion & Acidity',
      form: 'Powder',
      indications: 'Relieves acidity, gas and bloating',
    }),
    makeProduct({
      id: 'p3',
      name: 'Solar Pain Balm',
      brand: 'Solar',
      category: 'Joint & Muscle Pain',
      form: 'Balm',
      indications: 'Fast relief from headache and body ache',
    }),
  ];

  // Typo tolerance: "kofjeet" -> Kofjit
  const typoHit = smartSearchProducts(catalog, 'kofjeet');
  assert.equal(typoHit.length, 1);
  assert.equal(typoHit[0].id, 'p1');

  // Typo tolerance on symptom: "asidity" -> Sodacool
  const acidityHit = smartSearchProducts(catalog, 'asidity');
  assert.equal(acidityHit.length, 1);
  assert.equal(acidityHit[0].id, 'p2');

  // Hindi symptom synonym: "khansi" -> Kofjit
  const hindiHit = smartSearchProducts(catalog, 'khansi');
  assert.equal(hindiHit.length, 1);
  assert.equal(hindiHit[0].id, 'p1');

  // Transposition typo: "baml" -> Solar Pain Balm
  const balmHit = smartSearchProducts(catalog, 'baml');
  assert.equal(balmHit.length, 1);
  assert.equal(balmHit[0].id, 'p3');
});

test('exportInventoryToCsv and parseInventoryCsvUpdates round-trip diffs and reject invalid prices', () => {
  const catalog: Product[] = [
    makeProduct({
      id: 'sku-a',
      name: 'Alife Active, Nimboo Soap',
      mrp: 40,
      sellingPrice: 20,
      agencyCostPrice: 12,
      stockQuantity: 10,
      isLive: true,
    }),
    makeProduct({
      id: 'sku-b',
      name: 'Honey Cal Herbal Syrup',
      mrp: 140,
      sellingPrice: 50,
      agencyCostPrice: 30,
      stockQuantity: 8,
      isLive: true,
    }),
  ];

  const csv = exportInventoryToCsv(catalog);
  // Modify sku-a sellingPrice 20 -> 25 and stock 10 -> 22; keep sku-b unchanged
  const editedCsv = csv.replace('12,40,20,10,true', '12,40,25,22,true');
  const parsed = parseInventoryCsvUpdates(editedCsv, catalog);

  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.unchangedCount, 1);
  assert.equal(parsed.updates.length, 1);
  assert.equal(parsed.updates[0].productId, 'sku-a');
  assert.equal(parsed.updates[0].patch.sellingPrice, 25);
  assert.equal(parsed.updates[0].patch.stockQuantity, 22);

  // Reject sellingPrice > mrp
  const badCsv = csv.replace('12,40,20,10,true', '12,40,99,10,true');
  const badParsed = parseInventoryCsvUpdates(badCsv, catalog);
  assert.equal(badParsed.updates.length, 0);
  assert.equal(badParsed.errors.length, 1);
});

test('autoSuggestProductMetadata infers accurate category, form, actives, and dosage', () => {
  const cough = autoSuggestProductMetadata(
    'Kofjit Herbal Cough Syrup (With Honey, Vasaka & Sitopaladi)',
    'Kofjit',
    '100 ml'
  );
  assert.equal(cough.category, 'Immunity & Cold');
  assert.equal(cough.form, 'Syrup');
  assert.match(cough.composition, /Natural Honey/);
  assert.match(cough.composition, /Vasaka/);

  const soap = autoSuggestProductMetadata('J Fresh Haldi & Chandan Soap', 'J Fresh', '100 g');
  assert.equal(soap.category, 'Skin & Hair');
  assert.match(soap.composition, /Haldi/);
  assert.match(soap.composition, /Chandan/);
  assert.match(soap.dosage, /lather gently/i);

  const iron = autoSuggestProductMetadata(
    'Ferrohil Haematinic Syrup (Iron with Vitamin-B12 & Folic Acid)',
    'Ferrohil',
    '200 ml'
  );
  assert.equal(iron.category, 'Vitamins & Supplements');
  assert.equal(iron.form, 'Syrup');
  assert.match(iron.composition, /Elemental Iron/);
  assert.match(iron.composition, /Vitamin B12/);
});

test('STORE_THEMES and filterProductsForTheme scope products accurately across mood zones', () => {
  assert.equal(STORE_THEMES.length, 6);

  const catalog: Product[] = [
    makeProduct({ id: 'w1', name: 'Kofjit Herbal Cough Syrup', category: 'Immunity & Cold', mrp: 100, sellingPrice: 35 }),
    makeProduct({ id: 's1', name: 'J Fresh Haldi & Chandan Soap', category: 'Skin & Hair', form: 'Other', mrp: 30, sellingPrice: 20, indications: 'Skin hygiene', composition: 'Haldi, Chandan' }),
    makeProduct({ id: 'p1', name: 'Solar Pain Balm', category: 'Joint & Muscle Pain', form: 'Balm', mrp: 50, sellingPrice: 25, indications: 'Headache & joint pain', composition: 'Menthol' }),
    makeProduct({ id: 'd1', name: 'L&T Pudina Capsules', category: 'Digestion & Acidity', form: 'Capsules', mrp: 20, sellingPrice: 10, indications: 'Gas and acidity', composition: 'Pudina' }),
  ];

  assert.equal(filterProductsForTheme(catalog, 'all').length, 4);
  assert.equal(filterProductsForTheme(catalog, 'winter')[0].id, 'w1');
  assert.equal(filterProductsForTheme(catalog, 'skin')[0].id, 's1');
  assert.equal(filterProductsForTheme(catalog, 'pain')[0].id, 'p1');
  assert.equal(filterProductsForTheme(catalog, 'digestion')[0].id, 'd1');
  // Top deals ranks highest % discount first (Kofjit 65% OFF first)
  assert.equal(filterProductsForTheme(catalog, 'deals')[0].id, 'w1');
});

test('i18n, referral code, and streak badges work deterministically', () => {
  assert.equal(tStore('en', 'add'), 'ADD');
  assert.equal(tStore('gu', 'add'), 'ઉમેરો');
  assert.equal(tStore('hi', 'add'), 'जोड़ें');

  const code = generateReferralCode('9876543210');
  assert.match(code, /^AYUR3210\d{2}$/);
  assert.equal(generateReferralCode('9876543210'), code);

  assert.equal(getCustomerStreakBadge(1).title, 'AyurSwift Member');
  assert.match(getCustomerStreakBadge(4).title, /4x Order Streak/);
  assert.equal(getCustomerStreakBadge(10).title, 'VIP Member');
});
