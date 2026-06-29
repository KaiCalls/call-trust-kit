/**
 * Country Calling-Hour Rules Registry
 *
 * Per-country calling-hour windows + public-holiday calendars for outbound
 * compliance. No CPaaS provider enforces these for you — it is always
 * build-your-own. This module is engineering primitives, not legal advice;
 * verify the windows against current regulation for your use case.
 *
 * To add a country:
 *   1. Research the calling-hour rule for the jurisdiction (cite a source).
 *   2. Add one entry to COUNTRY_RULES below.
 *   3. Add a holiday function if the country blocks calls on holidays.
 *   4. Add tests.
 */

import { inferTimezoneFromAreaCode } from './areaCodes.js';

export { inferTimezoneFromAreaCode };

// ─── Types ──────────────────────────────────────────────────────────────────

export interface CallingWindow {
  /** Start hour in 24h format (e.g. 9 = 9:00 AM) */
  start: number;
  /** End hour in 24h format (e.g. 20 = 8:00 PM; calls must stop before this hour) */
  end: number;
}

export interface CountryRule {
  /** ISO 3166-1 alpha-2 code */
  code: string;
  /** Country display name */
  name: string;
  /** Calling hours by day type. null = no calls allowed that day. */
  callingHours: {
    weekday: CallingWindow;
    saturday: CallingWindow | null;
    sunday: CallingWindow | null;
  };
  /** Whether outbound calls are blocked on public holidays */
  blockedOnPublicHolidays: boolean;
  /** IANA timezone fallback when number-level inference isn't possible */
  defaultTimezone: string;
  /** Regulatory body for reference */
  regulator?: string;
}

// ─── Registry ───────────────────────────────────────────────────────────────

export const COUNTRY_RULES: Record<string, CountryRule> = {
  US: {
    code: 'US',
    name: 'United States',
    callingHours: {
      weekday: { start: 8, end: 21 },
      saturday: { start: 8, end: 21 },
      sunday: { start: 8, end: 21 },
    },
    blockedOnPublicHolidays: false,
    defaultTimezone: 'America/New_York',
    regulator: 'FCC/FTC (TCPA)',
  },

  CA: {
    code: 'CA',
    name: 'Canada',
    callingHours: {
      weekday: { start: 8, end: 21 },
      saturday: { start: 8, end: 21 },
      sunday: { start: 8, end: 21 },
    },
    blockedOnPublicHolidays: false,
    defaultTimezone: 'America/Toronto',
    regulator: 'CRTC',
  },

  AU: {
    code: 'AU',
    name: 'Australia',
    callingHours: {
      weekday: { start: 9, end: 20 },
      saturday: { start: 9, end: 17 },
      sunday: null, // No calls allowed
    },
    blockedOnPublicHolidays: true,
    defaultTimezone: 'Australia/Sydney',
    regulator: 'ACMA (Do Not Call Register Act 2006)',
  },

  GB: {
    code: 'GB',
    name: 'United Kingdom',
    callingHours: {
      weekday: { start: 8, end: 21 }, // DMA Code of Practice
      saturday: { start: 9, end: 21 },
      sunday: null, // Industry consensus: no Sunday calling
    },
    blockedOnPublicHolidays: true, // Bank holidays treated same as Sundays
    defaultTimezone: 'Europe/London',
    regulator: 'ICO (PECR) + Ofcom',
  },

  NZ: {
    code: 'NZ',
    name: 'New Zealand',
    callingHours: {
      weekday: { start: 8, end: 21 }, // MA NZ Telemarketing Code s3(a)
      saturday: { start: 8, end: 21 },
      sunday: null, // MA NZ Code s3(b): "should be avoided"
    },
    blockedOnPublicHolidays: true, // MA NZ Code s3(b)
    defaultTimezone: 'Pacific/Auckland',
    regulator: 'Commerce Commission / Marketing Association NZ',
  },

  IE: {
    code: 'IE',
    name: 'Ireland',
    callingHours: {
      weekday: { start: 9, end: 21 }, // Central Bank Consumer Protection Code
      saturday: { start: 9, end: 21 },
      sunday: null, // "Monday to Saturday" excludes Sunday
    },
    blockedOnPublicHolidays: true, // Explicitly excluded in Consumer Protection Code
    defaultTimezone: 'Europe/Dublin',
    regulator: 'DPC (SI 336/2011) + Central Bank',
  },

  DE: {
    code: 'DE',
    name: 'Germany',
    callingHours: {
      weekday: { start: 8, end: 20 }, // Industry code endorsed by BNetzA
      saturday: null, // Conservative: statute doesn't explicitly authorize Saturday
      sunday: null, // Explicitly prohibited
    },
    blockedOnPublicHolidays: true, // Industry code + BNetzA practice
    defaultTimezone: 'Europe/Berlin',
    regulator: 'Bundesnetzagentur (UWG §7/§7a)',
  },
};

// ─── Conservative Default ─────────────────────────────────────────────────────

/**
 * Used for countries not yet in the registry.
 * Conservative: block Sunday, short Saturday, no holiday calls.
 */
const CONSERVATIVE_DEFAULT: CountryRule = {
  code: 'XX',
  name: 'Unknown Country',
  callingHours: {
    weekday: { start: 9, end: 20 },
    saturday: { start: 9, end: 17 },
    sunday: null,
  },
  blockedOnPublicHolidays: true,
  defaultTimezone: 'UTC',
  regulator: undefined,
};

// ─── Easter computation (shared) ──────────────────────────────────────────────

/**
 * Compute Easter Sunday using the Anonymous Gregorian algorithm.
 * Returns [month (1-based), day].
 */
function computeEasterSunday(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

// ─── Australian Public Holidays (National) ────────────────────────────────────

const AU_FIXED_HOLIDAYS = ['01-01', '01-26', '04-25', '12-25', '12-26'];

function isAUPublicHoliday(date: Date): boolean {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (AU_FIXED_HOLIDAYS.includes(mmdd)) return true;

  const year = date.getFullYear();
  const [easterMonth, easterDay] = computeEasterSunday(year);
  const easterSunday = new Date(year, easterMonth - 1, easterDay);

  const goodFriday = new Date(easterSunday);
  goodFriday.setDate(goodFriday.getDate() - 2);
  const easterSaturday = new Date(easterSunday);
  easterSaturday.setDate(easterSaturday.getDate() - 1);
  const easterMonday = new Date(easterSunday);
  easterMonday.setDate(easterMonday.getDate() + 1);

  const checkDate = date.getDate();
  const checkMonth = date.getMonth();
  return (
    (checkMonth === goodFriday.getMonth() && checkDate === goodFriday.getDate()) ||
    (checkMonth === easterSaturday.getMonth() && checkDate === easterSaturday.getDate()) ||
    (checkMonth === easterMonday.getMonth() && checkDate === easterMonday.getDate())
  );
}

// ─── GB Public Holidays (England & Wales Bank Holidays) ───────────────────────

const GB_FIXED_HOLIDAYS = ['01-01', '12-25', '12-26'];

function isGBPublicHoliday(date: Date): boolean {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (GB_FIXED_HOLIDAYS.includes(mmdd)) return true;

  const year = date.getFullYear();
  const [easterMonth, easterDay] = computeEasterSunday(year);
  const easterSunday = new Date(year, easterMonth - 1, easterDay);
  const goodFriday = new Date(easterSunday);
  goodFriday.setDate(goodFriday.getDate() - 2);
  const easterMonday = new Date(easterSunday);
  easterMonday.setDate(easterMonday.getDate() + 1);

  const checkMonth = date.getMonth();
  const checkDate = date.getDate();
  if (
    (checkMonth === goodFriday.getMonth() && checkDate === goodFriday.getDate()) ||
    (checkMonth === easterMonday.getMonth() && checkDate === easterMonday.getDate())
  )
    return true;

  // Early May Bank Holiday: 1st Monday in May
  if (checkMonth === 4 && date.getDay() === 1 && checkDate <= 7) return true;
  // Spring Bank Holiday: last Monday in May
  if (checkMonth === 4 && date.getDay() === 1 && checkDate >= 25) return true;
  // Summer Bank Holiday: last Monday in August
  if (checkMonth === 7 && date.getDay() === 1 && checkDate >= 25) return true;

  return false;
}

// ─── NZ Public Holidays ────────────────────────────────────────────────────────

const NZ_FIXED_HOLIDAYS = ['01-01', '01-02', '02-06', '04-25', '12-25', '12-26'];

/** Matariki (Maori New Year) is government-set; published dates by year. */
const NZ_MATARIKI: Record<number, string> = {
  2025: '06-20',
  2026: '07-10',
  2027: '06-25',
  2028: '07-14',
  2029: '07-06',
  2030: '06-21',
};

function isNZPublicHoliday(date: Date): boolean {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (NZ_FIXED_HOLIDAYS.includes(mmdd)) return true;

  const year = date.getFullYear();
  const checkMonth = date.getMonth();
  const checkDate = date.getDate();

  const [easterMonth, easterDay] = computeEasterSunday(year);
  const easterSunday = new Date(year, easterMonth - 1, easterDay);
  const goodFriday = new Date(easterSunday);
  goodFriday.setDate(goodFriday.getDate() - 2);
  const easterMonday = new Date(easterSunday);
  easterMonday.setDate(easterMonday.getDate() + 1);
  if (
    (checkMonth === goodFriday.getMonth() && checkDate === goodFriday.getDate()) ||
    (checkMonth === easterMonday.getMonth() && checkDate === easterMonday.getDate())
  )
    return true;

  // King's Birthday: 1st Monday in June
  if (checkMonth === 5 && date.getDay() === 1 && checkDate <= 7) return true;
  // Labour Day: 4th Monday in October
  if (checkMonth === 9 && date.getDay() === 1 && checkDate >= 22 && checkDate <= 28) return true;

  const matariki = NZ_MATARIKI[year];
  if (matariki && mmdd === matariki) return true;

  return false;
}

// ─── IE Public Holidays ────────────────────────────────────────────────────────

const IE_FIXED_HOLIDAYS = ['01-01', '02-01', '03-17', '12-25', '12-26'];

function isIEPublicHoliday(date: Date): boolean {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (IE_FIXED_HOLIDAYS.includes(mmdd)) return true;

  const year = date.getFullYear();
  const checkMonth = date.getMonth();
  const checkDate = date.getDate();

  const [easterMonth, easterDay] = computeEasterSunday(year);
  const easterSunday = new Date(year, easterMonth - 1, easterDay);
  const easterMonday = new Date(easterSunday);
  easterMonday.setDate(easterMonday.getDate() + 1);
  if (checkMonth === easterMonday.getMonth() && checkDate === easterMonday.getDate()) return true;

  // May / June / August Bank Holidays: 1st Monday
  if (checkMonth === 4 && date.getDay() === 1 && checkDate <= 7) return true;
  if (checkMonth === 5 && date.getDay() === 1 && checkDate <= 7) return true;
  if (checkMonth === 7 && date.getDay() === 1 && checkDate <= 7) return true;
  // October Bank Holiday: last Monday in October
  if (checkMonth === 9 && date.getDay() === 1 && checkDate >= 25) return true;

  return false;
}

// ─── DE Public Holidays (Nationwide) ──────────────────────────────────────────

const DE_FIXED_HOLIDAYS = ['01-01', '05-01', '10-03', '12-25', '12-26'];

function isDEPublicHoliday(date: Date): boolean {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mmdd = `${mm}-${dd}`;
  if (DE_FIXED_HOLIDAYS.includes(mmdd)) return true;

  const year = date.getFullYear();
  const checkMonth = date.getMonth();
  const checkDate = date.getDate();
  const [easterMonth, easterDay] = computeEasterSunday(year);
  const easterSunday = new Date(year, easterMonth - 1, easterDay);

  // Good Friday, Easter Monday, Ascension (Easter+39), Whit Monday (Easter+50)
  const easterRelative = [-2, 1, 39, 50];
  for (const offset of easterRelative) {
    const holiday = new Date(easterSunday);
    holiday.setDate(holiday.getDate() + offset);
    if (checkMonth === holiday.getMonth() && checkDate === holiday.getDate()) return true;
  }

  return false;
}

// ─── Public API ────────────────────────────────────────────────────────────────

/** Get the calling rule for a country. Returns conservative default for unknown countries. */
export function getCountryRule(countryCode: string): CountryRule {
  return COUNTRY_RULES[countryCode?.toUpperCase()] || CONSERVATIVE_DEFAULT;
}

/**
 * Get allowed calling hours for a country on a specific day.
 * @param dayOfWeek 0=Sunday, 1-5=weekday, 6=Saturday
 * @returns CallingWindow or null if no calls allowed
 */
export function getCallingHours(countryCode: string, dayOfWeek: number): CallingWindow | null {
  const rule = getCountryRule(countryCode);
  if (dayOfWeek === 0) return rule.callingHours.sunday;
  if (dayOfWeek === 6) return rule.callingHours.saturday;
  return rule.callingHours.weekday;
}

/**
 * Check if a specific local date is a call-blocking public holiday for the country.
 * @param localDate Date in the recipient's local timezone
 */
export function isBlockedPublicHoliday(countryCode: string, localDate: Date): boolean {
  const rule = getCountryRule(countryCode);
  if (!rule.blockedOnPublicHolidays) return false;

  switch (countryCode?.toUpperCase()) {
    case 'AU':
      return isAUPublicHoliday(localDate);
    case 'GB':
      return isGBPublicHoliday(localDate);
    case 'NZ':
      return isNZPublicHoliday(localDate);
    case 'IE':
      return isIEPublicHoliday(localDate);
    case 'DE':
      return isDEPublicHoliday(localDate);
    default:
      // Unknown countries with blockedOnPublicHolidays=true have no holiday data; don't block.
      return false;
  }
}

/** US state code -> IANA timezone fallback (when area code isn't mapped). */
const US_STATE_TIMEZONES: Record<string, string> = {
  CT: 'America/New_York', DE: 'America/New_York', FL: 'America/New_York',
  GA: 'America/New_York', MA: 'America/New_York', MD: 'America/New_York',
  ME: 'America/New_York', NC: 'America/New_York', NH: 'America/New_York',
  NJ: 'America/New_York', NY: 'America/New_York', OH: 'America/New_York',
  PA: 'America/New_York', RI: 'America/New_York', SC: 'America/New_York',
  VT: 'America/New_York', VA: 'America/New_York', WV: 'America/New_York',
  MI: 'America/Detroit', IN: 'America/Indiana/Indianapolis', KY: 'America/Kentucky/Louisville',
  DC: 'America/New_York',

  AL: 'America/Chicago', AR: 'America/Chicago', IL: 'America/Chicago',
  IA: 'America/Chicago', KS: 'America/Chicago', LA: 'America/Chicago',
  MN: 'America/Chicago', MS: 'America/Chicago', MO: 'America/Chicago',
  NE: 'America/Chicago', OK: 'America/Chicago', SD: 'America/Chicago',
  TN: 'America/Chicago', TX: 'America/Chicago', WI: 'America/Chicago',
  ND: 'America/Chicago',

  AZ: 'America/Phoenix', CO: 'America/Denver', ID: 'America/Boise',
  MT: 'America/Denver', NM: 'America/Denver', UT: 'America/Denver',
  WY: 'America/Denver',

  CA: 'America/Los_Angeles', NV: 'America/Los_Angeles', OR: 'America/Los_Angeles',
  WA: 'America/Los_Angeles',

  AK: 'America/Anchorage', HI: 'Pacific/Honolulu',

  PR: 'America/Puerto_Rico', VI: 'America/St_Thomas', GU: 'Pacific/Guam',
};

/** Infer an IANA timezone from a US state code. */
export function inferTimezoneFromState(state: string): string | null {
  return US_STATE_TIMEZONES[state?.toUpperCase()] || null;
}
