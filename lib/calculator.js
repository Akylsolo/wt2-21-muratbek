export const PEAK_START_MINUTES = 9 * 60; // 09:00
export const PEAK_END_MINUTES = 18 * 60; // 18:00
export const PEAK_MULTIPLIER = 1.2;
export const MIN_BOOKING_MINUTES = 60;
export const PROJECTOR_FEE_KZT = 1000;

export const DISCOUNT_RATES = Object.freeze({
  guest: 0,
  member: 0.2,
  resident: 0.4,
});

/**
 * Converts a "HH:MM" 24-hour string into minutes elapsed since 00:00.
 * @param {string} timeStr
 * @returns {number}
 */
export function parseTimeToMinutes(timeStr) {
  const [hoursStr, minutesStr] = timeStr.split(':');
  return Number(hoursStr) * 60 + Number(minutesStr);
}

/**
 * Rounds a number to 2 decimal places for display output.
 * @param {number} value
 * @returns {number}
 */
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Pure booking cost calculator for Variant 21 (Coworking and Meeting Rooms).
 * Performs all arithmetic using exact unrounded intermediates and rounds only output fields.
 *
 * @param {object} input
 * @param {number} input.hourlyRate
 * @param {string} input.startTime
 * @param {string} input.endTime
 * @param {'guest'|'member'|'resident'} input.memberType
 * @param {'none'|'projector'} input.equipment
 * @returns {object}
 */
export function calculateBookingCost({
  hourlyRate,
  startTime,
  endTime,
  memberType,
  equipment,
}) {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  const totalMinutes = endMinutes - startMinutes;

  const peakMinutes = Math.max(
    0,
    Math.min(endMinutes, PEAK_END_MINUTES) - Math.max(startMinutes, PEAK_START_MINUTES)
  );
  const offPeakMinutes = totalMinutes - peakMinutes;

  const rawHours = totalMinutes / 60;
  const rawPeakHours = peakMinutes / 60;
  const rawOffPeakHours = offPeakMinutes / 60;

  const rawBaseRoomCost = rawHours * hourlyRate;
  const rawPeakSurcharge = rawPeakHours * hourlyRate * (PEAK_MULTIPLIER - 1);
  const rawRoomSubtotal =
    rawOffPeakHours * hourlyRate + rawPeakHours * hourlyRate * PEAK_MULTIPLIER;

  const discountRate = DISCOUNT_RATES[memberType];
  const rawDiscountAmount = rawRoomSubtotal * discountRate;
  const equipmentFee = equipment === 'projector' ? PROJECTOR_FEE_KZT : 0;
  const rawTotal = rawRoomSubtotal - rawDiscountAmount + equipmentFee;

  let category;
  let categoryLabel;
  if (peakMinutes === 0) {
    category = 'off-peak';
    categoryLabel = 'Off-Peak';
  } else if (peakMinutes === totalMinutes) {
    category = 'peak';
    categoryLabel = 'Peak';
  } else {
    category = 'mixed';
    categoryLabel = 'Mixed Peak';
  }

  return {
    hours: round2(rawHours),
    peakHours: round2(rawPeakHours),
    offPeakHours: round2(rawOffPeakHours),
    baseRoomCost: round2(rawBaseRoomCost),
    peakSurcharge: round2(rawPeakSurcharge),
    discountRate,
    discountAmount: round2(rawDiscountAmount),
    equipmentFee,
    total: round2(rawTotal),
    category,
    categoryLabel,
  };
}
