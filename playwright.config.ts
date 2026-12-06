import { defineConfig } from '@playwright/test';

import { localStack } from './e2e/local-stack';

const port = 8099;
const backend = localStack();

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  // One talk, one database: the tests run one after the other.
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: `http://localhost:${port}`,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // The production build, pointed at the local stack (process variables win over `.env`).
    command: `npx expo export --platform web --output-dir dist-e2e && npx expo serve dist-e2e --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      EXPO_PUBLIC_SUPABASE_URL: backend.url,
      EXPO_PUBLIC_SUPABASE_KEY: backend.key,
    },
  },
});
