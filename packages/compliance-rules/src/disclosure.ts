/**
 * Disclosure decision engine.
 *
 * Combines the AI-disclosure and recording-disclosure decisions into a single
 * disclosure text plus an audit-grade `DisclosureDecision` object that records
 * exactly why a disclosure was (or was not) required for a call. Pure and
 * dependency-free. Not legal advice.
 */

import type { CallerStateResolution } from './callerState.js';
import { getStateLaw, normalizeStateCode, type AIDisclosureRequirement } from './stateLaws.js';
import { shouldPlayRecordingDisclosure, type DisclosureMode } from './recordingConsent.js';

/** Bump when the shape of `DisclosureDecisionMetadata` changes. */
export const DISCLOSURE_DECISION_SCHEMA_VERSION = '1.0.0';

export const DEFAULT_AI_DISCLOSURE_MESSAGE =
  'You are speaking with an AI assistant for this business.';

export const DEFAULT_RECORDING_DISCLOSURE_MESSAGE =
  'This call may be recorded for quality and training purposes.';

const HIGH_RISK_CATEGORY_PATTERNS = [
  'law',
  'legal',
  'attorney',
  'medical',
  'health',
  'finance',
  'financial',
  'insurance',
  'debt',
  'credit',
];

/**
 * Disclosure configuration. Field names mirror what an outbound config or agent
 * settings object would carry — they are not tied to any specific backend.
 */
export interface DisclosureConfig {
  ai_disclosure_enabled?: boolean | null;
  ai_disclosure_message?: string | null;
  ai_disclosure_mode?: DisclosureMode | null;
  record_calls_by_default?: boolean | null;
  recording_disclosure_mode?: DisclosureMode | null;
  recording_disclosure_message?: string | null;
}

export interface RequiredDisclosureParams {
  config?: DisclosureConfig | null;
  callerState: CallerStateResolution;
  businessCategory?: string | null;
  businessName?: string | null;
  /** Override "now" for effective-date gating and deterministic tests. */
  referenceDate?: Date;
}

export interface DisclosureDecision {
  text: string;
  aiDisclosurePlayed: boolean;
  recordingDisclosurePlayed: boolean;
  recordingEnabled: boolean;
  callerState: string | null;
  callerStateSource: CallerStateResolution['source'];
  callerStateReason: string;
  metadata: DisclosureDecisionMetadata;
}

export interface DisclosureDecisionMetadata {
  schema_version: string;
  generated_at: string;
  business_name: string | null;
  business_category: string | null;
  caller_state: string | null;
  caller_state_source: CallerStateResolution['source'];
  caller_state_confidence: CallerStateResolution['confidence'];
  caller_state_reason: string;
  caller_area_code: string | null;
  recording_enabled: boolean;
  recording_disclosure_played: boolean;
  ai_disclosure_played: boolean;
  disclosure_text: string;
  recording: {
    mode: DisclosureMode;
    requirement: string;
    reason: string;
    message: string | null;
  };
  ai: {
    mode: DisclosureMode;
    requirement: AIDisclosureRequirement | 'unknown';
    reason: string;
    message: string | null;
  };
  unknown_state_policy: string;
}

export function isHighRiskBusinessCategory(category: string | null | undefined): boolean {
  if (!category) return false;
  const normalized = category.toLowerCase();
  return HIGH_RISK_CATEGORY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

/**
 * Fallback for configs where the mode is unset. We keep the fallback at
 * `'state_gated'` so legacy/unspecified configs preserve conservative behavior.
 */
function normalizeMode(mode: DisclosureMode | null | undefined): DisclosureMode {
  return mode || 'state_gated';
}

function isEffectiveDateActive(effectiveDate: string | undefined, referenceDate: Date): boolean {
  if (!effectiveDate) return true;
  return referenceDate.getTime() >= new Date(`${effectiveDate}T00:00:00Z`).getTime();
}

export function getAIDisclosureLanguage(config?: DisclosureConfig | null): string {
  const configured = config?.ai_disclosure_message?.trim();
  return configured || DEFAULT_AI_DISCLOSURE_MESSAGE;
}

export function getRecordingDisclosureLanguage(config?: DisclosureConfig | null): string {
  const configured = config?.recording_disclosure_message?.trim();
  return configured || DEFAULT_RECORDING_DISCLOSURE_MESSAGE;
}

export function isAIDisclosureRequired(params: {
  state?: string | null;
  mode?: DisclosureMode | null;
  aiDisclosureEnabled?: boolean | null;
  isHighRiskBusiness?: boolean;
  referenceDate?: Date;
}): { required: boolean; requirement: AIDisclosureRequirement | 'unknown'; reason: string } {
  if (params.aiDisclosureEnabled === false) {
    return {
      required: false,
      requirement: 'unknown',
      reason: 'AI disclosure toggle is disabled',
    };
  }

  const mode = normalizeMode(params.mode);
  const state = normalizeStateCode(params.state);
  const stateLaw = getStateLaw(state);
  const requirement = stateLaw?.aiDisclosure || 'unknown';
  const referenceDate = params.referenceDate || new Date();

  if (mode === 'never') {
    return { required: false, requirement, reason: 'configuration disables AI disclosures' };
  }

  if (mode === 'always') {
    return {
      required: true,
      requirement,
      reason: 'configuration requires AI disclosure on every call',
    };
  }

  if (requirement === 'required') {
    const active = isEffectiveDateActive(stateLaw?.aiDisclosureEffectiveDate, referenceDate);
    return {
      required: active,
      requirement,
      reason: active
        ? `${state} has a state-gated AI disclosure requirement`
        : `${state} AI disclosure requirement is not effective yet`,
    };
  }

  if (requirement === 'future') {
    const active = isEffectiveDateActive(stateLaw?.aiDisclosureEffectiveDate, referenceDate);
    return {
      required: active,
      requirement,
      reason: active
        ? `${state} future-dated AI disclosure rule is now active`
        : `${state} future-dated AI disclosure rule is not active yet`,
    };
  }

  if (requirement === 'unknown' && params.isHighRiskBusiness) {
    return {
      required: true,
      requirement,
      reason: 'caller state is unknown and the use case is high risk',
    };
  }

  return {
    required: false,
    requirement,
    reason:
      requirement === 'limited'
        ? `${state} AI rule is limited and not enforced as a general call disclosure [VERIFY]`
        : state
          ? `${state} has no state-gated AI disclosure requirement`
          : 'caller state is unknown and the use case is not high risk',
  };
}

export function getRequiredDisclosure(params: RequiredDisclosureParams): DisclosureDecision {
  const config = params.config || {};
  const state = params.callerState.state;
  const isHighRiskBusiness = isHighRiskBusinessCategory(params.businessCategory);
  const recordingEnabled = config.record_calls_by_default ?? true;
  const recordingMode = normalizeMode(config.recording_disclosure_mode);
  const aiMode = normalizeMode(config.ai_disclosure_mode);

  const recordingDecision = shouldPlayRecordingDisclosure({
    state,
    recordingEnabled,
    mode: recordingMode,
    isHighRiskBusiness,
  });
  const aiDecision = isAIDisclosureRequired({
    state,
    mode: aiMode,
    aiDisclosureEnabled: config.ai_disclosure_enabled,
    isHighRiskBusiness,
    referenceDate: params.referenceDate,
  });

  const messages = [
    aiDecision.required ? getAIDisclosureLanguage(config) : null,
    recordingDecision.required ? getRecordingDisclosureLanguage(config) : null,
  ].filter((message): message is string => Boolean(message));
  const text = messages.join(' ');

  return {
    text,
    aiDisclosurePlayed: aiDecision.required,
    recordingDisclosurePlayed: recordingDecision.required,
    recordingEnabled,
    callerState: state,
    callerStateSource: params.callerState.source,
    callerStateReason: params.callerState.reason,
    metadata: {
      schema_version: DISCLOSURE_DECISION_SCHEMA_VERSION,
      generated_at: new Date().toISOString(),
      business_name: params.businessName || null,
      business_category: params.businessCategory || null,
      caller_state: state,
      caller_state_source: params.callerState.source,
      caller_state_confidence: params.callerState.confidence,
      caller_state_reason: params.callerState.reason,
      caller_area_code: params.callerState.areaCode,
      recording_enabled: recordingEnabled,
      recording_disclosure_played: recordingDecision.required,
      ai_disclosure_played: aiDecision.required,
      disclosure_text: text,
      recording: {
        mode: recordingMode,
        requirement: recordingDecision.requirement,
        reason: recordingDecision.reason,
        message: recordingDecision.required ? getRecordingDisclosureLanguage(config) : null,
      },
      ai: {
        mode: aiMode,
        requirement: aiDecision.requirement,
        reason: aiDecision.reason,
        message: aiDecision.required ? getAIDisclosureLanguage(config) : null,
      },
      unknown_state_policy:
        'If caller state cannot be inferred, use the business-state fallback; if still unknown, disclose for high-risk use cases and otherwise follow state-gated settings. [VERIFY]',
    },
  };
}

export function prependDisclosureToFirstMessage(
  disclosureText: string,
  firstMessage?: string | null,
): string {
  const trimmedDisclosure = compactDefaultDisclosureText(disclosureText);
  const trimmedGreeting = firstMessage?.trim() || '';

  if (!trimmedDisclosure) return trimmedGreeting;
  if (!trimmedGreeting) return trimmedDisclosure;
  if (trimmedGreeting.startsWith(trimmedDisclosure)) return trimmedGreeting;

  return `${trimmedDisclosure} ${trimmedGreeting}`;
}

export function compactDefaultDisclosureText(disclosureText: string): string {
  const trimmedDisclosure = disclosureText.trim();
  if (!trimmedDisclosure) return '';

  const defaultCombined = `${DEFAULT_AI_DISCLOSURE_MESSAGE} ${DEFAULT_RECORDING_DISCLOSURE_MESSAGE}`;
  if (trimmedDisclosure === defaultCombined) {
    return 'You are speaking with an AI assistant, and this call may be recorded for quality and training.';
  }

  return trimmedDisclosure;
}
