// Desktop shell: opens the built player in its own window.
const { app, BrowserWindow, Menu, ipcMain, session, shell } = require('electron');
const path = require('node:path');
const { startMpris } = require('./mpris.cjs');
const { isAllowedExternalUrl } = require('./external-url.cjs');
const { sanitizeNowPlaying } = require('./now-playing.cjs');

// Hands a link to the OS only when it is web or mail; anything else is dropped.
function openExternalSafely(url) {
  if (isAllowedExternalUrl(url)) shell.openExternal(url);
}


// Menu bar entries. Each click sends its id to the player, which opens the matching panel or runs the action.
const COMMAND = (id) => ({ click: (_item, win) => win?.webContents.send('menu-command', id) });

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Open Media File…', accelerator: 'CmdOrCtrl+O', ...COMMAND('open') },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Playback',
      submenu: [
        { label: 'Play / Pause', ...COMMAND('play') },
        { label: 'Previous Track', ...COMMAND('prev') },
        { label: 'Next Track', ...COMMAND('next') },
        { type: 'separator' },
        { label: 'Playlist & Queue', ...COMMAND('playlist') },
      ],
    },
    {
      label: 'Audio',
      submenu: [{ label: 'Equaliser & DSP Effects', ...COMMAND('equalizer') }],
    },
    {
      label: 'Video',
      submenu: [
        { label: 'Video Effects & Geometry', ...COMMAND('videoEffects') },
        // Fullscreen needs a user gesture in the page; a menu click alone does not provide one, so run it as one.
        {
          label: 'Toggle Fullscreen',
          click: (_item, win) => win?.webContents.executeJavaScript(
            "window.dispatchEvent(new CustomEvent('lumin-menu', { detail: 'fullscreen' }))",
            true,
          ),
        },
        { type: 'separator' },
        { label: 'Take Screenshot', ...COMMAND('screenshot') },
        { label: 'Screenshot Series (5 frames)', ...COMMAND('snapshotSeries') },
      ],
    },
    {
      label: 'Subtitles',
      submenu: [{ label: 'Subtitles & Sync', ...COMMAND('subtitles') }],
    },
    {
      label: 'Settings',
      submenu: [
        { label: 'Keyboard Shortcuts…', ...COMMAND('shortcuts') },
        { label: 'Media Info', ...COMMAND('mediaInfo') },
        { label: 'Playback Statistics', ...COMMAND('stats') },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 700,
    minWidth: 480,
    minHeight: 360,
    title: 'Lumin Player',
    backgroundColor: '#08090e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      // Media keys and desktop controls are not user gestures, so allow them to start playback.
      autoplayPolicy: 'no-user-gesture-required',
    },
  });

  const indexFile = path.join(app.getAppPath(), 'dist', 'index.html');
  win.loadFile(indexFile);

  // Dropping a file onto the window must not navigate the window away from the player.
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file:')) {
      event.preventDefault();
      openExternalSafely(url);
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: 'deny' };
  });
}

// Desktop requests (media keys, panel controls) reach the player as the same commands the menu sends.
function sendCommand(id) {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send('menu-command', id);
}

let mpris = null;
ipcMain.on('now-playing', (_event, info) => {
  const clean = sanitizeNowPlaying(info);
  if (clean) mpris?.update(clean);
});

app.whenReady().then(() => {
  // The player needs only fullscreen (the video element's requestFullscreen). Deny everything else:
  // camera, mic, notifications and the rest.
  const ALLOWED_PERMISSIONS = new Set(['fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  buildMenu();
  createWindow();
  startMpris({
    command: sendCommand,
    raise: () => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win) { win.show(); win.focus(); }
    },
    quit: () => app.quit(),
  }).then((service) => { mpris = service; })
    .catch((err) => console.warn('Media keys unavailable (MPRIS):', err.message));
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
