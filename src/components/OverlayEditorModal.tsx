import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  FlipHorizontal2,
  ImagePlus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  type BoardTheme,
  type OverlayAnimate,
  type OverlayFrame,
  type OverlayPosition,
  type OverlayTiming,
  type ProjectSettings,
  type Scene,
  type SceneOverlayImage,
} from '../types';
import { renderWhiteboardFrame } from '../lib/whiteboardRenderer';

interface OverlayEditorModalProps {
  open: boolean;
  scene: Scene;
  settings: ProjectSettings;
  overlay: SceneOverlayImage;
  onClose: () => void;
  onSave: (next: SceneOverlayImage) => void;
  onRemove: () => void;
  onReplaceFile: () => void;
}

const PRESET_POSITIONS: Array<{ id: OverlayPosition; label: string; cx: number; cy: number }> = [
  { id: 'left', label: 'Left', cx: 0.24, cy: 0.48 },
  { id: 'center', label: 'Middle', cx: 0.5, cy: 0.48 },
  { id: 'right', label: 'Right', cx: 0.76, cy: 0.48 },
  { id: 'top', label: 'Top', cx: 0.5, cy: 0.28 },
  { id: 'bottom', label: 'Bottom', cx: 0.5, cy: 0.68 },
];

const BORDER_SWATCHES = ['#18181B', '#FFFFFF', '#1D4ED8', '#DC2626', '#F59E0B', '#10B981'];

export function OverlayEditorModal({
  open,
  scene,
  settings,
  overlay,
  onClose,
  onSave,
  onRemove,
  onReplaceFile,
}: OverlayEditorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const [draft, setDraft] = useState<SceneOverlayImage>(overlay);

  useEffect(() => {
    if (open) setDraft(overlay);
  }, [open, overlay]);

  // Render live whiteboard preview with the edited overlay frozen at full reveal
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sampleScene: Scene = {
      ...scene,
      overlayImage: {
        ...draft,
        timing: 'start',
        animate: 'none',
      },
    };
    const previewTime = sampleScene.startTime + Math.max(0.5, (sampleScene.endTime - sampleScene.startTime) * 0.96);

    const draw = () => {
      renderWhiteboardFrame(ctx, canvas.width, canvas.height, [sampleScene], previewTime, {
        ...settings,
        drawSpeed: 'instant',
        showCaptions: false,
        showPenCursor: false,
        showRetentionBar: false,
        showWaveformBadge: false,
        endCardEnabled: false,
        boardTheme: settings.boardTheme as BoardTheme,
      });
    };

    draw();
    const t1 = window.setTimeout(draw, 120);
    const t2 = window.setTimeout(draw, 350);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, draft, scene, settings]);

  if (!open) return null;

  const update = (patch: Partial<SceneOverlayImage>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const applyDragPoint = (clientX: number, clientY: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.88, (clientY - rect.top) / rect.height));
    update({ customX: Number(nx.toFixed(3)), customY: Number(ny.toFixed(3)) });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyDragPoint(e.clientX, e.clientY, e.currentTarget);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    applyDragPoint(e.clientX, e.clientY, e.currentTarget);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  const handleResetStyle = () => {
    update({
      position: 'right',
      size: 'md',
      customX: undefined,
      customY: undefined,
      customScale: 1,
      rotateDeg: 0,
      flipX: false,
      borderRadius: 10,
      shadow: true,
      borderColor: undefined,
      borderWidth: undefined,
      cropZoom: 1,
      brightness: 0,
      contrast: 0,
      opacity: 1,
      frame: 'window',
      timing: 'mid',
      animate: 'pop',
    });
  };

  const currentScale =
    draft.customScale ?? (draft.size === 'sm' ? 0.72 : draft.size === 'lg' ? 1.32 : 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Edit scene overlay"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Edit Overlay — {scene.title}
            </h2>
            <p className="text-xs text-zinc-500">
              Click or drag anywhere on the board to position your{' '}
              {draft.mediaType === 'video' ? 'video clip' : 'picture / screenshot'}, then fine-tune style below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close overlay editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left: Interactive drag-to-place stage */}
          <div className="space-y-3 lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 shadow-sm">
              <canvas
                ref={canvasRef}
                width={800}
                height={450}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="block aspect-video w-full cursor-move touch-none"
                aria-label="Interactive overlay placement canvas"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] font-medium text-zinc-500">Snap:</span>
                {PRESET_POSITIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      update({
                        position: p.id,
                        customX: p.cx,
                        customY: p.cy,
                      })
                    }
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      draft.position === p.id && draft.customX === undefined
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => update({ flipX: !draft.flipX })}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                    draft.flipX
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  <FlipHorizontal2 className="h-3 w-3" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={handleResetStyle}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs">
              <span className="truncate text-zinc-600">
                {draft.mediaType === 'video'
                  ? `Video overlay: ${draft.videoFileName || 'clip'}`
                  : 'Image / screenshot overlay'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onReplaceFile}
                  className="inline-flex items-center gap-1 rounded border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  <ImagePlus className="h-3 w-3" />
                  Replace Photo / Video
                </button>
                <button
                  type="button"
                  onClick={onRemove}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </div>
          </div>

          {/* Right: Full style & timing controls */}
          <div className="space-y-4 lg:col-span-5">
            {/* Size & Rotation */}
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">Size</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {Math.round(currentScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={1.85}
                  step={0.05}
                  value={currentScale}
                  onChange={(e) => update({ customScale: Number(e.target.value) })}
                  className="studio-slider mt-1 w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">Rotate</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {draft.rotateDeg ?? 0}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={1}
                  value={draft.rotateDeg ?? 0}
                  onChange={(e) => update({ rotateDeg: Number(e.target.value) })}
                  className="studio-slider mt-1 w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">Opacity / Blend</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {Math.round((draft.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={draft.opacity ?? 1}
                  onChange={(e) => update({ opacity: Number(e.target.value) })}
                  className="studio-slider mt-1 w-full"
                />
              </div>
            </div>

            {/* Frame & Corners */}
            <div className="space-y-3 border-t border-zinc-100 pt-3">
              <div>
                <span className="block text-xs font-medium text-zinc-700">Frame style</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg bg-zinc-100 p-1">
                  {(['none', 'card', 'border', 'window'] as OverlayFrame[]).map((fr) => (
                    <button
                      key={fr}
                      type="button"
                      onClick={() => update({ frame: fr })}
                      className={`rounded-md py-1 text-[11px] font-medium capitalize transition-colors ${
                        draft.frame === fr
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {fr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium text-zinc-700">Roundness</span>
                    <span className="font-mono text-zinc-500 tabular-nums">
                      {draft.borderRadius ?? 10}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    step={2}
                    value={draft.borderRadius ?? 10}
                    onChange={(e) => update({ borderRadius: Number(e.target.value) })}
                    className="studio-slider mt-1 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium text-zinc-700">Border width</span>
                    <span className="font-mono text-zinc-500 tabular-nums">
                      {draft.borderWidth ?? (draft.frame === 'border' ? 2.5 : draft.frame === 'none' ? 0 : 1.5)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={draft.borderWidth ?? (draft.frame === 'border' ? 2.5 : draft.frame === 'none' ? 0 : 1.5)}
                    onChange={(e) => update({ borderWidth: Number(e.target.value) })}
                    className="studio-slider mt-1 w-full"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-zinc-600">Border:</span>
                  {BORDER_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => update({ borderColor: hex })}
                      className={`h-4.5 w-4.5 rounded-full border transition-transform ${
                        draft.borderColor === hex
                          ? 'scale-110 border-blue-600 ring-2 ring-blue-600/30'
                          : 'border-zinc-300'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Border color ${hex}`}
                    />
                  ))}
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-700">
                  <input
                    type="checkbox"
                    checked={draft.shadow !== false}
                    onChange={(e) => update({ shadow: e.target.checked })}
                    className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                  />
                  Shadow
                </label>
              </div>
            </div>

            {/* Crop Zoom & Tone */}
            <div className="space-y-2.5 border-t border-zinc-100 pt-3">
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-zinc-700">Crop zoom</span>
                  <span className="font-mono text-zinc-500 tabular-nums">
                    {(draft.cropZoom ?? 1).toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.05}
                  value={draft.cropZoom ?? 1}
                  onChange={(e) => update({ cropZoom: Number(e.target.value) })}
                  className="studio-slider mt-1 w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium text-zinc-700">Brightness</span>
                    <span className="font-mono text-zinc-500 tabular-nums">
                      {(draft.brightness ?? 0) > 0 ? `+${draft.brightness}` : draft.brightness ?? 0}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-35}
                    max={40}
                    step={2}
                    value={draft.brightness ?? 0}
                    onChange={(e) => update({ brightness: Number(e.target.value) })}
                    className="studio-slider mt-1 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium text-zinc-700">Contrast</span>
                    <span className="font-mono text-zinc-500 tabular-nums">
                      {(draft.contrast ?? 0) > 0 ? `+${draft.contrast}` : draft.contrast ?? 0}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={50}
                    step={2}
                    value={draft.contrast ?? 0}
                    onChange={(e) => update({ contrast: Number(e.target.value) })}
                    className="studio-slider mt-1 w-full"
                  />
                </div>
              </div>
            </div>

            {/* Timing & Animation */}
            <div className="grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3">
              <div>
                <span className="block text-[11px] font-medium text-zinc-700">When it appears</span>
                <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-0.5">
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
                      onClick={() => update({ timing: tm.id })}
                      className={`rounded py-1 text-[10px] font-medium ${
                        draft.timing === tm.id
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600'
                      }`}
                    >
                      {tm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-zinc-700">Entrance</span>
                <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-0.5">
                  {(['pop', 'fade', 'none'] as OverlayAnimate[]).map((an) => (
                    <button
                      key={an}
                      type="button"
                      onClick={() => update({ animate: an })}
                      className={`rounded py-1 text-[10px] font-medium capitalize ${
                        (draft.animate ?? 'pop') === an
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600'
                      }`}
                    >
                      {an}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {draft.mediaType === 'video' && (
              <label className="flex cursor-pointer items-center justify-between border-t border-zinc-100 pt-2.5 text-xs text-zinc-700">
                <span>Loop overlay video</span>
                <input
                  type="checkbox"
                  checked={draft.videoLoop !== false}
                  onChange={(e) => update({ videoLoop: e.target.checked })}
                  className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
              </label>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="rounded-lg bg-blue-700 px-5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800"
          >
            Save Overlay
          </button>
        </div>
      </div>
    </div>
  );
}
