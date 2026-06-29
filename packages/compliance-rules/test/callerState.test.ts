import { describe, expect, it } from 'vitest';

import { resolveCallerState } from '../src/callerState.js';
import { getAllStateLaws, getStateLaw, normalizeStateCode } from '../src/stateLaws.js';
import { bundledAreaCodeCount } from '../src/areaCodes.js';

describe('resolveCallerState', () => {
  it('resolves a known area code to its state with high confidence', () => {
    const r = resolveCallerState('+14155551234');
    expect(r.state).toBe('CA');
    expect(r.source).toBe('area_code');
    expect(r.confidence).toBe('high');
  });

  it('falls back to business state when area code is unknown', () => {
    const r = resolveCallerState('+18005551234', { businessState: 'NY' });
    expect(r.state).toBe('NY');
    expect(r.source).toBe('business_fallback');
    expect(r.confidence).toBe('medium');
  });

  it('returns unknown when nothing resolves', () => {
    const r = resolveCallerState(null);
    expect(r.state).toBeNull();
    expect(r.source).toBe('unknown');
  });
});

describe('state-law matrix', () => {
  it('contains all 50 states plus DC', () => {
    expect(getAllStateLaws().length).toBe(51);
  });

  it('normalizes and looks up case-insensitively', () => {
    expect(normalizeStateCode(' ca ')).toBe('CA');
    expect(getStateLaw('ca')?.recordingConsent).toBe('two_party');
  });

  it('bundles a substantial area-code map', () => {
    expect(bundledAreaCodeCount()).toBeGreaterThan(100);
  });
});
