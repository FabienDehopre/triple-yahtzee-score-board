import { env } from 'node:process';

import { defineConfig, devices } from '@playwright/test';

const HOST = '127.0.0.1';
const PORT = 4200;
// Set BASE_URL to test the production container instead of the dev server.
const DEPLOYED_URL = env['BASE_URL'];
const BASE_URL = DEPLOYED_URL ?? `http://${HOST}:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  // report-issue.spec.ts needs the test build, and static-hosting.spec.ts needs the production container.
  testIgnore: DEPLOYED_URL ? '**/report-issue.spec.ts' : '**/static-hosting.spec.ts',
  fullyParallel: true,
  forbidOnly: !!env['CI'],
  retries: env['CI'] ? 2 : 0,
  workers: env['CI'] ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: DEPLOYED_URL
    ? undefined
    : {
        command: `pnpm start --host ${HOST} --port ${PORT}`,
        url: BASE_URL,
        env: {
          /* eslint-disable @typescript-eslint/naming-convention -- environment variable names */
          NG_APP_IS_TEST_ENV: 'true',
          NG_APP_REPORT_ISSUE_ENDPOINT: 'http://localhost:8787/report',
          NG_APP_BUILD_ID: 'e2e-tests',
          /* eslint-enable @typescript-eslint/naming-convention */
        },
        reuseExistingServer: false,
      },
});
