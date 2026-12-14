// Narrow hooks for the player: receive menu-bar commands, and report what is playing.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luminDesktop', {
  onMenuCommand(callback) {
    const listener = (_event, id) => callback(id);
    ipcRenderer.on('menu-command', listener);
    return () => ipcRenderer.removeListener('menu-command', listener);
  },
  // Tells the desktop what is playing, so media keys and panel widgets show it.
  setNowPlaying(info) {
    ipcRenderer.send('now-playing', info);
  },
});
