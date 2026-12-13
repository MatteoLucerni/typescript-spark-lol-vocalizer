import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.SPARK_E2E_CHROMIUM || undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  ignoreSnapshots: !process.env.CI && process.platform !== 'linux',
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:4173',
    bypassCSP: true,
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'dark',
    viewport: { width: 1100, height: 700 },
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath,
      args: ['--autoplay-policy=no-user-gesture-required', '--font-render-hinting=none'],
    },
  },
  webServer: {
    command: 'node tests/e2e/support/server.mjs dist 4173',
    url: 'http://127.0.0.1:4173/desktop.html',
    reuseExistingServer: !process.env.CI,
  },
});
