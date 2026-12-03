import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

declare const process: { env: Record<string, string | undefined> };

const buildId = [
  `v${process.env.npm_package_version ?? '1'}`,
  new Date().toISOString().slice(0, 10),
  (process.env.GITHUB_SHA ?? 'local').slice(0, 7)
].join(' · ');

export default defineConfig({
  base: './',
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Study Planner · GATE and RRB',
        short_name: 'Study Planner',
        description: 'Daily study plan for GATE 2027 CS and RRB Station Master.',
        theme_color: '#0c0f10',
        background_color: '#0c0f10',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,woff}'] }
    })
  ]
});
