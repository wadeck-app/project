import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // The user's desktop is shared: never more than 4 test workers (user order, 2026-12-11)
    maxWorkers: 4,
    include: ['test-support/**/*.test.ts'],
    // The guard and the isolation protect the real configuration folder for the tests of this repository, including these.
    globalSetup: ['./test-support/guardRealConfig.ts'],
    setupFiles: ['./test-support/isolateEnv.ts'],
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
