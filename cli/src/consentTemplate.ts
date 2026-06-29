import { renderConsentTemplate, type TemplateChannel } from '@kaicalls/consent-templates';
import type { DisclosureVariant } from '@kaicalls/consent-templates';

import type { ParsedArgs } from './util.js';

/**
 * `call-trust consent-template --state CA --use-case inbound-booking [--channel voice]`
 */
export function runConsentTemplate(args: ParsedArgs): number {
  const state = typeof args.flags.state === 'string' ? args.flags.state : undefined;
  const useCase = typeof args.flags['use-case'] === 'string' ? (args.flags['use-case'] as string) : undefined;
  const channel = (typeof args.flags.channel === 'string' ? args.flags.channel : 'voice') as TemplateChannel;
  const variant = (typeof args.flags.variant === 'string' ? args.flags.variant : 'standard') as DisclosureVariant;
  const format = typeof args.flags.format === 'string' ? args.flags.format : 'text';

  const rendered = renderConsentTemplate({ state, useCase, channel, variant });

  if (format === 'json') {
    console.log(JSON.stringify(rendered, null, 2));
    return 0;
  }

  console.log(`\nconsent template — state=${state ?? 'unknown'} channel=${channel} use-case=${useCase ?? 'general'}`);
  if (rendered.snippets.length === 0) {
    console.log('  (no disclosure required for this state/use-case under state_gated mode)');
  }
  for (const snippet of rendered.snippets) {
    console.log(`  • ${snippet}`);
  }
  console.log(`\n  rationale:`);
  console.log(`    ai disclosure: ${rendered.rationale.aiDisclosure.included ? 'yes' : 'no'} — ${rendered.rationale.aiDisclosure.reason}`);
  console.log(`    recording disclosure: ${rendered.rationale.recordingDisclosure.included ? 'yes' : 'no'} — ${rendered.rationale.recordingDisclosure.reason}`);
  return 0;
}
