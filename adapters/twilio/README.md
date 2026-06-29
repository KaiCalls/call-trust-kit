# Twilio adapter (example)

> Not legal advice. Fictional data only. One of four equal peer adapters.

Shows the three call-trust-kit touchpoints inside Twilio Programmable Voice /
Messaging webhooks:

- **Pre-dial:** gate an outbound campaign call on `checkQuietHours()` +
  `evaluateComplianceGate()` before returning `<Dial>` TwiML.
- **Call start:** inject the disclosure from `getRequiredDisclosure()` into the
  first `<Say>`.
- **Inbound SMS:** detect STOP via `deriveConsentTransition()` and emit an
  opt-out event.

Run the illustrative example:

```bash
node example.mjs
```

The example uses only the public Twilio webhook shapes (TwiML strings, the
`From`/`To`/`Body` form fields) — no account credentials, no live API calls.
