/**
 * @kaicalls/compliance-rules
 *
 * Pure, dependency-free compliance decision functions: a 51-jurisdiction
 * recording/AI-disclosure matrix, a disclosure decision engine, caller-state
 * inference, country calling-hour windows, a quiet-hours check, a consent-state
 * reducer (opt-out always wins), and a compliance gate.
 *
 * NOT LEGAL ADVICE. These are engineering primitives. The matrix is a
 * point-in-time snapshot with [VERIFY] markers — consult qualified counsel.
 */

export * from './stateLaws.js';
export * from './recordingConsent.js';
export * from './disclosure.js';
export * from './areaCodes.js';
export * from './callerState.js';
export * from './callingHours.js';
export * from './quietHours.js';
export * from './consentEvents.js';
export * from './complianceGate.js';
export * from './constants.js';
export * from './types.js';
