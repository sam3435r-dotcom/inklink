import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mic,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { type BoardTheme, type Scene } from '../types';
import { assembleSceneTakes, processSingleTake } from '../lib/guidedVoiceRecorder';
import { DoodleSvg } from './DoodleSvg';
import { HelpTip } from './HelpTip';

interface GuidedVoiceModalProps {
  scenes: Scene[];
  boardTheme: BoardTheme;
  markerColor: string;
  onUpdateNarration: (sceneId: string, narration: string) => void;
  onMatchDrawing?: (sceneId: string, captionText: string) => void;
  onClose: () => void;
  onComplete: (result: {
    blob: Blob;
    duration: number;
    peaks: number[];
    updatedScenes: Scene[];
  }) => Promise<void>;
}

interface TakeEntry {
  rawBlob: Blob;
  previewUrl: string;
  duration: number;
}

export function GuidedVoiceModal({
  scenes,
  boardTheme,
  markerColor,
  onUpdateNarration,
  onMatchDrawing,
  onClose,
  onComplete,
}: GuidedVoiceModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [takes, setTakes] = useState<Record<string, TakeEntry>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [playingSceneId, setPlayingSceneId] = useState<string | null>(null);
  const [autoTrim, setAutoTrim] = useState(true);
  const [autoClean, setAutoClean] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [isAssembling, setIsAssembling] = useState(false);
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [draftNarration, setDraftNarration] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const takesRef = useRef<Record<string, TakeEntry>>({});
  takesRef.current = takes;

  const activeScene = scenes[activeIdx] ?? scenes[0];
  const activeTake = activeScene ? takes[activeScene.id] : undefined;
  const recordedCount = scenes.filter((s) => Boolean(takes[s.id])).length;

  const stopMicResources = useCallback(() => {
    cancelAnimationFrame(meterRafRef.current);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (meterCtxRef.current) {
      void meterCtxRef.current.close();
      meterCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPlayingSceneId(null);
  }, []);

  // Cleanup all mic handles, audio players, and preview URLs on unmount
  useEffect(() => {
    return () => {
      stopMicResources();
      stopPreviewAudio();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      Object.values(takesRef.current).forEach((entry) => URL.revokeObjectURL(entry.previewUrl));
    };
  }, [stopMicResources, stopPreviewAudio]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!activeScene || isRecording || isAssembling) return;
    setError('');
    stopPreviewAudio();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser.');
      return;
    }

    const targetSceneId = activeScene.id;
    const targetIdx = activeIdx;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      meterCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setMicLevel(Math.min(1, avg / 85));
        meterRafRef.current = requestAnimationFrame(updateLevel);
      };
      meterRafRef.current = requestAnimationFrame(updateLevel);

      const mimeOptions = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(
        stream,
        chosenMime ? { mimeType: chosenMime } : undefined
      );
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || 'audio/webm';
        const rawBlob = new Blob(chunksRef.current, { type: mime });
        stopMicResources();
        setIsRecording(false);
        setRecordElapsed(0);

        if (rawBlob.size < 200) {
          setError('Recording was too short. Hold the mic open for at least a moment.');
          return;
        }

        try {
          const processed = await processSingleTake(rawBlob, autoTrim);
          const previewUrl = URL.createObjectURL(processed.blob);

          setTakes((prev) => {
            const existing = prev[targetSceneId];
            if (existing) URL.revokeObjectURL(existing.previewUrl);
            return {
              ...prev,
              [targetSceneId]: {
                rawBlob,
                previewUrl,
                duration: processed.duration,
              },
            };
          });

          if (autoAdvance) {
            const nextUnrecorded = scenes.findIndex(
              (s, i) => i > targetIdx && !takesRef.current[s.id] && s.id !== targetSceneId
            );
            if (nextUnrecorded !== -1) {
              setActiveIdx(nextUnrecorded);
            } else if (targetIdx < scenes.length - 1) {
              setActiveIdx(targetIdx + 1);
            }
          }
        } catch {
          setError('Could not process that take. Try recording that caption again.');
        }
      };

      recorder.start(200);
      startTimeRef.current = Date.now();
      setRecordElapsed(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordElapsed((Date.now() - startTimeRef.current) / 1000);
      }, 100);
    } catch {
      setError('Microphone access was denied. Allow mic permission in your browser and retry.');
      stopMicResources();
    }
  }, [
    activeScene,
    activeIdx,
    autoAdvance,
    autoTrim,
    isAssembling,
    isRecording,
    scenes,
    stopMicResources,
    stopPreviewAudio,
  ]);

  const togglePlayTake = (sceneId: string) => {
    const entry = takes[sceneId];
    if (!entry) return;
    if (playingSceneId === sceneId) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    const audio = new Audio(entry.previewUrl);
    previewAudioRef.current = audio;
    setPlayingSceneId(sceneId);
    audio.onended = () => setPlayingSceneId(null);
    audio.onerror = () => setPlayingSceneId(null);
    void audio.play();
  };

  const deleteTake = (sceneId: string) => {
    if (playingSceneId === sceneId) stopPreviewAudio();
    setTakes((prev) => {
      const entry = prev[sceneId];
      if (!entry) return prev;
      URL.revokeObjectURL(entry.previewUrl);
      const next = { ...prev };
      delete next[sceneId];
      return next;
    });
  };

  const commitCaptionEdit = useCallback(() => {
    if (!activeScene) return;
    const trimmed = draftNarration.trim();
    if (trimmed !== (activeScene.narration ?? '').trim()) {
      onUpdateNarration(activeScene.id, trimmed);
    }
    setIsEditingCaption(false);
  }, [activeScene, draftNarration, onUpdateNarration]);

  // Reset inline caption editor when switching scenes
  useEffect(() => {
    setIsEditingCaption(false);
    setDraftNarration(activeScene?.narration ?? '');
  }, [activeScene?.id, activeScene?.narration]);

  // Spacebar toggles record/stop when modal is open and not typing in caption editor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape' && isEditingCaption) {
          e.preventDefault();
          commitCaptionEdit();
        }
        return;
      }
      if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (isRecording) stopRecording();
        else void startRecording();
      } else if (e.key === 'Escape' && !isRecording && !isAssembling) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commitCaptionEdit, isAssembling, isEditingCaption, isRecording, onClose, startRecording, stopRecording]);

  const handleAssemble = async () => {
    if (recordedCount === 0 || isAssembling || isRecording) return;
    stopPreviewAudio();
    setError('');
    setIsAssembling(true);
    try {
      const latestScenes =
        isEditingCaption && activeScene
          ? scenes.map((s) =>
              s.id === activeScene.id ? { ...s, narration: draftNarration.trim() } : s
            )
          : scenes;
      if (isEditingCaption) commitCaptionEdit();
      const rawMap: Record<string, Blob> = {};
      for (const [id, entry] of Object.entries(takes)) {
        rawMap[id] = entry.rawBlob;
      }
      const result = await assembleSceneTakes(latestScenes, rawMap, {
        autoTrim,
        autoClean,
        gapSec: 0.28,
      });
      await onComplete(result);
      onClose();
    } catch {
      setError('Could not combine your recordings. Please try again.');
      setIsAssembling(false);
    }
  };

  if (!activeScene) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Record by caption"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-zinc-900">Record by Caption</h2>
              <HelpTip text="Read each scene caption into your mic one at a time. When done, Inkline trims dead air, cleans background noise, stitches one smooth voiceover, and syncs every scene cut to your real voice." />
            </div>
            <p className="text-xs text-zinc-500">
              Your real voice · {recordedCount} of {scenes.length} captions recorded
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRecording || isAssembling}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-40"
            aria-label="Close recorder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scene Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5">
          {scenes.map((scene, idx) => {
            const done = Boolean(takes[scene.id]);
            const isCurrent = idx === activeIdx;
            return (
              <button
                key={scene.id}
                type="button"
                disabled={isRecording || isAssembling}
                onClick={() => {
                  stopPreviewAudio();
                  setActiveIdx(idx);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                  isCurrent
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-50'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums">{idx + 1}</span>
                <span className="max-w-[96px] truncate">{scene.title}</span>
                {done && <Check className="h-3 w-3 text-emerald-600" />}
              </button>
            );
          })}
        </div>

        {/* Main Teleprompter Stage */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-6 sm:px-10">
          {/* Small Visual Reference */}
          <div className="mb-5 flex w-full max-w-2xl items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
            <div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
              {activeScene.customImageDataUrl ? (
                <img
                  src={activeScene.customImageDataUrl}
                  alt={activeScene.title}
                  className="h-full w-full object-contain"
                />
              ) : (
                <DoodleSvg
                  doodle={activeScene.doodle}
                  boardTheme={boardTheme}
                  markerColor={markerColor}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-medium text-zinc-500 tabular-nums">
                  SCENE {String(activeIdx + 1).padStart(2, '0')} /{' '}
                  {String(scenes.length).padStart(2, '0')}
                </span>
                {activeTake && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 tabular-nums">
                    {activeTake.duration.toFixed(1)}s recorded
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-sm font-semibold text-zinc-900">
                {activeScene.title}
              </p>
              {activeScene.textCue && (
                <p className="truncate text-xs text-zinc-500">Cue: {activeScene.textCue}</p>
              )}
            </div>
          </div>

          {/* Teleprompter Caption (click Edit caption to refine words live) */}
          <div className="w-full max-w-2xl text-center">
            {isEditingCaption ? (
              <div className="flex flex-col items-center gap-2.5">
                <textarea
                  value={draftNarration}
                  onChange={(e) => setDraftNarration(e.target.value)}
                  onBlur={commitCaptionEdit}
                  rows={3}
                  autoFocus
                  placeholder="Type the caption you want to read..."
                  className="w-full resize-none rounded-xl border border-blue-400 bg-white px-4 py-3 text-center text-lg font-medium leading-relaxed text-zinc-900 shadow-xs focus:border-blue-600 focus:outline-none sm:text-xl"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={commitCaptionEdit}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save caption
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <p className="text-xl font-medium leading-relaxed text-zinc-900 sm:text-2xl">
                  {activeScene.narration || activeScene.textCue || activeScene.title}
                </p>
                {!isRecording && !isAssembling && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftNarration(activeScene.narration ?? '');
                        setIsEditingCaption(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                      title="Edit this caption before or after recording"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit caption
                    </button>
                    {onMatchDrawing && !activeScene.customImageDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onMatchDrawing(
                            activeScene.id,
                            activeScene.narration || activeScene.textCue || activeScene.title
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
                        title="Redraw this scene's board sketch to match the caption text"
                      >
                        <Sparkles className="h-3 w-3" />
                        Match drawing
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Recording Meter */}
          <div className="mt-6 flex h-9 items-center justify-center gap-3">
            {isRecording ? (
              <>
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
                <span className="font-mono text-sm font-semibold text-red-700 tabular-nums">
                  {recordElapsed.toFixed(1)}s
                </span>
                <div className="flex h-5 items-center gap-0.5">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-sm bg-red-500 transition-all duration-75"
                      style={{
                        height: `${Math.max(20, Math.min(100, micLevel * (52 + ((i * 23) % 68))))}%`,
                      }}
                    />
                  ))}
                </div>
              </>
            ) : (
              <span className="text-xs text-zinc-400">
                Press <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">Space</kbd> or tap Record to read this caption
              </span>
            )}
          </div>

          {/* Transport Buttons */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={activeIdx === 0 || isRecording || isAssembling}
              onClick={() => {
                stopPreviewAudio();
                setActiveIdx((i) => Math.max(0, i - 1));
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 disabled:opacity-35"
              title="Previous caption"
              aria-label="Previous caption"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {!isRecording ? (
              <button
                type="button"
                disabled={isAssembling}
                onClick={() => void startRecording()}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
              >
                {activeTake ? <RotateCcw className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {activeTake ? 'Re-Record Take' : 'Record Caption'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-6 text-sm font-medium text-white transition-colors hover:bg-red-700"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Take
              </button>
            )}

            {activeTake && !isRecording && (
              <>
                <button
                  type="button"
                  onClick={() => togglePlayTake(activeScene.id)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
                >
                  {playingSceneId === activeScene.id ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Listen
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => deleteTake(activeScene.id)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  title="Delete this take"
                  aria-label="Delete this take"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              disabled={activeIdx >= scenes.length - 1 || isRecording || isAssembling}
              onClick={() => {
                stopPreviewAudio();
                setActiveIdx((i) => Math.min(scenes.length - 1, i + 1));
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 disabled:opacity-35"
              title="Next caption"
              aria-label="Next caption"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <p className="mt-4 max-w-md rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-col gap-3 border-t border-zinc-200 bg-zinc-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-700">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={autoTrim}
                onChange={(e) => setAutoTrim(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Auto-trim silence</span>
              <HelpTip text="Automatically cuts quiet pauses before and after each caption you read so transitions stay tight and snappy." />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={autoClean}
                onChange={(e) => setAutoClean(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Clean mic audio</span>
              <HelpTip text="Applies Podcast Clean tuning to remove room hum/hiss, boost vocal clarity, and even out volume." />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Auto-advance</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isRecording || isAssembling}
              className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={recordedCount === 0 || isRecording || isAssembling}
              onClick={() => void handleAssemble()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              {isAssembling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Building voiceover...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Build &amp; Sync Voiceover
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
