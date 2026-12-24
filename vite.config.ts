import { defineConfig } from 'vite';

// Relative paths, so the build runs from any folder (GitHub Pages serves it under /sketch-arcade/).
export default defineConfig({ base: './', build: { target: 'es2023', chunkSizeWarningLimit: 900 } });
