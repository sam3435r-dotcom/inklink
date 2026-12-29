import { useRef, useState, type ChangeEvent } from 'react';
import { Clapperboard, FlipHorizontal2, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  type Scene,
  type VideoClipCornerStyle,
  type VideoClipLayoutMode,
  type VideoClipMeta,
  type VideoClipPipCorner,
  type VideoClipPipScale,
} from '../types';
import { formatTime } from '../lib/audio';
import { HelpTip } from './HelpTip';

interface VideoClipPanelProps {
  clipMeta?: VideoClipMeta;
  scenes: Scene[];
  totalDuration: number;
  onAttachClip: (blob: Blob, fileName: string, duration: number) => Promise<void>;
  onUpdateClip: (patch: Partial<VideoClipMeta>) => void;
  onRemoveClip: () => Promise<void>;
  onJumpToClip: (time: number) => void;
}

const LAYOUT_MODES: Array<{ id: VideoClipLayoutMode; label: string }> = [
  { id: 'pip', label: 'PiP Corner' },
  { id: 'split-left', label: 'Split Left' },
  { id: 'split-right', label: 'Split Right' },
  { id: 'cutaway', label: 'Full Cutaway' },
];

const PIP_CORNERS: Array<{ id: VideoClipPipCorner; label: string }> = [
  { id: 'tl', label: 'Top Left' },
  { id: 'tr', label: 'Top Right' },
  { id: 'bl', label: 'Bottom Left' },
  { id: 'br', label: 'Bottom Right' },
];

const PIP_SCALES: Array<{ id: VideoClipPipScale; label: string }> = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Medium' },
  { id: 'lg', label: 'Large' },
];

const PIP_CORNER_STYLES: Array<{ id: VideoClipCornerStyle; label: string }> = [
  { id: 'none', label: 'Square' },
  { id: 'md', label: 'Rounded' },
  { id: 'round', label: 'Pill' },
];

const CLIP_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function probeVideoDuration(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      URL.revokeObjectURL(url);
      if (dur > 0) resolve(Math.round(dur * 100) / 100);
      else reject(new Error('Could not read video duration.'));
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unsupported video format.'));
    };
    v.src = url;
  });
}

export function VideoClipPanel({
  clipMeta,
  scenes,
  totalDuration,
  onAttachClip,
  onUpdateClip,
  onRemoveClip,
  onJumpToClip,
}: VideoClipPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    if (file.size > 150 * 1024 * 1024) {
      setErrorMsg('Please choose a video clip under 150 MB for smooth browser playback.');
      return;
    }
    setLoading(true);
    try {
      const duration = await probeVideoDuration(file);
      await onAttachClip(file, file.name, duration);
    } catch {
      setErrorMsg('Could not read this video clip. Try an .mp4, .webm, or .mov file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncToScene = (sceneId: string) => {
    if (sceneId === '__custom__') {
      onUpdateClip({ syncMode: 'custom', sceneId: undefined });
      return;
    }
    const sc = scenes.find((s) => s.id === sceneId);
    if (!sc) return;
    onUpdateClip({
      syncMode: 'scene',
      sceneId: sc.id,
      startTime: sc.startTime,
      endTime: sc.endTime,
    });
    onJumpToClip(sc.startTime);
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Clapperboard className="h-4 w-4 text-zinc-800" />
            <h2 className="text-sm font-semibold text-zinc-900">
              External Video Clip Overlay (CapCut-Style)
            </h2>
            <HelpTip
              label="Video Clip Overlay"
              text="Place a reaction video or B-roll clip on top of the whiteboard. Choose PiP corner, Split-screen, or Full Cutaway and sync it directly to any scene."
            />
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {clipMeta
              ? `${clipMeta.fileName} · ${formatTime(clipMeta.duration)} clip · Synced ${formatTime(clipMeta.startTime)} – ${formatTime(clipMeta.endTime)}`
              : 'Clip an external .mp4, .webm, or .mov reaction/B-roll video onto the whiteboard and auto-sync it to any scene.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {loading ? 'Reading clip...' : clipMeta ? 'Replace Clip' : 'Attach Video Clip'}
          </button>
          {clipMeta && (
            <button
              type="button"
              onClick={() => void onRemoveClip()}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 hover:bg-red-50 hover:text-red-600"
              title="Remove video clip"
              aria-label="Remove video clip"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && <p className="mt-3 text-xs font-medium text-red-700">{errorMsg}</p>}

      {clipMeta && (
        <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
          {/* Layout Mode & Sync Target */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="mb-1.5 flex items-center gap-1.5">
                <span className="text-xs font-medium text-zinc-600">Layout on whiteboard</span>
                <HelpTip
                  label="Clip Layout"
                  text="PiP floats the clip in a corner, Split puts clip and board side-by-side (or stacked on 9:16), and Cutaway fills the screen."
                />
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 sm:grid-cols-4">
                {LAYOUT_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateClip({ mode: m.id })}
                    className={`whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      clipMeta.mode === m.id
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="mb-1.5 flex items-center gap-1.5">
                <label
                  htmlFor="clip-sync-scene"
                  className="text-xs font-medium text-zinc-600"
                >
                  Auto-sync to timeline
                </label>
                <HelpTip
                  label="Auto-Sync"
                  text="Lock this clip to a scene so it automatically moves and resizes when you adjust scene timing."
                />
              </div>
              <select
                id="clip-sync-scene"
                value={clipMeta.syncMode === 'scene' && clipMeta.sceneId ? clipMeta.sceneId : '__custom__'}
                onChange={(e) => handleSyncToScene(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
              >
                {scenes.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    Auto-sync to Scene {idx + 1}: {s.title} ({formatTime(s.startTime)} – {formatTime(s.endTime)})
                  </option>
                ))}
                <option value="__custom__">Custom timeline range (manual in/out)</option>
              </select>
            </div>
          </div>

          {/* PiP Corner, Size & Frame Style */}
          {clipMeta.mode === 'pip' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="mb-1 block text-xs font-medium text-zinc-600">PiP corner</span>
                <div className="flex flex-wrap gap-1">
                  {PIP_CORNERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onUpdateClip({ pipCorner: c.id })}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                        clipMeta.pipCorner === c.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-zinc-600">PiP size</span>
                <div className="flex gap-1.5">
                  {PIP_SCALES.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onUpdateClip({ pipScale: sc.id })}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                        clipMeta.pipScale === sc.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-zinc-600">Frame style</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PIP_CORNER_STYLES.map((cs) => (
                    <button
                      key={cs.id}
                      type="button"
                      onClick={() => onUpdateClip({ cornerRadius: cs.id })}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                        (clipMeta.cornerRadius ?? 'md') === cs.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      {cs.label}
                    </button>
                  ))}
                  <label className="ml-1 flex cursor-pointer items-center gap-1 text-[11px] text-zinc-600">
                    <input
                      type="checkbox"
                      checked={clipMeta.showBorder !== false}
                      onChange={(e) => onUpdateClip({ showBorder: e.target.checked })}
                      className="h-3 w-3 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                    />
                    Border
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Timing & Trim In/Out Sliders */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-600">Timeline Start</span>
                <span className="font-mono text-zinc-500 tabular-nums">{formatTime(clipMeta.startTime)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, totalDuration - 0.5)}
                step={0.1}
                value={Math.min(clipMeta.startTime, Math.max(0, totalDuration - 0.5))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateClip({
                    syncMode: 'custom',
                    sceneId: undefined,
                    startTime: val,
                    endTime: Math.max(val + 0.5, clipMeta.endTime),
                  });
                }}
                aria-label="Clip start time"
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-600">Timeline End</span>
                <span className="font-mono text-zinc-500 tabular-nums">{formatTime(clipMeta.endTime)}</span>
              </div>
              <input
                type="range"
                min={Math.min(totalDuration, clipMeta.startTime + 0.5)}
                max={Math.max(1, totalDuration)}
                step={0.1}
                value={Math.min(totalDuration, Math.max(clipMeta.startTime + 0.5, clipMeta.endTime))}
                onChange={(e) => {
                  onUpdateClip({
                    syncMode: 'custom',
                    sceneId: undefined,
                    endTime: Number(e.target.value),
                  });
                }}
                aria-label="Clip end time"
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-600">Clip Trim-In</span>
                <span className="font-mono text-zinc-500 tabular-nums">{formatTime(clipMeta.trimStart)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, (clipMeta.trimEnd ?? clipMeta.duration) - 0.4)}
                step={0.1}
                value={Math.min(clipMeta.trimStart, Math.max(0, (clipMeta.trimEnd ?? clipMeta.duration) - 0.4))}
                onChange={(e) => onUpdateClip({ trimStart: Number(e.target.value) })}
                aria-label="Clip trim-in point"
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-600">Clip Trim-Out</span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {formatTime(clipMeta.trimEnd ?? clipMeta.duration)}
                </span>
              </div>
              <input
                type="range"
                min={Math.min(clipMeta.duration, clipMeta.trimStart + 0.4)}
                max={Math.max(0.5, clipMeta.duration)}
                step={0.1}
                value={Math.min(
                  clipMeta.duration,
                  Math.max(clipMeta.trimStart + 0.4, clipMeta.trimEnd ?? clipMeta.duration)
                )}
                onChange={(e) => onUpdateClip({ trimEnd: Number(e.target.value) })}
                aria-label="Clip trim-out point"
                className="studio-slider w-full"
              />
            </div>
          </div>

          {/* Audio, Speed & Mirror Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 pt-3">
            <div className="flex flex-1 items-center gap-3 min-w-[200px] max-w-xs">
              <button
                type="button"
                onClick={() => onUpdateClip({ muted: !clipMeta.muted })}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                title={clipMeta.muted ? 'Unmute clip audio' : 'Mute clip audio'}
                aria-label={clipMeta.muted ? 'Unmute clip audio' : 'Mute clip audio'}
              >
                {clipMeta.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <div className="flex-1">
                <div className="mb-0.5 flex justify-between text-[11px]">
                  <span className="text-zinc-600">Clip audio volume</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {clipMeta.muted ? 'Muted' : `${Math.round(clipMeta.volume * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={clipMeta.volume}
                  disabled={clipMeta.muted}
                  onChange={(e) => onUpdateClip({ volume: Number(e.target.value) })}
                  aria-label="External clip volume"
                  className="studio-slider w-full disabled:opacity-40"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
              <div className="flex items-center gap-1.5">
                <span className="text-zinc-500">Speed</span>
                <select
                  value={clipMeta.playbackSpeed ?? 1}
                  onChange={(e) => onUpdateClip({ playbackSpeed: Number(e.target.value) })}
                  aria-label="Clip playback speed"
                  className="rounded-md border border-zinc-200 bg-white px-1.5 py-1 font-mono text-[11px] text-zinc-800 focus:border-blue-600 focus:outline-none"
                >
                  {CLIP_SPEEDS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}x
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => onUpdateClip({ flipX: !clipMeta.flipX })}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  clipMeta.flipX
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
                title="Mirror clip horizontally"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                Flip
              </button>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={clipMeta.loop}
                  onChange={(e) => onUpdateClip({ loop: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
                Loop
              </label>
              <button
                type="button"
                onClick={() => onJumpToClip(clipMeta.startTime)}
                className="font-medium text-blue-700 hover:text-blue-800"
              >
                Jump to clip
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
