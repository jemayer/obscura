import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,tsx}', 'themes/*/tests/**/*.test.ts'],
    globals: false,
    environment: 'node',
  },
});
