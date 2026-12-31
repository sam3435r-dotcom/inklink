import { useEffect, useRef, useState } from 'react';
import { Film, Loader2, Pause, Play, X } from 'lucide-react';
import { formatTime } from '../lib/audio';
import { type TraceDetail } from '../lib/imageToSketch';
import { captureVideoFrameDataUrl } from '../lib/sceneVideoPool';

interface SceneVideoModalProps {
  open: boolean;
  sceneTitle: string;
  videoBlob: Blob;
  fileName: string;
  initialFrameTime?: number;
  initialTrimStart?: number;
  initialLoop?: boolean;
  initialMuted?: boolean;
  initialDetail?: TraceDetail;
  onCancel: () => void;
  onConfirm: (result: {
    frameDataUrl: string;
    duration: number;
    frameTime: number;
    trimStart: number;
    loop: boolean;
    muted: boolean;
    detail: TraceDetail;
  }) => Promise<void>;
}

export function SceneVideoModal({
  open,
  sceneTitle,
  videoBlob,
  fileName,
  initialFrameTime = 0,
  initialTrimStart = 0,
  initialLoop = true,
  initialMuted = true,
  initialDetail = 'detailed',
  onCancel,
  onConfirm,
}: SceneVideoModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [duration, setDuration] = useState(5);
  const [frameTime, setFrameTime] = useState(initialFrameTime);
  const [trimStart, setTrimStart] = useState(initialTrimStart);
  const [loop, setLoop] = useState(initialLoop);
  const [muted, setMuted] = useState(initialMuted);
  const [detail, setDetail] = useState<TraceDetail>(initialDetail);
  const [isPlaying, setIsPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    const url = URL.createObjectURL(videoBlob);
    setVideoUrl(url);
    setFrameTime(initialFrameTime);
    setTrimStart(initialTrimStart);
    setLoop(initialLoop);
    setMuted(initialMuted);
    setDetail(initialDetail);
    setIsPlaying(false);
    setErrorMsg('');
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [open, videoBlob, initialFrameTime, initialTrimStart, initialLoop, initialMuted, initialDetail]);

  if (!open) return null;

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 5;
    setDuration(d);
    const safeFrame = Math.max(0, Math.min(d, initialFrameTime));
    v.currentTime = safeFrame;
    setFrameTime(safeFrame);
  };

  const handleScrub = (nextTime: number) => {
    const v = videoRef.current;
    setFrameTime(nextTime);
    if (v) {
      v.pause();
      setIsPlaying(false);
      v.currentTime = nextTime;
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleSave = async () => {
    const v = videoRef.current;
    if (!v) return;
    setSaving(true);
    setErrorMsg('');
    try {
      v.pause();
      setIsPlaying(false);
      const targetTime = Math.max(0, Math.min(Math.max(0, duration - 0.05), frameTime));
      if (Math.abs(v.currentTime - targetTime) > 0.08) {
        await new Promise<void>((resolve) => {
          const onSeeked = () => resolve();
          v.addEventListener('seeked', onSeeked, { once: true });
          v.currentTime = targetTime;
          setTimeout(onSeeked, 1500);
        });
      }
      const frameDataUrl = captureVideoFrameDataUrl(v, 960, 0.9);
      if (!frameDataUrl) {
        setErrorMsg('Could not capture a frame from this video. Try a different clip or timestamp.');
        return;
      }
      await onConfirm({
        frameDataUrl,
        duration,
        frameTime: targetTime,
        trimStart: Math.max(0, Math.min(duration, trimStart)),
        loop,
        muted,
        detail,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Pick video frame to sketch and blend"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-blue-700" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Video Sketch &amp; Blend — {sceneTitle}
              </h2>
              <p className="text-xs text-zinc-500">
                {fileName} · Scrub to pick the frame that gets sketched first before fading into live video.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close video picker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-12">
          <div className="md:col-span-7">
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950">
              <video
                ref={videoRef}
                src={videoUrl}
                playsInline
                muted={muted}
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={(e) => {
                  if (isPlaying) setFrameTime(e.currentTarget.currentTime);
                }}
                onEnded={() => setIsPlaying(false)}
                className="block aspect-video w-full object-contain"
              />
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, duration)}
                  step={0.05}
                  value={Math.min(duration, frameTime)}
                  onChange={(e) => handleScrub(Number(e.target.value))}
                  aria-label="Choose video frame to sketch"
                  className="studio-slider w-full cursor-pointer"
                />
                <span className="shrink-0 font-mono text-[11px] text-zinc-600 tabular-nums">
                  {formatTime(frameTime)} / {formatTime(duration)}
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Inkline traces this exact frame into animated whiteboard strokes, then smoothly blends into the live playing video.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-5">
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-zinc-700">Sketch trace detail</span>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1">
                  {(['light', 'balanced', 'detailed'] as TraceDetail[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDetail(lvl)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
                        detail === lvl
                          ? 'bg-white text-zinc-900 shadow-sm'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-700">Video starts playing from</span>
                  <button
                    type="button"
                    onClick={() => setTrimStart(Math.round(frameTime * 10) / 10)}
                    className="text-[11px] font-medium text-blue-700 hover:underline"
                  >
                    Use frame ({formatTime(frameTime)})
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.1, duration - 0.1)}
                  step={0.1}
                  value={Math.min(Math.max(0, duration - 0.1), trimStart)}
                  onChange={(e) => setTrimStart(Number(e.target.value))}
                  className="studio-slider mt-1.5 w-full"
                />
                <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                  {formatTime(trimStart)}
                </span>
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-3">
                <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-700">
                  <span>Loop video if shorter than scene</span>
                  <input
                    type="checkbox"
                    checked={loop}
                    onChange={(e) => setLoop(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-700">
                  <span>Mute video audio (keep voiceover clean)</span>
                  <input
                    type="checkbox"
                    checked={muted}
                    onChange={(e) => setMuted(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                  />
                </label>
              </div>

              {errorMsg && <p className="text-xs font-medium text-red-700">{errorMsg}</p>}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? 'Tracing frame...' : 'Sketch & Blend Video'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
