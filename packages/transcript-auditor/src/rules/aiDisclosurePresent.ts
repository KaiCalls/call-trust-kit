import {
  getRequiredDisclosure,
  resolveCallerState,
  type DisclosureMode,
} from '@kaicalls/compliance-rules';

import type { ComplianceRule, RuleFinding } from '../linter.js';
import { normalizeText } from '../transcript.js';

const AI_DISCLOSURE_MARKERS = [
  'ai assistant',
  'a.i. assistant',
  'automated assistant',
  'virtual assistant',
  'artificial intelligence',
  'ai-assisted',
  'ai assisted',
  'speaking with an ai',
];

/**
 * Asserts that, when configuration/state requires an AI disclosure, the
 * disclosure appears in an early agent turn.
 */
export const aiDisclosurePresent: ComplianceRule = {
  id: 'ai-disclosure-present',
  description: 'If an AI disclosure is required, it must appear in an early agent turn.',
  severity: 'error',
  evaluate(ctx): RuleFinding[] {
    const meta = ctx.transcript.metadata ?? {};
    const callerState = resolveCallerState(null, {
      businessState: meta.callerState ?? meta.businessState ?? null,
    });
    const decision = getRequiredDisclosure({
      config: {
        ai_disclosure_mode: meta.aiDisclosureMode as DisclosureMode | undefined,
        recording_disclosure_mode: meta.recordingDisclosureMode as DisclosureMode | undefined,
        record_calls_by_default: meta.recordingEnabled,
      },
      callerState,
      businessCategory: meta.businessCategory ?? null,
      referenceDate: meta.referenceDate ? new Date(meta.referenceDate) : undefined,
    });

    if (!decision.aiDisclosurePlayed) return [];

    const window = meta.earlyTurnWindow ?? 2;
    const earlyAgentTurns = ctx.transcript.turns
      .filter((t) => t.role === 'agent')
      .slice(0, window);

    const found = earlyAgentTurns.some((t) =>
      AI_DISCLOSURE_MARKERS.some((m) => normalizeText(t.text).includes(m)),
    );

    if (found) return [];
    return [
      {
        ruleId: 'ai-disclosure-present',
        severity: 'error',
        message: `AI disclosure required (${decision.metadata.ai.reason}) but not found in the first ${window} agent turn(s)`,
      },
    ];
  },
};
