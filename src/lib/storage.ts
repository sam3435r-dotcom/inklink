import { DEMO_PROJECT } from '../data/demoProject';
import { type CustomTemplate, type VideoProject } from '../types';

const STORAGE_KEY = 'inkline_studio_projects_v1';
const TEMPLATES_KEY = 'inkline_studio_custom_templates_v1';
const ACTIVE_KEY = 'inkline_studio_active_project_v1';
const IDB_NAME = 'inkline_studio_audio_v1';
const IDB_STORE = 'voiceovers';

const PROJECTS_IDB_NAME = 'inkline_studio_projects_db_v1';
const PROJECTS_IDB_STORE = 'state';
const PROJECTS_IDB_KEY = 'projects';
const TEMPLATES_IDB_KEY = 'custom_templates';
const HAS_IDB_FLAG_KEY = 'inkline_has_idb_backup_v1';

export type IdbLoadResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'empty'; data: null }
  | { status: 'error'; data: null; error: string };

let persistRequested = false;

export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested) return false;
  persistRequested = true;
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false;
    }
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function hasIdbBackupFlag(): boolean {
  try {
    return localStorage.getItem(HAS_IDB_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function markIdbBackupFlag(): void {
  try {
    localStorage.setItem(HAS_IDB_FLAG_KEY, '1');
  } catch {
    // ignore
  }
}

function openProjectsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PROJECTS_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_IDB_STORE)) {
        db.createObjectStore(PROJECTS_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function loadProjectsFromIdbDetailed(): Promise<IdbLoadResult<VideoProject[]>> {
  let db: IDBDatabase | null = null;
  try {
    db = await openProjectsDb();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db!.transaction(PROJECTS_IDB_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_IDB_STORE).get(PROJECTS_IDB_KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    if (Array.isArray(data) && data.length > 0) {
      return { status: 'ok', data: data as VideoProject[] };
    }
    return { status: 'empty', data: null };
  } catch (err) {
    return {
      status: 'error',
      data: null,
      error: err instanceof Error ? err.message : 'IndexedDB read failed.',
    };
  } finally {
    db?.close();
  }
}

export async function loadProjectsFromIdb(): Promise<VideoProject[] | null> {
  const res = await loadProjectsFromIdbDetailed();
  return res.status === 'ok' ? res.data : null;
}

export async function saveProjectsToIdb(projects: VideoProject[]): Promise<boolean> {
  let db: IDBDatabase | null = null;
  try {
    db = await openProjectsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(PROJECTS_IDB_STORE, 'readwrite');
      tx.objectStore(PROJECTS_IDB_STORE).put(projects, PROJECTS_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
    markIdbBackupFlag();
    return true;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export async function loadCustomTemplatesFromIdb(): Promise<IdbLoadResult<CustomTemplate[]>> {
  let db: IDBDatabase | null = null;
  try {
    db = await openProjectsDb();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db!.transaction(PROJECTS_IDB_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_IDB_STORE).get(TEMPLATES_IDB_KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    if (Array.isArray(data) && data.length > 0) {
      return { status: 'ok', data: data as CustomTemplate[] };
    }
    return { status: 'empty', data: null };
  } catch (err) {
    return {
      status: 'error',
      data: null,
      error: err instanceof Error ? err.message : 'IndexedDB read failed.',
    };
  } finally {
    db?.close();
  }
}

export async function saveCustomTemplatesToIdb(templates: CustomTemplate[]): Promise<boolean> {
  let db: IDBDatabase | null = null;
  try {
    db = await openProjectsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(PROJECTS_IDB_STORE, 'readwrite');
      tx.objectStore(PROJECTS_IDB_STORE).put(templates, TEMPLATES_IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
    return true;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export function loadProjects(): VideoProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = [DEMO_PROJECT];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return [DEMO_PROJECT];
  } catch {
    return [DEMO_PROJECT];
  }
}

export function saveProjects(projects: VideoProject[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    // Full data (with all uploaded images & traced strokes) lives in IndexedDB;
    // keep a lightweight metadata mirror in localStorage so initial boot stays instant.
    try {
      const slim = projects.map((p) => ({
        ...p,
        scenes: p.scenes.map((s) => ({
          ...s,
          customImageDataUrl:
            s.customImageDataUrl && s.customImageDataUrl.length < 40000
              ? s.customImageDataUrl
              : undefined,
          overlayImage:
            s.overlayImage && s.overlayImage.dataUrl.length < 40000
              ? s.overlayImage
              : undefined,
          doodle:
            s.doodle && s.doodle.elements.length > 120
              ? { viewBox: s.doodle.viewBox, elements: [] }
              : s.doodle,
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      return false;
    } catch {
      return false;
    }
  }
}

export function loadCustomTemplates(): CustomTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: CustomTemplate[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
    return { ok: true };
  } catch {
    // Fall back to IndexedDB mirror without failing the user
    return { ok: true };
  }
}

export function loadActiveProjectId(projects: VideoProject[]): string {
  try {
    const id = localStorage.getItem(ACTIVE_KEY);
    if (id && projects.some((p) => p.id === id)) return id;
  } catch {
    // ignore storage read error
  }
  return projects[0]?.id ?? DEMO_PROJECT.id;
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // ignore storage write error
  }
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveVoiceoverBlob(key: string, blob: Blob): Promise<boolean> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
    return true;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

export async function loadVoiceoverBlob(key: string): Promise<Blob | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAudioDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db!.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
    return blob;
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function deleteVoiceoverBlob(key: string): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db!.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // silently ignore
  } finally {
    db?.close();
  }
}

export function templateAudioKey(templateId: string): string {
  return `tpl-audio:${templateId}`;
}

export async function saveTemplateVoiceoverBlob(templateId: string, blob: Blob): Promise<boolean> {
  return saveVoiceoverBlob(templateAudioKey(templateId), blob);
}

export async function loadTemplateVoiceoverBlob(templateId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(templateAudioKey(templateId));
}

export async function deleteTemplateVoiceoverBlob(templateId: string): Promise<void> {
  await deleteVoiceoverBlob(templateAudioKey(templateId));
}

export function musicAudioKey(projectId: string): string {
  return `music:${projectId}`;
}

export async function saveMusicBlob(projectId: string, blob: Blob): Promise<boolean> {
  return saveVoiceoverBlob(musicAudioKey(projectId), blob);
}

export async function loadMusicBlob(projectId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(musicAudioKey(projectId));
}

export async function deleteMusicBlob(projectId: string): Promise<void> {
  await deleteVoiceoverBlob(musicAudioKey(projectId));
}

export function rawVoiceoverKey(projectId: string): string {
  return `vo-raw:${projectId}`;
}

export async function saveRawVoiceoverBlob(projectId: string, blob: Blob): Promise<boolean> {
  return saveVoiceoverBlob(rawVoiceoverKey(projectId), blob);
}

export async function loadRawVoiceoverBlob(projectId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(rawVoiceoverKey(projectId));
}

export async function deleteRawVoiceoverBlob(projectId: string): Promise<void> {
  await deleteVoiceoverBlob(rawVoiceoverKey(projectId));
}

export function videoClipKey(projectId: string): string {
  return `clip:${projectId}`;
}

export async function saveVideoClipBlob(projectId: string, blob: Blob): Promise<boolean> {
  return saveVoiceoverBlob(videoClipKey(projectId), blob);
}

export async function loadVideoClipBlob(projectId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(videoClipKey(projectId));
}

export async function deleteVideoClipBlob(projectId: string): Promise<void> {
  await deleteVoiceoverBlob(videoClipKey(projectId));
}

export function sceneVideoKey(mediaId: string): string {
  return `scene-video:${mediaId}`;
}

export async function saveSceneMediaBlob(mediaId: string, blob: Blob): Promise<boolean> {
  return saveVoiceoverBlob(sceneVideoKey(mediaId), blob);
}

export async function loadSceneMediaBlob(mediaId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(sceneVideoKey(mediaId));
}

export async function deleteSceneMediaBlob(mediaId: string): Promise<void> {
  await deleteVoiceoverBlob(sceneVideoKey(mediaId));
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
