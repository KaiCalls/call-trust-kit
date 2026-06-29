import type { ComplianceRule } from '../linter.js';
import { aiDisclosurePresent } from './aiDisclosurePresent.js';
import { recordingDisclosurePresent } from './recordingDisclosurePresent.js';
import { optOutHonored } from './optOutHonored.js';

export { aiDisclosurePresent, recordingDisclosurePresent, optOutHonored };

/** The built-in rule set used by `call-trust audit` unless overridden. */
export const BUILT_IN_RULES: ComplianceRule[] = [
  aiDisclosurePresent,
  recordingDisclosurePresent,
  optOutHonored,
];
