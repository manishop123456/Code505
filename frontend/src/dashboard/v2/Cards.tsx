import React, { Suspense, lazy, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { can3D, CAT_HEX } from './env';
import type { ChamberItem } from './SortingChamber';
import type { HistoryItem } from '../types';

const SortingChamber = lazy(() => import('./SortingChamber'));
const Clock3D = lazy(() => import('./Clock3D'));

class Boundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const BINS = [
  { cat: 'ORGANIC', label: 'Organic', note: 'wet bin' },
  { cat: 'RECYCLABLE', label: 'Recyclable', note: 'dry bin' },
  { cat: 'NON-RECYCLABLE', label: 'Non-recyclable', note: 'reject bin' },
] as const;

/** The real /history rows as chamber items. Special-care items go to an authorised channel, not a bin. */
export function chamberItemsFrom(history: HistoryItem[]): { items: ChamberItem[]; special: number } {
  let special = 0;
  const items: ChamberItem[] = [];
  for (const h of history) {
    if (h.is_special_care) {
      if (h.confirmed_disposal) special++;
      continue;
    }
    if (h.needs_clarification && !h.clarified) continue; // not classified yet
    items.push({ id: h.scan_id, category: h.category as ChamberItem['category'], logged: h.confirmed_disposal });
  }
  return { items, special };
}

export const SortingChamberCard: React.FC<{ history: HistoryItem[]; loading: boolean }> = ({ history, loading }) => {
  const [use3D] = useState(can3D);
  const { items, special } = useMemo(() => chamberItemsFrom(history), [history]);
  const counts = useMemo(() => {
    const c = { ORGANIC: 0, RECYCLABLE: 0, 'NON-RECYCLABLE': 0 };
    items.forEach((i) => i.logged && c[i.category]++);
    return c;
  }, [items]);
  const pending = items.filter((i) => !i.logged).length;
  const total = items.length - pending;

  const flat = (
    <div className="absolute inset-0 flex items-end justify-center gap-4 pb-6 px-4">
      {BINS.map((b) => (
        <div key={b.cat} className="flex-1 max-w-[140px] rounded-xl border p-3 text-center" style={{ borderColor: `${CAT_HEX[b.cat]}66`, background: `${CAT_HEX[b.cat]}14` }}>
          <p className="text-2xl font-semibold tabular-nums text-white">{counts[b.cat]}</p>
          <p className="text-[11px] text-zinc-300">{b.label}</p>
        </div>
      ))}
    </div>
  );

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#0E1113] to-[#080A0C] overflow-hidden"
      aria-label="Sorting chamber"
    >
      <div className="px-5 sm:px-6 pt-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">SORTING CHAMBER · LIVE FROM YOUR HISTORY</p>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">Every item you sort drops into its bin</h2>
        </div>
        <p className="text-xs text-zinc-400 tabular-nums">
          {total} logged{pending ? ` · ${pending} analysed, waiting for Confirm & Log (outlines)` : ''}
          {special ? ` · ${special} special-care via authorised channel` : ''}
        </p>
      </div>
      <div className="relative h-[300px] sm:h-[360px] lg:h-[400px]">
        {!loading && items.length === 0 && (
          <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-zinc-300 px-6 z-10 pointer-events-none">
            Nothing sorted yet. Scan an item and confirm it to watch it fall into its bin.
          </p>
        )}
        {use3D ? (
          <Boundary fallback={flat}>
            <Suspense fallback={<div className="absolute inset-0" />}>
              <SortingChamberLazy items={items} />
            </Suspense>
          </Boundary>
        ) : (
          flat
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-3 sm:gap-8 px-3">
          {BINS.map((b) => (
            <div key={b.cat} className="text-center">
              <p className="text-lg sm:text-2xl font-semibold tabular-nums" style={{ color: CAT_HEX[b.cat] }}>{counts[b.cat]}</p>
              <p className="text-[10px] sm:text-xs text-zinc-300">{b.label}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="px-5 sm:px-6 pb-4 text-[11px] text-zinc-400">Drag to rotate. Each cube is one of your real scans from the API.</p>
    </motion.section>
  );
};

function SortingChamberLazy(props: { items: ChamberItem[] }) {
  return <SortingChamber {...props} />;
}

export const ClockCard: React.FC<{ minutesToMidnight: number; color: string }> = ({ minutesToMidnight, color }) => {
  const [use3D] = useState(can3D);
  if (!use3D) return null;
  return (
    <div className="relative h-[240px] sm:h-[280px] rounded-2xl border border-white/10 bg-[#080A0C] overflow-hidden">
      <Boundary fallback={null}>
        <Suspense fallback={null}>
          <Clock3D minutesToMidnight={minutesToMidnight} color={color} />
        </Suspense>
      </Boundary>
      <p className="pointer-events-none absolute left-4 top-3 text-[11px] tracking-[0.14em] text-[#8FA895]">3D DOOMSDAY CLOCK · VISUAL METAPHOR · DRAG TO ROTATE</p>
    </div>
  );
};
