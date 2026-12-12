import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  Leaf,
  MessageSquareText,
  Recycle,
  RefreshCw,
  ScanLine,
  Target,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META } from '../data/mockData';
import { ScanHistoryRecord, ScreenId, UserPreferences } from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { ScannerOrb } from './ScannerOrb';

interface OverviewScreenProps {
  history: ScanHistoryRecord[];
  preferences: UserPreferences;
  onNavigate: (screen: ScreenId) => void;
  onInspectHistoryItem: (record: ScanHistoryRecord) => void;
}

const CIRCULAR_STAGES = [
  {
    step: '01',
    title: 'Identify',
    caption: 'Optical material sensing',
    detail:
      'Capture a photo in Smart Scan Studio to analyze polymer, biomass, fiber, or multi-layer surface cues with transparent confidence scoring.',
  },
  {
    step: '02',
    title: 'Separate',
    caption: 'Zero-contamination prep',
    detail:
      'Follow tailored cleaning and separation checklists aligned with Mumbai source-segregation practices before items enter collection.',
  },
  {
    step: '03',
    title: 'Recover',
    caption: 'High-purity streams',
    detail:
      'Clean dry recyclables reach Material Recovery Facilities intact, while wet biomass feeds society composters or biomethanation.',
  },
  {
    step: '04',
    title: 'Reuse',
    caption: 'Secondary feedstock',
    detail:
      'Remelted aluminum, repulped kraft fiber, and stabilized organic compost re-enter supply chains in place of virgin extraction.',
  },
  {
    step: '05',
    title: 'Repeat',
    caption: 'Measurable habit loop',
    detail:
      'Track diversion rates, close low-confidence packaging gaps via AI guidance, and steadily shrink residual landfill output.',
  },
];

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  history,
  preferences,
  onNavigate,
  onInspectHistoryItem,
}) => {
  const [selectedStage, setSelectedStage] = useState(0);

  const stats = useMemo(() => {
    const organic = history.filter((h) => h.category === 'ORGANIC').length;
    const recyclable = history.filter((h) => h.category === 'RECYCLABLE').length;
    const nonRecyclable = history.filter(
      (h) => h.category === 'NON-RECYCLABLE'
    ).length;
    const total = history.length;
    const diverted = organic + recyclable;
    const diversionRate =
      total > 0 ? Math.round((diverted / total) * 1000) / 10 : 0;
    const totalWeightKg = Number(
      history.reduce((sum, item) => sum + item.weightKg, 0).toFixed(2)
    );
    const co2SavedKg = Number(
      history.reduce((sum, item) => sum + item.co2SavedKg, 0).toFixed(2)
    );
    const sessionCount = history.filter((h) => h.isSessionRecord).length;

    return {
      total,
      organic,
      recyclable,
      nonRecyclable,
      diverted,
      diversionRate,
      totalWeightKg,
      co2SavedKg,
      sessionCount,
    };
  }, [history]);

  const goalProgressPct = Math.min(
    100,
    Math.round((stats.total / Math.max(1, preferences.weeklyGoalItems)) * 100)
  );

  return (
    <section aria-labelledby="overview-heading" className="space-y-8">
      {/* Editorial Welcome Hero + Primary Smart Scan Action */}
      <div className="surface-panel rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 rounded-full blur-3xl opacity-35"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle, rgba(16,185,129,0.42) 0%, rgba(14,165,233,0.16) 55%, rgba(6,9,8,0) 75%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
              <span className="text-emerald-400 font-medium">ReChakra AI</span>
              <span aria-hidden="true">·</span>
              <span>Turning Waste Into Tomorrow</span>
              <span aria-hidden="true">·</span>
              <span>Demonstration dataset active</span>
            </div>

            <h1
              id="overview-heading"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-medium tracking-tight text-[#F4F3EE] leading-[1.12] [text-wrap:balance]"
            >
              Environmental intelligence for high-purity waste sorting
            </h1>

            <p className="text-sm sm:text-base text-[#A8BCB0] max-w-2xl leading-relaxed">
              Classify household materials with transparent confidence feedback, prepare
              streams cleanly using Mumbai guidance, and monitor your circular diversion
              performance—all in one unified workspace.
            </p>

            {/* Primary Smart Scan CTA + Quick Actions */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#04120B] text-sm font-semibold inline-flex items-center gap-2.5 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <ScanLine className="w-4 h-4" />
                <span>Launch Smart Scan Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('guide')}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-sm font-medium text-[#F4F3EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
              >
                <BookOpen className="w-4 h-4 text-emerald-400" />
                <span>Sorting Guide</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-sm font-medium text-[#F4F3EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                <MessageSquareText className="w-4 h-4 text-sky-400" />
                <span>Ask AI Assistant</span>
              </button>
            </div>
          </div>

          {/* Focal 3D-inspired Optical Scanner Visual */}
          <div className="lg:col-span-4 flex flex-col items-center lg:items-end justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              aria-label="Open Smart Scan Studio"
              className="group relative rounded-3xl p-5 bg-[#09100D]/80 border border-white/[0.09] hover:border-emerald-400/40 transition-all flex flex-col items-center gap-3 w-full max-w-[260px]"
            >
              <ScannerOrb mode="idle" size="lg" />
              <div className="text-center">
                <p className="text-sm font-semibold text-[#F4F3EE] group-hover:text-emerald-300 transition-colors">
                  Smart Scan Ready
                </p>
                <p className="text-xs text-[#9CB3A6] mt-0.5">
                  Camera · Drag-and-drop · Samples
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Primary KPI Strip (Demonstration Metrics) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CB3A6]">
          <span>Current Demonstration Summary</span>
          <span>
            {stats.sessionCount > 0
              ? `Includes ${stats.sessionCount} item${stats.sessionCount === 1 ? '' : 's'} logged this session · Local demo data`
              : 'All statistics reflect local demonstration records'}
          </span>
        </div>

        <div className="surface-panel rounded-2xl grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 divide-x divide-white/[0.07] overflow-hidden">
          <div className="p-4 sm:p-5 space-y-1">
            <p className="text-xs text-[#9CB3A6]">Total Items Sorted</p>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4F3EE]">
              <AnimatedNumber value={stats.total} durationMs={680} />
            </p>
            <p className="text-[11px] text-[#7D9387]">Demo + session logs</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#9CB3A6]">
              <Leaf className="w-3.5 h-3.5 text-emerald-400" />
              <span>Organic</span>
            </div>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-emerald-400">
              <AnimatedNumber value={stats.organic} durationMs={720} />
            </p>
            <p className="text-[11px] text-[#7D9387]">Wet compost stream</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#9CB3A6]">
              <Recycle className="w-3.5 h-3.5 text-sky-400" />
              <span>Recyclable</span>
            </div>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-sky-400">
              <AnimatedNumber value={stats.recyclable} durationMs={760} />
            </p>
            <p className="text-[11px] text-[#7D9387]">Dry recovery stream</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-[#9CB3A6]">
              <Trash2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Non-Recyclable</span>
            </div>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-amber-400">
              <AnimatedNumber value={stats.nonRecyclable} durationMs={780} />
            </p>
            <p className="text-[11px] text-[#7D9387]">Residual stream</p>
          </div>

          <div className="p-4 sm:p-5 space-y-1 col-span-2 md:col-span-2 lg:col-span-1">
            <p className="text-xs text-[#9CB3A6]">Diversion Rate</p>
            <p className="font-mono-tabular text-2xl sm:text-3xl font-semibold text-[#F4F3EE]">
              <AnimatedNumber
                value={stats.diversionRate}
                decimals={1}
                suffix="%"
                durationMs={820}
              />
            </p>
            <p className="text-[11px] text-[#7D9387]">
              Est. {stats.co2SavedKg.toFixed(2)} kg CO₂e*
            </p>
          </div>
        </div>
      </div>

      {/* Circular Economy Flow Visual: Identify → Separate → Recover → Reuse → Repeat */}
      <div className="surface-panel rounded-2xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs text-emerald-400 font-medium">
              Circular Economy Loop
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#F4F3EE] mt-1">
              Identify → Separate → Recover → Reuse → Repeat
            </h2>
          </div>
          <span className="text-xs text-[#9CB3A6]">
            Select any stage to inspect its role
          </span>
        </div>

        {/* 5-Stage Interactive Stepper */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {CIRCULAR_STAGES.map((stage, idx) => {
            const isSelected = selectedStage === idx;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setSelectedStage(idx)}
                className={`text-left rounded-xl p-4 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                  isSelected
                    ? 'bg-emerald-500/12 border-emerald-400/40'
                    : 'bg-[#090F0C] border-white/[0.07] hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono-tabular text-xs font-semibold ${
                      isSelected ? 'text-emerald-300' : 'text-[#7D9387]'
                    }`}
                  >
                    {stage.step}
                  </span>
                  {idx < CIRCULAR_STAGES.length - 1 ? (
                    <ArrowRight
                      className={`w-3.5 h-3.5 hidden lg:block ${
                        isSelected ? 'text-emerald-300' : 'text-white/20'
                      }`}
                    />
                  ) : (
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        isSelected ? 'text-emerald-300' : 'text-white/25'
                      }`}
                    />
                  )}
                </div>
                <p className="font-display text-base font-semibold text-[#F4F3EE] mt-2.5">
                  {stage.title}
                </p>
                <p className="text-xs text-[#9CB3A6] mt-0.5">{stage.caption}</p>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Narrative */}
        <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#D9E2DC] leading-relaxed max-w-3xl">
            <span className="font-semibold text-emerald-300">
              {CIRCULAR_STAGES[selectedStage].step}. {CIRCULAR_STAGES[selectedStage].title}:{' '}
            </span>
            {CIRCULAR_STAGES[selectedStage].detail}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('impact')}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Open Impact Centre</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Lower Split: Recent Scans + Progress/Time-Series Transparency */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Scans */}
        <div className="lg:col-span-7 surface-panel rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
                Recent Scans
              </h2>
              <p className="text-xs text-[#9CB3A6] mt-0.5">
                Local demonstration records &amp; scans logged during this session
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
            >
              View all ({history.length})
            </button>
          </div>

          {history.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-[#F4F3EE]">
                No scans recorded yet
              </p>
              <p className="text-xs text-[#9CB3A6] max-w-sm mx-auto">
                Log your first sample in Smart Scan Studio to see items populate here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 text-[#04120B] text-xs font-semibold"
              >
                Start First Scan
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {history.slice(0, 4).map((record) => {
                const meta = CATEGORY_META[record.category];
                return (
                  <button
                    key={record.id}
                    type="button"
                    onClick={() => onInspectHistoryItem(record)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-400/70"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={record.imageUrl}
                        alt={record.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-white/[0.08] shrink-0 bg-[#090F0C]"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-[#F4F3EE] truncate">
                          {record.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#9CB3A6]">
                          <span className={`font-medium ${meta.textClass}`}>
                            {meta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {record.confidence}% demo
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{record.status}</span>
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#7D9387] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Sorting Progress, Engagement (Optional) & Honest Time-Series Notice */}
        <div className="lg:col-span-5 space-y-6">
          {/* Sorting Progress & Engagement */}
          {preferences.enableEngagement && (
            <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
                    Sorting Goal &amp; Milestones
                  </h2>
                </div>
                <span className="text-[11px] text-[#7D9387]">
                  Example + session
                </span>
              </div>

              {/* Goal Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-[#D9E2DC]">
                    Personal goal ({preferences.weeklyGoalItems} items)
                  </span>
                  <span className="font-mono-tabular text-emerald-300 font-semibold">
                    {stats.total} / {preferences.weeklyGoalItems} ({goalProgressPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-500"
                    style={{ width: `${goalProgressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#7D9387]">
                  Recorded in this session: <span className="text-[#D9E2DC] font-mono-tabular">{stats.sessionCount}</span> · Example demo baseline:{' '}
                  <span className="font-mono-tabular">{stats.total - stats.sessionCount}</span>
                </p>
              </div>

              {/* Non-intrusive Challenge & Milestones */}
              <div className="pt-4 border-t border-white/[0.07] space-y-3">
                <div className="flex items-start gap-3">
                  <Award className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-[#F4F3EE]">
                      Example Weekly Challenge · Clean Dry Stream
                    </p>
                    <p className="text-xs text-[#9CB3A6] mt-0.5 leading-relaxed">
                      Log 3 rinsed recyclable containers with zero liquid contamination.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-[#F4F3EE]">
                      Learning Milestone · Low-Confidence Awareness
                    </p>
                    <p className="text-xs text-[#9CB3A6] mt-0.5 leading-relaxed">
                      Test the ambiguous kraft pouch in Smart Scan Studio to practice preventing wish-cycling.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Honest Weekly Activity & CO2 Note (No Fabricated Time-Series) */}
          <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-medium text-[#F4F3EE]">
                  Weekly Activity &amp; Data Integrity
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('impact')}
                className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analytics</span>
              </button>
            </div>

            <div className="rounded-xl bg-[#090F0C] border border-white/[0.07] p-4 flex items-start gap-3">
              <Info className="w-4 h-4 text-[#9CB3A6] shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs text-[#9CB3A6] leading-relaxed">
                <p>
                  <span className="text-[#F4F3EE] font-medium">
                    No fabricated weekly trends:{' '}
                  </span>
                  Multi-day historical charts are intentionally omitted in this local
                  prototype because persistent multi-week backend timestamps are not
                  connected.
                </p>
                <p>
                  *Estimated CO₂e avoidance ({stats.co2SavedKg.toFixed(2)} kg CO₂e) is an
                  illustrative demonstration calculation—not a verified carbon audit.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
