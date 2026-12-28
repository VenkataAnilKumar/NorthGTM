// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import electron from 'vite-plugin-electron/simple';
import pkg from '../package.json';
import { emojiData } from '../scripts/vite-emoji-data';

const ROOT = path.resolve(__dirname, '..');

// Git hash of the last commit that touched server/ — used for stale-server detection.
// Set as VITE_ env var so Vite exposes it to import.meta.env automatically.
try {
  process.env.VITE_SERVER_CODE_HASH = execSync(
    'git log -1 --format=%H -- server/'
  )
    .toString()
    .trim();
} catch {
  // git not available (CI, packaged build, etc.)
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const isServe = command === 'serve';
  const isBuild = command === 'build';
  const sourcemap = isServe || !!process.env.VSCODE_DEBUG;
  // The installed app signs in to its own local server.
  if (mode === 'installer') process.env.VITE_USE_LOCAL_PROXY = 'true';
  const env = loadEnv(mode, process.cwd(), '');
  return {
    resolve: {
      alias: {
        '@': path.join(ROOT, 'src'),
      },
    },
    optimizeDeps: {
      exclude: ['@stackframe/react'],
      force: true,
    },
    plugins: [
      react(),
      emojiData(ROOT),
      {
        name: 'northgtm-backend-shutdown',
        apply: 'serve',
        configureServer(server) {
          if (!server.httpServer) return;
          // Only an active dev server owns backend shutdown. Reading the config
          // for validation must not install a process-wide signal handler.
          const onSigint = () => {
            try {
              const backend = path.join(ROOT, 'backend');
              const pid = readFileSync(backend + '/runtime/run.pid', 'utf-8');
              process.kill(parseInt(pid), 'SIGINT');
            } catch (e) {
              console.log('no pid file');
              console.log(e);
            }
          };
          process.on('SIGINT', onSigint);
          server.httpServer?.once('close', () => {
            process.off('SIGINT', onSigint);
          });
        },
      },
      electron({
        main: {
          // Shortcut of `build.lib.entry`
          entry: 'electron/main/entry.ts',
          onstart(args) {
            if (process.env.VSCODE_DEBUG) {
              console.log(
                /* For `.vscode/.debug.script.mjs` */ '[startup] Electron App'
              );
            } else {
              args.startup();
            }
          },
          vite: {
            build: {
              sourcemap,
              minify: isBuild,
              outDir: 'dist-electron/main',
              // Electron runs it as it is, also `await` at the top of the entry.
              target: 'esnext',
              // Clean only this target when Vite writes a build, never when
              // this config is evaluated by tests or other validation tools.
              emptyOutDir: true,
              rollupOptions: {
                external: Object.keys(
                  'dependencies' in pkg ? pkg.dependencies : {}
                ),
              },
            },
          },
        },
        preload: {
          // Shortcut of `build.rollupOptions.input`.
          // Preload scripts may contain Web assets, so use the `build.rollupOptions.input` instead `build.lib.entry`.
          input: 'electron/preload/index.ts',
          vite: {
            build: {
              sourcemap: sourcemap ? 'inline' : undefined, // #332
              minify: isBuild,
              outDir: 'dist-electron/preload',
              emptyOutDir: true,
              rollupOptions: {
                external: Object.keys(
                  'dependencies' in pkg ? pkg.dependencies : {}
                ),
              },
            },
          },
        },
        // Ployfill the Electron and Node.js API for Renderer process.
        // If you want use Node.js in Renderer process, the `nodeIntegration` needs to be enabled in the Main process.
        // See 👉 https://github.com/electron-vite/vite-plugin-electron-renderer
        renderer: {},
      }),
    ],
    server: {
      open: false,
      // Thousands of Python files each, which no page is made from.
      watch: { ignored: ['**/.venv/**', '**/installer-parts/**'] },
      ...(process.env.VSCODE_DEBUG &&
        (() => {
          const url = new URL(pkg.debug.env.VITE_DEV_SERVER_URL);
          return {
            host: url.hostname,
            port: +url.port,
          };
        })()),
      proxy: env.VITE_PROXY_URL
        ? {
            '/api': {
              target: env.VITE_PROXY_URL,
              changeOrigin: true,
              ws: true,
            },
          }
        : undefined,
      clearScreen: false,
    },
  };
});
