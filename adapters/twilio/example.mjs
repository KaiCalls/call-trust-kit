/**
 * Twilio adapter example (illustrative; fictional data).
 *
 * Demonstrates wiring call-trust-kit into Twilio Programmable Voice/Messaging
 * webhooks. No credentials, no network calls — just the decision points.
 */

import { randomUUID } from 'node:crypto';

import {
  checkQuietHours,
  evaluateComplianceGate,
  getRequiredDisclosure,
  resolveCallerState,
  deriveConsentTransition,
  classifyKeyword,
  computeMustHonorBy,
} from '@kaicalls/compliance-rules';

// ── 1. Pre-dial gate (outbound campaign) ──────────────────────────────────────
export function shouldDial(lead) {
  const quiet = checkQuietHours({ phone: lead.phone, state: lead.state }, 'America/New_York');
  if (!quiet.allowed) {
    return { dial: false, reason: quiet.reason, retryAt: quiet.nextAllowedTime };
  }
  const gate = evaluateComplianceGate({
    consentStatus: lead.consentStatus,
    dncBlocked: lead.onDnc,
    channel: 'voice',
  });
  return gate.allowed ? { dial: true } : { dial: false, reason: gate.reason };
}

// ── 2. Call start: disclosure in the first <Say> ──────────────────────────────
export function buildAnswerTwiml(callerPhone, greeting) {
  const callerState = resolveCallerState(callerPhone, { businessState: 'CA' });
  const decision = getRequiredDisclosure({
    config: { ai_disclosure_mode: 'always', recording_disclosure_mode: 'state_gated' },
    callerState,
    businessCategory: 'dental office',
    businessName: 'Cedar Grove Dental',
  });
  const firstLine = [decision.text, greeting].filter(Boolean).join(' ');
  return {
    twiml: `<Response><Say>${firstLine}</Say></Response>`,
    auditDecision: decision.metadata, // persist as a disclosure-decision record
  };
}

// ── 3. Inbound SMS: STOP handler -> opt-out event ─────────────────────────────
export function handleInboundSms(form, currentConsent) {
  const keyword = classifyKeyword(form.Body);
  const transition = deriveConsentTransition(currentConsent, {
    type: 'inbound_message',
    keyword: form.Body,
  });
  const optOutEvent =
    keyword.kind === 'opt_out'
      ? {
          eventId: randomUUID(),
          phone: form.From,
          eventType: 'opt_out',
          channel: 'both',
          reason: 'sms_stop',
          keyword: keyword.keyword,
          occurredAt: new Date().toISOString(),
          mustHonorBy: computeMustHonorBy(),
          source: 'twilio_inbound_sms',
        }
      : null;
  return { transition, optOutEvent };
}

// ── Demo ──────────────────────────────────────────────────────────────────────
console.log('shouldDial:', shouldDial({ phone: '+15555550123', state: 'CA', consentStatus: 'opted_in', onDnc: false }));
console.log('answer:', buildAnswerTwiml('+14155550100', 'Thanks for calling Cedar Grove Dental!').twiml);
console.log('inbound STOP:', handleInboundSms({ From: '+15555550150', Body: 'STOP' }, 'opted_in').optOutEvent);
