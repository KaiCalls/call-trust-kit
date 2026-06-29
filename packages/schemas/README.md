# @kaicalls/call-trust-schemas

> **Not legal advice.** Schemas describe data shapes; they do not certify
> compliance.

JSON Schemas (draft 2020-12) + ajv validators + TypeScript types for the portable
trust artifacts an AI phone agent produces.

| Schema | Purpose |
|--------|---------|
| `consent-receipt.schema.json` | Signable proof of consent/disclosure state at a point in time. |
| `opt-out-event.schema.json` | Append-only opt-out / opt-in / DNC event (`opt-out always wins`). |
| `audit-log-entry.schema.json` | Generic append-only compliance audit line. |
| `disclosure-decision.schema.json` | Audit-grade "why we did/didn't disclose" record. |

```ts
import { validate, schemas } from '@kaicalls/call-trust-schemas';
const result = validate('consentReceipt', payload); // { valid, errors }
```

Canonical `.schema.json` files ship at the package root (also exported via
`@kaicalls/call-trust-schemas/schemas/<name>.schema.json`). MIT © 2026 KaiCalls.
