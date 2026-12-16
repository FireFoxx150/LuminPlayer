import React, { useState, useEffect, useRef } from 'react';
import {
  MediaItem,
  SubtitleSettings,
  AudioSettings,
  VideoEffects,
  SubtitleTrack,
} from './types/media';
import { SAMPLE_MEDIA_LIBRARY } from './data/sampleMedia';
import { getNextIndex } from './services/playlistNavigation';
import { naturalCompare } from './services/naturalSort';

// Local files are object URLs. Release them when their item leaves the playlist,
// or the browser keeps the whole file in memory until the page closes.
function revokeBlobUrls(items: MediaItem[]): void {
  for (const item of items) {
    if (item.src.startsWith('blob:')) forgetLocalFile(item.src);
  }
}
import {
  KeyBindings,
  defaultKeyBindings,
  loadKeyBindings,
  saveKeyBindings,
  setBinding,
  ActionId,
} from './services/keybindings';
import { MediaPlayer } from './components/MediaPlayer';
import { EqualizerModal } from './components/EqualizerModal';
import { SubtitleManagerModal } from './components/SubtitleManagerModal';
import { VideoEffectsModal } from './components/VideoEffectsModal';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { MediaInfoModal } from './components/MediaInfoModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { parseSubtitleFile } from './services/subtitleParser';
import { createLocalFileUrl, forgetLocalFile } from './services/localFiles';
import { addRecent, loadRecent, saveRecent, type RecentFile } from './services/recentFiles';
import {
  Sliders,
  Subtitles,
  Film,
  ListMusic,
  Info,
  Keyboard,
  Upload,
  FolderOpen,
} from 'lucide-react';

const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  enabled: true,
  selectedTrackId: 'sub-en',
  fontSize: 22,
  fontFamily: 'sans',
  textColor: '#ffffff',
  backgroundColor: 'subtle',
  hasOutline: true,
  verticalPosition: 'bottom',
  delayMs: 0,
};

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  preamp: 1.0,
  bassBoost: false,
  spatialStereo: 0,
  visualizerMode: 'bars',
  visualizerTheme: 'amber',
  isEqEnabled: true,
};

const DEFAULT_VIDEO_EFFECTS: VideoEffects = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  invert: 0,
  sepia: 0,
  grayscale: 0,
  blur: 0,
  flipH: false,
  rotate: 0,
  aspectRatio: 'auto',
};

export default function App() {
  // Playlist State
  const [playlist, setPlaylist] = useState<MediaItem[]>(() => {
    try {
      const saved = localStorage.getItem('vlc_playlist');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback
    }
    return SAMPLE_MEDIA_LIBRARY;
  });

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [recent, setRecent] = useState<RecentFile[]>(loadRecent);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');

  // Subtitle, Audio & Video Settings
  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>(DEFAULT_SUBTITLE_SETTINGS);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [videoEffects, setVideoEffects] = useState<VideoEffects>(DEFAULT_VIDEO_EFFECTS);
  const [keyBindings, setKeyBindings] = useState<KeyBindings>(() => loadKeyBindings());

  useEffect(() => {
    saveKeyBindings(keyBindings);
  }, [keyBindings]);

  // Modals Visibility
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [isSubtitlesOpen, setIsSubtitlesOpen] = useState(false);
  const [isVideoEffectsOpen, setIsVideoEffectsOpen] = useState(false);
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [isMediaInfoOpen, setIsMediaInfoOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Player Playback Time & Seek Ref
  const [playerTime, setPlayerTime] = useState(0);
  const seekToRef = useRef<((time: number) => void) | null>(null);

  // Drag and Drop State
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentTrack = playlist[currentIndex] || playlist[0] || null;

  // Persist playlist changes to localStorage
  useEffect(() => {
    try {
      // Blob URLs die with the page and file paths are only allowed for the session they were
      // picked in, so local files are not saved: a reload would restore items that cannot play.
      const serializable = playlist.filter((item) => /^https?:\/\//.test(item.src));
      localStorage.setItem('vlc_playlist', JSON.stringify(serializable));
    } catch {
      // Ignore
    }
  }, [playlist]);

  // Record each track as it becomes current, so the Recent list can offer it again.
  useEffect(() => {
    if (!currentTrack) return;
    const isStream = /^https?:\/\//.test(currentTrack.src);
    const entry: RecentFile = {
      title: currentTrack.title,
      src: isStream ? currentTrack.src : '',
      isLocal: !isStream,
      playedAt: Date.now(),
    };
    setRecent((prev) => addRecent(prev, entry));
  }, [currentTrack?.id]);

  useEffect(() => {
    saveRecent(recent);
  }, [recent]);

  // Next / Previous navigation
  const handleNextTrack = () => {
    const next = getNextIndex(currentIndex, playlist.length, {
      shuffle: isShuffled,
      repeat: repeatMode,
    });
    if (next !== null) setCurrentIndex(next);
  };

  const handlePrevTrack = () => {
    if (playlist.length === 0) return;
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else {
      setCurrentIndex(playlist.length - 1);
    }
  };

  // Reorder / Playlist Actions
  const handleSelectTrack = (track: MediaItem) => {
    const idx = playlist.findIndex((t) => t.id === track.id);
    if (idx !== -1) {
      setCurrentIndex(idx);
    }
  };

  const handleOpenRecent = (entry: RecentFile) => {
    const item: MediaItem = {
      id: `recent-${Date.now()}`,
      title: entry.title,
      artist: 'Network Broadcaster',
      album: 'Recent',
      type: 'video',
      format: 'STREAM',
      src: entry.src,
      isStream: true,
      subtitleTracks: [],
    };
    setPlaylist((prev) => [...prev, item]);
    setCurrentIndex(playlist.length);
  };

  const handleAddTracks = (newTracks: MediaItem[]) => {
    setPlaylist((prev) => [...prev, ...newTracks]);
  };

  const handleRemoveTrack = (id: string) => {
    revokeBlobUrls(playlist.filter((t) => t.id === id));
    setPlaylist((prev) => {
      const filtered = prev.filter((t) => t.id !== id);
      if (filtered.length === 0) {
        return SAMPLE_MEDIA_LIBRARY;
      }
      return filtered;
    });
  };

  const handleClearPlaylist = () => {
    revokeBlobUrls(playlist);
    setPlaylist([]);
  };

  // Add Custom Subtitle Track
  const handleAddCustomTrack = (track: SubtitleTrack) => {
    if (!currentTrack) return;
    const updated = {
      ...currentTrack,
      subtitleTracks: [...currentTrack.subtitleTracks, track],
    };
    setPlaylist((prev) => prev.map((item) => (item.id === currentTrack.id ? updated : item)));
  };

  // Desktop menu bar: the main process sends a command id, which is re-dispatched as a
  // window event so each component can handle its own entries. Browsers have no bridge.
  useEffect(() => {
    const onMenu = (e: Event) => {
      switch ((e as CustomEvent<string>).detail) {
        case 'open':
          fileInputRef.current?.click();
          break;
        case 'prev':
          handlePrevTrack();
          break;
        case 'next':
          handleNextTrack();
          break;
        case 'playlist':
        case 'recent':
          setIsPlaylistOpen(true);
          break;
        case 'equalizer':
          setIsEqualizerOpen(true);
          break;
        case 'videoEffects':
          setIsVideoEffectsOpen(true);
          break;
        case 'subtitles':
          setIsSubtitlesOpen(true);
          break;
        case 'mediaInfo':
          setIsMediaInfoOpen(true);
          break;
        case 'shortcuts':
          setIsShortcutsOpen(true);
          break;
      }
    };
    window.addEventListener('lumin-menu', onMenu);
    const unsubscribe = window.luminDesktop?.onMenuCommand((id) =>
      window.dispatchEvent(new CustomEvent('lumin-menu', { detail: id })),
    );
    return () => {
      window.removeEventListener('lumin-menu', onMenu);
      unsubscribe?.();
    };
  });

  // Drag and drop handler
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDraggingOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setIsDraggingOver(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Queues the media that comes after a dropped or picked file in its folder, so Next keeps going.
  const queueFolderMedia = async (file: File) => {
    const desktop = window.luminDesktop;
    const filePath = desktop?.getPathForFile(file);
    if (!desktop || !filePath) return;
    const siblings = await desktop.listMediaAfter(filePath);
    if (siblings.length === 0) return;
    setPlaylist((prev) => {
      const known = new Set(prev.map((item) => item.src));
      const added: MediaItem[] = siblings
        .filter((siblingPath) => !known.has(siblingPath))
        .map((siblingPath) => {
          const name = siblingPath.split(/[\\/]/).pop() ?? siblingPath;
          const ext = name.split('.').pop()?.toLowerCase() || '';
          return {
            id: `folder-${siblingPath}`,
            title: name.replace(/\.[^/.]+$/, ''),
            artist: 'Local Media File',
            album: 'Folder',
            type: ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus'].includes(ext) ? 'audio' : 'video',
            format: ext.toUpperCase() || 'MEDIA',
            src: siblingPath,
            subtitleTracks: [],
          };
        });
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    dragCounterRef.current = 0;

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    const newMediaItems: MediaItem[] = [];
    const mediaFiles: File[] = [];

    Array.from(files)
      .sort((a, b) => naturalCompare(a.name, b.name))
      .forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      // Check if it's a subtitle file
      if (['srt', 'vtt', 'ass', 'ssa', 'lrc'].includes(ext)) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const content = event.target?.result as string;
          if (content && currentTrack) {
            const cues = parseSubtitleFile(content, file.name);
            const customSub: SubtitleTrack = {
              id: `dropped-${Date.now()}`,
              label: `${file.name.replace(/\.[^/.]+$/, '')} (Dropped)`,
              language: 'custom',
              cues,
              isCustom: true,
            };
            handleAddCustomTrack(customSub);
            setSubtitleSettings((prev) => ({
              ...prev,
              selectedTrackId: customSub.id,
              enabled: true,
            }));
          }
        };
        reader.readAsText(file);
      } else {
        // Media file
        mediaFiles.push(file);
        const isAudio = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus'].includes(ext);
        const objUrl = createLocalFileUrl(file);
        newMediaItems.push({
          id: `local-${Date.now()}-${Math.random()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          artist: 'Local Media',
          album: 'Imported Files',
          type: isAudio ? 'audio' : 'video',
          format: ext.toUpperCase() || 'MEDIA',
          src: objUrl,
          fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
          subtitleTracks: [],
        });
      }
    });

    if (newMediaItems.length > 0) {
      setPlaylist((prev) => [...prev, ...newMediaItems]);
      setCurrentIndex(playlist.length); // Play first newly added item
    }
    const lastMedia = mediaFiles[mediaFiles.length - 1];
    if (lastMedia) void queueFolderMedia(lastMedia);
  };

  const handleOpenFilesInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const items: MediaItem[] = Array.from(files)
      .sort((a, b) => naturalCompare(a.name, b.name))
      .map((file, idx) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isAudio = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus'].includes(ext);
      const objUrl = createLocalFileUrl(file);
      return {
        id: `file-${Date.now()}-${idx}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        artist: 'Local Media File',
        album: 'My Media',
        type: isAudio ? 'audio' : 'video',
        format: ext.toUpperCase() || 'MEDIA',
        src: objUrl,
        fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        subtitleTracks: [],
      };
    });

    setPlaylist((prev) => [...prev, ...items]);
    setCurrentIndex(playlist.length);
    const lastMedia = Array.from(files)
      .filter((file) => !/\.(srt|vtt|ass|ssa|lrc)$/i.test(file.name))
      .sort((a, b) => naturalCompare(a.name, b.name))
      .pop();
    if (lastMedia) void queueFolderMedia(lastMedia);
    e.target.value = '';
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="relative flex flex-col w-screen h-screen bg-[#07080d] text-slate-100 overflow-hidden"
    >
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleOpenFilesInput}
        multiple
        accept="video/*,audio/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.ts,.mp4,.webm,.ogg,.ogv,.mp3,.wav,.flac,.aac,.m4a,.opus,.srt,.vtt,.ass,.ssa"
        className="hidden"
      />

      {/* Top Bar (adheres strictly to Top Bar Contract: Zone 1 Wordmark, Zone 2 Nav, Zone 3 Primary Action) */}
      <header className="flex items-center justify-between gap-8 px-6 py-3 border-b border-slate-800/80 bg-[#0c0e17] shrink-0 z-40">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="text-base font-bold tracking-tight text-white">
            Lumin <span className="text-orange-400 font-normal">Player</span>
          </span>
        </div>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
          <button
            onClick={() => setIsPlaylistOpen(true)}
            className="hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <ListMusic className="w-3.5 h-3.5 text-slate-400" />
            Media Queue ({playlist.length})
          </button>
          <button
            onClick={() => setIsEqualizerOpen(true)}
            className="hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            10-Band Equalizer
          </button>
          <button
            onClick={() => setIsSubtitlesOpen(true)}
            className="hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Subtitles className="w-3.5 h-3.5 text-slate-400" />
            Subtitles & Sync
          </button>
          <button
            onClick={() => setIsShortcutsOpen(true)}
            className="hover:text-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Keyboard className="w-3.5 h-3.5 text-slate-400" />
            Media Keys & Hotkeys
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Open Media File
          </button>
        </div>
      </header>

      {/* Main Video & Audio Stage Viewport */}
      <main className="relative flex-1 w-full h-full overflow-hidden bg-black flex items-center justify-center">
        <MediaPlayer
          currentTrack={currentTrack}
          playlist={playlist}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          onOpenPlaylist={() => setIsPlaylistOpen(true)}
          onOpenEqualizer={() => setIsEqualizerOpen(true)}
          onOpenSubtitles={() => setIsSubtitlesOpen(true)}
          onOpenVideoEffects={() => setIsVideoEffectsOpen(true)}
          onOpenMediaInfo={() => setIsMediaInfoOpen(true)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          subtitleSettings={subtitleSettings}
          audioSettings={audioSettings}
          videoEffects={videoEffects}
          onUpdateSubtitleSettings={(s) => setSubtitleSettings((prev) => ({ ...prev, ...s }))}
          onCurrentTimeChange={setPlayerTime}
          seekToRef={seekToRef}
          keyBindings={keyBindings}
          onResetVideoEffects={() => setVideoEffects(DEFAULT_VIDEO_EFFECTS)}
        />
      </main>

      {/* Drag & Drop Overlay */}
      {isDraggingOver && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center pointer-events-none animate-in fade-in duration-150">
          <div className="p-8 rounded-3xl border-2 border-dashed border-orange-500 bg-orange-500/10 flex flex-col items-center gap-4 text-center max-w-md">
            <div className="w-16 h-16 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center shadow-lg">
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Drop Media or Subtitles Here</h3>
              <p className="text-xs text-slate-300 mt-1">
                Supports MP4, MKV, WebM, AVI, MOV, FLV, MP3, FLAC, WAV, AAC, and .SRT / .VTT / .ASS subtitles
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <EqualizerModal
        isOpen={isEqualizerOpen}
        onClose={() => setIsEqualizerOpen(false)}
        audioSettings={audioSettings}
        onUpdateAudioSettings={(s) => setAudioSettings((prev) => ({ ...prev, ...s }))}
      />

      <SubtitleManagerModal
        isOpen={isSubtitlesOpen}
        onClose={() => setIsSubtitlesOpen(false)}
        tracks={currentTrack?.subtitleTracks || []}
        settings={subtitleSettings}
        onUpdateSettings={(s) => setSubtitleSettings((prev) => ({ ...prev, ...s }))}
        onAddCustomTrack={handleAddCustomTrack}
        currentTime={playerTime}
        onSeek={(seconds) => seekToRef.current?.(seconds)}
      />

      <VideoEffectsModal
        isOpen={isVideoEffectsOpen}
        onClose={() => setIsVideoEffectsOpen(false)}
        effects={videoEffects}
        onUpdateEffects={(e) => setVideoEffects((prev) => ({ ...prev, ...e }))}
        onReset={() => setVideoEffects(DEFAULT_VIDEO_EFFECTS)}
      />

      <PlaylistDrawer
        isOpen={isPlaylistOpen}
        onClose={() => setIsPlaylistOpen(false)}
        playlist={playlist}
        currentTrackId={currentTrack?.id || ''}
        onSelectTrack={handleSelectTrack}
        onAddTracks={handleAddTracks}
        recent={recent}
        onOpenRecent={handleOpenRecent}
        onRemoveTrack={handleRemoveTrack}
        onReorder={(newList) => setPlaylist(newList)}
        onClear={handleClearPlaylist}
        isShuffled={isShuffled}
        onToggleShuffle={() => setIsShuffled(!isShuffled)}
        repeatMode={repeatMode}
        onCycleRepeat={() => {
          setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
        }}
      />

      <MediaInfoModal
        isOpen={isMediaInfoOpen}
        onClose={() => setIsMediaInfoOpen(false)}
        media={currentTrack}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        keyBindings={keyBindings}
        onChangeBinding={(id: ActionId, combo: string) =>
          setKeyBindings((prev) => setBinding(prev, id, combo))
        }
        onClearBinding={(id: ActionId) =>
          setKeyBindings((prev) => ({ ...prev, [id]: [] }))
        }
        onResetBindings={() => setKeyBindings(defaultKeyBindings())}
      />
    </div>
  );
}
