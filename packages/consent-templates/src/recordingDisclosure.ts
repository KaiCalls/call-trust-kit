/**
 * Recording-disclosure templates.
 *
 * Default + state-aware copy for telling a caller the call may be recorded.
 * Two-party/notification states get firmer language. Hand-authored, generic;
 * verify against the recording-consent rule for the caller's state. Not legal
 * advice.
 */

import { getStateRecordingRequirement } from '@kaicalls/compliance-rules';

export const DEFAULT_RECORDING_DISCLOSURE =
  'This call may be recorded for quality and training purposes.';

export const TWO_PARTY_RECORDING_DISCLOSURE =
  'This call may be recorded. By continuing, you consent to the recording of this call. Let me know if you would prefer not to be recorded.';

export const NOTIFICATION_RECORDING_DISCLOSURE =
  'Please note: this call may be recorded for quality and training purposes.';

/**
 * Pick recording-disclosure copy appropriate to the caller's state.
 * Falls back to the default notice for one-party / unknown states.
 */
export function getRecordingDisclosure(state?: string | null): string {
  const requirement = getStateRecordingRequirement(state);
  if (requirement === 'two_party') return TWO_PARTY_RECORDING_DISCLOSURE;
  if (requirement === 'notification') return NOTIFICATION_RECORDING_DISCLOSURE;
  return DEFAULT_RECORDING_DISCLOSURE;
}
