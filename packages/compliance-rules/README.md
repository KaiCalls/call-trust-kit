# @kaicalls/compliance-rules

> **Not legal advice.** Pure engineering primitives with `[VERIFY]` markers on
> interpretations that need counsel review.

Dependency-free TCPA/telecom compliance decision functions, extracted and
genericized from a production AI-phone-agent stack.

- **State-law matrix** — `getStateLaw`, `getAllStateLaws`, `STATE_LAWS_AS_OF` (51 jurisdictions).
- **Recording consent** — `shouldPlayRecordingDisclosure`, `isTwoPartyRecordingState`.
- **AI disclosure** — `isAIDisclosureRequired` (effective-date aware).
- **Disclosure engine** — `getRequiredDisclosure` → text + audit-grade `DisclosureDecision`.
- **Caller state** — `resolveCallerState` (bundled NANPA area-code map).
- **Calling hours** — `getCallingHours`, `isBlockedPublicHoliday` (7 countries).
- **Quiet hours** — `checkQuietHours` → `{ allowed, reason, nextAllowedTime }`.
- **Consent reducer** — `deriveConsentTransition` (opt-out always wins).
- **Compliance gate** — `evaluateComplianceGate` (DNC + consent → allow/deny).

```ts
import { checkQuietHours, getRequiredDisclosure, resolveCallerState } from '@kaicalls/compliance-rules';
```

See the [repo README](../../README.md) and the [docs](../../docs) for usage. MIT © 2026 KaiCalls.
