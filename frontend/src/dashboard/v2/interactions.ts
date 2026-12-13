import { useEffect, type RefObject } from 'react';
import { haptic, prefersReducedMotion } from './env';

/** Buttons with class `rc-mag` lean toward the cursor (mouse only, off with reduced motion). */
export function useMagnetic(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let cur: HTMLElement | null = null;
    const reset = () => {
      if (cur) cur.style.translate = '';
      cur = null;
    };
    const move = (e: PointerEvent) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('.rc-mag');
      if (t !== cur) reset();
      if (!t) return;
      cur = t;
      const r = t.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      t.style.translate = `${(dx * 8).toFixed(1)}px ${(dy * 6).toFixed(1)}px`;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', reset);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', reset);
      reset();
    };
  }, [root]);
}

/** Horizontal swipe on touch screens moves between the primary tabs. */
export function useSwipeTabs(tabs: string[], active: string, go: (id: string) => void) {
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    let sx = 0, sy = 0, ok = false;
    const blocked = (t: EventTarget | null) =>
      !!(t as HTMLElement | null)?.closest?.('canvas,input,textarea,select,[role="dialog"],[data-no-swipe],.overflow-x-auto,video,input[type=range]');
    const start = (e: TouchEvent) => {
      ok = e.touches.length === 1 && !blocked(e.target);
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const end = (e: TouchEvent) => {
      if (!ok) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const i = tabs.indexOf(active);
      if (i < 0) return;
      const next = tabs[i + (dx < 0 ? 1 : -1)];
      if (next) {
        haptic(10);
        go(next);
      }
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchend', end, { passive: true });
    return () => {
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchend', end);
    };
  }, [tabs, active, go]);
}
