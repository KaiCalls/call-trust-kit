/**
 * No-runtime-leak guard (zero-dependency).
 *
 * Greps every shipped text file for tokens that would leak proprietary or
 * runtime-specific details, and exits non-zero on any hit. This is the public
 * analogue of an internal source-of-truth scanner: the public artifact must
 * never name a specific voice runtime as "the" runtime, never expose internal
 * database column/table names, and never reference a specific CRM/provider as
 * the source of truth.
 *
 * THE ONE CARVE-OUT (by convention): the top-level `adapters/` directory may
 * name voice runtimes — but only as peer providers among equals (alphabetical,
 * equal weight). Everything outside `adapters/` is scanned with no exceptions.
 *
 * Run with:  node scripts/check-no-leak.mjs
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const SCANNED_EXTENSIONS = new Set([
  '.json',
  '.md',
  '.mjs',
  '.cjs',
  '.js',
  '.ts',
  '.tsx',
  '.txt',
  '.yml',
  '.yaml',
]);
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage']);

// Files that legitimately contain the forbidden tokens (as patterns/prose about
// the rule itself) and must be excluded from their own scan.
const IGNORED_FILES = new Set(['scripts/check-no-leak.mjs', 'CONTRIBUTING.md']);

// Each rule: a label + a RegExp. Kept readable on purpose.
const FORBIDDEN = [
  { label: 'voice-runtime brand name', re: /vapi/i },
  { label: 'internal tenant column (business_id)', re: /business_id/i },
  { label: 'internal customer_ column prefix', re: /customer_[a-z]/ },
  { label: 'CRM provider name (GoHighLevel)', re: /gohighlevel|leadconnectorhq/i },
  { label: 'CRM adapter key (locationId)', re: /\blocationId\b/ },
  { label: 'legal CRM name (Litify)', re: /\blitify\b/i },
  { label: 'CRM adapter keys (sforgid/externalId)', re: /\bsforgid\b|\bexternalId\b/i },
  { label: 'backend platform name (Supabase)', re: /supabase/i },
  { label: 'brittle raw GitHub schema URL', re: /raw\.githubusercontent\.com/i },
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(root, full);
    const top = rel.split(sep)[0];
    if (IGNORED_DIRS.has(entry) || IGNORED_DIRS.has(top)) continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

let violations = 0;
let scanned = 0;
for (const file of walk(root)) {
  const rel = relative(root, file).split(sep).join('/');
  if (IGNORED_FILES.has(rel)) continue;
  const ext = file.slice(file.lastIndexOf('.'));
  if (!SCANNED_EXTENSIONS.has(ext)) continue;
  // The carve-out: adapters/ may name peer runtimes.
  if (rel.startsWith('adapters/')) continue;

  scanned++;
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const { label, re } of FORBIDDEN) {
      if (re.test(line)) {
        violations++;
        console.error(`LEAK [${label}] ${rel}:${i + 1}: ${line.trim()}`);
      }
    }
  });
}

if (violations > 0) {
  console.error(`\nno-leak check FAILED with ${violations} violation(s) across ${scanned} files.`);
  process.exit(1);
}
console.log(`no-leak check passed: scanned ${scanned} files, no forbidden tokens found.`);
