# Number reputation: what this engine can and cannot tell you

> **Not legal or deliverability advice.** This document explains where automated
> signals end and manual work begins. Verdicts from this engine are advisory.

`@kaicalls/number-health` computes the **indirect** reputation signals that are
genuinely portable and privacy-safe — answer-rate trend, carrier-specific
failure spikes, attestation level (when present in your log), and disposition
mix. It deliberately does **not** ship the **direct** signal — per-number voice
spam-label status — because that data is not freely or redistributably available
from any major provider.

## Why the spam label isn't in the box

Per-number voice spam-label status ("Spam Likely" / "Scam Likely") is owned by
the carrier analytics engines (Hiya, TNS, First Orion). Access is sold as a
managed monitoring/remediation service under contract — reportedly tens of
thousands of dollars per year for a modest fleet. There is no free, queryable,
bulk API, and the free web checkers prohibit scraping/bulk automation in their
terms of service. So:

- An OSS tool can **document** "go run this manually," but must not bake in
  scraping.
- The only reputation signals it can reliably and legally compute are the
  **indirect** ones — which is exactly what this engine does.

## The manual step (do this weekly for at-risk numbers)

When the engine flags a number `degraded` or `at_risk`:

1. **Run a free caller-ID / spam-label test** for the number. These are
   human-in-the-loop, single-number web tools:
   - Numeracle Free Caller ID Test — https://www.numeracle.com/number-check
   - Numberverifier — https://www.numberverifier.com/
   - RoboKiller Lookup — https://lookup.robokiller.com/
2. **Check the FCC Robocall Mitigation Database** —
   https://www.fcc.gov/robocall-mitigation-database
3. **Confirm STIR/SHAKEN attestation** is "A" for your outbound traffic.
4. **If labeled, request remediation** via your carrier or a paid number-reputation
   service:
   - Bandwidth Number Reputation Management —
     https://www.bandwidth.com/products/number-reputation-management/
   - Numeracle Number Reputation Management —
     https://www.numeracle.com/product/number-reputation-management
   - Sinch reputation monitoring —
     https://sinch.com/phone-numbers/features/reputation-management/
5. **Review list quality and pacing.** Sustained low answer rates and high
   short-duration call volumes can themselves trigger labels.

## Optional enrichment (you wire it, with your own key)

The carrier dimension is missing from many call-log exports. If your reports show
`carrier dimension unavailable`, you can enrich rows with a line-type / carrier
lookup using your own provider key (run under that provider's terms). Examples
of line-type/carrier lookup products (not bundled, not endorsed):

- Twilio Lookup v2 — Line Type Intelligence —
  https://www.twilio.com/docs/lookup/v2-api/line-type-intelligence
- Vonage Number Insight — https://developer.vonage.com/en/api/number-insight

The engine will use the `carrier` field whenever it is present; enrichment simply
populates it.

## What stays out of the engine, always

- No transcripts, recordings, caller names, or message content.
- No raw phone numbers — numbers are hashed at ingest.
- No phone-home, no bundled outbound API calls.
- No scraping of label checkers.
