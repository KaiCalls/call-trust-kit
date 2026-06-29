/**
 * Generic CDR importer.
 *
 * Maps a generic carrier/CPaaS Call Detail Record export into the normalized
 * call-log shape, hashing phone numbers at ingest. Field names are intentionally
 * generic; pass a `fieldMap` to adapt to your export's column names.
 */

import { hashNumber } from '../hash.js';
import type {
  Attestation,
  CallDirection,
  CallDisposition,
  NormalizedCallRow,
} from '../callLog.js';

export interface GenericCdrFieldMap {
  ownedNumber: string;
  counterparty?: string;
  direction?: string;
  startedAt: string;
  duration?: string;
  disposition?: string;
  errorCode?: string;
  carrier?: string;
  lineType?: string;
  attestation?: string;
}

const DEFAULT_FIELD_MAP: GenericCdrFieldMap = {
  ownedNumber: 'from_number',
  counterparty: 'to_number',
  direction: 'direction',
  startedAt: 'started_at',
  duration: 'duration_s',
  disposition: 'disposition',
  errorCode: 'error_code',
  carrier: 'carrier',
  lineType: 'line_type',
  attestation: 'attestation',
};

export interface ImportOptions {
  /** Per-deployment salt for number hashing. */
  salt?: string;
  fieldMap?: Partial<GenericCdrFieldMap>;
}

const DISPOSITION_ALIASES: Record<string, CallDisposition> = {
  connected: 'connected',
  answered: 'connected',
  completed: 'connected',
  'no-answer': 'no_answer',
  no_answer: 'no_answer',
  noanswer: 'no_answer',
  'no answer': 'no_answer',
  busy: 'busy',
  voicemail: 'voicemail',
  machine: 'voicemail',
  failed: 'failed',
  error: 'failed',
  canceled: 'failed',
  cancelled: 'failed',
};

function mapDisposition(raw: unknown): CallDisposition {
  const key = String(raw ?? '').toLowerCase().trim();
  return DISPOSITION_ALIASES[key] ?? 'failed';
}

function mapDirection(raw: unknown): CallDirection {
  return String(raw ?? 'outbound').toLowerCase().startsWith('in') ? 'inbound' : 'outbound';
}

function mapAttestation(raw: unknown): Attestation | null {
  const a = String(raw ?? '').toUpperCase().trim();
  return a === 'A' || a === 'B' || a === 'C' ? (a as Attestation) : null;
}

export function importGenericCdr(
  rows: Array<Record<string, unknown>>,
  options: ImportOptions = {},
): NormalizedCallRow[] {
  const salt = options.salt ?? '';
  const map = { ...DEFAULT_FIELD_MAP, ...options.fieldMap };

  return rows.map((row) => {
    const ownedRaw = String(row[map.ownedNumber] ?? '');
    const counterRaw = map.counterparty ? row[map.counterparty] : undefined;
    const disposition = mapDisposition(map.disposition ? row[map.disposition] : undefined);
    const durationS = Number(map.duration ? row[map.duration] : 0) || 0;

    return {
      ownedNumberHash: hashNumber(ownedRaw, salt),
      counterpartyHash: counterRaw ? hashNumber(String(counterRaw), salt) : undefined,
      direction: mapDirection(map.direction ? row[map.direction] : undefined),
      startedAt: String(row[map.startedAt] ?? new Date(0).toISOString()),
      answered: disposition === 'connected' || durationS > 0,
      durationS,
      disposition,
      errorCode: map.errorCode && row[map.errorCode] != null ? String(row[map.errorCode]) : null,
      carrier: map.carrier && row[map.carrier] != null ? String(row[map.carrier]) : null,
      lineType: map.lineType && row[map.lineType] != null ? String(row[map.lineType]) : null,
      attestation: mapAttestation(map.attestation ? row[map.attestation] : undefined),
    };
  });
}
