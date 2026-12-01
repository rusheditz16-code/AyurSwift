import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doesSenderMatchCustomerName,
  parseUpiCreditNotification,
} from '@/lib/upiNotificationParser';
import { isVerifiedProductImageUrl } from '@/lib/initialData';
import {
  cleanDisplayBrand,
  inferAccurateProductForm,
  isBrandFilterable,
} from '@/lib/productUtils';

test('parseUpiCreditNotification extracts FamApp Format 1 and strips account balance', () => {
  const msg =
    'You received Rs.3500.0 from DABHI MITALI .. with txn ID FMPIB7008115932. Your FamX a/c balance is Rs.12066.99 on FamApp by Trio';
  const parsed = parseUpiCreditNotification(msg);
  assert.ok(parsed);
  assert.equal(parsed.amount, 3500);
  assert.equal(parsed.txnId, 'FMPIB7008115932');
  assert.equal(parsed.senderName, 'DABHI MITALI');
  assert.equal(parsed.sanitizedSummary.includes('12066.99'), false);
});

test('parseUpiCreditNotification extracts FamApp Format 2 and ignores balance', () => {
  const msg =
    'Rs 534.6 was credited to your account with transaction ID FMPIB6913513778. Currently, your account balance is Rs 6615.08 on FamPay.';
  const parsed = parseUpiCreditNotification(msg);
  assert.ok(parsed);
  assert.equal(parsed.amount, 534.6);
  assert.equal(parsed.txnId, 'FMPIB6913513778');
  assert.equal(parsed.sanitizedSummary.includes('6615.08'), false);
});

test('parseUpiCreditNotification rejects debit notifications and extracts Order ID hints', () => {
  assert.equal(parseUpiCreditNotification('You paid Rs.250 to Medical Store via UPI'), null);

  const withOrder = parseUpiCreditNotification(
    'You received Rs.285.00 from RAMESH PATEL with txn ID 433598761234 note #AS-9F2A1B'
  );
  assert.ok(withOrder);
  assert.equal(withOrder.amount, 285);
  assert.equal(withOrder.txnId, '433598761234');
  assert.equal(withOrder.orderIdHint, '#AS-9F2A1B');
});

test('doesSenderMatchCustomerName handles reversed Indian name ordering', () => {
  assert.equal(doesSenderMatchCustomerName('DABHI MITALI', 'Mitali Dabhi'), true);
  assert.equal(doesSenderMatchCustomerName('JOHN DOE', 'Mitali Dabhi'), false);
});

test('Product hygiene utilities reject stock placeholders and infer dosage forms', () => {
  assert.equal(isVerifiedProductImageUrl('https://images.unsplash.com/photo-123'), false);
  assert.equal(isVerifiedProductImageUrl('/api/product-image/img_123'), true);

  assert.equal(isBrandFilterable('Dabur'), true);
  assert.equal(isBrandFilterable('Local brand'), false);
  assert.equal(cleanDisplayBrand('Other', 'Zandu Balm 25g', 'Emami Ltd.'), 'Zandu Balm');

  assert.equal(inferAccurateProductForm('Sensopil Gel Toothpaste', '125g', 'Husk'), 'Toothpaste');
  assert.equal(inferAccurateProductForm('Dabur Honitus Cough Syrup', '100ml', 'Husk'), 'Syrup');
});
