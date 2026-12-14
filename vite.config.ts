import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// Only the player's own files may run script or load styles. Media and artwork may load from the
// network, which the player needs for user-entered streams and its artwork fallback.
const PRODUCTION_CSP = "default-src 'self' file:; script-src 'self' file:; style-src 'self' file: 'unsafe-inline'; img-src 'self' file: blob: data: https://images.unsplash.com; media-src 'self' file: blob: http: https:; connect-src 'self' file: blob: http: https:; worker-src blob:; font-src 'self' file: data:; object-src 'none'; base-uri 'none'; frame-src 'none'";

// Added to the built index.html only. The dev server needs inline scripts and a websocket for hot reload,
// which this policy would block.
const productionCsp: Plugin = {
  name: 'lumin-production-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`),
};

// Desktop only: the build is loaded from disk by Electron, so asset paths are relative.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), productionCsp],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
});
