import React, { useState, useRef } from 'react';
import { MediaItem } from '../types/media';
import { ListMusic, Plus, Globe, Shuffle, Repeat, Trash2, Search, Play, ArrowUp, ArrowDown, Film, Music, Radio, Download } from 'lucide-react';
import { SAMPLE_MEDIA_LIBRARY } from '../data/sampleMedia';
import { createLocalFileUrl } from '../services/localFiles';
import { recentKey, type RecentFile } from '../services/recentFiles';

interface PlaylistDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  playlist: MediaItem[];
  currentTrackId: string;
  onSelectTrack: (track: MediaItem) => void;
  onAddTracks: (tracks: MediaItem[]) => void;
  recent: RecentFile[];
  onOpenRecent: (entry: RecentFile) => void;
  onRemoveTrack: (id: string) => void;
  onReorder: (newList: MediaItem[]) => void;
  onClear: () => void;
  isShuffled: boolean;
  onToggleShuffle: () => void;
  repeatMode: 'off' | 'all' | 'one';
  onCycleRepeat: () => void;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  isOpen,
  onClose,
  playlist,
  currentTrackId,
  onSelectTrack,
  onAddTracks,
  recent,
  onOpenRecent,
  onRemoveTrack,
  onReorder,
  onClear,
  isShuffled,
  onToggleShuffle,
  repeatMode,
  onCycleRepeat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showUrlModal, setShowUrlModal] = useState(false);
  const [streamUrl, setStreamUrl] = useState('');
  const [streamTitle, setStreamTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: MediaItem[] = Array.from(files).map((file, idx) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isAudio = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus'].includes(ext);
      const isVideo = ['mp4', 'mkv', 'webm', 'avi', 'mov', 'flv', 'wmv', 'm4v', 'ts'].includes(ext);
      const objUrl = createLocalFileUrl(file);

      return {
        id: `local-${Date.now()}-${idx}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        artist: 'Local Media File',
        album: 'My Media Library',
        type: isAudio ? 'audio' : 'video',
        format: ext.toUpperCase() || (isAudio ? 'AUDIO' : 'VIDEO'),
        src: objUrl,
        fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        subtitleTracks: [],
      };
    });

    onAddTracks(newItems);
    e.target.value = '';
  };

  const handleAddStream = (e: React.FormEvent) => {
    e.preventDefault();
    if (!streamUrl.trim()) return;

    const isHls = streamUrl.includes('.m3u8');
    const newItem: MediaItem = {
      id: `stream-${Date.now()}`,
      title: streamTitle.trim() || (isHls ? 'Live HLS Stream' : 'Network Stream'),
      artist: 'Network Broadcaster',
      album: 'Online Streams',
      type: isHls ? 'stream' : 'video',
      format: isHls ? 'HLS (.m3u8)' : 'STREAM',
      src: streamUrl.trim(),
      isStream: true,
      subtitleTracks: [],
    };

    onAddTracks([newItem]);
    onSelectTrack(newItem);
    setStreamUrl('');
    setStreamTitle('');
    setShowUrlModal(false);
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= playlist.length) return;
    const items = [...playlist];
    const [moved] = items.splice(index, 1);
    items.splice(newIdx, 0, moved);
    onReorder(items);
  };

  // Control characters (including CR and LF) would start a new playlist line, so strip them from every field.
  const m3uField = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, ' ');

  const handleExportM3U = () => {
    let m3u = '#EXTM3U\n';
    playlist.forEach((item) => {
      m3u += `#EXTINF:${Math.round(item.duration || -1)},${item.artist ? `${m3uField(item.artist)} - ` : ''}${m3uField(item.title)}\n`;
      m3u += `${m3uField(item.src)}\n`;
    });
    const blob = new Blob([m3u], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `playlist_${Date.now()}.m3u`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredPlaylist = playlist.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.artist && item.artist.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md h-full bg-[#0c0f17] border-l border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80 bg-[#121622]/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <ListMusic className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Media Playlist & Queue</h2>
              <p className="text-xs text-slate-400">{playlist.length} items in playback queue</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="p-3 border-b border-slate-800/60 bg-[#0e121d] space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFilesSelected}
              multiple
              accept="video/*,audio/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.ts,.mp4,.webm,.ogg,.ogv,.mp3,.wav,.flac,.aac,.m4a,.opus"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-1.5 px-3 bg-orange-600 hover:bg-orange-500 text-white rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Files
            </button>
            <button
              onClick={() => setShowUrlModal(true)}
              className="py-1.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700/60"
            >
              <Globe className="w-3.5 h-3.5 text-orange-400" />
              Stream URL
            </button>
            <button
              onClick={handleExportM3U}
              title="Export as M3U playlist"
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-colors border border-slate-700/60"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>

          {/* Search + Shuffle & Repeat Controls */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="Search queue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1 bg-slate-900/80 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-orange-500/60"
              />
            </div>

            <button
              onClick={onToggleShuffle}
              title={isShuffled ? 'Shuffle: On' : 'Shuffle: Off'}
              className={`p-1.5 rounded-lg border transition-colors ${
                isShuffled
                  ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:text-white'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onCycleRepeat}
              title={`Repeat: ${repeatMode}`}
              className={`p-1.5 rounded-lg border transition-colors flex items-center gap-0.5 ${
                repeatMode !== 'off'
                  ? 'bg-orange-500/20 text-orange-400 border-orange-500/40'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700/60 hover:text-white'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              {repeatMode === 'one' && <span className="text-xs font-bold">1</span>}
            </button>
          </div>
        </div>

        {/* Queue Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {recent.length > 0 && !searchQuery && (
            <div className="pb-3 space-y-1.5">
              <p className="text-xs font-semibold text-slate-400 px-1">Recent</p>
              {recent.map((entry) => (
                <div
                  key={recentKey(entry)}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl border border-slate-800/60 bg-slate-900/30 text-slate-300"
                >
                  <div className="min-w-0">
                    <p className="text-xs truncate">{entry.title}</p>
                    {entry.isLocal && <p className="text-[11px] text-slate-500">Local file: reopen with the file picker</p>}
                  </div>
                  {!entry.isLocal && (
                    <button
                      onClick={() => onOpenRecent(entry)}
                      className="text-xs text-orange-400 hover:text-orange-300 px-2 py-1 rounded hover:bg-orange-500/10 transition-colors shrink-0"
                    >
                      Open
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {filteredPlaylist.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-xs text-slate-400">No media items in queue.</p>
              <button
                onClick={() => onAddTracks(SAMPLE_MEDIA_LIBRARY)}
                className="px-3 py-1.5 text-xs text-orange-400 bg-orange-500/10 hover:bg-orange-500/20 rounded-lg border border-orange-500/30 transition-colors"
              >
                Reload Sample Media
              </button>
            </div>
          ) : (
            filteredPlaylist.map((item, index) => {
              const isCurrent = item.id === currentTrackId;
              return (
                <div
                  key={item.id}
                  className={`group flex items-center justify-between p-2 rounded-xl border transition-all ${
                    isCurrent
                      ? 'bg-orange-500/15 border-orange-500/40 text-white'
                      : 'bg-slate-900/30 border-slate-800/60 hover:border-slate-700 hover:bg-slate-800/40 text-slate-300'
                  }`}
                >
                  <div
                    className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                    onClick={() => onSelectTrack(item)}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-orange-500 text-white shadow-xs'
                          : 'bg-slate-800 text-slate-400 group-hover:text-slate-200'
                      }`}
                    >
                      {isCurrent ? (
                        <div className="flex items-center gap-0.5">
                          <span className="w-0.5 h-3 bg-white animate-pulse" />
                          <span className="w-0.5 h-2 bg-white animate-pulse" style={{ animationDelay: '0.15s' }} />
                          <span className="w-0.5 h-3.5 bg-white animate-pulse" style={{ animationDelay: '0.3s' }} />
                        </div>
                      ) : item.type === 'video' ? (
                        <Film className="w-3.5 h-3.5" />
                      ) : item.type === 'stream' ? (
                        <Radio className="w-3.5 h-3.5" />
                      ) : (
                        <Music className="w-3.5 h-3.5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium truncate">{item.title}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 truncate">
                        <span>{item.artist || 'Unknown'}</span>
                        <span>·</span>
                        <span className="font-mono">{item.format}</span>
                        {item.fileSize && (
                          <>
                            <span>·</span>
                            <span>{item.fileSize}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                    <button
                      onClick={() => moveItem(index, 'up')}
                      disabled={index === 0}
                      className="p-1 hover:text-white disabled:opacity-30 transition-colors"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => moveItem(index, 'down')}
                      disabled={index === filteredPlaylist.length - 1}
                      className="p-1 hover:text-white disabled:opacity-30 transition-colors"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onRemoveTrack(item.id)}
                      className="p-1 hover:text-rose-400 transition-colors ml-1"
                      title="Remove from queue"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800/80 bg-[#121622]/80 flex items-center justify-between">
          <button
            onClick={onClear}
            className="text-xs text-rose-400 hover:text-rose-300 transition-colors flex items-center gap-1 px-2 py-1 rounded hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Queue
          </button>
          <button
            onClick={() => onAddTracks(SAMPLE_MEDIA_LIBRARY)}
            className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-1"
          >
            Reset to Sample Media
          </button>
        </div>
      </div>

      {/* Network Stream URL Modal */}
      {showUrlModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            onSubmit={handleAddStream}
            className="w-full max-w-md bg-[#0e121d] border border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-orange-400" />
                Open Network Stream
              </h3>
              <button
                type="button"
                onClick={() => setShowUrlModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Stream or Media URL (HTTP, HTTPS, HLS .m3u8)</label>
                <input
                  type="url"
                  required
                  placeholder="https://example.com/live/stream.m3u8"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">Stream Name / Title (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. My Favorite Radio / Live Channel"
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUrlModal(false)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs text-white bg-orange-600 hover:bg-orange-500 rounded-lg font-medium"
              >
                Open & Play Stream
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
