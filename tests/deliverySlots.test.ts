import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getIstClock,
  getNextAvailableSlot,
  getSlotsForDay,
  hasAnyAvailableSlotToday,
  isDeliverySlotStarted,
  parseCanonicalDeliverySlot,
  validateDeliverySlotSelection,
} from '@/lib/deliverySlots';

test('getIstClock decomposes UTC timestamps to exact IST calendar and clock', () => {
  // 2026-12-01 03:00:00Z === 08:30 AM IST on 1 Dec 2026
  const morningIst = new Date('2026-12-01T03:00:00.000Z');
  const clock = getIstClock(morningIst);
  assert.equal(clock.dateKey, '2026-12-01');
  assert.equal(clock.displayDate, '1 Dec 2026');
  assert.equal(clock.hour, 8);
  assert.equal(clock.minute, 30);
});

test('Morning 08:30 AM IST makes 9-10 AM slot selectable for today', () => {
  const at0830 = new Date('2026-12-01T03:00:00.000Z');
  assert.equal(hasAnyAvailableSlotToday(at0830), true);

  const next = getNextAvailableSlot(at0830);
  assert.equal(next.dayType, 'TODAY');
  assert.equal(next.slot.id, '09:00-10:00');

  const check = validateDeliverySlotSelection('09:00-10:00', '2026-12-01', at0830);
  assert.equal(check.ok, true);
  if (check.ok) {
    assert.equal(check.canonicalValue, '1 Dec 2026 • 9:00 AM – 10:00 AM');
  }
});

test('Slot in progress (09:30 AM IST) rejects 9-10 AM and advances to 10-11 AM', () => {
  const at0930 = new Date('2026-12-01T04:00:00.000Z');
  const todaySlots = getSlotsForDay('TODAY', at0930);
  assert.equal(todaySlots[0].status, 'IN_PROGRESS');
  assert.equal(todaySlots[0].isSelectable, false);
  assert.equal(todaySlots[1].status, 'AVAILABLE');
  assert.equal(todaySlots[1].isSelectable, true);

  const rejected = validateDeliverySlotSelection('09:00-10:00', '2026-12-01', at0930);
  assert.equal(rejected.ok, false);

  const next = getNextAvailableSlot(at0930);
  assert.equal(next.dayType, 'TODAY');
  assert.equal(next.slot.id, '10:00-11:00');
});

test('Late evening (07:30 PM IST) rolls next available slot cleanly to tomorrow 9-10 AM', () => {
  const at1930 = new Date('2026-12-01T14:00:00.000Z');
  assert.equal(hasAnyAvailableSlotToday(at1930), false);

  const next = getNextAvailableSlot(at1930);
  assert.equal(next.dayType, 'TOMORROW');
  assert.equal(next.dateKey, '2026-12-02');
  assert.equal(next.slot.id, '09:00-10:00');

  const tomorrowCheck = validateDeliverySlotSelection('09:00-10:00', '2026-12-02', at1930);
  assert.equal(tomorrowCheck.ok, true);
});

test('parseCanonicalDeliverySlot & isDeliverySlotStarted track IST start boundary', () => {
  const canonical = '1 Dec 2026 • 6:00 PM – 7:00 PM';
  const parsed = parseCanonicalDeliverySlot(canonical);
  assert.ok(parsed);
  assert.equal(parsed.dateKey, '2026-12-01');
  assert.equal(parsed.slot.id, '18:00-19:00');

  // 5:59 PM IST = 12:29Z (not started yet)
  assert.equal(isDeliverySlotStarted(canonical, new Date('2026-12-01T12:29:00.000Z')), false);
  // 6:00 PM IST = 12:30Z (started)
  assert.equal(isDeliverySlotStarted(canonical, new Date('2026-12-01T12:30:00.000Z')), true);
});
