import React, { useEffect, useState } from 'react';

const KEY = 'rc_tour_done_v1';

const STEPS = [
  { target: 'scan', title: '1 / 3 · Scan', body: 'Snap or upload one item. Press Space anywhere to start a scan.' },
  { target: 'assistant', title: '2 / 3 · Assistant', body: 'If the model is unsure, the assistant asks up to two quick questions.' },
  { target: 'reports', title: '3 / 3 · Impact clock', body: 'Confirm and log items. The clock moves back as your diversion rate rises.' },
];

/** First-visit, dismissible 3-step tour (remembered in localStorage). */
export const TourCard: React.FC = () => {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== '1';
    } catch {
      return false;
    }
  });

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!open) return;
    const els = document.querySelectorAll<HTMLElement>(`[data-tour="${STEPS[step].target}"]`);
    els.forEach((e) => e.classList.add('rc-tour-hl'));
    return () => els.forEach((e) => e.classList.remove('rc-tour-hl'));
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  const s = STEPS[step];
  return (
    <div
      role="dialog"
      aria-label="Quick tour"
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 w-[min(92vw,20rem)] rounded-2xl border border-[#6FBF73]/50 bg-[#0B0D10] p-4 shadow-2xl"
    >
      <p className="font-mono text-[11px] tracking-widest text-[#8FA895]">{s.title}</p>
      <p className="text-sm text-zinc-100 mt-1.5 leading-relaxed">{s.body}</p>
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={close} className="min-h-[44px] px-3 text-xs text-zinc-400 hover:text-white">
          Skip tour
        </button>
        <button
          type="button"
          onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : close())}
          className="min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200"
        >
          {step < STEPS.length - 1 ? 'Next' : 'Done'}
        </button>
      </div>
    </div>
  );
};
