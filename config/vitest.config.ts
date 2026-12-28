// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import path from 'path';
import { defineConfig } from 'vitest/config';

const ROOT = path.resolve(__dirname, '..');

export default defineConfig({
  resolve: {
    alias: {
      '@': path.join(ROOT, 'src'),
    },
  },
  test: {
    root: ROOT,
    environment: 'jsdom',
    include: [
      'test/**/*.{test,spec}.?(c|m)[jt]s?(x)',
      'src/**/*.{test,spec}.?(c|m)[jt]s?(x)',
    ],
    exclude: ['test/e2e/**', 'test/performance/**'],
    testTimeout: 1000 * 29,
    globals: true,
    setupFiles: ['test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'test/',
        'dist/',
        'dist-electron/',
        'build/',
        '**/*.d.ts',
        '**/*.config.*',
        '**/coverage/**',
      ],
    },
    reporters: ['default', 'junit'],
    outputFile: {
      junit: 'test-results/junit.xml',
    },
  },
});
