import { type VideoProject } from '../types';
import {
  loadMusicBlob,
  loadRawVoiceoverBlob,
  loadSceneMediaBlob,
  loadVideoClipBlob,
  loadVoiceoverBlob,
  makeId,
  saveMusicBlob,
  saveRawVoiceoverBlob,
  saveSceneMediaBlob,
  saveVideoClipBlob,
  saveVoiceoverBlob,
} from './storage';

interface EncodedMediaEntry {
  mimeType: string;
  dataUrl: string;
}

export interface FullProjectBackup {
  format: 'inkline-backup-v1';
  exportedAt: number;
  project: VideoProject;
  media: {
    voiceover?: EncodedMediaEntry;
    rawVoiceover?: EncodedMediaEntry;
    music?: EncodedMediaEntry;
    videoClip?: EncodedMediaEntry;
    sceneVideos?: Record<string, EncodedMediaEntry>;
  };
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

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read uploaded media file.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read uploaded media file.'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(entry: EncodedMediaEntry): Promise<Blob> {
  const res = await fetch(entry.dataUrl);
  const raw = await res.blob();
  if (raw.type || !entry.mimeType) return raw;
  return new Blob([raw], { type: entry.mimeType });
}

export async function exportFullProjectBackup(project: VideoProject): Promise<{
  filename: string;
  mediaCount: number;
  approxMb: number;
}> {
  const media: FullProjectBackup['media'] = {};
  let mediaCount = 0;

  const [voBlob, rawVoBlob, musicBlob, clipBlob] = await Promise.all([
    loadVoiceoverBlob(project.id),
    loadRawVoiceoverBlob(project.id),
    loadMusicBlob(project.id),
    loadVideoClipBlob(project.id),
  ]);

  if (voBlob) {
    media.voiceover = { mimeType: voBlob.type || 'audio/mpeg', dataUrl: await blobToDataUrl(voBlob) };
    mediaCount++;
  }
  if (rawVoBlob && rawVoBlob !== voBlob) {
    media.rawVoiceover = {
      mimeType: rawVoBlob.type || 'audio/mpeg',
      dataUrl: await blobToDataUrl(rawVoBlob),
    };
  }
  if (musicBlob) {
    media.music = { mimeType: musicBlob.type || 'audio/mpeg', dataUrl: await blobToDataUrl(musicBlob) };
    mediaCount++;
  }
  if (clipBlob) {
    media.videoClip = { mimeType: clipBlob.type || 'video/mp4', dataUrl: await blobToDataUrl(clipBlob) };
    mediaCount++;
  }

  const videoIds = new Set<string>();
  for (const s of project.scenes) {
    if (s.customVideo?.id) videoIds.add(s.customVideo.id);
    if (s.overlayImage?.mediaType === 'video' && s.overlayImage.videoId) {
      videoIds.add(s.overlayImage.videoId);
    }
  }
  if (videoIds.size > 0) {
    const sceneVideos: Record<string, EncodedMediaEntry> = {};
    for (const vidId of videoIds) {
      const blob = await loadSceneMediaBlob(vidId);
      if (blob) {
        sceneVideos[vidId] = { mimeType: blob.type || 'video/mp4', dataUrl: await blobToDataUrl(blob) };
        mediaCount++;
      }
    }
    if (Object.keys(sceneVideos).length > 0) {
      media.sceneVideos = sceneVideos;
    }
  }

  const payload: FullProjectBackup = {
    format: 'inkline-backup-v1',
    exportedAt: Date.now(),
    project,
    media,
  };

  const json = JSON.stringify(payload);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const filename = `${slugify(project.title)}-full-backup.inkline.json`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    filename,
    mediaCount,
    approxMb: Math.round((blob.size / (1024 * 1024)) * 10) / 10,
  };
}

export interface ImportedProjectResult {
  project: VideoProject;
  restoredMediaCount: number;
  storageWarning: boolean;
}

export async function importProjectBackupFile(file: File): Promise<ImportedProjectResult> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<FullProjectBackup & VideoProject>;

  const isBackup =
    parsed?.format === 'inkline-backup-v1' &&
    parsed.project &&
    typeof parsed.project.title === 'string' &&
    Array.isArray(parsed.project.scenes);

  const rawProject = isBackup ? (parsed.project as VideoProject) : (parsed as VideoProject);
  if (!rawProject || typeof rawProject.title !== 'string' || !Array.isArray(rawProject.scenes)) {
    throw new Error('Invalid project backup file.');
  }

  const now = Date.now();
  const newProjId = makeId('proj');
  let restoredMediaCount = 0;
  let storageWarning = false;

  const media = isBackup ? parsed.media ?? {} : {};
  const videoIdMap = new Map<string, string>();

  if (media.sceneVideos) {
    for (const [oldId, entry] of Object.entries(media.sceneVideos)) {
      try {
        const blob = await dataUrlToBlob(entry);
        const prefix = oldId.startsWith('ovid') ? 'ovid' : 'svid';
        const freshId = makeId(prefix);
        const ok = await saveSceneMediaBlob(freshId, blob);
        if (ok) {
          videoIdMap.set(oldId, freshId);
          restoredMediaCount++;
        } else {
          storageWarning = true;
        }
      } catch {
        storageWarning = true;
      }
    }
  }

  let hasVo = false;
  if (media.voiceover) {
    try {
      const blob = await dataUrlToBlob(media.voiceover);
      const ok = await saveVoiceoverBlob(newProjId, blob);
      if (ok) {
        hasVo = true;
        restoredMediaCount++;
      } else {
        storageWarning = true;
      }
    } catch {
      storageWarning = true;
    }
  }
  if (media.rawVoiceover) {
    try {
      const blob = await dataUrlToBlob(media.rawVoiceover);
      const ok = await saveRawVoiceoverBlob(newProjId, blob);
      if (!ok) storageWarning = true;
    } catch {
      storageWarning = true;
    }
  }

  let hasMusic = false;
  if (media.music) {
    try {
      const blob = await dataUrlToBlob(media.music);
      const ok = await saveMusicBlob(newProjId, blob);
      if (ok) {
        hasMusic = true;
        restoredMediaCount++;
      } else {
        storageWarning = true;
      }
    } catch {
      storageWarning = true;
    }
  }

  let hasClip = false;
  if (media.videoClip) {
    try {
      const blob = await dataUrlToBlob(media.videoClip);
      const ok = await saveVideoClipBlob(newProjId, blob);
      if (ok) {
        hasClip = true;
        restoredMediaCount++;
      } else {
        storageWarning = true;
      }
    } catch {
      storageWarning = true;
    }
  }

  const sceneIdMap = new Map<string, string>();
  const remappedScenes = rawProject.scenes.map((s) => {
    const newSceneId = makeId('scene');
    sceneIdMap.set(s.id, newSceneId);

    const mappedCustomVideo =
      s.customVideo && videoIdMap.has(s.customVideo.id)
        ? { ...s.customVideo, id: videoIdMap.get(s.customVideo.id)! }
        : undefined;

    const mappedOverlay = s.overlayImage
      ? s.overlayImage.mediaType === 'video' && s.overlayImage.videoId
        ? videoIdMap.has(s.overlayImage.videoId)
          ? { ...s.overlayImage, videoId: videoIdMap.get(s.overlayImage.videoId)! }
          : { ...s.overlayImage, mediaType: 'image' as const, videoId: undefined }
        : s.overlayImage
      : undefined;

    return {
      ...s,
      id: newSceneId,
      customVideo: mappedCustomVideo,
      overlayImage: mappedOverlay,
    };
  });

  const mappedClip =
    hasClip && rawProject.videoClip
      ? {
          ...rawProject.videoClip,
          sceneId: rawProject.videoClip.sceneId
            ? sceneIdMap.get(rawProject.videoClip.sceneId)
            : undefined,
        }
      : undefined;

  const project: VideoProject = {
    ...rawProject,
    id: newProjId,
    voiceover: hasVo && rawProject.voiceover ? { ...rawProject.voiceover, updatedAt: now } : undefined,
    backgroundMusic:
      hasMusic && rawProject.backgroundMusic
        ? { ...rawProject.backgroundMusic, updatedAt: now }
        : undefined,
    videoClip: mappedClip,
    scenes: remappedScenes,
    createdAt: now,
    updatedAt: now,
  };

  return { project, restoredMediaCount, storageWarning };
}
