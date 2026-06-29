import { describe, expect, it } from 'vitest';

import {
  getRequiredDisclosure,
  isAIDisclosureRequired,
  isHighRiskBusinessCategory,
  type DisclosureConfig,
} from '../src/disclosure.js';
import type { CallerStateResolution } from '../src/callerState.js';

const unknownCallerState: CallerStateResolution = {
  state: null,
  source: 'unknown',
  confidence: 'none',
  areaCode: null,
  city: null,
  reason: 'no caller phone available',
};

const texasCallerState: CallerStateResolution = {
  state: 'TX',
  source: 'area_code',
  confidence: 'high',
  areaCode: '512',
  city: 'Austin',
  reason: 'caller area code matched a known US state',
};

const californiaCallerState: CallerStateResolution = {
  state: 'CA',
  source: 'area_code',
  confidence: 'high',
  areaCode: '415',
  city: 'San Francisco',
  reason: 'caller area code matched a known US state',
};

describe('getRequiredDisclosure — AI disclosure decision matrix', () => {
  it("plays AI disclosure on every call under 'always', regardless of caller state", () => {
    const config: DisclosureConfig = {
      ai_disclosure_mode: 'always',
      recording_disclosure_mode: 'state_gated',
      record_calls_by_default: false,
    };

    const unknown = getRequiredDisclosure({
      config,
      callerState: unknownCallerState,
      businessCategory: 'general',
    });
    expect(unknown.aiDisclosurePlayed).toBe(true);
    expect(unknown.metadata.ai.mode).toBe('always');

    // Texas has aiDisclosure: 'none', but 'always' overrides.
    const texas = getRequiredDisclosure({
      config,
      callerState: texasCallerState,
      businessCategory: 'general',
    });
    expect(texas.aiDisclosurePlayed).toBe(true);
  });

  it("does NOT play AI disclosure under 'state_gated' for a non-required state + non-high-risk use case", () => {
    const config: DisclosureConfig = {
      ai_disclosure_mode: 'state_gated',
      recording_disclosure_mode: 'state_gated',
      record_calls_by_default: false,
    };

    const decision = getRequiredDisclosure({
      config,
      callerState: texasCallerState,
      businessCategory: 'general',
    });
    expect(decision.aiDisclosurePlayed).toBe(false);
    expect(decision.metadata.ai.mode).toBe('state_gated');
  });

  it("does NOT play AI disclosure under 'never', even from a required state", () => {
    const config: DisclosureConfig = {
      ai_disclosure_mode: 'never',
      recording_disclosure_mode: 'state_gated',
      record_calls_by_default: false,
    };

    const decision = getRequiredDisclosure({
      config,
      callerState: californiaCallerState,
      businessCategory: 'general',
    });
    // California has aiDisclosure: 'required', but 'never' wins.
    expect(decision.aiDisclosurePlayed).toBe(false);
    expect(decision.metadata.ai.mode).toBe('never');
  });

  it('plays AI disclosure for a required state under state_gated once effective', () => {
    const config: DisclosureConfig = { ai_disclosure_mode: 'state_gated' };
    const decision = getRequiredDisclosure({
      config,
      callerState: californiaCallerState,
      businessCategory: 'general',
      referenceDate: new Date('2025-06-01T00:00:00Z'),
    });
    expect(decision.aiDisclosurePlayed).toBe(true);
    expect(decision.metadata.ai.requirement).toBe('required');
  });
});

describe('isAIDisclosureRequired — effective-date gating', () => {
  it('does not require a future-dated rule before its effective date', () => {
    // Colorado is "future" with effective date 2026-06-01.
    const before = isAIDisclosureRequired({
      state: 'CO',
      mode: 'state_gated',
      referenceDate: new Date('2026-01-01T00:00:00Z'),
    });
    expect(before.required).toBe(false);

    const after = isAIDisclosureRequired({
      state: 'CO',
      mode: 'state_gated',
      referenceDate: new Date('2026-07-01T00:00:00Z'),
    });
    expect(after.required).toBe(true);
  });

  it('requires disclosure for unknown state + high-risk use case under state_gated', () => {
    const decision = isAIDisclosureRequired({
      state: null,
      mode: 'state_gated',
      isHighRiskBusiness: true,
    });
    expect(decision.required).toBe(true);
  });
});

describe('isHighRiskBusinessCategory', () => {
  it('flags legal/medical/financial categories', () => {
    expect(isHighRiskBusinessCategory('Personal Injury Law Firm')).toBe(true);
    expect(isHighRiskBusinessCategory('Dental / medical office')).toBe(true);
    expect(isHighRiskBusinessCategory('Financial advisory')).toBe(true);
  });
  it('does not flag ordinary categories', () => {
    expect(isHighRiskBusinessCategory('Plumbing')).toBe(false);
    expect(isHighRiskBusinessCategory(null)).toBe(false);
  });
});
