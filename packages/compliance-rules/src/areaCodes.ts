/**
 * Bundled public NANPA area-code lookups.
 *
 * Replaces any internal geo-lookup dependency with a self-contained, public
 * area-code -> US state + IANA timezone map (a curated subset). This keeps the
 * package dependency-free for offline caller-state and timezone inference.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AreaCodeInfo {
  state: string;
  tz: string;
  city?: string;
}

// See stateLaws.ts for why this is loaded via fs rather than a static import.
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const areaCodeData = JSON.parse(
  readFileSync(join(dataDir, 'areaCodes.data.json'), 'utf8'),
) as { codes: Record<string, AreaCodeInfo> };

const AREA_CODES: Record<string, AreaCodeInfo> = areaCodeData.codes;

/**
 * Extract the 3-digit NANPA area code from a +1 E.164 number.
 * Returns null for non-NANPA or malformed input.
 */
export function extractAreaCode(e164Phone: string | null | undefined): string | null {
  if (!e164Phone) return null;
  const cleaned = e164Phone.replace(/\D/g, '');
  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return cleaned.substring(1, 4);
  }
  if (cleaned.length === 10) {
    return cleaned.substring(0, 3);
  }
  return null;
}

/** Look up bundled info for a 3-digit area code. */
export function lookupAreaCode(areaCode: string | null | undefined): AreaCodeInfo | null {
  if (!areaCode) return null;
  return AREA_CODES[areaCode] ?? null;
}

/** Look up bundled info from a full +1 E.164 number. */
export function lookupPhoneLocation(e164Phone: string | null | undefined): AreaCodeInfo | null {
  return lookupAreaCode(extractAreaCode(e164Phone));
}

/** Infer an IANA timezone from a +1 E.164 number's area code (US/CA only). */
export function inferTimezoneFromAreaCode(e164Phone: string): string | null {
  return lookupPhoneLocation(e164Phone)?.tz ?? null;
}

/** Number of area codes in the bundled map (for diagnostics/tests). */
export function bundledAreaCodeCount(): number {
  return Object.keys(AREA_CODES).length;
}
