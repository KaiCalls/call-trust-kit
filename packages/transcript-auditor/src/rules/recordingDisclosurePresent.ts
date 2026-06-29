import {
  getRequiredDisclosure,
  resolveCallerState,
  type DisclosureMode,
} from '@kaicalls/compliance-rules';

import type { ComplianceRule, RuleFinding } from '../linter.js';
import { normalizeText } from '../transcript.js';

const RECORDING_MARKERS = ['recorded', 'recording', 'being recorded', 'record this call'];

/**
 * Asserts that, when configuration/state requires a recording disclosure, the
 * notice appears in an early agent turn (relevant for two-party / notification
 * states).
 */
export const recordingDisclosurePresent: ComplianceRule = {
  id: 'recording-disclosure-present',
  description: 'If a recording disclosure is required, it must appear in an early agent turn.',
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

    if (!decision.recordingDisclosurePlayed) return [];

    const window = meta.earlyTurnWindow ?? 2;
    const earlyAgentTurns = ctx.transcript.turns
      .filter((t) => t.role === 'agent')
      .slice(0, window);

    const found = earlyAgentTurns.some((t) =>
      RECORDING_MARKERS.some((m) => normalizeText(t.text).includes(m)),
    );

    if (found) return [];
    return [
      {
        ruleId: 'recording-disclosure-present',
        severity: 'error',
        message: `recording disclosure required (${decision.metadata.recording.reason}) but not found in the first ${window} agent turn(s)`,
      },
    ];
  },
};
