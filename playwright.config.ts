import { defineConfig, devices } from '@playwright/test';

// End-to-end tests. Run with `npm run test:e2e`: it starts the local Firebase Auth and
// Database emulators (fake "demo-raksha" project), so no real account or data is touched.
const PORT = 3100;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    geolocation: { latitude: 12.9716, longitude: 77.5946 },
    // Like a person who has already allowed these; tests/e2e/permissions.spec.ts starts without them.
    permissions: ['geolocation', 'camera', 'microphone'],
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { NEXT_PUBLIC_FIREBASE_EMULATORS: '1', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
