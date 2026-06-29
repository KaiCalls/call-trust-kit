/**
 * Phone-number hashing for privacy-safe analytics.
 *
 * Phone numbers are PII. The health engine never needs raw E.164 for trend math
 * — it groups by an opaque, stable hash. Hash at ingest; keep any
 * hash -> number lookup table local and under your own control.
 */

import { createHash } from 'node:crypto';

/**
 * Stable hash of an E.164 number. Provide a per-deployment `salt` so hashes are
 * not comparable across organizations. Non-digit characters are stripped so the
 * same number hashes consistently regardless of formatting.
 */
export function hashNumber(e164OrRaw: string, salt = ''): string {
  const normalized = String(e164OrRaw).replace(/[^\d+]/g, '');
  return createHash('sha256').update(`${salt}:${normalized}`).digest('hex').slice(0, 32);
}

/** Last-4 of a number, for human-readable (still low-PII) labels. */
export function last4(e164OrRaw: string): string {
  const digits = String(e164OrRaw).replace(/\D/g, '');
  return digits.slice(-4).padStart(4, '•');
}
