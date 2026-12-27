import { defineConfig, devices } from '@playwright/test';

// End-to-end tests drive the real app in a browser: the Vite client proxies
// /api to the Express server, which talks to a real MongoDB (see start-server.cjs).
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node start-server.cjs',
      url: 'http://localhost:5000/health',
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        PORT: '5000',
        JWT_SECRET: 'e2e-only-secret-that-is-at-least-32-chars',
        YOUTUBE_API_KEY: 'e2e-not-used', // search is mocked in the browser
        CLIENT_URL: 'http://localhost:5173',
      },
    },
    {
      command: 'npm run dev -- --port 5173 --strictPort',
      cwd: '../client',
      url: 'http://localhost:5173',
      reuseExistingServer: !isCI,
      timeout: 120_000,
    },
  ],
});
