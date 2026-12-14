import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({command, mode}) => {
  const env = loadEnv(mode, __dirname, 'VITE_');
  const apiUrl = (process.env.VITE_API_URL ?? env.VITE_API_URL ?? '').trim();
  if (command === 'build' && mode === 'production' && !apiUrl) {
    throw new Error(
      "VITE_API_URL is not set — add it in Render's rechakra-web Environment tab before deploying."
    );
  }
  return {
    cacheDir: process.env.VITE_CACHE_DIR || 'node_modules/.vite',
    build: { chunkSizeWarningLimit: 1000 }, // the 3D scene chunk is lazy-loaded after first paint
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    // Public demo through Cloudflare quick tunnels (hostnames change on every tunnel start).
    preview: { allowedHosts: ['.trycloudflare.com'] },
    server: {
      allowedHosts: ['.trycloudflare.com'],
      // v2 dev server runs on 3001; the backend CORS list only knows port 3000, so API calls go through
      // this same-origin proxy (VITE_API_URL=/api). The backend is not modified.
      proxy: {
        '/api': { target: process.env.API_TARGET || 'http://localhost:8000', changeOrigin: true, rewrite: (p: string) => p.replace(/^\/api/, '') },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
