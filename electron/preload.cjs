// Exposes one narrow hook to the player: a way to receive menu-bar commands.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luminDesktop', {
  onMenuCommand(callback) {
    const listener = (_event, id) => callback(id);
    ipcRenderer.on('menu-command', listener);
    return () => ipcRenderer.removeListener('menu-command', listener);
  },
});
