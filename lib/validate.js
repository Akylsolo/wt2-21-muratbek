import { MIN_BOOKING_MINUTES, parseTimeToMinutes } from './calculator.js';

export const HOURLY_RATE_MIN = 100;
export const HOURLY_RATE_MAX = 1000000;
export const MEMBER_TYPES = Object.freeze(['guest', 'member', 'resident']);
export const EQUIPMENT_OPTIONS = Object.freeze(['none', 'projector']);
export const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Validates raw booking input from an HTML form or URL query string.
 * Checks presence and format before converting numbers so empty strings never become 0.
 * Returns all field errors at once.
 *
 * @param {Record<string, unknown>} raw
 * @returns {{ ok: boolean, values: object, errors: Record<string, string> }}
 */
export function validateBookingInput(raw = {}) {
  const errors = {};

  const rawRate = raw.hourlyRate === undefined || raw.hourlyRate === null
    ? ''
    : String(raw.hourlyRate).trim();
  const rawStart = raw.startTime === undefined || raw.startTime === null
    ? ''
    : String(raw.startTime).trim();
  const rawEnd = raw.endTime === undefined || raw.endTime === null
    ? ''
    : String(raw.endTime).trim();
  const rawMember = raw.memberType === undefined || raw.memberType === null
    ? ''
    : String(raw.memberType).trim();
  const rawEquipment = raw.equipment === undefined || raw.equipment === null
    ? ''
    : String(raw.equipment).trim();

  let hourlyRate = null;
  if (rawRate === '') {
    errors.hourlyRate = 'Hourly rate is required';
  } else {
    const parsed = Number(rawRate);
    if (!Number.isFinite(parsed)) {
      errors.hourlyRate = 'Hourly rate must be a valid number';
    } else if (parsed < HOURLY_RATE_MIN || parsed > HOURLY_RATE_MAX) {
      errors.hourlyRate = `Hourly rate must be between ${HOURLY_RATE_MIN} and ${HOURLY_RATE_MAX} KZT`;
    } else {
      hourlyRate = parsed;
    }
  }

  let startValid = false;
  if (rawStart === '') {
    errors.startTime = 'Start time is required';
  } else if (!TIME_PATTERN.test(rawStart)) {
    errors.startTime = 'Start time must be in HH:MM format (00:00–23:59)';
  } else {
    startValid = true;
  }

  let endValid = false;
  if (rawEnd === '') {
    errors.endTime = 'End time is required';
  } else if (!TIME_PATTERN.test(rawEnd)) {
    errors.endTime = 'End time must be in HH:MM format (00:00–23:59)';
  } else {
    endValid = true;
  }

  if (startValid && endValid) {
    const startMinutes = parseTimeToMinutes(rawStart);
    const endMinutes = parseTimeToMinutes(rawEnd);
    const durationMinutes = endMinutes - startMinutes;

    if (durationMinutes <= 0) {
      errors.endTime = 'End time must be after start time';
    } else if (durationMinutes < MIN_BOOKING_MINUTES) {
      errors.endTime = 'Minimum booking duration is 1 hour (60 minutes)';
    }
  }

  if (rawMember === '') {
    errors.memberType = 'Member type is required';
  } else if (!MEMBER_TYPES.includes(rawMember)) {
    errors.memberType = `Member type must be one of: ${MEMBER_TYPES.join(', ')}`;
  }

  if (rawEquipment === '') {
    errors.equipment = 'Equipment option is required';
  } else if (!EQUIPMENT_OPTIONS.includes(rawEquipment)) {
    errors.equipment = `Equipment must be one of: ${EQUIPMENT_OPTIONS.join(', ')}`;
  }

  return {
    ok: Object.keys(errors).length === 0,
    values: {
      hourlyRate,
      startTime: rawStart,
      endTime: rawEnd,
      memberType: rawMember,
      equipment: rawEquipment,
    },
    errors,
  };
}

/**
 * Validates the optional ?limit= query parameter for GET /api/history.
 * @param {string|null} rawLimit
 * @returns {{ ok: boolean, limit?: number, error?: string }}
 */
export function validateHistoryLimit(rawLimit) {
  if (rawLimit === null || rawLimit === undefined) {
    return { ok: true, limit: 20 };
  }

  const trimmed = String(rawLimit).trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100' };
  }

  const limit = Number(trimmed);
  if (limit < 1 || limit > 100) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100' };
  }

  return { ok: true, limit };
}
