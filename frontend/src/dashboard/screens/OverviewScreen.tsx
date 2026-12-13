import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  Cpu,
  Flame,
  MessageSquare,
  Shield,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { DoomsdayClock } from '../components/DoomsdayClock';
import { SortingChamberCard } from '../v2/Cards';
import { Achievements, DailyChallenge, StreakCard, WeeklySummary } from '../v2/Gamify';
import { CATEGORY_THEME } from '../components/categoryStyles';
import {
  DashboardSection,
  HistoryItem,
  UserStationProfile,
  WasteStreamCategory,
} from '../types';

interface OverviewScreenProps {
  profile: UserStationProfile | null;
  history: HistoryItem[];
  isLoading: boolean;
  onNavigate: (section: DashboardSection) => void;
  onInspectHistoryItem: (item: HistoryItem) => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

function isSameLocalDay(isoString: string, refDate: Date): boolean {
  const d = new Date(isoString);
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  profile,
  history,
  isLoading,
  onNavigate,
  onInspectHistoryItem,
}) => {
  const [focusedStream, setFocusedStream] = useState<WasteStreamCategory | null>(
    null
  );

  // Sort history newest first so "Your last 3 scans" is always exact
  const sortedHistory = useMemo(
    () =>
      [...history].sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    [history]
  );

  const confirmedHistory = useMemo(
    () => sortedHistory.filter((h) => h.confirmed_disposal),
    [sortedHistory]
  );

  const isSpecialCare = (h: HistoryItem) =>
    Boolean(h.is_special_care) || h.stream === 'SPECIAL CARE';

  const ordinaryConfirmed = useMemo(
    () => confirmedHistory.filter((h) => !isSpecialCare(h)),
    [confirmedHistory]
  );

  const itemsSortedToday = useMemo(() => {
    const today = new Date();
    return confirmedHistory.filter((h) => isSameLocalDay(h.timestamp, today))
      .length;
  }, [confirmedHistory]);

  const totalConfirmedDisposals =
    profile?.items_logged ?? confirmedHistory.length;

  const organicDisposed =
    profile?.organic_count ??
    ordinaryConfirmed.filter((h) => h.category === 'ORGANIC').length;
  const recyclableDisposed =
    profile?.recyclable_count ??
    ordinaryConfirmed.filter((h) => h.category === 'RECYCLABLE').length;
  const nonRecyclableDisposed =
    profile?.non_recyclable_count ??
    ordinaryConfirmed.filter((h) => h.category === 'NON-RECYCLABLE').length;
  const specialCareHandled =
    profile?.special_care_count ??
    confirmedHistory.filter(isSpecialCare).length;

  const ordinaryDisposedTotal =
    organicDisposed + recyclableDisposed + nonRecyclableDisposed;

  const diversionRate =
    profile?.diversion_rate ??
    (ordinaryDisposedTotal > 0
      ? (organicDisposed + recyclableDisposed) / ordinaryDisposedTotal
      : 0);

  const co2EstimateKg = profile?.co2_saved_estimate_kg ?? 0;

  const rawRank = profile?.rank ?? 'ROOKIE';
  const rankLabel =
    rawRank === 'GUARDIAN'
      ? 'Guardian'
      : rawRank === 'OPERATIVE'
        ? 'Operative'
        : 'Rookie';
  const streakDays = profile?.streak_days ?? 0;

  const donutRadius = 60;
  const donutCirc = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    const entries: { category: WasteStreamCategory; count: number }[] = [
      { category: 'ORGANIC', count: organicDisposed },
      { category: 'RECYCLABLE', count: recyclableDisposed },
      { category: 'NON-RECYCLABLE', count: nonRecyclableDisposed },
    ];
    let offset = 0;
    return entries.map((entry) => {
      const pct =
        ordinaryDisposedTotal > 0
          ? (entry.count / ordinaryDisposedTotal) * 100
          : 0;
      const len = (pct / 100) * donutCirc;
      const dashOffset = -offset;
      offset += len;
      return {
        ...entry,
        pct: Number(pct.toFixed(1)),
        len,
        dashOffset,
        theme: CATEGORY_THEME[entry.category],
      };
    });
  }, [
    organicDisposed,
    recyclableDisposed,
    nonRecyclableDisposed,
    ordinaryDisposedTotal,
    donutCirc,
  ]);

  const focusedData = focusedStream
    ? donutSegments.find((s) => s.category === focusedStream) ?? null
    : null;

  const lastThreeScans = sortedHistory.slice(0, 3);

  return (
    <div className="space-y-7">
      <SortingChamberCard history={history} loading={isLoading} />

      {/* HERO ACTION ROW: Big "Scan an item" Button + Mini Doomsday Clock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Big Scan CTA Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="lg:col-span-7 rounded-2xl border border-white/12 bg-gradient-to-br from-[#101417] via-[#0B0D10] to-[#080A0C] p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
              <span>RECHAKRA AI</span>
              <span aria-hidden="true">·</span>
              <span>CODE505 · DOOMSDAY PROTOCOL</span>
            </div>
            <h1
              className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-[1.12]"
              style={{ letterSpacing: '-0.03em' }}
            >
              Sort one item. Push midnight back.
            </h1>
            <p className="text-sm text-zinc-400 max-w-xl leading-relaxed">
              Photograph an item or try a sample photo. ReChakra classifies
              it, checks Mumbai disposal guidance, and asks up to 2 quick
              questions whenever a material is uncertain.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="rc-mag flex-1 sm:flex-initial min-h-[54px] px-7 py-3.5 rounded-xl bg-white text-black text-base font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2.5 shadow-[0_0_32px_rgba(111,191,115,0.18)] cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              Scan an item
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="min-h-[54px] px-5 py-3.5 rounded-xl liquid-glass border border-white/15 text-white text-sm font-medium hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[#6FBF73]" />
              Ask Assistant
            </button>
          </div>
        </motion.section>

        {/* Mini Doomsday Clock */}
        <div className="lg:col-span-5">
          <DoomsdayClock
            variant="mini"
            diversionRate={diversionRate}
            totalClassified={totalConfirmedDisposals}
            onOpenImpact={() => onNavigate('reports')}
          />
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Daily progress">
        <DailyChallenge history={history} onScan={() => onNavigate('scan')} />
        <StreakCard days={profile?.streak_days ?? 0} />
        <WeeklySummary history={history} />
      </section>

      {/* CORE HOME METRICS: Items sorted today, Diversion rate, CO2 estimate, Rank & Streak */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl border border-white/10 bg-[#0B0D10] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.04, ease: EASE_OUT }}
            className="rounded-xl border border-[#6FBF73]/25 bg-[#0B0D10] p-4 sm:p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-300">
                Items sorted today
              </p>
              <CheckCircle2 className="w-4 h-4 text-[#6FBF73] shrink-0" />
            </div>
            <p className="text-3xl font-semibold text-white tabular-nums tracking-tight">
              <AnimatedNumber value={itemsSortedToday} durationMs={850} />
            </p>
            <p className="text-[11px] text-zinc-400 tabular-nums">
              {totalConfirmedDisposals} confirmed all-time
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: EASE_OUT }}
            className="rounded-xl border border-white/10 bg-[#0B0D10] p-4 sm:p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-300">
                Your diversion rate
              </p>
              <TrendingUp className="w-4 h-4 text-[#6FBF73] shrink-0" />
            </div>
            <p className="text-3xl font-semibold text-[#6FBF73] tabular-nums tracking-tight">
              <AnimatedNumber
                value={Number((diversionRate * 100).toFixed(1))}
                decimals={1}
                suffix="%"
                durationMs={950}
              />
            </p>
            <p className="text-[11px] text-zinc-400 tabular-nums">
              {organicDisposed + recyclableDisposed} of {ordinaryDisposedTotal}{' '}
              ordinary logs diverted
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12, ease: EASE_OUT }}
            className="rounded-xl border border-white/10 bg-[#0B0D10] p-4 sm:p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-300">
                CO₂ saved (estimate)
              </p>
              <BarChart3 className="w-4 h-4 text-[#4FA8D8] shrink-0" />
            </div>
            <p className="text-3xl font-semibold text-white tabular-nums tracking-tight">
              <AnimatedNumber
                value={co2EstimateKg}
                decimals={2}
                suffix=" kg"
                durationMs={950}
              />
            </p>
            <p className="text-[11px] text-zinc-400">
              CO₂ SAVED — ESTIMATE.
            </p>
          </motion.div>

          <motion.button
            type="button"
            onClick={() => onNavigate('account')}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.16, ease: EASE_OUT }}
            className="rounded-xl border border-white/10 bg-[#0B0D10] hover:bg-[#0F1216] p-4 sm:p-5 flex flex-col justify-between gap-2 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-300">
                Rank & streak
              </p>
              <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                {rankLabel}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 inline-flex items-center gap-1.5 tabular-nums">
              <Shield className="w-3 h-3 text-[#6FBF73]" />
              {streakDays}-day active streak
            </p>
          </motion.button>
        </section>
      )}

      {/* YOUR LAST 3 SCANS + COMPACT DISPOSAL MIX */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Your Last 3 Scans */}
        <section className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
                RECENT ACTIVITY
              </p>
              <h2 className="text-lg font-medium text-white mt-0.5">
                Your last 3 scans
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              View all history
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lastThreeScans.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-white/15 rounded-xl">
              <p className="text-sm text-zinc-400">
                No items scanned yet. Try a sample photo or snap one.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="px-4 py-2 rounded-lg bg-white text-black text-xs font-medium cursor-pointer"
              >
                Scan an item
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {lastThreeScans.map((item) => {
                const theme = CATEGORY_THEME[item.category];
                const special = isSpecialCare(item);
                return (
                  <button
                    key={item.scan_id}
                    type="button"
                    onClick={() => onInspectHistoryItem(item)}
                    className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.item_name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl border border-white/10 bg-white/[0.04] flex items-center justify-center shrink-0">
                          <ShieldAlert className="w-4 h-4 text-amber-300" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {item.item_name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400 mt-0.5">
                          <span
                            className={
                              special ? 'text-amber-300' : theme.textClass
                            }
                          >
                            {special ? 'Special Care' : theme.short}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.confirmed_disposal
                                ? 'text-[#6FBF73]'
                                : 'text-zinc-400'
                            }
                          >
                            {item.confirmed_disposal
                              ? 'Confirmed & logged'
                              : 'Analysed only'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-medium text-white">
                        {item.confidence !== null ? `${item.confidence}%` : '—'}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {new Date(item.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Compact Confirmed Disposal Mix */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: EASE_OUT }}
          className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
                STREAM BREAKDOWN
              </p>
              <h2 className="text-lg font-medium text-white mt-0.5">
                Confirmed Disposal Mix
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              Impact
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative w-36 h-36 shrink-0">
              <svg
                viewBox="0 0 160 160"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Confirmed disposal category distribution donut chart"
              >
                <circle
                  cx="80"
                  cy="80"
                  r={donutRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="14"
                />
                {donutSegments.map((seg) => {
                  const dimmed =
                    focusedStream !== null && focusedStream !== seg.category;
                  return (
                    <motion.circle
                      key={seg.category}
                      cx="80"
                      cy="80"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.theme.hex}
                      strokeWidth={focusedStream === seg.category ? 18 : 14}
                      strokeDasharray={`${seg.len} ${donutCirc}`}
                      strokeDashoffset={seg.dashOffset}
                      strokeLinecap="butt"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: dimmed ? 0.28 : 1 }}
                      transition={{ duration: 0.45, ease: EASE_OUT }}
                      onMouseEnter={() => setFocusedStream(seg.category)}
                      onMouseLeave={() => setFocusedStream(null)}
                      onClick={() =>
                        setFocusedStream((prev) =>
                          prev === seg.category ? null : seg.category
                        )
                      }
                      className="cursor-pointer transition-all"
                    />
                  );
                })}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none tabular-nums">
                <span className="text-xl font-semibold text-white">
                  {focusedData ? (
                    `${focusedData.pct}%`
                  ) : (
                    <AnimatedNumber
                      value={Number((diversionRate * 100).toFixed(0))}
                      suffix="%"
                      durationMs={850}
                    />
                  )}
                </span>
                <span className="text-[10px] text-zinc-400 mt-0.5">
                  {focusedData ? focusedData.theme.short : 'Diverted'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2">
              {donutSegments.map((seg) => {
                const isFocused = focusedStream === seg.category;
                return (
                  <button
                    key={seg.category}
                    type="button"
                    onMouseEnter={() => setFocusedStream(seg.category)}
                    onMouseLeave={() => setFocusedStream(null)}
                    onClick={() =>
                      setFocusedStream((prev) =>
                        prev === seg.category ? null : seg.category
                      )
                    }
                    className={`w-full px-3 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isFocused
                        ? `${seg.theme.borderClass} bg-white/[0.06]`
                        : 'border-white/10 bg-black/35 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.theme.hex }}
                      />
                      <span className="text-xs font-medium text-white truncate">
                        {seg.theme.short}
                      </span>
                    </div>
                    <div className="text-right tabular-nums shrink-0 text-xs">
                      <span className="text-white font-semibold">{seg.count}</span>
                      <span className="text-zinc-400 ml-1.5">{seg.pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400 tabular-nums">
            <span>Special-care isolated separately</span>
            <span className="text-amber-300 font-medium">
              {specialCareHandled} {specialCareHandled === 1 ? 'item' : 'items'}
            </span>
          </div>
        </motion.section>
      </div>

      {/* QUICK ACCESS ROW */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className="p-4 rounded-xl border border-white/10 bg-[#0B0D10] hover:bg-[#0F1216] transition-colors text-left flex items-center justify-between gap-3 cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">Disposal Guide</p>
              <p className="text-xs text-zinc-400 truncate">
                29 Mumbai sorting rules
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="p-4 rounded-xl border border-white/10 bg-[#0B0D10] hover:bg-[#0F1216] transition-colors text-left flex items-center justify-between gap-3 cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#6FBF73] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">Impact & Clock</p>
              <p className="text-xs text-zinc-400 truncate">
                Me vs Everyone breakdown
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('model')}
          className="p-4 rounded-xl border border-white/10 bg-[#0B0D10] hover:bg-[#0F1216] transition-colors text-left flex items-center justify-between gap-3 cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Cpu className="w-4 h-4 text-[#4FA8D8] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">About & Model Card</p>
              <p className="text-xs text-zinc-400 truncate">
                Model card · Limitations · Team
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0" />
        </button>
      </section>
    </div>
  );
};
