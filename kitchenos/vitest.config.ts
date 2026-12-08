import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/web/lib/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    // Déterminisme : graine fast-check fixée dans chaque test de propriété.
    testTimeout: 30_000,
  },
});
