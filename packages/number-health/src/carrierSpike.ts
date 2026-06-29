/**
 * Carrier-specific failure-spike detection.
 *
 * A sudden spike in one carrier's no-answer/failed rate against the others is
 * the classic fingerprint of a spam label on that carrier's network. When the
 * call log carries no carrier dimension, the engine falls back to an aggregate
 * failure rate and tells you to enrich via a line-type lookup.
 */

import type { NormalizedCallRow } from './callLog.js';

export interface CarrierSpikeOptions {
  /** Minimum calls on a carrier before it can be flagged. */
  minVolumePerCarrier?: number;
  /** Percentage-point gap (carrier vs rest-of-fleet) that flags a spike. */
  spikeThresholdPct?: number;
}

export interface CarrierStat {
  carrier: string;
  total: number;
  failed: number;
  failRate: number; // 0..100, where "fail" = no_answer + busy + failed
}

export interface CarrierSpike {
  carrier: string;
  failRate: number;
  restOfFleetFailRate: number;
  deltaPct: number;
}

export interface CarrierSpikeReport {
  carrierDimensionAvailable: boolean;
  aggregateFailRate: number;
  carriers: CarrierStat[];
  spikes: CarrierSpike[];
  note?: string;
}

function isFailure(row: NormalizedCallRow): boolean {
  return (
    row.disposition === 'no_answer' ||
    row.disposition === 'busy' ||
    row.disposition === 'failed'
  );
}

function pct(n: number, d: number): number {
  return d > 0 ? Math.round((n / d) * 1000) / 10 : 0;
}

export function detectCarrierSpikes(
  rows: NormalizedCallRow[],
  options: CarrierSpikeOptions = {},
): CarrierSpikeReport {
  const minVolume = options.minVolumePerCarrier ?? 20;
  const spikeThreshold = options.spikeThresholdPct ?? 20;

  const totalFailed = rows.filter(isFailure).length;
  const aggregateFailRate = pct(totalFailed, rows.length);

  const withCarrier = rows.filter((r) => r.carrier);
  if (withCarrier.length === 0) {
    return {
      carrierDimensionAvailable: false,
      aggregateFailRate,
      carriers: [],
      spikes: [],
      note: 'carrier dimension unavailable in this log; enrich via a line-type / number-insight lookup to enable per-carrier spike detection',
    };
  }

  const byCarrier = new Map<string, { total: number; failed: number }>();
  for (const row of withCarrier) {
    const carrier = String(row.carrier);
    const bucket = byCarrier.get(carrier) ?? { total: 0, failed: 0 };
    bucket.total += 1;
    if (isFailure(row)) bucket.failed += 1;
    byCarrier.set(carrier, bucket);
  }

  const carriers: CarrierStat[] = [...byCarrier.entries()]
    .map(([carrier, v]) => ({ carrier, total: v.total, failed: v.failed, failRate: pct(v.failed, v.total) }))
    .sort((a, b) => b.failRate - a.failRate);

  const totalWith = withCarrier.length;
  const totalWithFailed = withCarrier.filter(isFailure).length;

  const spikes: CarrierSpike[] = [];
  for (const c of carriers) {
    if (c.total < minVolume) continue;
    const restTotal = totalWith - c.total;
    const restFailed = totalWithFailed - c.failed;
    const restFailRate = pct(restFailed, restTotal);
    const deltaPct = Math.round((c.failRate - restFailRate) * 10) / 10;
    if (deltaPct >= spikeThreshold) {
      spikes.push({ carrier: c.carrier, failRate: c.failRate, restOfFleetFailRate: restFailRate, deltaPct });
    }
  }

  return {
    carrierDimensionAvailable: true,
    aggregateFailRate,
    carriers,
    spikes,
  };
}
