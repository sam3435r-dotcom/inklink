import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  type BackgroundMusicMeta,
  type Scene,
  type SceneDoodle,
  type SceneOverlayImage,
  type VideoClipMeta,
  type VideoProject,
  type VoiceoverMeta,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  loadMusicBlob,
  loadRawVoiceoverBlob,
  loadSceneMediaBlob,
  loadVideoClipBlob,
  loadVoiceoverBlob,
  saveMusicBlob,
  saveRawVoiceoverBlob,
  saveSceneMediaBlob,
  saveVideoClipBlob,
  saveVoiceoverBlob,
} from './storage';

const CHUNK_SIZE = 650_000;
const MAX_MEDIA_BYTES_CLOUD = 2.5 * 1024 * 1024; // 2.5 MB per audio/video file
const MAX_IMAGE_DATA_URL_CHARS = 380_000;
const MAX_DOODLE_JSON_BYTES = 160_000;

type AssetKind =
  | 'scene-image'
  | 'overlay-image'
  | 'voiceover'
  | 'raw-voiceover'
  | 'music'
  | 'video-clip'
  | 'scene-video';

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || 'id-default';
}

function clampStr(raw: string | undefined, max: number): string {
  return (raw ?? '').slice(0, max);
}

function clampNum(val: number | undefined, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      // Preserve Firestore FieldValue sentinels (like serverTimestamp())
      if ('_methodName' in (v as Record<string, unknown>)) {
        out[k] = v;
      } else {
        out[k] = stripUndefined(v as Record<string, unknown>);
      }
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

function hashString(str: string): string {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(str.length / 4096));
  for (let i = 0; i < str.length; i += step) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function makeAssetGroup(kind: AssetKind, key: string): string {
  return safeId(`${kind}-${key}`).slice(0, 100);
}

async function compressDataUrlForCloud(dataUrl: string): Promise<{ dataUrl: string; mimeType: string }> {
  const mimeMatch = /^data:([^;]+);base64,/.exec(dataUrl);
  const originalMime = mimeMatch?.[1] || 'image/png';
  if (dataUrl.length <= MAX_IMAGE_DATA_URL_CHARS) {
    return { dataUrl, mimeType: originalMime };
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image decode failed'));
      el.src = dataUrl;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 450) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl, mimeType: originalMime };
    ctx.drawImage(img, 0, 0, w, h);

    for (const quality of [0.82, 0.68, 0.54]) {
      const compressed = canvas.toDataURL('image/webp', quality);
      if (compressed.length <= MAX_IMAGE_DATA_URL_CHARS && compressed.startsWith('data:image/webp')) {
        return { dataUrl: compressed, mimeType: 'image/webp' };
      }
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (jpeg.length <= MAX_IMAGE_DATA_URL_CHARS) {
        return { dataUrl: jpeg, mimeType: 'image/jpeg' };
      }
    }
    const fallback = canvas.toDataURL('image/jpeg', 0.45);
    return { dataUrl: fallback, mimeType: 'image/jpeg' };
  } catch {
    return { dataUrl, mimeType: originalMime };
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read blob'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read blob'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, mimeType: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  const raw = await res.blob();
  return raw.type ? raw : new Blob([raw], { type: mimeType });
}

export async function upsertUserProfile(user: User): Promise<void> {
  const uid = safeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let existsSnap = false;
  try {
    const snap = await getDoc(ref);
    existsSnap = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const base = {
    displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Creator', 120),
    email: clampStr(user.email || '', 200),
    ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 600) } : {}),
  };

  if (existsSnap) {
    try {
      await updateDoc(ref, {
        ...base,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(ref, {
        uid,
        ...base,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }
}

async function uploadAssetChunks(
  uid: string,
  projectId: string,
  assetGroup: string,
  kind: AssetKind,
  mimeType: string,
  dataUrl: string,
  uploadedCache: Set<string>
): Promise<boolean> {
  const cacheKey = `${projectId}:${assetGroup}`;
  if (uploadedCache.has(cacheKey)) return true;

  const firstChunkId = safeId(`${assetGroup}-c0`);
  const firstRef = doc(db, 'users', uid, 'projects', projectId, 'assets', firstChunkId);
  try {
    const existingSnap = await getDoc(firstRef);
    if (existingSnap.exists()) {
      uploadedCache.add(cacheKey);
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}/projects/${projectId}/assets/${firstChunkId}`);
  }

  const totalChunks = Math.max(1, Math.ceil(dataUrl.length / CHUNK_SIZE));
  if (totalChunks > 32) return false;

  for (let i = 0; i < totalChunks; i++) {
    const slice = dataUrl.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    const chunkId = safeId(`${assetGroup}-c${i}`);
    const ref = doc(db, 'users', uid, 'projects', projectId, 'assets', chunkId);
    const path = `users/${uid}/projects/${projectId}/assets/${chunkId}`;
    try {
      await setDoc(ref, {
        ownerId: uid,
        projectId,
        assetGroup,
        kind,
        mimeType: clampStr(mimeType, 100),
        chunkIndex: i,
        totalChunks,
        data: slice,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  uploadedCache.add(cacheKey);
  return true;
}

export interface ProjectSyncResult {
  skippedLargeMedia: string[];
}

export async function syncProjectToCloud(
  rawUid: string,
  project: VideoProject,
  uploadedAssetCache: Set<string>
): Promise<ProjectSyncResult> {
  const uid = safeId(rawUid);
  const projectId = safeId(project.id);
  const skippedLargeMedia: string[] = [];

  // 1) Upsert parent project doc FIRST so subcollection rules pass isParentProjectOwned()
  const projectPath = `users/${uid}/projects/${projectId}`;
  const projectRef = doc(db, 'users', uid, 'projects', projectId);

  let projectExists = false;
  try {
    const snap = await getDoc(projectRef);
    projectExists = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, projectPath);
  }

  const boundedScenes = project.scenes.slice(0, 100);
  const sceneOrder = boundedScenes.map((s) => safeId(s.id));

  const trimmedVo: VoiceoverMeta | undefined = project.voiceover
    ? {
        ...project.voiceover,
        peaks: (project.voiceover.peaks ?? []).slice(0, 200),
      }
    : undefined;

  const projectFields = stripUndefined({
    title: clampStr(project.title || 'Untitled Video', 160),
    topic: clampStr(project.topic, 500),
    niche: clampStr(project.niche, 40),
    tone: clampStr(project.tone, 60),
    targetLengthSec: clampNum(project.targetLengthSec, 0, 36000, 60),
    hookSummary: clampStr(project.hookSummary, 800),
    settings: stripUndefined({ ...project.settings } as Record<string, unknown>),
    sceneOrder,
    sceneCount: boundedScenes.length,
    ...(trimmedVo ? { voiceover: stripUndefined(trimmedVo as unknown as Record<string, unknown>) } : {}),
    ...(project.backgroundMusic
      ? { backgroundMusic: stripUndefined(project.backgroundMusic as unknown as Record<string, unknown>) }
      : {}),
    ...(project.videoClip
      ? { videoClip: stripUndefined(project.videoClip as unknown as Record<string, unknown>) }
      : {}),
    clientUpdatedAt: project.updatedAt || Date.now(),
  });

  if (projectExists) {
    try {
      await updateDoc(projectRef, {
        ...projectFields,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, projectPath);
    }
  } else {
    try {
      await setDoc(projectRef, {
        ownerId: uid,
        ...projectFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, projectPath);
    }
  }

  // 2) Upload project-level binary media blobs (<= 2.5 MB each) once
  const trySyncBlob = async (
    blob: Blob | null,
    kind: AssetKind,
    uniqueTag: string,
    label: string
  ) => {
    if (!blob) return;
    if (blob.size > MAX_MEDIA_BYTES_CLOUD) {
      skippedLargeMedia.push(label);
      return;
    }
    const group = makeAssetGroup(kind, uniqueTag);
    const cacheKey = `${projectId}:${group}`;
    if (uploadedAssetCache.has(cacheKey)) return;
    try {
      const dataUrl = await blobToDataUrl(blob);
      const ok = await uploadAssetChunks(
        uid,
        projectId,
        group,
        kind,
        blob.type || 'application/octet-stream',
        dataUrl,
        uploadedAssetCache
      );
      if (!ok) skippedLargeMedia.push(label);
    } catch {
      skippedLargeMedia.push(label);
    }
  };

  if (project.voiceover) {
    const [voBlob, rawBlob] = await Promise.all([
      loadVoiceoverBlob(project.id),
      loadRawVoiceoverBlob(project.id),
    ]);
    await trySyncBlob(
      voBlob,
      'voiceover',
      `${project.voiceover.updatedAt}-${voBlob?.size ?? 0}`,
      project.voiceover.fileName || 'voiceover'
    );
    if (rawBlob && rawBlob.size !== voBlob?.size) {
      await trySyncBlob(
        rawBlob,
        'raw-voiceover',
        `${project.voiceover.updatedAt}-${rawBlob.size}`,
        `raw ${project.voiceover.fileName || 'voiceover'}`
      );
    }
  }

  if (project.backgroundMusic) {
    const musicBlob = await loadMusicBlob(project.id);
    await trySyncBlob(
      musicBlob,
      'music',
      `${project.backgroundMusic.updatedAt}-${musicBlob?.size ?? 0}`,
      project.backgroundMusic.fileName || 'music'
    );
  }

  if (project.videoClip) {
    const clipBlob = await loadVideoClipBlob(project.id);
    await trySyncBlob(
      clipBlob,
      'video-clip',
      `${project.videoClip.updatedAt}-${clipBlob?.size ?? 0}`,
      project.videoClip.fileName || 'video clip'
    );
  }

  // 3) Sync scenes + compressed uploaded images/overlays + small scene videos
  const existingScenesPath = `users/${uid}/projects/${projectId}/scenes`;
  const existingSceneIds = new Set<string>();
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'projects', projectId, 'scenes'),
        where('ownerId', '==', uid),
        where('projectId', '==', projectId),
        limit(100)
      )
    );
    snap.forEach((d) => existingSceneIds.add(d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, existingScenesPath);
  }

  const activeSceneIds = new Set<string>();

  for (let i = 0; i < boundedScenes.length; i++) {
    const s = boundedScenes[i];
    const sceneId = safeId(s.id);
    activeSceneIds.add(sceneId);

    let customImageAssetId: string | undefined;
    if (s.customImageDataUrl) {
      const sig = `${s.customImageDataUrl.length}-${hashString(s.customImageDataUrl)}`;
      const assetGroup = makeAssetGroup('scene-image', sig);
      const cacheKey = `${projectId}:${assetGroup}`;
      if (!uploadedAssetCache.has(cacheKey)) {
        const compressed = await compressDataUrlForCloud(s.customImageDataUrl);
        await uploadAssetChunks(
          uid,
          projectId,
          assetGroup,
          'scene-image',
          compressed.mimeType,
          compressed.dataUrl,
          uploadedAssetCache
        );
      }
      customImageAssetId = assetGroup;
    }

    let overlayImageAssetId: string | undefined;
    let overlayImageMeta: Record<string, unknown> | undefined;
    if (s.overlayImage?.dataUrl) {
      const sig = `${s.overlayImage.dataUrl.length}-${hashString(s.overlayImage.dataUrl)}`;
      const assetGroup = makeAssetGroup('overlay-image', sig);
      const cacheKey = `${projectId}:${assetGroup}`;
      if (!uploadedAssetCache.has(cacheKey)) {
        const compressed = await compressDataUrlForCloud(s.overlayImage.dataUrl);
        await uploadAssetChunks(
          uid,
          projectId,
          assetGroup,
          'overlay-image',
          compressed.mimeType,
          compressed.dataUrl,
          uploadedAssetCache
        );
      }
      overlayImageAssetId = assetGroup;
      const { dataUrl: _omitted, ...metaRest } = s.overlayImage;
      void _omitted;
      overlayImageMeta = stripUndefined(metaRest as unknown as Record<string, unknown>);
    }

    if (s.customVideo?.id) {
      const vidBlob = await loadSceneMediaBlob(s.customVideo.id);
      await trySyncBlob(vidBlob, 'scene-video', s.customVideo.id, s.customVideo.fileName || 'scene video');
    }
    if (s.overlayImage?.mediaType === 'video' && s.overlayImage.videoId) {
      const ovBlob = await loadSceneMediaBlob(s.overlayImage.videoId);
      await trySyncBlob(
        ovBlob,
        'scene-video',
        s.overlayImage.videoId,
        s.overlayImage.videoFileName || 'overlay video'
      );
    }

    // Keep vector doodle only when compact; traced photo outlines auto-regenerate from synced image
    let compactDoodle: SceneDoodle | undefined;
    if (s.doodle) {
      try {
        const jsonLen = JSON.stringify(s.doodle).length;
        if (jsonLen <= MAX_DOODLE_JSON_BYTES) {
          compactDoodle = s.doodle;
        }
      } catch {
        compactDoodle = undefined;
      }
    }

    const sceneFields = stripUndefined({
      order: i,
      title: clampStr(s.title, 160),
      narration: clampStr(s.narration, 4000),
      sketchDescription: clampStr(s.sketchDescription, 1000),
      textCue: clampStr(s.textCue, 240),
      startTime: clampNum(s.startTime, 0, 36000, 0),
      endTime: clampNum(s.endTime, 0, 36000, 10),
      ...(compactDoodle ? { doodle: compactDoodle } : {}),
      ...(customImageAssetId ? { customImageAssetId } : {}),
      ...(s.customImageBlend !== undefined ? { customImageBlend: Boolean(s.customImageBlend) } : {}),
      ...(s.customImageTraceDetail ? { customImageTraceDetail: s.customImageTraceDetail } : {}),
      ...(s.customVideo
        ? { customVideo: stripUndefined(s.customVideo as unknown as Record<string, unknown>) }
        : {}),
      ...(overlayImageMeta ? { overlayImageMeta } : {}),
      ...(overlayImageAssetId ? { overlayImageAssetId } : {}),
      ...(s.transition ? { transition: s.transition } : {}),
      ...(s.cameraMotion ? { cameraMotion: s.cameraMotion } : {}),
    });

    const scenePath = `${existingScenesPath}/${sceneId}`;
    const sceneRef = doc(db, 'users', uid, 'projects', projectId, 'scenes', sceneId);
    if (existingSceneIds.has(sceneId)) {
      try {
        await updateDoc(sceneRef, {
          ...sceneFields,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, scenePath);
      }
    } else {
      try {
        await setDoc(sceneRef, {
          ownerId: uid,
          projectId,
          ...sceneFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, scenePath);
      }
    }
  }

  // Delete scenes that were removed locally
  for (const oldId of existingSceneIds) {
    if (!activeSceneIds.has(oldId)) {
      const delPath = `${existingScenesPath}/${oldId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'projects', projectId, 'scenes', oldId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, delPath);
      }
    }
  }

  return { skippedLargeMedia };
}

interface RawAssetChunk {
  assetGroup: string;
  kind: AssetKind;
  mimeType: string;
  chunkIndex: number;
  totalChunks: number;
  data: string;
}

export async function loadAllCloudProjects(rawUid: string): Promise<VideoProject[]> {
  const uid = safeId(rawUid);
  const projectsPath = `users/${uid}/projects`;

  let projectSnaps;
  try {
    projectSnaps = await getDocs(
      query(collection(db, 'users', uid, 'projects'), where('ownerId', '==', uid), limit(50))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, projectsPath);
  }

  const results: VideoProject[] = [];

  for (const pDoc of projectSnaps.docs) {
    const pData = pDoc.data() as Record<string, unknown>;
    const projectId = pDoc.id;

    // Fetch scenes & asset chunks in parallel
    const scenesPath = `users/${uid}/projects/${projectId}/scenes`;
    const assetsPath = `users/${uid}/projects/${projectId}/assets`;

    const [sceneSnaps, assetSnaps] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', uid, 'projects', projectId, 'scenes'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          limit(100)
        )
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, scenesPath)),
      getDocs(
        query(
          collection(db, 'users', uid, 'projects', projectId, 'assets'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          limit(100)
        )
      ).catch((err) => handleFirestoreError(err, OperationType.LIST, assetsPath)),
    ]);

    // Reassemble chunked assets by assetGroup
    const grouped = new Map<string, { kind: AssetKind; mimeType: string; chunks: RawAssetChunk[] }>();
    assetSnaps.forEach((aDoc) => {
      const a = aDoc.data() as RawAssetChunk;
      const entry = grouped.get(a.assetGroup) ?? {
        kind: a.kind,
        mimeType: a.mimeType,
        chunks: [],
      };
      entry.chunks.push(a);
      grouped.set(a.assetGroup, entry);
    });

    const assembled = new Map<string, { kind: AssetKind; mimeType: string; dataUrl: string }>();
    for (const [group, entry] of grouped.entries()) {
      entry.chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
      const expected = entry.chunks[0]?.totalChunks ?? 1;
      if (entry.chunks.length === expected) {
        assembled.set(group, {
          kind: entry.kind,
          mimeType: entry.mimeType,
          dataUrl: entry.chunks.map((c) => c.data).join(''),
        });
      }
    }

    // Hydrate project-level audio/video blobs into local IndexedDB if missing locally
    for (const [group, asset] of assembled.entries()) {
      if (asset.kind === 'voiceover') {
        const existing = await loadVoiceoverBlob(projectId);
        if (!existing) {
          const blob = await dataUrlToBlob(asset.dataUrl, asset.mimeType);
          await saveVoiceoverBlob(projectId, blob);
        }
      } else if (asset.kind === 'raw-voiceover') {
        const existing = await loadRawVoiceoverBlob(projectId);
        if (!existing) {
          const blob = await dataUrlToBlob(asset.dataUrl, asset.mimeType);
          await saveRawVoiceoverBlob(projectId, blob);
        }
      } else if (asset.kind === 'music') {
        const existing = await loadMusicBlob(projectId);
        if (!existing) {
          const blob = await dataUrlToBlob(asset.dataUrl, asset.mimeType);
          await saveMusicBlob(projectId, blob);
        }
      } else if (asset.kind === 'video-clip') {
        const existing = await loadVideoClipBlob(projectId);
        if (!existing) {
          const blob = await dataUrlToBlob(asset.dataUrl, asset.mimeType);
          await saveVideoClipBlob(projectId, blob);
        }
      } else if (asset.kind === 'scene-video') {
        const mediaId = group.replace(/^scene-video-/, '');
        const existing = await loadSceneMediaBlob(mediaId);
        if (!existing) {
          const blob = await dataUrlToBlob(asset.dataUrl, asset.mimeType);
          await saveSceneMediaBlob(mediaId, blob);
        }
      }
    }

    const orderList = Array.isArray(pData.sceneOrder) ? (pData.sceneOrder as string[]) : [];
    const sceneDocs = sceneSnaps.docs.map((sd) => ({ id: sd.id, data: sd.data() as Record<string, unknown> }));
    sceneDocs.sort((a, b) => {
      const idxA = orderList.indexOf(a.id);
      const idxB = orderList.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return Number(a.data.order ?? 0) - Number(b.data.order ?? 0);
    });

    const scenes: Scene[] = sceneDocs.map(({ id, data }) => {
      const customImageAssetId =
        typeof data.customImageAssetId === 'string' ? data.customImageAssetId : undefined;
      const overlayImageAssetId =
        typeof data.overlayImageAssetId === 'string' ? data.overlayImageAssetId : undefined;
      const overlayMeta = data.overlayImageMeta as Omit<SceneOverlayImage, 'dataUrl'> | undefined;
      const overlayDataUrl = overlayImageAssetId
        ? assembled.get(overlayImageAssetId)?.dataUrl
        : undefined;

      return {
        id,
        title: String(data.title ?? 'Untitled Scene'),
        narration: String(data.narration ?? ''),
        sketchDescription: String(data.sketchDescription ?? ''),
        textCue: String(data.textCue ?? ''),
        startTime: Number(data.startTime ?? 0),
        endTime: Number(data.endTime ?? 10),
        ...(data.doodle ? { doodle: data.doodle as SceneDoodle } : {}),
        ...(customImageAssetId && assembled.get(customImageAssetId)
          ? { customImageDataUrl: assembled.get(customImageAssetId)!.dataUrl }
          : {}),
        ...(typeof data.customImageBlend === 'boolean'
          ? { customImageBlend: data.customImageBlend }
          : {}),
        ...(data.customImageTraceDetail
          ? { customImageTraceDetail: data.customImageTraceDetail as Scene['customImageTraceDetail'] }
          : {}),
        ...(data.customVideo ? { customVideo: data.customVideo as Scene['customVideo'] } : {}),
        ...(overlayMeta && overlayDataUrl
          ? { overlayImage: { ...overlayMeta, dataUrl: overlayDataUrl } }
          : {}),
        ...(data.transition ? { transition: data.transition as Scene['transition'] } : {}),
        ...(data.cameraMotion ? { cameraMotion: data.cameraMotion as Scene['cameraMotion'] } : {}),
      };
    });

    const clientUpdatedAt = Number(pData.clientUpdatedAt ?? Date.now());
    results.push({
      id: projectId,
      title: String(pData.title ?? 'Untitled Video'),
      topic: String(pData.topic ?? ''),
      niche: (pData.niche as VideoProject['niche']) ?? 'General',
      tone: (pData.tone as VideoProject['tone']) ?? 'Curious & Conversational',
      targetLengthSec: Number(pData.targetLengthSec ?? 60),
      hookSummary: String(pData.hookSummary ?? ''),
      scenes,
      settings: (pData.settings as VideoProject['settings']) ?? {
        boardTheme: 'white',
        markerColor: '#141414',
        showCaptions: true,
        showTextCue: true,
        showPenCursor: true,
        drawSpeed: 'natural',
      },
      ...(pData.voiceover ? { voiceover: pData.voiceover as VoiceoverMeta } : {}),
      ...(pData.backgroundMusic ? { backgroundMusic: pData.backgroundMusic as BackgroundMusicMeta } : {}),
      ...(pData.videoClip ? { videoClip: pData.videoClip as VideoClipMeta } : {}),
      createdAt: clientUpdatedAt,
      updatedAt: clientUpdatedAt,
    });
  }

  results.sort((a, b) => b.updatedAt - a.updatedAt);
  return results;
}

export async function deleteCloudProject(rawUid: string, rawProjectId: string): Promise<void> {
  const uid = safeId(rawUid);
  const projectId = safeId(rawProjectId);

  const scenesPath = `users/${uid}/projects/${projectId}/scenes`;
  const assetsPath = `users/${uid}/projects/${projectId}/assets`;

  const [sceneSnaps, assetSnaps] = await Promise.all([
    getDocs(
      query(
        collection(db, 'users', uid, 'projects', projectId, 'scenes'),
        where('ownerId', '==', uid),
        where('projectId', '==', projectId),
        limit(100)
      )
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, scenesPath)),
    getDocs(
      query(
        collection(db, 'users', uid, 'projects', projectId, 'assets'),
        where('ownerId', '==', uid),
        where('projectId', '==', projectId),
        limit(100)
      )
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, assetsPath)),
  ]);

  for (const sDoc of sceneSnaps.docs) {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId, 'scenes', sDoc.id)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, `${scenesPath}/${sDoc.id}`)
    );
  }
  for (const aDoc of assetSnaps.docs) {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId, 'assets', aDoc.id)).catch((err) =>
      handleFirestoreError(err, OperationType.DELETE, `${assetsPath}/${aDoc.id}`)
    );
  }

  const projectPath = `users/${uid}/projects/${projectId}`;
  await deleteDoc(doc(db, 'users', uid, 'projects', projectId)).catch((err) =>
    handleFirestoreError(err, OperationType.DELETE, projectPath)
  );
}
