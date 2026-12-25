import { defineConfig } from 'vite';

export default defineConfig({
  // Relativní cesty: hra pak funguje i v podsložce (GitHub Pages).
  base: './',
  build: { target: 'es2022' },
});
