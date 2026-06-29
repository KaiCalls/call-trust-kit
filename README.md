# call-trust-kit

**The missing trust layer for AI phone agents.** Provider-agnostic compliance
primitives — consent receipts, audit logs, opt-out/DNC events, recording- and
AI-disclosure decisions, and TCPA quiet-hours checks — plus a phone-number health
engine and a CLI. Drop-in pure functions + JSON Schemas + templates that frameworks
deliberately leave to "the developer."

> ## ⚠️ Not legal advice
> call-trust-kit provides **engineering primitives** to help you implement
> telecom-compliance controls. It is **not legal advice** and **does not
> guarantee compliance** with the TCPA, FCC/FTC rules, state law, or any
> regulation. The state-law matrix is a point-in-time snapshot and carries
> **`[VERIFY]`** markers on every interpretation that needs counsel review.
> Consult qualified counsel. Using this kit does not make you "compliant."

## What it is

- A 51-jurisdiction **recording + AI-disclosure matrix** with pure lookups.
- A **disclosure decision engine** that produces audit-grade "why did/didn't we
  disclose on this call" records.
- A **quiet-hours** check across 7 countries (US, CA, AU, GB, NZ, IE, DE) with
  public-holiday calendars.
- A **consent-state reducer** encoding the invariant *opt-out always wins*.
- **JSON Schemas** (draft 2020-12) for consent receipts, opt-out/DNC events,
  audit log entries, and disclosure decisions — with ajv validators.
- **Consent/disclosure templates** and a state-aware renderer.
- A **transcript + config linter** (`call-trust audit` / `call-trust lint`).
- A privacy-safe **phone-number health engine** (answer-rate trend + carrier
  failure-spike detection over a hashed call log).
- Runnable **adapter examples** for LiveKit, Pipecat, Twilio, and other providers
  (see [`adapters/`](adapters/)).

## What it is NOT

- **Not a voice-agent framework.** It plugs into Pipecat / LiveKit / Twilio and
  other providers (see [`adapters/`](adapters/)); it does not compete with them.
- **Not a sender.** It decides and templates — it never transmits SMS or calls.
- **Not a hosted service or dashboard.** Everything runs locally / in your stack.
- **Not a DNC-registry or A2P registration client.** It models the events; it does
  not call those APIs.
- **Not legal advice** (see above).

## Install

> **Status: not yet on npm.** The packages below are **not published to the npm
> registry yet** (`npm publish` is a tracked fast-follow — see [Roadmap](#roadmap)).
> Until then, **use it from source** with the clone steps below. The `pnpm add`
> lines are the intended published shape and will 404 today — don't copy them yet.

### Use it from source (works today)

```bash
git clone https://github.com/KaiCalls/call-trust-kit.git
cd call-trust-kit
pnpm install
pnpm -r build      # build every package + the CLI (see note below)
pnpm check         # lint:no-leak + build + test  (72 tests)
```

> **Build command note.** Use **`pnpm -r build`** (or `pnpm check`), not
> `pnpm build`. At a pnpm **workspace root**, `pnpm run build` can mis-dispatch on
> some pnpm/Windows setups (it tries to `exec` instead of running the script and
> prints `packages field missing or empty`). `pnpm -r build` builds each package
> reliably; `pnpm -w run build` and `npm run build` also work.

After `pnpm -r build` you can run the CLI and import the packages from inside the
workspace — see [CLI](#cli) and [Quickstart](#quickstart).

### Once published (intended shape — not available yet)

```bash
pnpm add @kaicalls/compliance-rules @kaicalls/call-trust-schemas
# optional
pnpm add @kaicalls/consent-templates @kaicalls/transcript-auditor @kaicalls/number-health
pnpm add -D @kaicalls/call-trust-cli   # provides the `call-trust` binary
```

## Quickstart

> The TypeScript snippets below import the published packages. Until those are on
> npm, run them **from inside the cloned workspace** (after `pnpm -r build`) — e.g.
> save a `.mjs` at the repo root and `node yourfile.mjs` — so the `workspace:*`
> deps resolve. The [CLI](#cli) needs no import path and works the same either way.

### Decide what to disclose on a call

```ts
import { resolveCallerState, getRequiredDisclosure, prependDisclosureToFirstMessage } from '@kaicalls/compliance-rules';

const callerState = resolveCallerState('+14155550100', { businessState: 'CA' });
const decision = getRequiredDisclosure({
  config: { ai_disclosure_mode: 'always', recording_disclosure_mode: 'state_gated' },
  callerState,
  businessCategory: 'dental office',
});

const firstMessage = prependDisclosureToFirstMessage(decision.text, 'Thanks for calling!');
// persist `decision.metadata` as a disclosure-decision record (audit trail)
```

### Gate an outbound call

```ts
import { checkQuietHours, evaluateComplianceGate } from '@kaicalls/compliance-rules';

const quiet = checkQuietHours({ phone: '+12145550123', state: 'TX' }, 'America/New_York');
const gate = evaluateComplianceGate({ consentStatus: 'opted_in', dncBlocked: false, channel: 'voice' });
const okToDial = quiet.allowed && gate.allowed; // else use quiet.nextAllowedTime
```

**`checkQuietHours(input, fallbackTimezone?, now?)` — read this for a TCPA gate:**

- The check runs against the **callee's** local time, resolved in this priority:
  **`input.timezone` → area-code (US/CA) → `input.state` (US) → the country
  rule's default → `fallbackTimezone`.** So the 2nd arg is only a *last-resort
  fallback*, not "the timezone to check against" — in the example above `+1 214…`
  auto-resolves to `America/Chicago` and `'America/New_York'` is never used.
- The 3rd arg, **`now`**, is an injectable `Date` for deterministic gating/tests.
  Omit it in production; pass it to prove a block:

```ts
// 10pm in America/Chicago (auto-resolved from the 214 area code) -> blocked
checkQuietHours({ phone: '+12145550123', state: 'TX' }, 'America/New_York',
  new Date('2026-06-28T03:00:00.000Z'));
// -> { allowed: false,
//      reason: "local time 22:00 is outside 8:00-21:00 in America/Chicago (United States)",
//      nextAllowedTime: "2026-06-28T13:00:00.000Z" }
```

### Honor opt-outs (opt-out always wins)

```ts
import { deriveConsentTransition } from '@kaicalls/compliance-rules';

deriveConsentTransition('opted_out', { type: 'inbound_message', keyword: 'hi again' });
// -> { next: 'opted_out', changed: false, reason: 'opt-out wins; inbound message does not re-consent' }
```

### CLI

The `call-trust` binary lives in the [`cli`](cli) package. Until it's published,
get it from the clone — after `pnpm install && pnpm -r build` either form works:

```bash
pnpm exec call-trust --help          # bin is linked into node_modules/.bin
node cli/dist/index.js --help        # or invoke the built entrypoint directly
```

Once published you'd `pnpm add -D @kaicalls/call-trust-cli` and call `call-trust`
on your PATH. The five commands:

```bash
call-trust lint <config.json|config.yaml> [--json]
call-trust audit <transcript.json> [--json] [--csv]
call-trust consent-template --state CA --use-case inbound-booking [--channel voice|sms|both]
call-trust validate <payload.json> --schema <consent-receipt|opt-out-event|audit-log-entry|disclosure-decision>
call-trust number-health <call-log.json> [--format markdown|json]
```

#### Try it (bundled fixtures, no files of your own needed)

The repo ships runnable, fictional fixtures in
[`packages/eval-fixtures/fixtures/`](packages/eval-fixtures/fixtures). From the
repo root after build:

```bash
F=packages/eval-fixtures/fixtures
pnpm exec call-trust lint  $F/configs/outbound-config.valid.json        # PASS  (exit 0)
pnpm exec call-trust lint  $F/configs/outbound-config.violation.json    # FAIL  (exit 1) — catches an over-wide calling window
pnpm exec call-trust audit $F/transcripts/opt-out-spoken-violation.json # FAIL  (exit 1) — caller said stop, agent kept going
pnpm exec call-trust validate $F/schema-payloads/consent-receipt.valid.json --schema consent-receipt
pnpm exec call-trust number-health $F/call-logs/at-risk.normalized.json --format markdown
```

Violations exit non-zero (CI-friendly); clean inputs exit `0`.

#### `lint` config fields

`lint` reads a JSON (or YAML) outbound config with these fields — copy
[`outbound-config.valid.json`](packages/eval-fixtures/fixtures/configs/outbound-config.valid.json)
as a starting point:

| Field | Type | Meaning |
|-------|------|---------|
| `country` | string (ISO-2) | Calling-hours jurisdiction, e.g. `"US"`. |
| `targetStates` | string[] | US states you dial into, e.g. `["TX","CA"]`. |
| `callingWindow` | `{ start: number, end: number }` | Local-hour window (24h), e.g. `{ "start": 9, "end": 20 }`. |
| `aiDisclosureMode` | `"always" \| "state_gated" \| "never"` | When to disclose the AI voice. |
| `recordingDisclosureMode` | `"always" \| "state_gated" \| "never"` | When to disclose recording. |
| `recordingEnabled` | boolean | Whether calls are recorded. |
| `channels` | `("voice" \| "sms")[]` | Channels in scope. |

#### Using it from Python / non-TypeScript stacks

The pure functions are TypeScript, but every CLI command emits **machine-readable
JSON** (`--json`, or `--format json` for `number-health`/`consent-template`). The
supported bridge for a non-TS stack is to shell out to the CLI and parse stdout —
e.g. from Python:

```python
import json, subprocess
out = subprocess.run(
    ["node", "cli/dist/index.js", "lint", "outbound-config.json", "--json"],
    capture_output=True, text=True,
)
findings = json.loads(out.stdout)["findings"]   # exit code 1 == violations found
```

The same pattern works for `audit --json`, `validate`, `consent-template
--format json`, and `number-health --format json`. The Pipecat adapter is
illustrative Python only (it does **not** import the kit); the CLI-as-JSON bridge
above is the supported way to consume the kit's decisions from Python today, until
a native port lands (see [Roadmap](#roadmap)).

## Packages

| Package | What |
|---------|------|
| [`@kaicalls/compliance-rules`](packages/compliance-rules) | Pure decision functions: state-law matrix, disclosure engine, caller-state, calling-hours, quiet-hours, consent reducer, compliance gate. |
| [`@kaicalls/call-trust-schemas`](packages/schemas) | JSON Schemas + ajv validators + TS types. |
| [`@kaicalls/consent-templates`](packages/consent-templates) | AI/recording disclosure copy, keyword sets, `renderConsentTemplate`. |
| [`@kaicalls/transcript-auditor`](packages/transcript-auditor) | `ComplianceRule` interface + `runLinter` / `lintConfig` + starter rules. |
| [`@kaicalls/number-health`](packages/number-health) | Answer-rate trend + carrier-spike engine over a hashed call log. See [REPUTATION.md](packages/number-health/REPUTATION.md). |
| [`@kaicalls/call-trust-cli`](cli) | The `call-trust` binary. |
| [`@kaicalls/call-trust-fixtures`](packages/eval-fixtures) | Hand-authored fictional fixtures. |

## Docs

- [TCPA basics](docs/tcpa-basics.md)
- [Call-recording consent](docs/call-recording-consent.md)
- [AI-voice disclosure](docs/ai-voice-disclosure.md)
- [Compliance evals for SMB phone agents](docs/smb-agent-evals.md)
- [Number reputation: what's automatable vs manual](packages/number-health/REPUTATION.md)

## Jurisdiction scope

v1 covers a **US 51-jurisdiction** recording/AI matrix and **7-country**
calling-hours (US, CA, AU, GB, NZ, IE, DE). Everything else resolves to a
conservative "unknown" default, documented as such. The matrix is dated
(`STATE_LAWS_AS_OF`); laws change — PRs with sourced corrections are welcome.

## Roadmap

Launch ships the schemas, rule engine, templates, linter, number-health engine,
CLI, and four adapter examples. Honest fast-follows (not yet in v1):

- **npm publish + CI.** The packages are **not on npm yet**, so today the only
  install path is [from source](#use-it-from-source-works-today). `pnpm check` is
  green locally, but an automated lint+test+publish GitHub Action is not wired yet,
  and the packages have no published tarball / changelog — every package is `1.0.0`
  with `workspace:*` internal deps. Treat upgrade-safety guarantees as unestablished
  until publish + CI land. (Publishing also makes the `pnpm add` / bare `call-trust`
  paths work; until then use `pnpm exec call-trust` / `node cli/dist/index.js`.)
- **Pipecat adapter is illustrative Python.** It shows the three touchpoints and
  event shapes but cannot `import` the TypeScript kit; the JavaScript adapter
  examples import and call the kit directly. A Python port of the rules is future
  work.
- **Spoken opt-out detection is English-only and pattern-based** (`SPOKEN_OPT_OUT_PATTERNS`),
  not a classifier — extend it for other languages / phrasings.
- **Area-code map covers all 51 jurisdictions but not every NANPA code.** It is a
  curated geographic subset (non-geographic, toll-free, and overlay codes fall
  back to the business-state policy); PRs extending it from public NANPA data are
  welcome.
- **Number reputation spam-label status stays manual.** The engine computes the
  math (answer-rate trend, carrier spikes); per-number voice spam labels are not a
  free queryable API — see [REPUTATION.md](packages/number-health/REPUTATION.md).
- **Coverage expansion.** More countries' calling-hour rules and international
  disclosure matrices are community-maintainable additions.

## Productized version

Want consent storage, an audit-log service, a hosted dashboard, opt-out
propagation, and actual sending wired up for you? That's the productized surface —
you can wire these primitives yourself, or **just call [Kai](https://kaicalls.com)**.

## License

[MIT](LICENSE) — © 2026 KaiCalls. Provided "AS IS", without warranty (see the
disclaimer above).

## Sources & prior art

- [Pipecat](https://github.com/pipecat-ai/pipecat) · [LiveKit Agents](https://github.com/livekit/agents) · [ServiceNow EVA](https://github.com/ServiceNow/eva) · [Voice AI Governance](https://github.com/ashutoshrana/voice-ai-governance)
- FCC — [AI-generated voices in robocalls are illegal under the TCPA](https://www.fcc.gov/document/fcc-makes-ai-generated-voices-robocalls-illegal) (Feb 2024); FCC opt-out 10-business-day rule (effective April 2025).
