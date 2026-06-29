/**
 * Compliance gate (pure decision).
 *
 * `evaluateComplianceGate` combines DNC state + consent state into an
 * allow/deny decision before any outbound contact. DNC takes priority over
 * consent. This is the decision half of a production compliance check — the
 * storage/lookup half is intentionally left to the caller. Not legal advice.
 */

import type { ConsentStatus, ConsentChannel } from './types.js';

export interface ComplianceGateInput {
  consentStatus?: ConsentStatus;
  dncBlocked?: boolean;
  channel: ConsentChannel;
  /**
   * If false, treat a missing/non-opted-in consent record as allowed
   * (e.g. transactional/relationship messaging where prior consent isn't
   * required). Defaults to true (require explicit opt-in).
   */
  requireExplicitConsent?: boolean;
}

export interface ComplianceGateResult {
  allowed: boolean;
  dncBlocked: boolean;
  consentStatus: ConsentStatus;
  reason?: string;
}

export function evaluateComplianceGate(input: ComplianceGateInput): ComplianceGateResult {
  const consentStatus: ConsentStatus = input.consentStatus ?? 'pending';
  const requireExplicitConsent = input.requireExplicitConsent ?? true;

  // DNC takes priority over everything else.
  if (input.dncBlocked) {
    return {
      allowed: false,
      dncBlocked: true,
      consentStatus,
      reason: `number is on the do-not-call list for ${input.channel}`,
    };
  }

  // Opt-out / revoked is a hard stop regardless of the consent requirement.
  if (consentStatus === 'opted_out' || consentStatus === 'revoked') {
    return {
      allowed: false,
      dncBlocked: false,
      consentStatus,
      reason: 'contact has opted out of communications',
    };
  }

  if (!requireExplicitConsent) {
    return { allowed: true, dncBlocked: false, consentStatus };
  }

  if (consentStatus !== 'opted_in') {
    return {
      allowed: false,
      dncBlocked: false,
      consentStatus,
      reason: consentStatus === 'pending' ? 'no consent on record' : 'consent not granted',
    };
  }

  return { allowed: true, dncBlocked: false, consentStatus };
}
