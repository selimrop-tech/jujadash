const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: __dirname, testMatch: /.*\.spec\.cjs/, timeout: 60_000, workers: 1, retries: 0, fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
