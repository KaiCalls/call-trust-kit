# LiveKit adapter (example)

> Not legal advice. Fictional data only. One of four equal peer adapters.

Shows the three call-trust-kit touchpoints inside a LiveKit Agents session:

- **Pre-call:** gate dispatch on `checkQuietHours()` + `evaluateComplianceGate()`.
- **Session start:** prepend `getRequiredDisclosure()` text to the first agent
  utterance and persist the `disclosure-decision`.
- **Transcription callback:** detect a STOP-class keyword and emit an opt-out
  event via `deriveConsentTransition()`.

```bash
node example.mjs
```

Uses only generic session/transcription shapes — no LiveKit credentials or live
connections.
