# Contributing to call-trust-kit

Thanks for helping build the trust layer for AI phone agents. Compliance tooling
is only useful if it stays current and honest, so contributions are very welcome —
especially sourced corrections to the state-law matrix and calling-hour windows.

Three rules are non-negotiable.

## 1. Synthetic data only — no proprietary or personal data

Every example, fixture, default, and docstring **must use hand-authored, fictional
data**. Never paste real call transcripts, real customer records, real phone
numbers, emails, names, or addresses. Use the reserved `+1555015xx` range and
`name@example.com`. Pull requests containing real or scraped personal data will be
rejected.

Do not reference any company's internal database column names, table names, tenant
identifiers, per-customer field prefixes, or confidential legal matrices. Name
fields the way an outside developer would.

## 2. No runtime-specific naming (no-leak rule)

call-trust-kit is provider-agnostic on purpose. Outside the top-level `adapters/`
directory, do **not** name a specific voice runtime, backend platform, or CRM as
"the" provider. In docs and field descriptions, write **"the voice agent"** /
**"the voice runtime"** — never a brand name. The only place a specific runtime
may appear is inside `adapters/`, where each provider must be listed as one peer
among equals (alphabetical, equal weight).

A zero-dependency guard enforces this:

```bash
pnpm run lint:no-leak
```

It greps every shipped file (outside `adapters/`) for forbidden tokens — runtime
brand names, internal tenant/column prefixes, CRM adapter keys, backend platform
names — and exits non-zero on any hit. Run it before opening a PR. Also run the
full check:

```bash
pnpm check           # lint:no-leak + build + test  (72 tests)
```

> **Build command:** use `pnpm check` or `pnpm -r build` — **not** `pnpm build`.
> At a pnpm workspace root `pnpm run build` can mis-dispatch on some pnpm/Windows
> setups (`packages field missing or empty`); `pnpm -r build` builds every package
> reliably. `npm run check` also works.

## 3. Legal hygiene

- This project is **not legal advice** and must never claim to be. Keep the "not
  legal advice" disclaimer at the top of every doc and schema folder.
- **Preserve every `[VERIFY]` marker.** They flag jurisdiction interpretations
  that need counsel review. Do not silently "clean them up." If you correct a
  matrix entry, cite a public source and include an as-of date.
- Never add certification or guarantee language ("you are compliant").

## Adding or correcting a state-law / calling-hour entry

1. Edit the data file (`packages/compliance-rules/src/stateLaws.data.json` or
   `callingHours.ts`). Cite a public source in the PR and update the as-of date.
2. Keep or add a `[VERIFY]` note for anything an engineer shouldn't treat as
   settled law.
3. Add/adjust tests under `packages/compliance-rules/test/`. (Adding a
   jurisdiction? Bump the `getAllStateLaws().length` count guard and its
   description in `packages/compliance-rules/test/callerState.test.ts`.)
4. Run `pnpm check`.

## Project layout

A pnpm/npm workspace: pure decision functions in `packages/compliance-rules`,
schemas in `packages/schemas`, templates, the transcript auditor, the
number-health engine, the `cli`, runnable provider examples in `adapters/`, and
prose in `docs/`.
