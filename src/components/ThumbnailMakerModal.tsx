import { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, X } from 'lucide-react';
import { type VideoProject } from '../types';
import { renderWhiteboardFrame } from '../lib/whiteboardRenderer';

type ThumbStyle = 'yellow' | 'white' | 'red';

interface ThumbnailMakerModalProps {
  open: boolean;
  project: VideoProject;
  onClose: () => void;
}

const THUMB_STYLES: Array<{
  id: ThumbStyle;
  label: string;
  headlineColor: string;
  strokeColor: string;
  badgeBg: string;
  badgeText: string;
}> = [
  {
    id: 'yellow',
    label: 'Bold Yellow',
    headlineColor: '#FDE047',
    strokeColor: '#0F172A',
    badgeBg: '#DC2626',
    badgeText: '#FFFFFF',
  },
  {
    id: 'white',
    label: 'Clean White',
    headlineColor: '#FFFFFF',
    strokeColor: '#0F172A',
    badgeBg: '#1D4ED8',
    badgeText: '#FFFFFF',
  },
  {
    id: 'red',
    label: 'Red Alert',
    headlineColor: '#FFFFFF',
    strokeColor: '#7F1D1D',
    badgeBg: '#FDE047',
    badgeText: '#0F172A',
  },
];

function drawThumbnail(
  canvas: HTMLCanvasElement,
  project: VideoProject,
  sceneIdx: number,
  headline: string,
  badge: string,
  styleId: ThumbStyle
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = 1280;
  const H = 720;
  const scene = project.scenes[sceneIdx] ?? project.scenes[0];
  const style = THUMB_STYLES.find((s) => s.id === styleId) ?? THUMB_STYLES[0];

  // Render crisp full whiteboard frame near end of chosen scene (no captions/endcard/bars)
  if (scene) {
    const sampleTime = scene.startTime + Math.max(0.1, (scene.endTime - scene.startTime) * 0.94);
    renderWhiteboardFrame(ctx, W, H, project.scenes, sampleTime, {
      ...project.settings,
      drawSpeed: 'instant',
      showCaptions: false,
      showPenCursor: false,
      showTextCue: false,
      showRetentionBar: false,
      showWaveformBadge: false,
      endCardEnabled: false,
    });
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
  }

  // Dramatic bottom gradient vignette so bold YouTube title always pops
  const grad = ctx.createLinearGradient(0, H * 0.42, 0, H);
  grad.addColorStop(0, 'rgba(9, 9, 11, 0)');
  grad.addColorStop(0.55, 'rgba(9, 9, 11, 0.56)');
  grad.addColorStop(1, 'rgba(9, 9, 11, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle crisp border pop for mobile YouTube feeds
  ctx.save();
  ctx.strokeStyle = styleId === 'red' ? '#DC2626' : styleId === 'yellow' ? '#FDE047' : '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.restore();

  // Optional corner badge (e.g. "EXPLAINED", "NEW", "WATCH THIS")
  const cleanBadge = badge.trim().toUpperCase();
  if (cleanBadge) {
    ctx.save();
    ctx.font = '800 32px "DM Sans", sans-serif';
    const bw = Math.min(460, ctx.measureText(cleanBadge).width + 48);
    const bh = 58;
    const bx = 46;
    const by = 44;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = style.badgeBg;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = style.badgeText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanBadge, bx + 24, by + bh / 2 + 1);
    ctx.restore();
  }

  // Bold 2–5 word clickable headline across lower third
  const cleanTitle = headline.trim().toUpperCase();
  if (cleanTitle) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const maxW = W - 110;
    let fontSize = 106;
    ctx.font = `900 ${fontSize}px "DM Sans", sans-serif`;
    while (ctx.measureText(cleanTitle).width > maxW && fontSize > 58) {
      fontSize -= 6;
      ctx.font = `900 ${fontSize}px "DM Sans", sans-serif`;
    }

    const words = cleanTitle.split(/\s+/);
    const lines: string[] = [];
    if (ctx.measureText(cleanTitle).width <= maxW || words.length <= 2) {
      lines.push(cleanTitle);
    } else {
      const mid = Math.ceil(words.length / 2);
      lines.push(words.slice(0, mid).join(' '));
      lines.push(words.slice(mid).join(' '));
      fontSize = Math.min(92, fontSize + 10);
      ctx.font = `900 ${fontSize}px "DM Sans", sans-serif`;
    }

    const lineH = fontSize * 1.05;
    const startY = H - 46 - (lines.length - 1) * lineH;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    lines.forEach((line, i) => {
      const y = startY + i * lineH;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 6;
      ctx.lineWidth = Math.max(12, Math.round(fontSize * 0.16));
      ctx.strokeStyle = style.strokeColor;
      ctx.strokeText(line, W / 2, y);
      ctx.shadowBlur = 0;
      ctx.fillStyle = style.headlineColor;
      ctx.fillText(line, W / 2, y);
    });
    ctx.restore();
  }
}

export function ThumbnailMakerModal({ open, project, onClose }: ThumbnailMakerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [headline, setHeadline] = useState(() => {
    const words = (project.title || 'THE REAL TRUTH').trim().split(/\s+/).slice(0, 4);
    return words.join(' ').toUpperCase();
  });
  const [badge, setBadge] = useState('EXPLAINED');
  const [styleId, setStyleId] = useState<ThumbStyle>('yellow');

  useEffect(() => {
    if (!open) return;
    const words = (project.title || 'THE REAL TRUTH').trim().split(/\s+/).slice(0, 4);
    setHeadline(words.join(' ').toUpperCase());
    setSceneIdx(0);
  }, [open, project.id, project.title]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paint = () => drawThumbnail(canvas, project, sceneIdx, headline, badge, styleId);
    paint();
    const t1 = window.setTimeout(paint, 180); // catch newly decoded uploaded scene image
    const t2 = window.setTimeout(paint, 500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [open, project, sceneIdx, headline, badge, styleId]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawThumbnail(canvas, project, sceneIdx, headline, badge, styleId);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const slug =
      project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'youtube';
    a.download = `${slug}-thumbnail-1280x720.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thumb-maker-title"
    >
      <div className="w-full max-w-4xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="h-5 w-5 text-blue-700" />
            <div>
              <h2 id="thumb-maker-title" className="text-lg font-semibold tracking-tight text-zinc-900">
                YouTube Thumbnail Maker (1280×720)
              </h2>
              <p className="text-xs text-zinc-500">
                Pick a scene, add a bold 2–5 word hook, and download a ready-to-upload PNG.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close thumbnail maker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-900 shadow-sm">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                className="block aspect-video w-full"
                aria-label="YouTube thumbnail live preview"
              />
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              Output size: 1280 × 720 px PNG (standard YouTube HD thumbnail ratio 16:9).
            </p>
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-4">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700">Scene background</label>
                <select
                  value={sceneIdx}
                  onChange={(e) => setSceneIdx(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 focus:border-blue-600 focus:outline-none"
                >
                  {project.scenes.map((s, idx) => (
                    <option key={s.id} value={idx}>
                      {String(idx + 1).padStart(2, '0')} · {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">
                  Headline (2–5 punchy words)
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  maxLength={44}
                  placeholder="WHY THIS WORKS"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700">Corner badge (optional)</label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  maxLength={22}
                  placeholder="EXPLAINED"
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-700">Color style</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {THUMB_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStyleId(st.id)}
                      className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors ${
                        styleId === st.id
                          ? 'border-blue-600 bg-blue-50/70 text-blue-900'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              <Download className="h-4 w-4" />
              Download PNG (1280×720)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
