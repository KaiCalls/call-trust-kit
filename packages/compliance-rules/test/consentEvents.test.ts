import { describe, expect, it } from 'vitest';

import { deriveConsentTransition, classifyKeyword } from '../src/consentEvents.js';

describe('classifyKeyword', () => {
  it('recognizes STOP-class keywords case-insensitively', () => {
    expect(classifyKeyword('stop').kind).toBe('opt_out');
    expect(classifyKeyword('  UNSUBSCRIBE!').kind).toBe('opt_out');
  });
  it('recognizes START and HELP', () => {
    expect(classifyKeyword('Start').kind).toBe('opt_in');
    expect(classifyKeyword('help').kind).toBe('help');
  });
  it('returns none for ordinary text', () => {
    expect(classifyKeyword('what time do you open?').kind).toBe('none');
  });
});

describe('deriveConsentTransition — opt-out always wins', () => {
  it('opt-out keyword from pending → opted_out', () => {
    const t = deriveConsentTransition('pending', { type: 'inbound_message', keyword: 'STOP' });
    expect(t.next).toBe('opted_out');
    expect(t.changed).toBe(true);
  });

  it('inbound message from opted_out does NOT re-consent', () => {
    const t = deriveConsentTransition('opted_out', { type: 'inbound_message', keyword: 'hello again' });
    expect(t.next).toBe('opted_out');
    expect(t.changed).toBe(false);
    expect(t.reason).toMatch(/opt-out wins/);
  });

  it('inbound message from revoked does NOT re-consent', () => {
    const t = deriveConsentTransition('revoked', { type: 'inbound_call' });
    expect(t.next).toBe('revoked');
  });

  it('consumer-initiated inbound message from pending implies consent', () => {
    const t = deriveConsentTransition('pending', { type: 'inbound_message', keyword: 'do you have any openings?' });
    expect(t.next).toBe('opted_in');
  });

  it('explicit opt_in is the only path that clears an opt-out', () => {
    const t = deriveConsentTransition('opted_out', { type: 'opt_in' });
    expect(t.next).toBe('opted_in');
  });

  it('disclosure_played never changes status', () => {
    const t = deriveConsentTransition('opted_in', { type: 'disclosure_played' });
    expect(t.next).toBe('opted_in');
    expect(t.changed).toBe(false);
  });
});
