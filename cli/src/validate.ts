import { validate, type SchemaName } from '@kaicalls/call-trust-schemas';

import { loadDataFile, type ParsedArgs } from './util.js';

const SCHEMA_BY_FLAG: Record<string, SchemaName> = {
  'consent-receipt': 'consentReceipt',
  'opt-out-event': 'optOutEvent',
  'audit-log-entry': 'auditLogEntry',
  'disclosure-decision': 'disclosureDecision',
};

/** `call-trust validate <payload.json> --schema consent-receipt` */
export async function runValidate(args: ParsedArgs): Promise<number> {
  const file = args.positionals[0];
  const schemaFlag = typeof args.flags.schema === 'string' ? args.flags.schema : '';
  const schema = SCHEMA_BY_FLAG[schemaFlag];

  if (!file || !schema) {
    console.error(
      'usage: call-trust validate <payload.json> --schema <consent-receipt|opt-out-event|audit-log-entry|disclosure-decision>',
    );
    return 2;
  }

  const payload = await loadDataFile(file);
  const result = validate(schema, payload);

  if (result.valid) {
    console.log(`valid: ${file} conforms to ${schemaFlag}`);
    return 0;
  }
  console.error(`invalid: ${file} does not conform to ${schemaFlag}`);
  for (const err of result.errors) console.error(`  - ${err}`);
  return 1;
}
