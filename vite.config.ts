import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so `dist/` works from any sub-path (e.g. GitHub Pages).
  base: './',
  server: { port: 5180, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
