import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface HelpTipProps {
  text: string;
  label?: string;
  className?: string;
}

/**
 * Compact, accessible info tooltip built for both PC (hover / focus) and
 * mobile/touch (tap to toggle, tap outside to close). Renders in a portal so it
 * never gets clipped inside scrollable panels or modals.
 */
export function HelpTip({ text, label = 'What is this tool for?', className = '' }: HelpTipProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean }>({
    top: 0,
    left: 0,
    above: true,
  });

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxW = 260;
    const margin = 12;
    const above = rect.top > 110;
    const top = above ? rect.top - 8 : rect.bottom + 8;
    const idealLeft = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      margin + maxW / 2,
      Math.min(window.innerWidth - margin - maxW / 2, idealLeft)
    );
    setPos({ top, left: clampedLeft, above });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e: PointerEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleScroll = () => setOpen(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          updatePosition();
          setOpen((v) => !v);
        }}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') {
            updatePosition();
            setOpen(true);
          }
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            setOpen(false);
          }
        }}
        onFocus={() => {
          updatePosition();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:text-blue-700 focus:text-blue-700 focus:outline-none ${className}`}
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open &&
        createPortal(
          <div
            role="tooltip"
            style={{
              top: pos.top,
              left: pos.left,
              transform: pos.above ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
            }}
            className="pointer-events-none fixed z-[90] w-[260px] max-w-[calc(100vw-24px)] rounded-lg bg-zinc-900 px-3 py-2 text-left text-[11px] font-normal leading-relaxed text-zinc-100 shadow-lg ring-1 ring-white/10"
          >
            {label && label !== 'What is this tool for?' && (
              <div className="mb-0.5 font-semibold text-white">{label}</div>
            )}
            <div>{text}</div>
          </div>,
          document.body
        )}
    </>
  );
}
