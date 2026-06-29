/**
 * Voice-runtime export importer.
 *
 * Maps a generic "voice agent" call export (the shape a voice-agent platform
 * emits per call) into the normalized call-log shape, hashing numbers at ingest.
 * Runtime-neutral on purpose: this reads a generic export, not any specific
 * platform's proprietary schema.
 */

import { hashNumber } from '../hash.js';
import type { CallDirection, CallDisposition, NormalizedCallRow } from '../callLog.js';

/** A generic per-call record as a voice-agent platform might export it. */
export interface VoiceRuntimeCallExport {
  /** The agent's own phone number (E.164). */
  agentNumber: string;
  /** The other party's number (E.164), if available. */
  callerNumber?: string;
  direction?: string;
  startedAt: string;
  durationSeconds?: number;
  /** Coarse call status, e.g. connected / no-answer / voicemail / failed. */
  callStatus?: string;
  /** Who/what answered, e.g. human / voicemail / ivr. */
  answerType?: string;
  /** Normalized end reason, when present. */
  endReason?: string;
  carrier?: string;
  lineType?: string;
}

export interface VoiceRuntimeImportOptions {
  salt?: string;
}

function statusToDisposition(callStatus?: string, answerType?: string): CallDisposition {
  const s = String(callStatus ?? '').toLowerCase();
  const a = String(answerType ?? '').toLowerCase();
  if (a === 'voicemail' || s === 'voicemail') return 'voicemail';
  if (s.includes('no') && s.includes('answer')) return 'no_answer';
  if (s === 'busy') return 'busy';
  if (s === 'failed' || s === 'error') return 'failed';
  if (s === 'connected' || a === 'human' || a === 'ivr' || a === 'assistant') return 'connected';
  return 'failed';
}

export function importVoiceRuntimeExport(
  rows: VoiceRuntimeCallExport[],
  options: VoiceRuntimeImportOptions = {},
): NormalizedCallRow[] {
  const salt = options.salt ?? '';
  return rows.map((row) => {
    const disposition = statusToDisposition(row.callStatus, row.answerType);
    const durationS = Number(row.durationSeconds ?? 0) || 0;
    const direction: CallDirection = String(row.direction ?? 'outbound')
      .toLowerCase()
      .startsWith('in')
      ? 'inbound'
      : 'outbound';

    return {
      ownedNumberHash: hashNumber(row.agentNumber, salt),
      counterpartyHash: row.callerNumber ? hashNumber(row.callerNumber, salt) : undefined,
      direction,
      startedAt: row.startedAt,
      answered: disposition === 'connected' || durationS > 0,
      durationS,
      disposition,
      errorCode: row.endReason ?? null,
      carrier: row.carrier ?? null,
      lineType: row.lineType ?? null,
      attestation: null,
    };
  });
}
