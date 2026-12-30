import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Trash2, Undo2, X } from 'lucide-react';
import { type BoardTheme, type DoodleElement, type SceneDoodle } from '../types';
import {
  BOARD_PALETTES,
  getEffectiveAccentColor,
  getEffectivePrimaryColor,
  isDarkBoard,
} from '../lib/whiteboardRenderer';

interface FreehandStroke {
  points: Array<{ x: number; y: number }>;
  accent: boolean;
  strokeWidth: number;
}

interface FreehandPadModalProps {
  open: boolean;
  boardTheme: BoardTheme;
  markerColor: string;
  sceneTitle: string;
  onClose: () => void;
  onSave: (doodle: SceneDoodle) => void;
}

function strokeToPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 1).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
  }
  return d;
}

export function FreehandPadModal({
  open,
  boardTheme,
  markerColor,
  sceneTitle,
  onClose,
  onSave,
}: FreehandPadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<FreehandStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<FreehandStroke | null>(null);
  const [useAccent, setUseAccent] = useState(false);
  const [strokeWidth, setStrokeWidth] = useState(4);

  const palette = BOARD_PALETTES[boardTheme];
  const primaryInk = getEffectivePrimaryColor(boardTheme, markerColor);
  const accentInk = getEffectiveAccentColor(boardTheme, markerColor);

  useEffect(() => {
    if (!open) {
      setStrokes([]);
      setActiveStroke(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, 800, 450);

    // Subtle safe-area guide line above caption margin
    ctx.save();
    ctx.strokeStyle = isDarkBoard(boardTheme) ? 'rgba(255,255,255,0.14)' : 'rgba(24,24,27,0.08)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 368);
    ctx.lineTo(760, 368);
    ctx.stroke();
    ctx.restore();

    const drawStroke = (s: FreehandStroke) => {
      if (s.points.length === 0) return;
      ctx.save();
      ctx.strokeStyle = s.accent ? accentInk : primaryInk;
      ctx.lineWidth = s.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    };

    strokes.forEach(drawStroke);
    if (activeStroke) drawStroke(activeStroke);
  }, [open, strokes, activeStroke, palette.bg, primaryInk, accentInk, boardTheme]);

  if (!open) return null;

  const getPos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(800, ((e.clientX - rect.left) / rect.width) * 800)),
      y: Math.max(0, Math.min(450, ((e.clientY - rect.top) / rect.height) * 450)),
    };
  };

  const handleDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = getPos(e);
    setActiveStroke({ points: [p], accent: useAccent, strokeWidth });
  };

  const handleMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeStroke) return;
    const p = getPos(e);
    const last = activeStroke.points[activeStroke.points.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 3.5) return;
    setActiveStroke({ ...activeStroke, points: [...activeStroke.points, p] });
  };

  const handleUp = () => {
    if (!activeStroke) return;
    setStrokes((prev) => [...prev, activeStroke]);
    setActiveStroke(null);
  };

  const handleSave = () => {
    if (strokes.length === 0) return;
    const elements: DoodleElement[] = strokes.map((s) => ({
      type: 'path',
      d: strokeToPath(s.points),
      strokeWidth: s.strokeWidth,
      accent: s.accent,
      fill: 'none',
    }));
    onSave({ viewBox: '0 0 800 450', elements });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draw-pad-title"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="draw-pad-title" className="text-lg font-semibold tracking-tight text-zinc-900">
              Draw Sketch — {sceneTitle}
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              Every stroke you draw animates in order on your whiteboard preview and exported video.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close drawing pad"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div className="overflow-hidden rounded-lg border border-zinc-200">
            <canvas
              ref={canvasRef}
              width={800}
              height={450}
              onPointerDown={handleDown}
              onPointerMove={handleMove}
              onPointerUp={handleUp}
              onPointerCancel={handleUp}
              className="block aspect-video w-full cursor-crosshair touch-none"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex rounded-lg bg-zinc-100 p-1">
                <button
                  type="button"
                  onClick={() => setUseAccent(false)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                    !useAccent ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: primaryInk }}
                  />
                  Primary Ink
                </button>
                <button
                  type="button"
                  onClick={() => setUseAccent(true)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                    useAccent ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: accentInk }}
                  />
                  Accent Ink
                </button>
              </div>

              <select
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                aria-label="Marker thickness"
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-700"
              >
                <option value={2.5}>Fine (2.5px)</option>
                <option value={4}>Medium (4px)</option>
                <option value={6}>Bold (6px)</option>
              </select>

              <button
                type="button"
                onClick={() => setStrokes((s) => s.slice(0, -1))}
                disabled={strokes.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setStrokes([])}
                disabled={strokes.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={strokes.length === 0}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-40"
              >
                Save Drawing
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
