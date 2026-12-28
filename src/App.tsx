import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type BackgroundMusicMeta,
  type CustomTemplate,
  type ProjectSettings,
  type Scene,
  type StudioView,
  type VideoNiche,
  type VideoProject,
} from './types';
import { getActiveSceneIndex, getTotalDuration } from './lib/audio';
import {
  isSpeechSupported,
  listSpeechVoices,
  speakDraftScene,
  stopDraftSpeech,
  type SpeechVoiceOption,
} from './lib/speech';
import {
  deleteMusicBlob,
  deleteTemplateVoiceoverBlob,
  deleteVoiceoverBlob,
  loadActiveProjectId,
  loadCustomTemplates,
  loadMusicBlob,
  loadProjects,
  loadTemplateVoiceoverBlob,
  loadVoiceoverBlob,
  makeId,
  saveActiveProjectId,
  saveCustomTemplates,
  saveMusicBlob,
  saveProjects,
  saveTemplateVoiceoverBlob,
  saveVoiceoverBlob,
} from './lib/storage';
import { ProjectsView } from './components/ProjectsView';
import { StoryboardView } from './components/StoryboardView';
import { TimelineView } from './components/TimelineView';
import { PreviewView } from './components/PreviewView';
import { ExportView } from './components/ExportView';
import { NewVideoModal } from './components/NewVideoModal';
import { SaveTemplateModal } from './components/SaveTemplateModal';

const NAV_ITEMS: Array<{ id: StudioView; label: string }> = [
  { id: 'projects', label: 'Projects' },
  { id: 'storyboard', label: 'Storyboard' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'preview', label: 'Preview' },
  { id: 'export', label: 'Export' },
];

export default function App() {
  const [projects, setProjects] = useState<VideoProject[]>(() => loadProjects());
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>(() =>
    loadCustomTemplates()
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectId(loadProjects())
  );
  const [view, setView] = useState<StudioView>('storyboard');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [saveTemplateProjectId, setSaveTemplateProjectId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  // Voiceover audio state (loaded from IndexedDB per active project)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Background music audio state (loaded from IndexedDB per active project)
  const [musicBlob, setMusicBlob] = useState<Blob | null>(null);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const musicRef = useRef<HTMLAudioElement>(null);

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

  // Persist projects to localStorage
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveCustomTemplates(customTemplates);
  }, [customTemplates]);

  useEffect(() => {
    if (activeProjectId) saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  // Load persisted voiceover & background music blobs when switching active project
  useEffect(() => {
    let cancelled = false;
    let createdVoUrl: string | null = null;
    let createdMusicUrl: string | null = null;
    setIsPlaying(false);
    setCurrentTime(0);
    stopDraftSpeech();
    spokenSceneIdxRef.current = -1;

    void (async () => {
      const [voBlob, bgBlob] = await Promise.all([
        loadVoiceoverBlob(activeProjectId),
        loadMusicBlob(activeProjectId),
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
    })();

    return () => {
      cancelled = true;
      if (createdVoUrl) URL.revokeObjectURL(createdVoUrl);
      if (createdMusicUrl) URL.revokeObjectURL(createdMusicUrl);
    };
  }, [activeProjectId]);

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
      const baseVol = Math.min(1, Math.max(0, mMeta.volume));
      const remaining = totalDuration - currentTime;
      mel.volume =
        mMeta.fadeOut && remaining < 2.5 && remaining >= 0
          ? baseVol * Math.max(0, remaining / 2.5)
          : baseVol;
    }
  }, [
    isMuted,
    playbackRate,
    audioUrl,
    musicUrl,
    draftSpeechEnabled,
    activeProject?.settings.voiceoverVolume,
    activeProject?.backgroundMusic,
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
    },
    [totalDuration, audioUrl, musicUrl, activeProject?.backgroundMusic]
  );

  const handleAttachMusic = useCallback(
    async (blob: Blob, fileName: string, duration: number) => {
      if (!activeProject) return;
      await saveMusicBlob(activeProject.id, blob);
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
          volume: 0.18,
          loop: true,
          fadeOut: true,
          muted: false,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      showToast(`Added music bed: ${fileName}`);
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
    (scenes: Scene[]) => {
      if (!activeProject) return;
      updateActiveProject({ ...activeProject, scenes, updatedAt: Date.now() });
    },
    [activeProject, updateActiveProject]
  );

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
    async (blob: Blob, fileName: string, duration: number, peaks: number[]) => {
      if (!activeProject) return;
      await saveVoiceoverBlob(activeProject.id, blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = URL.createObjectURL(blob);
      setAudioBlob(blob);
      setAudioUrl(nextUrl);
      setCurrentTime(0);
      setIsPlaying(false);
      updateActiveProject({
        ...activeProject,
        voiceover: {
          fileName,
          mimeType: blob.type || 'audio/mpeg',
          duration,
          peaks,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
    },
    [activeProject, audioUrl, updateActiveProject]
  );

  const handleRemoveAudio = useCallback(async () => {
    if (!activeProject) return;
    await deleteVoiceoverBlob(activeProject.id);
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
    void deleteMusicBlob(id);
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (id === activeProjectId && next[0]) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleImportJson = (imported: VideoProject) => {
    const now = Date.now();
    const clean: VideoProject = {
      ...imported,
      id: makeId('proj'),
      voiceover: undefined,
      scenes: imported.scenes.map((s) => ({ ...s, id: makeId('scene') })),
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [clean, ...prev]);
    setActiveProjectId(clean.id);
    setView('storyboard');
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

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            New Video
          </button>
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
            onAttachMusic={handleAttachMusic}
            onUpdateMusic={handleUpdateMusic}
            onRemoveMusic={handleRemoveMusic}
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
          />
        )}

        {view === 'preview' && activeProject && (
          <PreviewView
            project={activeProject}
            audioUrl={audioUrl}
            musicUrl={musicUrl}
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
          <ExportView project={activeProject} audioBlob={audioBlob} musicBlob={musicBlob} />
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
    </div>
  );
}
