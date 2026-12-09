// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: path.join(__dirname, 'preview'),
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.join(__dirname, '../..'),
    },
  },
  server: {
    port: 5199,
    open: false,
  },
});
