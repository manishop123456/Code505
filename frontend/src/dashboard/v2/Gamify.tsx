import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, CheckCircle2, Flame as FlameIcon, Target } from 'lucide-react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { haptic } from './env';
import type { HistoryItem, StationRank, UserStationProfile } from '../types';

const RANK_ORDER: StationRank[] = ['ROOKIE', 'OPERATIVE', 'GUARDIAN'];
const RANK_RULE: Record<StationRank, string> = { ROOKIE: 'under 5 logged items', OPERATIVE: '5 to 19 logged items', GUARDIAN: '20+ logged items' };

function sameLocalDay(iso: string, ref: Date) {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
}

/** Animated flame; the more streak days, the taller and brighter it burns. 0 days = a cold ember. */
export const Flame: React.FC<{ days: number; size?: number }> = ({ days, size = 56 }) => {
  const lit = days > 0;
  const scale = 0.7 + Math.min(days, 7) * 0.05;
  return (
    <motion.svg
      viewBox="0 0 32 40"
      width={size}
      height={size * 1.25}
      aria-hidden="true"
      animate={lit ? { scaleY: [scale, scale * 1.08, scale * 0.97, scale], scaleX: [1, 0.95, 1.04, 1] } : undefined}
      transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
      style={{ transformOrigin: '50% 100%', filter: lit ? 'drop-shadow(0 0 12px rgba(251,146,60,0.7))' : 'none' }}
    >
      <path d="M16 2c2 7 10 10 10 20a10 10 0 0 1-20 0c0-5 3-7 4-11 2 2 3 4 4 5 1-5 0-9 2-14z" fill={lit ? '#F59E0B' : '#3f3f46'} />
      <path d="M16 18c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 3-7 1 1 1 2 2 3z" fill={lit ? '#FDE68A' : '#52525b'} />
    </motion.svg>
  );
};

export const DailyChallenge: React.FC<{ history: HistoryItem[]; onScan: () => void }> = ({ history, onScan }) => {
  const GOAL = 3;
  const today = new Date();
  const done = history.filter((h) => h.confirmed_disposal && sameLocalDay(h.timestamp, today)).length;
  const complete = done >= GOAL;
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895] flex items-center gap-1.5"><Target className="w-3.5 h-3.5" />DAILY CHALLENGE</p>
        {complete && <span className="text-xs text-[#6FBF73] inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Complete</span>}
      </div>
      <p className="text-white font-medium">Sort {GOAL} items today</p>
      <div className="flex gap-2" role="img" aria-label={`${Math.min(done, GOAL)} of ${GOAL} items sorted today`}>
        {Array.from({ length: GOAL }, (_, i) => (
          <motion.div
            key={i}
            initial={false}
            animate={{ scale: i < done ? [1, 1.15, 1] : 1, backgroundColor: i < done ? '#6FBF73' : 'rgba(255,255,255,0.1)' }}
            transition={{ duration: 0.4 }}
            className="h-2.5 flex-1 rounded-full"
          />
        ))}
      </div>
      <p className="text-xs text-zinc-400 tabular-nums">
        <AnimatedNumber value={Math.min(done, GOAL)} durationMs={600} /> / {GOAL} confirmed from today's scans (your last 50 scans)
      </p>
      {!complete && (
        <button type="button" onClick={onScan} className="rc-mag min-h-[44px] px-4 rounded-xl bg-white text-black text-sm font-medium cursor-pointer">
          Scan an item
        </button>
      )}
    </div>
  );
};

interface Badge { id: string; name: string; hint: string; earned: boolean }

export const Achievements: React.FC<{ profile: UserStationProfile | null; history: HistoryItem[] }> = ({ profile, history }) => {
  const badges: Badge[] = useMemo(() => {
    const items = profile?.items_logged ?? 0;
    const streak = profile?.streak_days ?? 0;
    const cats = new Set(history.filter((h) => h.confirmed_disposal && !h.is_special_care).map((h) => h.category));
    return [
      { id: 'first', name: 'First sort', hint: 'Log 1 item', earned: items >= 1 },
      { id: 'op', name: 'Operative', hint: 'Log 5 items', earned: items >= 5 },
      { id: 'guard', name: 'Guardian', hint: 'Log 20 items', earned: items >= 20 },
      { id: 's3', name: '3-day streak', hint: 'Sort 3 days in a row', earned: streak >= 3 },
      { id: 's7', name: '7-day streak', hint: 'Sort 7 days in a row', earned: streak >= 7 },
      { id: 'all', name: 'All three bins', hint: 'Log organic, recyclable and non-recyclable', earned: cats.size >= 3 },
      { id: 'clar', name: 'Cleared a doubt', hint: 'Resolve a clarification question', earned: history.some((h) => h.clarified) },
    ];
  }, [profile, history]);
  const got = badges.filter((b) => b.earned).length;
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-3">
      <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895] flex items-center gap-1.5"><Award className="w-3.5 h-3.5" />ACHIEVEMENTS · {got}/{badges.length}</p>
      <ul className="grid grid-cols-2 gap-2">
        {badges.map((b, i) => (
          <motion.li
            key={b.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className={`rounded-xl border px-3 py-2 text-xs ${b.earned ? 'border-[#6FBF73]/50 bg-[#6FBF73]/10 text-white' : 'border-white/10 text-zinc-400'}`}
          >
            <span className="font-medium block">{b.earned ? '★ ' : '☆ '}{b.name}</span>
            <span className="block text-[11px] text-zinc-400">{b.hint}</span>
          </motion.li>
        ))}
      </ul>
      <p className="text-[11px] text-zinc-400">Calculated from your /me stats and history. Nothing here is stored separately.</p>
    </div>
  );
};

export const WeeklySummary: React.FC<{ history: HistoryItem[] }> = ({ history }) => {
  const days = useMemo(() => {
    const out: { label: string; n: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push({
        label: d.toLocaleDateString([], { weekday: 'short' }),
        n: history.filter((h) => h.confirmed_disposal && sameLocalDay(h.timestamp, d)).length,
      });
    }
    return out;
  }, [history]);
  const total = days.reduce((a, d) => a + d.n, 0);
  const max = Math.max(1, ...days.map((d) => d.n));
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">THIS WEEK</p>
        <p className="text-xs text-zinc-300 tabular-nums"><AnimatedNumber value={total} durationMs={700} /> items confirmed</p>
      </div>
      <div className="flex items-end gap-2 h-24" role="img" aria-label={`Items confirmed per day this week: ${days.map((d) => `${d.label} ${d.n}`).join(', ')}`}>
        {days.map((d) => (
          <div key={d.label} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(d.n ? 12 : 3, (d.n / max) * 100)}%` }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-t-md"
              style={{ background: d.n ? '#6FBF73' : 'rgba(255,255,255,0.1)' }}
            />
            <span className="text-[10px] text-zinc-400">{d.label}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-zinc-400">Based on your latest 50 scans. Day = the day you scanned the item.</p>
    </div>
  );
};

export const StreakCard: React.FC<{ days: number }> = ({ days }) => (
  <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 flex items-center gap-4">
    <Flame days={days} />
    <div>
      <p className="text-3xl font-semibold text-white tabular-nums"><AnimatedNumber value={days} durationMs={700} /><span className="text-sm text-zinc-400 ml-1">day{days === 1 ? '' : 's'}</span></p>
      <p className="text-xs text-zinc-400">{days > 0 ? 'Sorting streak. Log an item every day to keep it alive.' : 'No streak yet. Log an item today to light it.'}</p>
    </div>
  </div>
);

/** Full-screen celebration when /me reports a higher rank than last time on this device. */
export const RankUp: React.FC<{ from: StationRank | null; to: StationRank; onClose: () => void }> = ({ from, to, onClose }) => {
  useEffect(() => {
    haptic([30, 60, 30, 60, 120]);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`Rank up: ${to}`}
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-sm px-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        {Array.from({ length: 14 }, (_, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 h-1 w-24 origin-left rounded-full bg-gradient-to-r from-[#6FBF73] to-transparent"
            style={{ rotate: `${(i / 14) * 360}deg` }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: [0, 2.6, 2.2], opacity: [0, 1, 0.5] }}
            transition={{ duration: 1.1, delay: 0.1 + i * 0.02 }}
          />
        ))}
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -6 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          className="relative text-center space-y-3 rounded-3xl border border-[#6FBF73]/50 bg-[#0B0D10] px-8 py-9 shadow-[0_0_80px_rgba(111,191,115,0.35)]"
        >
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#6FBF73]">[ RANK UP ]</p>
          <p className="text-sm text-zinc-400">{from ?? 'ROOKIE'} →</p>
          <p className="text-4xl font-semibold tracking-tight text-white">{to}</p>
          <p className="text-xs text-zinc-400">{RANK_RULE[to]}</p>
          <button type="button" onClick={onClose} className="rc-mag min-h-[44px] mt-2 px-6 rounded-xl bg-white text-black text-sm font-medium cursor-pointer">Keep sorting</button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export function rankIndex(r: StationRank) {
  return RANK_ORDER.indexOf(r);
}
export { FlameIcon };
