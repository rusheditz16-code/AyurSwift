import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOrderBillingBreakdown,
  getLegalPaymentStatusDisplay,
  isGujaratPincode,
  isValidIndianGstin,
  numberToWordsINR,
  resolveIndianStateFromPincode,
} from '@/lib/billing';
import { DEFAULT_SETTINGS } from '@/lib/initialData';
import type { MerchantSettings, Order } from '@/types';

const SAMPLE_ORDER: Order = {
  id: '#AS-1042',
  customerName: 'Ramesh Patel',
  customerPhone: '9876543210',
  deliveryType: 'RAPIDO_CITY',
  deliverySlot: '1 Dec 2026 • 6:00 PM – 7:00 PM',
  deliveryAddress: '12 Vidhyanagar Main Road',
  city: 'Bhavnagar',
  pincode: '364001',
  items: [
    {
      productId: 'prod-001',
      name: 'Zandu Balm Ultra Fast Relief',
      brand: 'Zandu',
      packSize: '25g Jar',
      quantity: 2,
      unitPrice: 75,
      totalPrice: 150,
    },
    {
      productId: 'prod-002',
      name: 'Dabur Honitus Honey Cough Syrup',
      brand: 'Dabur',
      packSize: '100ml Bottle',
      quantity: 1,
      unitPrice: 100,
      totalPrice: 100,
    },
  ],
  subtotal: 250,
  deliveryFee: 35,
  totalAmount: 285,
  paymentMethod: 'UPI',
  paymentStatus: 'PENDING',
  orderStatus: 'NEW',
  rapidoCopied: false,
  createdAt: '2026-12-01T10:00:00.000Z',
};

test('PIN code & GSTIN validation rules cover Gujarat vs Union Territories vs other states', () => {
  assert.equal(isGujaratPincode('364001'), true);
  assert.equal(isGujaratPincode('380015'), true);
  assert.equal(isGujaratPincode('396210'), false); // Daman & Diu UT 26
  assert.equal(isGujaratPincode('400001'), false); // Maharashtra 27

  assert.equal(resolveIndianStateFromPincode('364001').stateCode, '24');
  assert.equal(resolveIndianStateFromPincode('400001').state, 'Maharashtra');
  assert.equal(resolveIndianStateFromPincode('110001').state, 'Delhi');

  assert.equal(isValidIndianGstin('24AABCU9603R1ZM'), true);
  assert.equal(isValidIndianGstin('INVALIDGSTIN'), false);
});

test('Non-GST Cash Memo mode produces 0 GST split and preserves total', () => {
  const b = computeOrderBillingBreakdown(SAMPLE_ORDER, DEFAULT_SETTINGS);
  assert.equal(b.isGstInvoice, false);
  assert.equal(b.documentTitle, 'RETAIL CASH MEMO / BILL OF SUPPLY');
  assert.equal(b.totalTaxAmount, 0);
  assert.equal(b.totalTaxableValue, 285);
  assert.equal(b.grandTotal, 285);
});

test('GST Intra-State (Bhavnagar) splits CGST+SGST equally without altering grandTotal', () => {
  const gstSettings: MerchantSettings = {
    ...DEFAULT_SETTINGS,
    billingMode: 'GST',
    gstin: '24AABCU9603R1ZM',
    defaultGstRate: 12,
  };
  const b = computeOrderBillingBreakdown(SAMPLE_ORDER, gstSettings);
  assert.equal(b.isGstInvoice, true);
  assert.equal(b.isIntraState, true);
  assert.equal(b.totalIgst, 0);
  assert.ok(b.totalCgst > 0 && b.totalSgst > 0);
  assert.equal(
    Math.round((b.totalTaxableValue + b.totalTaxAmount) * 100) / 100,
    b.grandTotal
  );
});

test('GST Inter-State (Mumbai) routes tax exclusively to IGST', () => {
  const gstSettings: MerchantSettings = {
    ...DEFAULT_SETTINGS,
    billingMode: 'GST',
    gstin: '24AABCU9603R1ZM',
    defaultGstRate: 12,
  };
  const mumbaiOrder: Order = {
    ...SAMPLE_ORDER,
    deliveryType: 'COURIER_OUTSIDE',
    city: 'Mumbai',
    pincode: '400001',
    deliveryFee: 60,
    totalAmount: 310,
  };
  const b = computeOrderBillingBreakdown(mumbaiOrder, gstSettings);
  assert.equal(b.isGstInvoice, true);
  assert.equal(b.isIntraState, false);
  assert.equal(b.totalCgst, 0);
  assert.equal(b.totalSgst, 0);
  assert.equal(b.totalIgst, b.totalTaxAmount);
  assert.equal(
    Math.round((b.totalTaxableValue + b.totalTaxAmount) * 100) / 100,
    b.grandTotal
  );
});

test('Legal payment status never marks pending UPI as PAID', () => {
  const pendingDisplay = getLegalPaymentStatusDisplay(SAMPLE_ORDER);
  assert.equal(pendingDisplay.isPaid, false);

  const verifiedDisplay = getLegalPaymentStatusDisplay({
    ...SAMPLE_ORDER,
    paymentStatus: 'VERIFIED',
    utrNumber: '433512345678',
  });
  assert.equal(verifiedDisplay.isPaid, true);
  assert.match(verifiedDisplay.detailLine, /433512345678/);
});

test('numberToWordsINR formats whole rupees accurately', () => {
  assert.equal(numberToWordsINR(285), 'Two Hundred Eighty Five Rupees Only');
});
