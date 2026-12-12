import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    globalSetup: './test/global-setup.ts',
    // The database tests share one test database.
    fileParallelism: false,
  },
});
