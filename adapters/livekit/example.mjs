/**
 * LiveKit Agents adapter example (illustrative; fictional data).
 *
 * Wires call-trust-kit into an agent session lifecycle. No credentials or live
 * connections — just the decision points.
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

// ── 1. Pre-call dispatch gate ─────────────────────────────────────────────────
export function canDispatch(participant) {
  const quiet = checkQuietHours({ phone: participant.phone, state: participant.state }, 'America/New_York');
  if (!quiet.allowed) return { ok: false, reason: quiet.reason, retryAt: quiet.nextAllowedTime };
  const gate = evaluateComplianceGate({
    consentStatus: participant.consentStatus,
    dncBlocked: participant.onDnc,
    channel: 'voice',
  });
  return gate.allowed ? { ok: true } : { ok: false, reason: gate.reason };
}

// ── 2. Session start: disclosure on the first agent utterance ─────────────────
export function onSessionStart(session) {
  const callerState = resolveCallerState(session.callerPhone, { businessState: 'NY' });
  const decision = getRequiredDisclosure({
    config: { ai_disclosure_mode: 'always', recording_disclosure_mode: 'state_gated' },
    callerState,
    businessCategory: 'home services',
    businessName: 'Northgate Plumbing',
  });
  const firstUtterance = [decision.text, 'How can I help you today?'].filter(Boolean).join(' ');
  return { firstUtterance, auditDecision: decision.metadata };
}

// ── 3. Transcription callback: opt-out detection ──────────────────────────────
export function onTranscript(session, transcript) {
  if (transcript.role !== 'user') return null;
  const keyword = classifyKeyword(transcript.text);
  if (keyword.kind !== 'opt_out') return null;
  deriveConsentTransition(session.consentStatus, { type: 'inbound_message', keyword: transcript.text });
  return {
    eventId: randomUUID(),
    phone: session.callerPhone,
    eventType: 'opt_out',
    channel: 'voice',
    reason: 'consumer_request',
    keyword: keyword.keyword,
    occurredAt: new Date().toISOString(),
    mustHonorBy: computeMustHonorBy(),
    source: 'livekit_transcription',
  };
}

// ── Demo ──────────────────────────────────────────────────────────────────────
console.log('canDispatch:', canDispatch({ phone: '+15555550123', state: 'NY', consentStatus: 'opted_in', onDnc: false }));
console.log('onSessionStart:', onSessionStart({ callerPhone: '+12125550100' }).firstUtterance);
console.log('onTranscript STOP:', onTranscript({ callerPhone: '+15555550150', consentStatus: 'opted_in' }, { role: 'user', text: 'stop' }));
