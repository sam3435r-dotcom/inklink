import { type DoodleElement, type SceneDoodle } from '../types';

export type TraceDetail = 'light' | 'balanced' | 'detailed';

interface Point {
  x: number;
  y: number;
}

/**
 * Loads an image data URL into an HTMLImageElement.
 */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode uploaded image.'));
    img.src = dataUrl;
  });
}

/**
 * 3x3 box blur on grayscale float buffer to suppress JPEG grain and noise
 * before Sobel edge detection.
 */
function blurGrayscale(gray: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y1 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x1 = Math.min(w - 1, x + 1);
      let sum = 0;
      let count = 0;
      for (let ny = y0; ny <= y1; ny++) {
        for (let nx = x0; nx <= x1; nx++) {
          sum += gray[ny * w + nx];
          count++;
        }
      }
      out[y * w + x] = sum / count;
    }
  }
  return out;
}

/**
 * Simplify a polyline slightly by removing collinear / nearly duplicate points
 * so the whiteboard animation stays silky smooth and fast.
 */
function simplifyPolyline(pts: Point[], minDist = 1.6): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minDist) {
      // Smooth tiny 1-pixel staircase jitter using midpoint blend
      const prev = out[out.length - 1];
      const next = pts[i + 1];
      out.push({
        x: Math.round((prev.x * 0.15 + p.x * 0.7 + next.x * 0.15) * 10) / 10,
        y: Math.round((prev.y * 0.15 + p.y * 0.7 + next.y * 0.15) * 10) / 10,
      });
      last = p;
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Order contours spatially so the marker draws naturally from top-left to bottom-right
 * (like a human artist sketching on a whiteboard) while keeping long focal outlines first.
 */
function orderContoursForDrawing(contours: Point[][]): Point[][] {
  if (contours.length <= 1) return contours;
  // Sort longest contours slightly earlier, then chain nearest start point
  const sorted = [...contours].sort((a, b) => b.length - a.length);
  const used = new Uint8Array(sorted.length);
  const ordered: Point[][] = [sorted[0]];
  used[0] = 1;
  let lastPt = sorted[0][sorted[0].length - 1];

  for (let step = 1; step < sorted.length; step++) {
    let bestIdx = -1;
    let bestScore = Infinity;
    let reverse = false;
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      const c = sorted[i];
      const dStart = Math.hypot(c[0].x - lastPt.x, c[0].y - lastPt.y);
      const dEnd = Math.hypot(c[c.length - 1].x - lastPt.x, c[c.length - 1].y - lastPt.y);
      // Slight preference for longer strokes so key subject draws clearly first
      const bonus = Math.min(40, c.length * 0.45);
      if (dStart - bonus < bestScore) {
        bestScore = dStart - bonus;
        bestIdx = i;
        reverse = false;
      }
      if (dEnd - bonus < bestScore) {
        bestScore = dEnd - bonus;
        bestIdx = i;
        reverse = true;
      }
    }
    if (bestIdx === -1) break;
    used[bestIdx] = 1;
    const chosen = reverse ? [...sorted[bestIdx]].reverse() : sorted[bestIdx];
    ordered.push(chosen);
    lastPt = chosen[chosen.length - 1];
  }
  return ordered;
}

/**
 * Core synchronous pixel buffer -> traced SceneDoodle contour converter.
 * Exposed separately so whiteboardRenderer can trace Image elements cleanly on-demand too.
 */
export function traceImageElementToDoodle(
  img: HTMLImageElement,
  detail: TraceDetail = 'balanced'
): SceneDoodle {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const aspect = natW / natH;

  // Working grid resolution tuned for crisp, fast contour extraction
  const maxW = detail === 'detailed' ? 320 : detail === 'light' ? 210 : 270;
  const maxH = detail === 'detailed' ? 190 : detail === 'light' ? 128 : 162;
  let gw = maxW;
  let gh = Math.round(gw / aspect);
  if (gh > maxH) {
    gh = maxH;
    gw = Math.max(24, Math.round(gh * aspect));
  }
  gw = Math.max(24, gw);
  gh = Math.max(24, gh);

  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { viewBox: '0 0 800 450', elements: [] };

  // Composite onto solid white background so transparent PNGs/logos trace crisply
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, gw, gh);
  ctx.drawImage(img, 0, 0, gw, gh);
  const data = ctx.getImageData(0, 0, gw, gh).data;

  // 1. Grayscale + contrast stretch
  const gray = new Float32Array(gw * gh);
  let minLum = 255;
  let maxLum = 0;
  for (let i = 0; i < gw * gh; i++) {
    const lum = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    gray[i] = lum;
    if (lum < minLum) minLum = lum;
    if (lum > maxLum) maxLum = lum;
  }
  const lumSpan = Math.max(24, maxLum - minLum);
  for (let i = 0; i < gw * gh; i++) {
    gray[i] = ((gray[i] - minLum) / lumSpan) * 255;
  }

  // 2. Smooth away JPEG noise / grain
  const smooth = blurGrayscale(gray, gw, gh);

  // 3. Sobel gradient magnitude + direction
  const mag = new Float32Array(gw * gh);
  const gxArr = new Float32Array(gw * gh);
  const gyArr = new Float32Array(gw * gh);
  const nonZeroMags: number[] = [];

  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const tl = smooth[(y - 1) * gw + (x - 1)];
      const tc = smooth[(y - 1) * gw + x];
      const tr = smooth[(y - 1) * gw + (x + 1)];
      const ml = smooth[y * gw + (x - 1)];
      const mr = smooth[y * gw + (x + 1)];
      const bl = smooth[(y + 1) * gw + (x - 1)];
      const bc = smooth[(y + 1) * gw + x];
      const br = smooth[(y + 1) * gw + (x + 1)];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const m = Math.hypot(gx, gy);
      const idx = y * gw + x;
      gxArr[idx] = gx;
      gyArr[idx] = gy;
      mag[idx] = m;
      if (m > 18) nonZeroMags.push(m);
    }
  }

  if (nonZeroMags.length === 0) {
    return { viewBox: '0 0 800 450', elements: [] };
  }

  // Adaptive percentile threshold works across photos, dark portraits, and clean logos
  nonZeroMags.sort((a, b) => a - b);
  const pct = detail === 'detailed' ? 0.44 : detail === 'light' ? 0.72 : 0.58;
  const threshold = Math.max(
    detail === 'detailed' ? 32 : detail === 'light' ? 68 : 48,
    nonZeroMags[Math.floor(nonZeroMags.length * pct)] ?? 56
  );

  // 4. Non-maximum suppression -> thin 1px crisp ink edges
  const edges = new Uint8Array(gw * gh);
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      const m = mag[idx];
      if (m < threshold) continue;
      const angle = (Math.atan2(gyArr[idx], gxArr[idx]) * 180) / Math.PI;
      const a = angle < 0 ? angle + 180 : angle;

      let n1 = 0;
      let n2 = 0;
      if (a < 22.5 || a >= 157.5) {
        n1 = mag[idx - 1];
        n2 = mag[idx + 1];
      } else if (a < 67.5) {
        n1 = mag[(y - 1) * gw + (x + 1)];
        n2 = mag[(y + 1) * gw + (x - 1)];
      } else if (a < 112.5) {
        n1 = mag[(y - 1) * gw + x];
        n2 = mag[(y + 1) * gw + x];
      } else {
        n1 = mag[(y - 1) * gw + (x - 1)];
        n2 = mag[(y + 1) * gw + (x + 1)];
      }
      if (m >= n1 && m >= n2) {
        edges[idx] = 1;
      }
    }
  }

  // 5. Chain connected edge pixels into continuous strokes
  const visited = new Uint8Array(gw * gh);
  const dirs: Array<[number, number]> = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];

  // Fit traced pixels neatly inside safe whiteboard box (leaving room for cue & captions)
  const boxX = 110;
  const boxY = 66;
  const boxW = 580;
  const boxH = 290;
  const scale = Math.min(boxW / gw, boxH / gh);
  const offX = boxX + (boxW - gw * scale) / 2;
  const offY = boxY + (boxH - gh * scale) / 2;

  const rawContours: Point[][] = [];
  const minLen = detail === 'detailed' ? 5 : detail === 'light' ? 9 : 6;

  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const startIdx = y * gw + x;
      if (!edges[startIdx] || visited[startIdx]) continue;

      const chain: Point[] = [];
      let cx = x;
      let cy = y;
      let prevDx = 0;
      let prevDy = 0;

      while (true) {
        const curIdx = cy * gw + cx;
        visited[curIdx] = 1;
        chain.push({
          x: Math.round((offX + cx * scale) * 10) / 10,
          y: Math.round((offY + cy * scale) * 10) / 10,
        });

        let nextX = -1;
        let nextY = -1;
        let bestDot = -2;
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 1 || ny < 1 || nx >= gw - 1 || ny >= gh - 1) continue;
          const nIdx = ny * gw + nx;
          if (!edges[nIdx] || visited[nIdx]) continue;
          // Prefer continuing smoothly in the same direction to avoid jagged jumps
          const dot = prevDx === 0 && prevDy === 0 ? 0 : dx * prevDx + dy * prevDy;
          if (dot > bestDot) {
            bestDot = dot;
            nextX = nx;
            nextY = ny;
          }
        }
        if (nextX === -1) break;
        prevDx = nextX - cx;
        prevDy = nextY - cy;
        cx = nextX;
        cy = nextY;
        if (chain.length > 260) break;
      }

      if (chain.length >= minLen) {
        rawContours.push(simplifyPolyline(chain, detail === 'detailed' ? 1.5 : 2.1));
      }
    }
  }

  // Keep the most significant outlines so localStorage & rendering stay fast and clean
  const maxStrokes = detail === 'detailed' ? 220 : detail === 'light' ? 95 : 155;
  const kept = rawContours
    .sort((a, b) => b.length - a.length)
    .slice(0, maxStrokes);
  const ordered = orderContoursForDrawing(kept);

  const strokeWidth = detail === 'detailed' ? 2.1 : detail === 'light' ? 2.8 : 2.4;
  const elements: DoodleElement[] = ordered
    .filter((pts) => pts.length >= 2)
    .map((pts) => ({
      type: 'polyline',
      points: pts.map((p) => `${p.x},${p.y}`).join(' '),
      strokeWidth,
      accent: false,
      fill: 'none',
    }));

  return { viewBox: '0 0 800 450', elements };
}

/**
 * Converts an uploaded image data URL into a clean progressive whiteboard SceneDoodle.
 */
export async function traceImageDataUrlToDoodle(
  dataUrl: string,
  detail: TraceDetail = 'balanced'
): Promise<SceneDoodle> {
  const img = await loadImage(dataUrl);
  return traceImageElementToDoodle(img, detail);
}
