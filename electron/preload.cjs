// Narrow hooks for the player: receive menu-bar commands, and report what is playing.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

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
  // mpv playback: commands go to the helper process; frames and events come back.
  mpv: {
    command(command) {
      ipcRenderer.send('mpv:command', command);
    },
    onFrame(callback) {
      ipcRenderer.on('mpv:frame', (_event, width, height, pixels) => callback(width, height, pixels));
    },
    onEvent(callback) {
      ipcRenderer.on('mpv:event', (_event, event) => callback(event));
    },
  },
  // Dropped and picked files have no path in the renderer; Electron resolves the real one here.
  getPathForFile(file) {
    const filePath = webUtils.getPathForFile(file);
    if (filePath) ipcRenderer.send('file:picked', filePath);
    return filePath;
  },
  // Media files in the same folder that come after a picked file, so they can play next.
  listMediaAfter(filePath) {
    return ipcRenderer.invoke('folder:mediaAfter', filePath);
  },
});
