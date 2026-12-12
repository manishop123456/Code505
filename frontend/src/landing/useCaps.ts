export interface Caps {
  no3d: boolean;
  reduced: boolean;
  webgl: boolean;
  phone: boolean;
  finePointer: boolean;
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function getCaps(): Caps {
  const q = new URLSearchParams(window.location.search);
  const mm = (s: string) => window.matchMedia?.(s).matches ?? false;
  return {
    no3d: q.has('no3d'),
    reduced: mm('(prefers-reduced-motion: reduce)'),
    webgl: hasWebGL(),
    phone: window.innerWidth < 768,
    finePointer: mm('(pointer: fine)') && mm('(hover: hover)'),
  };
}
