import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  Leaf,
  Recycle,
  RotateCcw,
  ScanLine,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META } from '../data/mockData';
import { ScanHistoryRecord, WasteCategory } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { ScannerOrb } from './ScannerOrb';

interface ImpactScreenProps {
  history: ScanHistoryRecord[];
  onStartScan: () => void;
  onRestoreDemoHistory: () => void;
  onClearHistory: () => void;
}

export const ImpactScreen: React.FC<ImpactScreenProps> = ({
  history,
  onStartScan,
  onRestoreDemoHistory,
  onClearHistory,
}) => {
  const [focusedCategory, setFocusedCategory] = useState<WasteCategory | null>(
    null
  );

  const metrics = useMemo(() => {
    const organicItems = history.filter((i) => i.category === 'ORGANIC');
    const recyclableItems = history.filter((i) => i.category === 'RECYCLABLE');
    const nonRecyclableItems = history.filter(
      (i) => i.category === 'NON-RECYCLABLE'
    );

    const organicCount = organicItems.length;
    const recyclableCount = recyclableItems.length;
    const nonRecyclableCount = nonRecyclableItems.length;
    const totalItems = history.length;
    const divertedCount = organicCount + recyclableCount;
    const diversionRate =
      totalItems > 0 ? Math.round((divertedCount / totalItems) * 1000) / 10 : 0;

    const organicKg = Number(
      organicItems.reduce((acc, i) => acc + i.weightKg, 0).toFixed(2)
    );
    const recyclableKg = Number(
      recyclableItems.reduce((acc, i) => acc + i.weightKg, 0).toFixed(2)
    );
    const nonRecyclableKg = Number(
      nonRecyclableItems.reduce((acc, i) => acc + i.weightKg, 0).toFixed(2)
    );
    const totalWeightKg = Number(
      (organicKg + recyclableKg + nonRecyclableKg).toFixed(2)
    );
    const co2AvoidedKg = Number(
      history.reduce((acc, i) => acc + i.co2SavedKg, 0).toFixed(2)
    );

    const recyclingSharePct =
      totalItems > 0 ? Math.round((recyclableCount / totalItems) * 1000) / 10 : 0;
    const organicSharePct =
      totalItems > 0 ? Math.round((organicCount / totalItems) * 1000) / 10 : 0;
    const residualSharePct =
      totalItems > 0
        ? Math.round((nonRecyclableCount / totalItems) * 1000) / 10
        : 0;

    const sessionCount = history.filter((h) => h.isSessionRecord).length;

    return {
      totalItems,
      organicCount,
      recyclableCount,
      nonRecyclableCount,
      divertedCount,
      diversionRate,
      organicKg,
      recyclableKg,
      nonRecyclableKg,
      totalWeightKg,
      co2AvoidedKg,
      recyclingSharePct,
      organicSharePct,
      residualSharePct,
      sessionCount,
    };
  }, [history]);

  const donutRadius = 70;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const segments = useMemo(() => {
    const entries: { category: WasteCategory; count: number; kg: number }[] = [
      { category: 'ORGANIC', count: metrics.organicCount, kg: metrics.organicKg },
      {
        category: 'RECYCLABLE',
        count: metrics.recyclableCount,
        kg: metrics.recyclableKg,
      },
      {
        category: 'NON-RECYCLABLE',
        count: metrics.nonRecyclableCount,
        kg: metrics.nonRecyclableKg,
      },
    ];

    let cumulativeLength = 0;
    return entries.map((entry) => {
      const pct =
        metrics.totalItems > 0 ? (entry.count / metrics.totalItems) * 100 : 0;
      const strokeLength = (pct / 100) * donutCircumference;
      const dashOffset = -cumulativeLength;
      cumulativeLength += strokeLength;

      return {
        ...entry,
        pct: Math.round(pct * 10) / 10,
        strokeLength,
        dashOffset,
        color: CATEGORY_META[entry.category].accentHex,
      };
    });
  }, [metrics, donutCircumference]);

  const focusedSegment = focusedCategory
    ? segments.find((s) => s.category === focusedCategory) ?? null
    : null;

  return (
    <section aria-labelledby="impact-centre-heading" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
            <span className="text-emerald-400 font-medium">Impact Centre</span>
            <span aria-hidden="true">·</span>
            <span>Computed directly from local demonstration &amp; session scans</span>
          </div>
          <h1
            id="impact-centre-heading"
            className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE] [text-wrap:balance]"
          >
            Material diversion &amp; environmental impact
          </h1>
        </div>

        {/* Toggle Empty State / Restore Demo Records for easy prototype inspection */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {history.length > 0 ? (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#9CB3A6] hover:text-[#F4F3EE] transition-colors whitespace-nowrap"
            >
              Preview Empty State
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestoreDemoHistory}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/22 border border-emerald-400/30 text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Demo Records
            </button>
          )}
        </div>
      </div>

      {/* Elegant Empty State when no scans exist */}
      {history.length === 0 ? (
        <div className="surface-panel rounded-3xl p-8 sm:p-14 text-center flex flex-col items-center justify-center gap-5">
          <ScannerOrb mode="idle" size="lg" />
          <div className="space-y-2 max-w-md">
            <h2 className="font-display text-2xl font-medium text-[#F4F3EE]">
              No sorted items recorded yet
            </h2>
            <p className="text-sm text-[#9CB3A6] leading-relaxed">
              Your Impact Centre calculates diversion rate, stream composition, and
              illustrative CO₂e estimates directly from confirmed scans—nothing is
              fabricated when history is empty.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartScan}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] text-sm font-semibold inline-flex items-center gap-2"
            >
              <ScanLine className="w-4 h-4" />
              Log First Item in Smart Scan
            </button>
            <button
              type="button"
              onClick={onRestoreDemoHistory}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-sm font-medium text-[#F4F3EE] inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Load Demonstration Dataset
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Top 4 KPI Counters (with smooth counting entrance animations) */}
          <div className="surface-panel rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-white/[0.07] overflow-hidden">
            <div className="p-4 sm:p-6 space-y-1.5">
              <p className="text-xs text-[#9CB3A6]">Total Sorted Items</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4F3EE]">
                <AnimatedNumber value={metrics.totalItems} durationMs={720} />
              </p>
              <p className="text-xs text-[#7D9387]">
                {metrics.sessionCount > 0
                  ? `${metrics.sessionCount} from this session · Demo dataset`
                  : 'Local demonstration records'}
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-1.5">
              <p className="text-xs text-[#9CB3A6]">Diversion Rate</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-emerald-400">
                <AnimatedNumber
                  value={metrics.diversionRate}
                  decimals={1}
                  suffix="%"
                  durationMs={800}
                />
              </p>
              <p className="text-xs text-[#7D9387]">
                <AnimatedNumber value={metrics.divertedCount} durationMs={740} /> of{' '}
                <AnimatedNumber value={metrics.totalItems} durationMs={740} /> diverted
                from landfill
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-1.5">
              <p className="text-xs text-[#9CB3A6]">Recorded Mass (Est.)</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-sky-400">
                <AnimatedNumber
                  value={metrics.totalWeightKg}
                  decimals={2}
                  durationMs={840}
                />{' '}
                <span className="text-base font-normal text-[#9CB3A6]">kg</span>
              </p>
              <p className="text-xs text-[#7D9387]">
                Combined organic &amp; dry sample weight
              </p>
            </div>

            <div className="p-4 sm:p-6 space-y-1.5">
              <p className="text-xs text-[#9CB3A6]">CO₂e Estimate*</p>
              <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4F3EE]">
                <AnimatedNumber
                  value={metrics.co2AvoidedKg}
                  decimals={2}
                  durationMs={880}
                />{' '}
                <span className="text-base font-normal text-[#9CB3A6]">kg</span>
              </p>
              <p className="text-xs text-amber-300/90">
                Illustrative estimate — see disclaimer
              </p>
            </div>
          </div>

          {/* Main Storytelling Grid: Category Donut Chart + Stream Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left (5 cols): Interactive Donut Chart */}
            <div className="lg:col-span-5 surface-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
                    Category Distribution
                  </h2>
                  <p className="text-xs text-[#9CB3A6] mt-0.5">
                    Select any slice or stream to isolate its share
                  </p>
                </div>
                {focusedCategory && (
                  <button
                    type="button"
                    onClick={() => setFocusedCategory(null)}
                    className="text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center py-2">
                <div className="relative w-48 h-48 sm:w-52 sm:h-52">
                  <svg
                    viewBox="0 0 180 180"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label={`Category distribution donut chart: ${metrics.organicCount} organic, ${metrics.recyclableCount} recyclable, ${metrics.nonRecyclableCount} non-recyclable`}
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={donutRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.06)"
                      strokeWidth="18"
                    />
                    {segments.map((seg) => {
                      const isDimmed =
                        focusedCategory !== null &&
                        focusedCategory !== seg.category;
                      const gap = Math.max(0, seg.strokeLength - 3.5);
                      return (
                        <circle
                          key={seg.category}
                          cx="90"
                          cy="90"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={
                            focusedCategory === seg.category ? 21 : 18
                          }
                          strokeDasharray={`${gap} ${donutCircumference}`}
                          strokeDashoffset={seg.dashOffset}
                          strokeLinecap="butt"
                          onClick={() =>
                            setFocusedCategory((prev) =>
                              prev === seg.category ? null : seg.category
                            )
                          }
                          className="cursor-pointer transition-all duration-300"
                          style={{ opacity: isDimmed ? 0.22 : 1 }}
                        />
                      );
                    })}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                    <span className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4F3EE]">
                      <AnimatedNumber
                        value={
                          focusedSegment
                            ? focusedSegment.pct
                            : Math.round(metrics.diversionRate)
                        }
                        decimals={focusedSegment ? 1 : 0}
                        suffix="%"
                        durationMs={740}
                      />
                    </span>
                    <span className="text-xs text-[#9CB3A6] mt-1">
                      {focusedSegment
                        ? CATEGORY_META[focusedSegment.category].shortName
                        : 'Diverted'}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7D9387] mt-0.5">
                      {focusedSegment ? (
                        <>
                          <AnimatedNumber
                            value={focusedSegment.count}
                            durationMs={640}
                          />{' '}
                          items
                        </>
                      ) : (
                        <>
                          <AnimatedNumber
                            value={metrics.divertedCount}
                            durationMs={680}
                          />{' '}
                          of{' '}
                          <AnimatedNumber
                            value={metrics.totalItems}
                            durationMs={680}
                          />
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Interactive Breakdown List */}
              <div className="divide-y divide-white/[0.06] border-t border-white/[0.07]">
                {segments.map((seg) => {
                  const meta = CATEGORY_META[seg.category];
                  const isSelected = focusedCategory === seg.category;
                  const Icon =
                    seg.category === 'ORGANIC'
                      ? Leaf
                      : seg.category === 'RECYCLABLE'
                        ? Recycle
                        : Trash2;

                  return (
                    <button
                      key={seg.category}
                      type="button"
                      onClick={() =>
                        setFocusedCategory((prev) =>
                          prev === seg.category ? null : seg.category
                        )
                      }
                      className={`w-full py-3.5 text-left transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                        isSelected ? 'bg-white/[0.04] px-2.5 -mx-2.5' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${meta.textClass}`} />
                          <span className="text-sm font-medium text-[#F4F3EE] truncate">
                            {meta.shortName}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 font-mono-tabular text-xs shrink-0">
                          <span className="text-[#F4F3EE] font-semibold">
                            <AnimatedNumber value={seg.count} durationMs={720} /> items
                          </span>
                          <span className="text-[#9CB3A6] w-12 text-right">
                            <AnimatedNumber
                              value={seg.pct}
                              decimals={1}
                              suffix="%"
                              durationMs={720}
                            />
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${meta.barClass}`}
                          style={{ width: `${seg.pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right (7 cols): Stream-by-Stream Impact Storytelling + CO2 Disclaimer */}
            <div className="lg:col-span-7 surface-panel rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
                  Stream Contribution &amp; Recovery Insights
                </h2>
                <p className="text-xs text-[#9CB3A6]">
                  Honest breakdown of recorded demonstration items without invented
                  multi-week historical trend lines
                </p>
              </div>

              {/* 3 Dedicated Stream Sections separated by hairlines */}
              <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
                {/* Organic Recovery */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 max-w-md">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                      <Leaf className="w-4 h-4" />
                      <span>Organic Waste Recovery</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#D9E2DC] leading-relaxed">
                      Wet biomass diverted toward aerobic composting or society OWC units
                      rather than methane-producing landfill layers.
                    </p>
                  </div>
                  <div className="sm:text-right font-mono-tabular shrink-0">
                    <p className="text-xl font-semibold text-emerald-400">
                      <AnimatedNumber
                        value={metrics.organicSharePct}
                        decimals={1}
                        suffix="%"
                        durationMs={760}
                      />
                    </p>
                    <p className="text-xs text-[#9CB3A6]">
                      <AnimatedNumber value={metrics.organicCount} durationMs={700} />{' '}
                      items ·{' '}
                      <AnimatedNumber
                        value={metrics.organicKg}
                        decimals={2}
                        suffix=" kg"
                        durationMs={760}
                      />
                    </p>
                  </div>
                </div>

                {/* Recycling Contribution */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 max-w-md">
                    <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
                      <Recycle className="w-4 h-4" />
                      <span>Recycling Contribution</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#D9E2DC] leading-relaxed">
                      Clean dry polymers, aluminum, glass, and corrugated board routed for
                      mechanical material recovery and secondary feedstock reuse.
                    </p>
                  </div>
                  <div className="sm:text-right font-mono-tabular shrink-0">
                    <p className="text-xl font-semibold text-sky-400">
                      <AnimatedNumber
                        value={metrics.recyclingSharePct}
                        decimals={1}
                        suffix="%"
                        durationMs={780}
                      />
                    </p>
                    <p className="text-xs text-[#9CB3A6]">
                      <AnimatedNumber
                        value={metrics.recyclableCount}
                        durationMs={700}
                      />{' '}
                      items ·{' '}
                      <AnimatedNumber
                        value={metrics.recyclableKg}
                        decimals={2}
                        suffix=" kg"
                        durationMs={780}
                      />
                    </p>
                  </div>
                </div>

                {/* Non-Recyclable Insights */}
                <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 max-w-md">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Non-Recyclable Waste Insights</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#D9E2DC] leading-relaxed">
                      Multi-layer foil wrappers and PE-lined cups isolated from dry bins to
                      prevent load contamination—prime candidates for reusable swaps.
                    </p>
                  </div>
                  <div className="sm:text-right font-mono-tabular shrink-0">
                    <p className="text-xl font-semibold text-amber-400">
                      <AnimatedNumber
                        value={metrics.residualSharePct}
                        decimals={1}
                        suffix="%"
                        durationMs={800}
                      />
                    </p>
                    <p className="text-xs text-[#9CB3A6]">
                      <AnimatedNumber
                        value={metrics.nonRecyclableCount}
                        durationMs={700}
                      />{' '}
                      items ·{' '}
                      <AnimatedNumber
                        value={metrics.nonRecyclableKg}
                        decimals={2}
                        suffix=" kg"
                        durationMs={800}
                      />
                    </p>
                  </div>
                </div>
              </div>

              {/* Historical Trend Honesty + CO2 Estimate Disclaimer */}
              <div className="space-y-3">
                <div className="rounded-xl bg-[#080D0B] border border-white/[0.08] px-4 py-3.5 flex items-start gap-3">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5 text-xs text-[#9CB3A6] leading-relaxed">
                    <p>
                      <span className="text-[#F4F3EE] font-semibold">
                        CO₂e Estimate Disclaimer:{' '}
                      </span>
                      The displayed CO₂e avoidance estimate (
                      <span className="font-mono-tabular text-[#F4F3EE]">
                        {metrics.co2AvoidedKg.toFixed(2)} kg CO₂e
                      </span>
                      ) is an illustrative demonstration figure calculated from typical
                      per-item sample weights and generalized recovery emission factors. It
                      does not represent verified lifecycle accounting or certified offsets.
                    </p>
                    <p className="text-[#7D9387]">
                      Historical daily/weekly trend graphs are intentionally excluded until
                      real multi-day scan timestamps are recorded in a production database.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
