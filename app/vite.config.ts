import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base: works on GitHub Pages (/le-bousquet/) and at a domain root.
// The HEIC converter (heic-to, ~3 MB) is its own chunk, loaded only for iPhone pictures the browser cannot open.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 3500 } });
