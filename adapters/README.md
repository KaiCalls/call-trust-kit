# Adapters

> **Not legal advice.** These are minimal, runnable-shaped examples — not full
> apps. Every phone number and business name is fictional.

Each adapter shows **where call-trust-kit plugs into a provider's call
lifecycle**, demonstrating the same three touchpoints:

1. **Pre-call / pre-dial** — `checkQuietHours()` + `evaluateComplianceGate()`;
   abort or reschedule to `nextAllowedTime`.
2. **Call start** — `getRequiredDisclosure()`, prepend disclosure to the first
   agent message, emit a `disclosure-decision` + `audit-log-entry`.
3. **Inbound message / utterance** — detect a STOP-class keyword,
   `deriveConsentTransition()`, emit an `opt-out-event`.

The kit is provider-agnostic: the same pure functions back every adapter. The
providers below are listed **alphabetically and weighted equally** — none is "the"
runtime, and call-trust-kit itself is not built on any of them.

| Adapter | Surface it plugs into |
|---------|-----------------------|
| [LiveKit](./livekit) | Agent entrypoint hook: disclosure on session start, opt-out in the transcription callback |
| [Pipecat](./pipecat) | Pipeline processor: disclosure on the first bot turn, quiet-hours gate on a frame handler |
| [Twilio](./twilio) | Programmable Voice/Messaging webhook: quiet-hours gate before dial, disclosure in the first message, STOP handler |
| [Hosted voice runtime](./hosted-voice-runtime) | Assistant-request / first-message disclosure injection + tool/webhook opt-out handling (public API surface only) |

Bring your own provider: copy the closest example and swap the three touchpoints
into your framework's lifecycle hooks.
