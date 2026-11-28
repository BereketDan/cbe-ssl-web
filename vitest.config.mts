import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/* Unit tests: the logic under lib/ (sessions, downloads, dates, inbox rules). */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
