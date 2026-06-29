/**
 * Caller-state inference.
 *
 * Resolves a caller's US state from their phone number's area code, with a
 * business-state fallback and confidence + reason strings for audit logging.
 * Uses the bundled NANPA map (no external geo dependency). Not legal advice.
 */

import { extractAreaCode, lookupAreaCode, lookupPhoneLocation } from './areaCodes.js';
import { normalizeStateCode } from './stateLaws.js';

export type CallerStateSource = 'area_code' | 'business_fallback' | 'unknown';
export type CallerStateConfidence = 'high' | 'medium' | 'none';

export interface CallerStateResolution {
  state: string | null;
  source: CallerStateSource;
  confidence: CallerStateConfidence;
  areaCode: string | null;
  city: string | null;
  reason: string;
}

interface ResolveCallerStateOptions {
  /** Fallback state (e.g. where the business operates) when the number can't be resolved. */
  businessState?: string | null;
}

function normalizeUSPhoneForAreaCode(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/\D/g, '');

  if (phone.trim().startsWith('+1') && cleaned.length === 11) {
    return `+${cleaned}`;
  }

  if (cleaned.length === 11 && cleaned.startsWith('1')) {
    return `+${cleaned}`;
  }

  if (cleaned.length === 10) {
    return `+1${cleaned}`;
  }

  return null;
}

export function resolveCallerState(
  callerPhone: string | null | undefined,
  options: ResolveCallerStateOptions = {},
): CallerStateResolution {
  const normalizedPhone = normalizeUSPhoneForAreaCode(callerPhone);
  const areaCode = normalizedPhone ? extractAreaCode(normalizedPhone) : null;

  if (normalizedPhone) {
    const location = lookupPhoneLocation(normalizedPhone);
    const state = normalizeStateCode(location?.state);

    if (state) {
      return {
        state,
        source: 'area_code',
        confidence: 'high',
        areaCode,
        city: location?.city || null,
        reason: 'caller area code matched a known US state',
      };
    }
  }

  const businessState = normalizeStateCode(options.businessState);
  if (businessState) {
    return {
      state: businessState,
      source: 'business_fallback',
      confidence: 'medium',
      areaCode,
      city: areaCode ? lookupAreaCode(areaCode)?.city || null : null,
      reason: areaCode
        ? 'caller area code was unknown or non-geographic; using business-state fallback'
        : 'caller state could not be inferred; using business-state fallback',
    };
  }

  return {
    state: null,
    source: 'unknown',
    confidence: 'none',
    areaCode,
    city: null,
    reason: areaCode
      ? 'caller area code is toll-free, non-geographic, or not in the bundled lookup'
      : 'caller phone number is missing, malformed, non-US, or not area-code inferable',
  };
}
