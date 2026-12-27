import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React client lives in ./client and is built into ./dist,
// which the Express server serves in production (`npm start`).
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // In dev, proxy API calls to the Express server so the client can use
    // same-origin relative URLs (/api/...) in both dev and production.
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
});
