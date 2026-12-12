import React, { useEffect, useRef, useState } from 'react';

const LINES = [
  'INITIALIZING DOOMSDAY PROTOCOL 505...',
  'CLASSIFIER OK',
  'AGENT ONLINE',
];

interface Props {
  onDone: () => void;
}

/** Skippable boot screen: typed terminal lines, 0-100% loader, short glitch, then hero. */
export const Boot: React.FC<Props> = ({ onDone }) => {
  const [pct, setPct] = useState(0);
  const [lines, setLines] = useState(0);
  const [glitch, setGlitch] = useState(false);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setGlitch(true);
    window.setTimeout(onDone, 380);
  };

  useEffect(() => {
    const t0 = performance.now();
    const total = 2600;
    let raf = 0;
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / total);
      setPct(Math.round(t * 100));
      setLines(Math.min(LINES.length, 1 + Math.floor(t * LINES.length * 0.999)));
      if (t < 1) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="status"
      aria-label="Loading ReChakra AI"
      className={`fixed inset-0 z-[100] bg-black flex flex-col items-start justify-center px-6 sm:px-16 font-mono text-[#6FBF73] ${
        glitch ? 'lp-glitch' : ''
      }`}
    >
      <div className="w-full max-w-xl space-y-2 text-xs sm:text-sm">
        {LINES.slice(0, lines).map((l, i) => (
          <p key={l} className={i === 0 ? 'text-white' : ''}>
            <span className="text-zinc-400">&gt; </span>
            {l}
          </p>
        ))}
        <div className="pt-6">
          <div className="h-1 w-full bg-white/10 overflow-hidden">
            <div className="h-full bg-[#6FBF73]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-zinc-400 tabular-nums">{pct}%</p>
        </div>
      </div>
      <button
        type="button"
        onClick={finish}
        className="absolute bottom-8 right-6 sm:right-16 min-h-[44px] px-4 text-xs text-zinc-300 border border-white/20 hover:bg-white/10"
      >
        SKIP [ESC]
      </button>
    </div>
  );
};
