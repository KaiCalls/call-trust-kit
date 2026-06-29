/**
 * Number-health report generator.
 *
 * Per owned number: answer-rate trend verdict, disposition mix, top error
 * codes, attestation summary, carrier-spike findings, and a checklist of the
 * MANUAL reputation steps the engine cannot perform (spam-label status is not a
 * free, queryable API — see REPUTATION.md). Output as a JSON object; render to
 * Markdown with `renderHealthReportMarkdown`.
 */

import type { CallDisposition, NormalizedCallRow } from './callLog.js';
import { computeAnswerRateTrend, type NumberAnswerRateTrend, type AnswerRateTrendOptions } from './answerRateTrend.js';
import { detectCarrierSpikes, type CarrierSpikeReport } from './carrierSpike.js';

export type HealthVerdict = 'healthy' | 'degraded' | 'at_risk';

export interface NumberHealthReport {
  ownedNumberHash: string;
  verdict: HealthVerdict;
  trend: NumberAnswerRateTrend;
  dispositionMix: Record<CallDisposition, number>;
  topErrorCodes: Array<{ code: string; count: number }>;
  attestation: Record<string, number>;
  carrier: CarrierSpikeReport;
  issues: string[];
  manualSteps: string[];
}

export interface HealthReport {
  generatedAt: string;
  windowDays: number;
  numbers: NumberHealthReport[];
}

export const MANUAL_REPUTATION_STEPS: string[] = [
  'Run a free caller-ID / spam-label test for this number (results are manual and not redistributable).',
  'Check the FCC Robocall Mitigation Database and your provider\'s trust/branded-calling status.',
  'If labeled, request remediation through your carrier or a number-reputation service.',
  'Confirm STIR/SHAKEN attestation is "A" for your outbound traffic.',
  'Review list quality and call pacing — sustained low answer rates can trigger labels.',
];

const SPARK_TICKS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

/**
 * Render a daily answer-rate series (0..100) as a compact unicode sparkline.
 * Scaled to the fixed 0–100% range so the shape is comparable across numbers.
 */
export function renderSparkline(daily: Array<{ answerRate: number }>): string {
  if (daily.length === 0) return '';
  return daily
    .map((d) => {
      const clamped = Math.max(0, Math.min(100, d.answerRate));
      const idx = Math.round((clamped / 100) * (SPARK_TICKS.length - 1));
      return SPARK_TICKS[idx];
    })
    .join('');
}

const EMPTY_MIX = (): Record<CallDisposition, number> => ({
  connected: 0,
  no_answer: 0,
  busy: 0,
  voicemail: 0,
  failed: 0,
});

function deriveVerdict(trend: NumberAnswerRateTrend, carrier: CarrierSpikeReport): HealthVerdict {
  if (trend.changepoint || carrier.spikes.length > 0) return 'at_risk';
  if (trend.deltaPct <= -7) return 'degraded';
  return 'healthy';
}

export interface GenerateReportOptions extends AnswerRateTrendOptions {
  minVolumePerCarrier?: number;
  spikeThresholdPct?: number;
}

export function generateNumberHealthReport(
  rows: NormalizedCallRow[],
  options: GenerateReportOptions = {},
): HealthReport {
  const windowDays = options.windowDays ?? 7;
  const trends = computeAnswerRateTrend(rows, options);

  const byNumber = new Map<string, NormalizedCallRow[]>();
  for (const row of rows) {
    const list = byNumber.get(row.ownedNumberHash) ?? [];
    list.push(row);
    byNumber.set(row.ownedNumberHash, list);
  }

  const numbers: NumberHealthReport[] = trends.map((trend) => {
    const list = byNumber.get(trend.ownedNumberHash) ?? [];
    const carrier = detectCarrierSpikes(list, {
      minVolumePerCarrier: options.minVolumePerCarrier,
      spikeThresholdPct: options.spikeThresholdPct,
    });

    const dispositionMix = EMPTY_MIX();
    const errorCounts = new Map<string, number>();
    const attestation: Record<string, number> = {};

    for (const row of list) {
      dispositionMix[row.disposition] += 1;
      if (row.errorCode) errorCounts.set(row.errorCode, (errorCounts.get(row.errorCode) ?? 0) + 1);
      const a = row.attestation ?? 'unknown';
      attestation[a] = (attestation[a] ?? 0) + 1;
    }

    const topErrorCodes = [...errorCounts.entries()]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const verdict = deriveVerdict(trend, carrier);

    const issues: string[] = [];
    if (trend.changepoint) {
      issues.push(
        `answer rate dropped ${Math.abs(trend.deltaPct)} points (current ${trend.currentWindow.answerRate}% vs baseline ${trend.baselineWindow.answerRate}%)`,
      );
    }
    for (const spike of carrier.spikes) {
      issues.push(
        `carrier "${spike.carrier}" failure rate ${spike.failRate}% vs ${spike.restOfFleetFailRate}% rest-of-fleet (+${spike.deltaPct})`,
      );
    }
    if (!carrier.carrierDimensionAvailable && carrier.note) issues.push(carrier.note);

    return {
      ownedNumberHash: trend.ownedNumberHash,
      verdict,
      trend,
      dispositionMix,
      topErrorCodes,
      attestation,
      carrier,
      issues,
      manualSteps: MANUAL_REPUTATION_STEPS,
    };
  });

  // Worst first.
  const order: Record<HealthVerdict, number> = { at_risk: 0, degraded: 1, healthy: 2 };
  numbers.sort((a, b) => order[a.verdict] - order[b.verdict]);

  return { generatedAt: new Date().toISOString(), windowDays, numbers };
}

export function renderHealthReportMarkdown(report: HealthReport): string {
  const lines: string[] = [];
  lines.push('# Number Health Report');
  lines.push('');
  lines.push('> Not legal or deliverability advice. Verdicts are advisory engineering signals.');
  lines.push('');
  lines.push(`Generated: ${report.generatedAt} · Window: ${report.windowDays} days · Numbers: ${report.numbers.length}`);
  lines.push('');

  const emoji: Record<HealthVerdict, string> = { healthy: 'OK', degraded: 'WARN', at_risk: 'RISK' };

  for (const n of report.numbers) {
    lines.push(`## [${emoji[n.verdict]}] ${n.ownedNumberHash.slice(0, 12)}… — ${n.verdict}`);
    lines.push('');
    lines.push(
      `- Answer rate: ${n.trend.currentWindow.answerRate}% (baseline ${n.trend.baselineWindow.answerRate}%, Δ ${n.trend.deltaPct})`,
    );
    const spark = renderSparkline(n.trend.daily);
    if (spark) {
      lines.push(`- Answer-rate sparkline (daily, 0–100%): \`${spark}\` (${n.trend.daily.length}d)`);
    }
    lines.push(`- Volume (current window): ${n.trend.currentWindow.total}`);
    const mix = Object.entries(n.dispositionMix)
      .filter(([, c]) => c > 0)
      .map(([d, c]) => `${d}=${c}`)
      .join(', ');
    lines.push(`- Disposition mix: ${mix || 'n/a'}`);
    if (n.topErrorCodes.length) {
      lines.push(`- Top error codes: ${n.topErrorCodes.map((e) => `${e.code} (${e.count})`).join(', ')}`);
    }
    const att = Object.entries(n.attestation).map(([a, c]) => `${a}=${c}`).join(', ');
    if (att) lines.push(`- Attestation: ${att}`);
    if (n.issues.length) {
      lines.push('- Issues:');
      for (const issue of n.issues) lines.push(`  - ${issue}`);
    }
    if (n.verdict !== 'healthy') {
      lines.push('- Manual reputation checklist:');
      for (const step of n.manualSteps) lines.push(`  - [ ] ${step}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
