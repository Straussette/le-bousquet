import { defineConfig, devices } from '@playwright/test';

// End-to-end tests: the app built in demo mode (no Supabase), driven on a phone-sized screen.
// With E2E_PROD=1 (CI), the real build in dist/ is also served and checked against the live database.
const prod = !!process.env.E2E_PROD;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { ...devices['iPhone 13'], browserName: 'chromium', baseURL: 'http://localhost:4173', trace: 'off' },
  webServer: [
    {
      command: 'npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // Empty values force demo mode even where the real ones are set.
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    },
    ...(prod ? [{ command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false }] : []),
  ],
});
