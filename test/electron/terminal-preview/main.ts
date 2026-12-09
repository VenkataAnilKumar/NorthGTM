// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import {
  disposeAllTerminals,
  registerTerminalIpcHandlers,
} from '../../../electron/main/terminal';
app.setPath('userData', process.env.NORTHGTM_SMOKE_PROFILE!);
app.whenReady().then(() => {
  registerTerminalIpcHandlers();
  const win = new BrowserWindow({
    width: 1360,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      webviewTag: true,
      contextIsolation: true,
    },
  });
  win.loadURL(process.env.NORTHGTM_SMOKE_URL!);
});
app.on('before-quit', disposeAllTerminals);
app.on('window-all-closed', () => app.quit());
