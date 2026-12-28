// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors
// Web-only Vite config for frontend-backend separation (no Electron).
// Usage: npm run dev:web | npm run build:web

import react from '@vitejs/plugin-react';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { emojiData } from '../scripts/vite-emoji-data';

const ROOT = path.resolve(__dirname, '..');

const proxyHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
});
const proxyHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30_000,
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    resolve: {
      alias: {
        '@': path.join(ROOT, 'src'),
      },
    },
    plugins: [react(), emojiData(ROOT)],
    optimizeDeps: {
      exclude: ['@stackframe/react'],
      force: true,
    },
    build: {
      outDir: 'dist-web',
      emptyOutDir: true,
      sourcemap: true,
    },
    server: {
      port: Number(process.env.PORT) || 5173,
      open: false,
      proxy: env.VITE_PROXY_URL
        ? {
            '/api': {
              target: env.VITE_PROXY_URL,
              changeOrigin: true,
              ws: true,
              agent: env.VITE_PROXY_URL.startsWith('https')
                ? proxyHttpsAgent
                : proxyHttpAgent,
            },
          }
        : undefined,
    },
  };
});
