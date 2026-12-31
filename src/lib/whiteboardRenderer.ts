import {
  type BoardTheme,
  type DoodleElement,
  type DrawSpeed,
  type ProjectSettings,
  type Scene,
  type SceneDoodle,
  type VideoClipMeta,
  type VoiceoverMeta,
} from '../types';
import { getActiveSceneIndex, getTotalDuration, splitNarrationToCaption } from './audio';
import {
  drawEndCard,
  drawLiveWaveformBadge,
  drawRetentionBar,
  drawWatermark,
} from './brandOverlays';
import { TRACE_BOX, traceImageElementToDoodle, type TraceDetail } from './imageToSketch';
import { drawStoryBeatsOverlay } from './storyBeats';

export function isDarkBoard(theme: BoardTheme): boolean {
  return theme === 'chalkboard' || theme === 'blueprint';
}

export const BOARD_PALETTES: Record<
  BoardTheme,
  {
    bg: string;
    grain: string;
    defaultInk: string;
    accentInk: string;
    tintFill: string;
    mutedInk: string;
    captionBg: string;
    captionText: string;
    frameBorder: string;
  }
> = {
  white: {
    bg: '#FFFFFF',
    grain: 'rgba(15, 23, 42, 0.03)',
    defaultInk: '#141414',
    accentInk: '#1D4ED8',
    tintFill: 'rgba(29, 78, 216, 0.09)',
    mutedInk: '#64748B',
    captionBg: 'rgba(24, 24, 27, 0.88)',
    captionText: '#FFFFFF',
    frameBorder: '#E4E4E7',
  },
  cream: {
    bg: '#FAF6EE',
    grain: 'rgba(120, 96, 64, 0.045)',
    defaultInk: '#1F1B16',
    accentInk: '#B91C1C',
    tintFill: 'rgba(185, 28, 28, 0.09)',
    mutedInk: '#6B6054',
    captionBg: 'rgba(31, 27, 22, 0.90)',
    captionText: '#FAF6EE',
    frameBorder: '#E7DEC8',
  },
  chalkboard: {
    bg: '#1E2A24',
    grain: 'rgba(255, 255, 255, 0.04)',
    defaultInk: '#F4F4F0',
    accentInk: '#FDE047',
    tintFill: 'rgba(253, 224, 71, 0.14)',
    mutedInk: '#A3B3AA',
    captionBg: 'rgba(12, 18, 15, 0.86)',
    captionText: '#F4F4F0',
    frameBorder: '#2C3E35',
  },
  blueprint: {
    bg: '#0F2942',
    grain: 'rgba(125, 211, 252, 0.08)',
    defaultInk: '#F0F9FF',
    accentInk: '#38BDF8',
    tintFill: 'rgba(56, 189, 248, 0.16)',
    mutedInk: '#93C5FD',
    captionBg: 'rgba(8, 22, 36, 0.88)',
    captionText: '#F0F9FF',
    frameBorder: '#1E466E',
  },
  notebook: {
    bg: '#FCFDFF',
    grain: 'rgba(59, 130, 246, 0.08)',
    defaultInk: '#18181B',
    accentInk: '#1D4ED8',
    tintFill: 'rgba(29, 78, 216, 0.09)',
    mutedInk: '#64748B',
    captionBg: 'rgba(24, 24, 27, 0.88)',
    captionText: '#FFFFFF',
    frameBorder: '#CBD5E1',
  },
  vintage: {
    bg: '#F1E6CE',
    grain: 'rgba(120, 83, 38, 0.06)',
    defaultInk: '#261C12',
    accentInk: '#9A3412',
    tintFill: 'rgba(154, 52, 18, 0.10)',
    mutedInk: '#6E5A44',
    captionBg: 'rgba(38, 28, 18, 0.90)',
    captionText: '#F7EFE0',
    frameBorder: '#D8C6A3',
  },
};

export function getEffectiveAccentColor(theme: BoardTheme, markerColor: string): string {
  if (isDarkBoard(theme)) {
    if (markerColor.toUpperCase() === '#F4F4F0') return theme === 'blueprint' ? '#38BDF8' : '#FDE047';
    if (markerColor.toUpperCase() === '#FDE047') return '#7DD3FC';
    return markerColor;
  }
  const upper = markerColor.toUpperCase();
  if (theme === 'vintage') {
    if (upper === '#141414') return '#9A3412';
    if (upper === '#B91C1C') return '#1D4ED8';
  }
  if (upper === '#141414') return '#1D4ED8';
  if (upper === '#1D4ED8') return '#B91C1C';
  if (upper === '#B91C1C') return '#1D4ED8';
  if (upper === '#0F766E') return '#D97706';
  return '#1D4ED8';
}

export function getEffectivePrimaryColor(theme: BoardTheme, markerColor: string): string {
  if (isDarkBoard(theme)) {
    const upper = markerColor.toUpperCase();
    if (upper === '#141414' || upper === '#1D4ED8' || upper === '#0F766E') {
      return theme === 'blueprint' ? '#F0F9FF' : '#F4F4F0';
    }
    return markerColor;
  }
  const upper = markerColor.toUpperCase();
  if (upper === '#F4F4F0' || upper === '#FDE047') return theme === 'vintage' ? '#261C12' : '#141414';
  return markerColor;
}

interface SampledPrimitive {
  el: DoodleElement;
  points: Array<{ x: number; y: number }>;
  length: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
let hiddenSvg: SVGSVGElement | null = null;

function ensureHiddenSvg(): SVGSVGElement {
  if (!hiddenSvg) {
    hiddenSvg = document.createElementNS(SVG_NS, 'svg');
    hiddenSvg.setAttribute('width', '0');
    hiddenSvg.setAttribute('height', '0');
    hiddenSvg.style.position = 'absolute';
    hiddenSvg.style.left = '-9999px';
    hiddenSvg.style.pointerEvents = 'none';
    document.body.appendChild(hiddenSvg);
  }
  return hiddenSvg;
}

const geometryCache = new WeakMap<SceneDoodle, SampledPrimitive[]>();

function samplePolylinePoints(pointsStr: string): Array<{ x: number; y: number }> {
  const nums = pointsStr
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push({ x: nums[i], y: nums[i + 1] });
  }
  return pts;
}

function calcPolylineLength(pts: Array<{ x: number; y: number }>): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

function sampleElement(el: DoodleElement): SampledPrimitive {
  if (el.type === 'text') {
    return {
      el,
      points: [{ x: el.x, y: el.y }],
      length: Math.max(40, el.text.length * (el.size ?? 22) * 0.55),
    };
  }

  if (el.type === 'line') {
    const pts = [
      { x: el.x1, y: el.y1 },
      { x: el.x2, y: el.y2 },
    ];
    return { el, points: pts, length: Math.max(10, calcPolylineLength(pts)) };
  }

  if (el.type === 'polyline') {
    const pts = samplePolylinePoints(el.points);
    return { el, points: pts, length: Math.max(10, calcPolylineLength(pts)) };
  }

  if (el.type === 'circle') {
    const steps = 40;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      pts.push({ x: el.cx + Math.cos(a) * el.r, y: el.cy + Math.sin(a) * el.r });
    }
    return { el, points: pts, length: Math.max(20, 2 * Math.PI * el.r) };
  }

  if (el.type === 'ellipse') {
    const steps = 44;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      pts.push({ x: el.cx + Math.cos(a) * el.rx, y: el.cy + Math.sin(a) * el.ry });
    }
    return { el, points: pts, length: Math.max(20, calcPolylineLength(pts)) };
  }

  if (el.type === 'rect') {
    const r = Math.min(el.rx ?? 0, el.width / 2, el.height / 2);
    const pts: Array<{ x: number; y: number }> = [];
    const { x, y, width: w, height: h } = el;
    pts.push({ x: x + r, y });
    pts.push({ x: x + w - r, y });
    if (r > 0) pts.push({ x: x + w, y: y + r });
    pts.push({ x: x + w, y: y + h - r });
    if (r > 0) pts.push({ x: x + w - r, y: y + h });
    pts.push({ x: x + r, y: y + h });
    if (r > 0) pts.push({ x, y: y + h - r });
    pts.push({ x, y: y + r });
    pts.push({ x: x + r, y });
    return { el, points: pts, length: Math.max(20, calcPolylineLength(pts)) };
  }

  // path element: sample accurately using native SVGPathElement
  try {
    const svg = ensureHiddenSvg();
    const pathEl = document.createElementNS(SVG_NS, 'path');
    pathEl.setAttribute('d', el.d);
    svg.appendChild(pathEl);
    const totalLen = pathEl.getTotalLength();
    const steps = Math.min(120, Math.max(12, Math.ceil(totalLen / 4.5)));
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const p = pathEl.getPointAtLength((i / steps) * totalLen);
      pts.push({ x: p.x, y: p.y });
    }
    svg.removeChild(pathEl);
    return { el, points: pts, length: Math.max(12, totalLen) };
  } catch {
    return { el, points: [], length: 20 };
  }
}

function getScenePrimitives(scene: Scene): SampledPrimitive[] {
  const doodle = scene.doodle;
  if (!doodle || doodle.elements.length === 0) return [];
  const cached = geometryCache.get(doodle);
  if (cached) return cached;
  const sampled = doodle.elements.map(sampleElement);
  geometryCache.set(doodle, sampled);
  return sampled;
}

const imageCache = new Map<string, HTMLImageElement>();
const tracedImageCache = new Map<string, SampledPrimitive[]>();
const chalkboardImageCache = new Map<string, HTMLCanvasElement>();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Prepares an uploaded image for dark Chalkboard rendering while preserving
 * TRUE original colors (never hue-inverting brown skin into blue or blue icons
 * into orange, and never flipping a dark-background image into a white box).
 * - White/light-background illustrations (verified by inset border + whole-image
 *   ratio so a 1px white margin can never fool it): removes white background to
 *   transparency, turns dark neutral ink/text into crisp chalk white, and keeps
 *   all colored regions in their real vivid colors.
 * - Dark/black-background illustrations: keeps true colors & white text 100%
 *   intact while softly knocking out the matching dark neutral background.
 * - Transparent PNGs & full-frame photos: drawn directly in true original colors.
 */
function getChalkboardPreparedImage(
  dataUrl: string,
  img: HTMLImageElement
): HTMLCanvasElement | HTMLImageElement {
  const cached = chalkboardImageCache.get(dataUrl);
  if (cached) return cached;

  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img;

  ctx.drawImage(img, 0, 0, w, h);
  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, w, h);
  } catch {
    return img;
  }

  const d = imgData.data;

  // Sample INSET border rings (3%, 6%, 10% inside edges) so 1-2px screenshot borders never mislead detection
  let borderOpaque = 0;
  let borderLightNeutral = 0;
  let borderDarkNeutral = 0;
  let darkLumSum = 0;
  let lightLumSum = 0;

  const sampleBorderPx = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(w - 1, Math.round(x)));
    const cy = Math.max(0, Math.min(h - 1, Math.round(y)));
    const i = (cy * w + cx) * 4;
    if (d[i + 3] < 40) return;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    borderOpaque++;
    if (lum > 205 && chroma < 32) {
      borderLightNeutral++;
      lightLumSum += lum;
    } else if (lum < 110 && chroma < 30) {
      borderDarkNeutral++;
      darkLumSum += lum;
    }
  };

  for (const inset of [0.03, 0.06, 0.1]) {
    const yTop = h * inset;
    const yBot = h * (1 - inset);
    const xLeft = w * inset;
    const xRight = w * (1 - inset);
    const count = 36;
    for (let k = 0; k < count; k++) {
      const f = inset + (1 - 2 * inset) * (k / (count - 1));
      sampleBorderPx(w * f, yTop);
      sampleBorderPx(w * f, yBot);
      sampleBorderPx(xLeft, h * f);
      sampleBorderPx(xRight, h * f);
    }
  }

  // Also sample a sparse interior grid to verify overall image brightness balance
  let totalGrid = 0;
  let opaqueGrid = 0;
  let gridLightNeutral = 0;
  let gridDarkNeutral = 0;
  const gStepX = Math.max(1, Math.floor(w / 40));
  const gStepY = Math.max(1, Math.floor(h / 24));
  for (let y = 0; y < h; y += gStepY) {
    for (let x = 0; x < w; x += gStepX) {
      const i = (y * w + x) * 4;
      totalGrid++;
      if (d[i + 3] < 40) continue;
      opaqueGrid++;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 205 && chroma < 32) gridLightNeutral++;
      else if (lum < 110 && chroma < 30) gridDarkNeutral++;
    }
  }

  const transparentRatio = totalGrid > 0 ? (totalGrid - opaqueGrid) / totalGrid : 0;
  const borderLightRatio = borderOpaque > 0 ? borderLightNeutral / borderOpaque : 0;
  const borderDarkRatio = borderOpaque > 0 ? borderDarkNeutral / borderOpaque : 0;
  const gridLightRatio = opaqueGrid > 0 ? gridLightNeutral / opaqueGrid : 0;
  const gridDarkRatio = opaqueGrid > 0 ? gridDarkNeutral / opaqueGrid : 0;

  // Transparent PNGs already have their background cut out — keep exact original colors
  if (transparentRatio >= 0.18) {
    if (chalkboardImageCache.size > 16) chalkboardImageCache.clear();
    chalkboardImageCache.set(dataUrl, canvas);
    return canvas;
  }

  const isLightBgGraphic =
    borderOpaque >= 24 &&
    ((borderLightRatio >= 0.72 && gridLightRatio >= 0.15) ||
      (borderLightRatio >= 0.45 &&
        gridLightRatio >= 0.25 &&
        gridLightNeutral > gridDarkNeutral));

  const isDarkBgGraphic =
    !isLightBgGraphic &&
    borderOpaque >= 24 &&
    ((borderDarkRatio >= 0.72 && gridDarkRatio >= 0.15) ||
      (borderDarkRatio >= 0.45 &&
        gridDarkRatio >= 0.2 &&
        gridDarkNeutral >= gridLightNeutral));

  if (isDarkBgGraphic) {
    // Dark/charcoal-background graphic: keep TRUE colors & crisp white text untouched,
    // cleanly remove the matching dark neutral background.
    const bgLum = borderDarkNeutral > 0 ? darkLumSum / borderDarkNeutral : 12;
    for (let i = 0; i < d.length; i += 4) {
      const srcA = d[i + 3] / 255;
      if (srcA <= 0.01) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      if (chroma < 26 && lum <= bgLum + 38) {
        const keep = smoothstep(bgLum + 8, bgLum + 38, lum);
        const colKeep = smoothstep(14, 26, chroma);
        d[i + 3] = Math.round(Math.max(keep, colKeep) * srcA * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
    if (chalkboardImageCache.size > 16) chalkboardImageCache.clear();
    chalkboardImageCache.set(dataUrl, canvas);
    return canvas;
  }

  if (!isLightBgGraphic) {
    // Full-frame photo: keep true original colors without inverting
    if (chalkboardImageCache.size > 16) chalkboardImageCache.clear();
    chalkboardImageCache.set(dataUrl, canvas);
    return canvas;
  }

  // Light/white/cream-background illustration: cleanly remove light background,
  // convert dark ink/text to razor-clean crisp white (#F4F4F0), keep true vivid colors.
  const bgLum = borderLightNeutral > 0 ? lightLumSum / borderLightNeutral : 248;
  const fadeStart = Math.min(228, bgLum - 12);
  const fadeEnd = Math.min(138, bgLum - 102);

  for (let i = 0; i < d.length; i += 4) {
    const srcA = d[i + 3] / 255;
    if (srcA <= 0.01) continue;

    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    // Smooth weight separating neutral ink/bg from real colors (skin, birds, fire, bell, purple, etc.)
    const colorWeight = smoothstep(22, 48, chroma);

    // Razor-clean white chalk ink for neutral dark lines/text; light background -> 100% transparent
    const inkAlpha = smoothstep(fadeStart, fadeEnd, lum);

    // Keep true color hue; slightly lift very dark colors and boost vibrance so colors pop on chalkboard
    const satBoost = 1.15;
    const darkLift = lum < 130 ? 1 + (1 - lum / 130) * 0.2 : 1.0;
    const cr = Math.max(0, Math.min(255, (lum + (r - lum) * satBoost) * darkLift));
    const cg = Math.max(0, Math.min(255, (lum + (g - lum) * satBoost) * darkLift));
    const cb = Math.max(0, Math.min(255, (lum + (b - lum) * satBoost) * darkLift));

    // Blend neutral crisp chalk white (#F4F4F0) with preserved true RGB color
    const outR = 244 * (1 - colorWeight) + cr * colorWeight;
    const outG = 244 * (1 - colorWeight) + cg * colorWeight;
    const outB = 240 * (1 - colorWeight) + cb * colorWeight;

    const colorAlpha = colorWeight > 0.01 ? Math.max(inkAlpha, colorWeight) : inkAlpha;
    const outA = Math.min(1, colorAlpha) * srcA;

    d[i] = Math.round(outR);
    d[i + 1] = Math.round(outG);
    d[i + 2] = Math.round(outB);
    d[i + 3] = Math.round(outA * 255);
  }

  ctx.putImageData(imgData, 0, 0);
  if (chalkboardImageCache.size > 16) chalkboardImageCache.clear();
  chalkboardImageCache.set(dataUrl, canvas);
  return canvas;
}

function getLoadedImage(dataUrl: string): HTMLImageElement | null {
  const existing = imageCache.get(dataUrl);
  if (existing) return existing.complete ? existing : null;
  const img = new Image();
  img.src = dataUrl;
  imageCache.set(dataUrl, img);
  return null;
}

function getTracedImagePrimitives(
  dataUrl: string,
  img: HTMLImageElement,
  detail: TraceDetail = 'detailed'
): SampledPrimitive[] {
  const key = `${dataUrl}:${detail}`;
  const cached = tracedImageCache.get(key);
  if (cached) return cached;
  const traced = traceImageElementToDoodle(img, detail);
  const sampled = traced.elements.map(sampleElement);
  if (tracedImageCache.size > 24) tracedImageCache.clear();
  tracedImageCache.set(key, sampled);
  return sampled;
}

function drawBoardBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: BoardTheme
): void {
  const palette = BOARD_PALETTES[theme];
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  if (theme === 'white') {
    // Crisp ultra-subtle drafting dot grid
    ctx.fillStyle = 'rgba(15, 23, 42, 0.055)';
    const gap = Math.max(24, Math.round(width / 32));
    for (let gx = gap; gx < width; gx += gap) {
      for (let gy = gap; gy < height; gy += gap) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }
  } else if (theme === 'cream') {
    // Soft warm paper grain streaks
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.1,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, 'rgba(255, 252, 245, 0.5)');
    grad.addColorStop(1, 'rgba(180, 155, 120, 0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (theme === 'blueprint') {
    // Technical architectural blueprint grid with major & minor lines
    const minor = Math.max(18, Math.round(width / 44));
    const major = minor * 4;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.11)';
    ctx.lineWidth = 1;
    for (let gx = minor; gx < width; gx += minor) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = minor; gy < height; gy += minor) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.lineWidth = 1.25;
    for (let gx = major; gx < width; gx += major) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = major; gy < height; gy += major) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.1,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    grad.addColorStop(1, 'rgba(2, 12, 27, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (theme === 'notebook') {
    // Classic pale-blue graph notebook with subtle red margin line
    const step = Math.max(22, Math.round(width / 36));
    ctx.save();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.13)';
    ctx.lineWidth = 1;
    for (let gx = step; gx < width; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = step; gy < height; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
    const marginX = Math.round(width * 0.065);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, height);
    ctx.stroke();
    ctx.restore();
  } else if (theme === 'vintage') {
    // Warm aged newsprint vignette with subtle fiber flecks
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.46,
      width * 0.12,
      width * 0.5,
      height * 0.5,
      width * 0.68
    );
    grad.addColorStop(0, 'rgba(255, 248, 228, 0.42)');
    grad.addColorStop(1, 'rgba(138, 96, 48, 0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(110, 74, 34, 0.06)';
    const gap = Math.max(26, Math.round(width / 28));
    for (let gx = gap; gx < width; gx += gap) {
      for (let gy = gap; gy < height; gy += gap) {
        if ((gx + gy) % 3 === 0) ctx.fillRect(gx, gy, 2, 1.2);
      }
    }
  } else {
    // Chalkboard dusty vignette
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.08,
      width * 0.5,
      height * 0.5,
      width * 0.7
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.045)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawPenCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  theme: BoardTheme,
  accentColor: string
): void {
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow underneath pen
  ctx.fillStyle = isDarkBoard(theme) ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(6, 5, 10, 4, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(-Math.PI / 4);
  if (isDarkBoard(theme)) {
    // Chalk stick / technical stylus
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(2, -5.5, 42, 11, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    // Whiteboard marker barrel
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9, -3.2);
    ctx.lineTo(9, 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accentColor;
    ctx.fillRect(9, -4.5, 11, 9);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#27272A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(20, -6.5, 46, 13, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.fillRect(58, -6.5, 8, 13);
  }
  ctx.restore();
}

/**
 * Computes progressive 0..1 fraction driven by actual voiceover speech energy
 * inside [sceneStart, sceneEnd]. During spoken syllables the stroke advances
 * rapidly; during silent breaths/pauses it naturally holds on the board.
 */
export function getVoiceSyncedProgress(
  sceneStart: number,
  sceneEnd: number,
  currentTime: number,
  voiceover?: VoiceoverMeta
): number | null {
  if (!voiceover || !voiceover.peaks || voiceover.peaks.length === 0 || voiceover.duration <= 0) {
    return null;
  }
  const dur = Math.max(0.2, sceneEnd - sceneStart);
  const t = Math.max(sceneStart, Math.min(sceneEnd, currentTime));
  const peaks = voiceover.peaks;
  const n = peaks.length;

  const startIdx = Math.max(0, Math.min(n - 1, Math.floor((sceneStart / voiceover.duration) * n)));
  const endIdx = Math.max(startIdx + 1, Math.min(n, Math.ceil((sceneEnd / voiceover.duration) * n)));
  const sliceCount = Math.max(1, endIdx - startIdx);

  // Build speech weights: above gentle noise floor -> strong drawing velocity
  const noiseFloor = 0.08;
  const weights: number[] = [];
  let totalWeight = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const p = peaks[i] ?? 0;
    const w = p > noiseFloor ? Math.pow(p - noiseFloor, 0.72) + 0.08 : 0.04;
    weights.push(w);
    totalWeight += w;
  }
  if (totalWeight <= 0.001) return null;

  // Finish drawing slightly before the last ~6% of speech so viewers absorb the finished doodle
  const rawFrac = (t - sceneStart) / dur;
  const scaledPos = Math.min(sliceCount, (rawFrac / 0.94) * sliceCount);
  const fullSteps = Math.floor(scaledPos);
  const rem = scaledPos - fullSteps;

  let acc = 0;
  for (let j = 0; j < fullSteps && j < weights.length; j++) {
    acc += weights[j];
  }
  if (fullSteps < weights.length) {
    acc += weights[fullSteps] * rem;
  }
  return Math.max(0, Math.min(1, acc / totalWeight));
}

function getDrawFraction(
  sceneProgress: number,
  drawSpeed: DrawSpeed,
  voiceSyncedProgress: number | null
): number {
  if (drawSpeed === 'instant') return 1;
  if (drawSpeed === 'voice-sync') {
    if (voiceSyncedProgress !== null) return voiceSyncedProgress;
    // Fallback when no audio peaks exist yet: pace smoothly across most of the scene
    return Math.max(0, Math.min(1, sceneProgress / 0.85));
  }
  const finishAt = drawSpeed === 'fast' ? 0.38 : 0.68;
  return Math.max(0, Math.min(1, sceneProgress / finishAt));
}

function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  radius = 0,
  flipX = false
): void {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const srcRatio = vw / vh;
  const dstRatio = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }
  ctx.save();
  if (radius > 0) {
    ctx.beginPath();
    ctx.roundRect(dx, dy, dw, dh, radius);
    ctx.clip();
  }
  if (flipX) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
  } else {
    ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  ctx.restore();
}

export interface WhiteboardRenderExtras {
  voiceover?: VoiceoverMeta;
  clipVideoEl?: HTMLVideoElement | null;
  clipMeta?: VideoClipMeta;
  /** Ready HTMLVideoElement map keyed by SceneCustomVideoMeta.id or SceneOverlayImage.videoId */
  sceneVideos?: Map<string, HTMLVideoElement>;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function renderWhiteboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scenes: Scene[],
  currentTime: number,
  settings: ProjectSettings,
  extras?: WhiteboardRenderExtras
): void {
  const { boardTheme, markerColor, showCaptions, showTextCue, showPenCursor, drawSpeed } = settings;
  const palette = BOARD_PALETTES[boardTheme];
  const primaryInk = getEffectivePrimaryColor(boardTheme, markerColor);
  const accentInk = getEffectiveAccentColor(boardTheme, markerColor);

  const clipMeta = extras?.clipMeta;
  const clipVideo = extras?.clipVideoEl ?? null;
  const isClipActive = Boolean(
    clipMeta &&
      clipVideo &&
      clipVideo.readyState >= 2 &&
      currentTime >= clipMeta.startTime &&
      currentTime <= clipMeta.endTime
  );
  const isPortrait = height > width * 1.15;
  const isSplitLeft = isClipActive && clipMeta?.mode === 'split-left';
  const isSplitRight = isClipActive && clipMeta?.mode === 'split-right';
  const isCutaway = isClipActive && clipMeta?.mode === 'cutaway';

  drawBoardBackground(ctx, width, height, boardTheme);

  if (scenes.length === 0) {
    ctx.fillStyle = palette.mutedInk;
    ctx.font = `500 ${Math.round(Math.min(width, height) * 0.04)}px "DM Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Generate or add a scene to preview your whiteboard', width / 2, height / 2);
    return;
  }

  const sceneIdx = getActiveSceneIndex(scenes, currentTime);
  const scene = scenes[sceneIdx];
  const sceneDur = Math.max(0.5, scene.endTime - scene.startTime);
  const rawProgress = Math.max(0, Math.min(1, (currentTime - scene.startTime) / sceneDur));
  const voiceProgress = getVoiceSyncedProgress(
    scene.startTime,
    scene.endTime,
    currentTime,
    extras?.voiceover
  );
  const drawProgress = getDrawFraction(rawProgress, drawSpeed, voiceProgress);
  const captionProgress =
    drawSpeed === 'voice-sync' && voiceProgress !== null ? voiceProgress : rawProgress;

  // If full cutaway external video clip is active, fill the frame first
  if (isCutaway && clipVideo) {
    drawVideoCover(ctx, clipVideo, 0, 0, width, height, 0, Boolean(clipMeta?.flipX));
  } else {
    // Compute whiteboard viewport rect (full canvas normally; halves in split mode — stacked on portrait!)
    const isSplit = isSplitLeft || isSplitRight;
    const wbX = isSplit && !isPortrait && isSplitLeft ? width * 0.5 : 0;
    const wbY = isSplit && isPortrait && isSplitLeft ? height * 0.5 : 0;
    const wbW = isSplit && !isPortrait ? width * 0.5 : width;
    const wbH = isSplit && isPortrait ? height * 0.5 : height;
    const scaleX = wbW / 800;
    const scaleY = wbH / 450;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = wbX + (wbW - 800 * scale) / 2;
    const offsetY = wbY + (wbH - 450 * scale) / 2;

    if (isSplit) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(wbX, wbY, wbW, wbH);
      ctx.clip();
      drawBoardBackground(ctx, width, height, boardTheme);
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle CapCut-style camera motion (Ken Burns zoom/pan) inside the whiteboard stage
    const cam = scene.cameraMotion ?? 'none';
    if (cam !== 'none') {
      const ease = rawProgress * rawProgress * (3 - 2 * rawProgress);
      let camScale = 1;
      let camShiftX = 0;
      if (cam === 'zoom-in') {
        camScale = 1 + ease * 0.095;
      } else if (cam === 'zoom-out') {
        camScale = 1.095 - ease * 0.095;
      } else if (cam === 'pan-right') {
        camScale = 1.06;
        camShiftX = -18 + ease * 36;
      }
      ctx.translate(400 + camShiftX, 225);
      ctx.scale(camScale, camScale);
      ctx.translate(-400, -225);
    }

    // Subtle scene index corner mark
    ctx.fillStyle = palette.mutedInk;
    ctx.globalAlpha = 0.45;
    ctx.font = '500 13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${String(sceneIdx + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`, 28, 32);
    ctx.globalAlpha = 1;

  // On-screen text cue at top center — writes in progressively with accent underline sweep
  if (showTextCue && scene.textCue) {
    const cueText = scene.textCue.toUpperCase();
    const cueP = Math.max(0, Math.min(1, drawProgress * 3.0));
    const visibleCount = Math.max(1, Math.ceil(cueText.length * cueP));
    const lineP = Math.max(0, Math.min(1, (cueP - 0.12) / 0.88));
    ctx.save();
    ctx.globalAlpha = Math.min(1, cueP * 2.4);
    ctx.font = '700 28px "Patrick Hand", "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = primaryInk;
    ctx.fillText(cueText.slice(0, visibleCount), 400, 42);
    // Hand-drawn accent underline sweeping left -> right
    const textW = Math.min(540, ctx.measureText(cueText).width + 18);
    ctx.strokeStyle = accentInk;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(400 - textW / 2, 50);
    ctx.quadraticCurveTo(
      400 - textW / 2 + (textW * lineP) / 2,
      53,
      400 - textW / 2 + textW * lineP,
      49
    );
    ctx.stroke();
    ctx.restore();
  }

  let penTip: { x: number; y: number } | null = null;

  // Choose real traced vector strokes:
  // 1) If uploaded photo was already traced (customImageTraceDetail set), draw its saved strokes directly.
  // 2) If uploaded photo predates tracing (customImageDataUrl set without customImageTraceDetail), trace it on the fly.
  // 3) Otherwise draw the scene's saved doodle.
  const hasSavedDoodle = Boolean(scene.doodle && scene.doodle.elements.length > 0);
  const uploadedImg = scene.customImageDataUrl ? getLoadedImage(scene.customImageDataUrl) : null;
  const isAlreadyTracedUpload = Boolean(scene.customImageDataUrl && scene.customImageTraceDetail);

  const desiredDetail: TraceDetail = scene.customImageTraceDetail ?? 'detailed';
  let primitives: SampledPrimitive[] = [];
  if (scene.customImageDataUrl && !isAlreadyTracedUpload) {
    if (uploadedImg) {
      primitives = getTracedImagePrimitives(scene.customImageDataUrl, uploadedImg, desiredDetail);
    }
  } else if (hasSavedDoodle) {
    primitives = getScenePrimitives(scene);
  } else if (scene.customImageDataUrl && uploadedImg) {
    primitives = getTracedImagePrimitives(scene.customImageDataUrl, uploadedImg, desiredDetail);
  }

  // If user enabled "Blend Photo/Video", wait until 100% of outlines finish (+ brief beat),
  // then cross-fade strokes cleanly OUT as the crisp image or live playing video fades IN.
  const sceneVideoEl = scene.customVideo?.id
    ? extras?.sceneVideos?.get(scene.customVideo.id) ?? null
    : null;
  const hasReadySceneVideo = Boolean(sceneVideoEl && sceneVideoEl.readyState >= 2 && sceneVideoEl.videoWidth > 0);
  const hasBlendReveal = Boolean(scene.customImageBlend && (uploadedImg || hasReadySceneVideo));
  const strokeEndFrac = hasBlendReveal ? 0.8 : 1;
  const strokeProgress = Math.max(0, Math.min(1, drawProgress / strokeEndFrac));
  const blendT =
    hasBlendReveal && drawProgress > 0.82
      ? Math.min(1, (drawProgress - 0.82) / 0.16)
      : 0;
  const blendEase = blendT * blendT * (3 - 2 * blendT);
  const strokeLayerAlpha = hasBlendReveal ? 1 - blendEase : 1;

  if (primitives.length > 0 && strokeLayerAlpha > 0.01) {
    // Progressive vector doodle / traced-photo stroke animation
    const totalLength = primitives.reduce((sum, p) => sum + p.length, 0);
    let remaining = totalLength * strokeProgress;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const prim of primitives) {
      if (remaining <= 0) break;
      const el = prim.el;
      const fraction = Math.min(1, remaining / Math.max(1, prim.length));
      remaining -= prim.length;

      const strokeCol = el.accent ? accentInk : primaryInk;

      if (el.type === 'text') {
        ctx.save();
        ctx.globalAlpha = Math.min(1, fraction * 1.4) * strokeLayerAlpha;
        ctx.fillStyle = strokeCol;
        ctx.font = `700 ${el.size ?? 22}px "Patrick Hand", "DM Sans", sans-serif`;
        ctx.textAlign = el.anchor === 'start' ? 'left' : el.anchor === 'end' ? 'right' : 'center';
        const visibleChars = Math.ceil(el.text.length * fraction);
        ctx.fillText(el.text.slice(0, visibleChars), el.x, el.y);
        ctx.restore();
        if (fraction < 1 && showPenCursor) {
          penTip = { x: el.x + (visibleChars * 7 - el.text.length * 3.5), y: el.y - 6 };
        }
        continue;
      }

      const pts = prim.points;
      if (pts.length < 2) continue;

      const hasFill = 'fill' in el && el.fill && el.fill !== 'none';
      const sw = el.strokeWidth ?? 3.4;

      // Draw fill smoothly once stroke almost closes
      if (hasFill && fraction > 0.72) {
        const fillAlpha = ((fraction - 0.72) / 0.28) * strokeLayerAlpha;
        ctx.save();
        ctx.globalAlpha = fillAlpha;
        ctx.fillStyle =
          el.fill === 'solid'
            ? strokeCol
              : el.accent
              ? isDarkBoard(boardTheme)
                ? 'rgba(253, 224, 71, 0.18)'
                : palette.tintFill
              : isDarkBoard(boardTheme)
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(24, 24, 27, 0.055)';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Stroke progressive path segment — razor-clean on both white board and chalkboard
      ctx.save();
      ctx.globalAlpha = strokeLayerAlpha;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = sw;
      if ((el.type === 'line' || el.type === 'path') && el.dashed) {
        ctx.setLineDash([9, 7]);
      } else {
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      const targetLen = prim.length * fraction;
      let walked = 0;
      ctx.moveTo(pts[0].x, pts[0].y);
      let tipX = pts[0].x;
      let tipY = pts[0].y;

      for (let i = 1; i < pts.length; i++) {
        const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        if (walked + segLen <= targetLen || fraction >= 0.999) {
          ctx.lineTo(pts[i].x, pts[i].y);
          walked += segLen;
          tipX = pts[i].x;
          tipY = pts[i].y;
        } else {
          const t = Math.max(0, Math.min(1, (targetLen - walked) / Math.max(0.001, segLen)));
          tipX = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t;
          tipY = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t;
          ctx.lineTo(tipX, tipY);
          break;
        }
      }
      ctx.stroke();
      ctx.restore();

      if (fraction < 1 && showPenCursor) {
        penTip = { x: tipX, y: tipY };
      }
    }
  }

  // Optional full-clarity photo OR live playing video reveal strictly AFTER 100% of traced outlines finish
  if (hasBlendReveal && blendEase > 0.005) {
    const srcW = hasReadySceneVideo && sceneVideoEl
      ? sceneVideoEl.videoWidth
      : uploadedImg?.naturalWidth || 16;
    const srcH = hasReadySceneVideo && sceneVideoEl
      ? sceneVideoEl.videoHeight
      : uploadedImg?.naturalHeight || 9;
    const mediaAspect = srcW / Math.max(1, srcH);
    let dw = TRACE_BOX.width;
    let dh = dw / mediaAspect;
    if (dh > TRACE_BOX.height) {
      dh = TRACE_BOX.height;
      dw = dh * mediaAspect;
    }
    const dx = TRACE_BOX.x + (TRACE_BOX.width - dw) / 2;
    const dy = TRACE_BOX.y + (TRACE_BOX.height - dh) / 2;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = blendEase;
    ctx.globalCompositeOperation = 'source-over';
    if (hasReadySceneVideo && sceneVideoEl) {
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 8);
      ctx.clip();
      ctx.drawImage(sceneVideoEl, dx, dy, dw, dh);
    } else if (uploadedImg) {
      const imageToDraw =
        isDarkBoard(boardTheme) && scene.customImageDataUrl
          ? getChalkboardPreparedImage(scene.customImageDataUrl, uploadedImg)
          : uploadedImg;
      ctx.drawImage(imageToDraw, dx, dy, dw, dh);
    }
    ctx.restore();
  }

  // Per-scene external picture / screenshot / video overlay with full custom editing
  if (scene.overlayImage?.dataUrl) {
    const ov = scene.overlayImage;
    const ovVideoEl =
      ov.mediaType === 'video' && ov.videoId
        ? extras?.sceneVideos?.get(ov.videoId) ?? null
        : null;
    const hasOvVideo = Boolean(ovVideoEl && ovVideoEl.readyState >= 2 && ovVideoEl.videoWidth > 0);
    const ovImg = getLoadedImage(ov.dataUrl);
    const hasOvImage = Boolean(ovImg && ovImg.naturalWidth > 0);
    if (hasOvVideo || hasOvImage) {
      let revealT = 1;
      if (ov.animate === 'none') {
        revealT =
          ov.timing === 'start'
            ? rawProgress >= 0
              ? 1
              : 0
            : ov.timing === 'mid'
              ? rawProgress >= 0.36
                ? 1
                : 0
              : drawProgress >= 0.78
                ? 1
                : 0;
      } else if (ov.timing === 'start') {
        revealT = Math.max(0, Math.min(1, rawProgress / 0.14));
      } else if (ov.timing === 'mid') {
        revealT = Math.max(0, Math.min(1, (rawProgress - 0.36) / 0.16));
      } else {
        revealT = Math.max(0, Math.min(1, (drawProgress - 0.78) / 0.16));
      }

      if (revealT > 0.01) {
        const ease = revealT * revealT * (3 - 2 * revealT);
        const animMode = ov.animate ?? 'pop';
        const popScale = animMode === 'pop' ? 0.9 + ease * 0.1 : 1;
        const sizeMap = {
          sm: { maxW: 205, maxH: 138 },
          md: { maxW: 288, maxH: 194 },
          lg: { maxW: 392, maxH: 256 },
        };
        const baseScale =
          ov.customScale ??
          (ov.size === 'sm' ? 0.72 : ov.size === 'lg' ? 1.32 : 1);
        const box = {
          maxW: sizeMap.md.maxW * Math.max(0.35, Math.min(1.85, baseScale)),
          maxH: sizeMap.md.maxH * Math.max(0.35, Math.min(1.85, baseScale)),
        };
        const headerH = ov.frame === 'window' ? 18 : 0;
        const pad = ov.frame === 'card' ? 6 : ov.frame === 'window' ? 3 : 0;
        const srcW = hasOvVideo && ovVideoEl ? ovVideoEl.videoWidth : ovImg!.naturalWidth;
        const srcH = hasOvVideo && ovVideoEl ? ovVideoEl.videoHeight : ovImg!.naturalHeight;
        const mediaAspect = srcW / Math.max(1, srcH);
        let dw = box.maxW;
        let dh = dw / mediaAspect;
        if (dh > box.maxH) {
          dh = box.maxH;
          dw = dh * mediaAspect;
        }
        const totalW = dw + pad * 2;
        const totalH = dh + pad * 2 + headerH;

        let cx = 400;
        let cy = 216;
        if (typeof ov.customX === 'number' && typeof ov.customY === 'number') {
          cx = ov.customX * 800;
          cy = ov.customY * 450;
        } else if (ov.position === 'left') {
          cx = 40 + totalW / 2;
          cy = 216;
        } else if (ov.position === 'right') {
          cx = 760 - totalW / 2;
          cy = 216;
        } else if (ov.position === 'top') {
          cx = 400;
          cy = 68 + totalH / 2;
        } else if (ov.position === 'bottom') {
          cx = 400;
          cy = 368 - totalH / 2;
        }

        const isDark = isDarkBoard(boardTheme);
        const targetOpacity = Math.max(0.25, Math.min(1, ov.opacity ?? 1));
        const rotRad = ((ov.rotateDeg ?? 0) * Math.PI) / 180;
        const radius =
          typeof ov.borderRadius === 'number'
            ? Math.max(0, Math.min(36, ov.borderRadius))
            : ov.frame === 'border'
              ? 4
              : 10;
        const borderW =
          typeof ov.borderWidth === 'number'
            ? ov.borderWidth
            : ov.frame === 'none'
              ? 0
              : ov.frame === 'border'
                ? 2.5
                : 1.5;
        const borderCol =
          ov.borderColor || (isDark ? 'rgba(244,244,240,0.35)' : 'rgba(24,24,27,0.22)');
        const showShadow = ov.shadow !== false;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotRad);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = ease * targetOpacity;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const x0 = -totalW / 2;
        const y0 = -totalH / 2;

        // Optional grounding drop shadow
        if (showShadow) {
          ctx.save();
          ctx.fillStyle = isDark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.16)';
          ctx.beginPath();
          ctx.roundRect(x0 + 3, y0 + 5, totalW, totalH, radius);
          ctx.fill();
          ctx.restore();
        }

        // Outer frame surface
        if (ov.frame !== 'none') {
          ctx.fillStyle = isDark ? '#18221D' : '#FFFFFF';
          ctx.beginPath();
          ctx.roundRect(x0, y0, totalW, totalH, radius);
          ctx.fill();
        }
        if (borderW > 0) {
          ctx.strokeStyle = borderCol;
          ctx.lineWidth = borderW;
          ctx.beginPath();
          ctx.roundRect(x0, y0, totalW, totalH, radius);
          ctx.stroke();
        }

        // Optional window header bar with 3 subtle dots
        if (ov.frame === 'window') {
          const topR = Math.max(0, radius - 1);
          ctx.fillStyle = isDark ? '#24332B' : '#F4F4F5';
          ctx.beginPath();
          ctx.roundRect(x0 + 1, y0 + 1, totalW - 2, headerH, [topR, topR, 0, 0]);
          ctx.fill();
          const dotCols = ['#EF4444', '#F59E0B', '#22C55E'];
          dotCols.forEach((col, di) => {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(x0 + 11 + di * 10, y0 + headerH / 2 + 1, 2.6, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Clipped screenshot / picture / video media with crop zoom, flip, brightness & contrast
        const ix = x0 + pad;
        const iy = y0 + pad + headerH;
        const imgRadius =
          ov.frame === 'none' ? radius : Math.max(0, radius - Math.max(2, pad * 0.6));
        const cropZoom = Math.max(1, Math.min(2.4, ov.cropZoom ?? 1));
        const bri = 100 + (ov.brightness ?? 0);
        const con = 100 + (ov.contrast ?? 0);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(ix, iy, dw, dh, imgRadius);
        ctx.clip();
        if (bri !== 100 || con !== 100) {
          ctx.filter = `brightness(${bri}%) contrast(${con}%)`;
        }
        ctx.translate(ix + dw / 2, iy + dh / 2);
        ctx.scale((ov.flipX ? -1 : 1) * cropZoom, cropZoom);
        if (hasOvVideo && ovVideoEl) {
          ctx.drawImage(ovVideoEl, -dw / 2, -dh / 2, dw, dh);
        } else if (ovImg) {
          ctx.drawImage(ovImg, -dw / 2, -dh / 2, dw, dh);
        }
        ctx.restore();

        ctx.restore();
      }
    }
  }

  // Animated caption-synced storytelling beats (icons, stats & keyword pop-ups around the board)
  if (settings.showStoryBeats !== false && scene.narration) {
    drawStoryBeatsOverlay(
      ctx,
      scene.narration,
      captionProgress,
      boardTheme,
      primaryInk,
      accentInk
    );
  }

  if (penTip && showPenCursor && strokeProgress < 0.99) {
    drawPenCursor(ctx, penTip.x, penTip.y, boardTheme, accentInk);
  }

    // Close whiteboard transform (+ split clip)
    ctx.restore();
    if (isSplitLeft || isSplitRight) {
      ctx.restore();
      const dividerCol =
        isDarkBoard(boardTheme) ? 'rgba(255,255,255,0.22)' : 'rgba(24,24,27,0.18)';
      if (isPortrait) {
        const vidY = isSplitLeft ? 0 : height * 0.5;
        drawVideoCover(
          ctx,
          clipVideo!,
          0,
          vidY,
          width,
          height * 0.5,
          0,
          Boolean(clipMeta?.flipX)
        );
        ctx.fillStyle = dividerCol;
        ctx.fillRect(0, height * 0.5 - 1.5, width, 3);
      } else {
        const vidX = isSplitLeft ? 0 : width * 0.5;
        drawVideoCover(
          ctx,
          clipVideo!,
          vidX,
          0,
          width * 0.5,
          height,
          0,
          Boolean(clipMeta?.flipX)
        );
        ctx.fillStyle = dividerCol;
        ctx.fillRect(width * 0.5 - 1.5, 0, 3, height);
      }
    } else if (isClipActive && clipMeta && clipMeta.mode === 'pip' && clipVideo) {
      const shortSide = Math.min(width, height);
      const margin = Math.round(shortSide * 0.042);
      const scaleFactor =
        clipMeta.pipScale === 'sm' ? 0.25 : clipMeta.pipScale === 'lg' ? 0.41 : 0.33;
      const pipW = Math.round(
        isPortrait ? Math.min(width * 0.48, shortSide * (scaleFactor + 0.08)) : width * scaleFactor
      );
      const pipH = Math.round(pipW * (9 / 16));
      const px =
        clipMeta.pipCorner === 'bl' || clipMeta.pipCorner === 'tl'
          ? margin
          : width - pipW - margin;
      const py =
        clipMeta.pipCorner === 'tl' || clipMeta.pipCorner === 'tr'
          ? margin
          : height - pipH - margin - (showCaptions ? Math.round(height * (isPortrait ? 0.14 : 0.11)) : 0);
      const cornerStyle = clipMeta.cornerRadius ?? 'md';
      const rad =
        cornerStyle === 'none'
          ? 0
          : cornerStyle === 'round'
            ? Math.round(Math.min(pipW, pipH) * 0.38)
            : Math.max(10, Math.round(pipW * 0.055));

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = Math.round(shortSide * 0.025);
      ctx.shadowOffsetY = Math.round(shortSide * 0.006);
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.roundRect(px, py, pipW, pipH, rad);
      ctx.fill();
      ctx.restore();

      drawVideoCover(ctx, clipVideo, px, py, pipW, pipH, rad, Boolean(clipMeta.flipX));

      if (clipMeta.showBorder !== false) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = Math.max(2, shortSide * 0.004);
        ctx.beginPath();
        ctx.roundRect(px, py, pipW, pipH, rad);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Live captions overlay cleanly seated across ALL modes (including cutaway & 9:16 portrait!)
  if (showCaptions && scene.narration) {
    const caption = splitNarrationToCaption(scene.narration, captionProgress);
    if (caption) {
      const capStyle = settings.captionStyle ?? 'bar';
      const capPos = settings.captionPosition ?? 'bottom';
      const stageW = isPortrait ? 520 : 800;
      const stageH = isPortrait ? Math.round(stageW * (height / Math.max(1, width))) : 450;
      const capScale = width / stageW;
      const capOffX = 0;
      const capOffY = (height - stageH * capScale) / 2;
      ctx.save();
      ctx.translate(capOffX, capOffY);
      ctx.scale(capScale, capScale);
      ctx.font =
        capStyle === 'outline' || capStyle === 'highlight'
          ? `700 ${isPortrait ? 24 : 21}px "DM Sans", sans-serif`
          : `500 ${isPortrait ? 20 : 18}px "DM Sans", sans-serif`;
      const maxTextW = isPortrait ? 440 : 660;
      const lines = wrapText(ctx, caption, maxTextW).slice(0, isPortrait ? 3 : 2);
      const lineH = capStyle === 'outline' || capStyle === 'highlight' ? (isPortrait ? 32 : 28) : isPortrait ? 27 : 24;
      const boxH = lines.length * lineH + 16;
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
      const boxW = Math.min(stageW - 44, maxLineW + 36);
      const centerX = stageW / 2;
      const boxX = (stageW - boxW) / 2;
      const boxY =
        capPos === 'top'
          ? isPortrait
            ? 84
            : 62
          : capPos === 'center'
            ? Math.round((stageH - boxH) / 2)
            : stageH - boxH - (isPortrait ? 110 : 18);

      ctx.textAlign = 'center';

      if (capStyle === 'bar') {
        ctx.fillStyle = palette.captionBg;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 8);
        ctx.fill();
        ctx.fillStyle = palette.captionText;
        lines.forEach((line, i) => {
          ctx.fillText(line, centerX, boxY + 25 + i * lineH);
        });
      } else if (capStyle === 'minimal') {
        ctx.fillStyle = isDarkBoard(boardTheme) ? '#F4F4F0' : '#18181B';
        ctx.globalAlpha = 0.92;
        lines.forEach((line, i) => {
          ctx.fillText(line, centerX, boxY + 25 + i * lineH);
        });
      } else if (capStyle === 'outline') {
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillStyle = '#FFFFFF';
        lines.forEach((line, i) => {
          ctx.strokeText(line, centerX, boxY + 28 + i * lineH);
          ctx.fillText(line, centerX, boxY + 28 + i * lineH);
        });
      } else if (capStyle === 'highlight') {
        // CapCut-style yellow active-word highlight pill pop
        const allWords = caption.split(/\s+/).filter(Boolean);
        const totalChunks = Math.max(1, Math.ceil(scene.narration.trim().split(/\s+/).length / 11));
        const withinChunk = (captionProgress * totalChunks) % 1;
        const activeWordIdx = Math.min(allWords.length - 1, Math.floor(withinChunk * allWords.length));
        let wordCursor = 0;

        lines.forEach((line, i) => {
          const words = line.split(/\s+/);
          const totalW = ctx.measureText(line).width;
          let drawX = centerX - totalW / 2;
          const drawY = boxY + 28 + i * lineH;
          ctx.textAlign = 'left';

          words.forEach((word) => {
            const ww = ctx.measureText(word).width;
            const spaceW = ctx.measureText(' ').width;
            const isActive = wordCursor === activeWordIdx;
            if (isActive) {
              ctx.fillStyle = '#FACC15';
              ctx.beginPath();
              ctx.roundRect(drawX - 5, drawY - (isPortrait ? 23 : 21), ww + 10, isPortrait ? 30 : 27, 5);
              ctx.fill();
              ctx.fillStyle = '#141414';
              ctx.fillText(word, drawX, drawY);
            } else {
              ctx.lineWidth = 4.5;
              ctx.lineJoin = 'round';
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
              ctx.strokeText(word, drawX, drawY);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillText(word, drawX, drawY);
            }
            drawX += ww + spaceW;
            wordCursor++;
          });
        });
      }

      ctx.restore();
    }
  }

  // Per-scene transition at the end of a scene transitioning to the next
  const trans = scene.transition ?? 'fade';
  if (!isCutaway && sceneIdx < scenes.length - 1 && trans !== 'cut') {
    const transWindow = Math.min(0.45, Math.max(0.22, sceneDur * 0.12));
    const timeLeft = scene.endTime - currentTime;
    if (timeLeft >= 0 && timeLeft < transWindow) {
      const p = 1 - timeLeft / transWindow; // 0 -> 1
      ctx.save();
      if (trans === 'fade') {
        ctx.fillStyle = palette.bg;
        ctx.globalAlpha = p * 0.92;
        ctx.fillRect(0, 0, width, height);
      } else if (trans === 'slide-left') {
        const panelX = width * (1 - p * p);
        ctx.fillStyle = palette.bg;
        ctx.fillRect(panelX, 0, width - panelX, height);
        ctx.fillStyle = accentInk;
        ctx.fillRect(panelX - 3, 0, 3, height);
      } else if (trans === 'wipe') {
        const wipeW = width * p;
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, wipeW, height);
        ctx.fillStyle = accentInk;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(wipeW - 4, 0, 4, height);
      } else if (trans === 'zoom') {
        ctx.fillStyle = palette.bg;
        ctx.globalAlpha = p * 0.95;
        ctx.beginPath();
        const radius = Math.hypot(width, height) * 0.55 * (1 - p * 0.15);
        ctx.rect(0, 0, width, height);
        ctx.fill();
        ctx.globalAlpha = (1 - p) * 0.3;
        ctx.strokeStyle = accentInk;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Channel branding, live waveform badge, animated end card & retention progress bar
  const totalDur = getTotalDuration(scenes, extras?.voiceover?.duration);
  const darkSurface = isDarkBoard(boardTheme);

  if (settings.watermarkText?.trim()) {
    drawWatermark(ctx, width, height, settings.watermarkText, darkSurface, showCaptions);
  }

  if (settings.showWaveformBadge) {
    drawLiveWaveformBadge(
      ctx,
      width,
      height,
      extras?.voiceover,
      currentTime,
      primaryInk,
      accentInk,
      darkSurface
    );
  }

  if (settings.endCardEnabled && totalDur > 4) {
    const endWindow = 3.2;
    const endStart = Math.max(0.5, totalDur - endWindow);
    if (currentTime >= endStart) {
      const endP = Math.max(0, Math.min(1, (currentTime - endStart) / 0.85));
      drawEndCard(
        ctx,
        width,
        height,
        endP,
        settings.endCardTitle || 'Thanks for watching!',
        settings.endCardSubtitle || 'Subscribe for more stories',
        settings.watermarkText || '',
        boardTheme,
        primaryInk,
        accentInk,
        palette.bg,
        darkSurface
      );
    }
  }

  if (settings.showRetentionBar) {
    drawRetentionBar(ctx, width, height, currentTime, totalDur, accentInk, darkSurface);
  }
}
