import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs let the build be served from a subpath such as GitHub Pages.
  base: './',
  plugins: [react()],
  test: { environment: 'jsdom', restoreMocks: true },
});
