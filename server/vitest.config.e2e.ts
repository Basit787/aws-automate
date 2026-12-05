import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: { BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234' },
  },
});
