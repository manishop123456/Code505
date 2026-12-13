import type { Caps } from '../../landing/useCaps';
import { getCaps } from '../../landing/useCaps';

/** True when a 3D canvas is allowed: WebGL present, no ?no3d, no reduced motion. */
export function can3D(): boolean {
  const c: Caps = getCaps();
  return c.webgl && !c.no3d && !c.reduced;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Short vibration on phones that support it. Silent no-op elsewhere or with reduced motion. */
export function haptic(pattern: number | number[] = 12): void {
  try {
    if (prefersReducedMotion()) return;
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

export const CAT_HEX = {
  ORGANIC: '#6FBF73',
  RECYCLABLE: '#4FA8D8',
  'NON-RECYCLABLE': '#D97757',
} as const;
