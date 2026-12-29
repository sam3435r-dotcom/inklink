import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Replaces slow native browser title tooltips on PC (mouse hover / keyboard focus)
 * with an instant, crisp floating dark info card. Suppressed on touch pointers so
 * mobile users get clean tap-to-toggle tooltips via <HelpTip /> instead.
 */
export function GlobalTooltip() {
  const [tip, setTip] = useState<{
    text: string;
    top: number;
    left: number;
    above: boolean;
  } | null>(null);

  useEffect(() => {
    let activeEl: HTMLElement | null = null;
    let savedTitle: string | null = null;
    let showTimer = 0;

    const restoreTitle = () => {
      window.clearTimeout(showTimer);
      if (activeEl && savedTitle !== null) {
        activeEl.setAttribute('title', savedTitle);
      }
      activeEl = null;
      savedTitle = null;
      setTip(null);
    };

    const showForElement = (el: HTMLElement) => {
      const titleText = el.getAttribute('title')?.trim() || el.getAttribute('data-tip')?.trim();
      if (!titleText) return;

      // Temporarily stash native title so the OS tooltip doesn't stack on top of ours
      if (el.hasAttribute('title')) {
        savedTitle = el.getAttribute('title');
        el.removeAttribute('title');
      } else {
        savedTitle = null;
      }
      activeEl = el;

      const rect = el.getBoundingClientRect();
      const maxW = 240;
      const margin = 12;
      const above = rect.top > 90;
      const top = above ? rect.top - 8 : rect.bottom + 8;
      const left = Math.max(
        margin + maxW / 2,
        Math.min(window.innerWidth - margin - maxW / 2, rect.left + rect.width / 2)
      );
      setTip({ text: titleText, top, left, above });
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = (e.target as HTMLElement | null)?.closest?.('[title], [data-tip]') as HTMLElement | null;
      if (!target || target === activeEl) return;
      restoreTitle();
      window.clearTimeout(showTimer);
      showTimer = window.setTimeout(() => showForElement(target), 140);
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!activeEl) {
        window.clearTimeout(showTimer);
        return;
      }
      const related = e.relatedTarget as Node | null;
      if (!related || !activeEl.contains(related)) {
        restoreTitle();
      }
    };

    const handleHide = () => restoreTitle();

    document.addEventListener('pointerover', handlePointerOver);
    document.addEventListener('pointerout', handlePointerOut);
    document.addEventListener('pointerdown', handleHide);
    window.addEventListener('scroll', handleHide, true);
    window.addEventListener('blur', handleHide);
    return () => {
      restoreTitle();
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
      document.removeEventListener('pointerdown', handleHide);
      window.removeEventListener('scroll', handleHide, true);
      window.removeEventListener('blur', handleHide);
    };
  }, []);

  if (!tip) return null;

  return createPortal(
    <div
      role="tooltip"
      style={{
        top: tip.top,
        left: tip.left,
        transform: tip.above ? 'translate(-50%, -100%)' : 'translate(-50%, 0)',
      }}
      className="pointer-events-none fixed z-[95] max-w-[240px] rounded-md bg-zinc-900 px-2.5 py-1.5 text-center text-[11px] font-normal leading-snug text-zinc-100 shadow-lg ring-1 ring-white/10"
    >
      {tip.text}
    </div>,
    document.body
  );
}
