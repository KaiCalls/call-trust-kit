# Call-recording consent

> **Not legal advice.** Engineering orientation only — no guarantee of compliance
> with any recording statute. Consult qualified counsel. Interpretations needing
> review are marked **[VERIFY]**.

US states fall into three recording-consent regimes in the kit's matrix:

- **one_party** — one participant's consent suffices (often the caller themselves).
- **two_party** — all parties must consent ("all-party" states, e.g. CA, FL, PA,
  WA, IL, MD, MA).
- **notification** — notice may suffice (e.g. Montana **[VERIFY]**).

The matrix lives in `@kaicalls/compliance-rules` (`stateLaws.data.json`) and is a
point-in-time snapshot (`STATE_LAWS_AS_OF`). Several entries carry **[VERIFY]**
notes — e.g. Connecticut civil two-party treatment, Nevada phone-specific
treatment, Michigan statute/case-law interpretation — that you must review with
counsel.

## Decision function

```ts
import { shouldPlayRecordingDisclosure } from '@kaicalls/compliance-rules';

shouldPlayRecordingDisclosure({
  state: 'CA',
  recordingEnabled: true,
  mode: 'state_gated',      // 'always' | 'state_gated' | 'never'
  isHighRiskBusiness: false,
});
// -> { required: true, requirement: 'two_party', reason: 'CA requires all-party consent or recording notice' }
```

- **`mode: 'always'`** discloses on every recorded call (the safest default for a
  multi-state footprint).
- **`mode: 'state_gated'`** discloses only where the state requires it (two-party
  or notification), plus unknown-state when the use case is high-risk.
- **`mode: 'never'`** suppresses recording disclosures (only sensible if you don't
  record, or you've confirmed you don't need to).

## Template copy

`@kaicalls/consent-templates` ships `getRecordingDisclosure(state)`, which returns
firmer all-party language in two-party states and a notice in notification states.
Adapt the wording to your brand and verify it.

## Wiring it

Call `getRequiredDisclosure()` at call start, prepend the text to the agent's
first message with `prependDisclosureToFirstMessage()`, and persist the returned
`disclosure-decision` so you can later prove what was said and why.
