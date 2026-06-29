# Compliance evals for SMB phone agents

> **Not legal advice.** Engineering orientation only. Consult qualified counsel
> for compliance questions.

This kit ships **compliance-focused** linting — not a general-purpose voice-eval
harness. The two are complementary:

- **General conversational quality / task-success evals** (did the agent book the
  appointment, handle interruptions, stay on-script?) are out of scope here. For
  that, see the sibling effort **smb-voice-bench** — this doc intentionally points
  at it rather than duplicating it.
- **Compliance evals** (did the agent disclose AI when required? acknowledge an
  opt-out? avoid soliciting after STOP?) are what `@kaicalls/transcript-auditor`
  provides.

## Transcript audit

Reduce any recorded call to the normalized transcript shape and run the built-in
rules:

```bash
call-trust audit transcript.json
```

Built-in rules:

| Rule | Severity | Checks |
|------|----------|--------|
| `ai-disclosure-present` | error | If an AI disclosure is required, it appears in an early agent turn. |
| `recording-disclosure-present` | error | If a recording disclosure is required, it appears in an early agent turn. |
| `opt-out-honored` | error | After a caller STOP, the agent acknowledges and stops soliciting. |

Rules are pure `ComplianceRule` objects — write your own and pass them to
`runLinter(transcript, rules)`.

## Config lint

Validate an outbound campaign config *before* it dials anyone:

```bash
call-trust lint outbound-config.json
```

`lintConfig` checks the calling window against the country's legal hours, flags
disclosure modes set to `never`, and warns when recording is on but recording
disclosures are off for two-party target states **[VERIFY]**.

## In CI

Both commands exit non-zero on error-severity findings, so you can gate a deploy:

```bash
call-trust lint config.json && call-trust audit golden-transcript.json
```

Run them against a set of golden transcripts (see `@kaicalls/call-trust-fixtures`)
to catch compliance regressions before they ship.
