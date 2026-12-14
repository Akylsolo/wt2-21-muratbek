import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateBookingCost } from '../lib/calculator.js';
import { validateBookingInput } from '../lib/validate.js';

describe('calculateBookingCost (Variant 21: Coworking and Meeting Rooms)', () => {
  it('calculates a typical peak booking for a guest without equipment', () => {
    // 2 hours inside 09:00-18:00 at 5000 KZT/h * 1.2 = 12000 KZT
    const result = calculateBookingCost({
      hourlyRate: 5000,
      startTime: '09:00',
      endTime: '11:00',
      memberType: 'guest',
      equipment: 'none',
    });

    assert.deepStrictEqual(result, {
      hours: 2,
      peakHours: 2,
      offPeakHours: 0,
      baseRoomCost: 10000,
      peakSurcharge: 2000,
      discountRate: 0,
      discountAmount: 0,
      equipmentFee: 0,
      total: 12000,
      category: 'peak',
      categoryLabel: 'Peak',
    });
  });

  it('calculates a typical mixed booking for a member with projector', () => {
    // 08:00-10:30 = 2.5h total (1h off-peak + 1.5h peak) at 4000 KZT/h
    // Room subtotal = 4000 + 1.5 * 4000 * 1.2 = 4000 + 7200 = 11200
    // Member -20% = 2240; projector = +1000; total = 11200 - 2240 + 1000 = 9960
    const result = calculateBookingCost({
      hourlyRate: 4000,
      startTime: '08:00',
      endTime: '10:30',
      memberType: 'member',
      equipment: 'projector',
    });

    assert.deepStrictEqual(result, {
      hours: 2.5,
      peakHours: 1.5,
      offPeakHours: 1,
      baseRoomCost: 10000,
      peakSurcharge: 1200,
      discountRate: 0.2,
      discountAmount: 2240,
      equipmentFee: 1000,
      total: 9960,
      category: 'mixed',
      categoryLabel: 'Mixed Peak',
    });
  });

  it('calculates a typical off-peak booking for a resident', () => {
    // 18:00-20:00 = 2h off-peak at 3000 KZT/h = 6000; resident -40% = 2400; total = 3600
    const result = calculateBookingCost({
      hourlyRate: 3000,
      startTime: '18:00',
      endTime: '20:00',
      memberType: 'resident',
      equipment: 'none',
    });

    assert.deepStrictEqual(result, {
      hours: 2,
      peakHours: 0,
      offPeakHours: 2,
      baseRoomCost: 6000,
      peakSurcharge: 0,
      discountRate: 0.4,
      discountAmount: 2400,
      equipmentFee: 0,
      total: 3600,
      category: 'off-peak',
      categoryLabel: 'Off-Peak',
    });
  });

  it('treats exact boundary 08:00-09:00 (1 hour minimum) as off-peak', () => {
    const result = calculateBookingCost({
      hourlyRate: 2500,
      startTime: '08:00',
      endTime: '09:00',
      memberType: 'guest',
      equipment: 'projector',
    });

    assert.equal(result.hours, 1);
    assert.equal(result.peakHours, 0);
    assert.equal(result.offPeakHours, 1);
    assert.equal(result.peakSurcharge, 0);
    assert.equal(result.total, 3500);
    assert.equal(result.category, 'off-peak');
  });

  it('treats exact boundary 18:00-19:00 (1 hour minimum) as off-peak', () => {
    const result = calculateBookingCost({
      hourlyRate: 2500,
      startTime: '18:00',
      endTime: '19:00',
      memberType: 'member',
      equipment: 'none',
    });

    assert.equal(result.hours, 1);
    assert.equal(result.peakHours, 0);
    assert.equal(result.discountAmount, 500);
    assert.equal(result.total, 2000);
    assert.equal(result.category, 'off-peak');
  });

  it('treats exact peak window 09:00-18:00 as 100% peak', () => {
    // 9h * 1000 * 1.2 = 10800; resident -40% = 4320; total = 6480
    const result = calculateBookingCost({
      hourlyRate: 1000,
      startTime: '09:00',
      endTime: '18:00',
      memberType: 'resident',
      equipment: 'none',
    });

    assert.equal(result.hours, 9);
    assert.equal(result.peakHours, 9);
    assert.equal(result.offPeakHours, 0);
    assert.equal(result.peakSurcharge, 1800);
    assert.equal(result.discountAmount, 4320);
    assert.equal(result.total, 6480);
    assert.equal(result.category, 'peak');
  });

  it('rounds only displayed outputs and preserves exact intermediate precision', () => {
    // 08:20-09:40 = 80 min (40 min off-peak + 40 min peak) at 3000 KZT/h
    // Off-peak = (2/3)*3000 = 2000; Peak = (2/3)*3000*1.2 = 2400; Subtotal = 4400
    // Member -20% = 880; Total = 3520 (exact integers, whereas rounded hours 0.67 would drift)
    const result = calculateBookingCost({
      hourlyRate: 3000,
      startTime: '08:20',
      endTime: '09:40',
      memberType: 'member',
      equipment: 'none',
    });

    assert.equal(result.hours, 1.33);
    assert.equal(result.peakHours, 0.67);
    assert.equal(result.offPeakHours, 0.67);
    assert.equal(result.discountAmount, 880);
    assert.equal(result.total, 3520);
    assert.equal(result.category, 'mixed');
  });
});

describe('validateBookingInput', () => {
  it('collects all field errors at once and does not coerce empty strings to 0', () => {
    const res = validateBookingInput({
      hourlyRate: '',
      startTime: 'invalid',
      endTime: '09:00',
      memberType: 'vip',
      equipment: '',
    });

    assert.equal(res.ok, false);
    assert.ok(res.errors.hourlyRate);
    assert.ok(res.errors.startTime);
    assert.ok(res.errors.memberType);
    assert.ok(res.errors.equipment);
  });

  it('rejects bookings shorter than the 1 hour minimum', () => {
    const res = validateBookingInput({
      hourlyRate: '5000',
      startTime: '10:00',
      endTime: '10:45',
      memberType: 'guest',
      equipment: 'none',
    });

    assert.equal(res.ok, false);
    assert.match(res.errors.endTime, /Minimum booking duration/);
  });
});
