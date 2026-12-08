import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'apps/web/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'evidence/runs/playwright.json' }]],
  use: { baseURL: 'http://127.0.0.1:3100', acceptDownloads: true, trace: 'off' },
  webServer: { command: 'node scripts/serve-static.mjs apps/web/out 3100', url: 'http://127.0.0.1:3100/', reuseExistingServer: false, timeout: 30_000 },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
