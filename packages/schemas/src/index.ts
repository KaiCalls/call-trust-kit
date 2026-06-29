/**
 * @kaicalls/call-trust-schemas
 *
 * JSON Schemas (draft 2020-12) for the portable trust artifacts an AI phone
 * agent produces — consent receipts, opt-out/DNC events, audit log entries, and
 * disclosure decisions — plus compiled ajv validators and TypeScript types.
 *
 * NOT LEGAL ADVICE. These schemas describe data shapes; they do not certify
 * compliance with the TCPA, FCC/FTC rules, or any law.
 *
 * The canonical `.schema.json` files ship at the package root and are loaded at
 * runtime (works identically from source and from the built output, since both
 * sit one directory below the package root).
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Under NodeNext, ajv's CJS module is typed as `export =`, so a default import
// binds to the namespace (not constructable, not usable as a type). Import the
// named class export instead — it is both the value and the instance type.
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadSchema(file: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(packageRoot, file), 'utf8'));
}

const consentReceiptSchema = loadSchema('consent-receipt.schema.json');
const optOutEventSchema = loadSchema('opt-out-event.schema.json');
const auditLogEntrySchema = loadSchema('audit-log-entry.schema.json');
const disclosureDecisionSchema = loadSchema('disclosure-decision.schema.json');

export const schemas = {
  consentReceipt: consentReceiptSchema,
  optOutEvent: optOutEventSchema,
  auditLogEntry: auditLogEntrySchema,
  disclosureDecision: disclosureDecisionSchema,
} as const;

export type SchemaName = keyof typeof schemas;

// ── TypeScript shapes (mirror the schemas) ─────────────────────────────────────

export type ConsentChannel = 'sms' | 'voice' | 'both';
export type ConsentStatus = 'pending' | 'opted_in' | 'opted_out' | 'revoked';

export interface ConsentReceipt {
  schemaVersion: string;
  receiptId: string;
  subject: { phone: string };
  channel: ConsentChannel;
  status: ConsentStatus;
  source: string;
  consentLanguage?: string;
  disclosure?: DisclosureDecision;
  occurredAt: string;
  proof?: Record<string, unknown>;
  retentionPolicy?: { years?: number };
}

export interface OptOutEvent {
  eventId: string;
  phone: string;
  eventType: 'opt_out' | 'opt_in' | 'dnc_add' | 'dnc_remove' | 'revoke';
  channel: ConsentChannel;
  reason?: 'consumer_request' | 'complaint' | 'legal' | 'manual' | 'sms_stop';
  keyword?: string | null;
  mustHonorBy?: string;
  occurredAt: string;
  source: string;
}

export interface AuditLogEntry {
  entryId: string;
  occurredAt: string;
  action: 'opt_in' | 'opt_out' | 'revoke' | 'update' | 'create' | 'disclosure_played';
  channel: ConsentChannel;
  phone: string;
  previousStatus?: ConsentStatus | null;
  newStatus: ConsentStatus;
  source?: string;
  sourceDetails?: Record<string, unknown>;
  consentLanguage?: string | null;
  actor?: { type: 'system' | 'user' | 'agent'; id?: string } | null;
}

export interface DisclosureDecision {
  schema_version: string;
  generated_at: string;
  business_name?: string | null;
  business_category?: string | null;
  caller_state: string | null;
  caller_state_source?: 'area_code' | 'business_fallback' | 'unknown';
  caller_state_confidence?: 'high' | 'medium' | 'none';
  caller_state_reason?: string;
  caller_area_code?: string | null;
  recording_enabled: boolean;
  recording_disclosure_played: boolean;
  ai_disclosure_played: boolean;
  disclosure_text: string;
  recording: { mode: string; requirement: string; reason: string; message?: string | null };
  ai: { mode: string; requirement: string; reason: string; message?: string | null };
  unknown_state_policy?: string;
}

// ── Validators ─────────────────────────────────────────────────────────────────

// `addFormats` ships as a CJS default; interop normalizes the callable.
const formats = addFormats as unknown as (ajv: Ajv2020) => Ajv2020;

function buildAjv(): Ajv2020 {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  formats(ajv);
  // All referenced schemas must be registered so cross-file $refs resolve.
  ajv.addSchema(disclosureDecisionSchema as object);
  ajv.addSchema(consentReceiptSchema as object);
  ajv.addSchema(optOutEventSchema as object);
  ajv.addSchema(auditLogEntrySchema as object);
  return ajv;
}

const ajv = buildAjv();

function getValidator<T>(schema: Record<string, unknown>): ValidateFunction<T> {
  const id = schema.$id as string;
  const fn = ajv.getSchema(id);
  if (!fn) throw new Error(`schema not registered: ${id}`);
  return fn as ValidateFunction<T>;
}

export const validators = {
  consentReceipt: getValidator<ConsentReceipt>(consentReceiptSchema),
  optOutEvent: getValidator<OptOutEvent>(optOutEventSchema),
  auditLogEntry: getValidator<AuditLogEntry>(auditLogEntrySchema),
  disclosureDecision: getValidator<DisclosureDecision>(disclosureDecisionSchema),
};

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function formatErrors(validate: ValidateFunction): string[] {
  const errors = (validate.errors || []) as Array<{ instancePath?: string; message?: string }>;
  return errors.map((e) => `${e.instancePath || '(root)'} ${e.message ?? 'is invalid'}`.trim());
}

/** Validate an unknown payload against one of the named schemas. */
export function validate(name: SchemaName, payload: unknown): ValidationResult {
  const validateFn = validators[name];
  const valid = validateFn(payload) as boolean;
  return { valid, errors: valid ? [] : formatErrors(validateFn) };
}

