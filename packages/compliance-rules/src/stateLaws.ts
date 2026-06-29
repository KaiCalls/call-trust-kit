/**
 * State-level call-disclosure rules.
 *
 * Data lives in `stateLaws.data.json` (the 51-jurisdiction matrix). These rules
 * are suitable for product gating, but every legal effective date and
 * interpretation marked [VERIFY] needs counsel review before being treated as
 * final legal advice. This module is engineering primitives, not legal advice.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Data JSON ships under `src/` (package.json `files` includes it) and is loaded
// at runtime relative to the package root, so this resolves identically from the
// source tree (tests) and the built `dist/` output. `tsc` does not copy JSON, so
// a static import would break the published build.
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const stateLawData = JSON.parse(
  readFileSync(join(dataDir, 'stateLaws.data.json'), 'utf8'),
) as { asOf: string; states: Record<string, StateLawRule> };

export type RecordingConsentRequirement = 'one_party' | 'two_party' | 'notification';
export type AIDisclosureRequirement = 'none' | 'required' | 'future' | 'limited';
export type ComplianceRiskLevel = 'low' | 'medium' | 'high';

export interface StateLawRule {
  code: string;
  name: string;
  recordingConsent: RecordingConsentRequirement;
  aiDisclosure: AIDisclosureRequirement;
  aiDisclosureEffectiveDate?: string;
  aiDisclosureNote?: string;
  riskLevel: ComplianceRiskLevel;
  notes?: string;
}

export const US_STATE_LAWS: Record<string, StateLawRule> =
  stateLawData.states as Record<string, StateLawRule>;

/** As-of date for the bundled matrix snapshot. Laws change — re-verify. */
export const STATE_LAWS_AS_OF: string = stateLawData.asOf;

export function normalizeStateCode(state: string | null | undefined): string | null {
  if (!state) return null;
  const normalized = state.trim().toUpperCase();
  return US_STATE_LAWS[normalized] ? normalized : null;
}

export function getStateLaw(state: string | null | undefined): StateLawRule | null {
  const normalized = normalizeStateCode(state);
  return normalized ? (US_STATE_LAWS[normalized] ?? null) : null;
}

export function getAllStateLaws(): StateLawRule[] {
  return Object.values(US_STATE_LAWS);
}
