/**
 * Normalized transcript + config models for the compliance linter.
 *
 * Provider-agnostic: any call recording can be reduced to an ordered list of
 * turns plus a little metadata. No PII is required beyond what the caller
 * chooses to include. Not legal advice.
 */

import type { DisclosureMode } from '@kaicalls/compliance-rules';

export type TurnRole = 'agent' | 'caller' | 'system';

export interface TranscriptTurn {
  role: TurnRole;
  text: string;
  /** Optional offset from call start, in milliseconds. */
  startMs?: number;
}

/** Disclosure/calling config a rule may read when judging a transcript. */
export interface AuditConfig {
  callerState?: string | null;
  businessState?: string | null;
  businessCategory?: string | null;
  recordingEnabled?: boolean;
  aiDisclosureMode?: DisclosureMode;
  recordingDisclosureMode?: DisclosureMode;
  /** How many of the first agent turns count as "early" for disclosure rules. */
  earlyTurnWindow?: number;
  referenceDate?: string;
}

export interface Transcript {
  turns: TranscriptTurn[];
  metadata?: AuditConfig & Record<string, unknown>;
}

/** Outbound calling/disclosure config validated by `lintConfig`. */
export interface OutboundConfig {
  /** ISO 3166-1 alpha-2; defaults to US. */
  country?: string;
  /** Target US state(s) for the campaign. */
  targetStates?: string[];
  /** Calling window in recipient local time. */
  callingWindow?: { start: number; end: number };
  aiDisclosureMode?: DisclosureMode;
  recordingDisclosureMode?: DisclosureMode;
  recordingEnabled?: boolean;
  channels?: Array<'voice' | 'sms'>;
}

export function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Spoken (free-text) opt-out phrases.
 *
 * SMS opt-out is a single exact keyword (STOP/CANCEL/…); `classifyKeyword`
 * handles that. But on a *spoken* transcript a caller says "stop calling me" or
 * "take me off your list", which is never a bare keyword. These phrase patterns
 * catch realistic spoken opt-outs so the `opt-out-honored` rule doesn't silently
 * pass. Match is intentionally lenient (a compliance linter should over-detect
 * opt-out intent rather than miss it).
 */
const SPOKEN_OPT_OUT_PATTERNS: RegExp[] = [
  /\bstop (calling|contacting|texting|messaging|phoning|bothering)\b/,
  /\b(do not|don'?t|never) (call|contact|text|message|phone)( me)?( again)?\b/,
  /\bquit (calling|contacting|texting)\b/,
  /\b(take|taking) me off\b/,
  /\bremove me\b/,
  /\bunsubscribe\b/,
  /\bopt(ing)? (me )?out\b/,
  /\bleave me alone\b/,
  /\b(lose|delete|forget) (my|this) number\b/,
  /\bno longer (wish|want) to (be contacted|receive|hear)\b/,
];

/**
 * Detect a spoken opt-out phrase in a caller utterance. Returns the matched
 * phrase for audit, or `{ matched: false }`.
 */
export function detectSpokenOptOut(text: string | null | undefined): {
  matched: boolean;
  phrase: string | null;
} {
  if (!text) return { matched: false, phrase: null };
  const norm = normalizeText(text);
  for (const re of SPOKEN_OPT_OUT_PATTERNS) {
    const m = norm.match(re);
    if (m) return { matched: true, phrase: m[0] };
  }
  return { matched: false, phrase: null };
}
