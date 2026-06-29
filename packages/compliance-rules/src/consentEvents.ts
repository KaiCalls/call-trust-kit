/**
 * Consent-state transition reducer.
 *
 * A pure `deriveConsentTransition(current, event)` that encodes the central
 * invariant from production telecom systems: **opt-out always wins**. An
 * `opt_out` / `revoke` can never be silently upgraded by an inbound message;
 * only an explicit `opt_in` event clears it. Not legal advice.
 */

import { SMS_OPT_OUT_KEYWORDS, SMS_OPT_IN_KEYWORDS, SMS_HELP_KEYWORDS } from './constants.js';
import type { ConsentStatus } from './types.js';

export type ConsentEventType =
  | 'opt_in'
  | 'opt_out'
  | 'revoke'
  | 'inbound_message'
  | 'inbound_call'
  | 'disclosure_played';

export interface ConsentEvent {
  type: ConsentEventType;
  /** Optional matched keyword (e.g. STOP), for audit. */
  keyword?: string | null;
}

export interface ConsentTransition {
  previous: ConsentStatus;
  next: ConsentStatus;
  changed: boolean;
  reason: string;
}

/**
 * Classify a raw inbound message body into a keyword class.
 * Matching is case-insensitive and ignores surrounding whitespace/punctuation.
 */
export function classifyKeyword(
  body: string | null | undefined,
): { kind: 'opt_out' | 'opt_in' | 'help' | 'none'; keyword: string | null } {
  if (!body) return { kind: 'none', keyword: null };
  const token = body.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!token) return { kind: 'none', keyword: null };

  if ((SMS_OPT_OUT_KEYWORDS as readonly string[]).includes(token)) {
    return { kind: 'opt_out', keyword: token };
  }
  if ((SMS_OPT_IN_KEYWORDS as readonly string[]).includes(token)) {
    return { kind: 'opt_in', keyword: token };
  }
  if ((SMS_HELP_KEYWORDS as readonly string[]).includes(token)) {
    return { kind: 'help', keyword: token };
  }
  return { kind: 'none', keyword: null };
}

/**
 * Derive the next consent status from the current status and an event.
 *
 * Invariant: once `opted_out` or `revoked`, an inbound message (even a friendly
 * one) does NOT re-consent. Only an explicit `opt_in` event restores consent.
 */
export function deriveConsentTransition(
  current: ConsentStatus,
  event: ConsentEvent,
): ConsentTransition {
  const make = (next: ConsentStatus, reason: string): ConsentTransition => ({
    previous: current,
    next,
    changed: next !== current,
    reason,
  });

  switch (event.type) {
    case 'opt_out':
      return make('opted_out', 'explicit opt-out');
    case 'revoke':
      return make('revoked', 'consent revoked');
    case 'opt_in':
      // The only path that clears a prior opt-out/revoke.
      return make('opted_in', 'explicit opt-in');
    case 'inbound_message': {
      const classified = classifyKeyword(event.keyword);
      if (classified.kind === 'opt_out') {
        return make('opted_out', `opt-out keyword "${classified.keyword}"`);
      }
      if (classified.kind === 'opt_in') {
        return make('opted_in', `opt-in keyword "${classified.keyword}"`);
      }
      // Implied consent: a consumer-initiated message implies consent to reply —
      // but ONLY from a pending state. Opt-out always wins.
      if (current === 'opted_out' || current === 'revoked') {
        return make(current, 'opt-out wins; inbound message does not re-consent');
      }
      if (current === 'pending') {
        return make('opted_in', 'consumer-initiated inbound message implies consent to reply');
      }
      return make(current, 'no change');
    }
    case 'inbound_call':
      if (current === 'opted_out' || current === 'revoked') {
        return make(current, 'opt-out wins; inbound call does not re-consent');
      }
      if (current === 'pending') {
        return make('opted_in', 'consumer-initiated inbound call implies consent to engage');
      }
      return make(current, 'no change');
    case 'disclosure_played':
      // Disclosure is an audit event; it never changes consent status.
      return make(current, 'disclosure played; status unchanged');
    default:
      return make(current, 'unrecognized event; status unchanged');
  }
}
