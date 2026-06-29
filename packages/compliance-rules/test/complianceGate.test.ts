import { describe, expect, it } from 'vitest';

import { evaluateComplianceGate } from '../src/complianceGate.js';

describe('evaluateComplianceGate', () => {
  it('blocks when on DNC even if opted in', () => {
    const r = evaluateComplianceGate({ consentStatus: 'opted_in', dncBlocked: true, channel: 'sms' });
    expect(r.allowed).toBe(false);
    expect(r.dncBlocked).toBe(true);
  });

  it('blocks opted_out regardless of explicit-consent requirement', () => {
    const r = evaluateComplianceGate({
      consentStatus: 'opted_out',
      channel: 'voice',
      requireExplicitConsent: false,
    });
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/opted out/);
  });

  it('allows opted_in', () => {
    const r = evaluateComplianceGate({ consentStatus: 'opted_in', channel: 'sms' });
    expect(r.allowed).toBe(true);
  });

  it('blocks pending when explicit consent is required', () => {
    const r = evaluateComplianceGate({ consentStatus: 'pending', channel: 'sms' });
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/no consent/);
  });

  it('allows pending when explicit consent is not required', () => {
    const r = evaluateComplianceGate({
      consentStatus: 'pending',
      channel: 'sms',
      requireExplicitConsent: false,
    });
    expect(r.allowed).toBe(true);
  });
});
