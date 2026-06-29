# @kaicalls/transcript-auditor

> **Not legal advice.** Findings are advisory engineering signals.

A pluggable compliance linter for call transcripts and outbound configs.

- `runLinter(transcript, rules)` → `AuditReport` (passes when no error findings).
- `lintConfig(config)` → validate a calling window / disclosure modes / targets.
- `ComplianceRule` interface — bring your own rules.
- Starter rules: `ai-disclosure-present`, `recording-disclosure-present`,
  `opt-out-honored` (`BUILT_IN_RULES`).

```ts
import { runLinter, BUILT_IN_RULES } from '@kaicalls/transcript-auditor';
const report = runLinter(transcript, BUILT_IN_RULES);
```

### Opt-out detection (spoken vs SMS)

`opt-out-honored` treats a caller turn as an opt-out when it is **either** a bare
SMS keyword (STOP/CANCEL/UNSUBSCRIBE/…, via `classifyKeyword`) **or** a spoken
opt-out phrase (via `detectSpokenOptOut`) — e.g. *"stop calling me"*, *"take me
off your list"*, *"do not call me again"*, *"unsubscribe"*. Spoken transcripts
almost never contain a bare keyword, so phrase detection is what makes the rule
fire on real voice calls. Detection is intentionally lenient: a compliance
linter should over-detect opt-out intent rather than miss it. The phrase list is
English-only and pattern-based (not a classifier); extend
`SPOKEN_OPT_OUT_PATTERNS` for other languages or domain phrasing.

MIT © 2026 KaiCalls.
