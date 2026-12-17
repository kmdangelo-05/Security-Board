import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.{ts,tsx}'],
    coverage: { include: ['packages/core/src/**'], thresholds: { lines: 80, statements: 80 } },
  },
});
