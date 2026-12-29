import { DEMO_PROJECT } from '../data/demoProject';
import { type CustomTemplate, type VideoProject } from '../types';

const STORAGE_KEY = 'inkline_studio_projects_v1';
const TEMPLATES_KEY = 'inkline_studio_custom_templates_v1';
const ACTIVE_KEY = 'inkline_studio_active_project_v1';
const IDB_NAME = 'inkline_studio_audio_v1';
const IDB_STORE = 'voiceovers';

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
    return false;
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
    return {
      ok: false,
      error:
        'Browser storage is full. Remove an unused template or avoid large uploaded images inside templates.',
    };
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
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVoiceoverBlob(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // silently ignore IndexedDB unavailability
  }
}

export async function loadVoiceoverBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteVoiceoverBlob(key: string): Promise<void> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // silently ignore
  }
}

export function templateAudioKey(templateId: string): string {
  return `tpl-audio:${templateId}`;
}

export async function saveTemplateVoiceoverBlob(templateId: string, blob: Blob): Promise<void> {
  await saveVoiceoverBlob(templateAudioKey(templateId), blob);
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

export async function saveMusicBlob(projectId: string, blob: Blob): Promise<void> {
  await saveVoiceoverBlob(musicAudioKey(projectId), blob);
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

export async function saveRawVoiceoverBlob(projectId: string, blob: Blob): Promise<void> {
  await saveVoiceoverBlob(rawVoiceoverKey(projectId), blob);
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

export async function saveVideoClipBlob(projectId: string, blob: Blob): Promise<void> {
  await saveVoiceoverBlob(videoClipKey(projectId), blob);
}

export async function loadVideoClipBlob(projectId: string): Promise<Blob | null> {
  return loadVoiceoverBlob(videoClipKey(projectId));
}

export async function deleteVideoClipBlob(projectId: string): Promise<void> {
  await deleteVoiceoverBlob(videoClipKey(projectId));
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
