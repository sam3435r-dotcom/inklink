import { type Scene } from '../types';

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
