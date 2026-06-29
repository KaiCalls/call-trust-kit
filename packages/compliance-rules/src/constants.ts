/**
 * Compliance constants.
 *
 * CTIA-standard keyword lists and TCPA-relevant numeric constants. These are
 * public/non-proprietary. Not legal advice.
 */

/** Standard opt-out keywords recognized by carriers (CTIA). */
export const SMS_OPT_OUT_KEYWORDS = [
  'STOP',
  'STOPALL',
  'UNSUBSCRIBE',
  'CANCEL',
  'END',
  'QUIT',
] as const;

/** Standard opt-in / re-subscribe keywords (CTIA). */
export const SMS_OPT_IN_KEYWORDS = ['START', 'YES', 'SUBSCRIBE', 'UNSTOP', 'OPTIN'] as const;

/** Standard help keywords (CTIA). */
export const SMS_HELP_KEYWORDS = ['HELP', 'INFO', 'SUPPORT', 'ASSIST'] as const;

/** Default calling window (recipient local time): 8:00 AM - 9:00 PM (TCPA floor). */
export const TCPA_CALLING_HOURS = { start: 8, end: 21 } as const;

/** Suggested consent-record retention period (years). */
export const TCPA_RETENTION_YEARS = 4;

/**
 * Opt-out processing deadline in business days.
 * FCC rule effective April 2025: honor opt-outs within 10 business days.
 */
export const OPT_OUT_PROCESSING_DAYS = 10;

/** US states with telemarketing rules stricter than the federal TCPA floor. */
export const STRICT_TELEMARKETING_STATES = [
  {
    state: 'FL',
    name: 'Florida',
    law: 'FTSA',
    notes: 'Stricter than TCPA; covers texts with the same rules as calls. [VERIFY]',
  },
  {
    state: 'TN',
    name: 'Tennessee',
    law: 'Tennessee Telemarketing Act',
    notes: 'Expanded to cover text messages (2024). [VERIFY]',
  },
  {
    state: 'OK',
    name: 'Oklahoma',
    law: 'Oklahoma Telephone Solicitation Act',
    notes: 'Additional consent requirements. [VERIFY]',
  },
  {
    state: 'WA',
    name: 'Washington',
    law: 'Washington TCPA',
    notes: 'State-level do-not-call list. [VERIFY]',
  },
] as const;

/**
 * Add `businessDays` business days (Mon-Fri) to a start date.
 * Used to compute the FCC `mustHonorBy` deadline for an opt-out event.
 */
export function addBusinessDays(start: Date, businessDays: number): Date {
  const result = new Date(start.getTime());
  let added = 0;
  while (added < businessDays) {
    result.setUTCDate(result.getUTCDate() + 1);
    const dow = result.getUTCDay();
    if (dow !== 0 && dow !== 6) added++;
  }
  return result;
}

/**
 * Compute the FCC opt-out honor deadline: occurredAt + OPT_OUT_PROCESSING_DAYS
 * business days. Returns an ISO date-time string.
 */
export function computeMustHonorBy(occurredAt: Date = new Date()): string {
  return addBusinessDays(occurredAt, OPT_OUT_PROCESSING_DAYS).toISOString();
}
