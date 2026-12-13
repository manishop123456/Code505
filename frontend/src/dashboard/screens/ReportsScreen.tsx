import React, { useMemo, useState } from 'react';
import { Download, Image as ImageIcon, Printer, ShieldAlert, User, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { GlobalStatisticsResponse } from '../../api/types';
import { AnimatedNumber } from '../../components/AnimatedNumber';
import { DoomsdayClock } from '../components/DoomsdayClock';
import { CATEGORY_THEME } from '../components/categoryStyles';
import { downloadImpactCard, shareImpactCard } from '../utils/impactCard';
import { ClockCard } from '../v2/Cards';
import { Achievements, StreakCard } from '../v2/Gamify';
import { HistoryItem, UserStationProfile, WasteStreamCategory } from '../types';

interface ReportsScreenProps {
  profile: UserStationProfile | null;
  globalStats: GlobalStatisticsResponse | null;
  history: HistoryItem[];
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  profile,
  globalStats,
  history,
}) => {
  const [viewScope, setViewScope] = useState<'ME' | 'EVERYONE'>('ME');
  const cardData = {
    diversionRate: profile?.diversion_rate ?? 0,
    itemsLogged: profile?.items_logged ?? 0,
    rank: profile?.rank ?? 'ROOKIE',
    streakDays: profile?.streak_days ?? 0,
    co2Kg: profile?.co2_saved_estimate_kg ?? 0,
    organic: profile?.organic_count,
    recyclable: profile?.recyclable_count,
    nonRecyclable: profile?.non_recyclable_count,
  };
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | WasteStreamCategory>(
    'ALL'
  );
  const [periodView, setPeriodView] = useState<'DAILY' | 'WEEKLY'>('DAILY');
  const [focusedDonut, setFocusedDonut] = useState<WasteStreamCategory | null>(
    null
  );

  const isSpecialCare = (h: HistoryItem) =>
    Boolean(h.is_special_care) || h.stream === 'SPECIAL CARE';

  const filteredHistory = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? history
        : history.filter((item) => item.category === categoryFilter),
    [history, categoryFilter]
  );

  const stats = useMemo(() => {
    const totalScans = filteredHistory.length;
    const confirmed = filteredHistory.filter((h) => h.confirmed_disposal);
    const confirmedDisposals = confirmed.length;

    // Special-care waste is isolated separately so it is never counted as ordinary landfill waste
    const specialCare = confirmed.filter(isSpecialCare).length;
    const ordinaryConfirmed = confirmed.filter((h) => !isSpecialCare(h));

    const organic = ordinaryConfirmed.filter((h) => h.category === 'ORGANIC').length;
    const recyclable = ordinaryConfirmed.filter(
      (h) => h.category === 'RECYCLABLE'
    ).length;
    const nonRecyclable = ordinaryConfirmed.filter(
      (h) => h.category === 'NON-RECYCLABLE'
    ).length;

    const ordinaryTotal = organic + recyclable + nonRecyclable;
    const diversionRate =
      ordinaryTotal > 0 ? (organic + recyclable) / ordinaryTotal : 0;

    const confidenceValues = filteredHistory
      .map((h) => h.confidence)
      .filter((v): v is number => typeof v === 'number');

    const confBuckets =
      confidenceValues.length > 0
        ? [
            {
              label: 'High (90–100%)',
              count: confidenceValues.filter((c) => c >= 90).length,
            },
            {
              label: 'Moderate (75–89%)',
              count: confidenceValues.filter((c) => c >= 75 && c < 90).length,
            },
            {
              label: 'Clarification (<75%)',
              count: confidenceValues.filter((c) => c < 75).length,
            },
          ]
        : null;

    // Build honest Daily or Weekly bars strictly from confirmed disposal timestamps
    const bucketsMap = new Map<string, { scans: number; disposals: number }>();
    filteredHistory.forEach((item) => {
      const d = new Date(item.timestamp);
      const label =
        periodView === 'DAILY'
          ? d.toLocaleDateString([], { month: 'short', day: 'numeric' })
          : `Week of ${new Date(
              d.getFullYear(),
              d.getMonth(),
              d.getDate() - d.getDay()
            ).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
      const existing = bucketsMap.get(label) || { scans: 0, disposals: 0 };
      existing.scans += 1;
      if (item.confirmed_disposal) existing.disposals += 1;
      bucketsMap.set(label, existing);
    });
    const activityBars = Array.from(bucketsMap.entries())
      .map(([label, counts]) => ({ label, ...counts }))
      .reverse();

    return {
      totalScans,
      confirmedDisposals,
      organic,
      recyclable,
      nonRecyclable,
      ordinaryTotal,
      specialCare,
      diversionRate,
      confidenceValues,
      confBuckets,
      activityBars,
    };
  }, [filteredHistory, periodView]);

  // Active metrics switch cleanly between "Me" (personal filtered records) and "Everyone" (global community totals)
  const displayStats = useMemo(() => {
    if (viewScope === 'EVERYONE' && globalStats) {
      const ordinaryTotal =
        globalStats.organic_count +
        globalStats.recyclable_count +
        globalStats.non_recyclable_count;
      return {
        totalScans: globalStats.total_scans,
        confirmedDisposals: globalStats.confirmed_disposals,
        organic: globalStats.organic_count,
        recyclable: globalStats.recyclable_count,
        nonRecyclable: globalStats.non_recyclable_count,
        ordinaryTotal,
        specialCare: globalStats.special_care_count,
        diversionRate: globalStats.diversion_rate,
        co2EstimateKg: globalStats.co2_saved_estimate_kg,
        itemsTeachingModel: globalStats.feedback_count,
      };
    }
    const organic = profile?.organic_count ?? 0;
    const recyclable = profile?.recyclable_count ?? 0;
    const nonRecyclable = profile?.non_recyclable_count ?? 0;
    return {
      totalScans: stats.totalScans,
      confirmedDisposals: profile?.items_logged ?? 0,
      organic,
      recyclable,
      nonRecyclable,
      ordinaryTotal: organic + recyclable + nonRecyclable,
      specialCare: profile?.special_care_count ?? 0,
      diversionRate: profile?.diversion_rate ?? 0,
      co2EstimateKg: profile?.co2_saved_estimate_kg ?? 0,
      itemsTeachingModel: profile?.feedback_count ?? 0,
    };
  }, [viewScope, globalStats, stats, profile]);

  // SVG Donut Geometry (strictly confirmed ordinary disposal counts)
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    const entries: { category: WasteStreamCategory; count: number }[] = [
      { category: 'ORGANIC', count: displayStats.organic },
      { category: 'RECYCLABLE', count: displayStats.recyclable },
      { category: 'NON-RECYCLABLE', count: displayStats.nonRecyclable },
    ];
    let offset = 0;
    return entries.map((entry) => {
      const pct =
        displayStats.ordinaryTotal > 0
          ? (entry.count / displayStats.ordinaryTotal) * 100
          : 0;
      const len = (pct / 100) * circ;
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
  }, [displayStats, circ]);

  const handleExportCsv = () => {
    const headers = [
      'scan_id',
      'timestamp',
      'item_name',
      'category',
      'confidence_pct',
      'clarified',
      'confirmed_disposal',
      'special_care',
    ];
    const escapeCsv = (val: unknown) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredHistory.map((item) =>
      [
        item.scan_id,
        item.timestamp,
        item.item_name,
        item.category,
        item.confidence ?? '',
        item.clarified,
        item.confirmed_disposal,
        isSpecialCare(item),
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rechakra-impact-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxActivity = Math.max(1, ...stats.activityBars.map((b) => b.scans));

  return (
    <div className="space-y-8">
      {/* Header, Me / Everyone Toggle & Export */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div className="space-y-1.5">
          <p className="text-xs text-[#8FA895]">
            IMPACT · {viewScope === 'ME' ? 'PERSONAL DIVERSION' : 'COMMUNITY TOTALS'}
          </p>
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
            style={{ letterSpacing: '-0.03em' }}
          >
            Circular Impact
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">
            {viewScope === 'ME'
              ? 'Your Doomsday Clock buffer, category breakdown, estimated CO₂ savings, and items teaching the model.'
              : 'Combined diversion impact, category counts, estimated CO₂ savings, and corrections teaching the model across all ReChakra users.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          {/* Me / Everyone Toggle */}
          <div
            role="group"
            aria-label="Impact scope"
            className="inline-flex items-center p-1 rounded-xl border border-white/15 bg-[#0B0D10]"
          >
            <button
              type="button"
              onClick={() => setViewScope('ME')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewScope === 'ME'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Me
            </button>
            <button
              type="button"
              onClick={() => setViewScope('EVERYONE')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewScope === 'EVERYONE'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Everyone
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredHistory.length === 0}
            className="px-4 py-2.5 rounded-xl bg-white text-black text-xs sm:text-sm font-medium hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void shareImpactCard(cardData)}
            className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-white text-xs sm:text-sm font-medium hover:bg-white/10 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <ImageIcon className="w-4 h-4" />
            Share my impact
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-white text-xs sm:text-sm font-medium hover:bg-white/10 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      <ClockCard
        minutesToMidnight={2 + 13 * Math.max(0, Math.min(1, displayStats.diversionRate))}
        color={displayStats.diversionRate >= 0.65 ? '#6FBF73' : displayStats.diversionRate >= 0.35 ? '#4FA8D8' : '#D97757'}
      />

      {/* BIG DOOMSDAY CLOCK */}
      <DoomsdayClock
        variant="full"
        scopeLabel={viewScope === 'ME' ? 'Personal Buffer' : 'Everyone Combined'}
        diversionRate={displayStats.diversionRate}
        totalClassified={displayStats.confirmedDisposals}
      />

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 print:hidden">
        <StreakCard days={profile?.streak_days ?? 0} />
        <Achievements profile={profile} history={history} />
      </section>

      {/* Category & Period Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'ORGANIC', 'RECYCLABLE', 'NON-RECYCLABLE'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-black border-white'
                    : 'border-white/10 bg-[#0B0D10] text-zinc-400 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : CATEGORY_THEME[cat].short}
              </button>
            )
          )}
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-white/10 bg-[#0B0D10]">
          {(['DAILY', 'WEEKLY'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPeriodView(mode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                periodView === mode
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {mode === 'DAILY' ? 'Daily View' : 'Weekly View'}
            </button>
          ))}
        </div>
      </div>

      {/* Core Impact Metrics (Switches Live Between Me & Everyone) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-4">
          <p className="text-xs text-[#6FBF73]">Diversion Rate</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber
              value={Number((displayStats.diversionRate * 100).toFixed(1))}
              decimals={1}
              suffix="%"
            />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Organic + Recyclable</p>
        </div>

        <div className="rounded-xl border border-[#6FBF73]/25 bg-[#0B0D10] p-4">
          <p className="text-xs text-[#6FBF73]">Organic</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber value={displayStats.organic} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Confirmed wet stream</p>
        </div>

        <div className="rounded-xl border border-[#4FA8D8]/25 bg-[#0B0D10] p-4">
          <p className="text-xs text-[#4FA8D8]">Recyclable</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber value={displayStats.recyclable} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Confirmed dry recovery</p>
        </div>

        <div className="rounded-xl border border-[#D97757]/25 bg-[#0B0D10] p-4">
          <p className="text-xs text-[#D97757]">Non-Recyclable</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber value={displayStats.nonRecyclable} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Ordinary residual only</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0B0D10] p-4">
          <p className="text-xs text-zinc-400">CO₂ SAVED — ESTIMATE.</p>
          <p className="text-2xl font-semibold text-[#6FBF73] mt-1">
            <AnimatedNumber
              value={displayStats.co2EstimateKg}
              decimals={2}
              suffix=" kg"
            />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Estimate only, not metered</p>
        </div>

        <div className="rounded-xl border border-amber-400/25 bg-[#0B0D10] p-4">
          <p className="text-xs text-amber-300">Special-Care Count</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber value={displayStats.specialCare} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Isolated from landfill</p>
        </div>

        <div className="rounded-xl border border-[#4FA8D8]/30 bg-[#0B0D10] p-4">
          <p className="text-xs text-[#4FA8D8]">Items Teaching the Model</p>
          <p className="text-2xl font-semibold text-white mt-1">
            <AnimatedNumber value={displayStats.itemsTeachingModel} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">User corrections logged</p>
        </div>

        <div className="rounded-xl border border-[#6FBF73]/30 bg-[#0B0D10] p-4">
          <p className="text-xs text-white">Confirmed Disposals</p>
          <p className="text-2xl font-semibold text-[#6FBF73] mt-1">
            <AnimatedNumber value={displayStats.confirmedDisposals} />
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            {displayStats.totalScans.toLocaleString()} total scans
          </p>
        </div>
      </div>

      {/* Special-Care Separation Notice */}
      <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-amber-200">
              Special-Care Waste Is Reported Separately
            </p>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Batteries, small e-waste, expired medicines, and mercury bulbs (
              {displayStats.specialCare} confirmed item
              {displayStats.specialCare === 1 ? '' : 's'}) are isolated in their own
              Special-Care count rather than counted as ordinary non-recyclable landfill
              waste.
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-amber-300 whitespace-nowrap shrink-0">
          CO₂ SAVED — ESTIMATE.
        </span>
      </div>

      {/* Donut Chart + Disposal Activity Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Waste Distribution & Category Comparison */}
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-6">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              WASTE DISTRIBUTION & CATEGORY COMPARISON
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Confirmed Disposal Breakdown
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-44 h-44 shrink-0">
              <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => (
                  <motion.circle
                    key={seg.category}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={seg.theme.hex}
                    strokeWidth={focusedDonut === seg.category ? 20 : 16}
                    strokeDasharray={`${seg.len} ${circ}`}
                    strokeDashoffset={seg.dashOffset}
                    animate={{
                      opacity:
                        focusedDonut && focusedDonut !== seg.category ? 0.25 : 1,
                    }}
                    onMouseEnter={() => setFocusedDonut(seg.category)}
                    onMouseLeave={() => setFocusedDonut(null)}
                    className="cursor-pointer transition-all"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none tabular-nums">
                <span className="text-2xl font-semibold text-white">
                  {displayStats.ordinaryTotal.toLocaleString()}
                </span>
                <span className="text-[11px] text-zinc-400">disposed</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {donutSegments.map((seg) => (
                <div
                  key={seg.category}
                  onMouseEnter={() => setFocusedDonut(seg.category)}
                  onMouseLeave={() => setFocusedDonut(null)}
                  className="space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className={seg.theme.textClass}>{seg.theme.label}</span>
                    <span className="text-zinc-300">
                      {seg.count.toLocaleString()} ({seg.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: seg.theme.hex }}
                      initial={{ width: 0 }}
                      animate={{ width: `${seg.pct}%` }}
                      transition={{ duration: 0.6 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recycling Diversion Visual */}
          <div className="pt-4 border-t border-white/10 space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">
                Diverted vs. Ordinary Residual
              </span>
              <span className="text-[#6FBF73] font-semibold">
                {(displayStats.diversionRate * 100).toFixed(1)}% diverted
              </span>
            </div>
            <div className="h-3 rounded-full bg-[#D97757]/55 overflow-hidden flex">
              <motion.div
                className="h-full bg-[#6FBF73]"
                initial={{ width: 0 }}
                animate={{
                  width: `${
                    displayStats.ordinaryTotal > 0
                      ? (displayStats.organic / displayStats.ordinaryTotal) * 100
                      : 0
                  }%`,
                }}
                transition={{ duration: 0.65 }}
              />
              <motion.div
                className="h-full bg-[#4FA8D8]"
                initial={{ width: 0 }}
                animate={{
                  width: `${
                    displayStats.ordinaryTotal > 0
                      ? (displayStats.recyclable / displayStats.ordinaryTotal) * 100
                      : 0
                  }%`,
                }}
                transition={{ duration: 0.65 }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
              <span>Organic: {displayStats.organic.toLocaleString()}</span>
              <span>Recyclable: {displayStats.recyclable.toLocaleString()}</span>
              <span>
                Ordinary Non-Recyclable:{' '}
                {displayStats.nonRecyclable.toLocaleString()}
              </span>
            </div>
          </div>
        </section>

        {/* Disposal Activity Summary + Confidence Distribution */}
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
                {periodView === 'DAILY' ? 'DAILY ACTIVITY' : 'WEEKLY ACTIVITY'}
              </p>
              <h2 className="text-lg font-medium text-white mt-0.5">
                Scanned vs. Confirmed Disposal Volume
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-white/25" />
                Scanned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#6FBF73]" />
                Confirmed
              </span>
            </div>
          </div>

          {stats.activityBars.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 items-end h-36 pt-4">
              {stats.activityBars.slice(-5).map((bar) => {
                const scanPct = Math.max(16, (bar.scans / maxActivity) * 100);
                const dispPct =
                  bar.disposals > 0
                    ? Math.max(14, (bar.disposals / maxActivity) * 100)
                    : 0;
                return (
                  <div
                    key={bar.label}
                    className="flex flex-col items-center justify-end h-full gap-2"
                  >
                    <span className="text-[11px] font-medium text-white tabular-nums">
                      {bar.disposals}/{bar.scans}
                    </span>
                    <div className="w-full max-w-[48px] h-full flex items-end justify-center gap-1">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${scanPct}%` }}
                        transition={{ duration: 0.55 }}
                        className="w-4 rounded-t-md bg-white/25"
                      />
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${dispPct}%` }}
                        transition={{ duration: 0.55 }}
                        className="w-4 rounded-t-md bg-[#6FBF73]"
                      />
                    </div>
                    <span className="text-[10px] text-zinc-400 truncate max-w-full">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-32 rounded-xl border border-dashed border-white/15 flex items-center justify-center text-xs text-zinc-400">
              No records fall inside this filter window.
            </div>
          )}

          {/* Confidence Distribution */}
          {stats.confBuckets && (
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <p className="text-xs text-zinc-400">
                Model Confidence Distribution ({stats.confidenceValues.length}{' '}
                analysed photos)
              </p>
              {stats.confBuckets.map((bucket) => {
                const pct =
                  stats.confidenceValues.length > 0
                    ? (bucket.count / stats.confidenceValues.length) * 100
                    : 0;
                return (
                  <div key={bucket.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-zinc-200">{bucket.label}</span>
                      <span className="text-zinc-400">
                        {bucket.count} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#4FA8D8] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recorded Disposal Activity Ledger */}
      <section className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              RECORDED ACTIVITY LEDGER
            </p>
            <h2 className="text-lg font-medium text-white mt-0.5">
              Analysed Items & Confirmed Disposals
            </h2>
          </div>
          <span className="text-xs text-amber-300">
            CO₂ SAVED — ESTIMATE. Never a metered carbon audit.
          </span>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6">
            No records match this category filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Item</th>
                  <th className="py-2.5 pr-4 font-medium">Stream / Category</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Confidence</th>
                  <th className="py-2.5 pr-4 font-medium">Record Status</th>
                  <th className="py-2.5 font-medium text-right">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 tabular-nums">
                {filteredHistory.slice(0, 15).map((row) => {
                  const special = isSpecialCare(row);
                  return (
                    <tr key={row.scan_id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 text-white font-medium">
                        {row.item_name}
                      </td>
                      <td
                        className={`py-2.5 pr-4 ${
                          special
                            ? 'text-amber-300'
                            : CATEGORY_THEME[row.category].textClass
                        }`}
                      >
                        {special ? 'SPECIAL CARE' : row.category}
                      </td>
                      <td className="py-2.5 pr-4 text-right text-zinc-300">
                        {row.confidence !== null ? `${row.confidence}%` : '—'}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={
                            row.confirmed_disposal
                              ? 'text-[#6FBF73] font-medium'
                              : 'text-zinc-400'
                          }
                        >
                          {row.confirmed_disposal
                            ? 'Confirmed Disposal'
                            : 'Analysed Only'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-zinc-400">
                        {new Date(row.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
