import { describe, expect, it } from 'vitest';

import {
  computeAnswerRateTrend,
  detectCarrierSpikes,
  generateNumberHealthReport,
  renderHealthReportMarkdown,
  renderSparkline,
  importGenericCdr,
  importVoiceRuntimeExport,
  hashNumber,
  type NormalizedCallRow,
  type CallDisposition,
} from '../src/index.js';

const NOW = new Date('2026-06-27T12:00:00Z');
const HASH = hashNumber('+15555550100', 'test-salt');

function row(daysAgo: number, disposition: CallDisposition, carrier?: string): NormalizedCallRow {
  return {
    ownedNumberHash: HASH,
    direction: 'outbound',
    startedAt: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(),
    answered: disposition === 'connected',
    durationS: disposition === 'connected' ? 45 : 0,
    disposition,
    carrier: carrier ?? null,
  };
}

describe('computeAnswerRateTrend', () => {
  it('flags a changepoint when the answer rate cliffs', () => {
    const rows: NormalizedCallRow[] = [];
    // Baseline window (days 8-13): mostly answered.
    for (let i = 0; i < 30; i++) rows.push(row(8 + (i % 6), i % 5 === 0 ? 'no_answer' : 'connected'));
    // Current window (days 1-6): mostly NOT answered.
    for (let i = 0; i < 30; i++) rows.push(row(1 + (i % 6), i % 5 === 0 ? 'connected' : 'no_answer'));

    const [trend] = computeAnswerRateTrend(rows, { now: NOW });
    expect(trend.changepoint).toBe(true);
    expect(trend.deltaPct).toBeLessThan(0);
  });

  it('does not flag a stable number', () => {
    const rows: NormalizedCallRow[] = [];
    for (let i = 0; i < 60; i++) rows.push(row(1 + (i % 13), i % 4 === 0 ? 'no_answer' : 'connected'));
    const [trend] = computeAnswerRateTrend(rows, { now: NOW });
    expect(trend.changepoint).toBe(false);
  });
});

describe('detectCarrierSpikes', () => {
  it('flags one carrier with an outlier failure rate', () => {
    const rows: NormalizedCallRow[] = [];
    for (let i = 0; i < 40; i++) rows.push(row(1, 'connected', 'CarrierGood'));
    for (let i = 0; i < 40; i++) rows.push(row(1, i < 30 ? 'no_answer' : 'connected', 'CarrierBad'));
    const report = detectCarrierSpikes(rows);
    expect(report.carrierDimensionAvailable).toBe(true);
    expect(report.spikes.some((s) => s.carrier === 'CarrierBad')).toBe(true);
  });

  it('falls back to aggregate when carrier dimension is absent', () => {
    const rows = [row(1, 'no_answer'), row(1, 'connected')];
    const report = detectCarrierSpikes(rows);
    expect(report.carrierDimensionAvailable).toBe(false);
    expect(report.note).toMatch(/enrich/i);
  });
});

describe('generateNumberHealthReport', () => {
  it('produces an at_risk verdict and renders markdown with a sparkline', () => {
    const rows: NormalizedCallRow[] = [];
    for (let i = 0; i < 30; i++) rows.push(row(8 + (i % 6), 'connected'));
    for (let i = 0; i < 30; i++) rows.push(row(1 + (i % 6), 'no_answer'));
    const report = generateNumberHealthReport(rows, { now: NOW });
    expect(report.numbers[0].verdict).toBe('at_risk');
    const md = renderHealthReportMarkdown(report);
    expect(md).toContain('Number Health Report');
    expect(md).toContain('Not legal');
    expect(md).toContain('sparkline');
  });
});

describe('renderSparkline', () => {
  it('maps a 0..100 series onto the 8 unicode ticks (low last, high first)', () => {
    const spark = renderSparkline([
      { answerRate: 100 },
      { answerRate: 50 },
      { answerRate: 0 },
    ]);
    expect([...spark]).toHaveLength(3);
    expect(spark[0]).toBe('█'); // 100%
    expect(spark[2]).toBe('▁'); // 0%
  });

  it('returns an empty string for an empty series', () => {
    expect(renderSparkline([])).toBe('');
  });
});

describe('importers hash numbers at ingest', () => {
  it('generic CDR import never retains raw numbers', () => {
    const rows = importGenericCdr(
      [{ from_number: '+15555550100', to_number: '+15555550111', direction: 'outbound', started_at: NOW.toISOString(), duration_s: 30, disposition: 'answered' }],
      { salt: 'test-salt' },
    );
    expect(rows[0].ownedNumberHash).toBe(HASH);
    expect(JSON.stringify(rows[0])).not.toContain('5555550100');
    expect(rows[0].disposition).toBe('connected');
  });

  it('voice-runtime export maps status to disposition', () => {
    const rows = importVoiceRuntimeExport(
      [{ agentNumber: '+15555550100', startedAt: NOW.toISOString(), callStatus: 'no-answer', durationSeconds: 0 }],
      { salt: 'test-salt' },
    );
    expect(rows[0].disposition).toBe('no_answer');
    expect(rows[0].ownedNumberHash).toBe(HASH);
  });
});
