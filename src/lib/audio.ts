import {
  type AspectRatio,
  type BackgroundMusicMeta,
  type Scene,
  type VideoClipMeta,
  type VoiceoverMeta,
} from '../types';

export async function decodeAudioPeaks(
  blob: Blob,
  barCount = 260
): Promise<{ duration: number; peaks: number[]; audioBuffer: AudioBuffer }> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
    const rawPeaks: number[] = [];

    let maxPeak = 0.001;
    for (let i = 0; i < barCount; i++) {
      const start = i * samplesPerBar;
      const end = Math.min(totalSamples, start + samplesPerBar);
      let sumSq = 0;
      let peak = 0;
      const step = Math.max(1, Math.floor((end - start) / 120));
      let count = 0;
      for (let j = start; j < end; j += step) {
        const val = Math.abs(channelData[j]);
        if (val > peak) peak = val;
        sumSq += val * val;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      const blended = peak * 0.55 + rms * 0.45;
      if (blended > maxPeak) maxPeak = blended;
      rawPeaks.push(blended);
    }

    const peaks = rawPeaks.map((p) => Math.round(Math.min(1, p / maxPeak) * 1000) / 1000);
    return {
      duration: Math.round(audioBuffer.duration * 100) / 100,
      peaks,
      audioBuffer,
    };
  } finally {
    void ctx.close();
  }
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatTimeShort(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function getTotalDuration(scenes: Scene[], voiceoverDuration?: number): number {
  const lastEnd = scenes.reduce((max, s) => Math.max(max, s.endTime), 0);
  if (voiceoverDuration && voiceoverDuration > 0) {
    return Math.max(voiceoverDuration, lastEnd);
  }
  return Math.max(1, lastEnd);
}

export function getActiveSceneIndex(scenes: Scene[], time: number): number {
  if (scenes.length === 0) return 0;
  for (let i = 0; i < scenes.length; i++) {
    if (time >= scenes[i].startTime && time < scenes[i].endTime) {
      return i;
    }
  }
  if (time >= scenes[scenes.length - 1].startTime) return scenes.length - 1;
  return 0;
}

export function rescaleScenesToDuration(scenes: Scene[], targetDuration: number): Scene[] {
  if (scenes.length === 0 || targetDuration <= 0) return scenes;
  const currentTotal = scenes.reduce((acc, s) => acc + Math.max(0.5, s.endTime - s.startTime), 0);
  if (currentTotal <= 0) return distributeScenesEvenly(scenes, targetDuration);

  let cursor = 0;
  return scenes.map((scene, idx) => {
    const share = Math.max(0.5, scene.endTime - scene.startTime) / currentTotal;
    const dur = share * targetDuration;
    const startTime = Math.round(cursor * 100) / 100;
    const endTime = idx === scenes.length - 1 ? Math.round(targetDuration * 100) / 100 : Math.round((cursor + dur) * 100) / 100;
    cursor = endTime;
    return { ...scene, startTime, endTime: Math.max(startTime + 0.5, endTime) };
  });
}

export function distributeScenesEvenly(scenes: Scene[], targetDuration: number): Scene[] {
  if (scenes.length === 0) return scenes;
  const total = Math.max(scenes.length * 1.5, targetDuration);
  const per = total / scenes.length;
  return scenes.map((scene, idx) => ({
    ...scene,
    startTime: Math.round(idx * per * 100) / 100,
    endTime: idx === scenes.length - 1 ? Math.round(total * 100) / 100 : Math.round((idx + 1) * per * 100) / 100,
  }));
}

/**
 * Estimates spoken weight for a scene based on narration word lengths, numbers,
 * and natural punctuation pauses so proportional cuts match real speech cadence.
 */
function estimateSpeechWeight(scene: Scene): number {
  const text = (scene.narration || scene.textCue || scene.title || '').trim();
  if (!text) return 2;
  const words = text.split(/\s+/).filter(Boolean);
  let weight = 0;
  for (const raw of words) {
    const clean = raw.replace(/[^a-zA-Z0-9]/g, '');
    if (!clean) continue;
    if (/\d/.test(clean)) {
      weight += 2.1; // Numbers like "12,500+" or "2026" take longer to speak
    } else {
      weight += Math.max(0.75, Math.min(2.1, clean.length / 4.8));
    }
    if (/[.!?;:]/.test(raw)) weight += 0.85;
    else if (/[,—–]/.test(raw)) weight += 0.45;
  }
  return Math.max(2, weight);
}

/**
 * Smartly aligns every scene's startTime / endTime to the exact seconds of a
 * voiceover by combining narration word-length weights with real quiet pause
 * valleys detected in the audio waveform peaks.
 */
export function syncScenesToVoiceover(
  scenes: Scene[],
  voiceoverDuration: number,
  peaks?: number[]
): Scene[] {
  if (scenes.length === 0 || !Number.isFinite(voiceoverDuration) || voiceoverDuration <= 0) {
    return scenes;
  }
  const totalDur = Math.round(voiceoverDuration * 100) / 100;
  if (scenes.length === 1) {
    return [{ ...scenes[0], startTime: 0, endTime: totalDur }];
  }

  const weights = scenes.map(estimateSpeechWeight);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const minSceneDur = Math.min(1.0, totalDur / (scenes.length * 1.4));

  // Detect active spoken span so leading/trailing silence doesn't shift cuts early/late
  let speechStart = 0;
  let speechEnd = totalDur;
  const hasPeaks = Boolean(peaks && peaks.length >= 16);
  if (hasPeaks && peaks) {
    const n = peaks.length;
    const firstActive = peaks.findIndex((p) => p >= 0.09);
    let lastActive = -1;
    for (let i = n - 1; i >= 0; i--) {
      if (peaks[i] >= 0.09) {
        lastActive = i;
        break;
      }
    }
    if (firstActive >= 0 && lastActive > firstActive + 4) {
      speechStart = Math.max(0, (firstActive / n) * totalDur);
      speechEnd = Math.min(totalDur, ((lastActive + 1) / n) * totalDur);
    }
  }
  const activeSpan = Math.max(totalDur * 0.5, speechEnd - speechStart);
  const avgSceneDur = activeSpan / scenes.length;
  const searchWindowSec = Math.min(2.4, Math.max(1.0, avgSceneDur * 0.36));

  // Choose optimal cut timestamps snapping near expected word boundaries to quiet pauses
  const cuts: number[] = [0];
  let cumWeight = 0;

  for (let i = 0; i < scenes.length - 1; i++) {
    cumWeight += weights[i];
    const remainingScenes = scenes.length - 1 - i;
    const minCut = cuts[i] + minSceneDur;
    const maxCut = totalDur - remainingScenes * minSceneDur;
    const rawExpected = speechStart + (cumWeight / totalWeight) * activeSpan;
    const expected = Math.max(minCut, Math.min(maxCut, rawExpected));

    let chosen = expected;
    if (hasPeaks && peaks && maxCut > minCut + 0.05) {
      const n = peaks.length;
      const winStart = Math.max(minCut, expected - searchWindowSec);
      const winEnd = Math.min(maxCut, expected + searchWindowSec);
      const iStart = Math.max(1, Math.floor((winStart / totalDur) * n));
      const iEnd = Math.min(n - 2, Math.ceil((winEnd / totalDur) * n));

      let bestScore = Infinity;
      let bestSec = expected;
      for (let idx = iStart; idx <= iEnd; idx++) {
        // Smoothed local energy so we find genuine pauses instead of 1-frame dips
        const localEnergy =
          (peaks[idx - 1] * 0.25 + peaks[idx] * 0.5 + peaks[idx + 1] * 0.25);
        const sec = (idx / n) * totalDur;
        const distNorm = Math.abs(sec - expected) / Math.max(0.5, searchWindowSec);
        // Strong preference for quiet valleys while staying close to the caption boundary
        const score = localEnergy + distNorm * 0.16;
        if (score < bestScore) {
          bestScore = score;
          bestSec = sec;
        }
      }
      chosen = Math.max(minCut, Math.min(maxCut, bestSec));
    }

    cuts.push(Math.round(chosen * 100) / 100);
  }
  cuts.push(totalDur);

  return scenes.map((scene, idx) => ({
    ...scene,
    startTime: cuts[idx],
    endTime: Math.max(cuts[idx] + 0.2, cuts[idx + 1]),
  }));
}

export function splitNarrationToCaption(text: string, progress: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const chunkSize = 11;
  if (words.length <= chunkSize) return words.join(' ');
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize).join(' '));
  }
  const idx = Math.min(chunks.length - 1, Math.max(0, Math.floor(progress * chunks.length)));
  return chunks[idx];
}

/**
 * Shared canvas dimensions for YouTube (16:9), Shorts/Reels/TikTok (9:16), and Square (1:1).
 */
export function getCanvasDimensions(
  aspectRatio: AspectRatio = '16:9',
  resolution: '720p' | '1080p' = '720p'
): { width: number; height: number } {
  if (aspectRatio === '9:16') {
    return resolution === '1080p' ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
  if (aspectRatio === '1:1') {
    return resolution === '1080p' ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  }
  return resolution === '1080p' ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

/**
 * Computes exact source timestamp inside an external video clip accounting for
 * trim-in, trim-out, playback speed, and looping.
 */
export function getClipSourceTime(
  clipMeta: VideoClipMeta,
  timelineTime: number,
  fallbackDuration?: number
): number {
  const rawDur = Math.max(0.2, clipMeta.duration || fallbackDuration || 10);
  const trimStart = Math.max(0, Math.min(rawDur - 0.1, clipMeta.trimStart || 0));
  const trimEnd = Math.max(trimStart + 0.2, Math.min(rawDur, clipMeta.trimEnd ?? rawDur));
  const windowDur = Math.max(0.2, trimEnd - trimStart);
  const speed = Math.max(0.5, Math.min(2, clipMeta.playbackSpeed ?? 1));
  const elapsed = Math.max(0, timelineTime - clipMeta.startTime) * speed;

  if (clipMeta.loop) {
    return trimStart + (elapsed % windowDur);
  }
  return Math.min(trimEnd, trimStart + elapsed);
}

/**
 * Computes background music gain at any timeline timestamp including fade-in,
 * fade-out, and automatic voiceover ducking based on decoded waveform energy.
 */
export function getMusicGainAtTime(
  musicMeta: BackgroundMusicMeta,
  voiceover: VoiceoverMeta | undefined,
  currentTime: number,
  totalDuration: number
): number {
  if (musicMeta.muted) return 0;
  let gain = Math.max(0, Math.min(1, musicMeta.volume));

  if (musicMeta.fadeIn && currentTime < 1.8) {
    gain *= Math.max(0, Math.min(1, currentTime / 1.8));
  }
  const remaining = totalDuration - currentTime;
  if (musicMeta.fadeOut && remaining < 2.5 && remaining >= 0) {
    gain *= Math.max(0, remaining / 2.5);
  }

  // Smooth voiceover auto-ducking using a short lookaround window over voiceover peaks
  if (musicMeta.autoDuck && voiceover?.peaks?.length && voiceover.duration > 0) {
    const peaks = voiceover.peaks;
    const centerIdx = Math.floor((currentTime / voiceover.duration) * peaks.length);
    let localEnergy = 0;
    let count = 0;
    for (let i = Math.max(0, centerIdx - 3); i <= Math.min(peaks.length - 1, centerIdx + 3); i++) {
      localEnergy = Math.max(localEnergy, peaks[i]);
      count++;
    }
    if (count > 0) {
      const duckTarget = Math.max(0.15, Math.min(0.75, musicMeta.duckLevel ?? 0.3));
      const speechThreshold = 0.085;
      const speechStrength = Math.max(0, Math.min(1, (localEnergy - speechThreshold) / 0.14));
      const duckFactor = 1 - speechStrength * (1 - duckTarget);
      gain *= duckFactor;
    }
  }

  return gain;
}

