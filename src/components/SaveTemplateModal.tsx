import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { type VideoNiche, type VideoProject } from '../types';
import { formatTime, getTotalDuration } from '../lib/audio';

const NICHES: VideoNiche[] = [
  'Psychology',
  'History',
  'Business',
  'Science',
  'Football',
  'Technology',
  'Finance',
  'Philosophy',
  'Health',
  'General',
];

interface SaveTemplateModalProps {
  open: boolean;
  project: VideoProject;
  hasVoiceoverAudio: boolean;
  onClose: () => void;
  onSave: (opts: {
    name: string;
    description: string;
    niche: VideoNiche;
    includeVoiceover: boolean;
  }) => Promise<void>;
}

export function SaveTemplateModal({
  open,
  project,
  hasVoiceoverAudio,
  onClose,
  onSave,
}: SaveTemplateModalProps) {
  const [name, setName] = useState(project.title);
  const [description, setDescription] = useState(project.hookSummary || '');
  const [niche, setNiche] = useState<VideoNiche>(project.niche);
  const [includeVoiceover, setIncludeVoiceover] = useState(hasVoiceoverAudio);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(`${project.title} Template`);
      setDescription(project.hookSummary || '');
      setNiche(project.niche);
      setIncludeVoiceover(hasVoiceoverAudio);
      setError('');
    }
  }, [open, project, hasVoiceoverAudio]);

  if (!open) return null;

  const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a name for this template.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: cleanName,
        description: description.trim(),
        niche,
        includeVoiceover: hasVoiceoverAudio && includeVoiceover,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-tpl-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="save-tpl-title" className="text-lg font-semibold tracking-tight text-zinc-900">
              Save as Template
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Stores scenes, sketches, timings, and board settings in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label htmlFor="tpl-name" className="mb-1.5 block text-sm font-medium text-zinc-900">
              Template name
            </label>
            <input
              id="tpl-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., 60s Football Breakdown"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label htmlFor="tpl-niche" className="mb-1.5 block text-sm font-medium text-zinc-900">
              Category / niche
            </label>
            <select
              id="tpl-niche"
              value={niche}
              onChange={(e) => setNiche(e.target.value as VideoNiche)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none"
            >
              {NICHES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tpl-desc" className="mb-1.5 block text-sm font-medium text-zinc-900">
              Notes (optional)
            </label>
            <textarea
              id="tpl-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of when to reuse this template..."
              className="w-full resize-none rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-3 text-xs text-zinc-600">
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>{project.scenes.length} scenes saved</span>
              <span>{formatTime(totalSec)} total timing</span>
            </div>
            {hasVoiceoverAudio && project.voiceover ? (
              <label className="mt-2.5 flex cursor-pointer items-center gap-2 border-t border-zinc-200 pt-2.5 text-zinc-800">
                <input
                  type="checkbox"
                  checked={includeVoiceover}
                  onChange={(e) => setIncludeVoiceover(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-600"
                />
                <span>
                  Include synced voiceover ({project.voiceover.fileName})
                </span>
              </label>
            ) : (
              <p className="mt-1.5 text-[11px] text-zinc-500">
                No voiceover attached. Scene timings will stay synced and can scale to any new audio via “Fit to Audio”.
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Template'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
