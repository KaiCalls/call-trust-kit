/**
 * Hosted voice runtime adapter example (illustrative; fictional data).
 *
 * Wires call-trust-kit into a hosted voice runtime's public assistant-request / first-message and
 * tool-webhook surfaces. No credentials, no network calls — just the decision
 * points, using only documented public shapes.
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

// ── 1. Pre-call gate (before creating an outbound call) ───────────────────────
export function canCreateCall(lead) {
  const quiet = checkQuietHours({ phone: lead.phone, state: lead.state }, 'America/New_York');
  if (!quiet.allowed) return { ok: false, reason: quiet.reason, retryAt: quiet.nextAllowedTime };
  const gate = evaluateComplianceGate({
    consentStatus: lead.consentStatus,
    dncBlocked: lead.onDnc,
    channel: 'voice',
  });
  return gate.allowed ? { ok: true } : { ok: false, reason: gate.reason };
}

// ── 2. Assistant request: inject disclosure into firstMessage ─────────────────
export function buildAssistantOverrides(callerPhone) {
  const callerState = resolveCallerState(callerPhone, { businessState: 'CA' });
  const decision = getRequiredDisclosure({
    config: { ai_disclosure_mode: 'always', recording_disclosure_mode: 'state_gated' },
    callerState,
    businessCategory: 'dental office',
    businessName: 'Cedar Grove Dental',
  });
  const greeting = 'Thanks for calling Cedar Grove Dental! How can I help?';
  return {
    assistant: {
      firstMessage: [decision.text, greeting].filter(Boolean).join(' '),
    },
    auditDecision: decision.metadata,
  };
}

// ── 3. Tool/webhook event: opt-out detection ──────────────────────────────────
export function handleToolEvent(event, currentConsent) {
  const utterance = event?.message?.text ?? '';
  const phone = event?.message?.call?.customer?.number ?? event?.customerNumber ?? null;
  const keyword = classifyKeyword(utterance);
  if (keyword.kind !== 'opt_out' || !phone) return null;
  deriveConsentTransition(currentConsent, { type: 'inbound_message', keyword: utterance });
  return {
    eventId: randomUUID(),
    phone,
    eventType: 'opt_out',
    channel: 'voice',
    reason: 'consumer_request',
    keyword: keyword.keyword,
    occurredAt: new Date().toISOString(),
    mustHonorBy: computeMustHonorBy(),
    source: 'provider_tool_webhook',
  };
}

// ── Demo ──────────────────────────────────────────────────────────────────────
console.log('canCreateCall:', canCreateCall({ phone: '+15555550123', state: 'CA', consentStatus: 'opted_in', onDnc: false }));
console.log('firstMessage:', buildAssistantOverrides('+14155550100').assistant.firstMessage);
console.log('opt-out:', handleToolEvent({ message: { text: 'STOP', call: { customer: { number: '+15555550150' } } } }, 'opted_in'));
