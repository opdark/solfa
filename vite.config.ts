import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages serves the app from /solfa/.
  base: process.env.BASE ?? '/',
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon.svg', 'capture.js'],
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'] },
    // The manifest is a plain file, so the app can also be installed while developing.
    manifest: false,
  })],
  server: { port: 5183, strictPort: true },
  preview: { port: 5184, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});
