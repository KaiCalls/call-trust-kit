import { describe, expect, it } from 'vitest';

import { schemas, validate, type SchemaName } from '../src/index.js';

const NAMES: SchemaName[] = ['consentReceipt', 'optOutEvent', 'auditLogEntry', 'disclosureDecision'];

describe('schema self-examples validate', () => {
  for (const name of NAMES) {
    it(`${name}: each inline example passes its own schema`, () => {
      const schema = schemas[name] as { examples?: unknown[] };
      const examples = schema.examples ?? [];
      expect(examples.length).toBeGreaterThan(0);
      for (const example of examples) {
        const result = validate(name, example);
        expect(result.errors).toEqual([]);
        expect(result.valid).toBe(true);
      }
    });
  }
});

describe('invalid payloads are rejected', () => {
  it('rejects a consent receipt with a non-E.164 phone', () => {
    const result = validate('consentReceipt', {
      schemaVersion: '1.0.0',
      receiptId: 'f1c0a2de-0000-4a00-8a00-000000000099',
      subject: { phone: '555-1234' },
      channel: 'sms',
      status: 'opted_in',
      source: 'web_form',
      occurredAt: '2026-06-27T14:10:00Z',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects an opt-out event with an unknown eventType', () => {
    const result = validate('optOutEvent', {
      eventId: '0b9c1d2e-0000-4a00-8a00-000000000099',
      phone: '+15555550150',
      eventType: 'maybe_later',
      channel: 'both',
      occurredAt: '2026-06-27T14:30:00Z',
      source: 'inbound_sms',
    });
    expect(result.valid).toBe(false);
  });

  it('rejects an audit entry missing required newStatus', () => {
    const result = validate('auditLogEntry', {
      entryId: '7a8b9c0d-0000-4a00-8a00-000000000099',
      occurredAt: '2026-06-27T15:04:05Z',
      action: 'create',
      channel: 'voice',
      phone: '+15555550175',
    });
    expect(result.valid).toBe(false);
  });
});

describe('cross-schema $ref', () => {
  it('a consent receipt may embed a full disclosure decision', () => {
    const disclosureExample = (schemas.disclosureDecision as { examples: unknown[] }).examples[0];
    const result = validate('consentReceipt', {
      schemaVersion: '1.0.0',
      receiptId: 'f1c0a2de-0000-4a00-8a00-000000000100',
      subject: { phone: '+14155550100' },
      channel: 'voice',
      status: 'pending',
      source: 'call_disclosure',
      occurredAt: '2026-06-27T15:04:05Z',
      disclosure: disclosureExample,
    });
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });
});
