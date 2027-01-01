import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Film,
  GripVertical,
  ImagePlus,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  type OverlayFrame,
  type OverlayPosition,
  type OverlaySize,
  type OverlayTiming,
  type Scene,
  type SceneDoodle,
  type VideoProject,
} from '../types';
import { formatTime, getTotalDuration } from '../lib/audio';
import { traceImageDataUrlToDoodle, type TraceDetail } from '../lib/imageToSketch';
import { composeSketchFromDescription } from '../lib/sketchComposer';
import {
  deleteSceneMediaBlob,
  loadSceneMediaBlob,
  makeId,
  saveSceneMediaBlob,
} from '../lib/storage';
import { captureVideoBlobPoster } from '../lib/sceneVideoPool';
import { DoodleSvg } from './DoodleSvg';
import { SketchLibraryModal } from './SketchLibraryModal';
import { FreehandPadModal } from './FreehandPadModal';
import { PhotoEditModal } from './PhotoEditModal';
import { SceneVideoModal } from './SceneVideoModal';
import { OverlayEditorModal } from './OverlayEditorModal';
import { HelpTip } from './HelpTip';

interface StoryboardViewProps {
  project: VideoProject;
  onUpdateProject: (updated: VideoProject) => void;
  onJumpToPreview: (time: number) => void;
  onGoToTimeline: () => void;
  onSaveAsTemplate: () => void;
}

const SKETCH_STYLES = [
  { id: 'minimal ink doodle', label: 'Minimal Ink' },
  { id: 'expressive stick-figure whiteboard sketch', label: 'Stick Figures' },
  { id: 'clean diagram and arrows flowchart', label: 'Diagram & Arrows' },
];

export function StoryboardView({
  project,
  onUpdateProject,
  onJumpToPreview,
  onGoToTimeline,
  onSaveAsTemplate,
}: StoryboardViewProps) {
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>({});
  const [sketchStyle, setSketchStyle] = useState(SKETCH_STYLES[0].id);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [librarySceneId, setLibrarySceneId] = useState<string | null>(null);
  const [drawSceneId, setDrawSceneId] = useState<string | null>(null);
  const [autoDraw, setAutoDraw] = useState(true);
  const [expandedDescIds, setExpandedDescIds] = useState<Record<string, boolean>>({});
  const [editPhotoSceneId, setEditPhotoSceneId] = useState<string | null>(null);
  const [editOverlaySceneId, setEditOverlaySceneId] = useState<string | null>(null);
  const [pendingVideo, setPendingVideo] = useState<{
    sceneId: string;
    blob: Blob;
    fileName: string;
    mediaId: string;
  } | null>(null);
  const uploadTargetRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sceneVideoTargetRef = useRef<string | null>(null);
  const sceneVideoInputRef = useRef<HTMLInputElement>(null);
  const overlayTargetRef = useRef<string | null>(null);
  const overlayFileInputRef = useRef<HTMLInputElement>(null);
  const autoDrawTimersRef = useRef<Record<string, number>>({});

  const drawScene = project.scenes.find((s) => s.id === drawSceneId);
  const editPhotoScene = project.scenes.find((s) => s.id === editPhotoSceneId);
  const editOverlayScene = project.scenes.find((s) => s.id === editOverlaySceneId);
  const pendingVideoScene = pendingVideo
    ? project.scenes.find((s) => s.id === pendingVideo.sceneId)
    : undefined;

  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
  const wordCount = project.scenes.reduce(
    (sum, s) => sum + s.narration.trim().split(/\s+/).filter(Boolean).length,
    0
  );

  const recomputeSequentialTimes = (scenes: Scene[]): Scene[] => {
    let cursor = 0;
    return scenes.map((s) => {
      const dur = Math.max(2, Math.round((s.endTime - s.startTime) * 10) / 10);
      const startTime = Math.round(cursor * 10) / 10;
      const endTime = Math.round((cursor + dur) * 10) / 10;
      cursor = endTime;
      return { ...s, startTime, endTime };
    });
  };

  const updateScene = (sceneId: string, patch: Partial<Scene>) => {
    const next = project.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s));
    onUpdateProject({ ...project, scenes: next, updatedAt: Date.now() });
  };

  const updateSceneDuration = (sceneId: string, newDur: number) => {
    const safeDur = Math.max(1.5, Math.min(180, newDur));
    const next = project.scenes.map((s) =>
      s.id === sceneId ? { ...s, endTime: s.startTime + safeDur } : s
    );
    onUpdateProject({
      ...project,
      scenes: recomputeSequentialTimes(next),
      updatedAt: Date.now(),
    });
  };

  const moveScene = (from: number, to: number) => {
    if (to < 0 || to >= project.scenes.length || from === to) return;
    const copy = [...project.scenes];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    onUpdateProject({
      ...project,
      scenes: recomputeSequentialTimes(copy),
      updatedAt: Date.now(),
    });
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);

  const handleDragOver = (e: DragEvent, idx: number) => {
    e.preventDefault();
    if (dragOverIdx !== idx) setDragOverIdx(idx);
  };

  const handleDrop = (idx: number) => {
    if (dragIdx !== null && dragIdx !== idx) {
      moveScene(dragIdx, idx);
    }
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const addScene = () => {
    const lastEnd = project.scenes[project.scenes.length - 1]?.endTime ?? 0;
    const newScene: Scene = {
      id: makeId('scene'),
      title: `Scene ${project.scenes.length + 1}`,
      narration: '',
      sketchDescription: '',
      textCue: '',
      startTime: lastEnd,
      endTime: lastEnd + 10,
    };
    onUpdateProject({
      ...project,
      scenes: [...project.scenes, newScene],
      updatedAt: Date.now(),
    });
  };

  const deleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    const remaining = project.scenes.filter((s) => s.id !== sceneId);
    onUpdateProject({
      ...project,
      scenes: recomputeSequentialTimes(remaining),
      updatedAt: Date.now(),
    });
  };

  const drawFromDescription = (scene: Scene, overrideDesc?: string) => {
    const desc = (overrideDesc ?? scene.sketchDescription).trim();
    if (!desc && !scene.title.trim() && !scene.textCue.trim()) {
      setErrorMsg('Type a sketch description first (for example: "brain vs phone distraction" or "rocket growth chart 90%").');
      return;
    }
    setErrorMsg('');
    const doodle = composeSketchFromDescription(desc, scene.title, scene.textCue, sketchStyle);
    updateScene(scene.id, {
      doodle,
      customImageDataUrl: undefined,
      ...(overrideDesc !== undefined ? { sketchDescription: overrideDesc } : {}),
    });
  };

  const handleSketchDescriptionChange = (scene: Scene, value: string) => {
    updateScene(scene.id, { sketchDescription: value });
    // Protect uploaded photos from accidental Auto-draw overwrites
    if (!autoDraw || scene.customImageDataUrl) return;
    if (autoDrawTimersRef.current[scene.id]) {
      window.clearTimeout(autoDrawTimersRef.current[scene.id]);
    }
    autoDrawTimersRef.current[scene.id] = window.setTimeout(() => {
      if (value.trim().length >= 3) {
        const doodle = composeSketchFromDescription(value, scene.title, scene.textCue, sketchStyle);
        updateScene(scene.id, {
          sketchDescription: value,
          doodle,
          customImageDataUrl: undefined,
        });
      }
    }, 320);
  };

  const generateSketch = async (scene: Scene) => {
    if (!scene.sketchDescription.trim() && !scene.narration.trim()) {
      setErrorMsg('Add a sketch description or narration before generating a doodle.');
      return;
    }
    setErrorMsg('');
    setGeneratingIds((prev) => ({ ...prev, [scene.id]: true }));
    try {
      const res = await fetch('/api/sketch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sceneTitle: scene.title,
          sketchDescription: scene.sketchDescription,
          narration: scene.narration,
          style: sketchStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not generate sketch.');
      updateScene(scene.id, { doodle: data.doodle, customImageDataUrl: undefined });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sketch generation failed.');
    } finally {
      setGeneratingIds((prev) => {
        const copy = { ...prev };
        delete copy[scene.id];
        return copy;
      });
    }
  };

  const handleUploadImageClick = (sceneId: string) => {
    uploadTargetRef.current = sceneId;
    fileInputRef.current?.click();
  };

  const retraceUploadedImage = async (scene: Scene, detail: TraceDetail) => {
    if (!scene.customImageDataUrl) return;
    setErrorMsg('');
    setGeneratingIds((prev) => ({ ...prev, [scene.id]: true }));
    try {
      const traced = await traceImageDataUrlToDoodle(scene.customImageDataUrl, detail);
      if (traced.elements.length === 0) {
        setErrorMsg('No strong outlines found in this image. Try a higher contrast photo or Detailed mode.');
        updateScene(scene.id, { customImageTraceDetail: detail });
        return;
      }
      updateScene(scene.id, {
        doodle: traced,
        customImageTraceDetail: detail,
      });
    } catch {
      setErrorMsg('Could not trace outlines from this image.');
    } finally {
      setGeneratingIds((prev) => {
        const copy = { ...prev };
        delete copy[scene.id];
        return copy;
      });
    }
  };

  const handleImageSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setErrorMsg('Please choose a sketch image under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setErrorMsg('');
      setGeneratingIds((prev) => ({ ...prev, [targetId]: true }));
      try {
        const traced = await traceImageDataUrlToDoodle(dataUrl, 'detailed');
        updateScene(targetId, {
          customImageDataUrl: dataUrl,
          customImageTraceDetail: 'detailed',
          customImageBlend: false,
          ...(traced.elements.length > 0 ? { doodle: traced } : {}),
        });
      } catch {
        updateScene(targetId, {
          customImageDataUrl: dataUrl,
          customImageTraceDetail: 'detailed',
          customImageBlend: false,
        });
      } finally {
        setExpandedDescIds((prev) => {
          const copy = { ...prev };
          delete copy[targetId];
          return copy;
        });
        setGeneratingIds((prev) => {
          const copy = { ...prev };
          delete copy[targetId];
          return copy;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSceneVideoClick = (sceneId: string) => {
    sceneVideoTargetRef.current = sceneId;
    sceneVideoInputRef.current?.click();
  };

  const handleSceneVideoSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = sceneVideoTargetRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    if (file.size > 40 * 1024 * 1024) {
      setErrorMsg('Please choose a video clip under 40 MB.');
      return;
    }
    setErrorMsg('');
    setPendingVideo({
      sceneId: targetId,
      blob: file,
      fileName: file.name,
      mediaId: makeId('svid'),
    });
  };

  const handleReopenSceneVideoPicker = async (scene: Scene) => {
    if (!scene.customVideo) return;
    const blob = await loadSceneMediaBlob(scene.customVideo.id);
    if (!blob) {
      setErrorMsg('Saved video file was not found in browser storage. Please upload it again.');
      return;
    }
    setPendingVideo({
      sceneId: scene.id,
      blob,
      fileName: scene.customVideo.fileName,
      mediaId: scene.customVideo.id,
    });
  };

  const handleUploadOverlayClick = (sceneId: string) => {
    overlayTargetRef.current = sceneId;
    overlayFileInputRef.current?.click();
  };

  const handleOverlaySelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = overlayTargetRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    const isVideo = file.type.startsWith('video/');
    if (!isVideo && file.size > 6 * 1024 * 1024) {
      setErrorMsg('Please choose an overlay screenshot or picture under 6 MB.');
      return;
    }
    if (isVideo && file.size > 40 * 1024 * 1024) {
      setErrorMsg('Please choose an overlay video under 40 MB.');
      return;
    }
    const existing = project.scenes.find((s) => s.id === targetId)?.overlayImage;
    setErrorMsg('');

    if (isVideo) {
      const poster = await captureVideoBlobPoster(file, 0.15);
      if (!poster) {
        setErrorMsg('Could not read a preview frame from this overlay video.');
        return;
      }
      if (existing?.videoId) {
        void deleteSceneMediaBlob(existing.videoId);
      }
      const videoId = makeId('ovid');
      const saved = await saveSceneMediaBlob(videoId, file);
      if (!saved) {
        setErrorMsg('Browser storage is full — could not save this overlay video. Try a smaller clip or free up space.');
        return;
      }
      updateScene(targetId, {
        overlayImage: {
          ...existing,
          dataUrl: poster.dataUrl,
          mediaType: 'video',
          videoId,
          videoFileName: file.name,
          videoDuration: poster.duration,
          videoLoop: true,
          position: existing?.position ?? 'right',
          size: existing?.size ?? 'md',
          timing: existing?.timing ?? 'mid',
          frame: existing?.frame ?? 'window',
          opacity: existing?.opacity ?? 1,
        },
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (existing?.videoId) {
        void deleteSceneMediaBlob(existing.videoId);
      }
      updateScene(targetId, {
        overlayImage: {
          ...existing,
          dataUrl: reader.result,
          mediaType: 'image',
          videoId: undefined,
          videoFileName: undefined,
          videoDuration: undefined,
          position: existing?.position ?? 'right',
          size: existing?.size ?? 'md',
          timing: existing?.timing ?? 'mid',
          frame: existing?.frame ?? 'window',
          opacity: existing?.opacity ?? 1,
        },
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleImageSelected}
        className="hidden"
      />
      <input
        ref={sceneVideoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        onChange={handleSceneVideoSelected}
        className="hidden"
      />
      <input
        ref={overlayFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
        onChange={(e) => void handleOverlaySelected(e)}
        className="hidden"
      />

      {/* Editable Project Header */}
      <div className="border-b border-zinc-200 pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={project.title}
              onChange={(e) =>
                onUpdateProject({ ...project, title: e.target.value, updatedAt: Date.now() })
              }
              aria-label="Project title"
              className="w-full rounded-md border border-transparent bg-transparent px-1 -mx-1 font-display text-2xl font-semibold tracking-tight text-zinc-900 hover:border-zinc-200 focus:border-blue-600 focus:bg-white focus:outline-none sm:text-3xl"
            />
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
              <span>{project.niche}</span>
              <span aria-hidden="true">·</span>
              <span>{project.tone}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.scenes.length} scenes</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatTime(totalSec)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              value={sketchStyle}
              onChange={(e) => setSketchStyle(e.target.value)}
              aria-label="Sketch style"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 focus:border-blue-600 focus:outline-none"
            >
              {SKETCH_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  Style: {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onSaveAsTemplate}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
            >
              <BookmarkPlus className="h-4 w-4" />
              Save Template
            </button>
            <button
              type="button"
              onClick={onGoToTimeline}
              className="whitespace-nowrap shrink-0 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
            >
              Sync Voiceover
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mt-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="ml-4 text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Scene List */}
      <div className="mt-8 space-y-6">
        {project.scenes.map((scene, idx) => {
          const duration = Math.max(0, scene.endTime - scene.startTime);
          const isGenerating = Boolean(generatingIds[scene.id]);
          const isOver = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;

          return (
            <section
              key={scene.id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragLeave={() => setDragOverIdx(null)}
              onDrop={() => handleDrop(idx)}
              onDragEnd={() => {
                setDragIdx(null);
                setDragOverIdx(null);
              }}
              className={`overflow-hidden rounded-xl border bg-white transition-colors ${
                isOver ? 'border-blue-600 ring-2 ring-blue-600/20' : 'border-zinc-200'
              }`}
            >
              {/* Scene Top Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="cursor-grab text-zinc-300 hover:text-zinc-600 active:cursor-grabbing"
                    title="Drag to reorder"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-medium text-zinc-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <input
                    type="text"
                    value={scene.title}
                    onChange={(e) => updateScene(scene.id, { title: e.target.value })}
                    aria-label={`Scene ${idx + 1} title`}
                    className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-zinc-900 hover:border-zinc-200 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <span className="font-mono tabular-nums">
                      {formatTime(scene.startTime)} – {formatTime(scene.endTime)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <label className="sr-only" htmlFor={`dur-${scene.id}`}>
                      Duration seconds
                    </label>
                    <input
                      id={`dur-${scene.id}`}
                      type="number"
                      min={1.5}
                      max={180}
                      step={0.5}
                      value={Math.round(duration * 10) / 10}
                      onChange={(e) => updateSceneDuration(scene.id, Number(e.target.value) || 5)}
                      className="w-14 rounded border border-zinc-200 px-1.5 py-0.5 text-right font-mono text-xs text-zinc-800 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                    <span>s</span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onJumpToPreview(scene.startTime)}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-blue-50 hover:text-blue-700"
                      title="Preview this scene"
                      aria-label={`Preview scene ${idx + 1}`}
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveScene(idx, idx - 1)}
                      disabled={idx === 0}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30"
                      title="Move up"
                      aria-label={`Move scene ${idx + 1} up`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveScene(idx, idx + 1)}
                      disabled={idx === project.scenes.length - 1}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30"
                      title="Move down"
                      aria-label={`Move scene ${idx + 1} down`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteScene(scene.id)}
                      disabled={project.scenes.length <= 1}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      title="Delete scene"
                      aria-label={`Delete scene ${idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Body: Left Sketch Preview, Right Script & Prompts */}
              <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <div className="relative aspect-video overflow-hidden rounded-lg border border-zinc-200 bg-white">
                    <DoodleSvg
                      doodle={scene.doodle}
                      customImageDataUrl={scene.customImageDataUrl}
                      customImageBlend={scene.customImageBlend}
                      boardTheme={project.settings.boardTheme}
                      markerColor={project.settings.markerColor}
                      alt={scene.sketchDescription || scene.title}
                    />
                    {scene.overlayImage && (
                      <div
                        className="pointer-events-none absolute z-10 overflow-hidden bg-white"
                        style={{
                          left:
                            typeof scene.overlayImage.customX === 'number'
                              ? `${scene.overlayImage.customX * 100}%`
                              : scene.overlayImage.position === 'left'
                                ? '24%'
                                : scene.overlayImage.position === 'right'
                                  ? '76%'
                                  : '50%',
                          top:
                            typeof scene.overlayImage.customY === 'number'
                              ? `${scene.overlayImage.customY * 100}%`
                              : scene.overlayImage.position === 'top'
                                ? '28%'
                                : scene.overlayImage.position === 'bottom'
                                  ? '68%'
                                  : '48%',
                          width: `${Math.min(
                            72,
                            Math.max(
                              16,
                              36 *
                                (scene.overlayImage.customScale ??
                                  (scene.overlayImage.size === 'sm'
                                    ? 0.72
                                    : scene.overlayImage.size === 'lg'
                                      ? 1.32
                                      : 1))
                            )
                          )}%`,
                          transform: `translate(-50%, -50%) rotate(${scene.overlayImage.rotateDeg ?? 0}deg)`,
                          opacity: scene.overlayImage.opacity ?? 1,
                          borderRadius: `${scene.overlayImage.borderRadius ?? 8}px`,
                          border:
                            (scene.overlayImage.borderWidth ??
                              (scene.overlayImage.frame === 'none' ? 0 : 1.5)) > 0
                              ? `${scene.overlayImage.borderWidth ?? 1.5}px solid ${
                                  scene.overlayImage.borderColor || 'rgba(24,24,27,0.22)'
                                }`
                              : 'none',
                          boxShadow:
                            scene.overlayImage.shadow === false
                              ? 'none'
                              : '0 4px 12px rgba(15,23,42,0.18)',
                        }}
                      >
                        <img
                          src={scene.overlayImage.dataUrl}
                          alt="Overlay preview"
                          className="block h-full w-full object-contain"
                          style={{
                            transform: `scale(${
                              (scene.overlayImage.flipX ? -1 : 1) *
                              (scene.overlayImage.cropZoom ?? 1)
                            }, ${scene.overlayImage.cropZoom ?? 1})`,
                            filter: `brightness(${100 + (scene.overlayImage.brightness ?? 0)}%) contrast(${100 + (scene.overlayImage.contrast ?? 0)}%)`,
                          }}
                        />
                      </div>
                    )}
                    {isGenerating && (
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-white/85 backdrop-blur-[1px]">
                        <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
                        <span className="text-xs font-medium text-zinc-700">Tracing picture into ink strokes...</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLibrarySceneId(scene.id)}
                      title="Pick a ready-made hand-drawn whiteboard sketch from the library"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-800"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      Library
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawSceneId(scene.id)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                      title="Draw your own freehand doodle with mouse or finger"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Draw
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUploadImageClick(scene.id)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                      title="Upload a photo or drawing to trace into whiteboard ink strokes"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUploadSceneVideoClick(scene.id)}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        scene.customVideo
                          ? 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                      title="Upload a video clip: sketches a chosen frame first, then blends into the playing video"
                    >
                      <Film className="h-3.5 w-3.5" />
                      {scene.customVideo ? 'Video ✓' : 'Video'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        scene.overlayImage
                          ? setEditOverlaySceneId(scene.id)
                          : handleUploadOverlayClick(scene.id)
                      }
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        scene.overlayImage
                          ? 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                      }`}
                      title="Add or edit a photo or video overlay positioned anywhere on this scene"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {scene.overlayImage ? 'Edit Overlay' : '+ Overlay'}
                    </button>
                    <button
                      type="button"
                      disabled
                      className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-400"
                      title="AI sketch generation is coming soon"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      AI · Soon
                    </button>
                  </div>

                  {scene.customImageDataUrl && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-2.5 py-2 text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="font-medium text-zinc-500">Trace:</span>
                        <HelpTip
                          label="Trace Detail"
                          text="Controls how many ink lines are extracted from your uploaded photo. Use Detailed for crisp faces/logos, or Light for simple bold outlines."
                        />
                        {(['light', 'balanced', 'detailed'] as TraceDetail[]).map((level) => {
                          const active = (scene.customImageTraceDetail ?? 'detailed') === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              disabled={isGenerating}
                              onClick={() => void retraceUploadedImage(scene, level)}
                              className={`rounded px-1.5 py-0.5 capitalize transition-colors ${
                                active
                                  ? 'bg-zinc-900 font-medium text-white'
                                  : 'bg-white text-zinc-600 hover:bg-zinc-100'
                              }`}
                            >
                              {level}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setEditPhotoSceneId(scene.id)}
                          className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-medium text-zinc-700 hover:bg-zinc-100"
                          title="Crop, rotate, adjust brightness/contrast, or clean background"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Edit
                        </button>
                        <label className="flex cursor-pointer items-center gap-1 text-zinc-600">
                          <input
                            type="checkbox"
                            checked={Boolean(scene.customImageBlend)}
                            onChange={(e) =>
                              updateScene(scene.id, { customImageBlend: e.target.checked })
                            }
                            className="h-3 w-3 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                          />
                          {scene.customVideo ? 'Blend video' : 'Blend photo'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            if (scene.customVideo?.id) {
                              void deleteSceneMediaBlob(scene.customVideo.id);
                            }
                            updateScene(scene.id, {
                              customImageDataUrl: undefined,
                              customImageBlend: false,
                              customImageTraceDetail: undefined,
                              customVideo: undefined,
                            });
                          }}
                          className="text-zinc-400 hover:text-red-600"
                          title="Keep traced drawing strokes and drop original media file"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}

                  {scene.customVideo && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/40 px-2.5 py-2 text-[11px]">
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-indigo-900">
                        <Film className="h-3 w-3 shrink-0" />
                        <span className="truncate">{scene.customVideo.fileName}</span>
                        <span className="font-mono text-[10px] text-indigo-600/80 tabular-nums">
                          @ {formatTime(scene.customVideo.frameTime)}
                        </span>
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleReopenSceneVideoPicker(scene)}
                          className="rounded bg-white px-1.5 py-0.5 font-medium text-zinc-700 hover:bg-zinc-100"
                        >
                          Pick frame
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (scene.customVideo?.id) {
                              void deleteSceneMediaBlob(scene.customVideo.id);
                            }
                            updateScene(scene.id, { customVideo: undefined });
                          }}
                          className="text-zinc-400 hover:text-red-600"
                          title="Detach video (keeps traced sketch)"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}

                  {scene.overlayImage && (
                    <div className="mt-2.5 space-y-2 rounded-lg border border-blue-200/80 bg-blue-50/40 px-2.5 py-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-medium text-blue-900">
                          <Layers className="h-3 w-3" />
                          {scene.overlayImage.mediaType === 'video'
                            ? 'Overlay Video'
                            : 'Overlay Pic / Screenshot'}
                          <HelpTip
                            label="Overlay Pic / Video"
                            text="Click Edit to drag anywhere on the board, resize, rotate, flip, crop zoom, round corners, style borders, or swap between photo and video."
                          />
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditOverlaySceneId(scene.id)}
                            className="inline-flex items-center gap-1 rounded bg-blue-700 px-2 py-0.5 font-medium text-white hover:bg-blue-800"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUploadOverlayClick(scene.id)}
                            className="rounded bg-white px-1.5 py-0.5 font-medium text-zinc-700 hover:bg-zinc-100"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (scene.overlayImage?.videoId) {
                                void deleteSceneMediaBlob(scene.overlayImage.videoId);
                              }
                              updateScene(scene.id, { overlayImage: undefined });
                            }}
                            className="text-zinc-400 hover:text-red-600"
                            title="Remove overlay"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="mr-1 text-zinc-500">Where:</span>
                        {(['left', 'right', 'top', 'bottom', 'center'] as OverlayPosition[]).map(
                          (pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() =>
                                updateScene(scene.id, {
                                  overlayImage: {
                                    ...scene.overlayImage!,
                                    position: pos,
                                    customX: undefined,
                                    customY: undefined,
                                  },
                                })
                              }
                              className={`rounded px-1.5 py-0.5 capitalize transition-colors ${
                                scene.overlayImage!.position === pos &&
                                scene.overlayImage!.customX === undefined
                                  ? 'bg-blue-700 font-medium text-white'
                                  : 'bg-white text-zinc-600 hover:bg-zinc-100'
                              }`}
                            >
                              {pos === 'center' ? 'Middle' : pos}
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-zinc-500">Size:</span>
                          {(
                            [
                              { id: 'sm', label: 'S' },
                              { id: 'md', label: 'M' },
                              { id: 'lg', label: 'L' },
                            ] as Array<{ id: OverlaySize; label: string }>
                          ).map((sz) => (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() =>
                                updateScene(scene.id, {
                                  overlayImage: {
                                    ...scene.overlayImage!,
                                    size: sz.id,
                                    customScale: undefined,
                                  },
                                })
                              }
                              className={`rounded px-1.5 py-0.5 font-mono transition-colors ${
                                scene.overlayImage!.size === sz.id &&
                                scene.overlayImage!.customScale === undefined
                                  ? 'bg-zinc-900 font-medium text-white'
                                  : 'bg-white text-zinc-600 hover:bg-zinc-100'
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-zinc-500">When:</span>
                          {(
                            [
                              { id: 'start', label: 'Start' },
                              { id: 'mid', label: 'Mid' },
                              { id: 'after-draw', label: 'After' },
                            ] as Array<{ id: OverlayTiming; label: string }>
                          ).map((tm) => (
                            <button
                              key={tm.id}
                              type="button"
                              onClick={() =>
                                updateScene(scene.id, {
                                  overlayImage: { ...scene.overlayImage!, timing: tm.id },
                                })
                              }
                              className={`rounded px-1.5 py-0.5 transition-colors ${
                                scene.overlayImage!.timing === tm.id
                                  ? 'bg-zinc-900 font-medium text-white'
                                  : 'bg-white text-zinc-600 hover:bg-zinc-100'
                              }`}
                            >
                              {tm.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-zinc-500">Frame:</span>
                          {(['card', 'border', 'window'] as OverlayFrame[]).map((fr) => (
                            <button
                              key={fr}
                              type="button"
                              onClick={() =>
                                updateScene(scene.id, {
                                  overlayImage: { ...scene.overlayImage!, frame: fr },
                                })
                              }
                              className={`rounded px-1.5 py-0.5 capitalize transition-colors ${
                                scene.overlayImage!.frame === fr
                                  ? 'bg-zinc-900 font-medium text-white'
                                  : 'bg-white text-zinc-600 hover:bg-zinc-100'
                              }`}
                            >
                              {fr}
                            </button>
                          ))}
                        </div>

                        <label className="flex items-center gap-1.5 text-zinc-500">
                          <span>Blend</span>
                          <input
                            type="range"
                            min={0.4}
                            max={1}
                            step={0.05}
                            value={scene.overlayImage!.opacity ?? 1}
                            onChange={(e) =>
                              updateScene(scene.id, {
                                overlayImage: {
                                  ...scene.overlayImage!,
                                  opacity: Number(e.target.value),
                                },
                              })
                            }
                            className="h-1.5 w-16 accent-blue-700"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                  <div>
                    <label
                      htmlFor={`narration-${scene.id}`}
                      className="mb-1 block text-xs font-medium text-zinc-500"
                    >
                      Voiceover narration
                    </label>
                    <textarea
                      id={`narration-${scene.id}`}
                      rows={3}
                      value={scene.narration}
                      onChange={(e) => updateScene(scene.id, { narration: e.target.value })}
                      placeholder="Spoken lines for this scene..."
                      className="w-full resize-y rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/10"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      {scene.customImageDataUrl && !expandedDescIds[scene.id] ? (
                        <div className="flex h-full items-end">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDescIds((prev) => ({ ...prev, [scene.id]: true }))
                            }
                            className="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 py-2 text-xs text-zinc-600 transition-colors hover:bg-zinc-100"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Lock className="h-3 w-3 text-zinc-400" />
                              <span>Sketch description locked to uploaded photo</span>
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-zinc-700">
                              Show notes
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`sketch-${scene.id}`}
                                className="text-xs font-medium text-zinc-500"
                              >
                                Sketch description
                              </label>
                              {scene.customImageDataUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedDescIds((prev) => ({ ...prev, [scene.id]: false }))
                                  }
                                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-zinc-500 hover:text-zinc-800"
                                >
                                  <ChevronDown className="h-3 w-3" />
                                  Hide
                                </button>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              {scene.customImageDataUrl ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] text-zinc-500"
                                  title="Auto-draw is paused so typing notes won't replace your uploaded photo"
                                >
                                  <Lock className="h-3 w-3 text-zinc-400" />
                                  Photo safe
                                </span>
                              ) : (
                                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-500">
                                  <input
                                    type="checkbox"
                                    checked={autoDraw}
                                    onChange={(e) => setAutoDraw(e.target.checked)}
                                    className="h-3 w-3 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                                  />
                                  Auto-draw
                                </label>
                              )}
                              <button
                                type="button"
                                onClick={() => drawFromDescription(scene)}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800 transition-colors hover:bg-blue-100"
                                title={
                                  scene.customImageDataUrl
                                    ? 'Replace the uploaded photo with a vector doodle from this description'
                                    : 'Compose a matching whiteboard vector doodle directly from your description'
                                }
                              >
                                <Wand2 className="h-3 w-3" />
                                {scene.customImageDataUrl ? 'Replace with Doodle' : 'Draw from Description'}
                              </button>
                            </div>
                          </div>
                          <textarea
                            id={`sketch-${scene.id}`}
                            rows={2}
                            value={scene.sketchDescription}
                            onChange={(e) => handleSketchDescriptionChange(scene, e.target.value)}
                            placeholder={
                              scene.customImageDataUrl
                                ? 'Optional export note / image description (won’t replace your photo)...'
                                : 'e.g., brain vs phone distraction, or day 1 -> day 17 rocket chart 90%...'
                            }
                            className="w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-800 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/10"
                          />
                        </>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`cue-${scene.id}`}
                        className="mb-1 block text-xs font-medium text-zinc-500"
                      >
                        On-screen text cue
                      </label>
                      <input
                        id={`cue-${scene.id}`}
                        type="text"
                        value={scene.textCue}
                        onChange={(e) => updateScene(scene.id, { textCue: e.target.value })}
                        placeholder="e.g., DAY 17 CLIFF"
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/10"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={addScene}
          className="inline-flex items-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-blue-600 hover:text-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Scene
        </button>
      </div>

      <SketchLibraryModal
        open={librarySceneId !== null}
        boardTheme={project.settings.boardTheme}
        markerColor={project.settings.markerColor}
        onClose={() => setLibrarySceneId(null)}
        onSelect={(doodle: SceneDoodle, desc: string) => {
          if (!librarySceneId) return;
          updateScene(librarySceneId, {
            doodle,
            sketchDescription: desc,
            customImageDataUrl: undefined,
          });
        }}
      />

      <FreehandPadModal
        open={drawSceneId !== null}
        boardTheme={project.settings.boardTheme}
        markerColor={project.settings.markerColor}
        sceneTitle={drawScene?.title || 'Scene'}
        onClose={() => setDrawSceneId(null)}
        onSave={(doodle: SceneDoodle) => {
          if (!drawSceneId) return;
          updateScene(drawSceneId, { doodle, customImageDataUrl: undefined });
        }}
      />

      {editPhotoScene?.customImageDataUrl && (
        <PhotoEditModal
          imageDataUrl={editPhotoScene.customImageDataUrl}
          sceneTitle={editPhotoScene.title}
          onCancel={() => setEditPhotoSceneId(null)}
          onSave={async (editedDataUrl) => {
            const detail: TraceDetail = editPhotoScene.customImageTraceDetail ?? 'detailed';
            const traced = await traceImageDataUrlToDoodle(editedDataUrl, detail);
            updateScene(editPhotoScene.id, {
              customImageDataUrl: editedDataUrl,
              customImageTraceDetail: detail,
              ...(traced.elements.length > 0 ? { doodle: traced } : {}),
            });
            setEditPhotoSceneId(null);
          }}
        />
      )}

      {pendingVideo && pendingVideoScene && (
        <SceneVideoModal
          open={true}
          sceneTitle={pendingVideoScene.title}
          videoBlob={pendingVideo.blob}
          fileName={pendingVideo.fileName}
          initialFrameTime={
            pendingVideoScene.customVideo?.id === pendingVideo.mediaId
              ? pendingVideoScene.customVideo.frameTime
              : 0
          }
          initialTrimStart={
            pendingVideoScene.customVideo?.id === pendingVideo.mediaId
              ? pendingVideoScene.customVideo.trimStart
              : 0
          }
          initialLoop={pendingVideoScene.customVideo?.loop ?? true}
          initialMuted={pendingVideoScene.customVideo?.muted ?? true}
          initialDetail={pendingVideoScene.customImageTraceDetail ?? 'detailed'}
          onCancel={() => setPendingVideo(null)}
          onConfirm={async ({
            frameDataUrl,
            duration,
            frameTime,
            trimStart,
            loop,
            muted,
            detail,
          }) => {
            const prevVideoId = pendingVideoScene.customVideo?.id;
            if (prevVideoId && prevVideoId !== pendingVideo.mediaId) {
              void deleteSceneMediaBlob(prevVideoId);
            }
            const saved = await saveSceneMediaBlob(pendingVideo.mediaId, pendingVideo.blob);
            if (!saved) {
              setErrorMsg('Browser storage is full — could not save this scene video. Try a smaller clip or free up space.');
              setPendingVideo(null);
              return;
            }
            const traced = await traceImageDataUrlToDoodle(frameDataUrl, detail);
            updateScene(pendingVideoScene.id, {
              customImageDataUrl: frameDataUrl,
              customImageTraceDetail: detail,
              customImageBlend: true,
              customVideo: {
                id: pendingVideo.mediaId,
                fileName: pendingVideo.fileName,
                mimeType: pendingVideo.blob.type || 'video/mp4',
                duration,
                frameTime,
                trimStart,
                loop,
                muted,
                volume: 0.7,
              },
              ...(traced.elements.length > 0 ? { doodle: traced } : {}),
            });
            setExpandedDescIds((prev) => {
              const copy = { ...prev };
              delete copy[pendingVideoScene.id];
              return copy;
            });
            setPendingVideo(null);
          }}
        />
      )}

      {editOverlayScene?.overlayImage && (
        <OverlayEditorModal
          open={true}
          scene={editOverlayScene}
          settings={project.settings}
          overlay={editOverlayScene.overlayImage}
          onClose={() => setEditOverlaySceneId(null)}
          onSave={(nextOverlay) => {
            updateScene(editOverlayScene.id, { overlayImage: nextOverlay });
            setEditOverlaySceneId(null);
          }}
          onRemove={() => {
            if (editOverlayScene.overlayImage?.videoId) {
              void deleteSceneMediaBlob(editOverlayScene.overlayImage.videoId);
            }
            updateScene(editOverlayScene.id, { overlayImage: undefined });
            setEditOverlaySceneId(null);
          }}
          onReplaceFile={() => {
            handleUploadOverlayClick(editOverlayScene.id);
          }}
        />
      )}
    </div>
  );
}
