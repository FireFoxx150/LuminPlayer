import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // The desktop build loads files from disk: relative asset paths, and no service worker.
  const desktop = mode === 'electron';
  return {
    base: desktop ? './' : '/',
    plugins: [
      react(),
      tailwindcss(),
      ...(desktop ? [] : [VitePWA({
        // Precache only the app shell. Media is never precached or cached at
        // runtime, so range requests for seeking go straight to the network.
        registerType: 'autoUpdate',
        manifest: {
          name: 'Lumin Player',
          short_name: 'Lumin Player',
          description: 'Media player with 10-band equalizer, multi-format subtitles, and keyboard media keys.',
          theme_color: '#08090e',
          background_color: '#08090e',
          display: 'standalone',
          start_url: '/',
          icons: [
            {src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png'},
            {src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'},
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,png,woff2}'],
        },
      })]),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR and file watching can be disabled with DISABLE_HMR=true.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
