import { type DoodleElement, type SceneDoodle } from '../types';

export type TraceDetail = 'light' | 'balanced' | 'detailed';

/**
 * Shared drawing stage box inside the 800x450 whiteboard viewBox.
 * Shared with whiteboardRenderer so traced ink strokes and optional photo
 * shading align pixel-for-pixel.
 */
export const TRACE_BOX = {
  x: 80,
  y: 58,
  width: 640,
  height: 318,
} as const;

interface Point {
  x: number;
  y: number;
}

interface RawContour {
  points: Point[];
  score: number;
  avgMag: number;
}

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
 * Separable 5-tap Gaussian blur (sigma ~ 1.0) — suppresses JPEG grain and flat
 * surface noise while keeping real contours sharper than a box blur.
 */
function gaussianBlur5(src: Float32Array, w: number, h: number): Float32Array {
  const temp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  // Kernel [1, 4, 6, 4, 1] / 16
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const xm2 = Math.max(0, x - 2);
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(w - 1, x + 1);
      const xp2 = Math.min(w - 1, x + 2);
      temp[row + x] =
        (src[row + xm2] +
          4 * src[row + xm1] +
          6 * src[row + x] +
          4 * src[row + xp1] +
          src[row + xp2]) *
        0.0625;
    }
  }
  for (let y = 0; y < h; y++) {
    const ym2 = Math.max(0, y - 2) * w;
    const ym1 = Math.max(0, y - 1) * w;
    const y0 = y * w;
    const yp1 = Math.min(h - 1, y + 1) * w;
    const yp2 = Math.min(h - 1, y + 2) * w;
    for (let x = 0; x < w; x++) {
      dst[y0 + x] =
        (temp[ym2 + x] +
          4 * temp[ym1 + x] +
          6 * temp[y0 + x] +
          4 * temp[yp1 + x] +
          temp[yp2 + x]) *
        0.0625;
    }
  }
  return dst;
}

/**
 * Percentile-based luminance stretch (1%–99%) so specular highlights or deep
 * shadows don't flatten facial/object midtones.
 */
function normalizeLuminance(lum: Float32Array): Float32Array {
  const hist = new Uint32Array(256);
  const n = lum.length;
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, Math.min(255, Math.round(lum[i])));
    hist[v]++;
  }
  const lowTarget = Math.floor(n * 0.01);
  const highTarget = Math.floor(n * 0.99);
  let acc = 0;
  let lo = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      lo = i;
      break;
    }
  }
  acc = 0;
  let hi = 255;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc >= n - highTarget) {
      hi = i;
      break;
    }
  }
  const span = Math.max(28, hi - lo);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const stretched = ((lum[i] - lo) / span) * 255;
    out[i] = Math.max(0, Math.min(255, stretched));
  }
  return out;
}

/**
 * Perpendicular distance from point p to segment a-b.
 */
function perpDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Ramer-Douglas-Peucker simplification preserves crisp corners (letters, eyes,
 * logos) while removing 1px staircase jitter along straight or gently curved lines.
 */
function rdpSimplify(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(pts.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

/**
 * Light corner-preserving smoothing pass before generating quadratic SVG curves.
 */
function smoothPoints(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    // Preserve sharp corners (high turn angle)
    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    const cos = l1 > 0.1 && l2 > 0.1 ? (v1x * v2x + v1y * v2y) / (l1 * l2) : 1;
    if (cos < 0.25) {
      out.push(p1);
    } else {
      out.push({
        x: Math.round((p0.x * 0.2 + p1.x * 0.6 + p2.x * 0.2) * 10) / 10,
        y: Math.round((p0.y * 0.2 + p1.y * 0.6 + p2.y * 0.2) * 10) / 10,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Converts a point sequence to a clean quadratic Bezier SVG path string
 * matching the crisp visual quality of hand-drawn sample doodles.
 */
function pointsToSmoothSvgPath(pts: Point[]): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  if (pts.length === 2) {
    return `M${r(pts[0].x)} ${r(pts[0].y)}L${r(pts[1].x)} ${r(pts[1].y)}`;
  }
  let d = `M${r(pts[0].x)} ${r(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5;
    const midY = (pts[i].y + pts[i + 1].y) * 0.5;
    d += `Q${r(pts[i].x)} ${r(pts[i].y)} ${r(midX)} ${r(midY)}`;
  }
  const last = pts[pts.length - 1];
  d += `L${r(last.x)} ${r(last.y)}`;
  return d;
}

/**
 * Count 8-connected edge neighbors for endpoint detection and speck pruning.
 */
function countNeighbors(edges: Uint8Array, w: number, x: number, y: number): number {
  let c = 0;
  for (let dy = -1; dy <= 1; dy++) {
    const row = (y + dy) * w;
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (edges[row + x + dx]) c++;
    }
  }
  return c;
}

/**
 * Compute pixel-to-pixel ordering so the marker pen travels fluidly across the
 * whiteboard, drawing key subject outlines first and nearby details next.
 */
function orderContoursForDrawing(contours: RawContour[]): RawContour[] {
  if (contours.length <= 1) return contours;
  const sorted = [...contours].sort((a, b) => b.score - a.score);
  const used = new Uint8Array(sorted.length);
  const ordered: RawContour[] = [sorted[0]];
  used[0] = 1;
  let lastPt = sorted[0].points[sorted[0].points.length - 1];

  for (let step = 1; step < sorted.length; step++) {
    let bestIdx = -1;
    let bestCost = Infinity;
    let reverse = false;
    for (let i = 0; i < sorted.length; i++) {
      if (used[i]) continue;
      const pts = sorted[i].points;
      const dStart = Math.hypot(pts[0].x - lastPt.x, pts[0].y - lastPt.y);
      const dEnd = Math.hypot(pts[pts.length - 1].x - lastPt.x, pts[pts.length - 1].y - lastPt.y);
      // Slight preference for stronger/longer focal strokes while keeping pen travel tight
      const bonus = Math.min(48, sorted[i].score * 0.2);
      if (dStart - bonus < bestCost) {
        bestCost = dStart - bonus;
        bestIdx = i;
        reverse = false;
      }
      if (dEnd - bonus < bestCost) {
        bestCost = dEnd - bonus;
        bestIdx = i;
        reverse = true;
      }
    }
    if (bestIdx === -1) break;
    used[bestIdx] = 1;
    const item = sorted[bestIdx];
    const pts = reverse ? [...item.points].reverse() : item.points;
    ordered.push({ ...item, points: pts });
    lastPt = pts[pts.length - 1];
  }
  return ordered;
}

/**
 * High-clarity client-side photo -> smooth vector ink doodle converter.
 * Pipeline:
 * 1. High-resolution canvas resample onto solid white (handles transparent PNGs).
 * 2. Percentile luminance stretch + separable 5-tap Gaussian smoothing.
 * 3. Subtle unsharp mask for crisp eyes, hair, logos, and typography.
 * 4. Sobel gradients + sub-pixel non-maximum suppression + Canny hysteresis
 *    (strong/weak connected contour tracking) + subtle dark-ink ridge accent.
 * 5. Orphan speck removal + endpoint-first directional contour chaining.
 * 6. Ramer-Douglas-Peucker simplification + corner-preserving smoothing ->
 *    smooth quadratic Bezier SVG paths aligned pixel-for-pixel with TRACE_BOX.
 */
export function traceImageElementToDoodle(
  img: HTMLImageElement,
  detail: TraceDetail = 'detailed'
): SceneDoodle {
  const natW = Math.max(1, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const aspect = natW / natH;

  // High working resolution so small crisp features (eyes, letters, seams) survive cleanly
  const maxW = detail === 'detailed' ? 620 : detail === 'light' ? 380 : 500;
  const maxH = detail === 'detailed' ? 310 : detail === 'light' ? 200 : 256;
  let gw = maxW;
  let gh = Math.round(gw / aspect);
  if (gh > maxH) {
    gh = maxH;
    gw = Math.max(32, Math.round(gh * aspect));
  }
  gw = Math.max(32, gw);
  gh = Math.max(32, gh);

  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { viewBox: '0 0 800 450', elements: [] };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, gw, gh);
  ctx.drawImage(img, 0, 0, gw, gh);
  const data = ctx.getImageData(0, 0, gw, gh).data;

  // 1. Grayscale + robust 1%-99% contrast normalization
  const rawGray = new Float32Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) {
    rawGray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  const norm = normalizeLuminance(rawGray);

  // 2. Separable Gaussian smoothing + gentle unsharp enhancement
  const blur1 = gaussianBlur5(norm, gw, gh);
  const blur2 = gaussianBlur5(blur1, gw, gh);
  const sharp = new Float32Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) {
    sharp[i] = Math.max(0, Math.min(255, blur1[i] + 0.42 * (norm[i] - blur1[i])));
  }

  // 3. Sobel gradient magnitude + direction
  const mag = new Float32Array(gw * gh);
  const gxArr = new Float32Array(gw * gh);
  const gyArr = new Float32Array(gw * gh);
  const nonZeroMags: number[] = [];

  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const tl = sharp[(y - 1) * gw + (x - 1)];
      const tc = sharp[(y - 1) * gw + x];
      const tr = sharp[(y - 1) * gw + (x + 1)];
      const ml = sharp[y * gw + (x - 1)];
      const mr = sharp[y * gw + (x + 1)];
      const bl = sharp[(y + 1) * gw + (x - 1)];
      const bc = sharp[(y + 1) * gw + x];
      const br = sharp[(y + 1) * gw + (x + 1)];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const m = Math.hypot(gx, gy);
      const idx = y * gw + x;
      gxArr[idx] = gx;
      gyArr[idx] = gy;
      mag[idx] = m;
      if (m > 16) nonZeroMags.push(m);
    }
  }

  if (nonZeroMags.length === 0) {
    return { viewBox: '0 0 800 450', elements: [] };
  }

  // Adaptive dual thresholds for Canny hysteresis
  nonZeroMags.sort((a, b) => a - b);
  const highPct = detail === 'detailed' ? 0.56 : detail === 'light' ? 0.78 : 0.67;
  const highMin = detail === 'detailed' ? 34 : detail === 'light' ? 68 : 48;
  const highT = Math.max(
    highMin,
    nonZeroMags[Math.floor(nonZeroMags.length * highPct)] ?? highMin + 12
  );
  const lowT = highT * (detail === 'detailed' ? 0.42 : 0.46);

  // 4. Non-maximum suppression -> thin 1px crisp edges
  const nms = new Float32Array(gw * gh);
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      const m = mag[idx];
      if (m < lowT) continue;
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
        nms[idx] = m;
      }
    }
  }

  // 5. Canny Hysteresis (connect weak contour pixels touching strong edges)
  const edges = new Uint8Array(gw * gh);
  const stack: number[] = [];
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      if (nms[idx] >= highT) {
        edges[idx] = 1;
        stack.push(idx);
      }
    }
  }
  while (stack.length > 0) {
    const idx = stack.pop()!;
    const cx = idx % gw;
    const cy = Math.floor(idx / gw);
    for (let dy = -1; dy <= 1; dy++) {
      const ny = cy + dy;
      if (ny < 1 || ny >= gh - 1) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        if (nx < 1 || nx >= gw - 1) continue;
        const nIdx = ny * gw + nx;
        if (!edges[nIdx] && nms[nIdx] >= lowT) {
          edges[nIdx] = 1;
          stack.push(nIdx);
        }
      }
    }
  }

  // Also subtly reinforce crisp local dark valleys (e.g. pupils, eyelashes, printed text)
  // using a tight Difference-of-Gaussians check only where the pixel is distinctly darker
  // than its immediate surround — keeps portraits/logos super clear without blotches.
  const dogThreshold = detail === 'detailed' ? 14 : detail === 'light' ? 28 : 20;
  for (let y = 2; y < gh - 2; y++) {
    for (let x = 2; x < gw - 2; x++) {
      const idx = y * gw + x;
      if (edges[idx] || norm[idx] > 105) continue;
      const diff = blur2[idx] - norm[idx];
      if (diff > dogThreshold && mag[idx] >= lowT * 0.65) {
        // Avoid doubling adjacent strong edges
        if (countNeighbors(edges, gw, x, y) <= 1) {
          edges[idx] = 1;
        }
      }
    }
  }

  // 6. Prune isolated 1-pixel noise specks for ultra-clean ink output
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      if (edges[idx] && countNeighbors(edges, gw, x, y) === 0) {
        edges[idx] = 0;
      }
    }
  }

  // 7. Chain connected edge pixels into smooth continuous strokes (endpoints first)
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

  const scale = Math.min(TRACE_BOX.width / gw, TRACE_BOX.height / gh);
  const offX = TRACE_BOX.x + (TRACE_BOX.width - gw * scale) / 2;
  const offY = TRACE_BOX.y + (TRACE_BOX.height - gh * scale) / 2;

  const minLen = detail === 'detailed' ? 5 : detail === 'light' ? 11 : 7;
  const rdpEps = detail === 'detailed' ? 0.95 : detail === 'light' ? 1.85 : 1.35;
  const rawContours: RawContour[] = [];

  const traceFrom = (startX: number, startY: number) => {
    const chain: Point[] = [];
    let cx = startX;
    let cy = startY;
    let prevDx = 0;
    let prevDy = 0;
    let magSum = 0;

    while (true) {
      const curIdx = cy * gw + cx;
      visited[curIdx] = 1;
      magSum += mag[curIdx];
      chain.push({
        x: offX + cx * scale,
        y: offY + cy * scale,
      });

      let nextX = -1;
      let nextY = -1;
      let bestScore = -1e9;
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 1 || ny < 1 || nx >= gw - 1 || ny >= gh - 1) continue;
        const nIdx = ny * gw + nx;
        if (!edges[nIdx] || visited[nIdx]) continue;
        // Favor smooth continuation direction + slightly favor orthogonal 4-neighbors
        const dirLen = Math.hypot(dx, dy);
        const dot =
          prevDx === 0 && prevDy === 0
            ? 0
            : (dx * prevDx + dy * prevDy) / (dirLen * Math.hypot(prevDx, prevDy));
        const magHint = mag[nIdx] * 0.0015;
        const s = dot + magHint;
        if (s > bestScore) {
          bestScore = s;
          nextX = nx;
          nextY = ny;
        }
      }
      if (nextX === -1) break;
      prevDx = nextX - cx;
      prevDy = nextY - cy;
      cx = nextX;
      cy = nextY;
      if (chain.length > 420) break;
    }

    if (chain.length < minLen) return;

    const avgMag = magSum / chain.length;
    const simplified = smoothPoints(rdpSimplify(chain, rdpEps));
    if (simplified.length < 2) return;

    // Weight contours by length AND crispness so subject features beat faint noise
    const score = chain.length * (0.4 + 0.6 * Math.min(2.2, avgMag / Math.max(1, highT)));
    rawContours.push({ points: simplified, score, avgMag });
  };

  // Pass A: Start from real open endpoints first for longest unbroken strokes
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      if (!edges[idx] || visited[idx]) continue;
      if (countNeighbors(edges, gw, x, y) === 1) {
        traceFrom(x, y);
      }
    }
  }
  // Pass B: Pick up closed loops & remaining junctions
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      if (!edges[idx] || visited[idx]) continue;
      traceFrom(x, y);
    }
  }

  // Keep the cleanest, highest-signal strokes within a crisp budget
  const maxStrokes = detail === 'detailed' ? 620 : detail === 'light' ? 200 : 360;
  const kept = rawContours.sort((a, b) => b.score - a.score).slice(0, maxStrokes);
  const ordered = orderContoursForDrawing(kept);

  const strokeWidth = detail === 'detailed' ? 1.45 : detail === 'light' ? 2.2 : 1.8;
  const elements: DoodleElement[] = ordered
    .filter((c) => c.points.length >= 2)
    .map((c) => ({
      type: 'path',
      d: pointsToSmoothSvgPath(c.points),
      strokeWidth,
      accent: false,
      fill: 'none',
    }));

  return { viewBox: '0 0 800 450', elements };
}

/**
 * Converts an uploaded image data URL into a clean, high-detail progressive SceneDoodle.
 */
export async function traceImageDataUrlToDoodle(
  dataUrl: string,
  detail: TraceDetail = 'detailed'
): Promise<SceneDoodle> {
  const img = await loadImage(dataUrl);
  return traceImageElementToDoodle(img, detail);
}
