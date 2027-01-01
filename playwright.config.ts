import { defineConfig, devices } from '@playwright/test';

const port = 3100;

/** Runs against a production build and a real Postgres: set E2E_DATABASE_URL and run `npm run build` first. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { ...devices['Pixel 7'], baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run migrate && npx next start -p ${port}`,
    url: `http://localhost:${port}/api/health`,
    reuseExistingServer: !process.env.CI,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? '',
      APP_SECRET: 'end-to-end-tests-only-0123456789abcdef',
      APP_URL: `http://localhost:${port}`,
      PHOTO_DIR: process.env.PHOTO_DIR ?? 'test-results/photos',
    },
  },
});
