import { type ProjectSettings, type VideoProject } from '../types';
import {
  formatSrtTime,
  formatTime,
  getActiveSceneIndex,
  getClipSourceTime,
  getMusicGainAtTime,
  getTotalDuration,
} from './audio';
import {
  disposeProjectSceneVideos,
  extractVideoElementsMap,
  loadProjectSceneVideos,
} from './sceneVideoPool';
import { scheduleProjectSfx } from './sfxEngine';
import { renderWhiteboardFrame } from './whiteboardRenderer';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 56) || 'whiteboard-video'
  );
}

export function exportScriptFile(project: VideoProject, format: 'txt' | 'md'): void {
  const slug = slugify(project.title);
  const lines: string[] = [];

  if (format === 'md') {
    lines.push(`# ${project.title}`);
    lines.push('');
    lines.push(`**Niche:** ${project.niche} · **Tone:** ${project.tone} · **Scenes:** ${project.scenes.length}`);
    if (project.hookSummary) lines.push('', `> ${project.hookSummary}`);
    lines.push('');
    project.scenes.forEach((s, i) => {
      lines.push(`## Scene ${i + 1}: ${s.title} (${formatTime(s.startTime)} – ${formatTime(s.endTime)})`);
      if (s.textCue) lines.push(`**On-Screen Cue:** ${s.textCue}`);
      lines.push(`**Sketch:** ${s.sketchDescription || '—'}`);
      lines.push('', s.narration, '');
    });
  } else {
    lines.push(project.title.toUpperCase());
    lines.push(`${project.niche} | ${project.tone} | ${project.scenes.length} scenes`);
    lines.push('='.repeat(52), '');
    project.scenes.forEach((s, i) => {
      lines.push(`[${formatTime(s.startTime)} - ${formatTime(s.endTime)}] SCENE ${i + 1}: ${s.title}`);
      if (s.textCue) lines.push(`Text cue: ${s.textCue}`);
      lines.push(`Sketch: ${s.sketchDescription || '-'}`);
      lines.push(`Narration: ${s.narration}`, '');
    });
  }

  triggerDownload(
    new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
    `${slug}-script.${format}`
  );
}

function csvCell(val: string | number): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportShotListCsv(project: VideoProject): void {
  const header = ['Scene', 'Title', 'Start', 'End', 'Duration (s)', 'Text Cue', 'Sketch Description', 'Narration'];
  const rows = project.scenes.map((s, i) => [
    i + 1,
    s.title,
    formatTime(s.startTime),
    formatTime(s.endTime),
    (Math.max(0, s.endTime - s.startTime)).toFixed(1),
    s.textCue,
    s.sketchDescription,
    s.narration,
  ]);

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  triggerDownload(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `${slugify(project.title)}-shot-list.csv`
  );
}

export function exportSrtCaptions(project: VideoProject): void {
  const entries: string[] = [];
  let index = 1;

  project.scenes.forEach((scene) => {
    const words = scene.narration.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return;
    const chunkSize = 11;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(' '));
    }
    const dur = Math.max(0.5, scene.endTime - scene.startTime);
    const chunkDur = dur / chunks.length;

    chunks.forEach((chunk, cIdx) => {
      const start = scene.startTime + cIdx * chunkDur;
      const end = scene.startTime + (cIdx + 1) * chunkDur;
      entries.push(`${index}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${chunk}`);
      index++;
    });
  });

  triggerDownload(
    new Blob([entries.join('\n\n') + '\n'], { type: 'application/x-subrip;charset=utf-8' }),
    `${slugify(project.title)}-captions.srt`
  );
}

export function exportProjectJson(project: VideoProject): void {
  triggerDownload(
    new Blob([JSON.stringify(project, null, 2)], { type: 'application/json;charset=utf-8' }),
    `${slugify(project.title)}-project.json`
  );
}

export function exportTemplateJson(template: { name: string } & Record<string, unknown>): void {
  triggerDownload(
    new Blob([JSON.stringify(template, null, 2)], { type: 'application/json;charset=utf-8' }),
    `${slugify(template.name)}-template.json`
  );
}

export interface VideoExportOptions {
  project: VideoProject;
  settings: ProjectSettings;
  audioBlob: Blob | null;
  musicBlob: Blob | null;
  clipBlob?: Blob | null;
  width: number;
  height: number;
  onProgress: (progress: number, currentSec: number, totalSec: number) => void;
  signal: AbortSignal;
}

export async function exportWhiteboardWebm(opts: VideoExportOptions): Promise<string> {
  const { project, settings, audioBlob, musicBlob, clipBlob, width, height, onProgress, signal } = opts;
  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
  const fps = 30;
  const musicMeta = project.backgroundMusic;
  const clipMeta = project.videoClip;
  const voVol = Math.max(0, Math.min(1.5, settings.voiceoverVolume ?? 1));
  const useMusic = Boolean(musicBlob && musicMeta && !musicMeta.muted && musicMeta.volume > 0);
  const useClip = Boolean(clipBlob && clipMeta);
  const useClipAudio = Boolean(useClip && clipMeta && !clipMeta.muted && clipMeta.volume > 0);
  const useSfx = Boolean(
    (settings.sfxEnabled || settings.hookOutroSting) && (settings.sfxVolume ?? 0.35) > 0.001
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available in this browser.');

  // Ensure hand-drawn font is ready before rendering frames
  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // continue anyway
    }
  }

  const canvasStream = canvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  let audioEl: HTMLAudioElement | null = null;
  let musicEl: HTMLAudioElement | null = null;
  let clipVideoEl: HTMLVideoElement | null = null;
  let musicGain: GainNode | null = null;
  let clipGain: GainNode | null = null;
  let audioCtx: AudioContext | null = null;
  let audioUrl: string | null = null;
  let musicUrl: string | null = null;
  let clipUrl: string | null = null;
  let stopSfx: (() => void) | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;

  // Load any per-scene uploaded videos & overlay videos from IndexedDB so they play inside the exported video
  const sceneVideoPool = await loadProjectSceneVideos(project.scenes);
  const sceneVideoEls = extractVideoElementsMap(sceneVideoPool);

  if (useClip && clipBlob && clipMeta) {
    clipUrl = URL.createObjectURL(clipBlob);
    clipVideoEl = document.createElement('video');
    clipVideoEl.src = clipUrl;
    clipVideoEl.playsInline = true;
    clipVideoEl.crossOrigin = 'anonymous';
    clipVideoEl.preload = 'auto';
    clipVideoEl.loop = clipMeta.loop;
    clipVideoEl.muted = !useClipAudio;
    await new Promise<void>((resolve) => {
      if (!clipVideoEl) return resolve();
      if (clipVideoEl.readyState >= 2) return resolve();
      const done = () => resolve();
      clipVideoEl.addEventListener('loadeddata', done, { once: true });
      clipVideoEl.addEventListener('error', done, { once: true });
      setTimeout(done, 2500);
    });
  }

  if (audioBlob || useMusic || useClipAudio || useSfx) {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    audioDest = audioCtx.createMediaStreamDestination();

    if (audioBlob) {
      audioUrl = URL.createObjectURL(audioBlob);
      audioEl = new Audio(audioUrl);
      audioEl.crossOrigin = 'anonymous';
      audioEl.volume = 1;
      const voSource = audioCtx.createMediaElementSource(audioEl);
      const voGain = audioCtx.createGain();
      voGain.gain.value = voVol;
      voSource.connect(voGain);
      voGain.connect(audioDest);
    }

    if (useMusic && musicBlob && musicMeta) {
      musicUrl = URL.createObjectURL(musicBlob);
      musicEl = new Audio(musicUrl);
      musicEl.crossOrigin = 'anonymous';
      musicEl.loop = musicMeta.loop;
      musicEl.volume = 1;
      const mSource = audioCtx.createMediaElementSource(musicEl);
      musicGain = audioCtx.createGain();
      musicGain.gain.value = Math.max(0, Math.min(1, musicMeta.volume));
      mSource.connect(musicGain);
      musicGain.connect(audioDest);
    }

    if (useClipAudio && clipVideoEl && clipMeta) {
      try {
        const cSource = audioCtx.createMediaElementSource(clipVideoEl);
        clipGain = audioCtx.createGain();
        clipGain.gain.value = 0; // turned up only while playhead is inside clip window
        cSource.connect(clipGain);
        clipGain.connect(audioDest);
      } catch {
        // ignore if media element has no audio track
      }
    }

    audioDest.stream.getAudioTracks().forEach((t) => tracks.push(t));
  }

  const combinedStream = new MediaStream(tracks);
  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
    'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: Math.max(width, height) >= 1920 ? 5_000_000 : 2_800_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Paint initial frame so stream isn't blank
  renderWhiteboardFrame(ctx, width, height, project.scenes, 0, settings, {
    voiceover: project.voiceover,
    clipVideoEl,
    clipMeta,
    sceneVideos: sceneVideoEls,
  });

  return new Promise<string>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    const startWall = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      if (audioEl) {
        audioEl.pause();
        audioEl.src = '';
      }
      if (musicEl) {
        musicEl.pause();
        musicEl.src = '';
      }
      if (clipVideoEl) {
        clipVideoEl.pause();
        clipVideoEl.src = '';
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (musicUrl) URL.revokeObjectURL(musicUrl);
      if (clipUrl) URL.revokeObjectURL(clipUrl);
      if (stopSfx) {
        stopSfx();
        stopSfx = null;
      }
      disposeProjectSceneVideos(sceneVideoPool);
      if (audioCtx) void audioCtx.close();
      combinedStream.getTracks().forEach((t) => t.stop());
    };

    const handleAbort = () => {
      if (finished) return;
      finished = true;
      try {
        recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('Export cancelled.'));
    };

    signal.addEventListener('abort', handleAbort, { once: true });

    recorder.onstop = () => {
      if (finished) return;
      finished = true;
      cleanup();
      const blob = new Blob(chunks, { type: mimeType });
      const filename = `${slugify(project.title)}-whiteboard.webm`;
      triggerDownload(blob, filename);
      resolve(filename);
    };

    recorder.onerror = () => {
      if (finished) return;
      finished = true;
      cleanup();
      reject(new Error('Video recorder encountered an error.'));
    };

    recorder.start(200);
    if (audioCtx) {
      void audioCtx.resume();
      if (useSfx && audioDest) {
        stopSfx = scheduleProjectSfx(audioCtx, audioDest, project.scenes, totalSec, settings, 0);
      }
    }
    if (audioEl) {
      void audioEl.play().catch(() => {
        // fallback to wall clock if autoplay restricted
      });
    }
    if (musicEl) {
      void musicEl.play().catch(() => {
        // ignore autoplay restrictions
      });
    }

    const tick = () => {
      if (finished) return;
      const elapsed =
        audioEl && !audioEl.paused && audioEl.currentTime > 0
          ? audioEl.currentTime
          : (performance.now() - startWall) / 1000;

      // Apply smooth fade-in, fade-out, and voiceover auto-ducking on background music bed
      if (musicGain && musicMeta) {
        musicGain.gain.value = getMusicGainAtTime(musicMeta, project.voiceover, elapsed, totalSec);
      }

      const clamped = Math.min(totalSec, elapsed);

      // Keep external video clip synchronized with active export window (trim in/out + speed)
      if (clipVideoEl && clipMeta) {
        const insideClip = clamped >= clipMeta.startTime && clamped <= clipMeta.endTime;
        const clipSpeed = Math.max(0.5, Math.min(2, clipMeta.playbackSpeed ?? 1));
        clipVideoEl.playbackRate = clipSpeed;
        if (clipGain) {
          clipGain.gain.value = insideClip && !clipMeta.muted ? Math.max(0, Math.min(1.5, clipMeta.volume)) : 0;
        }
        if (insideClip) {
          const targetClipTime = getClipSourceTime(clipMeta, clamped, clipVideoEl.duration);
          if (Math.abs(clipVideoEl.currentTime - targetClipTime) > 0.35) {
            clipVideoEl.currentTime = targetClipTime;
          }
          if (clipVideoEl.paused) {
            void clipVideoEl.play().catch(() => {});
          }
        } else if (!clipVideoEl.paused) {
          clipVideoEl.pause();
        }
      }

      // Sync active scene uploaded video & video overlay with export playhead
      const activeSceneForVid = project.scenes[getActiveSceneIndex(project.scenes, clamped)];
      sceneVideoPool.forEach((entry, mediaId) => {
        const v = entry.videoEl;
        const isSceneVid = activeSceneForVid?.customVideo?.id === mediaId;
        const isOvVid =
          activeSceneForVid?.overlayImage?.mediaType === 'video' &&
          activeSceneForVid.overlayImage.videoId === mediaId;
        if (!activeSceneForVid || (!isSceneVid && !isOvVid)) {
          if (!v.paused) v.pause();
          return;
        }
        const elapsedInScene = Math.max(0, clamped - activeSceneForVid.startTime);
        const dur = Math.max(
          0.2,
          v.duration ||
            activeSceneForVid.customVideo?.duration ||
            activeSceneForVid.overlayImage?.videoDuration ||
            5
        );
        const trim = isSceneVid ? activeSceneForVid.customVideo?.trimStart ?? 0 : 0;
        const loop = isSceneVid
          ? activeSceneForVid.customVideo?.loop !== false
          : activeSceneForVid.overlayImage?.videoLoop !== false;
        const target = loop ? (trim + elapsedInScene) % dur : Math.min(dur - 0.02, trim + elapsedInScene);
        v.loop = loop;
        if (Math.abs(v.currentTime - target) > 0.35) {
          try {
            v.currentTime = Math.max(0, target);
          } catch {
            // ignore
          }
        }
        if (v.paused) {
          void v.play().catch(() => {});
        }
      });

      renderWhiteboardFrame(ctx, width, height, project.scenes, clamped, settings, {
        voiceover: project.voiceover,
        clipVideoEl,
        clipMeta,
        sceneVideos: sceneVideoEls,
      });
      onProgress(Math.min(1, clamped / totalSec), clamped, totalSec);

      if (elapsed >= totalSec) {
        onProgress(1, totalSec, totalSec);
        setTimeout(() => {
          if (!finished && recorder.state !== 'inactive') recorder.stop();
        }, 120);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
