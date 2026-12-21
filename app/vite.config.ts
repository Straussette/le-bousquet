import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base: works on GitHub Pages (/le-bousquet/) and at a domain root.
export default defineConfig({ base: './', plugins: [react()] });
