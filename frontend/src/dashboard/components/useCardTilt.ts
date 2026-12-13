import { useEffect, type RefObject } from 'react';

const MAX_DEG = 4;

/**
 * Tilts the card under the cursor. Mouse only (never touch), off with reduced motion.
 * Uses the CSS `rotate` property so it does not fight the `transform` that motion sets.
 */
export function useCardTilt(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (
      !el ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let card: HTMLElement | null = null;
    const reset = () => {
      if (!card) return;
      card.style.rotate = '';
      card = null;
    };
    const onMove = (e: PointerEvent) => {
      const next = (e.target as HTMLElement).closest<HTMLElement>('.rounded-2xl.border');
      if (next !== card) reset();
      // Large work areas (scan studio, chat) stay flat so they are easy to use.
      if (!next || next.offsetWidth > 720 || next.offsetHeight > 380) return;
      card = next;
      const r = next.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      const amount = Math.hypot(x, y) * 2 * MAX_DEG;
      next.parentElement?.style.setProperty('perspective', '900px');
      next.style.rotate = `${(-y).toFixed(3)} ${x.toFixed(3)} 0 ${amount.toFixed(2)}deg`;
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', reset);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', reset);
      reset();
    };
  }, [root]);
}
