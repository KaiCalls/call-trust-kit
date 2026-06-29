/**
 * Quiet-hours check (the flagship calling-window helper).
 *
 * Country detection -> timezone resolution -> public-holiday + window check ->
 * nextAllowedTime. Covers the 7 countries in the calling-hours registry. This
 * is engineering primitives, not legal advice — verify windows for your use case.
 *
 * Phone parsing is intentionally dependency-free: a lightweight E.164 country
 * detector covers the supported dialing codes. For full international number
 * parsing/validation, wire `libphonenumber-js` in your own code and pass an
 * explicit `country` and/or `timezone` to this function.
 *
 * Timezone resolution priority:
 *   1. input.timezone (explicit always wins)
 *   2. Area-code inference (US/CA only)
 *   3. input.state inference (US only)
 *   4. Country rule's defaultTimezone
 *   5. fallbackTimezone (last resort)
 */

import {
  getCountryRule,
  getCallingHours,
  isBlockedPublicHoliday,
  inferTimezoneFromAreaCode,
  inferTimezoneFromState,
} from './callingHours.js';

export interface QuietHoursResult {
  allowed: boolean;
  reason?: string;
  nextAllowedTime?: string;
}

export interface QuietHoursInput {
  phone?: string | null;
  timezone?: string | null;
  state?: string | null;
  /** ISO 3166-1 alpha-2; overrides phone-based detection when provided. */
  country?: string | null;
}

/** Minimal E.164 country detection for the supported dialing codes. */
const DIALING_CODES: Array<{ prefix: string; country: string }> = [
  { prefix: '+1', country: 'US' }, // NANPA (US/CA share +1; windows are identical)
  { prefix: '+61', country: 'AU' },
  { prefix: '+44', country: 'GB' },
  { prefix: '+64', country: 'NZ' },
  { prefix: '+353', country: 'IE' },
  { prefix: '+49', country: 'DE' },
];

function detectCountryFromPhone(phone: string | null | undefined): {
  e164: string | null;
  country: string;
} {
  if (!phone) return { e164: null, country: 'US' };
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  // Normalize: if it already starts with + keep, else prepend + when it looks E.164-ish.
  const e164 = trimmed.startsWith('+') ? `+${digits}` : digits.length >= 10 ? `+${digits}` : null;
  if (!e164) return { e164: null, country: 'US' };
  // Longest-prefix match.
  const match = [...DIALING_CODES].sort((a, b) => b.prefix.length - a.prefix.length).find((d) =>
    e164.startsWith(d.prefix),
  );
  return { e164, country: match?.country ?? 'US' };
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getHourInTimezone(tz: string, date: Date): number {
  let dtf = dtfCache.get(`hour:${tz}`);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false });
    dtfCache.set(`hour:${tz}`, dtf);
  }
  return parseInt(dtf.format(date), 10);
}

function getDayOfWeekInTimezone(tz: string, date: Date): number {
  let dtf = dtfCache.get(`day:${tz}`);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' });
    dtfCache.set(`day:${tz}`, dtf);
  }
  const dayStr = dtf.format(date);
  const dayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return dayMap[dayStr] ?? 0;
}

function getLocalDateInTimezone(tz: string, date: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  let year = 0, month = 0, day = 0;
  for (const p of parts) {
    if (p.type === 'year') year = parseInt(p.value, 10);
    if (p.type === 'month') month = parseInt(p.value, 10);
    if (p.type === 'day') day = parseInt(p.value, 10);
  }
  return new Date(year, month - 1, day);
}

/**
 * Decide whether an outbound call is currently within the recipient's allowed
 * calling window. `now` is injectable for deterministic testing.
 */
export function checkQuietHours(
  input: QuietHoursInput,
  fallbackTimezone: string = 'America/New_York',
  now: Date = new Date(),
): QuietHoursResult {
  // ── 1. Country detection ──────────────────────────────────────────────────
  const detected = detectCountryFromPhone(input.phone);
  const countryCode = (input.country || detected.country).toUpperCase();
  const e164Phone = detected.e164;
  const countryRule = getCountryRule(countryCode);

  // ── 2. Timezone resolution ────────────────────────────────────────────────
  let recipientTimezone: string | null = null;
  if (input.timezone) {
    recipientTimezone = input.timezone;
  }
  if (!recipientTimezone && e164Phone && (countryCode === 'US' || countryCode === 'CA')) {
    recipientTimezone = inferTimezoneFromAreaCode(e164Phone);
  }
  if (!recipientTimezone && input.state && countryCode === 'US') {
    recipientTimezone = inferTimezoneFromState(input.state);
  }
  if (!recipientTimezone) {
    recipientTimezone = countryRule.defaultTimezone;
  }
  if (!recipientTimezone || recipientTimezone === 'UTC') {
    recipientTimezone = fallbackTimezone || countryRule.defaultTimezone;
  }

  // ── 3. Current local time ─────────────────────────────────────────────────
  const hour = getHourInTimezone(recipientTimezone, now);
  const dayOfWeek = getDayOfWeekInTimezone(recipientTimezone, now);

  // ── 4. Public holidays ────────────────────────────────────────────────────
  if (countryRule.blockedOnPublicHolidays) {
    const localDate = getLocalDateInTimezone(recipientTimezone, now);
    if (isBlockedPublicHoliday(countryCode, localDate)) {
      return {
        allowed: false,
        reason: `calls are blocked on public holidays in ${countryRule.name}`,
        nextAllowedTime: findNextAllowedTime(countryCode, recipientTimezone, now),
      };
    }
  }

  // ── 5. Calling-hour window ────────────────────────────────────────────────
  const window = getCallingHours(countryCode, dayOfWeek);
  if (!window) {
    return {
      allowed: false,
      reason: `no calls allowed on ${getDayName(dayOfWeek)} in ${countryRule.name}`,
      nextAllowedTime: findNextAllowedTime(countryCode, recipientTimezone, now),
    };
  }

  if (hour < window.start || hour >= window.end) {
    return {
      allowed: false,
      reason: `local time ${hour}:00 is outside ${window.start}:00-${window.end}:00 in ${recipientTimezone} (${countryRule.name})`,
      nextAllowedTime: findNextAllowedTime(countryCode, recipientTimezone, now),
    };
  }

  return { allowed: true };
}

/** Find the next allowed call time, scanning forward day-by-day. Returns ISO (UTC). */
function findNextAllowedTime(countryCode: string, timezone: string, from: Date): string {
  const hour = getHourInTimezone(timezone, from);
  const dayOfWeek = getDayOfWeekInTimezone(timezone, from);

  const todayWindow = getCallingHours(countryCode, dayOfWeek);
  if (todayWindow && hour < todayWindow.start) {
    const localDate = getLocalDateInTimezone(timezone, from);
    if (!isBlockedPublicHoliday(countryCode, localDate)) {
      return computeUTCTime(timezone, from, 0, todayWindow.start);
    }
  }

  for (let daysAhead = 1; daysAhead <= 14; daysAhead++) {
    const futureDate = new Date(from.getTime() + daysAhead * 86400000);
    const futureDow = getDayOfWeekInTimezone(timezone, futureDate);
    const futureWindow = getCallingHours(countryCode, futureDow);
    if (!futureWindow) continue;

    const localDate = getLocalDateInTimezone(timezone, futureDate);
    if (isBlockedPublicHoliday(countryCode, localDate)) continue;

    return computeUTCTime(timezone, from, daysAhead, futureWindow.start);
  }

  return computeUTCTime(timezone, from, 1, 9);
}

/** Compute a UTC ISO string for "daysAhead days from now, at targetHour in timezone". */
function computeUTCTime(timezone: string, from: Date, daysAhead: number, targetHour: number): string {
  const targetDate = new Date(from.getTime() + daysAhead * 86400000);
  const localDate = getLocalDateInTimezone(timezone, targetDate);

  const roughUtc = new Date(
    Date.UTC(localDate.getFullYear(), localDate.getMonth(), localDate.getDate(), targetHour, 0, 0),
  );
  const actualHour = getHourInTimezone(timezone, roughUtc);
  const offsetHours = actualHour - targetHour;
  roughUtc.setUTCHours(roughUtc.getUTCHours() - offsetHours);
  return roughUtc.toISOString();
}

function getDayName(dayOfWeek: number): string {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return names[dayOfWeek] || 'Unknown';
}
