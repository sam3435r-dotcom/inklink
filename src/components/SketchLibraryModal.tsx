import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { type BoardTheme, type SceneDoodle } from '../types';
import { SKETCH_LIBRARY, type LibrarySketch } from '../data/sketchLibrary';
import { DoodleSvg } from './DoodleSvg';

interface SketchLibraryModalProps {
  open: boolean;
  boardTheme: BoardTheme;
  markerColor: string;
  onClose: () => void;
  onSelect: (doodle: SceneDoodle, description: string) => void;
}

const CATEGORIES = ['All', 'Concepts', 'Data', 'Process', 'Story'] as const;

export function SketchLibraryModal({
  open,
  boardTheme,
  markerColor,
  onClose,
  onSelect,
}: SketchLibraryModalProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const filtered = useMemo(() => {
    if (category === 'All') return SKETCH_LIBRARY;
    return SKETCH_LIBRARY.filter((s) => s.category === category);
  }, [category]);

  if (!open) return null;

  const pick = (item: LibrarySketch) => {
    onSelect(item.doodle, item.description);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sketch-lib-title"
    >
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="sketch-lib-title" className="text-lg font-semibold tracking-tight text-zinc-900">
              Built-in Sketch Library
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">
              Instant black-ink whiteboard doodles that animate stroke-by-stroke—no API key required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close sketch library"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-zinc-100 px-6 py-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === c
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 overflow-y-auto p-6 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(item)}
              className="group flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white text-left transition-colors hover:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="aspect-video w-full overflow-hidden border-b border-zinc-100">
                <DoodleSvg
                  doodle={item.doodle}
                  boardTheme={boardTheme}
                  markerColor={markerColor}
                  alt={item.name}
                />
              </div>
              <div className="p-2.5">
                <div className="truncate text-xs font-semibold text-zinc-900 group-hover:text-blue-700">
                  {item.name}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">{item.category}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
