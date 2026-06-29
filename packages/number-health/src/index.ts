/**
 * @kaicalls/number-health
 *
 * A provider-agnostic phone-number health analytics engine: import a normalized
 * call log (numbers hashed at ingest), compute answer-rate trends + changepoints,
 * flag carrier-specific failure spikes, and emit a number-health report.
 *
 * It computes the math, NOT the data. Per-number voice spam-label status is not
 * a free, queryable API from any major provider — that step is documented as
 * manual in REPUTATION.md. No transcripts, no recordings, no raw phone numbers,
 * no data leaves your machine.
 *
 * NOT LEGAL OR DELIVERABILITY ADVICE.
 */

export * from './hash.js';
export * from './callLog.js';
export * from './importers/index.js';
export * from './answerRateTrend.js';
export * from './carrierSpike.js';
export * from './report.js';
