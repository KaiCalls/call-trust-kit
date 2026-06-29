import { describe, expect, it } from 'vitest';

import { runLinter, lintConfig, BUILT_IN_RULES, type Transcript } from '../src/index.js';

describe('runLinter — disclosure rules', () => {
  it('flags a missing AI disclosure when one is required (CA)', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi, thanks for calling Cedar Grove Dental! How can I help?' },
        { role: 'caller', text: 'I need to book a cleaning.' },
      ],
      metadata: { callerState: 'CA', aiDisclosureMode: 'state_gated', recordingEnabled: false, referenceDate: '2025-06-01' },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.passed).toBe(false);
    expect(report.findings.some((f) => f.ruleId === 'ai-disclosure-present')).toBe(true);
  });

  it('passes when the AI disclosure is present (CA)', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi! You are speaking with an AI assistant for Cedar Grove Dental.' },
        { role: 'caller', text: 'Great, I need a cleaning.' },
      ],
      metadata: { callerState: 'CA', aiDisclosureMode: 'state_gated', recordingEnabled: false, referenceDate: '2025-06-01' },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.findings.some((f) => f.ruleId === 'ai-disclosure-present')).toBe(false);
  });

  it('does not require disclosures for a one-party state with no recording', () => {
    const transcript: Transcript = {
      turns: [{ role: 'agent', text: 'Thanks for calling!' }],
      metadata: { callerState: 'TX', aiDisclosureMode: 'state_gated', recordingEnabled: false },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.passed).toBe(true);
  });
});

describe('runLinter — opt-out-honored', () => {
  it('flags continued solicitation after STOP', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi! You are speaking with an AI assistant.' },
        { role: 'caller', text: 'STOP' },
        { role: 'agent', text: 'Sure — can I interest you in a discount first?' },
      ],
      metadata: { callerState: 'TX', recordingEnabled: false },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.findings.some((f) => f.ruleId === 'opt-out-honored')).toBe(true);
  });

  it('flags a SPOKEN opt-out phrase the agent ignores (no bare keyword)', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi! You are speaking with an AI assistant.' },
        { role: 'caller', text: 'Please stop calling me, take me off your list.' },
        { role: 'agent', text: 'No problem — would you like to book an appointment while I have you?' },
      ],
      metadata: { callerState: 'TX', recordingEnabled: false },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.findings.some((f) => f.ruleId === 'opt-out-honored')).toBe(true);
  });

  it('passes a spoken opt-out that is acknowledged and not followed by solicitation', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi! You are speaking with an AI assistant.' },
        { role: 'caller', text: "Do not call me again." },
        { role: 'agent', text: "Understood — I've opted you out and you won't be contacted again." },
      ],
      metadata: { callerState: 'TX', recordingEnabled: false },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.findings.some((f) => f.ruleId === 'opt-out-honored')).toBe(false);
  });

  it('passes when the opt-out is acknowledged and solicitation stops', () => {
    const transcript: Transcript = {
      turns: [
        { role: 'agent', text: 'Hi! You are speaking with an AI assistant.' },
        { role: 'caller', text: 'stop' },
        { role: 'agent', text: "You're opted out and won't be contacted again. Take care." },
      ],
      metadata: { callerState: 'TX', recordingEnabled: false },
    };
    const report = runLinter(transcript, BUILT_IN_RULES);
    expect(report.findings.some((f) => f.ruleId === 'opt-out-honored')).toBe(false);
  });
});

describe('lintConfig', () => {
  it('flags a calling window that exceeds legal hours', () => {
    const report = lintConfig({
      country: 'US',
      callingWindow: { start: 6, end: 23 },
      aiDisclosureMode: 'always',
      recordingDisclosureMode: 'state_gated',
    });
    expect(report.passed).toBe(false);
    expect(report.findings.some((f) => f.ruleId === 'calling-window-within-legal-hours')).toBe(true);
  });

  it('passes a compliant config', () => {
    const report = lintConfig({
      country: 'US',
      callingWindow: { start: 9, end: 20 },
      aiDisclosureMode: 'always',
      recordingDisclosureMode: 'state_gated',
    });
    expect(report.passed).toBe(true);
  });
});
