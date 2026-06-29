# @kaicalls/call-trust-cli

> **Not legal advice.** Exit codes and findings are advisory engineering signals.

The `call-trust` binary over the call-trust-kit packages. CI-friendly: exits
non-zero on error-severity findings.

**Not on npm yet** — from a clone, after `pnpm install && pnpm -r build` at the
repo root, invoke it as `pnpm exec call-trust …` or `node cli/dist/index.js …`.
Runnable fixtures to try every command live in
[`../packages/eval-fixtures/fixtures/`](../packages/eval-fixtures/fixtures). Once
published, `pnpm add -D @kaicalls/call-trust-cli` puts `call-trust` on your PATH.

```bash
call-trust lint <config.json|config.yaml> [--json]
call-trust audit <transcript.json> [--json] [--csv]
call-trust consent-template --state CA --use-case inbound-booking [--channel voice|sms|both] [--variant standard|detailed|brief] [--format text|json]
call-trust validate <payload.json> --schema <consent-receipt|opt-out-event|audit-log-entry|disclosure-decision>
call-trust number-health <call-log.json> [--format markdown|json] [--import normalized|generic-cdr|voice-runtime] [--salt <salt>] [--now <iso>]
```

YAML config input requires the optional `yaml` dependency; JSON works out of the
box. MIT © 2026 KaiCalls.
