import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.mjs'],
    testTimeout: 20_000,
    restoreMocks: true,
    unstubEnvs: true,
    // Load the CommonJS sources with Node.js itself, so each file is loaded once and coverage is exact.
    server: { deps: { external: [/\/(src|scripts)\//] } },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js', 'scripts/**/*.js'],
      // CI reads the JSON files to comment on pull requests.
      reporter: ['text', 'json-summary', 'json'],
      reportOnFailure: true,
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
