# @kaicalls/consent-templates

> **Not legal advice.** Adapt the copy to your brand and verify against the rules
> for the caller's jurisdiction.

Generic, hand-authored consent/disclosure copy plus a state-aware renderer.

- `AI_DISCLOSURE_TEMPLATES` — `standard` / `detailed` / `brief` variants.
- `getRecordingDisclosure(state)` — firmer copy in two-party / notification states.
- `DEFAULT_SMS_RESPONSES` + CTIA keyword sets.
- `renderConsentTemplate({ state, useCase, channel })` — combines the disclosure
  decision engine with the template copy (powers `call-trust consent-template`).

```ts
import { renderConsentTemplate } from '@kaicalls/consent-templates';
renderConsentTemplate({ state: 'CA', useCase: 'inbound-booking', channel: 'voice' });
```

MIT © 2026 KaiCalls.
