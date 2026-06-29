import { runLinter, BUILT_IN_RULES, type Transcript } from '@kaicalls/transcript-auditor';

import { loadDataFile, type ParsedArgs } from './util.js';

/** `call-trust audit <transcript.json>` — run transcript compliance rules. */
export async function runAudit(args: ParsedArgs): Promise<number> {
  const file = args.positionals[0];
  if (!file) {
    console.error('usage: call-trust audit <transcript.json> [--json] [--csv]');
    return 2;
  }

  const transcript = (await loadDataFile(file)) as Transcript;
  const report = runLinter(transcript, BUILT_IN_RULES);

  if (args.flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (args.flags.csv) {
    console.log('ruleId,severity,turnIndex,message');
    for (const f of report.findings) {
      const msg = `"${f.message.replace(/"/g, '""')}"`;
      console.log(`${f.ruleId},${f.severity},${f.turnIndex ?? ''},${msg}`);
    }
  } else {
    console.log(`\ncall-trust audit — ${file}`);
    if (report.findings.length === 0) console.log('  no findings.');
    for (const f of report.findings) {
      const at = f.turnIndex != null ? ` (turn ${f.turnIndex})` : '';
      console.log(`  [${f.severity.toUpperCase()}] ${f.ruleId}${at}: ${f.message}`);
    }
    console.log(
      `\n  ${report.errorCount} error(s), ${report.warningCount} warning(s) — ${report.passed ? 'PASS' : 'FAIL'}`,
    );
  }
  return report.passed ? 0 : 1;
}
