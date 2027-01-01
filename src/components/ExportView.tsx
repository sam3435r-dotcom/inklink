import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Subtitles,
} from 'lucide-react';
import { type VideoProject } from '../types';
import { formatTime, getCanvasDimensions, getTotalDuration } from '../lib/audio';
import {
  exportScriptFile,
  exportShotListCsv,
  exportSrtCaptions,
  exportWhiteboardWebm,
} from '../lib/exporters';
import { exportFullProjectBackup } from '../lib/projectBackup';
import { HelpTip } from './HelpTip';
import { ThumbnailMakerModal } from './ThumbnailMakerModal';

interface ExportViewProps {
  project: VideoProject;
  audioBlob: Blob | null;
  musicBlob: Blob | null;
  clipBlob: Blob | null;
}

export function ExportView({ project, audioBlob, musicBlob, clipBlob }: ExportViewProps) {
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [includeCaptions, setIncludeCaptions] = useState(project.settings.showCaptions);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [totalSecExport, setTotalSecExport] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [downloadedKey, setDownloadedKey] = useState<string>('');
  const [backingUp, setBackingUp] = useState(false);
  const [thumbOpen, setThumbOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);

  const flashDownload = (key: string) => {
    setDownloadedKey(key);
    setTimeout(() => setDownloadedKey(''), 1800);
  };

  const handleExportVideo = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setRecording(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    const aspectRatio = project.settings.aspectRatio ?? '16:9';
    const { width, height } = getCanvasDimensions(aspectRatio, resolution);

    try {
      const filename = await exportWhiteboardWebm({
        project,
        settings: { ...project.settings, showCaptions: includeCaptions },
        audioBlob,
        musicBlob,
        clipBlob,
        width,
        height,
        onProgress: (p, cur, tot) => {
          setProgress(p);
          setElapsedSec(cur);
          setTotalSecExport(tot);
        },
        signal: controller.signal,
      });
      setStatusMsg(`Saved ${filename}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      if (msg !== 'Export cancelled.') setErrorMsg(msg);
    } finally {
      setRecording(false);
      abortRef.current = null;
    }
  };

  const cancelExport = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="border-b border-zinc-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
          Export Production Package
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          {project.title} · {project.settings.aspectRatio ?? '16:9'} · {project.scenes.length} scenes · {formatTime(totalSec)} ·{' '}
          {audioBlob && musicBlob && !project.backgroundMusic?.muted
            ? 'Voiceover + music mix'
            : audioBlob
              ? 'Voiceover attached'
              : musicBlob && !project.backgroundMusic?.muted
                ? 'Background music only'
                : 'No audio attached (silent video)'}
          {clipBlob && project.videoClip ? ` · Clip overlay (${project.videoClip.mode})` : ''}
        </p>
      </div>

      {/* Primary Video Recorder Section */}
      <section className="mt-8 rounded-xl border border-zinc-200 bg-white p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-zinc-900">
              <Film className="h-5 w-5 text-blue-700" />
              <h2 className="text-lg font-semibold tracking-tight">
                Whiteboard Video Preview (.webm)
              </h2>
              <HelpTip
                label="Video Export (.webm)"
                text="Records your live whiteboard animation, voiceover, music mix, captions, and any attached video clip directly in your browser. Works best in Chrome or Edge."
              />
            </div>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Renders the full animated whiteboard sequence in real time using your chosen board theme, marker ink, stroke pacing, and synced voiceover audio track.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setResolution('720p')}
                  title="Faster export, smaller file size (great for quick previews and mobile sharing)"
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    resolution === '720p'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  720p HD
                </button>
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => setResolution('1080p')}
                  title="Sharp Full HD output ideal for YouTube uploads"
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    resolution === '1080p'
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  1080p Full HD
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  checked={includeCaptions}
                  disabled={recording}
                  onChange={(e) => setIncludeCaptions(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
                Burn in live captions
              </label>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 md:items-end">
            {!recording ? (
              <button
                type="button"
                onClick={handleExportVideo}
                disabled={project.scenes.length === 0}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Record &amp; Download .webm
              </button>
            ) : (
              <button
                type="button"
                onClick={cancelExport}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                Cancel Recording
              </button>
            )}
            <span className="font-mono text-xs text-zinc-400 tabular-nums">
              Est. render time: ~{Math.ceil(totalSec)}s
            </span>
          </div>
        </div>

        {recording && (
          <div className="mt-6 border-t border-zinc-100 pt-5">
            <div className="flex items-center justify-between text-xs text-zinc-600">
              <span className="inline-flex items-center gap-2 font-medium text-zinc-800">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
                Recording canvas &amp; audio stream...
              </span>
              <span className="font-mono tabular-nums">
                {formatTime(elapsedSec)} / {formatTime(totalSecExport || totalSec)} (
                {Math.round(progress * 100)}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full bg-blue-700 transition-all duration-150"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {statusMsg && !recording && (
          <p className="mt-4 text-sm font-medium text-emerald-700">{statusMsg}</p>
        )}
        {errorMsg && (
          <p className="mt-4 text-sm font-medium text-red-700">{errorMsg}</p>
        )}
      </section>

      {/* Editorial Asset Downloads */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5">
          <div>
            <FileText className="h-5 w-5 text-zinc-700" />
            <h3 className="mt-3 text-base font-semibold text-zinc-900">Voiceover Script</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Full narration script formatted with scene timestamps, text cues, and visual notes.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportScriptFile(project, 'txt');
                flashDownload('txt');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {downloadedKey === 'txt' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Download className="h-3.5 w-3.5" />}
              Download .txt
            </button>
            <button
              type="button"
              onClick={() => {
                exportScriptFile(project, 'md');
                flashDownload('md');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {downloadedKey === 'md' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Download className="h-3.5 w-3.5" />}
              Download .md
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5">
          <div>
            <FileSpreadsheet className="h-5 w-5 text-zinc-700" />
            <h3 className="mt-3 text-base font-semibold text-zinc-900">Shot List (CSV)</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Production spreadsheet with scene order, in/out times, durations, sketch cues, and narration.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => {
                exportShotListCsv(project);
                flashDownload('csv');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {downloadedKey === 'csv' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Download className="h-3.5 w-3.5" />}
              Download Shot List (.csv)
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5">
          <div>
            <Subtitles className="h-5 w-5 text-zinc-700" />
            <h3 className="mt-3 text-base font-semibold text-zinc-900">Synced Captions (.srt)</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Ready to upload directly to YouTube Studio, Premiere Pro, DaVinci Resolve, or CapCut.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => {
                exportSrtCaptions(project);
                flashDownload('srt');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              {downloadedKey === 'srt' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Download className="h-3.5 w-3.5" />}
              Download Captions (.srt)
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5">
          <div>
            <FileCode2 className="h-5 w-5 text-zinc-700" />
            <h3 className="mt-3 text-base font-semibold text-zinc-900">Full Project Backup</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Saves your storyboard, uploaded photos, sketches, voiceover, music, and videos into one file to open on any device.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={backingUp}
              onClick={async () => {
                setErrorMsg('');
                setBackingUp(true);
                try {
                  const res = await exportFullProjectBackup(project);
                  setStatusMsg(
                    `Saved full backup ${res.filename} (${res.mediaCount} media file(s), ${res.approxMb} MB).`
                  );
                  flashDownload('json');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Backup failed.');
                } finally {
                  setBackingUp(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
            >
              {backingUp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : downloadedKey === 'json' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {backingUp ? 'Bundling backup...' : 'Download Full Backup (.json)'}
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 sm:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <ImageIcon className="h-5 w-5 text-blue-700" />
              <h3 className="mt-3 text-base font-semibold text-zinc-900">
                YouTube Thumbnail (1280×720 PNG)
              </h3>
              <p className="mt-1 text-sm text-zinc-500">
                Turn any scene into a bold, high-contrast HD thumbnail with a headline and optional badge.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setThumbOpen(true)}
              disabled={project.scenes.length === 0}
              className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100/70 disabled:opacity-50"
            >
              <ImageIcon className="h-4 w-4" />
              Open Thumbnail Maker
            </button>
          </div>
        </div>
      </div>

      <ThumbnailMakerModal
        open={thumbOpen}
        project={project}
        onClose={() => setThumbOpen(false)}
      />
    </div>
  );
}
