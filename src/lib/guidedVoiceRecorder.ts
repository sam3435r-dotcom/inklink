import { type Scene } from '../types';
import { decodeAudioPeaks } from './audio';
import {
  DEFAULT_TUNE_SETTINGS,
  floatSamplesToWavBlob,
  tuneVoiceoverBlob,
} from './audioProcessor';

export interface ProcessedTake {
  blob: Blob;
  duration: number;
}

/**
 * Downmixes an AudioBuffer cleanly to mono Float32 samples.
 */
function toMono(buffer: AudioBuffer): Float32Array {
  const len = buffer.length;
  const mono = new Float32Array(len);
  const channels = buffer.numberOfChannels;
  if (channels === 1) {
    mono.set(buffer.getChannelData(0));
    return mono;
  }
  const scale = 1 / channels;
  for (let c = 0; c < channels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) mono[i] += ch[i] * scale;
  }
  return mono;
}

/**
 * Simple linear resampler so takes recorded at different rates stitch cleanly.
 */
function resampleMono(
  samples: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcIdx - i0;
    out[i] = samples[i0] * (1 - frac) + samples[i1] * frac;
  }
  return out;
}

/**
 * Trims leading and trailing room silence while keeping natural breathing padding
 * so word onsets and tails never sound clipped.
 */
export function trimSilence(
  samples: Float32Array,
  sampleRate: number,
  leadPadSec = 0.08,
  trailPadSec = 0.14
): Float32Array {
  if (samples.length === 0) return samples;

  const frameSize = Math.max(128, Math.round(sampleRate * 0.015));
  const numFrames = Math.ceil(samples.length / frameSize);
  const rms = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameSize;
    const end = Math.min(samples.length, start + frameSize);
    let sumSq = 0;
    for (let i = start; i < end; i++) sumSq += samples[i] * samples[i];
    rms[f] = Math.sqrt(sumSq / Math.max(1, end - start));
  }

  const sorted = Array.from(rms).sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] ?? 0.004;
  const loudRef = sorted[Math.floor(sorted.length * 0.92)] ?? 0.08;
  // Adaptive threshold well above room hum, bounded safely below soft speech
  const threshold = Math.min(
    Math.max(0.014, loudRef * 0.14),
    Math.max(0.008, noiseFloor * 2.8)
  );

  let firstFrame = -1;
  let lastFrame = -1;
  for (let f = 0; f < numFrames; f++) {
    if (rms[f] >= threshold) {
      if (firstFrame === -1) firstFrame = f;
      lastFrame = f;
    }
  }

  if (firstFrame === -1 || lastFrame === -1) {
    // Recording was near-silent — return untouched
    return samples;
  }

  const leadPad = Math.round(leadPadSec * sampleRate);
  const trailPad = Math.round(trailPadSec * sampleRate);
  const startSample = Math.max(0, firstFrame * frameSize - leadPad);
  const endSample = Math.min(samples.length, (lastFrame + 1) * frameSize + trailPad);

  if (endSample - startSample < Math.round(sampleRate * 0.2)) {
    return samples;
  }
  return samples.slice(startSample, endSample);
}

/**
 * Decodes an arbitrary recorded Blob into mono Float32 samples at its native sampleRate.
 */
async function decodeTake(blob: Blob): Promise<{ samples: Float32Array; sampleRate: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const ab = await blob.arrayBuffer();
    const buffer = await ctx.decodeAudioData(ab.slice(0));
    return { samples: toMono(buffer), sampleRate: buffer.sampleRate };
  } finally {
    void ctx.close();
  }
}

/**
 * Prepares a single recorded scene take for instant preview playback.
 */
export async function processSingleTake(
  rawBlob: Blob,
  autoTrim: boolean
): Promise<ProcessedTake> {
  const { samples, sampleRate } = await decodeTake(rawBlob);
  const processed = autoTrim ? trimSilence(samples, sampleRate) : samples;
  const wavBlob = floatSamplesToWavBlob(processed, sampleRate);
  return {
    blob: wavBlob,
    duration: Math.max(0.2, processed.length / sampleRate),
  };
}

/**
 * Stitches individual per-scene recordings into one unified master voiceover WAV
 * and computes exact sample-accurate startTime / endTime for every scene.
 * Optionally applies Podcast Clean studio cleanup & noise reduction.
 */
export async function assembleSceneTakes(
  scenes: Scene[],
  takes: Record<string, Blob>,
  options: {
    autoTrim: boolean;
    autoClean: boolean;
    gapSec?: number;
  }
): Promise<{
  blob: Blob;
  duration: number;
  peaks: number[];
  updatedScenes: Scene[];
}> {
  const targetRate = 44100;
  const gapSec = options.gapSec ?? 0.28;
  const gapSamples = Math.round(gapSec * targetRate);
  const fadeSamples = Math.round(0.012 * targetRate); // tiny 12ms anti-click fade

  const segments: Float32Array[] = [];
  const updatedScenes: Scene[] = [];
  let cursorSamples = 0;

  for (let idx = 0; idx < scenes.length; idx++) {
    const scene = scenes[idx];
    const takeBlob = takes[scene.id];
    const startSec = Math.round((cursorSamples / targetRate) * 100) / 100;

    let clip: Float32Array;
    if (takeBlob) {
      const decoded = await decodeTake(takeBlob);
      const resampled = resampleMono(decoded.samples, decoded.sampleRate, targetRate);
      clip = options.autoTrim ? trimSilence(resampled, targetRate) : resampled;
      // Apply gentle 12ms fade-in/out to eliminate clicks at scene joins
      const fLen = Math.min(fadeSamples, Math.floor(clip.length / 4));
      for (let i = 0; i < fLen; i++) {
        const gain = i / Math.max(1, fLen);
        clip[i] *= gain;
        clip[clip.length - 1 - i] *= gain;
      }
    } else {
      // Unrecorded scene: keep a silent slot matching its current timeline duration
      const fallbackDur = Math.max(1.5, scene.endTime - scene.startTime);
      clip = new Float32Array(Math.round(fallbackDur * targetRate));
    }

    segments.push(clip);
    cursorSamples += clip.length;

    const addGap = idx < scenes.length - 1 && gapSamples > 0;
    if (addGap) {
      segments.push(new Float32Array(gapSamples));
      cursorSamples += gapSamples;
    }

    const endSec = Math.max(
      startSec + 0.5,
      Math.round((cursorSamples / targetRate) * 100) / 100
    );
    updatedScenes.push({
      ...scene,
      startTime: startSec,
      endTime: endSec,
    });
  }

  const totalLen = segments.reduce((sum, s) => sum + s.length, 0);
  const master = new Float32Array(Math.max(1, totalLen));
  let offset = 0;
  for (const seg of segments) {
    master.set(seg, offset);
    offset += seg.length;
  }

  const rawMasterBlob = floatSamplesToWavBlob(master, targetRate);

  if (options.autoClean) {
    const cleaned = await tuneVoiceoverBlob(rawMasterBlob, DEFAULT_TUNE_SETTINGS);
    return {
      blob: cleaned.blob,
      duration: cleaned.duration,
      peaks: cleaned.peaks,
      updatedScenes,
    };
  }

  const { duration, peaks } = await decodeAudioPeaks(rawMasterBlob);
  return {
    blob: rawMasterBlob,
    duration,
    peaks,
    updatedScenes,
  };
}
