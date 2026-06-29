# @kaicalls/number-health

> **Not legal or deliverability advice.** Verdicts are advisory engineering
> signals.

A provider-agnostic phone-number health engine: import a normalized call log
(numbers hashed at ingest), compute answer-rate trends + changepoints, flag
carrier-specific failure spikes, and emit a number-health report. The Markdown
report includes a per-day answer-rate **sparkline**, the trend verdict
(`healthy` / `degraded` / `at_risk`), disposition mix, top error codes,
attestation summary, and a manual-reputation checklist; the JSON report carries
the full daily series.

It computes **the math, not the (paywalled) data**. Per-number voice spam-label
status is not a free, queryable API — that step is documented as manual in
[REPUTATION.md](./REPUTATION.md).

```ts
import { importGenericCdr, generateNumberHealthReport, renderHealthReportMarkdown } from '@kaicalls/number-health';

const rows = importGenericCdr(cdrExport, { salt: process.env.HASH_SALT });
const report = generateNumberHealthReport(rows); // pass { now } to anchor the window
console.log(renderHealthReportMarkdown(report));
```

The analysis window defaults to wall-clock now; pass `{ now }` (library) or
`--now <iso>` (CLI) to anchor it. The CLI anchors a file to the log's latest
timestamp by default, so analyzing a static CDR export is reproducible.

**Privacy:** no transcripts, no recordings, no caller content, no raw phone
numbers (hashed at ingest), no phone-home. MIT © 2026 KaiCalls.
