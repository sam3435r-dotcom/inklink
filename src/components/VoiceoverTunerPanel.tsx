import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { type VoiceoverTuneSettings } from '../types';
import {
  DEFAULT_TUNE_SETTINGS,
  VOICEOVER_TUNE_PRESETS,
  tuneVoiceoverBlob,
} from '../lib/audioProcessor';
import { HelpTip } from './HelpTip';

interface VoiceoverTunerPanelProps {
  fileName: string;
  currentTune?: VoiceoverTuneSettings;
  hasRawBackup?: boolean;
  onLoadRawBlob: () => Promise<Blob | null>;
  onApplyTuned: (
    blob: Blob,
    duration: number,
    peaks: number[],
    tune: VoiceoverTuneSettings
  ) => Promise<void>;
  onRevertOriginal: () => Promise<void>;
}

export function VoiceoverTunerPanel({
  fileName,
  currentTune,
  hasRawBackup,
  onLoadRawBlob,
  onApplyTuned,
  onRevertOriginal,
}: VoiceoverTunerPanelProps) {
  const [settings, setSettings] = useState<VoiceoverTuneSettings>(
    currentTune ?? DEFAULT_TUNE_SETTINGS
  );
  const [processing, setProcessing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewMode, setPreviewMode] = useState<'none' | 'raw' | 'tuned'>('none');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (currentTune) {
      setSettings(currentTune);
    }
  }, [currentTune]);

  const stopPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewMode('none');
  };

  useEffect(() => {
    return () => stopPreview();
  }, []);

  const updateField = <K extends keyof VoiceoverTuneSettings>(
    key: K,
    value: VoiceoverTuneSettings[K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
      preset: key === 'preset' ? (value as VoiceoverTuneSettings['preset']) : prev.preset,
    }));
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSelectPreset = (presetId: VoiceoverTuneSettings['preset']) => {
    const found = VOICEOVER_TUNE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSettings({ ...found.settings });
    setStatusMsg('');
    setErrorMsg('');
  };

  const handlePreview = async (mode: 'raw' | 'tuned') => {
    if (previewMode === mode) {
      stopPreview();
      return;
    }
    stopPreview();
    setErrorMsg('');
    setStatusMsg('');
    setPreviewing(true);
    try {
      const rawBlob = await onLoadRawBlob();
      if (!rawBlob) {
        setErrorMsg('Original voiceover audio could not be loaded.');
        return;
      }
      const playBlob =
        mode === 'raw' || settings.preset === 'original'
          ? rawBlob
          : (await tuneVoiceoverBlob(rawBlob, settings)).blob;

      const url = URL.createObjectURL(playBlob);
      previewUrlRef.current = url;
      const audio = new Audio(url);
      previewAudioRef.current = audio;
      audio.onended = () => stopPreview();
      await audio.play();
      setPreviewMode(mode);
    } catch {
      setErrorMsg('Could not preview this audio in your browser.');
      stopPreview();
    } finally {
      setPreviewing(false);
    }
  };

  const handleApply = async () => {
    stopPreview();
    setErrorMsg('');
    setStatusMsg('');
    setProcessing(true);
    try {
      const rawBlob = await onLoadRawBlob();
      if (!rawBlob) {
        setErrorMsg('Original voiceover audio could not be loaded.');
        return;
      }
      if (settings.preset === 'original' && settings.noiseReduction === 0 && settings.compression === 0 && settings.warmthDb === 0 && settings.clarityDb === 0 && !settings.normalize) {
        await onRevertOriginal();
        setStatusMsg('Restored untouched original voiceover.');
        return;
      }
      const tuned = await tuneVoiceoverBlob(rawBlob, settings);
      await onApplyTuned(tuned.blob, tuned.duration, tuned.peaks, settings);
      setStatusMsg('Noise cleaned and voiceover tuning applied.');
    } catch {
      setErrorMsg('Could not process this voiceover file. Try a standard .mp3, .wav, or .webm recording.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRevert = async () => {
    stopPreview();
    setErrorMsg('');
    setStatusMsg('');
    setProcessing(true);
    try {
      await onRevertOriginal();
      handleSelectPreset('original');
      setStatusMsg('Reverted back to your untouched raw recording.');
    } catch {
      setErrorMsg('Could not revert to the original audio.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Voiceover Tuner &amp; Noise Removal
            </h2>
            <HelpTip
              label="Voiceover Tuner"
              text="Removes fan hum, room hiss, and uneven loudness locally in your browser. Click Preview Tuned to compare before applying."
            />
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            Clean room hiss, fan noise, and uneven volume on {fileName}. Runs locally with zero upload.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={processing || previewing}
            onClick={() => void handlePreview('raw')}
            title="Play your untouched original voice recording"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              previewMode === 'raw'
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            } disabled:opacity-50`}
          >
            {previewMode === 'raw' ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            Hear Raw
          </button>
          <button
            type="button"
            disabled={processing || previewing}
            onClick={() => void handlePreview('tuned')}
            title="Listen to the noise-cleaned and leveled version before saving it"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              previewMode === 'tuned'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
            } disabled:opacity-50`}
          >
            {previewing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : previewMode === 'tuned' ? (
              <Pause className="h-3 w-3" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            Preview Tuned
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        {VOICEOVER_TUNE_PRESETS.map((preset) => {
          const active = settings.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              title={preset.description}
              className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* DSP Sliders */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">Noise Removal</span>
            <span className="font-mono text-zinc-500 tabular-nums">{settings.noiseReduction}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.noiseReduction}
            onChange={(e) => updateField('noiseReduction', Number(e.target.value))}
            aria-label="Noise removal strength"
            className="studio-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">Warmth (Low)</span>
            <span className="font-mono text-zinc-500 tabular-nums">
              {settings.warmthDb > 0 ? `+${settings.warmthDb}` : settings.warmthDb} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={8}
            step={0.5}
            value={settings.warmthDb}
            onChange={(e) => updateField('warmthDb', Number(e.target.value))}
            aria-label="Vocal warmth EQ"
            className="studio-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">Clarity (Voice)</span>
            <span className="font-mono text-zinc-500 tabular-nums">
              {settings.clarityDb > 0 ? `+${settings.clarityDb}` : settings.clarityDb} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={8}
            step={0.5}
            value={settings.clarityDb}
            onChange={(e) => updateField('clarityDb', Number(e.target.value))}
            aria-label="Vocal clarity EQ"
            className="studio-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">Leveling / Comp</span>
            <span className="font-mono text-zinc-500 tabular-nums">{settings.compression}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.compression}
            onChange={(e) => updateField('compression', Number(e.target.value))}
            aria-label="Vocal compression amount"
            className="studio-slider w-full"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={settings.normalize}
              onChange={(e) => updateField('normalize', e.target.checked)}
              className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
            />
            Auto-level loudness (-1 dB)
          </label>
          <div className="flex items-center gap-2">
            <span>De-harsh</span>
            <select
              value={settings.deHarshHz}
              onChange={(e) => updateField('deHarshHz', Number(e.target.value))}
              aria-label="De-harsh frequency cutoff"
              className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-zinc-700"
            >
              <option value={16000}>Off</option>
              <option value={13000}>13 kHz</option>
              <option value={11500}>11.5 kHz</option>
              <option value={9500}>9.5 kHz</option>
              <option value={8500}>8.5 kHz</option>
              <option value={6500}>6.5 kHz</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasRawBackup && (
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleRevert()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Revert to Original
            </button>
          )}
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleApply()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            {processing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {processing ? 'Cleaning Audio...' : 'Apply Tuning'}
          </button>
        </div>
      </div>

      {statusMsg && <p className="mt-2.5 text-xs font-medium text-emerald-700">{statusMsg}</p>}
      {errorMsg && <p className="mt-2.5 text-xs font-medium text-red-700">{errorMsg}</p>}
    </section>
  );
}
