/**
 * Shared CLI helpers: tiny flag parser + file loader (JSON or YAML).
 */

import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

/** Load a config/transcript file as JSON or YAML. YAML needs the optional `yaml` dep. */
export async function loadDataFile(path: string): Promise<unknown> {
  const raw = readFileSync(path, 'utf8');
  const ext = extname(path).toLowerCase();
  if (ext === '.yaml' || ext === '.yml') {
    try {
      // Indirect specifier so the optional dep isn't a hard type/build dependency.
      const spec = 'yaml';
      const yaml = (await import(spec)) as { parse: (s: string) => unknown };
      return yaml.parse(raw);
    } catch {
      throw new Error(
        `failed to parse YAML "${path}". Install the optional "yaml" dependency, or pass a .json file.`,
      );
    }
  }
  return JSON.parse(raw);
}

export const DISCLAIMER =
  'call-trust-kit provides engineering primitives to help implement telecom-compliance controls. ' +
  'It is NOT legal advice and does not guarantee compliance with the TCPA, FCC/FTC rules, state law, ' +
  'or any regulation. Consult qualified counsel.';
