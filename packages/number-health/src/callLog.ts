/**
 * Normalized call-log model for the number-health engine.
 *
 * The engine consumes dispositions / durations / timestamps only — NEVER
 * transcripts, recordings, names, or any message content. Phone numbers arrive
 * pre-hashed (see hash.ts). This is what makes the engine OSS-safe and
 * privacy-preserving: no raw PII, no data leaves the caller's machine.
 */

export type CallDirection = 'inbound' | 'outbound';

export type CallDisposition =
  | 'connected'
  | 'no_answer'
  | 'busy'
  | 'voicemail'
  | 'failed';

export type Attestation = 'A' | 'B' | 'C';

export interface NormalizedCallRow {
  /** Hash of the OWNED number that placed/received the call (your number). */
  ownedNumberHash: string;
  /** Optional hash of the other party (not required for trend math). */
  counterpartyHash?: string;
  direction: CallDirection;
  /** ISO-8601 start time. */
  startedAt: string;
  /** Whether the call connected to a live party (or rang/answered). */
  answered: boolean;
  /** Talk/connect duration in seconds. */
  durationS: number;
  disposition: CallDisposition;
  /** Provider error/SIP code, when present. */
  errorCode?: string | null;
  /** Carrier of the dialed number, when present (enables carrier-spike detection). */
  carrier?: string | null;
  /** Line type (mobile/landline/voip/...), when present. */
  lineType?: string | null;
  /** STIR/SHAKEN attestation level, when present in the log. */
  attestation?: Attestation | null;
}

export const VALID_DISPOSITIONS: readonly CallDisposition[] = [
  'connected',
  'no_answer',
  'busy',
  'voicemail',
  'failed',
];

/** A disposition counts as "answered" for answer-rate math. */
export function isAnswered(row: NormalizedCallRow): boolean {
  return row.answered || row.disposition === 'connected';
}

/** Lightweight structural validation; returns the list of problems (empty = ok). */
export function validateCallRow(row: Partial<NormalizedCallRow>, index = 0): string[] {
  const problems: string[] = [];
  if (!row.ownedNumberHash) problems.push(`row ${index}: missing ownedNumberHash`);
  if (row.direction !== 'inbound' && row.direction !== 'outbound')
    problems.push(`row ${index}: invalid direction`);
  if (!row.startedAt || Number.isNaN(Date.parse(row.startedAt)))
    problems.push(`row ${index}: invalid startedAt`);
  if (typeof row.durationS !== 'number' || row.durationS < 0)
    problems.push(`row ${index}: invalid durationS`);
  if (!row.disposition || !VALID_DISPOSITIONS.includes(row.disposition))
    problems.push(`row ${index}: invalid disposition`);
  return problems;
}

export function validateCallLog(rows: Array<Partial<NormalizedCallRow>>): string[] {
  return rows.flatMap((r, i) => validateCallRow(r, i));
}
