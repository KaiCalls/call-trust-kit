/**
 * Recording-consent decision functions.
 *
 * Pure, zero-dependency. Decides whether a recording disclosure should be
 * played for a given caller state + business policy. Not legal advice.
 */

import { getStateLaw, type RecordingConsentRequirement } from './stateLaws.js';

export type DisclosureMode = 'always' | 'state_gated' | 'never';

export interface RecordingDisclosureDecisionParams {
  state?: string | null;
  recordingEnabled: boolean;
  mode?: DisclosureMode | null;
  isHighRiskBusiness?: boolean;
}

export interface RecordingDisclosureDecision {
  required: boolean;
  requirement: RecordingConsentRequirement | 'unknown';
  reason: string;
}

export function getStateRecordingRequirement(
  state: string | null | undefined,
): RecordingConsentRequirement | 'unknown' {
  return getStateLaw(state)?.recordingConsent || 'unknown';
}

export function isTwoPartyRecordingState(state: string | null | undefined): boolean {
  return getStateRecordingRequirement(state) === 'two_party';
}

export function requiresRecordingDisclosureForState(state: string | null | undefined): boolean {
  const requirement = getStateRecordingRequirement(state);
  return requirement === 'two_party' || requirement === 'notification';
}

export function shouldPlayRecordingDisclosure(
  params: RecordingDisclosureDecisionParams,
): RecordingDisclosureDecision {
  const mode = params.mode || 'state_gated';
  const requirement = getStateRecordingRequirement(params.state);

  if (!params.recordingEnabled) {
    return {
      required: false,
      requirement,
      reason: 'recording is disabled for this call',
    };
  }

  if (mode === 'never') {
    return {
      required: false,
      requirement,
      reason: 'configuration disables recording disclosures',
    };
  }

  if (mode === 'always') {
    return {
      required: true,
      requirement,
      reason: 'configuration requires recording disclosure on every call',
    };
  }

  if (requiresRecordingDisclosureForState(params.state)) {
    return {
      required: true,
      requirement,
      reason: `${params.state?.toUpperCase()} requires all-party consent or recording notice`,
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
      requirement === 'unknown'
        ? 'caller state is unknown and the use case is not high risk'
        : `${params.state?.toUpperCase()} is not state-gated for recording disclosure`,
  };
}
