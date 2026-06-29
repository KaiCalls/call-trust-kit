import { describe, expect, it } from 'vitest';

import {
  shouldPlayRecordingDisclosure,
  isTwoPartyRecordingState,
  requiresRecordingDisclosureForState,
  getStateRecordingRequirement,
} from '../src/recordingConsent.js';

describe('recording-consent lookups', () => {
  it('classifies two-party states', () => {
    expect(isTwoPartyRecordingState('CA')).toBe(true);
    expect(isTwoPartyRecordingState('FL')).toBe(true);
    expect(isTwoPartyRecordingState('TX')).toBe(false);
  });

  it('treats notification states as requiring disclosure', () => {
    // Montana is "notification".
    expect(getStateRecordingRequirement('MT')).toBe('notification');
    expect(requiresRecordingDisclosureForState('MT')).toBe(true);
  });
});

describe('shouldPlayRecordingDisclosure', () => {
  it('never discloses when recording is disabled', () => {
    const d = shouldPlayRecordingDisclosure({ state: 'CA', recordingEnabled: false });
    expect(d.required).toBe(false);
  });

  it("always discloses under 'always' mode", () => {
    const d = shouldPlayRecordingDisclosure({ state: 'TX', recordingEnabled: true, mode: 'always' });
    expect(d.required).toBe(true);
  });

  it("never discloses under 'never' mode even in two-party states", () => {
    const d = shouldPlayRecordingDisclosure({ state: 'CA', recordingEnabled: true, mode: 'never' });
    expect(d.required).toBe(false);
  });

  it('state-gated discloses in two-party states', () => {
    const d = shouldPlayRecordingDisclosure({ state: 'CA', recordingEnabled: true, mode: 'state_gated' });
    expect(d.required).toBe(true);
    expect(d.requirement).toBe('two_party');
  });

  it('state-gated does not disclose in one-party states (non-high-risk)', () => {
    const d = shouldPlayRecordingDisclosure({ state: 'TX', recordingEnabled: true, mode: 'state_gated' });
    expect(d.required).toBe(false);
  });

  it('discloses for unknown state when high-risk', () => {
    const d = shouldPlayRecordingDisclosure({
      state: null,
      recordingEnabled: true,
      mode: 'state_gated',
      isHighRiskBusiness: true,
    });
    expect(d.required).toBe(true);
  });
});
