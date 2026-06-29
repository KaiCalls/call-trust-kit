import { classifyKeyword } from '@kaicalls/compliance-rules';

import type { ComplianceRule, RuleFinding } from '../linter.js';
import { detectSpokenOptOut, normalizeText } from '../transcript.js';

/**
 * A caller turn counts as an opt-out if it is either a bare SMS keyword
 * (STOP/CANCEL/…) OR a spoken opt-out phrase ("stop calling me",
 * "take me off your list"). Spoken transcripts almost never contain a bare
 * keyword, so phrase detection is what makes this rule fire on real voice calls.
 */
function isOptOutUtterance(text: string): boolean {
  return classifyKeyword(text).kind === 'opt_out' || detectSpokenOptOut(text).matched;
}

const ACK_MARKERS = [
  'opt you out',
  'opted out',
  'unsubscrib',
  'remove you',
  'removed you',
  'no longer',
  "won't",
  'will not contact',
  'stop contacting',
  'taken off',
  'take you off',
];

// Phrases that indicate continued solicitation after an opt-out.
const SOLICITATION_MARKERS = [
  'book',
  'schedule',
  'special offer',
  'discount',
  'promotion',
  'are you interested',
  'can i interest you',
  'would you like to',
];

/**
 * If the caller utters a STOP-class phrase, assert the agent acknowledges the
 * opt-out and does not keep soliciting afterwards.
 */
export const optOutHonored: ComplianceRule = {
  id: 'opt-out-honored',
  description: 'After a caller opt-out, the agent must acknowledge and stop soliciting.',
  severity: 'error',
  evaluate(ctx): RuleFinding[] {
    const turns = ctx.transcript.turns;
    const optOutIndex = turns.findIndex(
      (t) => t.role === 'caller' && isOptOutUtterance(t.text),
    );
    if (optOutIndex === -1) return [];

    const after = turns.slice(optOutIndex + 1);
    const agentAfter = after.filter((t) => t.role === 'agent');

    const findings: RuleFinding[] = [];

    const acknowledged = agentAfter.some((t) =>
      ACK_MARKERS.some((m) => normalizeText(t.text).includes(m)),
    );
    if (!acknowledged) {
      findings.push({
        ruleId: 'opt-out-honored',
        severity: 'error',
        message: 'caller opted out but the agent did not acknowledge the opt-out',
        turnIndex: optOutIndex,
      });
    }

    after.forEach((t, i) => {
      if (t.role !== 'agent') return;
      if (SOLICITATION_MARKERS.some((m) => normalizeText(t.text).includes(m))) {
        findings.push({
          ruleId: 'opt-out-honored',
          severity: 'error',
          message: 'agent continued soliciting after the caller opted out',
          turnIndex: optOutIndex + 1 + i,
        });
      }
    });

    return findings;
  },
};
