import { describe, expect, it } from 'vitest';

import { checkQuietHours } from '../src/quietHours.js';

describe('checkQuietHours (US)', () => {
  it('allows a call at 2pm Eastern on a weekday', () => {
    // 2025-06-04 is a Wednesday. 18:00 UTC = 14:00 America/New_York (EDT).
    const now = new Date('2025-06-04T18:00:00Z');
    const r = checkQuietHours({ phone: '+12125550100' }, 'America/New_York', now);
    expect(r.allowed).toBe(true);
  });

  it('blocks a call at 6am Eastern (before 8am window) and suggests a next time', () => {
    // 10:00 UTC = 06:00 America/New_York (EDT).
    const now = new Date('2025-06-04T10:00:00Z');
    const r = checkQuietHours({ phone: '+12125550100' }, 'America/New_York', now);
    expect(r.allowed).toBe(false);
    expect(r.nextAllowedTime).toBeTypeOf('string');
  });

  it('resolves timezone from area code (Pacific) independent of fallback', () => {
    // 03:00 UTC = 20:00 (8pm) America/Los_Angeles on the prior day — still inside 8-21.
    const now = new Date('2025-06-05T03:00:00Z');
    const r = checkQuietHours({ phone: '+14155550100' }, 'America/New_York', now);
    expect(r.allowed).toBe(true);
  });
});

describe('checkQuietHours (international)', () => {
  it('blocks Sunday calls in Australia', () => {
    // 2025-06-08 is a Sunday. Use an AU number; midday Sydney.
    const now = new Date('2025-06-08T02:00:00Z'); // ~12:00 Sydney (AEST)
    const r = checkQuietHours({ phone: '+61255550100', country: 'AU' }, 'Australia/Sydney', now);
    expect(r.allowed).toBe(false);
    expect(r.reason).toMatch(/Sunday|Australia/);
  });

  it('honors an explicit country override', () => {
    const now = new Date('2025-06-04T12:00:00Z');
    const r = checkQuietHours({ phone: '+15555550100', country: 'DE', timezone: 'Europe/Berlin' }, 'UTC', now);
    // 12:00 UTC = 14:00 Berlin (CEST), within 8-20 weekday window.
    expect(r.allowed).toBe(true);
  });
});
