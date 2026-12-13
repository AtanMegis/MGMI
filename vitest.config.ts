import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    // Tests truncate tables, so they never share the demo database.
    env: { DATABASE_URL: 'postgres://mgmi:mgmi_local_only@localhost:5432/mgmi_test' },
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
