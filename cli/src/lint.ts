import { lintConfig, type OutboundConfig } from '@kaicalls/transcript-auditor';

import { loadDataFile, type ParsedArgs } from './util.js';

/** `call-trust lint <config.(json|yaml)>` — validate an outbound config. */
export async function runLint(args: ParsedArgs): Promise<number> {
  const file = args.positionals[0];
  if (!file) {
    console.error('usage: call-trust lint <config.json|config.yaml> [--json]');
    return 2;
  }

  const config = (await loadDataFile(file)) as OutboundConfig;
  const report = lintConfig(config);

  if (args.flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printReport(file, report);
  }
  return report.passed ? 0 : 1;
}

function printReport(file: string, report: ReturnType<typeof lintConfig>): void {
  console.log(`\ncall-trust lint — ${file}`);
  if (report.findings.length === 0) {
    console.log('  no findings.');
  }
  for (const f of report.findings) {
    console.log(`  [${f.severity.toUpperCase()}] ${f.ruleId}: ${f.message}`);
  }
  console.log(
    `\n  ${report.errorCount} error(s), ${report.warningCount} warning(s), ${report.infoCount} info — ${report.passed ? 'PASS' : 'FAIL'}`,
  );
}
