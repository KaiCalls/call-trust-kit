import {
  generateNumberHealthReport,
  renderHealthReportMarkdown,
  importGenericCdr,
  importVoiceRuntimeExport,
  type NormalizedCallRow,
} from '@kaicalls/number-health';

import { loadDataFile, type ParsedArgs } from './util.js';

/** Latest `startedAt` across rows — the natural "now" when analyzing a CDR dump. */
function latestStartedAt(rows: NormalizedCallRow[]): Date | undefined {
  let max = -Infinity;
  for (const r of rows) {
    const t = new Date(r.startedAt).getTime();
    if (Number.isFinite(t) && t > max) max = t;
  }
  return max === -Infinity ? undefined : new Date(max);
}

/**
 * `call-trust number-health <call-log.json> [--format markdown|json]
 *    [--import normalized|generic-cdr|voice-runtime] [--salt <salt>] [--now <iso>]`
 *
 * Bonus command: run the number-health engine over a call-log file.
 *
 * The analysis window is anchored to `--now` when given, otherwise to the latest
 * timestamp in the log (a static CDR export is naturally analyzed as of its own
 * end, not wall-clock today — this also keeps dated example logs reproducible).
 */
export async function runNumberHealth(args: ParsedArgs): Promise<number> {
  const file = args.positionals[0];
  if (!file) {
    console.error('usage: call-trust number-health <call-log.json> [--format markdown|json] [--import normalized|generic-cdr|voice-runtime] [--salt <salt>] [--now <iso>]');
    return 2;
  }

  const data = (await loadDataFile(file)) as unknown[];
  const importer = typeof args.flags.import === 'string' ? args.flags.import : 'normalized';
  const salt = typeof args.flags.salt === 'string' ? args.flags.salt : '';

  let rows: NormalizedCallRow[];
  if (importer === 'generic-cdr') {
    rows = importGenericCdr(data as Array<Record<string, unknown>>, { salt });
  } else if (importer === 'voice-runtime') {
    rows = importVoiceRuntimeExport(data as Parameters<typeof importVoiceRuntimeExport>[0], { salt });
  } else {
    rows = data as NormalizedCallRow[];
  }

  const nowFlag = typeof args.flags.now === 'string' ? new Date(args.flags.now) : undefined;
  const now = nowFlag && !Number.isNaN(nowFlag.getTime()) ? nowFlag : latestStartedAt(rows);
  const report = generateNumberHealthReport(rows, now ? { now } : {});
  const format = typeof args.flags.format === 'string' ? args.flags.format : 'markdown';

  if (format === 'json') {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(renderHealthReportMarkdown(report));
  }

  const anyAtRisk = report.numbers.some((n) => n.verdict === 'at_risk');
  return anyAtRisk ? 1 : 0;
}
