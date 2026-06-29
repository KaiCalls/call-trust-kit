# TCPA basics for AI phone agents

> **Not legal advice.** This page is an engineering-oriented orientation, not a
> legal opinion. It does not guarantee compliance with the TCPA, FCC/FTC rules,
> or state law. Consult qualified counsel. Interpretations that need counsel
> review are marked **[VERIFY]**.

The Telephone Consumer Protection Act (TCPA) and related FCC/FTC rules govern how
businesses may call and text consumers. AI phone agents are squarely in scope:
the FCC's February 2024 declaratory ruling confirmed that **AI-generated voices
are "artificial" under the TCPA** ([FCC](https://www.fcc.gov/document/fcc-makes-ai-generated-voices-robocalls-illegal)).

## The handful of controls this kit helps you implement

| Control | What it means | Kit primitive |
|---------|---------------|---------------|
| **Calling hours** | Don't dial outside the recipient's local allowed window (US floor: 8am–9pm local). | `checkQuietHours()` |
| **Consent** | Have a basis to contact (e.g. prior express consent) before solicitation. | `evaluateComplianceGate()`, `deriveConsentTransition()` |
| **Opt-out** | Honor STOP/opt-out requests — under the FCC opt-out rule (effective April 2025) within **10 business days**. | `classifyKeyword()`, `computeMustHonorBy()`, opt-out-event schema |
| **Recording consent** | Some states require all-party consent or notice to record. | `shouldPlayRecordingDisclosure()` |
| **AI disclosure** | Some states require telling the caller they're talking to AI. | `isAIDisclosureRequired()` |
| **Audit trail** | Prove what you disclosed and when. | disclosure-decision + audit-log-entry schemas |

## Calling hours

The federal floor is 8:00am–9:00pm in the **recipient's** local time. Some states
are stricter, and several have expanded telemarketing statutes (FL, TN, OK, WA)
**[VERIFY]**. `checkQuietHours()` resolves the recipient timezone (explicit →
area code → state → country default) and checks the window plus public holidays
for the seven supported countries (US, CA, AU, GB, NZ, IE, DE). No CPaaS enforces
this for you — it is always build-your-own.

## Opt-out always wins

Once a number opts out (STOP) or revokes consent, an inbound message must **not**
silently re-consent it. Only an explicit opt-in restores consent. The kit encodes
this invariant in `deriveConsentTransition()` and documents it in the
opt-out-event schema.

## What the kit does NOT do

It does not send anything, does not call carrier or DNC-registry APIs, and does
not certify compliance. It decides and templates; you wire it into your stack and
verify against current law with counsel.

## Sources

- FCC — AI-generated voices in robocalls are illegal under the TCPA (Feb 2024).
- FCC — consumer consent / revocation rule (opt-out within 10 business days, effective April 2025).
