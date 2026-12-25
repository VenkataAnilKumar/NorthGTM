const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ipcRenderer', {
  invoke: (channel, ...args) =>
    ipcRenderer.invoke('preview-test-file', channel, args),
});
contextBridge.exposeInMainWorld('electronAPI', {
  readFileAsDataUrl: (path) =>
    ipcRenderer.invoke('preview-test-file', 'read-image', [path]),
  onPreviewGuestPressed: (callback) => {
    const listener = (_event, webContentsId) => callback(webContentsId);
    ipcRenderer.on('preview-guest-pressed', listener);
    return () => ipcRenderer.off('preview-guest-pressed', listener);
  },
});
