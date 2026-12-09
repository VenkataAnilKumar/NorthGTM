// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('electronAPI', {
  terminalCreate: (options: unknown) =>
    ipcRenderer.invoke('terminal-create', options),
  terminalInput: (id: string, data: string) =>
    ipcRenderer.send('terminal-input', { id, data }),
  terminalResize: (id: string, cols: number, rows: number) =>
    ipcRenderer.send('terminal-resize', { id, cols, rows }),
  terminalDispose: (id: string) => ipcRenderer.invoke('terminal-dispose', id),
  terminalStop: (id: string) => ipcRenderer.invoke('terminal-stop', id),
  onTerminalData: (callback: (data: unknown) => void) => {
    const listener = (_event: unknown, data: unknown) => callback(data);
    ipcRenderer.on('terminal-data', listener);
    return () => ipcRenderer.off('terminal-data', listener);
  },
  onTerminalExit: (callback: (data: unknown) => void) => {
    const listener = (_event: unknown, data: unknown) => callback(data);
    ipcRenderer.on('terminal-exit', listener);
    return () => ipcRenderer.off('terminal-exit', listener);
  },
  getLocalControlCapability: async () => 'terminal-smoke-fixture',
});
