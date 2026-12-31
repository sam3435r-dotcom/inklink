import { type Scene } from '../types';
import { loadSceneMediaBlob } from './storage';

/**
 * Captures the current frame of an HTMLVideoElement as a clean JPEG dataUrl
 * sized smoothly for whiteboard tracing & preview posters.
 */
export function captureVideoFrameDataUrl(
  video: HTMLVideoElement,
  maxWidth = 960,
  quality = 0.9
): string | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const scale = Math.min(1, maxWidth / vw);
  const w = Math.max(1, Math.round(vw * scale));
  const h = Math.max(1, Math.round(vh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(video, 0, 0, w, h);
  try {
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
}

/**
 * Seeks a video element safely to a timestamp and captures a poster frame dataUrl.
 */
export async function captureVideoBlobPoster(
  blob: Blob,
  seekTime = 0.1
): Promise<{ dataUrl: string; duration: number } | null> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      const done = () => resolve();
      video.addEventListener('loadedmetadata', done, { once: true });
      video.addEventListener('error', () => reject(new Error('Could not read video file.')), {
        once: true,
      });
      setTimeout(done, 3000);
    });
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
    const safeSeek = Math.max(0, Math.min(Math.max(0, duration - 0.05), seekTime));
    await new Promise<void>((resolve) => {
      const onSeeked = () => resolve();
      video.addEventListener('seeked', onSeeked, { once: true });
      video.currentTime = safeSeek;
      setTimeout(onSeeked, 2000);
    });
    const dataUrl = captureVideoFrameDataUrl(video, 960, 0.88);
    if (!dataUrl) return null;
    return { dataUrl, duration };
  } catch {
    return null;
  } finally {
    video.src = '';
    URL.revokeObjectURL(url);
  }
}

export interface LoadedSceneVideoEntry {
  mediaId: string;
  url: string;
  videoEl: HTMLVideoElement;
}

/**
 * Loads all per-scene uploaded videos and overlay videos for a project's scenes
 * from IndexedDB into ready HTMLVideoElement instances.
 */
export async function loadProjectSceneVideos(
  scenes: Scene[]
): Promise<Map<string, LoadedSceneVideoEntry>> {
  const needed = new Set<string>();
  for (const s of scenes) {
    if (s.customVideo?.id) needed.add(s.customVideo.id);
    if (s.overlayImage?.mediaType === 'video' && s.overlayImage.videoId) {
      needed.add(s.overlayImage.videoId);
    }
  }

  const map = new Map<string, LoadedSceneVideoEntry>();
  await Promise.all(
    Array.from(needed).map(async (mediaId) => {
      const blob = await loadSceneMediaBlob(mediaId);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const videoEl = document.createElement('video');
      videoEl.src = url;
      videoEl.playsInline = true;
      videoEl.preload = 'auto';
      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.crossOrigin = 'anonymous';
      await new Promise<void>((resolve) => {
        if (videoEl.readyState >= 2) return resolve();
        const done = () => resolve();
        videoEl.addEventListener('loadeddata', done, { once: true });
        videoEl.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
      map.set(mediaId, { mediaId, url, videoEl });
    })
  );
  return map;
}

export function disposeProjectSceneVideos(map: Map<string, LoadedSceneVideoEntry>): void {
  map.forEach((entry) => {
    try {
      entry.videoEl.pause();
      entry.videoEl.src = '';
    } catch {
      // ignore
    }
    URL.revokeObjectURL(entry.url);
  });
  map.clear();
}

/**
 * Helper to extract a clean Map<mediaId, HTMLVideoElement> for renderWhiteboardFrame.
 */
export function extractVideoElementsMap(
  map: Map<string, LoadedSceneVideoEntry>
): Map<string, HTMLVideoElement> {
  const out = new Map<string, HTMLVideoElement>();
  map.forEach((entry, key) => {
    out.set(key, entry.videoEl);
  });
  return out;
}
