import { type VoiceoverTunePreset, type VoiceoverTuneSettings } from '../types';
import { decodeAudioPeaks } from './audio';

export const VOICEOVER_TUNE_PRESETS: Array<{
  id: VoiceoverTunePreset;
  label: string;
  description: string;
  settings: VoiceoverTuneSettings;
}> = [
  {
    id: 'original',
    label: 'Original',
    description: 'Unprocessed raw recording with no noise reduction or EQ.',
    settings: {
      preset: 'original',
      noiseReduction: 0,
      warmthDb: 0,
      clarityDb: 0,
      deHarshHz: 16000,
      compression: 0,
      normalize: false,
    },
  },
  {
    id: 'podcast-clean',
    label: 'Podcast Clean',
    description: 'Removes room hum and pauses while adding crisp vocal presence.',
    settings: {
      preset: 'podcast-clean',
      noiseReduction: 55,
      warmthDb: 2.5,
      clarityDb: 3.5,
      deHarshHz: 11500,
      compression: 52,
      normalize: true,
    },
  },
  {
    id: 'warm-studio',
    label: 'Warm Studio',
    description: 'Full radio-style chest warmth, smooth highs, and steady leveling.',
    settings: {
      preset: 'warm-studio',
      noiseReduction: 42,
      warmthDb: 4.5,
      clarityDb: 1.5,
      deHarshHz: 9500,
      compression: 60,
      normalize: true,
    },
  },
  {
    id: 'crisp-clarity',
    label: 'Crisp Clarity',
    description: 'Brighter speech articulation ideal for fast educational videos.',
    settings: {
      preset: 'crisp-clarity',
      noiseReduction: 50,
      warmthDb: 1,
      clarityDb: 5,
      deHarshHz: 13000,
      compression: 48,
      normalize: true,
    },
  },
  {
    id: 'heavy-noise-cut',
    label: 'Heavy Noise Cut',
    description: 'Aggressive fan/background hiss reduction for noisy rooms.',
    settings: {
      preset: 'heavy-noise-cut',
      noiseReduction: 82,
      warmthDb: 1.5,
      clarityDb: 3,
      deHarshHz: 8500,
      compression: 65,
      normalize: true,
    },
  },
  {
    id: 'deep-doc',
    label: 'Deep Documentary',
    description: 'Rich cinematic low-end authority with calm, smooth highs.',
    settings: {
      preset: 'deep-doc',
      noiseReduction: 48,
      warmthDb: 6.5,
      clarityDb: 2.0,
      deHarshHz: 8800,
      compression: 68,
      normalize: true,
    },
  },
  {
    id: 'fast-shorts',
    label: 'Fast Shorts',
    description: 'Punchy, loud, bright voice tailored to scroll-stopping vertical clips.',
    settings: {
      preset: 'fast-shorts',
      noiseReduction: 60,
      warmthDb: 1.5,
      clarityDb: 6.0,
      deHarshHz: 13800,
      compression: 76,
      normalize: true,
    },
  },
  {
    id: 'stadium-hype',
    label: 'Stadium Hype',
    description: 'High-energy broadcast presence built for sports & commentary.',
    settings: {
      preset: 'stadium-hype',
      noiseReduction: 52,
      warmthDb: 4.0,
      clarityDb: 5.5,
      deHarshHz: 12800,
      compression: 82,
      normalize: true,
    },
  },
];

export const DEFAULT_TUNE_SETTINGS: VoiceoverTuneSettings = VOICEOVER_TUNE_PRESETS[1].settings;

/**
 * Mixes an AudioBuffer cleanly down to mono Float32Array samples.
 */
function downmixToMono(buffer: AudioBuffer): Float32Array {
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
    for (let i = 0; i < len; i++) {
      mono[i] += ch[i] * scale;
    }
  }
  return mono;
}

/**
 * Soft adaptive downward expander / noise gate to attenuate room hiss & fan noise
 * between spoken phrases without chopping word tails.
 */
function applyAdaptiveNoiseGate(
  samples: Float32Array,
  sampleRate: number,
  amount0to100: number
): Float32Array {
  const strength = Math.max(0, Math.min(1, amount0to100 / 100));
  if (strength <= 0.01) return samples;

  const frameSize = Math.max(128, Math.round(sampleRate * 0.015)); // 15ms frames
  const numFrames = Math.ceil(samples.length / frameSize);
  const rmsList = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameSize;
    const end = Math.min(samples.length, start + frameSize);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      sumSq += samples[i] * samples[i];
    }
    rmsList[f] = Math.sqrt(sumSq / Math.max(1, end - start));
  }

  // Estimate room noise floor as 18th percentile of active-ish low frames
  const sorted = Array.from(rmsList).sort((a, b) => a - b);
  const p18 = sorted[Math.floor(sorted.length * 0.18)] ?? 0.004;
  const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 0.15;

  // Threshold slightly above measured noise floor, bounded away from loud voice
  const threshold = Math.min(p90 * 0.28, Math.max(0.006, p18 * (1.7 + strength * 2.2)));
  const floorGain = 1 - strength * 0.88; // attenuate silence up to ~18 dB at 100%

  const out = new Float32Array(samples.length);
  const attackCoeff = Math.exp(-1 / (sampleRate * 0.006)); // 6ms fast open
  const releaseCoeff = Math.exp(-1 / (sampleRate * 0.11)); // 110ms smooth close
  let currentGain = 1;

  for (let i = 0; i < samples.length; i++) {
    const f = Math.min(numFrames - 1, Math.floor(i / frameSize));
    const level = rmsList[f];
    let targetGain = 1;
    if (level < threshold) {
      const ratio = Math.max(0, level / Math.max(0.0001, threshold));
      // Smooth knee curve
      targetGain = floorGain + (1 - floorGain) * Math.pow(ratio, 1.8 + strength * 1.4);
    }
    if (targetGain > currentGain) {
      currentGain = attackCoeff * currentGain + (1 - attackCoeff) * targetGain;
    } else {
      currentGain = releaseCoeff * currentGain + (1 - releaseCoeff) * targetGain;
    }
    out[i] = samples[i] * currentGain;
  }

  return out;
}

/**
 * Peak-normalize samples cleanly to -1.0 dBFS with soft limiter protection.
 */
function normalizeSamples(samples: Float32Array, targetPeak = 0.891): void {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  if (peak < 0.005) return;
  const gain = Math.min(6, targetPeak / peak);
  for (let i = 0; i < samples.length; i++) {
    let v = samples[i] * gain;
    if (v > 0.98) v = 0.98;
    else if (v < -0.98) v = -0.98;
    samples[i] = v;
  }
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function floatSamplesToWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Full offline vocal cleanup & enhancement pipeline:
 * High-pass rumble cut -> Vocal EQ (warmth + clarity) -> De-harsh low-pass -> Compression -> Noise gate -> Normalize
 */
export async function tuneVoiceoverBlob(
  rawBlob: Blob,
  settings: VoiceoverTuneSettings
): Promise<{ blob: Blob; duration: number; peaks: number[] }> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const tempCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    const ab = await rawBlob.arrayBuffer();
    decoded = await tempCtx.decodeAudioData(ab.slice(0));
  } finally {
    void tempCtx.close();
  }

  const targetRate = Math.min(44100, decoded.sampleRate);
  const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
  const monoInput = downmixToMono(decoded);

  // If raw sample rate differs, let OfflineAudioContext resample via source buffer
  const offline = new OfflineAudioContext(1, frameCount, targetRate);
  const srcBuffer = offline.createBuffer(1, monoInput.length, decoded.sampleRate);
  srcBuffer.getChannelData(0).set(monoInput);

  const source = offline.createBufferSource();
  source.buffer = srcBuffer;

  let node: AudioNode = source;

  // 1. High-pass rumble filter (removes AC hum, desk bumps, plosives)
  const hp = offline.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 55 + (settings.noiseReduction / 100) * 80; // 55–135 Hz
  hp.Q.value = 0.72;
  node.connect(hp);
  node = hp;

  // 2. Warmth peaking EQ (body around 180 Hz)
  if (Math.abs(settings.warmthDb) > 0.1) {
    const warmth = offline.createBiquadFilter();
    warmth.type = 'peaking';
    warmth.frequency.value = 180;
    warmth.Q.value = 1.0;
    warmth.gain.value = settings.warmthDb;
    node.connect(warmth);
    node = warmth;
  }

  // 3. Clarity / presence peaking EQ (intelligibility around 3.4 kHz)
  if (Math.abs(settings.clarityDb) > 0.1) {
    const clarity = offline.createBiquadFilter();
    clarity.type = 'peaking';
    clarity.frequency.value = 3400;
    clarity.Q.value = 1.15;
    clarity.gain.value = settings.clarityDb;
    node.connect(clarity);
    node = clarity;
  }

  // 4. Gentle low-pass de-harsh / hiss filter
  if (settings.deHarshHz < 15500) {
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(4500, settings.deHarshHz);
    lp.Q.value = 0.65;
    node.connect(lp);
    node = lp;
  }

  // 5. Vocal leveling compressor
  if (settings.compression > 2) {
    const amt = settings.compression / 100;
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -12 - amt * 18; // -12 to -30 dB
    comp.knee.value = 16;
    comp.ratio.value = 1.8 + amt * 4.2; // 1.8:1 to 6:1
    comp.attack.value = 0.008;
    comp.release.value = 0.14;
    node.connect(comp);
    node = comp;
  }

  node.connect(offline.destination);
  source.start(0);

  const rendered = await offline.startRendering();
  let samples: Float32Array = new Float32Array(rendered.getChannelData(0));

  // 6. Adaptive room-noise gate / expander
  if (settings.noiseReduction > 0) {
    samples = applyAdaptiveNoiseGate(samples, targetRate, settings.noiseReduction);
  }

  // 7. Peak normalize to -1.0 dB
  if (settings.normalize) {
    normalizeSamples(samples, 0.891);
  }

  const wavBlob = floatSamplesToWavBlob(samples, targetRate);
  const { duration, peaks } = await decodeAudioPeaks(wavBlob);
  return { blob: wavBlob, duration, peaks };
}
