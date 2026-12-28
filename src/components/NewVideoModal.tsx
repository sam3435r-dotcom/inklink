import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BookmarkPlus, Download, Loader2, Trash2, Upload, X } from 'lucide-react';
import {
  type CustomTemplate,
  type Scene,
  type VideoNiche,
  type VideoProject,
  type VideoTone,
} from '../types';
import { formatTimeShort, getTotalDuration } from '../lib/audio';
import { exportTemplateJson } from '../lib/exporters';
import { makeId } from '../lib/storage';
import { matchLibrarySketch } from '../data/sketchLibrary';
import { getDoodleById, STORY_TEMPLATES, type StoryTemplate } from '../data/templates';
import { DoodleSvg } from './DoodleSvg';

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

const TONES: VideoTone[] = [
  'Curious & Conversational',
  'Story-Driven & Dramatic',
  'Sharp & Analytical',
  'Witty & Lighthearted',
  'Calm & Documentary',
];

const LENGTH_OPTIONS = [
  { value: 45, label: '45 sec', scenes: 4 },
  { value: 60, label: '60 sec', scenes: 5 },
  { value: 90, label: '90 sec', scenes: 6 },
  { value: 120, label: '2 min', scenes: 7 },
  { value: 180, label: '3 min', scenes: 9 },
];

type CreateTab = 'paste' | 'templates' | 'ai';

interface NewVideoModalProps {
  open: boolean;
  customTemplates: CustomTemplate[];
  onClose: () => void;
  onCreated: (project: VideoProject) => void;
  onUseCustomTemplate: (template: CustomTemplate) => Promise<void>;
  onImportCustomTemplate: (template: CustomTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
  onOpenSaveCurrentTemplate: () => void;
}

function buildTextCue(text: string, idx: number): string {
  const words = text
    .replace(/[^\w\s'-]/g, '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2);
  if (words.length === 0) return `PART ${idx + 1}`;
  return words.slice(0, 3).join(' ').toUpperCase();
}

function splitScriptIntoScenes(rawScript: string, wpm: number): Scene[] {
  const blocks = rawScript
    .split(/\n\s*\n+/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // If user pasted one single paragraph, split into pairs of sentences
  let segments = blocks;
  if (blocks.length === 1) {
    const sentences = blocks[0].match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [blocks[0]];
    const grouped: string[] = [];
    for (let i = 0; i < sentences.length; i += 2) {
      grouped.push(sentences.slice(i, i + 2).join(' ').trim());
    }
    segments = grouped.filter(Boolean);
  }

  let cursor = 0;
  return segments.slice(0, 14).map((text, idx) => {
    const wc = text.split(/\s+/).filter(Boolean).length;
    const dur = Math.max(4, Math.round((wc / Math.max(100, wpm)) * 60 * 10) / 10);
    const startTime = Math.round(cursor * 10) / 10;
    const endTime = Math.round((cursor + dur) * 10) / 10;
    cursor = endTime;
    const matched = matchLibrarySketch(text, idx);
    return {
      id: makeId('scene'),
      title: text.split(/[.!?]/)[0].trim().split(/\s+/).slice(0, 5).join(' ') || `Scene ${idx + 1}`,
      narration: text,
      sketchDescription: matched.description,
      textCue: buildTextCue(text, idx),
      startTime,
      endTime,
      doodle: matched.doodle,
    };
  });
}

export function NewVideoModal({
  open,
  customTemplates,
  onClose,
  onCreated,
  onUseCustomTemplate,
  onImportCustomTemplate,
  onDeleteCustomTemplate,
  onOpenSaveCurrentTemplate,
}: NewVideoModalProps) {
  const [tab, setTab] = useState<CreateTab>('paste');
  const templateFileRef = useRef<HTMLInputElement>(null);

  // Shared metadata
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [niche, setNiche] = useState<VideoNiche>('Psychology');
  const [tone, setTone] = useState<VideoTone>('Curious & Conversational');
  const [targetLengthSec, setTargetLengthSec] = useState(60);
  const [sceneCount, setSceneCount] = useState(5);

  // Paste Script state
  const [scriptText, setScriptText] = useState('');
  const [paceWpm, setPaceWpm] = useState(145);

  // AI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleImportTemplateFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<CustomTemplate> & { title?: string };
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
        throw new Error('Invalid template JSON. Expected a saved Inkline template or project file.');
      }
      const now = Date.now();
      const clean: CustomTemplate = {
        id: makeId('tpl'),
        name:
          (typeof parsed.name === 'string' && parsed.name.trim()) ||
          (typeof parsed.title === 'string' && parsed.title.trim()) ||
          file.name.replace(/\.json$/i, ''),
        description:
          (typeof parsed.description === 'string' && parsed.description) ||
          (typeof parsed.hookSummary === 'string' && parsed.hookSummary) ||
          '',
        niche: (parsed.niche as VideoNiche) || 'General',
        tone: (parsed.tone as VideoTone) || 'Curious & Conversational',
        targetLengthSec:
          typeof parsed.targetLengthSec === 'number' && parsed.targetLengthSec > 0
            ? parsed.targetLengthSec
            : getTotalDuration(parsed.scenes, parsed.voiceover?.duration),
        hookSummary: typeof parsed.hookSummary === 'string' ? parsed.hookSummary : '',
        scenes: parsed.scenes.map((s) => ({ ...s, id: makeId('scene') })),
        hasVoiceover: false,
        voiceover: undefined,
        settings: parsed.settings ?? {
          boardTheme: 'white',
          markerColor: '#141414',
          showCaptions: true,
          showTextCue: true,
          showPenCursor: true,
          drawSpeed: 'natural',
        },
        createdAt: now,
        updatedAt: now,
      };
      onImportCustomTemplate(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import template file.');
    }
  };

  const baseSettings = {
    boardTheme: 'white' as const,
    markerColor: '#141414',
    showCaptions: true,
    showTextCue: true,
    showPenCursor: true,
    drawSpeed: 'natural' as const,
  };

  const handleCreateFromScript = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = scriptText.trim();
    if (!cleaned) {
      setError('Paste your narration script (separate scenes with blank lines).');
      return;
    }
    setError('');
    const scenes = splitScriptIntoScenes(cleaned, paceWpm);
    const totalSec = Math.round(scenes[scenes.length - 1]?.endTime ?? 30);
    const now = Date.now();
    const project: VideoProject = {
      id: makeId('proj'),
      title: title.trim() || scenes[0]?.title || 'Untitled Whiteboard Video',
      topic: title.trim() || cleaned.slice(0, 120),
      niche,
      tone,
      targetLengthSec: totalSec,
      hookSummary: scenes[0]?.narration.slice(0, 140) ?? '',
      scenes,
      settings: baseSettings,
      createdAt: now,
      updatedAt: now,
    };
    setTitle('');
    setScriptText('');
    onCreated(project);
  };

  const handleUseTemplate = (tpl: StoryTemplate) => {
    let cursor = 0;
    const scenes: Scene[] = tpl.scenes.map((s) => {
      const startTime = cursor;
      const endTime = cursor + s.duration;
      cursor = endTime;
      return {
        id: makeId('scene'),
        title: s.title,
        narration: s.narration,
        sketchDescription: s.sketchDescription,
        textCue: s.textCue,
        startTime,
        endTime,
        doodle: getDoodleById(s.sketchId),
      };
    });
    const now = Date.now();
    onCreated({
      id: makeId('proj'),
      title: tpl.title,
      topic: tpl.title,
      niche: tpl.niche,
      tone: tpl.tone,
      targetLengthSec: tpl.targetLengthSec,
      hookSummary: tpl.hookSummary,
      scenes,
      settings: baseSettings,
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleGenerateAi = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError('Enter a video topic to generate your script and storyboard.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: cleanTopic,
          niche,
          tone,
          targetLengthSec,
          sceneCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate storyboard.');
      }
      const now = Date.now();
      onCreated({
        id: makeId('proj'),
        title: data.title || cleanTopic,
        topic: cleanTopic,
        niche,
        tone,
        targetLengthSec,
        hookSummary: data.hookSummary || '',
        scenes: (data.scenes as Scene[]) || [],
        settings: baseSettings,
        createdAt: now,
        updatedAt: now,
      });
      setTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const handleLengthChange = (sec: number) => {
    setTargetLengthSec(sec);
    const match = LENGTH_OPTIONS.find((l) => l.value === sec);
    if (match) setSceneCount(match.scenes);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-video-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="new-video-title" className="text-lg font-semibold tracking-tight text-zinc-900">
              Create New Video
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              Paste your script or start from a template right away—no API key needed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="border-b border-zinc-100 px-6 py-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('paste');
                setError('');
              }}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === 'paste' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Paste Script
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('templates');
                setError('');
              }}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === 'templates' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Templates{customTemplates.length > 0 ? ` (${customTemplates.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('ai');
                setError('');
              }}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                tab === 'ai' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              AI Generator · Soon
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6">
          {tab === 'paste' && (
            <form onSubmit={handleCreateFromScript} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="script-title" className="mb-1.5 block text-sm font-medium text-zinc-900">
                    Video title
                  </label>
                  <input
                    id="script-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Why We Procrastinate"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
                <div>
                  <label htmlFor="script-niche" className="mb-1.5 block text-sm font-medium text-zinc-900">
                    Niche
                  </label>
                  <select
                    id="script-niche"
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
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="raw-script" className="text-sm font-medium text-zinc-900">
                    Narration script
                  </label>
                  <span className="text-xs text-zinc-500">
                    Separate scenes with a blank line
                  </span>
                </div>
                <textarea
                  id="raw-script"
                  rows={7}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  placeholder={`Hook paragraph: Grab attention with a surprising question...\n\nExplain the problem or old way most people think about it...\n\nReveal the turning point or step-by-step breakthrough...`}
                  className="w-full resize-y rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-600">
                  <span>Speaking pace:</span>
                  <select
                    value={paceWpm}
                    onChange={(e) => setPaceWpm(Number(e.target.value))}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-xs text-zinc-800"
                  >
                    <option value={125}>Relaxed (125 wpm)</option>
                    <option value={145}>Natural (145 wpm)</option>
                    <option value={165}>Brisk (165 wpm)</option>
                  </select>
                </div>
                <p className="text-xs text-zinc-500">
                  Matches each scene to a built-in whiteboard sketch automatically.
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                >
                  Build Storyboard
                </button>
              </div>
            </form>
          )}

          {tab === 'templates' && (
            <div className="space-y-6">
              <input
                ref={templateFileRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportTemplateFile}
                className="hidden"
              />

              {/* My Saved Templates (localStorage) */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900">
                      My Saved Templates ({customTemplates.length})
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Saved in browser storage with full scene timings, sketches, and voiceover sync.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => templateFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import .json
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSaveCurrentTemplate();
                      }}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Save Current
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}

                {customTemplates.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 px-5 py-6 text-center text-xs text-zinc-500">
                    No saved templates yet. Click <strong>Save Current</strong> to save your active video’s scenes, timings, and voiceover as a reusable template, or import a <strong>.json</strong> file.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {customTemplates.map((tpl) => {
                      const totalSec = getTotalDuration(tpl.scenes, tpl.voiceover?.duration);
                      const cover = tpl.scenes[0];
                      return (
                        <article
                          key={tpl.id}
                          className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-blue-600"
                        >
                          <button
                            type="button"
                            onClick={() => void onUseCustomTemplate(tpl)}
                            className="aspect-video w-full overflow-hidden border-b border-zinc-100 text-left"
                          >
                            <DoodleSvg
                              doodle={cover?.doodle}
                              customImageDataUrl={cover?.customImageDataUrl}
                              boardTheme={tpl.settings.boardTheme}
                              markerColor={tpl.settings.markerColor}
                              alt={tpl.name}
                            />
                          </button>
                          <div className="flex flex-1 flex-col p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                              <span>{tpl.niche}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{tpl.scenes.length} scenes</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{formatTimeShort(totalSec)}</span>
                              {tpl.hasVoiceover && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-blue-700">Voiceover</span>
                                </>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void onUseCustomTemplate(tpl)}
                              className="mt-1 text-left text-sm font-semibold leading-snug text-zinc-900 group-hover:text-blue-700"
                            >
                              {tpl.name}
                            </button>
                            {tpl.description && (
                              <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{tpl.description}</p>
                            )}
                            <div className="mt-auto flex items-center justify-between pt-3">
                              <button
                                type="button"
                                onClick={() => void onUseCustomTemplate(tpl)}
                                className="text-xs font-medium text-blue-700 hover:underline"
                              >
                                Use template
                              </button>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    exportTemplateJson(tpl as CustomTemplate & Record<string, unknown>)
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
                                  title="Export template JSON"
                                  aria-label={`Export ${tpl.name}`}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteCustomTemplate(tpl.id)}
                                  className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600"
                                  title="Delete template"
                                  aria-label={`Delete ${tpl.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Built-in Starter Templates */}
              <div className="border-t border-zinc-200 pt-5">
                <h3 className="mb-3 text-sm font-semibold text-zinc-900">Starter Templates</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {STORY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleUseTemplate(tpl)}
                      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-left transition-colors hover:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    >
                      <div className="aspect-video w-full overflow-hidden border-b border-zinc-100">
                        <DoodleSvg doodle={getDoodleById(tpl.scenes[0].sketchId)} alt={tpl.title} />
                      </div>
                      <div className="p-4">
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                          <span>{tpl.niche}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{tpl.scenes.length} scenes</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{tpl.targetLengthSec}s</span>
                        </div>
                        <div className="mt-1.5 text-sm font-semibold leading-snug text-zinc-900 group-hover:text-blue-700">
                          {tpl.title}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{tpl.hookSummary}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 px-6 py-10 text-center">
              <p className="text-xs font-medium text-blue-700">Pro Roadmap · Coming Soon</p>
              <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-zinc-900">
                AI Script &amp; Sketch Generation
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600">
                Automated topic-to-storyboard scripting and custom AI doodle generation are coming in the Pro release. In the meantime, build complete animated videos right now using Paste Script, your reusable Templates, the Sketch Library, and the freehand Draw pad.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('paste')}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                >
                  Use Paste Script
                </button>
                <button
                  type="button"
                  onClick={() => setTab('templates')}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Browse Templates
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
