#!/usr/bin/env node
/**
 * call-trust — CLI over the call-trust-kit packages.
 *
 * Commands:
 *   lint <config>            validate an outbound config against compliance rules
 *   audit <transcript.json>  run transcript compliance rules
 *   consent-template ...     print disclosure/consent snippets for a state/use-case
 *   validate <payload> ...   validate a payload against a JSON Schema
 *   number-health <log>      run the number-health engine over a call log
 *
 * Exits non-zero on error-severity findings (CI-friendly).
 *
 * NOT LEGAL ADVICE.
 */

import { parseArgs, DISCLAIMER } from './util.js';
import { runLint } from './lint.js';
import { runAudit } from './audit.js';
import { runConsentTemplate } from './consentTemplate.js';
import { runValidate } from './validate.js';
import { runNumberHealth } from './numberHealth.js';

function printHelp(): void {
  console.log(`call-trust — the missing trust layer for AI phone agents

Usage:
  call-trust lint <config.json|config.yaml> [--json]
  call-trust audit <transcript.json> [--json] [--csv]
  call-trust consent-template --state CA --use-case inbound-booking [--channel voice|sms|both] [--variant standard|detailed|brief] [--format text|json]
  call-trust validate <payload.json> --schema <consent-receipt|opt-out-event|audit-log-entry|disclosure-decision>
  call-trust number-health <call-log.json> [--format markdown|json] [--import normalized|generic-cdr|voice-runtime] [--salt <salt>]

Disclaimer:
  ${DISCLAIMER}
`);
}

async function main(): Promise<number> {
  const [, , command, ...rest] = process.argv;
  const args = parseArgs(rest);

  switch (command) {
    case 'lint':
      return runLint(args);
    case 'audit':
      return runAudit(args);
    case 'consent-template':
      return runConsentTemplate(args);
    case 'validate':
      return runValidate(args);
    case 'number-health':
      return runNumberHealth(args);
    case 'help':
    case '--help':
    case '-h':
    case undefined:
      printHelp();
      return 0;
    default:
      console.error(`unknown command: ${command}\n`);
      printHelp();
      return 2;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(`error: ${(err as Error).message}`);
    process.exit(1);
  });
