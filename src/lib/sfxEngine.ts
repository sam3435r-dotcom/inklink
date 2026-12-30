import { type ProjectSettings, type Scene } from '../types';
import { extractStoryBeats } from './storyBeats';

let sharedNoiseBuffer: WeakMap<BaseAudioContext, AudioBuffer> = new WeakMap();

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const existing = sharedNoiseBuffer.get(ctx);
  if (existing) return existing;
  const duration = 2.0;
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Pink-ish soft filtered noise for organic marker & whoosh textures
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 0.9));
  }
  sharedNoiseBuffer.set(ctx, buffer);
  return buffer;
}

function triggerWhoosh(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  vol: number
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.4, when);
  filter.frequency.setValueAtTime(220, when);
  filter.frequency.exponentialRampToValueAtTime(1450, when + 0.14);
  filter.frequency.exponentialRampToValueAtTime(280, when + 0.34);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol * 0.24, when + 0.11);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.36);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(when);
  src.stop(when + 0.4);
}

function triggerMarkerScribble(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  duration: number,
  vol: number
): void {
  const dur = Math.max(0.18, Math.min(1.6, duration));
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2100 + Math.random() * 550, when);
  filter.Q.setValueAtTime(2.6, when);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol * 0.11, when + 0.04);
  gain.gain.setValueAtTime(vol * 0.085, when + dur * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(when);
  src.stop(when + dur + 0.04);
}

function triggerPopDing(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  vol: number,
  pitchBoost = 0
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  const base = 560 + pitchBoost * 85;
  osc.frequency.setValueAtTime(base * 0.72, when);
  osc.frequency.exponentialRampToValueAtTime(base * 1.18, when + 0.055);
  osc.frequency.exponentialRampToValueAtTime(base, when + 0.16);

  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol * 0.18, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + 0.25);
}

function triggerHookRiser(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  vol: number
): void {
  // Subtle cinematic 2.6s opening swell + warm root tone
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(2.0, when);
  filter.frequency.setValueAtTime(140, when);
  filter.frequency.exponentialRampToValueAtTime(1800, when + 2.2);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.0001, when);
  nGain.gain.linearRampToValueAtTime(vol * 0.18, when + 1.9);
  nGain.gain.exponentialRampToValueAtTime(0.0001, when + 2.65);

  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(dest);
  src.start(when);
  src.stop(when + 2.7);

  // Soft warm chime hit at t + 2.1s
  const notes = [261.63, 392.0]; // C4 + G4 fifth
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when + 1.85 + i * 0.06);
    g.gain.setValueAtTime(0.0001, when + 1.85 + i * 0.06);
    g.gain.linearRampToValueAtTime(vol * 0.14, when + 1.94 + i * 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 3.05);
    osc.connect(g);
    g.connect(dest);
    osc.start(when + 1.85 + i * 0.06);
    osc.stop(when + 3.15);
  });
}

function triggerOutroChime(
  ctx: BaseAudioContext,
  dest: AudioNode,
  when: number,
  vol: number
): void {
  const chord = [261.63, 329.63, 392.0, 523.25]; // Warm C major arpeggio
  chord.forEach((freq, i) => {
    const t = when + i * 0.11;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol * 0.13, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 1.6);
  });
}

export interface SfxCue {
  time: number;
  kind: 'hook' | 'outro' | 'whoosh' | 'scribble' | 'pop';
  duration?: number;
  pitchBoost?: number;
}

/**
 * Builds the exact list of timeline SFX & sting cues for a project.
 */
export function buildProjectSfxCues(
  scenes: Scene[],
  totalDuration: number,
  settings: ProjectSettings
): SfxCue[] {
  const cues: SfxCue[] = [];
  if (settings.hookOutroSting) {
    cues.push({ time: 0.02, kind: 'hook' });
    if (totalDuration > 4.5) {
      cues.push({ time: Math.max(2.0, totalDuration - 2.3), kind: 'outro' });
    }
  }
  if (!settings.sfxEnabled) return cues;

  scenes.forEach((scene, idx) => {
    const dur = Math.max(0.5, scene.endTime - scene.startTime);
    if (idx > 0) {
      cues.push({ time: Math.max(0, scene.startTime - 0.12), kind: 'whoosh' });
    }
    // Gentle marker scribble accent near start of drawing
    if (settings.drawSpeed !== 'instant') {
      cues.push({
        time: scene.startTime + 0.18,
        kind: 'scribble',
        duration: Math.min(0.85, dur * 0.22),
      });
    }
    // Subtle pop/ding synced to caption story beats
    if (settings.showStoryBeats !== false && scene.narration) {
      const beats = extractStoryBeats(scene.narration, 4);
      beats.forEach((beat, bIdx) => {
        cues.push({
          time: scene.startTime + beat.triggerAt * dur,
          kind: 'pop',
          pitchBoost: bIdx % 3,
        });
      });
    }
  });

  cues.sort((a, b) => a.time - b.time);
  return cues;
}

/**
 * Schedules all project SFX & stings directly onto any Web Audio context
 * (works seamlessly for real-time export mixing!).
 */
export function scheduleProjectSfx(
  ctx: BaseAudioContext,
  dest: AudioNode,
  scenes: Scene[],
  totalDuration: number,
  settings: ProjectSettings,
  startOffsetSec = 0
): () => void {
  const vol = Math.max(0, Math.min(1, settings.sfxVolume ?? 0.35));
  if (vol <= 0.001 || (!settings.sfxEnabled && !settings.hookOutroSting)) {
    return () => {};
  }

  const bus = ctx.createGain();
  bus.gain.value = 1;
  bus.connect(dest);

  const now = ctx.currentTime + 0.04;
  const cues = buildProjectSfxCues(scenes, totalDuration, settings);

  for (const cue of cues) {
    if (cue.time < startOffsetSec - 0.05) continue;
    const when = now + Math.max(0, cue.time - startOffsetSec);
    if (cue.kind === 'hook') triggerHookRiser(ctx, bus, when, vol);
    else if (cue.kind === 'outro') triggerOutroChime(ctx, bus, when, vol);
    else if (cue.kind === 'whoosh') triggerWhoosh(ctx, bus, when, vol);
    else if (cue.kind === 'scribble') triggerMarkerScribble(ctx, bus, when, cue.duration ?? 0.55, vol);
    else if (cue.kind === 'pop') triggerPopDing(ctx, bus, when, vol, cue.pitchBoost ?? 0);
  }

  return () => {
    try {
      bus.disconnect();
    } catch {
      // ignore
    }
  };
}

let liveAudioCtx: AudioContext | null = null;

function ensureLiveCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!liveAudioCtx || liveAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    liveAudioCtx = new AudioCtx();
  }
  if (liveAudioCtx.state === 'suspended') {
    void liveAudioCtx.resume().catch(() => {});
  }
  return liveAudioCtx;
}

/**
 * Plays a single synthesized SFX cue immediately during live Preview playback.
 */
export function playLiveSfxCue(cue: SfxCue, volume: number): void {
  const vol = Math.max(0, Math.min(1, volume));
  if (vol <= 0.001) return;
  const ctx = ensureLiveCtx();
  if (!ctx) return;
  const now = ctx.currentTime + 0.01;
  if (cue.kind === 'hook') triggerHookRiser(ctx, ctx.destination, now, vol);
  else if (cue.kind === 'outro') triggerOutroChime(ctx, ctx.destination, now, vol);
  else if (cue.kind === 'whoosh') triggerWhoosh(ctx, ctx.destination, now, vol);
  else if (cue.kind === 'scribble') triggerMarkerScribble(ctx, ctx.destination, now, cue.duration ?? 0.55, vol);
  else if (cue.kind === 'pop') triggerPopDing(ctx, ctx.destination, now, vol, cue.pitchBoost ?? 0);
}
