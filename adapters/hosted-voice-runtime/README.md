# Hosted voice runtime adapter (example)

> Not legal advice. Fictional data only. One of four equal peer adapters.

Shows the three call-trust-kit touchpoints using a hosted voice runtime's public webhook surface:

- **Pre-call:** gate an outbound call on `checkQuietHours()` +
  `evaluateComplianceGate()` before creating the call.
- **Assistant request / first message:** inject `getRequiredDisclosure()` text
  into the assistant's `firstMessage` and persist the `disclosure-decision`.
- **Tool/webhook event:** detect a STOP-class keyword and emit an opt-out event
  via `deriveConsentTransition()`.

```bash
node example.mjs
```

Uses only the public, documented request/response shapes — no account-internal
knowledge and no live API calls.
