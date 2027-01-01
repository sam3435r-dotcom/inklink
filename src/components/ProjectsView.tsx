import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { BookmarkPlus, Copy, Download, Loader2, Plus, Search, Trash2, Upload } from 'lucide-react';
import { type VideoProject } from '../types';
import { formatTimeShort, getTotalDuration } from '../lib/audio';
import { exportFullProjectBackup, importProjectBackupFile } from '../lib/projectBackup';
import { DoodleSvg } from './DoodleSvg';

interface ProjectsViewProps {
  projects: VideoProject[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onNewVideo: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onSaveProjectAsTemplate: (id: string) => void;
  onImportJson: (
    project: VideoProject,
    meta?: { restoredMediaCount?: number; storageWarning?: boolean }
  ) => void;
}

export function ProjectsView({
  projects,
  activeProjectId,
  onSelectProject,
  onNewVideo,
  onDuplicateProject,
  onDeleteProject,
  onSaveProjectAsTemplate,
  onImportJson,
}: ProjectsViewProps) {
  const [query, setQuery] = useState('');
  const [nicheFilter, setNicheFilter] = useState<string>('All');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [backingUpId, setBackingUpId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const niches = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.niche)));
    return ['All', ...unique];
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (nicheFilter !== 'All' && p.niche !== nicheFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.niche.toLowerCase().includes(q)
      );
    });
  }, [projects, query, nicheFilter]);

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setImporting(true);
    try {
      const result = await importProjectBackupFile(file);
      onImportJson(result.project, {
        restoredMediaCount: result.restoredMediaCount,
        storageWarning: result.storageWarning,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not import project backup.');
    } finally {
      setImporting(false);
    }
  };

  const handleBackupProject = async (project: VideoProject) => {
    setImportError('');
    setBackingUpId(project.id);
    try {
      await exportFullProjectBackup(project);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not create backup.');
    } finally {
      setBackingUpId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-5 border-b border-zinc-200 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-zinc-500">Project Library</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-zinc-900 [text-wrap:balance] sm:text-4xl">
            Your whiteboard video studio
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">
            Turn any idea into a scripted, sketched, and voiceover-synced explainer video. All projects save automatically in your browser.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50"
          >
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Import Backup
          </button>
          <button
            type="button"
            onClick={onNewVideo}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            New Video
          </button>
        </div>
      </div>

      {importError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {importError}
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-zinc-100 p-1">
          {niches.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setNicheFilter(n)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                nicheFilter === n
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Project Grid */}
      {filtered.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-zinc-900">No matching projects</h3>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            Try clearing your search or generate a fresh whiteboard script and storyboard.
          </p>
          <button
            type="button"
            onClick={onNewVideo}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Create your next video
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const totalSec = getTotalDuration(project.scenes, project.voiceover?.duration);
            const isActive = project.id === activeProjectId;
            const coverScene = project.scenes[0];

            return (
              <article
                key={project.id}
                className={`group flex flex-col overflow-hidden rounded-xl border bg-white transition-colors ${
                  isActive ? 'border-blue-600 ring-1 ring-blue-600/20' : 'border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="relative aspect-video w-full overflow-hidden border-b border-zinc-200 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
                >
                  <DoodleSvg
                    doodle={coverScene?.doodle}
                    customImageDataUrl={coverScene?.customImageDataUrl}
                    boardTheme={project.settings.boardTheme}
                    markerColor={project.settings.markerColor}
                    alt={project.title}
                  />
                </button>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span>{project.niche}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTimeShort(totalSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{project.scenes.length} scenes</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="mt-2 text-left text-[17px] font-semibold leading-snug text-zinc-900 transition-colors group-hover:text-blue-700"
                  >
                    {project.title}
                  </button>

                  {project.hookSummary && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-500">
                      {project.hookSummary}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-5">
                    <span className="text-xs text-zinc-500">
                      {project.voiceover ? `Audio: ${project.voiceover.fileName}` : 'No voiceover yet'}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={backingUpId === project.id}
                        onClick={() => void handleBackupProject(project)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                        title="Download full backup (with photos, audio & videos)"
                        aria-label={`Backup ${project.title}`}
                      >
                        {backingUpId === project.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveProjectAsTemplate(project.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-blue-50 hover:text-blue-700"
                        title="Save as reusable template"
                        aria-label={`Save ${project.title} as template`}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(project.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-800"
                        title="Duplicate project"
                        aria-label={`Duplicate ${project.title}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        title="Delete project"
                        aria-label={`Delete ${project.title}`}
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
  );
}
