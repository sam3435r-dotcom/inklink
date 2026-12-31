import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MARKER_COLORS,
  type AspectRatio,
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
  getCanvasDimensions,
  getTotalDuration,
} from '../lib/audio';
import {
  disposeProjectSceneVideos,
  extractVideoElementsMap,
  loadProjectSceneVideos,
  type LoadedSceneVideoEntry,
} from '../lib/sceneVideoPool';
import { isDarkBoard, renderWhiteboardFrame } from '../lib/whiteboardRenderer';
import { HelpTip } from './HelpTip';
import { ThumbnailMakerModal } from './ThumbnailMakerModal';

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
  { id: 'notebook', label: 'Graph Notebook', swatch: '#FCFDFF' },
  { id: 'vintage', label: 'Vintage Paper', swatch: '#F1E6CE' },
  { id: 'chalkboard', label: 'Chalkboard', swatch: '#1E2A24' },
  { id: 'blueprint', label: 'Blueprint Grid', swatch: '#0F2942' },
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
  const sceneVideosRef = useRef<Map<string, LoadedSceneVideoEntry>>(new Map());
  const [thumbOpen, setThumbOpen] = useState(false);
  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
  const activeIdx = getActiveSceneIndex(project.scenes, currentTime);
  const activeScene = project.scenes[activeIdx];
  const { settings } = project;
  const aspectRatio: AspectRatio = settings.aspectRatio ?? '16:9';
  const canvasDims = getCanvasDimensions(aspectRatio, '720p');

  const sceneVideoIdsKey = project.scenes
    .map((s) => `${s.customVideo?.id ?? ''}:${s.overlayImage?.videoId ?? ''}`)
    .join('|');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loaded = await loadProjectSceneVideos(project.scenes);
      if (cancelled) {
        disposeProjectSceneVideos(loaded);
        return;
      }
      disposeProjectSceneVideos(sceneVideosRef.current);
      sceneVideosRef.current = loaded;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, sceneVideoIdsKey]);

  useEffect(() => {
    return () => {
      disposeProjectSceneVideos(sceneVideosRef.current);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Sync active scene video & overlay video elements to current playhead
    const active = project.scenes[activeIdx];
    const map = sceneVideosRef.current;
    map.forEach((entry, mediaId) => {
      const v = entry.videoEl;
      const isSceneVid = active?.customVideo?.id === mediaId;
      const isOvVid =
        active?.overlayImage?.mediaType === 'video' && active.overlayImage.videoId === mediaId;
      if (!active || (!isSceneVid && !isOvVid)) {
        if (!v.paused) v.pause();
        return;
      }
      const elapsed = Math.max(0, currentTime - active.startTime);
      const dur = Math.max(0.2, v.duration || active.customVideo?.duration || active.overlayImage?.videoDuration || 5);
      const trim = isSceneVid ? active.customVideo?.trimStart ?? 0 : 0;
      const loop = isSceneVid
        ? active.customVideo?.loop !== false
        : active.overlayImage?.videoLoop !== false;
      const target = loop ? (trim + elapsed) % dur : Math.min(dur - 0.02, trim + elapsed);
      v.loop = loop;
      v.playbackRate = playbackRate;
      v.muted = isMuted || (isSceneVid ? active.customVideo?.muted !== false : true);
      if (Math.abs(v.currentTime - target) > (isPlaying ? 0.35 : 0.08)) {
        try {
          v.currentTime = Math.max(0, target);
        } catch {
          // ignore if video not seekable yet
        }
      }
      if (isPlaying && v.paused) {
        void v.play().catch(() => {});
      } else if (!isPlaying && !v.paused) {
        v.pause();
      }
    });

    const render = () => {
      renderWhiteboardFrame(ctx, canvas.width, canvas.height, project.scenes, currentTime, settings, {
        voiceover: project.voiceover,
        clipVideoEl: clipVideoRef.current,
        clipMeta: project.videoClip,
        sceneVideos: extractVideoElementsMap(sceneVideosRef.current),
      });
    };

    render();
    // Re-render once custom Google Font finishes loading
    if ('fonts' in document) {
      void document.fonts.ready.then(render);
    }
  }, [
    project.scenes,
    project.voiceover,
    project.videoClip,
    currentTime,
    settings,
    clipVideoRef,
    activeIdx,
    isPlaying,
    isMuted,
    playbackRate,
  ]);

  const handleBoardTheme = (theme: BoardTheme) => {
    const dark = isDarkBoard(theme);
    const nextColor =
      dark &&
      (settings.markerColor === '#141414' ||
        settings.markerColor === '#1D4ED8' ||
        settings.markerColor === '#0F766E' ||
        settings.markerColor === '#B91C1C')
        ? '#F4F4F0'
        : !dark &&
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
            <div className="flex w-full items-center justify-center bg-zinc-900/5">
              <div
                className={
                  aspectRatio === '9:16'
                    ? 'relative aspect-[9/16] h-[540px] max-h-[68vh] w-auto shadow-md'
                    : aspectRatio === '1:1'
                      ? 'relative aspect-square h-[520px] max-h-[68vh] w-auto shadow-md'
                      : 'relative aspect-video w-full'
                }
              >
                <canvas
                  ref={canvasRef}
                  width={canvasDims.width}
                  height={canvasDims.height}
                  onClick={onTogglePlay}
                  className="block h-full w-full cursor-pointer bg-white"
                  aria-label="Interactive whiteboard preview canvas"
                />
              </div>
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
                    disabled={
                      !audioUrl &&
                      !musicUrl &&
                      !draftSpeechEnabled &&
                      !settings.sfxEnabled &&
                      !settings.hookOutroSting
                    }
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
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-zinc-900">Video Format</h2>
              <HelpTip
                label="Video Format"
                text="Switch framing between YouTube (16:9), Shorts/Reels/TikTok (9:16), or Square (1:1). Export matches this exact size."
              />
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1">
              {(
                [
                  { id: '16:9', label: '16:9', sub: 'YouTube' },
                  { id: '9:16', label: '9:16', sub: 'Shorts' },
                  { id: '1:1', label: '1:1', sub: 'Square' },
                ] as Array<{ id: AspectRatio; label: string; sub: string }>
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ aspectRatio: fmt.id })}
                  className={`flex flex-col items-center rounded-md px-1.5 py-1.5 text-center transition-colors ${
                    aspectRatio === fmt.id
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  <span className="font-mono text-xs font-semibold tabular-nums">{fmt.label}</span>
                  <span className="text-[10px] text-zinc-500">{fmt.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-5">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-zinc-900">Board Style</h2>
              <HelpTip
                label="Board Style"
                text="Choose the background surface for your scenes: white paper, warm cream, graph notebook, vintage paper, dark chalkboard, or technical blueprint grid."
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {BOARD_THEMES.map((theme) => {
                const active = settings.boardTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleBoardTheme(theme.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/50 font-medium text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <span
                      className="h-4 w-5 shrink-0 rounded border border-zinc-300"
                      style={{ backgroundColor: theme.swatch }}
                    />
                    <span className="truncate">{theme.label}</span>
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
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-zinc-900">Draw Pacing</h3>
              <HelpTip
                label="Draw Pacing"
                text="Voice Sync advances marker strokes as you speak and pauses during silences. Natural, Fast, and Instant draw at fixed speeds."
              />
            </div>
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
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-zinc-900">Overlays</h3>
              <HelpTip
                label="Overlays"
                text="Toggle burned-in captions, top scene cue headlines, and the animated marker pen cursor."
              />
            </div>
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
              <span className="inline-flex items-center gap-1.5">
                Story beat pop-ups
                <HelpTip
                  label="Story beat pop-ups"
                  text="Automatically animates hand-drawn icons, stat badges, and keyword callouts on the board right as you speak matching words in your caption."
                />
              </span>
              <input
                type="checkbox"
                checked={settings.showStoryBeats !== false}
                onChange={(e) => onUpdateSettings({ showStoryBeats: e.target.checked })}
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

          <div className="border-t border-zinc-200 pt-5 space-y-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-zinc-900">Channel Branding</h3>
              <HelpTip
                label="Channel Branding"
                text="Add a slim top progress bar, a live corner audio wave pulsing to your voice, a subtle channel watermark, and an animated closing end card."
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Retention progress bar</span>
              <input
                type="checkbox"
                checked={Boolean(settings.showRetentionBar)}
                onChange={(e) => onUpdateSettings({ showRetentionBar: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Live waveform badge</span>
              <input
                type="checkbox"
                checked={Boolean(settings.showWaveformBadge)}
                onChange={(e) => onUpdateSettings({ showWaveformBadge: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            <div>
              <label className="block text-xs text-zinc-500">Watermark handle</label>
              <input
                type="text"
                value={settings.watermarkText ?? ''}
                onChange={(e) => onUpdateSettings({ watermarkText: e.target.value })}
                placeholder="@YourChannel"
                maxLength={28}
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Animated end card</span>
              <input
                type="checkbox"
                checked={Boolean(settings.endCardEnabled)}
                onChange={(e) => onUpdateSettings({ endCardEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            {settings.endCardEnabled && (
              <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5">
                <input
                  type="text"
                  value={settings.endCardTitle ?? ''}
                  onChange={(e) => onUpdateSettings({ endCardTitle: e.target.value })}
                  placeholder="Thanks for watching!"
                  maxLength={36}
                  className="w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={settings.endCardSubtitle ?? ''}
                  onChange={(e) => onUpdateSettings({ endCardSubtitle: e.target.value })}
                  placeholder="Subscribe for more stories"
                  maxLength={48}
                  className="w-full rounded border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="border-t border-zinc-200 pt-5 space-y-3">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-zinc-900">Sound FX &amp; Stings</h3>
              <HelpTip
                label="Sound FX & Stings"
                text="100% copyright-free synthesized audio baked into preview and video export: marker scribbles, soft scene whooshes, story-beat pops, 3s hook riser, and outro chime."
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Auto sound effects</span>
              <input
                type="checkbox"
                checked={Boolean(settings.sfxEnabled)}
                onChange={(e) => onUpdateSettings({ sfxEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-sm text-zinc-700">
              <span>Hook &amp; outro sting</span>
              <input
                type="checkbox"
                checked={Boolean(settings.hookOutroSting)}
                onChange={(e) => onUpdateSettings({ hookOutroSting: e.target.checked })}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
            </label>
            {(settings.sfxEnabled || settings.hookOutroSting) && (
              <div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>SFX volume</span>
                  <span className="font-mono tabular-nums">
                    {Math.round((settings.sfxVolume ?? 0.35) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume ?? 0.35}
                  onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                  className="studio-slider mt-1 w-full cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="border-t border-zinc-200 pt-5">
            <button
              type="button"
              onClick={() => setThumbOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
            >
              <ImageIcon className="h-3.5 w-3.5 text-blue-700" />
              Make YouTube Thumbnail
            </button>
          </div>
        </aside>
      </div>

      <ThumbnailMakerModal
        open={thumbOpen}
        project={project}
        onClose={() => setThumbOpen(false)}
      />
    </div>
  );
}
