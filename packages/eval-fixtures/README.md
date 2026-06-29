# @kaicalls/call-trust-fixtures

> **Not legal advice.** Hand-authored, **fictional** fixtures for exercising the
> call-trust-kit tools. Every phone number is in the reserved `555-01xx` range
> and every business name is invented.

## Layout

```
fixtures/
├── transcripts/          # for `call-trust audit`
│   ├── ai-disclosure-present.json      # passes the AI-disclosure rule (CA)
│   ├── ai-disclosure-missing.json      # fails the AI-disclosure rule (CA)
│   ├── opt-out-honored.json            # opt-out acknowledged, no further solicitation
│   ├── opt-out-violation.json          # agent keeps soliciting after STOP
│   └── opt-out-spoken-violation.json   # agent ignores a SPOKEN opt-out ("stop calling me")
├── configs/              # for `call-trust lint`
│   ├── outbound-config.valid.json      # compliant outbound config
│   └── outbound-config.violation.json  # out-of-hours window + disclosures off
├── call-logs/            # for `call-trust number-health`
│   ├── healthy.normalized.json
│   └── at-risk.normalized.json
└── schema-payloads/      # for `call-trust validate`
    ├── consent-receipt.valid.json
    ├── opt-out-event.valid.json
    ├── audit-log-entry.valid.json
    └── disclosure-decision.valid.json
```

## Try them

```bash
call-trust audit  fixtures/transcripts/ai-disclosure-missing.json
call-trust lint   fixtures/configs/outbound-config.violation.json
call-trust validate fixtures/schema-payloads/opt-out-event.valid.json --schema opt-out-event
call-trust number-health fixtures/call-logs/at-risk.normalized.json --format markdown
```

> Note: `at-risk.normalized.json` is sized to actually trip the engine's default
> thresholds (≥20 calls in the current window, ≥15-point answer-rate drop,
> ≥20-point carrier gap) — running it prints an **`at_risk`** verdict (both an
> answer-rate changepoint and a `CarrierRed` failure spike) and the CLI exits
> non-zero. The window is anchored to the log's latest timestamp (a static CDR
> export is analyzed as of its own end), so the verdict is reproducible no matter
> when you run it; pass `--now <iso>` to anchor elsewhere. `healthy.normalized.json`
> is deliberately small and stays `healthy`. For live monitoring, point the engine
> at your own recent, higher-volume log.
