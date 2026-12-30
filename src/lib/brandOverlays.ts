import { type BoardTheme, type VoiceoverMeta } from '../types';

/**
 * Slim top-edge retention progress bar that shows viewers how far through the video they are.
 */
export function drawRetentionBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  totalDuration: number,
  accentInk: string,
  isDark: boolean
): void {
  const dur = Math.max(0.5, totalDuration);
  const frac = Math.max(0, Math.min(1, currentTime / dur));
  const barH = Math.max(3, Math.round(Math.min(width, height) * 0.0075));

  ctx.save();
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.10)';
  ctx.fillRect(0, 0, width, barH);

  ctx.fillStyle = accentInk;
  ctx.fillRect(0, 0, width * frac, barH);
  ctx.restore();
}

/**
 * Compact 7-bar live waveform indicator in the corner that pulses in sync with voiceover peaks
 * (or gently breathes when no audio track is attached).
 */
export function drawLiveWaveformBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  voiceover: VoiceoverMeta | undefined,
  currentTime: number,
  primaryInk: string,
  accentInk: string,
  isDark: boolean
): void {
  const shortSide = Math.min(width, height);
  const pad = Math.round(shortSide * 0.032);
  const barCount = 7;
  const barW = Math.max(2.5, shortSide * 0.0068);
  const gap = Math.max(2, shortSide * 0.0055);
  const maxBarH = Math.max(14, shortSide * 0.042);
  const pillW = Math.round(barCount * barW + (barCount - 1) * gap + pad * 0.9);
  const pillH = Math.round(maxBarH + pad * 0.65);
  const x = width - pillW - pad;
  const y = pad + Math.round(shortSide * 0.012);

  // Sample real voiceover energy around currentTime
  let energy = 0.25;
  const hasPeaks = Boolean(voiceover && voiceover.peaks.length > 0 && voiceover.duration > 0);
  if (hasPeaks && voiceover) {
    const n = voiceover.peaks.length;
    const centerIdx = Math.floor((currentTime / voiceover.duration) * n);
    let sum = 0;
    let cnt = 0;
    for (let d = -2; d <= 2; d++) {
      const idx = centerIdx + d;
      if (idx >= 0 && idx < n) {
        sum += voiceover.peaks[idx] ?? 0;
        cnt++;
      }
    }
    energy = cnt > 0 ? Math.min(1, (sum / cnt) * 1.45) : 0.08;
  }

  ctx.save();
  ctx.fillStyle = isDark ? 'rgba(9, 14, 22, 0.56)' : 'rgba(255, 255, 255, 0.80)';
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = Math.max(1, shortSide * 0.002);
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.stroke();

  const startX = x + (pillW - (barCount * barW + (barCount - 1) * gap)) / 2;
  const midY = y + pillH / 2;

  for (let i = 0; i < barCount; i++) {
    const shape = 1 - Math.abs(i - (barCount - 1) / 2) / ((barCount + 1) / 2);
    let sample = energy;
    if (hasPeaks && voiceover) {
      const n = voiceover.peaks.length;
      const offsetIdx = Math.floor((currentTime / voiceover.duration) * n) + (i - 3) * 2;
      if (offsetIdx >= 0 && offsetIdx < n) {
        sample = Math.max(0.08, Math.min(1, (voiceover.peaks[offsetIdx] ?? 0) * 1.55));
      }
    } else {
      sample = 0.28 + 0.35 * Math.abs(Math.sin(currentTime * 4.2 + i * 0.85));
    }

    const wave = 0.65 + 0.35 * Math.sin(currentTime * 11 + i * 1.3);
    const h = Math.max(barW * 1.15, maxBarH * Math.max(0.14, sample * wave * (0.55 + shape * 0.45)));
    ctx.fillStyle = i % 2 === 1 ? accentInk : primaryInk;
    ctx.globalAlpha = i % 2 === 1 ? 0.95 : 0.72;
    ctx.beginPath();
    ctx.roundRect(startX + i * (barW + gap), midY - h / 2, barW, h, barW / 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Subtle corner channel handle watermark (e.g. @YourChannel).
 */
export function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  isDark: boolean,
  hasCaptions: boolean
): void {
  const clean = text.trim();
  if (!clean) return;
  const shortSide = Math.min(width, height);
  const fontSize = Math.max(12, Math.round(shortSide * 0.026));
  const padX = Math.round(shortSide * 0.032);
  const bottomOffset = hasCaptions ? Math.round(height * 0.145) : Math.round(shortSide * 0.038);

  ctx.save();
  ctx.font = `600 ${fontSize}px "DM Sans", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.globalAlpha = isDark ? 0.5 : 0.42;
  ctx.fillStyle = isDark ? '#F8FAFC' : '#18181B';
  ctx.fillText(clean, padX, height - bottomOffset);
  ctx.restore();
}

/**
 * Clean animated end card that fades smoothly over the final ~3.2s of the video.
 */
export function drawEndCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress01: number,
  title: string,
  subtitle: string,
  watermarkText: string,
  boardTheme: BoardTheme,
  primaryInk: string,
  accentInk: string,
  bgHex: string,
  isDark: boolean
): void {
  const t = Math.max(0, Math.min(1, progress01));
  if (t <= 0.005) return;

  const ease = t * t * (3 - 2 * t);
  const bgAlpha = Math.min(1, ease * 1.15);
  const shortSide = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;

  ctx.save();
  // Smooth fade into full board surface
  ctx.globalAlpha = bgAlpha * 0.96;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border frame
  const framePad = Math.round(shortSide * 0.065);
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(24,24,27,0.16)';
  ctx.lineWidth = Math.max(1.5, shortSide * 0.003);
  ctx.globalAlpha = ease * 0.9;
  ctx.beginPath();
  ctx.roundRect(framePad, framePad, width - framePad * 2, height - framePad * 2, 16);
  ctx.stroke();

  // Gentle vertical settle animation for text
  const shiftY = (1 - ease) * shortSide * 0.035;
  ctx.globalAlpha = Math.min(1, Math.max(0, (t - 0.1) / 0.55));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Main headline
  const heading = (title || 'Thanks for watching!').trim();
  const titleSize = Math.round(shortSide * 0.095);
  ctx.font = `700 ${titleSize}px "Patrick Hand", "DM Sans", sans-serif`;
  ctx.fillStyle = primaryInk;
  ctx.fillText(heading, cx, cy - shortSide * 0.065 + shiftY);

  // Hand-drawn accent underline
  const lineMaxW = Math.min(width * 0.52, ctx.measureText(heading).width + 24);
  const lineP = Math.min(1, Math.max(0, (t - 0.18) / 0.5));
  ctx.strokeStyle = accentInk;
  ctx.lineWidth = Math.max(3, shortSide * 0.008);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - lineMaxW / 2, cy + shiftY);
  ctx.quadraticCurveTo(cx, cy + shortSide * 0.012 + shiftY, cx - lineMaxW / 2 + lineMaxW * lineP, cy + shiftY);
  ctx.stroke();

  // Subtitle / CTA line
  const sub = (subtitle || 'Subscribe for more stories').trim();
  const subSize = Math.round(shortSide * 0.039);
  ctx.font = `500 ${subSize}px "DM Sans", sans-serif`;
  ctx.fillStyle = isDark ? 'rgba(244,244,240,0.85)' : 'rgba(39,39,42,0.82)';
  ctx.fillText(sub, cx, cy + shortSide * 0.075 + shiftY);

  // Clean subscribe pill badge
  const pillW = Math.round(shortSide * 0.28);
  const pillH = Math.round(shortSide * 0.078);
  const pillY = cy + shortSide * 0.14 + shiftY;
  ctx.fillStyle = boardTheme === 'blueprint' ? '#38BDF8' : accentInk;
  ctx.beginPath();
  ctx.roundRect(cx - pillW / 2, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = boardTheme === 'chalkboard' || boardTheme === 'blueprint' ? '#0F172A' : '#FFFFFF';
  ctx.font = `700 ${Math.round(shortSide * 0.032)}px "DM Sans", sans-serif`;
  ctx.fillText('SUBSCRIBE', cx, pillY + pillH / 2 + 1);

  // Optional channel handle underneath
  const handle = watermarkText.trim();
  if (handle) {
    ctx.globalAlpha = ease * 0.72;
    ctx.font = `600 ${Math.round(shortSide * 0.028)}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = primaryInk;
    ctx.fillText(handle, cx, pillY + pillH + shortSide * 0.065);
  }

  ctx.restore();
}
