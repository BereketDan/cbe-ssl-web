import { defineConfig, devices } from '@playwright/test';

/* Browser tests. They start the built app (npm run build first) on port
   3100 with a test-only secret, sign in once, and reuse that sign-in. */
const PORT = 3100;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, storageState: 'tests/e2e/.auth/user.json' },
      dependencies: ['setup'],
    },
    { name: 'firefox', testMatch: /compatibility\.spec\.ts/, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: /compatibility\.spec\.ts/, use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { AUTH_MODE: 'test-demo', SESSION_SECRET: 'playwright-test-secret-0123456789abcdef' },
  },
});
