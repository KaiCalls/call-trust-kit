/**
 * Answer-rate trend + changepoint detection.
 *
 * Per owned number: a rolling daily answer rate, a current-window vs
 * trailing-baseline comparison, and a changepoint flag when the answer rate
 * drops more than a threshold against the baseline (guarded by a minimum
 * volume). This is the seed signal for "is this number degrading?".
 */

import { isAnswered, type NormalizedCallRow } from './callLog.js';

export interface AnswerRateTrendOptions {
  /** Length of the current + baseline windows, in days. */
  windowDays?: number;
  /** Minimum calls in the current window before a changepoint can fire. */
  minVolume?: number;
  /** Percentage-point drop (current vs baseline) that flags a changepoint. */
  dropThresholdPct?: number;
  /** "Now" override for deterministic tests. */
  now?: Date;
}

export interface DailyAnswerRate {
  date: string; // YYYY-MM-DD
  total: number;
  answered: number;
  answerRate: number; // 0..100
}

export interface NumberAnswerRateTrend {
  ownedNumberHash: string;
  daily: DailyAnswerRate[];
  currentWindow: { total: number; answered: number; answerRate: number };
  baselineWindow: { total: number; answered: number; answerRate: number };
  /** Percentage-point change (current - baseline). Negative = worse. */
  deltaPct: number;
  /** True when the drop is large enough AND volume is sufficient. */
  changepoint: boolean;
}

function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

function rate(answered: number, total: number): number {
  return total > 0 ? Math.round((answered / total) * 1000) / 10 : 0;
}

export function computeAnswerRateTrend(
  rows: NormalizedCallRow[],
  options: AnswerRateTrendOptions = {},
): NumberAnswerRateTrend[] {
  const windowDays = options.windowDays ?? 7;
  const minVolume = options.minVolume ?? 20;
  const dropThresholdPct = options.dropThresholdPct ?? 15;
  const now = options.now ?? new Date();

  const currentStart = new Date(now.getTime() - windowDays * 86400000);
  const baselineStart = new Date(now.getTime() - windowDays * 2 * 86400000);

  const byNumber = new Map<string, NormalizedCallRow[]>();
  for (const row of rows) {
    const list = byNumber.get(row.ownedNumberHash) ?? [];
    list.push(row);
    byNumber.set(row.ownedNumberHash, list);
  }

  const out: NumberAnswerRateTrend[] = [];

  for (const [ownedNumberHash, list] of byNumber) {
    // Daily buckets.
    const daily = new Map<string, { total: number; answered: number }>();
    let curTotal = 0, curAns = 0, baseTotal = 0, baseAns = 0;

    for (const row of list) {
      const t = new Date(row.startedAt);
      const key = dayKey(row.startedAt);
      const bucket = daily.get(key) ?? { total: 0, answered: 0 };
      bucket.total += 1;
      if (isAnswered(row)) bucket.answered += 1;
      daily.set(key, bucket);

      if (t >= currentStart && t <= now) {
        curTotal += 1;
        if (isAnswered(row)) curAns += 1;
      } else if (t >= baselineStart && t < currentStart) {
        baseTotal += 1;
        if (isAnswered(row)) baseAns += 1;
      }
    }

    const currentRate = rate(curAns, curTotal);
    const baselineRate = rate(baseAns, baseTotal);
    const deltaPct = Math.round((currentRate - baselineRate) * 10) / 10;
    const changepoint =
      curTotal >= minVolume && baseTotal > 0 && baselineRate - currentRate >= dropThresholdPct;

    out.push({
      ownedNumberHash,
      daily: [...daily.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, total: v.total, answered: v.answered, answerRate: rate(v.answered, v.total) })),
      currentWindow: { total: curTotal, answered: curAns, answerRate: currentRate },
      baselineWindow: { total: baseTotal, answered: baseAns, answerRate: baselineRate },
      deltaPct,
      changepoint,
    });
  }

  return out;
}
