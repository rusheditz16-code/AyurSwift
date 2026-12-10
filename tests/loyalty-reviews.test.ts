import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COINS_PER_RUPEE,
  computeLoyaltyMilestones,
  computeRedeemableCoinDiscount,
  rollReviewRewardCoins,
  rollVipCouponAmount,
} from '@/lib/loyaltyStore';

test('review reward coins stay within 150..500 range', () => {
  for (let i = 0; i < 100; i++) {
    const coins = rollReviewRewardCoins();
    assert.ok(coins >= 150 && coins <= 500, `Unexpected coins: ${coins}`);
  }
});

test('VIP 10th-order scratch coupon stays within ₹40..₹100 and weights mostly ₹40..₹50', () => {
  let inProfitBand = 0;
  const trials = 300;
  for (let i = 0; i < trials; i++) {
    const amt = rollVipCouponAmount();
    assert.ok(amt >= 40 && amt <= 100, `Unexpected VIP coupon: ${amt}`);
    if (amt >= 40 && amt <= 50) inProfitBand++;
  }
  assert.ok(inProfitBand / trials > 0.5, `Expected majority in ₹40–₹50 band, got ${inProfitBand}/${trials}`);
});

test('5th-order free delivery and 10th-order VIP milestones calculate accurately', () => {
  const m0 = computeLoyaltyMilestones(0);
  assert.equal(m0.isNextOrderFreeDelivery, false);
  assert.equal(m0.ordersUntilFreeDelivery, 4);
  assert.equal(m0.ordersUntilVipScratch, 10);

  const m4 = computeLoyaltyMilestones(4); // upcoming order is 5th
  assert.equal(m4.isNextOrderFreeDelivery, true);
  assert.equal(m4.ordersUntilFreeDelivery, 0);
  assert.equal(m4.ordersUntilVipScratch, 6);

  const m9 = computeLoyaltyMilestones(9); // upcoming order is 10th
  assert.equal(m9.isNextOrderFreeDelivery, true);
  assert.equal(m9.ordersUntilVipScratch, 1);
});

test('coin redemption enforces 100 coins = ₹1, ₹149 min order, and 20% cap', () => {
  assert.equal(COINS_PER_RUPEE, 100);
  assert.deepEqual(computeRedeemableCoinDiscount({ coinsBalance: 500, subtotal: 100 }), {
    coinsToUse: 0,
    discountRs: 0,
  });
  assert.deepEqual(computeRedeemableCoinDiscount({ coinsBalance: 450, subtotal: 200 }), {
    coinsToUse: 400,
    discountRs: 4,
  });
  assert.deepEqual(computeRedeemableCoinDiscount({ coinsBalance: 10000, subtotal: 200 }), {
    coinsToUse: 4000,
    discountRs: 40,
  });
});
