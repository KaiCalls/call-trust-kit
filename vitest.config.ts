import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  // Workspace packages publish from ./dist, but the test run must work straight
  // from source without a prior `tsc --build`. Resolve the cross-package
  // `@kaicalls/*` specifiers to each package's TypeScript entry so `pnpm test`
  // is green on a clean checkout (CI's `pnpm check` builds first; this alias
  // only affects the test runner, never the published package exports).
  resolve: {
    alias: {
      '@kaicalls/compliance-rules': r('./packages/compliance-rules/src/index.ts'),
      '@kaicalls/call-trust-schemas': r('./packages/schemas/src/index.ts'),
      '@kaicalls/consent-templates': r('./packages/consent-templates/src/index.ts'),
      '@kaicalls/transcript-auditor': r('./packages/transcript-auditor/src/index.ts'),
      '@kaicalls/number-health': r('./packages/number-health/src/index.ts'),
    },
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'cli/test/**/*.test.ts'],
    environment: 'node',
  },
});
