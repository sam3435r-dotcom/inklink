import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { FlipHorizontal2, RotateCcw, RotateCw, X } from 'lucide-react';

interface PhotoEditModalProps {
  imageDataUrl: string;
  sceneTitle: string;
  onCancel: () => void;
  onSave: (editedDataUrl: string) => Promise<void>;
}

/**
 * Renders the edited photo onto a target canvas with zoom/pan crop, rotation,
 * flip, brightness/contrast, and optional near-white background cleanup.
 */
function renderEditedPhotoToCanvas(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  opts: {
    zoom: number;
    panX: number;
    panY: number;
    rotateDeg: number;
    flipX: boolean;
    brightness: number;
    contrast: number;
    bgCleanup: number;
  }
) {
  const ctx = canvas.getContext('2d', { willReadFrequently: opts.bgCleanup > 0 });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.translate(w / 2 + opts.panX * (w * 0.4), h / 2 + opts.panY * (h * 0.4));
  ctx.rotate((opts.rotateDeg * Math.PI) / 180);
  ctx.scale((opts.flipX ? -1 : 1) * opts.zoom, opts.zoom);

  const isSideways = Math.abs(opts.rotateDeg % 180) === 90;
  const srcW = isSideways ? img.naturalHeight : img.naturalWidth;
  const srcH = isSideways ? img.naturalWidth : img.naturalHeight;
  const fitScale = Math.min(w / Math.max(1, srcW), h / Math.max(1, srcH));
  const dw = img.naturalWidth * fitScale;
  const dh = img.naturalHeight * fitScale;

  ctx.filter = `brightness(${100 + opts.brightness}%) contrast(${100 + opts.contrast}%)`;
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  // Simple white/paper background cleanup — gently snaps near-white pixels to pure #FFFFFF
  // so sketches, whiteboards, and logos trace cleanly without gray shading noise.
  if (opts.bgCleanup > 0) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const cutoff = 250 - opts.bgCleanup * 0.85; // 250 down to ~165
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum >= cutoff && sat < 36) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
}

export function PhotoEditModal({ imageDataUrl, sceneTitle, onCancel, onSave }: PhotoEditModalProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [imgLoaded, setImgLoaded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [bgCleanup, setBgCleanup] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setImgLoaded(true);
    };
    img.src = imageDataUrl;
  }, [imageDataUrl]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imgLoaded) return;
    renderEditedPhotoToCanvas(img, canvas, {
      zoom,
      panX,
      panY,
      rotateDeg,
      flipX,
      brightness,
      contrast,
      bgCleanup,
    });
  }, [imgLoaded, zoom, panX, panY, rotateDeg, flipX, brightness, contrast, bgCleanup]);

  const handleReset = () => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
    setRotateDeg(0);
    setFlipX(false);
    setBrightness(0);
    setContrast(0);
    setBgCleanup(0);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX, panY };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - start.x) / Math.max(1, rect.width * 0.4);
    const dy = (e.clientY - start.y) / Math.max(1, rect.height * 0.4);
    setPanX(Math.max(-1.2, Math.min(1.2, start.panX + dx)));
    setPanY(Math.max(-1.2, Math.min(1.2, start.panY + dy)));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleApply = async () => {
    const img = imgRef.current;
    if (!img) return;
    setSaving(true);
    try {
      const out = document.createElement('canvas');
      out.width = 960;
      out.height = 540;
      renderEditedPhotoToCanvas(img, out, {
        zoom,
        panX,
        panY,
        rotateDeg,
        flipX,
        brightness,
        contrast,
        bgCleanup,
      });
      const editedUrl = out.toDataURL('image/jpeg', 0.9);
      await onSave(editedUrl);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Edit scene photo"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Edit Picture</h2>
            <p className="text-xs text-zinc-500">
              {sceneTitle} · Drag preview to reposition crop, then save to re-trace cleanly
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close photo editor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-12">
          {/* Canvas Preview */}
          <div className="md:col-span-7">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
              <canvas
                ref={previewCanvasRef}
                width={640}
                height={360}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="block aspect-video w-full cursor-move touch-none bg-white"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotateDeg((d) => (d + 90) % 360)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Rotate 90°
                </button>
                <button
                  type="button"
                  onClick={() => setFlipX((f) => !f)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    flipX
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Flip
                </button>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-4 md:col-span-5">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-700">Zoom / Crop</span>
                <span className="font-mono text-zinc-500 tabular-nums">{zoom.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-700">Brightness</span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {brightness > 0 ? `+${brightness}` : brightness}
                </span>
              </div>
              <input
                type="range"
                min={-40}
                max={45}
                step={1}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-700">Contrast</span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {contrast > 0 ? `+${contrast}` : contrast}
                </span>
              </div>
              <input
                type="range"
                min={-35}
                max={60}
                step={1}
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-zinc-700">Clean white background</span>
                <span className="font-mono text-zinc-500 tabular-nums">{bgCleanup}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={bgCleanup}
                onChange={(e) => setBgCleanup(Number(e.target.value))}
                className="studio-slider w-full"
              />
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                Removes light gray paper shadows so whiteboard strokes trace sharper and cleaner.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !imgLoaded}
            onClick={() => void handleApply()}
            className="rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Saving & tracing...' : 'Save & Re-Trace'}
          </button>
        </div>
      </div>
    </div>
  );
}
