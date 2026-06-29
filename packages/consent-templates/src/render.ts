/**
 * renderConsentTemplate — produce the appropriate consent/disclosure snippet(s)
 * for a state + use case + channel.
 *
 * Combines the disclosure decision engine (which decides *whether* a disclosure
 * is required) with the template copy (which decides *what to say*). Powers the
 * CLI `consent-template` command. Not legal advice.
 */

import {
  getRequiredDisclosure,
  resolveCallerState,
  isHighRiskBusinessCategory,
  type DisclosureMode,
} from '@kaicalls/compliance-rules';

import { getAIDisclosureTemplate, type DisclosureVariant } from './aiDisclosure.js';
import { getRecordingDisclosure } from './recordingDisclosure.js';
import { DEFAULT_SMS_RESPONSES } from './keywords.js';

export type TemplateChannel = 'voice' | 'sms' | 'both';

export interface RenderConsentTemplateParams {
  state?: string | null;
  useCase?: string | null;
  channel?: TemplateChannel;
  /** Disclosure variant for AI copy. */
  variant?: DisclosureVariant;
  /** Force recording on/off; defaults to true (recording enabled). */
  recordingEnabled?: boolean;
  /** Disclosure mode for AI + recording gating. */
  mode?: DisclosureMode;
  referenceDate?: Date;
}

export interface RenderedConsentTemplate {
  state: string | null;
  channel: TemplateChannel;
  /** Ordered snippet list for the chosen channel. */
  snippets: string[];
  /** Snippets joined into one block. */
  combinedText: string;
  /** Why each disclosure was (or wasn't) included. */
  rationale: {
    aiDisclosure: { included: boolean; reason: string };
    recordingDisclosure: { included: boolean; reason: string };
  };
  /** SMS keyword responses (present for sms/both). */
  smsResponses?: typeof DEFAULT_SMS_RESPONSES;
}

export function renderConsentTemplate(
  params: RenderConsentTemplateParams = {},
): RenderedConsentTemplate {
  const channel: TemplateChannel = params.channel ?? 'voice';
  const variant: DisclosureVariant = params.variant ?? 'standard';
  const mode: DisclosureMode = params.mode ?? 'state_gated';
  const recordingEnabled = params.recordingEnabled ?? true;

  // Treat the use case string as the "business category" for high-risk gating
  // (e.g. "personal-injury-intake" trips the legal high-risk pattern).
  const useCase = params.useCase ?? null;
  const callerState = resolveCallerState(null, { businessState: params.state });

  const decision = getRequiredDisclosure({
    config: {
      ai_disclosure_mode: mode,
      recording_disclosure_mode: mode,
      record_calls_by_default: recordingEnabled,
    },
    callerState,
    businessCategory: useCase,
    referenceDate: params.referenceDate,
  });

  const snippets: string[] = [];

  if (channel === 'voice' || channel === 'both') {
    if (decision.aiDisclosurePlayed) {
      snippets.push(getAIDisclosureTemplate(variant).text);
    }
    if (decision.recordingDisclosurePlayed) {
      snippets.push(getRecordingDisclosure(decision.callerState));
    }
  }

  let smsResponses: typeof DEFAULT_SMS_RESPONSES | undefined;
  if (channel === 'sms' || channel === 'both') {
    smsResponses = DEFAULT_SMS_RESPONSES;
    snippets.push(
      isHighRiskBusinessCategory(useCase)
        ? 'You consent to receive text messages related to your request. Msg & data rates may apply. Reply STOP to opt out, HELP for help.'
        : 'Reply STOP to opt out, HELP for help. Msg & data rates may apply.',
    );
  }

  return {
    state: decision.callerState,
    channel,
    snippets,
    combinedText: snippets.join(' '),
    rationale: {
      aiDisclosure: {
        included: decision.aiDisclosurePlayed,
        reason: decision.metadata.ai.reason,
      },
      recordingDisclosure: {
        included: decision.recordingDisclosurePlayed,
        reason: decision.metadata.recording.reason,
      },
    },
    smsResponses,
  };
}
