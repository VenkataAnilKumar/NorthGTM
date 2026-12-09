// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/// <reference types="vite/client" />

interface Window {
  // Expose in Electron preload. Optional in Web mode (no Electron).
  ipcRenderer?: import('electron').IpcRenderer;
  electronAPI?: import('electron').ElectronAPI;
}
