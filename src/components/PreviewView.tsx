import { useEffect, useRef, type RefObject } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MARKER_COLORS,
  type BoardTheme,
  type CaptionPosition,
  type CaptionStyle,
  type DrawSpeed,
  type ProjectSettings,
  type VideoProject,
} from '../types';
import {
  formatTime,
  getActiveSceneIndex,
  getTotalDuration,
} from '../lib/audio';
import { renderWhiteboardFrame } from '../lib/whiteboardRenderer';

interface PreviewViewProps {
  project: VideoProject;
  audioUrl: string | null;
  musicUrl: string | null;
  clipVideoRef: RefObject<HTMLVideoElement | null>;
  currentTime: number;
  isPlaying: boolean;
  isMuted: boolean;
  playbackRate: number;
  speechSupported: boolean;
  draftSpeechEnabled: boolean;
  onSeek: (time: number) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSetPlaybackRate: (rate: number) => void;
  onToggleDraftSpeech: (enabled: boolean) => void;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
}

const BOARD_THEMES: Array<{ id: BoardTheme; label: string; swatch: string }> = [
  { id: 'white', label: 'Clean White', swatch: '#FFFFFF' },
  { id: 'cream', label: 'Warm Cream', swatch: '#FAF6EE' },
  { id: 'chalkboard', label: 'Chalkboard', swatch: '#1E2A24' },
];

const DRAW_SPEEDS: Array<{ id: DrawSpeed; label: string }> = [
  { id: 'voice-sync', label: 'Voice Sync' },
  { id: 'natural', label: 'Natural' },
  { id: 'fast', label: 'Fast' },
  { id: 'instant', label: 'Instant' },
];

export function PreviewView({
  project,
  audioUrl,
  musicUrl,
  clipVideoRef,
  currentTime,
  isPlaying,
  isMuted,
  playbackRate,
  speechSupported,
  draftSpeechEnabled,
  onSeek,
  onTogglePlay,
  onToggleMute,
  onSetPlaybackRate,
  onToggleDraftSpeech,
  onUpdateSettings,
}: PreviewViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
  const activeIdx = getActiveSceneIndex(project.scenes, currentTime);
  const activeScene = project.scenes[activeIdx];
  const { settings } = project;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      renderWhiteboardFrame(ctx, canvas.width, canvas.height, project.scenes, currentTime, settings, {
        voiceover: project.voiceover,
        clipVideoEl: clipVideoRef.current,
        clipMeta: project.videoClip,
      });
    };

    render();
    // Re-render once custom Google Font finishes loading
    if ('fonts' in document) {
      void document.fonts.ready.then(render);
    }
  }, [project.scenes, project.voiceover, project.videoClip, currentTime, settings, clipVideoRef]);

  const handleBoardTheme = (theme: BoardTheme) => {
    const nextColor =
      theme === 'chalkboard' &&
      (settings.markerColor === '#141414' ||
        settings.markerColor === '#1D4ED8' ||
        settings.markerColor === '#0F766E')
        ? '#F4F4F0'
        : theme !== 'chalkboard' &&
            (settings.markerColor === '#F4F4F0' || settings.markerColor === '#FDE047')
          ? '#141414'
          : settings.markerColor;
    onUpdateSettings({ boardTheme: theme, markerColor: nextColor });
  };

  const jumpPrev = () => {
    if (activeIdx > 0) onSeek(project.scenes[activeIdx - 1].startTime);
    else onSeek(0);
  };

  const jumpNext = () => {
    if (activeIdx < project.scenes.length - 1) onSeek(project.scenes[activeIdx + 1].startTime);
  };

  const availableMarkers = MARKER_COLORS.filter((m) =>
    m.recommendedOn.includes(settings.boardTheme)
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Dominant 16:9 Whiteboard Stage */}
        <div className="lg:col-span-9">
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="relative aspect-video w-full">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                onClick={onTogglePlay}
                className="block h-full w-full cursor-pointer"
                aria-label="Interactive whiteboard preview canvas"
              />
            </div>

            {/* Playback & Scrubber Bar */}
            <div className="border-t border-zinc-200 bg-white px-4 py-3">
              {/* Scrubber with scene markers */}
              <div className="relative flex items-center py-1">
                <input
                  type="range"
                  min={0}
                  max={totalSec}
                  step={0.05}
                  value={Math.min(totalSec, currentTime)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Scrub video timeline"
                  className="studio-slider relative z-10 w-full cursor-pointer"
                />
                {project.scenes.slice(1).map((scene) => (
                  <span
                    key={scene.id}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-zinc-400/70"
                    style={{ left: `${(scene.startTime / Math.max(0.1, totalSec)) * 100}%` }}
                  />
                ))}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-800"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={jumpPrev}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                    title="Previous scene"
                    aria-label="Previous scene"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={jumpNext}
                    disabled={activeIdx >= project.scenes.length - 1}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-35"
                    title="Next scene"
                    aria-label="Next scene"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSeek(activeScene?.startTime ?? 0)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                    title="Replay current scene"
                    aria-label="Replay current scene"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  <span className="ml-2 font-mono text-xs text-zinc-700 tabular-nums">
                    {formatTime(currentTime)} <span className="text-zinc-400">/ {formatTime(totalSec)}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="hidden text-xs text-zinc-500 sm:inline">
                    {draftSpeechEnabled
                      ? 'Draft speech active'
                      : audioUrl && musicUrl && !project.backgroundMusic?.muted
                        ? 'Voiceover + music'
                        : audioUrl
                          ? 'Synced to voiceover'
                          : musicUrl && !project.backgroundMusic?.muted
                            ? 'Music bed active'
                            : 'Visual preview'}
                  </span>
                  <select
                    value={playbackRate}
                    onChange={(e) => onSetPlaybackRate(Number(e.target.value))}
                    aria-label="Playback speed"
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs text-zinc-700 focus:border-blue-600 focus:outline-none"
                  >
                    <option value={0.75}>0.75x</option>
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                  </select>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    disabled={!audioUrl && !musicUrl && !draftSpeechEnabled}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 disabled:opacity-35"
                    title={isMuted ? 'Unmute audio' : 'Mute audio'}
                    aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                  >
                    {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Active Scene Narration Strip */}
          {activeScene && (
            <div className="mt-5 flex flex-col gap-1 border-t border-zinc-200 pt-4">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="font-mono font-medium text-zinc-900 tabular-nums">
                  Scene {activeIdx + 1} of {project.scenes.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-zinc-700">{activeScene.title}</span>
              </div>
              <p className="mt-1 text-[15px] leading-relaxed text-zinc-700">
                {activeScene.narration || 'No narration written for this scene.'}
              </p>
            </div>
          )}

          {/* Scene Jump Strip */}
          <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
            {project.scenes.map((scene, idx) => {
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => onSeek(scene.startTime)}
                  className={`shrink-0 rounded-lg border px-3 py-2 text-left transition-colors ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                  }`}
                >
                  <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                    {String(idx + 1).padStart(2, '0')} · {formatTime(scene.startTime)}
                  </div>
                  <div className="mt-0.5 max-w-[140px] truncate text-xs font-medium">
                    {scene.title}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Board Styling Inspector */}
        <aside className="space-y-6 lg:col-span-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Board Style</h2>
            <div className="mt-3 space-y-2">
              {BOARD_THEMES.map((theme) => {
                const active = settings.boardTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleBoardTheme(theme.id)}
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/50 font-medium text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <span
                      className="h-5 w-7 shrink-0 rounded border border-zinc-300"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span className="whitespace-nowrap">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-5">
            <h3 className="text-sm font-semibold text-zinc-900">Marker Color</h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {availableMarkers.map((opt) => {
                const active = settings.markerColor.toLowerCase() === opt.hex.toLowerCase();
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ markerColor: opt.hex })}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/50 font-medium text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: opt.hex }}
                    />
                    <span className="truncate">{opt.label.split(' ')[1] || opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-5">
            <h3 className="text-sm font-semibold text-zinc-900">Draw Pacing</h3>
            <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1">
              {DRAW_SPEEDS.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onUpdateSettings({ drawSpeed: sp.id })}
                  className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    settings.drawSpeed === sp.id
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
            {settings.drawSpeed === 'voice-sync' && (
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                {project.voiceover?.peaks?.length
                  ? 'Strokes draw forward as you speak and pause naturally during silences.'
                  : 'Attach or record a voiceover on Timeline to drive strokes directly from your voice.'}
              </p>
            )}
          </div>

          <div className="border-t border-zinc-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900">Overlays</h3>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Live captions</span>
              <input
                type="checkbox"
                checked={settings.showCaptions}
                onChange={(e) => onUpdateSettings({ showCaptions: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            {settings.showCaptions && (
              <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5">
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'bar', label: 'Classic Bar' },
                      { id: 'highlight', label: 'Word Pop' },
                      { id: 'outline', label: 'YouTube Bold' },
                      { id: 'minimal', label: 'Minimal' },
                    ] as Array<{ id: CaptionStyle; label: string }>
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onUpdateSettings({ captionStyle: st.id })}
                      className={`whitespace-nowrap rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                        (settings.captionStyle ?? 'bar') === st.id
                          ? 'border-blue-600 bg-white text-blue-800 shadow-sm'
                          : 'border-transparent text-zinc-600 hover:bg-white/70'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500">
                  <span>Position</span>
                  <div className="flex gap-1">
                    {(['top', 'center', 'bottom'] as CaptionPosition[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => onUpdateSettings({ captionPosition: pos })}
                        className={`rounded px-2 py-0.5 capitalize ${
                          (settings.captionPosition ?? 'bottom') === pos
                            ? 'bg-zinc-900 text-white'
                            : 'bg-white text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>On-screen text cue</span>
              <input
                type="checkbox"
                checked={settings.showTextCue}
                onChange={(e) => onUpdateSettings({ showTextCue: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Animated pen cursor</span>
              <input
                type="checkbox"
                checked={settings.showPenCursor}
                onChange={(e) => onUpdateSettings({ showPenCursor: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            {speechSupported && (
              <label className="flex cursor-pointer items-center justify-between border-t border-zinc-100 pt-3 text-sm text-zinc-700">
                <span>Draft voiceover speech</span>
                <input
                  type="checkbox"
                  checked={draftSpeechEnabled}
                  onChange={(e) => onToggleDraftSpeech(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
