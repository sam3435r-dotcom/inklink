import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Copy,
  ListChecks,
  Mic,
  Music2,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Scissors,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type BackgroundMusicMeta,
  type CameraMotion,
  type Scene,
  type SceneTransition,
  type VideoClipMeta,
  type VideoProject,
  type VoiceoverTuneSettings,
} from '../types';
import { makeId } from '../lib/storage';
import {
  decodeAudioPeaks,
  distributeScenesEvenly,
  formatTime,
  getActiveSceneIndex,
  getTotalDuration,
  rescaleScenesToDuration,
  syncScenesToVoiceover,
} from '../lib/audio';
import { type SpeechVoiceOption } from '../lib/speech';
import { DoodleSvg } from './DoodleSvg';
import { VideoClipPanel } from './VideoClipPanel';
import { VoiceoverTunerPanel } from './VoiceoverTunerPanel';
import { GuidedVoiceModal } from './GuidedVoiceModal';
import { HelpTip } from './HelpTip';
import { composeSketchFromDescription } from '../lib/sketchComposer';

interface TimelineViewProps {
  project: VideoProject;
  audioUrl: string | null;
  musicUrl: string | null;
  currentTime: number;
  isPlaying: boolean;
  playbackRate: number;
  speechSupported: boolean;
  speechVoices: SpeechVoiceOption[];
  draftSpeechEnabled: boolean;
  draftSpeechVoiceURI: string;
  draftSpeechAutoPace: boolean;
  onSeek: (time: number) => void;
  onTogglePlay: () => void;
  onSetPlaybackRate: (rate: number) => void;
  onAttachAudio: (
    blob: Blob,
    fileName: string,
    duration: number,
    peaks: number[],
    nextScenes?: Scene[]
  ) => Promise<void>;
  onRemoveAudio: () => Promise<void>;
  onLoadRawVoiceover: () => Promise<Blob | null>;
  onApplyTunedVoiceover: (
    blob: Blob,
    duration: number,
    peaks: number[],
    tune: VoiceoverTuneSettings
  ) => Promise<void>;
  onRevertVoiceover: () => Promise<void>;
  onAttachMusic: (blob: Blob, fileName: string, duration: number) => Promise<void>;
  onUpdateMusic: (patch: Partial<BackgroundMusicMeta>) => void;
  onRemoveMusic: () => Promise<void>;
  onAttachClip: (blob: Blob, fileName: string, duration: number) => Promise<void>;
  onUpdateClip: (patch: Partial<VideoClipMeta>) => void;
  onRemoveClip: () => Promise<void>;
  onSetVoiceoverVolume: (volume: number) => void;
  onToggleDraftSpeech: (enabled: boolean) => void;
  onSetDraftSpeechVoice: (voiceURI: string) => void;
  onSetDraftSpeechAutoPace: (enabled: boolean) => void;
  onUpdateScenes: (scenes: Scene[], recordHistory?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const SCENE_TINTS = [
  { bg: 'rgba(29, 78, 216, 0.10)', border: '#1D4ED8' },
  { bg: 'rgba(15, 118, 110, 0.10)', border: '#0F766E' },
  { bg: 'rgba(180, 83, 9, 0.10)', border: '#B45309' },
  { bg: 'rgba(109, 40, 217, 0.10)', border: '#6D28D9' },
  { bg: 'rgba(190, 24, 93, 0.10)', border: '#BE185D' },
];

export function TimelineView({
  project,
  audioUrl,
  musicUrl,
  currentTime,
  isPlaying,
  playbackRate,
  speechSupported,
  speechVoices,
  draftSpeechEnabled,
  draftSpeechVoiceURI,
  draftSpeechAutoPace,
  onSeek,
  onTogglePlay,
  onSetPlaybackRate,
  onAttachAudio,
  onRemoveAudio,
  onLoadRawVoiceover,
  onApplyTunedVoiceover,
  onRevertVoiceover,
  onAttachMusic,
  onUpdateMusic,
  onRemoveMusic,
  onAttachClip,
  onUpdateClip,
  onRemoveClip,
  onSetVoiceoverVolume,
  onToggleDraftSpeech,
  onSetDraftSpeechVoice,
  onSetDraftSpeechAutoPace,
  onUpdateScenes,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: TimelineViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const musicInputRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);
  const [musicLoading, setMusicLoading] = useState(false);

  const [audioError, setAudioError] = useState('');
  const [decoding, setDecoding] = useState(false);
  const [guidedRecorderOpen, setGuidedRecorderOpen] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const meterRafRef = useRef<number>(0);
  const meterCtxRef = useRef<AudioContext | null>(null);

  // Live "Next Scene" sync mode
  const [syncCursor, setSyncCursor] = useState<number>(0);
  const [syncFlash, setSyncFlash] = useState<string>('');

  // Dragging boundary handle between scene[idx] and scene[idx+1]
  const [draggingBoundary, setDraggingBoundary] = useState<number | null>(null);
  const [timelineZoom, setTimelineZoom] = useState<number>(1);

  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
  const activeSceneIdx = getActiveSceneIndex(project.scenes, currentTime);
  const activeScene = project.scenes[activeSceneIdx];

  // Draw waveform onto high-DPI canvas
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(88, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Center hairline
    ctx.strokeStyle = '#E4E4E7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const peaks = project.voiceover?.peaks;
    if (peaks && peaks.length > 0 && project.voiceover) {
      const audioRatio = Math.min(1, project.voiceover.duration / Math.max(1, totalSec));
      const usableW = w * audioRatio;
      const barStep = usableW / peaks.length;
      const barW = Math.max(1.5, barStep - 1.5);
      const midY = h / 2;
      const playX = (currentTime / Math.max(1, totalSec)) * w;

      peaks.forEach((peak, i) => {
        const x = i * barStep;
        const barH = Math.max(4, peak * (h - 24));
        ctx.fillStyle = x <= playX ? '#1D4ED8' : '#A1A1AA';
        ctx.beginPath();
        ctx.roundRect(x, midY - barH / 2, barW, barH, 1.5);
        ctx.fill();
      });
    } else {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '400 13px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Upload an audio file or record narration to visualize the waveform', w / 2, h / 2 + 4);
    }
  }, [project.voiceover, totalSec, currentTime, timelineZoom]);

  const stopMicMeter = () => {
    cancelAnimationFrame(meterRafRef.current);
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (meterCtxRef.current) {
      void meterCtxRef.current.close();
      meterCtxRef.current = null;
    }
    setMicLevel(0);
  };

  useEffect(() => {
    return () => {
      stopMicMeter();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioError('');
    setDecoding(true);
    try {
      const { duration, peaks } = await decodeAudioPeaks(file);
      await onAttachAudio(file, file.name, duration, peaks);
    } catch {
      setAudioError('Could not decode this audio file. Try an .mp3, .wav, .m4a, or .webm file.');
    } finally {
      setDecoding(false);
    }
  };

  const handleMusicChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioError('');
    setMusicLoading(true);
    try {
      const { duration } = await decodeAudioPeaks(file, 40);
      await onAttachMusic(file, file.name, duration);
    } catch {
      setAudioError('Could not decode this music file. Try an .mp3, .wav, .m4a, or .webm file.');
    } finally {
      setMusicLoading(false);
    }
  };

  const startRecording = async () => {
    setAudioError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAudioError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
        setMicLevel(Math.min(1, avg / 90));
        meterRafRef.current = requestAnimationFrame(updateLevel);
      };
      meterRafRef.current = requestAnimationFrame(updateLevel);

      const mimeOptions = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const chosenMime = mimeOptions.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, chosenMime ? { mimeType: chosenMime } : undefined);
      recordChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordChunksRef.current, { type: mime });
        stopMicMeter();
        setIsRecording(false);
        setDecoding(true);
        try {
          const { duration, peaks } = await decodeAudioPeaks(blob);
          const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          await onAttachAudio(blob, `Recording ${stamp}`, duration, peaks);
        } catch {
          setAudioError('Recording finished, but the audio could not be decoded.');
        } finally {
          setDecoding(false);
        }
      };

      recorder.start(250);
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(Math.floor((Date.now() - recordStartRef.current) / 1000));
      }, 250);
    } catch {
      setAudioError('Microphone access was denied. Please allow microphone access to record.');
      stopMicMeter();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const pointerToTime = useCallback(
    (clientX: number): number => {
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(ratio * totalSec * 100) / 100;
    },
    [totalSec]
  );

  // Dragging boundary handles cleanly with window listeners
  useEffect(() => {
    if (draggingBoundary === null) return;
    const handleMove = (e: PointerEvent) => {
      const t = pointerToTime(e.clientX);
      const scenes = project.scenes;
      const left = scenes[draggingBoundary];
      const right = scenes[draggingBoundary + 1];
      if (!left || !right) return;
      const minGap = 1.0;
      const clamped = Math.max(left.startTime + minGap, Math.min(right.endTime - minGap, t));
      const next = scenes.map((s, idx) => {
        if (idx === draggingBoundary) return { ...s, endTime: clamped };
        if (idx === draggingBoundary + 1) return { ...s, startTime: clamped };
        return s;
      });
      onUpdateScenes(next);
    };
    const handleUp = () => setDraggingBoundary(null);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingBoundary, pointerToTime, project.scenes, onUpdateScenes]);

  const handleTimelinePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingBoundary !== null) return;
    onSeek(pointerToTime(e.clientX));
  };

  // One-tap "Next Scene" sync stamp at current playhead
  const stampNextScene = useCallback(() => {
    if (project.scenes.length < 2) return;
    const idx = Math.max(0, Math.min(project.scenes.length - 2, activeSceneIdx));
    const left = project.scenes[idx];
    const right = project.scenes[idx + 1];
    const stamp = Math.round(currentTime * 100) / 100;
    const minGap = 0.8;

    if (stamp <= left.startTime + minGap) {
      setSyncFlash('Play further into the scene before tapping Next Scene.');
      setTimeout(() => setSyncFlash(''), 1800);
      return;
    }

    const clamped = Math.min(totalSec - minGap * (project.scenes.length - 1 - idx), stamp);
    const next = [...project.scenes];
    next[idx] = { ...left, endTime: clamped };
    next[idx + 1] = {
      ...right,
      startTime: clamped,
      endTime: Math.max(clamped + 1.5, right.endTime),
    };
    // Ensure subsequent scenes don't collapse
    for (let j = idx + 2; j < next.length; j++) {
      if (next[j].startTime < next[j - 1].endTime) {
        const diff = next[j - 1].endTime - next[j].startTime;
        next[j] = {
          ...next[j],
          startTime: next[j - 1].endTime,
          endTime: Math.max(next[j - 1].endTime + 1.5, next[j].endTime + diff),
        };
      }
    }
    onUpdateScenes(next);
    setSyncCursor(idx + 1);
    setSyncFlash(`Locked Scene ${idx + 1} → ${idx + 2} at ${formatTime(clamped)}`);
    setTimeout(() => setSyncFlash(''), 1800);
  }, [activeSceneIdx, currentTime, project.scenes, totalSec, onUpdateScenes]);

  // Split active scene right at current playhead position (CapCut-style razor cut)
  const splitSceneAtPlayhead = useCallback(() => {
    const sc = project.scenes[activeSceneIdx];
    if (!sc) return;
    const minPart = 0.8;
    const cut = Math.round(currentTime * 100) / 100;
    if (cut <= sc.startTime + minPart || cut >= sc.endTime - minPart) {
      setSyncFlash('Move playhead inside a scene (at least 0.8s from edges) to split.');
      setTimeout(() => setSyncFlash(''), 2000);
      return;
    }

    const ratio = (cut - sc.startTime) / Math.max(0.5, sc.endTime - sc.startTime);
    const words = sc.narration.trim().split(/\s+/).filter(Boolean);
    let leftText = sc.narration;
    let rightText = '';
    if (words.length >= 2) {
      const splitIdx = Math.max(1, Math.min(words.length - 1, Math.round(words.length * ratio)));
      leftText = words.slice(0, splitIdx).join(' ');
      rightText = words.slice(splitIdx).join(' ');
    }

    const firstHalf: Scene = { ...sc, endTime: cut, narration: leftText };
    const secondHalf: Scene = {
      ...sc,
      id: makeId('scene'),
      title: `${sc.title} (Part 2)`,
      startTime: cut,
      endTime: sc.endTime,
      narration: rightText || sc.narration,
    };

    const next = [
      ...project.scenes.slice(0, activeSceneIdx),
      firstHalf,
      secondHalf,
      ...project.scenes.slice(activeSceneIdx + 1),
    ];
    onUpdateScenes(next, true);
    setSyncFlash(`Split "${sc.title}" at ${formatTime(cut)}`);
    setTimeout(() => setSyncFlash(''), 1800);
  }, [activeSceneIdx, currentTime, project.scenes, onUpdateScenes]);

  const duplicateActiveScene = () => {
    const sc = project.scenes[activeSceneIdx];
    if (!sc) return;
    const dur = Math.max(2, Math.round((sc.endTime - sc.startTime) * 10) / 10);
    const clone: Scene = {
      ...sc,
      id: makeId('scene'),
      title: `${sc.title} (Copy)`,
      startTime: sc.endTime,
      endTime: Math.round((sc.endTime + dur) * 10) / 10,
    };
    const shifted = project.scenes.slice(activeSceneIdx + 1).map((s) => ({
      ...s,
      startTime: Math.round((s.startTime + dur) * 10) / 10,
      endTime: Math.round((s.endTime + dur) * 10) / 10,
    }));
    const next = [...project.scenes.slice(0, activeSceneIdx + 1), clone, ...shifted];
    onUpdateScenes(next, true);
    setSyncFlash(`Duplicated "${sc.title}"`);
    setTimeout(() => setSyncFlash(''), 1800);
  };

  const deleteActiveScene = () => {
    if (project.scenes.length <= 1) return;
    const remaining = project.scenes.filter((_, idx) => idx !== activeSceneIdx);
    let cursor = 0;
    const packed = remaining.map((s) => {
      const dur = Math.max(1, Math.round((s.endTime - s.startTime) * 10) / 10);
      const startTime = Math.round(cursor * 10) / 10;
      const endTime = Math.round((cursor + dur) * 10) / 10;
      cursor = endTime;
      return { ...s, startTime, endTime };
    });
    onUpdateScenes(packed, true);
    onSeek(Math.max(0, Math.min(cursor, currentTime)));
  };

  const patchActiveScene = (patch: Partial<Scene>, applyAll = false) => {
    const next = project.scenes.map((s, idx) =>
      applyAll || idx === activeSceneIdx ? { ...s, ...patch } : s
    );
    onUpdateScenes(next, true);
    if (applyAll) {
      setSyncFlash('Applied effect to all scenes');
      setTimeout(() => setSyncFlash(''), 1600);
    }
  };

  // Keyboard shortcuts: N = Next Scene cut, S = Split at playhead
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        stampNextScene();
      } else if (k === 's') {
        e.preventDefault();
        splitSceneAtPlayhead();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stampNextScene, splitSceneAtPlayhead]);

  const playheadPct = Math.min(100, Math.max(0, (currentTime / Math.max(0.1, totalSec)) * 100));

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={musicInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
        onChange={handleMusicChange}
        className="hidden"
      />

      {/* Voiceover Source Bar */}
      <div className="flex flex-col gap-5 border-b border-zinc-200 pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Voiceover Sync &amp; Timeline
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {project.voiceover
              ? `${project.voiceover.fileName} · ${formatTime(project.voiceover.duration)} attached`
              : 'Upload your voiceover or record right here, then drag scene cuts onto the waveform.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isRecording ? (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={decoding}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {decoding ? 'Analyzing audio...' : project.voiceover ? 'Replace Audio' : 'Upload Audio'}
              </button>
              <button
                type="button"
                onClick={startRecording}
                disabled={decoding}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
                title="Record one continuous voiceover take"
              >
                <Mic className="h-4 w-4" />
                Record Voice
              </button>
              <button
                type="button"
                onClick={() => setGuidedRecorderOpen(true)}
                disabled={decoding || project.scenes.length === 0}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-sm font-medium text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-50"
                title="Read one caption at a time with auto-trim, audio cleanup, and exact scene sync"
              >
                <ListChecks className="h-4 w-4" />
                Record by Caption
              </button>
              {project.voiceover && (
                <button
                  type="button"
                  onClick={() => void onRemoveAudio()}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  title="Remove voiceover"
                  aria-label="Remove voiceover"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
              <span className="font-mono text-sm font-medium text-red-700 tabular-nums">
                Recording {formatTime(recordSeconds)}
              </span>
              <div className="flex h-4 w-16 items-center gap-0.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span
                    key={i}
                    className="w-1.5 rounded-sm bg-red-500 transition-all duration-75"
                    style={{
                      height: `${Math.max(20, Math.min(100, micLevel * (55 + ((i * 29) % 70))))}%`,
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop &amp; Save
              </button>
            </div>
          )}
        </div>
      </div>

      {audioError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {audioError}
        </div>
      )}

      {/* Playback & Live Sync Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50"
            title="Restart"
            aria-label="Restart playback"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? 'Pause' : audioUrl ? 'Play Voiceover' : 'Play Timeline'}
          </button>
          <span className="ml-1 font-mono text-sm text-zinc-700 tabular-nums">
            {formatTime(currentTime)} <span className="text-zinc-400">/ {formatTime(totalSec)}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-zinc-200 bg-white p-0.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-100 disabled:opacity-35"
              title="Undo (Ctrl+Z)"
              aria-label="Undo edit"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-100 disabled:opacity-35"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo edit"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={splitSceneAtPlayhead}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
            title="Split current scene at playhead (Shortcut: S)"
          >
            <Scissors className="h-3.5 w-3.5" />
            Split (S)
          </button>

          <button
            type="button"
            onClick={stampNextScene}
            disabled={activeSceneIdx >= project.scenes.length - 1}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100 disabled:opacity-40"
            title="Shortcut: press N while listening"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Next Cut (N)
          </button>

          <select
            value={playbackRate}
            onChange={(e) => onSetPlaybackRate(Number(e.target.value))}
            aria-label="Playback speed"
            className="rounded-lg border border-zinc-200 bg-white px-2 py-2 font-mono text-xs text-zinc-700 focus:border-blue-600 focus:outline-none"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>

          <select
            value={timelineZoom}
            onChange={(e) => setTimelineZoom(Number(e.target.value))}
            aria-label="Timeline zoom"
            className="rounded-lg border border-zinc-200 bg-white px-2 py-2 font-mono text-xs text-zinc-700 focus:border-blue-600 focus:outline-none"
          >
            <option value={1}>1x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2x</option>
            <option value={3}>3x</option>
          </select>

          <button
            type="button"
            onClick={() => onUpdateScenes(distributeScenesEvenly(project.scenes, totalSec), true)}
            className="whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Even Split
          </button>
          {project.voiceover && (
            <>
              <button
                type="button"
                onClick={() => {
                  const synced = syncScenesToVoiceover(
                    project.scenes,
                    project.voiceover!.duration,
                    project.voiceover!.peaks
                  );
                  onUpdateScenes(synced, true);
                  setSyncFlash('All scenes snapped to your voiceover pauses');
                  setTimeout(() => setSyncFlash(''), 2200);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100"
                title="Automatically match every scene's start and end seconds to your voiceover pauses and caption lengths"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Sync to Voice
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateScenes(
                    rescaleScenesToDuration(project.scenes, project.voiceover!.duration),
                    true
                  )
                }
                className="whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
                title="Stretch your current scene proportions to match the voiceover length"
              >
                Fit to Audio
              </button>
            </>
          )}
        </div>
      </div>

      {syncFlash && (
        <p className="mt-2 font-mono text-xs text-blue-700 tabular-nums">{syncFlash}</p>
      )}

      {/* Interactive Waveform + Draggable Scene Boundaries */}
      <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <div style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}>
        {/* Time Ruler */}
        <div className="flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70 px-4 py-1.5 font-mono text-[11px] text-zinc-400 tabular-nums">
          <span>00:00</span>
          <span>{formatTime(totalSec * 0.25)}</span>
          <span>{formatTime(totalSec * 0.5)}</span>
          <span>{formatTime(totalSec * 0.75)}</span>
          <span>{formatTime(totalSec)}</span>
        </div>

        {/* Waveform + Regions */}
        <div
          ref={timelineRef}
          onPointerDown={handleTimelinePointerDown}
          className="relative h-44 cursor-pointer select-none overflow-hidden px-0"
        >
          {/* Scene Colored Bands */}
          {project.scenes.map((scene, idx) => {
            const leftPct = (scene.startTime / Math.max(0.1, totalSec)) * 100;
            const widthPct = ((scene.endTime - scene.startTime) / Math.max(0.1, totalSec)) * 100;
            const tint = SCENE_TINTS[idx % SCENE_TINTS.length];
            const isActive = idx === activeSceneIdx;

            return (
              <div
                key={scene.id}
                className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-between border-r border-zinc-200/70 px-2 py-2 transition-opacity"
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: isActive ? tint.bg : 'transparent',
                }}
              >
                <div className="truncate text-[11px] font-semibold text-zinc-800">
                  <span className="font-mono text-zinc-500 tabular-nums">{idx + 1}.</span>{' '}
                  {scene.title}
                </div>
                <div className="font-mono text-[10px] text-zinc-500 tabular-nums">
                  {Math.max(0, scene.endTime - scene.startTime).toFixed(1)}s
                </div>
              </div>
            );
          })}

          {/* Waveform Canvas */}
          <canvas
            ref={waveformCanvasRef}
            className="pointer-events-none absolute inset-x-0 top-7 bottom-7 h-[calc(100%-56px)] w-full"
          />

          {/* Draggable Boundary Handles */}
          {project.scenes.slice(0, -1).map((scene, idx) => {
            const pct = (scene.endTime / Math.max(0.1, totalSec)) * 100;
            const tint = SCENE_TINTS[(idx + 1) % SCENE_TINTS.length];
            return (
              <div
                key={`handle-${scene.id}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDraggingBoundary(idx);
                }}
                title={`Drag to adjust cut between Scene ${idx + 1} and Scene ${idx + 2}`}
                className="group absolute top-0 bottom-0 z-20 -ml-2 flex w-4 cursor-ew-resize items-center justify-center"
                style={{ left: `${pct}%` }}
              >
                <div
                  className="h-full w-0.5 transition-all group-hover:w-1"
                  style={{ backgroundColor: tint.border }}
                />
                <div
                  className="absolute top-1/2 h-8 w-2 -translate-y-1/2 rounded-full border border-white shadow-sm"
                  style={{ backgroundColor: tint.border }}
                />
              </div>
            );
          })}

          {/* Playhead */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-zinc-900"
            style={{ left: `${playheadPct}%` }}
          >
            <div className="absolute -top-0.5 -left-[5px] h-2.5 w-3 rounded-b-sm bg-zinc-900" />
          </div>
        </div>

        {/* Dedicated External Video Clip Track Lane */}
        {project.videoClip && (
          <div className="relative h-9 border-t border-zinc-200 bg-zinc-50/70">
            <div
              onClick={() => onSeek(project.videoClip!.startTime)}
              title={`Clip overlay: ${project.videoClip.fileName} (${formatTime(project.videoClip.startTime)} – ${formatTime(project.videoClip.endTime)})`}
              className="absolute top-1.5 bottom-1.5 flex cursor-pointer items-center overflow-hidden rounded border border-emerald-600/70 bg-emerald-500/15 px-2 text-[11px] font-medium text-emerald-900 transition-colors hover:bg-emerald-500/25"
              style={{
                left: `${(project.videoClip.startTime / Math.max(0.1, totalSec)) * 100}%`,
                width: `${Math.max(
                  4,
                  ((project.videoClip.endTime - project.videoClip.startTime) / Math.max(0.1, totalSec)) * 100
                )}%`,
              }}
            >
              <span className="truncate">
                Clip · {project.videoClip.fileName} ({project.videoClip.mode})
              </span>
            </div>
            {/* Playhead alignment tick */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-zinc-900/70"
              style={{ left: `${playheadPct}%` }}
            />
          </div>
        )}
        {/* Dedicated Background Music Track Lane */}
        {project.backgroundMusic && musicUrl && (
          <div className="relative h-8 border-t border-zinc-200 bg-zinc-50/50">
            <div
              className="absolute inset-x-0 top-1 bottom-1 flex items-center overflow-hidden rounded border border-indigo-400/60 bg-indigo-500/10 px-2.5 text-[11px] font-medium text-indigo-900"
            >
              <span className="truncate">
                Music · {project.backgroundMusic.fileName}
                {project.backgroundMusic.autoDuck ? ' · Auto-duck' : ''}
                {project.backgroundMusic.muted ? ' · Muted' : ''}
              </span>
            </div>
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-zinc-900/70"
              style={{ left: `${playheadPct}%` }}
            />
          </div>
        )}
        </div>
      </div>

      {/* Selected Scene Editing Bar (Transitions, Camera Zoom, Duplicate, Delete) */}
      {activeScene && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="text-xs">
              <span className="font-mono font-medium text-zinc-400 tabular-nums">
                Scene {activeSceneIdx + 1}
              </span>
              <span className="mx-1.5 text-zinc-300">·</span>
              <span className="font-semibold text-zinc-900">{activeScene.title}</span>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-zinc-500">Transition</span>
              <HelpTip
                label="Scene Transition"
                text="How this scene moves into the next one (Fade, Slide, Wipe, Zoom, or Hard Cut). Click All to apply to every scene."
              />
              <select
                value={activeScene.transition ?? 'fade'}
                onChange={(e) =>
                  patchActiveScene({ transition: e.target.value as SceneTransition })
                }
                aria-label="Scene transition"
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="fade">Fade</option>
                <option value="slide-left">Slide Left</option>
                <option value="wipe">Wipe</option>
                <option value="zoom">Zoom</option>
                <option value="cut">Hard Cut</option>
              </select>
              <button
                type="button"
                title="Apply this transition to all scenes"
                onClick={() => patchActiveScene({ transition: activeScene.transition ?? 'fade' }, true)}
                className="text-[11px] font-medium text-blue-700 hover:underline"
              >
                All
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-zinc-500">Camera</span>
              <HelpTip
                label="Camera Motion"
                text="Adds gentle Ken Burns motion (slow zoom or pan) while this scene draws. Click All to apply everywhere."
              />
              <select
                value={activeScene.cameraMotion ?? 'none'}
                onChange={(e) =>
                  patchActiveScene({ cameraMotion: e.target.value as CameraMotion })
                }
                aria-label="Scene camera motion"
                className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="none">Still</option>
                <option value="zoom-in">Slow Zoom In</option>
                <option value="zoom-out">Slow Zoom Out</option>
                <option value="pan-right">Pan Right</option>
              </select>
              <button
                type="button"
                title="Apply this camera motion to all scenes"
                onClick={() =>
                  patchActiveScene({ cameraMotion: activeScene.cameraMotion ?? 'none' }, true)
                }
                className="text-[11px] font-medium text-blue-700 hover:underline"
              >
                All
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={duplicateActiveScene}
              title="Make a copy of the selected scene right after it"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={deleteActiveScene}
              disabled={project.scenes.length <= 1}
              title="Delete the selected scene from the timeline"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-35"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Voiceover Noise Removal & Vocal Tuner (shown once voiceover exists) */}
      {project.voiceover && audioUrl && (
        <div className="mt-6">
          <VoiceoverTunerPanel
            fileName={project.voiceover.fileName}
            currentTune={project.voiceover.tune}
            hasRawBackup={project.voiceover.hasRawBackup}
            onLoadRawBlob={onLoadRawVoiceover}
            onApplyTuned={onApplyTunedVoiceover}
            onRevertOriginal={onRevertVoiceover}
          />
        </div>
      )}

      {/* External Video Clip Overlay (CapCut-style) */}
      <div className="mt-6">
        <VideoClipPanel
          clipMeta={project.videoClip}
          scenes={project.scenes}
          totalDuration={totalSec}
          onAttachClip={onAttachClip}
          onUpdateClip={onUpdateClip}
          onRemoveClip={onRemoveClip}
          onJumpToClip={onSeek}
        />
      </div>

      {/* Audio Mixer & Draft Speech Pacing */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Audio Mixer Card */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Music2 className="h-4 w-4 text-zinc-700" />
              <h2 className="text-sm font-semibold text-zinc-900">Audio Mixer</h2>
              <HelpTip
                label="Audio Mixer & Auto-Duck"
                text="Balance your voiceover and background music. Turn on Auto-duck voice so music automatically lowers whenever you speak."
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                disabled={musicLoading}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {musicLoading
                  ? 'Loading...'
                  : project.backgroundMusic
                    ? 'Replace Music'
                    : 'Add Music Bed'}
              </button>
              {project.backgroundMusic && (
                <button
                  type="button"
                  onClick={() => void onRemoveMusic()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                  title="Remove background music"
                  aria-label="Remove background music"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {/* Voiceover Level */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700">
                  Voiceover {project.voiceover ? `· ${project.voiceover.fileName}` : '(none attached)'}
                </span>
                <span className="font-mono text-zinc-500 tabular-nums">
                  {Math.round((project.settings.voiceoverVolume ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.4}
                step={0.05}
                value={project.settings.voiceoverVolume ?? 1}
                onChange={(e) => onSetVoiceoverVolume(Number(e.target.value))}
                disabled={!audioUrl}
                aria-label="Voiceover volume"
                className="studio-slider w-full disabled:opacity-40"
              />
            </div>

            {/* Background Music Level */}
            <div className="border-t border-zinc-100 pt-3.5">
              {project.backgroundMusic && musicUrl ? (
                <>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMusic({ muted: !project.backgroundMusic!.muted })
                        }
                        className="text-zinc-500 hover:text-zinc-900"
                        title={project.backgroundMusic.muted ? 'Unmute music' : 'Mute music'}
                        aria-label={project.backgroundMusic.muted ? 'Unmute music' : 'Mute music'}
                      >
                        {project.backgroundMusic.muted ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="truncate font-medium text-zinc-700">
                        {project.backgroundMusic.fileName}
                      </span>
                    </div>
                    <span className="font-mono text-zinc-500 tabular-nums">
                      {project.backgroundMusic.muted
                        ? 'Muted'
                        : `${Math.round(project.backgroundMusic.volume * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={project.backgroundMusic.volume}
                    onChange={(e) => onUpdateMusic({ volume: Number(e.target.value) })}
                    disabled={project.backgroundMusic.muted}
                    aria-label="Background music volume"
                    className="studio-slider w-full disabled:opacity-40"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-600">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={project.backgroundMusic.loop}
                        onChange={(e) => onUpdateMusic({ loop: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                      />
                      Loop
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(project.backgroundMusic.fadeIn)}
                        onChange={(e) => onUpdateMusic({ fadeIn: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                      />
                      Fade in
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={project.backgroundMusic.fadeOut}
                        onChange={(e) => onUpdateMusic({ fadeOut: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                      />
                      Fade out
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(project.backgroundMusic.autoDuck)}
                        onChange={(e) => onUpdateMusic({ autoDuck: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                      />
                      Auto-duck voice
                    </label>
                  </div>
                  {project.backgroundMusic.autoDuck && (
                    <div className="mt-2.5 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-zinc-600">Music level while speaking</span>
                        <span className="font-mono text-zinc-500 tabular-nums">
                          {Math.round((project.backgroundMusic.duckLevel ?? 0.3) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.7}
                        step={0.05}
                        value={project.backgroundMusic.duckLevel ?? 0.3}
                        onChange={(e) => onUpdateMusic({ duckLevel: Number(e.target.value) })}
                        aria-label="Auto-duck level while speaking"
                        className="studio-slider w-full"
                      />
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs leading-relaxed text-zinc-500">
                  Add an instrumental `.mp3`, `.wav`, or `.m4a` bed to mix quietly underneath your voiceover in preview and exported `.webm` videos.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Draft Voiceover Pacing (Free Browser Speech) */}
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-zinc-900">Draft Voiceover Pacing</h2>
                <HelpTip
                  label="Draft Speech Pacing"
                  text="Uses your browser's built-in voice to read scenes out loud so you can test timing before recording your real voiceover."
                />
              </div>
              <p className="mt-0.5 text-xs text-zinc-500">
                Free browser speech to test flow and pace scenes before recording your real voice.
              </p>
            </div>
            <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800">
              <input
                type="checkbox"
                checked={draftSpeechEnabled}
                disabled={!speechSupported}
                onChange={(e) => onToggleDraftSpeech(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
              />
              {draftSpeechEnabled ? 'On' : 'Off'}
            </label>
          </div>

          {speechSupported ? (
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="draft-voice-select" className="mb-1 block text-xs font-medium text-zinc-600">
                  Browser voice
                </label>
                <select
                  id="draft-voice-select"
                  value={draftSpeechVoiceURI}
                  onChange={(e) => onSetDraftSpeechVoice(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">System default voice</option>
                  {speechVoices.slice(0, 40).map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700">
                <input
                  type="checkbox"
                  checked={draftSpeechAutoPace}
                  onChange={(e) => onSetDraftSpeechAutoPace(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
                Auto-lock scene duration as each scene finishes reading
              </label>

              {audioUrl && draftSpeechEnabled && (
                <p className="text-[11px] text-amber-700">
                  Draft speech temporarily previews the script instead of your uploaded voiceover while enabled.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-xs text-zinc-500">
              Speech synthesis is not available in this browser.
            </p>
          )}
        </section>
      </div>

      {/* Synced Scene Cue Rail */}
      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Scene cues</h2>
          <span className="text-xs text-zinc-500">
            Click any scene to jump the playhead · Current: Scene {activeSceneIdx + 1}
            {syncCursor > 0 ? ` · Last stamped: ${syncCursor + 1}` : ''}
          </span>
        </div>

        <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {project.scenes.map((scene, idx) => {
            const active = idx === activeSceneIdx;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSeek(scene.startTime)}
                className={`flex w-full items-center gap-4 px-4 py-3 text-left transition-colors ${
                  active ? 'bg-blue-50/70' : 'hover:bg-zinc-50'
                }`}
              >
                <div className="h-12 w-20 shrink-0 overflow-hidden rounded border border-zinc-200 bg-white">
                  <DoodleSvg
                    doodle={scene.doodle}
                    customImageDataUrl={scene.customImageDataUrl}
                    boardTheme={project.settings.boardTheme}
                    markerColor={project.settings.markerColor}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-zinc-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className={`font-semibold ${active ? 'text-blue-800' : 'text-zinc-900'}`}>
                      {scene.title}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-zinc-600">
                    {scene.narration || 'No narration written yet.'}
                  </p>
                </div>
                <div className="shrink-0 text-right font-mono text-xs text-zinc-500 tabular-nums">
                  <div>
                    {formatTime(scene.startTime)} – {formatTime(scene.endTime)}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {(scene.endTime - scene.startTime).toFixed(1)}s
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {guidedRecorderOpen && (
        <GuidedVoiceModal
          scenes={project.scenes}
          boardTheme={project.settings.boardTheme}
          markerColor={project.settings.markerColor}
          onUpdateNarration={(sceneId, narration) => {
            onUpdateScenes(
              project.scenes.map((s) => (s.id === sceneId ? { ...s, narration } : s)),
              true
            );
          }}
          onMatchDrawing={(sceneId, captionText) => {
            onUpdateScenes(
              project.scenes.map((s) => {
                if (s.id !== sceneId || s.customImageDataUrl) return s;
                return {
                  ...s,
                  doodle: composeSketchFromDescription(captionText, s.title, s.textCue),
                };
              }),
              true
            );
          }}
          onClose={() => setGuidedRecorderOpen(false)}
          onComplete={async ({ blob, duration, peaks, updatedScenes }) => {
            const stamp = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            await onAttachAudio(
              blob,
              `Guided Voiceover ${stamp}`,
              duration,
              peaks,
              updatedScenes
            );
          }}
        />
      )}
    </div>
  );
}
