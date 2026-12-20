import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import paket from './package.json' with { type: 'json' };

// base './' supaya build bisa dibuka dari subfolder mana pun
// (GitHub Pages, itch.io, atau pratinjau artifact).
export default defineConfig({
  base: './',
  define: {
    __VERSI__: JSON.stringify(paket.version),
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          return undefined;
        },
      },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'GEMA: Penjaga Lapisan',
        short_name: 'GEMA',
        description: 'RPG monster-tamer 2D: rawat Gema, selami Lapisan, selamatkan ingatan kota.',
        lang: 'id',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#1b1020',
        theme_color: '#1b1020',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
