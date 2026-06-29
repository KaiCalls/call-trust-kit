# AI-voice disclosure

> **Not legal advice.** Engineering orientation only — no guarantee of compliance
> with any AI-disclosure statute. Consult qualified counsel. Interpretations
> needing review are marked **[VERIFY]**.

Several states have enacted or proposed rules requiring businesses to tell people
when they are interacting with AI. The kit models four AI-disclosure states per
jurisdiction:

- **none** — no state-gated AI-call-disclosure requirement modeled.
- **required** — an active requirement (gated by an effective date).
- **future** — a requirement with a future effective date (auto-activates on/after that date).
- **limited** — a narrow rule (e.g. voice-cloning / synthetic-performer statutes)
  that the kit does **not** enforce as a general call disclosure **[VERIFY]**.

Examples carried in the matrix (all with **[VERIFY]** notes):

- **CA** — AB 2905 AI-disclosure treatment **[VERIFY]** (effective 2025-01-01).
- **UT** — SB 149 exact effective date / inbound scope **[VERIFY]** (effective 2024-05-01).
- **CO** — SB 205 effective date and call applicability **[VERIFY]** (future, 2026-06-01).
- **NY** — synthetic-performer rule scope for business calls **[VERIFY]** (limited).
- **IL** — BIPA voiceprint implications **[VERIFY]** (limited).
- **OK / WV / TN** — voice-alteration / ELVIS Act scope **[VERIFY]** (limited).

## Decision function

```ts
import { isAIDisclosureRequired } from '@kaicalls/compliance-rules';

isAIDisclosureRequired({
  state: 'CO',
  mode: 'state_gated',
  referenceDate: new Date('2026-07-01'),
});
// -> { required: true, requirement: 'future', reason: 'CO future-dated AI disclosure rule is now active' }
```

`mode: 'always'` is the simplest safe posture for a multi-state agent — disclose
AI on every call regardless of state. `state_gated` discloses only where required
(respecting effective dates) plus unknown-state high-risk use cases.

## Template copy

`@kaicalls/consent-templates` ships `standard`, `detailed`, and `brief` AI
disclosure variants. Prepend the chosen text to the agent's first turn with
`prependDisclosureToFirstMessage()`.

## Effective-date honesty

The matrix is a snapshot. `future` rules activate automatically on their dated
threshold, but the dates themselves are **[VERIFY]** — re-check them against
current law, and open a PR with sourced corrections.
