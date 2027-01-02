import { defineConfig } from 'vitest/config';

// A `vitest` started at the repository root must run each test with its package config: those load test-support/isolateEnv.ts, which points
// the tests away from the real configuration folder. Without this file vitest ran every test with no setup and destroyed the real registry.
export default defineConfig({
  test: {
    projects: ['test-support/vitest.config.ts', 'packages/*/vitest.config.ts'],
  },
});
