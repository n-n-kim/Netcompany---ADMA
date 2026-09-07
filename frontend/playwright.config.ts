import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  workers: 1,
  use: { baseURL: 'http://localhost:8443', headless: true, trace: 'retain-on-failure' },
  webServer: {
    command: 'corepack pnpm dev',
    url: 'http://localhost:8443',
    reuseExistingServer: !process.env.CI,
    env: { PORT: '8443', VITE_API_URL: '/api' },
  },
});
