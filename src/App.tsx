import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  type BackgroundMusicMeta,
  type CustomTemplate,
  type ProjectSettings,
  type Scene,
  type StudioView,
  type VideoClipMeta,
  type VideoNiche,
  type VideoProject,
  type VoiceoverTuneSettings,
} from './types';
import {
  decodeAudioPeaks,
  getActiveSceneIndex,
  getClipSourceTime,
  getMusicGainAtTime,
  getTotalDuration,
  syncScenesToVoiceover,
} from './lib/audio';
import {
  isSpeechSupported,
  listSpeechVoices,
  speakDraftScene,
  stopDraftSpeech,
  type SpeechVoiceOption,
} from './lib/speech';
import { buildProjectSfxCues, playLiveSfxCue } from './lib/sfxEngine';
import {
  deleteMusicBlob,
  deleteRawVoiceoverBlob,
  deleteTemplateVoiceoverBlob,
  deleteVideoClipBlob,
  deleteVoiceoverBlob,
  hasIdbBackupFlag,
  loadActiveProjectId,
  loadCustomTemplates,
  loadCustomTemplatesFromIdb,
  loadMusicBlob,
  loadProjects,
  loadProjectsFromIdbDetailed,
  loadRawVoiceoverBlob,
  loadTemplateVoiceoverBlob,
  loadVideoClipBlob,
  loadVoiceoverBlob,
  makeId,
  requestPersistentStorage,
  saveActiveProjectId,
  saveCustomTemplates,
  saveCustomTemplatesToIdb,
  saveMusicBlob,
  saveProjects,
  saveProjectsToIdb,
  saveRawVoiceoverBlob,
  saveTemplateVoiceoverBlob,
  saveVideoClipBlob,
  saveVoiceoverBlob,
} from './lib/storage';
import { ProjectsView } from './components/ProjectsView';
import { StoryboardView } from './components/StoryboardView';
import { TimelineView } from './components/TimelineView';
import { PreviewView } from './components/PreviewView';
import { ExportView } from './components/ExportView';
import { NewVideoModal } from './components/NewVideoModal';
import { SaveTemplateModal } from './components/SaveTemplateModal';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  deleteCloudProject,
  loadAllCloudProjects,
  syncProjectToCloud,
  upsertUserProfile,
} from './lib/cloudSync';
import { CloudSyncButton, type CloudSyncState } from './components/CloudSyncButton';
import { GlobalTooltip } from './components/GlobalTooltip';

const NAV_ITEMS: Array<{ id: StudioView; label: string }> = [
  { id: 'projects', label: 'Projects' },
  { id: 'storyboard', label: 'Storyboard' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'preview', label: 'Preview' },
  { id: 'export', label: 'Export' },
];

export default function App() {
  const [projects, setProjects] = useState<VideoProject[]>(() => loadProjects());
  const [projectsHydrated, setProjectsHydrated] = useState(false);
  const editedBeforeHydrateRef = useRef(false);
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>(() =>
    loadCustomTemplates()
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectId(projects)
  );
  const [view, setView] = useState<StudioView>('storyboard');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [saveTemplateProjectId, setSaveTemplateProjectId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  // Cloud auth & cross-device sync state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>('idle');
  const [cloudError, setCloudError] = useState('');
  const [skippedLargeCount, setSkippedLargeCount] = useState(0);
  const [mediaRefreshTick, setMediaRefreshTick] = useState(0);
  const cloudInitializedUidRef = useRef<string | null>(null);
  const uploadedAssetCacheRef = useRef<Set<string>>(new Set());
  const lastSyncedUpdatedAtRef = useRef<Map<string, number>>(new Map());
  const syncTimerRef = useRef<number | null>(null);
  const syncingRef = useRef(false);

  // Voiceover audio state (loaded from IndexedDB per active project)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Background music audio state (loaded from IndexedDB per active project)
  const [musicBlob, setMusicBlob] = useState<Blob | null>(null);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const musicRef = useRef<HTMLAudioElement>(null);

  // External video clip overlay state (CapCut-style, stored in IndexedDB)
  const [clipBlob, setClipBlob] = useState<Blob | null>(null);
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const clipVideoRef = useRef<HTMLVideoElement>(null);

  // Draft browser Speech Synthesis pacing state
  const speechSupported = useMemo(() => isSpeechSupported(), []);
  const [speechVoices, setSpeechVoices] = useState<SpeechVoiceOption[]>([]);
  const [draftSpeechEnabled, setDraftSpeechEnabled] = useState(false);
  const [draftSpeechVoiceURI, setDraftSpeechVoiceURI] = useState('');
  const [draftSpeechAutoPace, setDraftSpeechAutoPace] = useState(false);
  const spokenSceneIdxRef = useRef<number>(-1);
  const speechSceneStartWallRef = useRef<number>(0);

  // Shared playback state synced between Timeline and Preview
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const prevSfxTimeRef = useRef<number>(0);

  // Undo / Redo editing history stack for scene cuts, splits, effects & deletes
  const [pastScenes, setPastScenes] = useState<Scene[][]>([]);
  const [futureScenes, setFutureScenes] = useState<Scene[][]>([]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const totalDuration = useMemo(
    () =>
      activeProject
        ? getTotalDuration(activeProject.scenes, activeProject.voiceover?.duration)
        : 60,
    [activeProject]
  );

  // Hydrate full projects (including all uploaded images & traced sketches) from IndexedDB on mount
  const initialProjectsRef = useRef(projects);
  const idbReadFailedRef = useRef(false);
  const latestProjectsRef = useRef(projects);
  latestProjectsRef.current = projects;
  const [templatesHydrated, setTemplatesHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      void requestPersistentStorage();

      // Retry once on transient IndexedDB read errors before giving up
      let idbRes = await loadProjectsFromIdbDetailed();
      if (idbRes.status === 'error' && !cancelled) {
        await new Promise((r) => setTimeout(r, 250));
        idbRes = await loadProjectsFromIdbDetailed();
      }
      if (cancelled) return;

      if (idbRes.status === 'ok') {
        idbReadFailedRef.current = false;
        if (!editedBeforeHydrateRef.current) {
          setProjects(idbRes.data);
          setActiveProjectId((prev) =>
            idbRes.data.some((p) => p.id === prev) ? prev : loadActiveProjectId(idbRes.data)
          );
        }
      } else if (idbRes.status === 'empty') {
        if (!hasIdbBackupFlag()) {
          // Truly first visit — seed IndexedDB from initial localStorage projects
          await saveProjectsToIdb(latestProjectsRef.current);
        } else {
          // Guard against accidental wipe if browser evicted IndexedDB
          setToastMsg('Saved browser uploads could not be found — import a backup to restore.');
        }
      } else {
        // NEVER overwrite IndexedDB with slimmed localStorage fallback on a read error
        idbReadFailedRef.current = true;
        setToastMsg('Browser storage was busy — refresh before making changes to keep uploads safe.');
      }

      const tplRes = await loadCustomTemplatesFromIdb();
      if (!cancelled) {
        if (tplRes.status === 'ok') {
          setCustomTemplates(tplRes.data);
        } else if (tplRes.status === 'empty' && customTemplates.length > 0) {
          await saveCustomTemplatesToIdb(customTemplates);
        }
        setTemplatesHydrated(true);
      }

      setProjectsHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist full projects to IndexedDB (no 5MB limit!) + slim fallback mirror in localStorage
  useEffect(() => {
    if (!projectsHydrated) {
      if (projects !== initialProjectsRef.current) {
        editedBeforeHydrateRef.current = true;
      }
      return;
    }
    if (idbReadFailedRef.current) return;
    saveProjects(projects);
    void saveProjectsToIdb(projects).then((ok) => {
      if (!ok) {
        setToastMsg('Warning: browser storage is full — some uploads may not save.');
      }
    });
  }, [projects, projectsHydrated]);

  useEffect(() => {
    const flush = () => {
      if (projectsHydrated && !idbReadFailedRef.current) {
        void saveProjectsToIdb(latestProjectsRef.current);
      }
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [projectsHydrated]);

  useEffect(() => {
    if (!templatesHydrated) return;
    saveCustomTemplates(customTemplates);
    void saveCustomTemplatesToIdb(customTemplates);
  }, [customTemplates, templatesHydrated]);

  useEffect(() => {
    if (activeProjectId) saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  // Load persisted voiceover, background music & external video clip blobs when switching active project
  const prevActiveProjectIdRef = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let createdVoUrl: string | null = null;
    let createdMusicUrl: string | null = null;
    let createdClipUrl: string | null = null;
    const projectChanged = prevActiveProjectIdRef.current !== activeProjectId;
    prevActiveProjectIdRef.current = activeProjectId;
    if (projectChanged) {
      setIsPlaying(false);
      setCurrentTime(0);
      setPastScenes([]);
      setFutureScenes([]);
      stopDraftSpeech();
      spokenSceneIdxRef.current = -1;
    }

    void (async () => {
      const [voBlob, bgBlob, vidBlob] = await Promise.all([
        loadVoiceoverBlob(activeProjectId),
        loadMusicBlob(activeProjectId),
        loadVideoClipBlob(activeProjectId),
      ]);
      if (cancelled) return;
      if (voBlob) {
        createdVoUrl = URL.createObjectURL(voBlob);
        setAudioBlob(voBlob);
        setAudioUrl(createdVoUrl);
      } else {
        setAudioBlob(null);
        setAudioUrl(null);
      }
      if (bgBlob) {
        createdMusicUrl = URL.createObjectURL(bgBlob);
        setMusicBlob(bgBlob);
        setMusicUrl(createdMusicUrl);
      } else {
        setMusicBlob(null);
        setMusicUrl(null);
      }
      if (vidBlob) {
        createdClipUrl = URL.createObjectURL(vidBlob);
        setClipBlob(vidBlob);
        setClipUrl(createdClipUrl);
      } else {
        setClipBlob(null);
        setClipUrl(null);
      }
    })();

    return () => {
      cancelled = true;
      if (createdVoUrl) URL.revokeObjectURL(createdVoUrl);
      if (createdMusicUrl) URL.revokeObjectURL(createdMusicUrl);
      if (createdClipUrl) URL.revokeObjectURL(createdClipUrl);
    };
  }, [activeProjectId, mediaRefreshTick]);

  // Listen to Firebase Auth state (Google Sign-In)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (!user) {
        cloudInitializedUidRef.current = null;
        uploadedAssetCacheRef.current.clear();
        lastSyncedUpdatedAtRef.current.clear();
        setCloudSyncState('idle');
        setCloudError('');
        setSkippedLargeCount(0);
      }
    });
    return unsubscribe;
  }, []);

  const runCloudPullAndMerge = useCallback(async (user: User, announce = false) => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setCloudSyncState('syncing');
    setCloudError('');
    try {
      await upsertUserProfile(user);
      const cloudProjects = await loadAllCloudProjects(user.uid);
      const localNow = latestProjectsRef.current;

      const byId = new Map<string, VideoProject>();
      for (const lp of localNow) {
        byId.set(lp.id, lp);
      }
      const toPush: VideoProject[] = [];

      for (const cp of cloudProjects) {
        const localMatch = byId.get(cp.id);
        if (!localMatch || cp.updatedAt > localMatch.updatedAt) {
          byId.set(cp.id, cp);
          lastSyncedUpdatedAtRef.current.set(cp.id, cp.updatedAt);
        } else if (localMatch.updatedAt > cp.updatedAt) {
          toPush.push(localMatch);
        } else {
          lastSyncedUpdatedAtRef.current.set(cp.id, cp.updatedAt);
        }
      }

      for (const lp of localNow) {
        if (!cloudProjects.some((cp) => cp.id === lp.id)) {
          toPush.push(lp);
        }
      }

      const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
      if (merged.length > 0) {
        setProjects(merged);
        setActiveProjectId((prev) => (merged.some((p) => p.id === prev) ? prev : merged[0].id));
      }

      const skippedAll = new Set<string>();
      for (const proj of toPush) {
        const res = await syncProjectToCloud(user.uid, proj, uploadedAssetCacheRef.current);
        lastSyncedUpdatedAtRef.current.set(proj.id, proj.updatedAt);
        res.skippedLargeMedia.forEach((m) => skippedAll.add(m));
      }

      setSkippedLargeCount(skippedAll.size);
      setMediaRefreshTick((t) => t + 1);
      setCloudSyncState('synced');
      if (announce) {
        showToast(
          cloudProjects.length > 0
            ? `Synced ${merged.length} project(s) across your devices.`
            : 'All projects backed up to your Google account.'
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Cloud sync failed.';
      let friendly = 'Cloud sync paused. Your work is still saved in this browser.';
      if (raw.toLowerCase().includes('quota')) {
        friendly = 'Daily free cloud quota reached — resets tomorrow. Local browser save still works.';
      } else if (raw.toLowerCase().includes('permission')) {
        friendly = 'Please sign in with a verified Google account to sync.';
      }
      setCloudError(friendly);
      setCloudSyncState('error');
      if (announce) showToast(friendly);
    } finally {
      syncingRef.current = false;
    }
  }, []);

  // Automatically pull & merge cloud projects once signed in and local IDB is hydrated
  useEffect(() => {
    if (!authReady || !cloudUser || !projectsHydrated) return;
    if (cloudInitializedUidRef.current === cloudUser.uid) return;
    cloudInitializedUidRef.current = cloudUser.uid;
    void runCloudPullAndMerge(cloudUser, true);
  }, [authReady, cloudUser, projectsHydrated, runCloudPullAndMerge]);

  // Debounced push of changed projects only (quota-efficient)
  useEffect(() => {
    if (!authReady || !cloudUser || !projectsHydrated) return;
    if (cloudInitializedUidRef.current !== cloudUser.uid) return;

    const dirty = projects.filter(
      (p) => lastSyncedUpdatedAtRef.current.get(p.id) !== p.updatedAt
    );
    if (dirty.length === 0) return;

    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setCloudSyncState('syncing');
      setCloudError('');
      void (async () => {
        try {
          const skippedAll = new Set<string>();
          for (const proj of dirty) {
            const res = await syncProjectToCloud(
              cloudUser.uid,
              proj,
              uploadedAssetCacheRef.current
            );
            lastSyncedUpdatedAtRef.current.set(proj.id, proj.updatedAt);
            res.skippedLargeMedia.forEach((m) => skippedAll.add(m));
          }
          setSkippedLargeCount(skippedAll.size);
          setCloudSyncState('synced');
        } catch (err) {
          const raw = err instanceof Error ? err.message : '';
          setCloudError(
            raw.toLowerCase().includes('quota')
              ? 'Daily free cloud quota reached — resets tomorrow. Local browser save still works.'
              : 'Could not sync latest changes right now.'
          );
          setCloudSyncState('error');
        } finally {
          syncingRef.current = false;
        }
      })();
    }, 2500);

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [projects, authReady, cloudUser, projectsHydrated]);

  const handleCloudSignIn = useCallback(async () => {
    try {
      setCloudError('');
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Could not sign in with Google. Please allow popups and try again.');
      }
    }
  }, []);

  const handleCloudSignOut = useCallback(async () => {
    try {
      await signOutUser();
      showToast('Signed out — local projects remain saved in this browser.');
    } catch {
      showToast('Could not sign out right now.');
    }
  }, []);

  const handleCloudSyncNow = useCallback(() => {
    if (!cloudUser) return;
    void runCloudPullAndMerge(cloudUser, true);
  }, [cloudUser, runCloudPullAndMerge]);

  // Populate browser Speech Synthesis voices list
  useEffect(() => {
    if (!speechSupported) return;
    const loadVoices = () => setSpeechVoices(listSpeechVoices());
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      stopDraftSpeech();
    };
  }, [speechSupported]);

  // Sync audio element properties
  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.muted = isMuted || draftSpeechEnabled;
      el.volume = Math.min(1, Math.max(0, activeProject?.settings.voiceoverVolume ?? 1));
      el.playbackRate = playbackRate;
    }
    const mel = musicRef.current;
    const mMeta = activeProject?.backgroundMusic;
    if (mel && mMeta) {
      mel.loop = mMeta.loop;
      mel.muted = isMuted || mMeta.muted;
      mel.playbackRate = playbackRate;
      mel.volume = getMusicGainAtTime(mMeta, activeProject?.voiceover, currentTime, totalDuration);
    }
    const cel = clipVideoRef.current;
    const cMeta = activeProject?.videoClip;
    if (cel && cMeta) {
      const insideClip = currentTime >= cMeta.startTime && currentTime <= cMeta.endTime;
      const clipSpeed = Math.max(0.5, Math.min(2, cMeta.playbackSpeed ?? 1));
      cel.loop = cMeta.loop;
      cel.muted = isMuted || cMeta.muted || !insideClip;
      cel.volume = Math.min(1, Math.max(0, cMeta.volume));
      cel.playbackRate = playbackRate * clipSpeed;
      const targetClipTime = insideClip
        ? getClipSourceTime(cMeta, currentTime, cel.duration)
        : cMeta.trimStart;
      if (!isPlaying) {
        if (Math.abs(cel.currentTime - targetClipTime) > 0.12) {
          cel.currentTime = targetClipTime;
        }
        if (!cel.paused) cel.pause();
      } else if (insideClip) {
        if (Math.abs(cel.currentTime - targetClipTime) > 0.35) {
          cel.currentTime = targetClipTime;
        }
        if (cel.paused) {
          void cel.play().catch(() => {});
        }
      } else if (!cel.paused) {
        cel.pause();
      }
    }
  }, [
    isMuted,
    isPlaying,
    playbackRate,
    audioUrl,
    musicUrl,
    clipUrl,
    draftSpeechEnabled,
    activeProject?.settings.voiceoverVolume,
    activeProject?.voiceover,
    activeProject?.backgroundMusic,
    activeProject?.videoClip,
    currentTime,
    totalDuration,
  ]);

  // Playback clock (drives real audio elements or smooth timer + optional draft speech)
  useEffect(() => {
    if (!isPlaying) {
      stopDraftSpeech();
      spokenSceneIdxRef.current = -1;
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();

    const el = audioRef.current;
    const useVoAudio = Boolean(audioUrl && el && !draftSpeechEnabled);
    if (useVoAudio && el) {
      el.playbackRate = playbackRate;
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    } else if (el && !el.paused) {
      el.pause();
    }

    const mel = musicRef.current;
    if (musicUrl && mel && activeProject?.backgroundMusic) {
      const mDur = Math.max(0.5, activeProject.backgroundMusic.duration || 1);
      const targetMusicTime = activeProject.backgroundMusic.loop
        ? currentTime % mDur
        : Math.min(mDur, currentTime);
      if (Math.abs(mel.currentTime - targetMusicTime) > 0.35) {
        mel.currentTime = targetMusicTime;
      }
      mel.playbackRate = playbackRate;
      void mel.play().catch(() => {
        // ignore autoplay restrictions
      });
    }

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (useVoAudio && el && !el.paused) {
        setCurrentTime(el.currentTime);
        if (el.currentTime >= totalDuration || el.ended) {
          setIsPlaying(false);
          setCurrentTime(totalDuration);
          return;
        }
      } else {
        setCurrentTime((prev) => {
          const next = prev + dt * playbackRate;
          if (next >= totalDuration && !draftSpeechAutoPace) {
            setIsPlaying(false);
            return 0;
          }
          return Math.min(totalDuration, next);
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (el && !el.paused) el.pause();
      if (mel && !mel.paused) mel.pause();
    };
  }, [isPlaying, audioUrl, musicUrl, draftSpeechEnabled, draftSpeechAutoPace, playbackRate, totalDuration]);

  // Trigger live copyright-free SFX & stings when playhead crosses cue timestamps
  useEffect(() => {
    if (!isPlaying || isMuted || !activeProject) {
      prevSfxTimeRef.current = currentTime;
      return;
    }
    const s = activeProject.settings;
    if (!s.sfxEnabled && !s.hookOutroSting) {
      prevSfxTimeRef.current = currentTime;
      return;
    }
    const prevT = prevSfxTimeRef.current;
    prevSfxTimeRef.current = currentTime;
    // Ignore large manual seeks
    if (currentTime < prevT || currentTime - prevT > 0.65) return;
    const cues = buildProjectSfxCues(activeProject.scenes, totalDuration, s);
    const vol = s.sfxVolume ?? 0.35;
    for (const cue of cues) {
      if (cue.time >= prevT && cue.time < currentTime) {
        playLiveSfxCue(cue, vol);
      }
    }
  }, [currentTime, isPlaying, isMuted, activeProject, totalDuration]);

  // Speak active scene narration aloud when Draft Speech is toggled on
  const activeSceneIdx = useMemo(
    () => (activeProject ? getActiveSceneIndex(activeProject.scenes, currentTime) : 0),
    [activeProject, currentTime]
  );

  useEffect(() => {
    if (!isPlaying || !draftSpeechEnabled || isMuted || !activeProject) {
      return;
    }
    if (spokenSceneIdxRef.current === activeSceneIdx) return;

    const scene = activeProject.scenes[activeSceneIdx];
    if (!scene) return;
    spokenSceneIdxRef.current = activeSceneIdx;
    speechSceneStartWallRef.current = performance.now();

    speakDraftScene({
      text: scene.narration,
      voiceURI: draftSpeechVoiceURI || undefined,
      rate: playbackRate,
      onEnd: () => {
        if (!draftSpeechEnabled || !isPlaying) return;
        const elapsedSec = Math.max(
          1.5,
          Math.round(((performance.now() - speechSceneStartWallRef.current) / 1000) * 10) / 10
        );

        // Optionally lock scene end time to actual spoken duration
        if (draftSpeechAutoPace) {
          setProjects((prevProjects) =>
            prevProjects.map((proj) => {
              if (proj.id !== activeProject.id) return proj;
              const nextScenes = [...proj.scenes];
              const cur = nextScenes[activeSceneIdx];
              if (!cur) return proj;
              const newEnd = Math.round((cur.startTime + elapsedSec) * 10) / 10;
              nextScenes[activeSceneIdx] = { ...cur, endTime: newEnd };
              let cursor = newEnd;
              for (let j = activeSceneIdx + 1; j < nextScenes.length; j++) {
                const dur = Math.max(1.5, nextScenes[j].endTime - nextScenes[j].startTime);
                nextScenes[j] = {
                  ...nextScenes[j],
                  startTime: Math.round(cursor * 10) / 10,
                  endTime: Math.round((cursor + dur) * 10) / 10,
                };
                cursor = nextScenes[j].endTime;
              }
              return { ...proj, scenes: nextScenes, updatedAt: Date.now() };
            })
          );
        }

        if (activeSceneIdx < activeProject.scenes.length - 1) {
          const nextScene = activeProject.scenes[activeSceneIdx + 1];
          const targetStart = draftSpeechAutoPace
            ? Math.round((scene.startTime + elapsedSec) * 10) / 10
            : nextScene.startTime;
          setCurrentTime(targetStart);
        } else {
          setIsPlaying(false);
          setCurrentTime(0);
        }
      },
    });
  }, [
    isPlaying,
    draftSpeechEnabled,
    isMuted,
    activeProject,
    activeSceneIdx,
    draftSpeechVoiceURI,
    draftSpeechAutoPace,
    playbackRate,
  ]);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, time));
      prevSfxTimeRef.current = clamped;
      setCurrentTime(clamped);
      spokenSceneIdxRef.current = -1;
      stopDraftSpeech();
      if (audioRef.current && audioUrl) {
        audioRef.current.currentTime = clamped;
      }
      if (musicRef.current && musicUrl && activeProject?.backgroundMusic) {
        const mDur = Math.max(0.5, activeProject.backgroundMusic.duration || 1);
        musicRef.current.currentTime = activeProject.backgroundMusic.loop
          ? clamped % mDur
          : Math.min(mDur, clamped);
      }
      if (clipVideoRef.current && clipUrl && activeProject?.videoClip) {
        const cMeta = activeProject.videoClip;
        const cDur = Math.max(0.2, cMeta.duration || clipVideoRef.current.duration || 10);
        const inside = clamped >= cMeta.startTime && clamped <= cMeta.endTime;
        clipVideoRef.current.currentTime = inside
          ? cMeta.loop
            ? (cMeta.trimStart + Math.max(0, clamped - cMeta.startTime)) % cDur
            : Math.min(cDur, cMeta.trimStart + Math.max(0, clamped - cMeta.startTime))
          : cMeta.trimStart;
      }
    },
    [totalDuration, audioUrl, musicUrl, clipUrl, activeProject?.backgroundMusic, activeProject?.videoClip]
  );

  const handleAttachMusic = useCallback(
    async (blob: Blob, fileName: string, duration: number) => {
      if (!activeProject) return;
      const saved = await saveMusicBlob(activeProject.id, blob);
      if (!saved) {
        showToast('Warning: browser storage is full — music may not persist after reload.');
      }
      if (musicUrl) URL.revokeObjectURL(musicUrl);
      const nextUrl = URL.createObjectURL(blob);
      setMusicBlob(blob);
      setMusicUrl(nextUrl);
      updateActiveProject({
        ...activeProject,
        backgroundMusic: {
          fileName,
          mimeType: blob.type || 'audio/mpeg',
          duration,
          volume: 0.24,
          loop: true,
          fadeIn: true,
          fadeOut: true,
          autoDuck: true,
          duckLevel: 0.3,
          muted: false,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      if (saved) showToast(`Added music bed: ${fileName}`);
    },
    [activeProject, musicUrl]
  );

  const handleUpdateMusic = useCallback(
    (patch: Partial<BackgroundMusicMeta>) => {
      if (!activeProject?.backgroundMusic) return;
      updateActiveProject({
        ...activeProject,
        backgroundMusic: { ...activeProject.backgroundMusic, ...patch },
        updatedAt: Date.now(),
      });
    },
    [activeProject]
  );

  const handleRemoveMusic = useCallback(async () => {
    if (!activeProject) return;
    await deleteMusicBlob(activeProject.id);
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    setMusicBlob(null);
    setMusicUrl(null);
    updateActiveProject({ ...activeProject, backgroundMusic: undefined, updatedAt: Date.now() });
  }, [activeProject, musicUrl]);

  const handleAttachVideoClip = useCallback(
    async (blob: Blob, fileName: string, duration: number) => {
      if (!activeProject) return;
      const saved = await saveVideoClipBlob(activeProject.id, blob);
      if (!saved) {
        showToast('Warning: browser storage is full — video clip may not persist after reload.');
      }
      if (clipUrl) URL.revokeObjectURL(clipUrl);
      const nextUrl = URL.createObjectURL(blob);
      setClipBlob(blob);
      setClipUrl(nextUrl);
      const targetScene = activeProject.scenes[getActiveSceneIndex(activeProject.scenes, currentTime)] ?? activeProject.scenes[0];
      updateActiveProject({
        ...activeProject,
        videoClip: {
          fileName,
          mimeType: blob.type || 'video/mp4',
          duration,
          mode: 'pip',
          pipCorner: 'br',
          pipScale: 'md',
          syncMode: targetScene ? 'scene' : 'custom',
          sceneId: targetScene?.id,
          startTime: targetScene ? targetScene.startTime : 0,
          endTime: targetScene ? targetScene.endTime : Math.min(totalDuration, duration),
          trimStart: 0,
          volume: 0.7,
          muted: true,
          loop: false,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      if (saved) {
        showToast(`Attached clip "${fileName}" synced to ${targetScene ? targetScene.title : 'timeline'}`);
      }
    },
    [activeProject, clipUrl, currentTime, totalDuration]
  );

  const handleUpdateVideoClip = useCallback(
    (patch: Partial<VideoClipMeta>) => {
      if (!activeProject?.videoClip) return;
      updateActiveProject({
        ...activeProject,
        videoClip: { ...activeProject.videoClip, ...patch, updatedAt: Date.now() },
        updatedAt: Date.now(),
      });
    },
    [activeProject]
  );

  const handleRemoveVideoClip = useCallback(async () => {
    if (!activeProject) return;
    await deleteVideoClipBlob(activeProject.id);
    if (clipUrl) URL.revokeObjectURL(clipUrl);
    setClipBlob(null);
    setClipUrl(null);
    updateActiveProject({ ...activeProject, videoClip: undefined, updatedAt: Date.now() });
  }, [activeProject, clipUrl]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && currentTime >= totalDuration - 0.1) {
      handleSeek(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, currentTime, totalDuration, handleSeek]);

  const updateActiveProject = useCallback(
    (updated: VideoProject) => {
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    },
    []
  );

  const handleUpdateScenes = useCallback(
    (scenes: Scene[], recordHistory = false) => {
      if (!activeProject) return;
      if (recordHistory) {
        setPastScenes((prev) => [...prev.slice(-24), activeProject.scenes]);
        setFutureScenes([]);
      }
      // Keep any scene-synced external video clip locked automatically when scene cuts change
      let nextClip = activeProject.videoClip;
      if (nextClip && nextClip.syncMode === 'scene' && nextClip.sceneId) {
        const match = scenes.find((s) => s.id === nextClip!.sceneId);
        if (match) {
          nextClip = { ...nextClip, startTime: match.startTime, endTime: match.endTime };
        }
      }
      updateActiveProject({ ...activeProject, scenes, videoClip: nextClip, updatedAt: Date.now() });
    },
    [activeProject, updateActiveProject]
  );

  const handleUndo = useCallback(() => {
    if (!activeProject || pastScenes.length === 0) return;
    const previous = pastScenes[pastScenes.length - 1];
    setPastScenes((prev) => prev.slice(0, -1));
    setFutureScenes((prev) => [activeProject.scenes, ...prev.slice(0, 24)]);
    updateActiveProject({ ...activeProject, scenes: previous, updatedAt: Date.now() });
    showToast('Undid last edit');
  }, [activeProject, pastScenes, updateActiveProject]);

  const handleRedo = useCallback(() => {
    if (!activeProject || futureScenes.length === 0) return;
    const next = futureScenes[0];
    setFutureScenes((prev) => prev.slice(1));
    setPastScenes((prev) => [...prev.slice(-24), activeProject.scenes]);
    updateActiveProject({ ...activeProject, scenes: next, updatedAt: Date.now() });
    showToast('Redid edit');
  }, [activeProject, futureScenes, updateActiveProject]);

  // Global editing shortcuts: Space (Play/Pause), Ctrl/Cmd+Z (Undo), Ctrl/Cmd+Shift+Z (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const inField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable);
      if (inField) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.code === 'Space' && (view === 'timeline' || view === 'preview')) {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleTogglePlay, view]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<ProjectSettings>) => {
      if (!activeProject) return;
      updateActiveProject({
        ...activeProject,
        settings: { ...activeProject.settings, ...patch },
        updatedAt: Date.now(),
      });
    },
    [activeProject, updateActiveProject]
  );

  const handleAttachAudio = useCallback(
    async (
      blob: Blob,
      fileName: string,
      duration: number,
      peaks: number[],
      nextScenes?: Scene[]
    ) => {
      if (!activeProject) return;
      const [voOk, rawOk] = await Promise.all([
        saveVoiceoverBlob(activeProject.id, blob),
        saveRawVoiceoverBlob(activeProject.id, blob),
      ]);
      if (!voOk || !rawOk) {
        showToast('Warning: browser storage is full — voiceover may not persist after reload.');
      }
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = URL.createObjectURL(blob);
      setAudioBlob(blob);
      setAudioUrl(nextUrl);
      setCurrentTime(0);
      setIsPlaying(false);
      const syncedScenes =
        nextScenes ?? syncScenesToVoiceover(activeProject.scenes, duration, peaks);
      updateActiveProject({
        ...activeProject,
        scenes: syncedScenes,
        voiceover: {
          fileName,
          mimeType: blob.type || 'audio/mpeg',
          duration,
          peaks,
          hasRawBackup: rawOk,
          tune: undefined,
          updatedAt: Date.now(),
        },
        settings: {
          ...activeProject.settings,
          drawSpeed: 'voice-sync',
        },
        updatedAt: Date.now(),
      });
      if (voOk && rawOk) {
        showToast(
          nextScenes
            ? 'Caption recordings merged & synced to your voice'
            : 'Voiceover attached · Every scene synced to your voice seconds'
        );
      }
    },
    [activeProject, audioUrl, updateActiveProject]
  );

  const handleLoadRawVoiceover = useCallback(async (): Promise<Blob | null> => {
    if (!activeProject) return null;
    const raw = await loadRawVoiceoverBlob(activeProject.id);
    if (raw) return raw;
    // Legacy projects without backup: promote current audioBlob to backup on first access
    const current = audioBlob ?? (await loadVoiceoverBlob(activeProject.id));
    if (current) {
      await saveRawVoiceoverBlob(activeProject.id, current);
      return current;
    }
    return null;
  }, [activeProject, audioBlob]);

  const handleApplyTunedVoiceover = useCallback(
    async (blob: Blob, duration: number, peaks: number[], tune: VoiceoverTuneSettings) => {
      if (!activeProject?.voiceover) return;
      // Ensure original raw backup is saved before overwriting active voiceover
      const existingRaw = await loadRawVoiceoverBlob(activeProject.id);
      if (!existingRaw && audioBlob) {
        await saveRawVoiceoverBlob(activeProject.id, audioBlob);
      }
      await saveVoiceoverBlob(activeProject.id, blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = URL.createObjectURL(blob);
      setAudioBlob(blob);
      setAudioUrl(nextUrl);
      setIsPlaying(false);
      updateActiveProject({
        ...activeProject,
        voiceover: {
          ...activeProject.voiceover,
          mimeType: 'audio/wav',
          duration,
          peaks,
          hasRawBackup: true,
          tune,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      showToast('Applied noise removal & vocal tuning');
    },
    [activeProject, audioBlob, audioUrl, updateActiveProject]
  );

  const handleRevertVoiceover = useCallback(async () => {
    if (!activeProject?.voiceover) return;
    const raw = await loadRawVoiceoverBlob(activeProject.id);
    if (!raw) return;
    const { duration, peaks } = await decodeAudioPeaks(raw);
    await saveVoiceoverBlob(activeProject.id, raw);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const nextUrl = URL.createObjectURL(raw);
    setAudioBlob(raw);
    setAudioUrl(nextUrl);
    setIsPlaying(false);
    updateActiveProject({
      ...activeProject,
      voiceover: {
        ...activeProject.voiceover,
        mimeType: raw.type || 'audio/mpeg',
        duration,
        peaks,
        hasRawBackup: true,
        tune: undefined,
        updatedAt: Date.now(),
      },
      updatedAt: Date.now(),
    });
    showToast('Restored original raw voiceover');
  }, [activeProject, audioUrl, updateActiveProject]);

  const handleRemoveAudio = useCallback(async () => {
    if (!activeProject) return;
    await Promise.all([
      deleteVoiceoverBlob(activeProject.id),
      deleteRawVoiceoverBlob(activeProject.id),
    ]);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setIsPlaying(false);
    setCurrentTime(0);
    updateActiveProject({ ...activeProject, voiceover: undefined, updatedAt: Date.now() });
  }, [activeProject, audioUrl, updateActiveProject]);

  const handleCreatedProject = (project: VideoProject) => {
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(project.id);
    setNewModalOpen(false);
    setView('storyboard');
  };

  const handleDuplicateProject = (id: string) => {
    const src = projects.find((p) => p.id === id);
    if (!src) return;
    const now = Date.now();
    const copy: VideoProject = {
      ...src,
      id: makeId('proj'),
      title: `${src.title} (Copy)`,
      voiceover: undefined,
      scenes: src.scenes.map((s) => ({ ...s, id: makeId('scene') })),
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [copy, ...prev]);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    void deleteVoiceoverBlob(id);
    void deleteRawVoiceoverBlob(id);
    void deleteMusicBlob(id);
    void deleteVideoClipBlob(id);
    lastSyncedUpdatedAtRef.current.delete(id);
    if (cloudUser) {
      void deleteCloudProject(cloudUser.uid, id).catch(() => {});
    }
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeProjectId && next[0]) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleImportJson = (
    imported: VideoProject,
    meta?: { restoredMediaCount?: number; storageWarning?: boolean }
  ) => {
    setProjects((prev) => [imported, ...prev]);
    setActiveProjectId(imported.id);
    setView('storyboard');
    if (meta?.storageWarning) {
      showToast('Imported project, but some media could not fit in browser storage.');
    } else if (meta?.restoredMediaCount && meta.restoredMediaCount > 0) {
      showToast(`Restored "${imported.title}" with ${meta.restoredMediaCount} uploaded media file(s).`);
    } else {
      showToast(`Imported "${imported.title}"`);
    }
  };

  const handleJumpToPreview = (time: number) => {
    handleSeek(time);
    setView('preview');
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 2800);
  };

  const saveTemplateTarget = saveTemplateProjectId
    ? projects.find((p) => p.id === saveTemplateProjectId) ?? null
    : null;

  const handleSaveTemplate = async (opts: {
    name: string;
    description: string;
    niche: VideoNiche;
    includeVoiceover: boolean;
  }) => {
    if (!saveTemplateTarget) return;
    const now = Date.now();
    const tplId = makeId('tpl');
    const sourceBlob =
      opts.includeVoiceover
        ? saveTemplateTarget.id === activeProjectId && audioBlob
          ? audioBlob
          : await loadVoiceoverBlob(saveTemplateTarget.id)
        : null;

    if (sourceBlob) {
      await saveTemplateVoiceoverBlob(tplId, sourceBlob);
    }

    const template: CustomTemplate = {
      id: tplId,
      name: opts.name,
      description: opts.description,
      niche: opts.niche,
      tone: saveTemplateTarget.tone,
      targetLengthSec: getTotalDuration(
        saveTemplateTarget.scenes,
        saveTemplateTarget.voiceover?.duration
      ),
      hookSummary: saveTemplateTarget.hookSummary,
      scenes: saveTemplateTarget.scenes.map((s) => ({ ...s, id: makeId('scene') })),
      hasVoiceover: Boolean(sourceBlob && saveTemplateTarget.voiceover),
      voiceover:
        sourceBlob && saveTemplateTarget.voiceover
          ? { ...saveTemplateTarget.voiceover, updatedAt: now }
          : undefined,
      settings: { ...saveTemplateTarget.settings },
      createdAt: now,
      updatedAt: now,
    };

    const nextTemplates = [template, ...customTemplates];
    const check = saveCustomTemplates(nextTemplates);
    if (!check.ok) {
      if (sourceBlob) await deleteTemplateVoiceoverBlob(tplId);
      throw new Error(check.error || 'Could not save template.');
    }
    setCustomTemplates(nextTemplates);
    showToast(
      template.hasVoiceover
        ? `Saved "${template.name}" with synced voiceover`
        : `Saved "${template.name}" to My Templates`
    );
  };

  const handleUseCustomTemplate = async (tpl: CustomTemplate) => {
    const now = Date.now();
    const newProjId = makeId('proj');
    let voiceoverMeta = undefined;

    if (tpl.hasVoiceover && tpl.voiceover) {
      const tplBlob = await loadTemplateVoiceoverBlob(tpl.id);
      if (tplBlob) {
        await saveVoiceoverBlob(newProjId, tplBlob);
        voiceoverMeta = { ...tpl.voiceover, updatedAt: now };
      }
    }

    const project: VideoProject = {
      id: newProjId,
      title: tpl.name,
      topic: tpl.description || tpl.name,
      niche: tpl.niche,
      tone: tpl.tone,
      targetLengthSec: tpl.targetLengthSec,
      hookSummary: tpl.hookSummary,
      scenes: tpl.scenes.map((s) => ({ ...s, id: makeId('scene') })),
      voiceover: voiceoverMeta,
      settings: { ...tpl.settings },
      createdAt: now,
      updatedAt: now,
    };

    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(newProjId);
    setNewModalOpen(false);
    setView(voiceoverMeta ? 'timeline' : 'storyboard');
    showToast(
      voiceoverMeta
        ? `Loaded "${tpl.name}" with synced voiceover & timing`
        : `Created project from "${tpl.name}"`
    );
  };

  const handleImportCustomTemplate = (tpl: CustomTemplate) => {
    const nextTemplates = [tpl, ...customTemplates];
    const check = saveCustomTemplates(nextTemplates);
    if (!check.ok) {
      showToast(check.error || 'Browser storage is full.');
      return;
    }
    setCustomTemplates(nextTemplates);
    showToast(`Imported template "${tpl.name}"`);
  };

  const handleDeleteCustomTemplate = (id: string) => {
    void deleteTemplateVoiceoverBlob(id);
    setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
    showToast('Template removed');
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900">
      {/* Hidden shared HTML5 audio elements synced across Timeline and Preview */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}
      {musicUrl && (
        <audio
          ref={musicRef}
          src={musicUrl}
          preload="auto"
          loop={activeProject?.backgroundMusic?.loop ?? true}
          className="hidden"
        />
      )}
      {clipUrl && (
        <video
          ref={clipVideoRef}
          src={clipUrl}
          playsInline
          preload="auto"
          loop={activeProject?.videoClip?.loop ?? false}
          className="pointer-events-none fixed -left-[9999px] h-px w-px opacity-0"
        />
      )}

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setView('projects')}
            className="font-display text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
          >
            Inkline
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav
            aria-label="Studio workspace"
            className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative py-5 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Cloud sync + 1 primary CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <CloudSyncButton
              user={cloudUser}
              authReady={authReady}
              syncState={cloudSyncState}
              lastError={cloudError}
              skippedLargeCount={skippedLargeCount}
              onSignIn={handleCloudSignIn}
              onSignOut={handleCloudSignOut}
              onSyncNow={handleCloudSyncNow}
            />
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              New Video
            </button>
          </div>
        </div>
      </header>

      <main className="pb-12">
        {view === 'projects' && (
          <ProjectsView
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={(id) => {
              setActiveProjectId(id);
              setView('storyboard');
            }}
            onNewVideo={() => setNewModalOpen(true)}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onSaveProjectAsTemplate={(id) => setSaveTemplateProjectId(id)}
            onImportJson={handleImportJson}
          />
        )}

        {view === 'storyboard' && activeProject && (
          <StoryboardView
            project={activeProject}
            onUpdateProject={updateActiveProject}
            onJumpToPreview={handleJumpToPreview}
            onGoToTimeline={() => setView('timeline')}
            onSaveAsTemplate={() => setSaveTemplateProjectId(activeProject.id)}
          />
        )}

        {view === 'timeline' && activeProject && (
          <TimelineView
            project={activeProject}
            audioUrl={audioUrl}
            musicUrl={musicUrl}
            currentTime={currentTime}
            isPlaying={isPlaying}
            playbackRate={playbackRate}
            speechSupported={speechSupported}
            speechVoices={speechVoices}
            draftSpeechEnabled={draftSpeechEnabled}
            draftSpeechVoiceURI={draftSpeechVoiceURI}
            draftSpeechAutoPace={draftSpeechAutoPace}
            onSeek={handleSeek}
            onTogglePlay={handleTogglePlay}
            onSetPlaybackRate={setPlaybackRate}
            onAttachAudio={handleAttachAudio}
            onRemoveAudio={handleRemoveAudio}
            onLoadRawVoiceover={handleLoadRawVoiceover}
            onApplyTunedVoiceover={handleApplyTunedVoiceover}
            onRevertVoiceover={handleRevertVoiceover}
            onAttachMusic={handleAttachMusic}
            onUpdateMusic={handleUpdateMusic}
            onRemoveMusic={handleRemoveMusic}
            onAttachClip={handleAttachVideoClip}
            onUpdateClip={handleUpdateVideoClip}
            onRemoveClip={handleRemoveVideoClip}
            onSetVoiceoverVolume={(voiceoverVolume) =>
              handleUpdateSettings({ voiceoverVolume })
            }
            onToggleDraftSpeech={(enabled) => {
              setDraftSpeechEnabled(enabled);
              spokenSceneIdxRef.current = -1;
              if (!enabled) stopDraftSpeech();
            }}
            onSetDraftSpeechVoice={setDraftSpeechVoiceURI}
            onSetDraftSpeechAutoPace={setDraftSpeechAutoPace}
            onUpdateScenes={handleUpdateScenes}
            canUndo={pastScenes.length > 0}
            canRedo={futureScenes.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        )}

        {view === 'preview' && activeProject && (
          <PreviewView
            project={activeProject}
            audioUrl={audioUrl}
            musicUrl={musicUrl}
            clipVideoRef={clipVideoRef}
            currentTime={currentTime}
            isPlaying={isPlaying}
            isMuted={isMuted}
            playbackRate={playbackRate}
            speechSupported={speechSupported}
            draftSpeechEnabled={draftSpeechEnabled}
            onSeek={handleSeek}
            onTogglePlay={handleTogglePlay}
            onToggleMute={() => setIsMuted((m) => !m)}
            onSetPlaybackRate={setPlaybackRate}
            onToggleDraftSpeech={(enabled) => {
              setDraftSpeechEnabled(enabled);
              spokenSceneIdxRef.current = -1;
              if (!enabled) stopDraftSpeech();
            }}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {view === 'export' && activeProject && (
          <ExportView
            project={activeProject}
            audioBlob={audioBlob}
            musicBlob={musicBlob}
            clipBlob={clipBlob}
          />
        )}
      </main>

      <NewVideoModal
        open={newModalOpen}
        customTemplates={customTemplates}
        onClose={() => setNewModalOpen(false)}
        onCreated={handleCreatedProject}
        onUseCustomTemplate={handleUseCustomTemplate}
        onImportCustomTemplate={handleImportCustomTemplate}
        onDeleteCustomTemplate={handleDeleteCustomTemplate}
        onOpenSaveCurrentTemplate={() => {
          if (activeProject) setSaveTemplateProjectId(activeProject.id);
        }}
      />

      {saveTemplateTarget && (
        <SaveTemplateModal
          open={saveTemplateProjectId !== null}
          project={saveTemplateTarget}
          hasVoiceoverAudio={Boolean(
            saveTemplateTarget.voiceover &&
              (saveTemplateTarget.id !== activeProjectId || audioBlob)
          )}
          onClose={() => setSaveTemplateProjectId(null)}
          onSave={handleSaveTemplate}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}

      <GlobalTooltip />
    </div>
  );
}
