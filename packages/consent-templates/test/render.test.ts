import { describe, expect, it } from 'vitest';

import { renderConsentTemplate, getRecordingDisclosure, getAIDisclosureTemplate } from '../src/index.js';

describe('renderConsentTemplate', () => {
  it('includes AI + recording disclosure for a two-party AI-required state (voice)', () => {
    const r = renderConsentTemplate({ state: 'CA', useCase: 'inbound-booking', channel: 'voice', referenceDate: new Date('2025-06-01T00:00:00Z') });
    expect(r.rationale.aiDisclosure.included).toBe(true);
    expect(r.rationale.recordingDisclosure.included).toBe(true);
    expect(r.combinedText.length).toBeGreaterThan(0);
  });

  it('omits state-gated disclosures for a one-party non-required state (voice)', () => {
    const r = renderConsentTemplate({ state: 'TX', useCase: 'inbound-booking', channel: 'voice' });
    expect(r.rationale.aiDisclosure.included).toBe(false);
    expect(r.rationale.recordingDisclosure.included).toBe(false);
  });

  it('returns SMS keyword responses for the sms channel', () => {
    const r = renderConsentTemplate({ state: 'TX', channel: 'sms' });
    expect(r.smsResponses?.optOut).toMatch(/unsubscribed/i);
    expect(r.combinedText).toMatch(/STOP/);
  });

  it('uses firmer recording copy in two-party states', () => {
    expect(getRecordingDisclosure('CA')).toMatch(/consent/i);
    expect(getRecordingDisclosure('TX')).toBe(getRecordingDisclosure('XX'));
  });

  it('exposes disclosure variants', () => {
    expect(getAIDisclosureTemplate('brief').text.length).toBeLessThan(
      getAIDisclosureTemplate('detailed').text.length,
    );
  });
});
