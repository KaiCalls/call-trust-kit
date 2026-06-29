/**
 * Shared compliance types (genericized; no storage-specific fields).
 *
 * These mirror the JSON Schemas in `@kaicalls/call-trust-schemas` at the type
 * level. They describe consent/opt-out/audit shapes in an outside-developer's
 * vocabulary — there are no tenant identifiers or backend column names here.
 */

export type ConsentStatus = 'pending' | 'opted_in' | 'opted_out' | 'revoked';

export type ConsentChannel = 'sms' | 'voice' | 'both';

export type ConsentSource =
  | 'web_form'
  | 'sms_keyword'
  | 'manual_entry'
  | 'api'
  | 'import'
  | 'inbound_call'
  | 'recording_disclosure'
  | 'ai_disclosure'
  | 'call_disclosure';

/** Reason an opt-out / DNC event was recorded. De-proprietized vocabulary. */
export type OptOutReason = 'consumer_request' | 'complaint' | 'legal' | 'manual' | 'sms_stop';

export type OptOutEventType = 'opt_out' | 'opt_in' | 'dnc_add' | 'dnc_remove' | 'revoke';

export type AuditAction =
  | 'opt_in'
  | 'opt_out'
  | 'revoke'
  | 'update'
  | 'create'
  | 'disclosure_played';

export interface ComplianceGateState {
  /** Current consent status for the channel, if known. */
  consentStatus?: ConsentStatus;
  /** Whether the number is on a do-not-call list for the channel. */
  dncBlocked?: boolean;
}
