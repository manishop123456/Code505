import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search } from 'lucide-react';
import type { DashboardSection } from '../types';

export interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export const CommandPalette: React.FC<{ open: boolean; actions: PaletteAction[]; onClose: () => void }> = ({ open, actions, onClose }) => {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return actions.filter((a) => !s || a.label.toLowerCase().includes(s) || a.hint.toLowerCase().includes(s));
  }, [actions, q]);

  useEffect(() => {
    if (open) {
      setQ('');
      setIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);
  useEffect(() => setIdx(0), [q]);

  const run = (a?: PaletteAction) => {
    if (!a) return;
    onClose();
    a.run();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/70 backdrop-blur-sm px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ y: -16, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -10, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, shown.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              else if (e.key === 'Enter') { e.preventDefault(); run(shown[idx]); }
              else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
            }}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B0D10] shadow-[0_0_60px_rgba(111,191,115,0.15)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 border-b border-white/10">
              <Search className="w-4 h-4 text-zinc-400" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Jump to a screen or run an action…"
                aria-label="Search commands"
                className="flex-1 bg-transparent py-4 text-sm text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <kbd className="text-[10px] font-mono text-zinc-400">ESC</kbd>
            </div>
            <ul role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-y-auto py-2">
              {shown.length === 0 && <li className="px-4 py-3 text-sm text-zinc-400">No match.</li>}
              {shown.map((a, i) => (
                <li key={a.id} role="option" aria-selected={i === idx}>
                  <button
                    type="button"
                    onMouseEnter={() => setIdx(i)}
                    onClick={() => run(a)}
                    className={`w-full px-4 min-h-[44px] flex items-center justify-between gap-3 text-left text-sm cursor-pointer ${i === idx ? 'bg-white/10 text-white' : 'text-zinc-300'}`}
                  >
                    <span>{a.label}</span>
                    <span className="text-[11px] text-zinc-400">{a.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export type { DashboardSection };
