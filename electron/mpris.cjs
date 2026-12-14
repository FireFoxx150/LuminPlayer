// MPRIS service: lets Linux desktops route media keys and show the player in their media widgets.
// The renderer reports what is playing. Requests from the desktop are sent back as the same
// commands the Playback menu uses.
// dbus-next 0.10 calls util.isError, which Node 23 and later (including Electron's Node) removed.
const util = require('node:util');
if (typeof util.isError !== 'function') util.isError = (value) => value instanceof Error;

const dbus = require('dbus-next');

const { Interface, ACCESS_READ } = dbus.interface;
const { Variant, RequestNameReply } = dbus;

const BUS_NAME = 'org.mpris.MediaPlayer2.lumin_player';
const OBJECT_PATH = '/org/mpris/MediaPlayer2';
const TRACK_ID = '/org/mpris/MediaPlayer2/Track/1';

class RootInterface extends Interface {
  constructor(app) {
    super('org.mpris.MediaPlayer2');
    this.app = app;
  }

  Raise() {
    this.app.raise();
  }

  Quit() {
    this.app.quit();
  }

  get CanQuit() { return true; }
  get CanRaise() { return true; }
  get HasTrackList() { return false; }
  get Identity() { return 'Lumin Player'; }
  get DesktopEntry() { return 'lumin-player'; }
  get SupportedUriSchemes() { return []; }
  get SupportedMimeTypes() { return []; }
}

RootInterface.configureMembers({
  methods: {
    Raise: {},
    Quit: {},
  },
  properties: {
    CanQuit: { signature: 'b', access: ACCESS_READ },
    CanRaise: { signature: 'b', access: ACCESS_READ },
    HasTrackList: { signature: 'b', access: ACCESS_READ },
    Identity: { signature: 's', access: ACCESS_READ },
    DesktopEntry: { signature: 's', access: ACCESS_READ },
    SupportedUriSchemes: { signature: 'as', access: ACCESS_READ },
    SupportedMimeTypes: { signature: 'as', access: ACCESS_READ },
  },
});

class PlayerInterface extends Interface {
  constructor(service) {
    super('org.mpris.MediaPlayer2.Player');
    this.service = service;
    this.state = { status: 'Stopped', title: '', artist: '', duration: 0 };
  }

  // Play and Pause only send the toggle command when the state needs to change,
  // because the renderer's play command toggles.
  Play() {
    if (this.state.status !== 'Playing') this.service.command('play');
  }

  Pause() {
    if (this.state.status === 'Playing') this.service.command('play');
  }

  PlayPause() {
    this.service.command('play');
  }

  Stop() {
    if (this.state.status === 'Playing') this.service.command('play');
  }

  Next() {
    this.service.command('next');
  }

  Previous() {
    this.service.command('prev');
  }

  get PlaybackStatus() { return this.state.status; }

  get Metadata() {
    const metadata = {
      'mpris:trackid': new Variant('o', TRACK_ID),
      'xesam:title': new Variant('s', this.state.title),
      'xesam:artist': new Variant('as', this.state.artist ? [this.state.artist] : []),
    };
    if (this.state.duration > 0) {
      metadata['mpris:length'] = new Variant('x', Math.round(this.state.duration * 1e6));
    }
    return metadata;
  }

  get Rate() { return 1; }
  get MinimumRate() { return 1; }
  get MaximumRate() { return 1; }
  get Volume() { return 1; }
  get CanGoNext() { return true; }
  get CanGoPrevious() { return true; }
  get CanPlay() { return true; }
  get CanPause() { return true; }
  get CanSeek() { return false; }
  get CanControl() { return true; }
}

PlayerInterface.configureMembers({
  methods: {
    Play: {},
    Pause: {},
    PlayPause: {},
    Stop: {},
    Next: {},
    Previous: {},
  },
  properties: {
    PlaybackStatus: { signature: 's', access: ACCESS_READ },
    Metadata: { signature: 'a{sv}', access: ACCESS_READ },
    Rate: { signature: 'd', access: ACCESS_READ },
    MinimumRate: { signature: 'd', access: ACCESS_READ },
    MaximumRate: { signature: 'd', access: ACCESS_READ },
    Volume: { signature: 'd', access: ACCESS_READ },
    CanGoNext: { signature: 'b', access: ACCESS_READ },
    CanGoPrevious: { signature: 'b', access: ACCESS_READ },
    CanPlay: { signature: 'b', access: ACCESS_READ },
    CanPause: { signature: 'b', access: ACCESS_READ },
    CanSeek: { signature: 'b', access: ACCESS_READ },
    CanControl: { signature: 'b', access: ACCESS_READ },
  },
});

// Starts the service on the session bus. `app` provides command(id), raise() and quit().
// Resolves to { update(info) }, where info is { status, title, artist, duration }.
async function startMpris(app) {
  const bus = dbus.sessionBus();
  const root = new RootInterface(app);
  const player = new PlayerInterface({ command: (id) => app.command(id) });
  bus.export(OBJECT_PATH, root);
  bus.export(OBJECT_PATH, player);

  const reply = await bus.requestName(BUS_NAME, 0);
  if (reply !== RequestNameReply.PRIMARY_OWNER) {
    throw new Error(`could not own ${BUS_NAME} (reply ${reply})`);
  }

  return {
    update({ status, title = '', artist = '', duration = 0 }) {
      player.state = { status, title, artist, duration };
      try {
        Interface.emitPropertiesChanged(player, { PlaybackStatus: status, Metadata: player.Metadata });
      } catch (err) {
        console.warn('MPRIS update failed:', err.message);
      }
    },
  };
}

module.exports = { startMpris };
