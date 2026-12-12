import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { getGlobalStatistics } from '../api/client';
import type { GlobalStatisticsResponse } from '../api/types';
import { AnimatedNumber } from './AnimatedNumber';
import { CircularEconomyVisualizer } from './CircularEconomyVisualizer';

interface ShowcaseProps {
  onOpenDashboard: (section: 'scan' | 'assistant' | 'guide' | 'model') => void;
}

const CIRCULAR_LOOP = [
  {
    index: '01',
    title: 'Identify',
    summary:
      'Optical material recognition across household biomass, clean dry recyclables, and multi-layer composites with explicit confidence transparency.',
  },
  {
    index: '02',
    title: 'Separate',
    summary:
      'Actionable preparation checklists aligned with Mumbai source-segregation rules—preventing wet-to-dry contamination before collection.',
  },
  {
    index: '03',
    title: 'Recover',
    summary:
      'High-purity streams reach dry recovery centres and housing-society Organic Waste Converters without load rejection.',
  },
  {
    index: '04',
    title: 'Reuse',
    summary:
      'Clean aluminum, PET, kraft board, glass, and composted organics re-enter production cycles instead of landfill layers.',
  },
  {
    index: '05',
    title: 'Repeat',
    summary:
      'Continuous scan history, honest impact metrics, and AI advisory close the loop on everyday material decisions.',
  },
];

const SHOWCASE_PRESET_IDS = [
  'organic-coffee',
  'recyclable-pet-alu',
  'nonrecyclable-cup',
  'ambiguous-pouch',
];

const REVEAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const ProjectScrollShowcase: React.FC<ShowcaseProps> = ({ onOpenDashboard }) => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  const storyRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: storyProgress } = useScroll({
    target: storyRef,
    offset: ['start end', 'end start'],
  });
  const storyLineScale = useTransform(storyProgress, [0.1, 0.8], [0, 1]);

  const [stats, setStats] = useState<GlobalStatisticsResponse | null>(null);
  const [statsError, setStatsError] = useState(false);
  useEffect(() => {
    let alive = true;
    getGlobalStatistics()
      .then((s) => alive && setStats(s))
      .catch(() => alive && setStatsError(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="relative bg-black text-white">
      {/* Subtle top scroll progress bar */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] bg-white/75 origin-left z-50 pointer-events-none"
        style={{ scaleX }}
      />

      {/* ============================================================
          CHAPTER 01 — STORY: RECHAKRA AI & THE CIRCULAR JOURNEY
         ============================================================ */}
      <section
        id="story"
        ref={storyRef}
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-16">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: REVEAL_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end"
          >
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-300 tracking-wide">
                <span>01 · Story</span>
                <span aria-hidden="true">/</span>
                <span>ReChakra AI · Problem Code505</span>
                <span aria-hidden="true">/</span>
                <span>Team Doctor Doom (TEAM11)</span>
              </div>
              <h2
                className="text-3xl md:text-5xl lg:text-6xl font-normal text-white leading-[1.06]"
                style={{ letterSpacing: '-0.04em' }}
              >
                Turning Waste Into Tomorrow.
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p className="text-base md:text-lg text-gray-300 font-light leading-relaxed">
                ReChakra AI is our environmental intelligence prototype for the
                TRIGON 2.0 Hackathon—combining optical material sensing, Mumbai
                source-segregation guidance, and transparent diversion analytics.
              </p>
            </div>
          </motion.div>

          {/* Interactive 5-Stage Circular Economy Visualizer + Scroll Progress */}
          <div className="space-y-8">
            <div className="relative h-px w-full bg-white/15 overflow-hidden">
              <motion.div
                className="absolute inset-y-0 left-0 right-0 bg-white origin-left"
                style={{ scaleX: storyLineScale }}
              />
            </div>

            <CircularEconomyVisualizer />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {CIRCULAR_LOOP.map((stage, idx) => (
                <motion.div
                  key={stage.index}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.08,
                    ease: REVEAL_EASE,
                  }}
                  className="liquid-glass border border-white/20 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between text-xs text-gray-300 tabular-nums">
                    <span>{stage.index}</span>
                    {idx < CIRCULAR_LOOP.length - 1 && (
                      <ArrowRight className="w-3.5 h-3.5 text-white/40 hidden lg:block" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-medium tracking-tight text-white">
                      {stage.title}
                    </h3>
                    <p className="text-sm text-gray-300 font-light leading-relaxed">
                      {stage.summary}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          LIVE NUMBERS + ENTRY POINTS (all from the real backend)
         ============================================================ */}
      <section
        id="live"
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="space-y-3 max-w-2xl">
            <div className="text-xs text-gray-300">02 · Live from the backend</div>
            <h2
              className="text-3xl md:text-5xl font-normal text-white leading-[1.08]"
              style={{ letterSpacing: '-0.04em' }}
            >
              Real scans, real disposals, no demo data.
            </h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Scans', value: stats?.total_scans },
              { label: 'Disposals logged', value: stats?.confirmed_disposals },
              {
                label: 'Diversion rate (%)',
                value: stats ? Math.round(stats.diversion_rate * 1000) / 10 : undefined,
              },
              { label: 'Corrections received', value: stats?.feedback_count },
            ].map((s) => (
              <div
                key={s.label}
                className="liquid-glass border border-white/20 rounded-xl p-5 space-y-2"
              >
                <div className="text-xs text-gray-300">{s.label}</div>
                <div className="text-3xl font-medium tabular-nums text-white">
                  {typeof s.value === 'number' ? <AnimatedNumber value={s.value} /> : '—'}
                </div>
              </div>
            ))}
          </div>
          {statsError && (
            <p className="text-sm text-gray-300">
              Backend is offline, so live numbers are unavailable. Start it with
              scripts/start_backend.ps1.
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {(
              [
                ['scan', 'Scan an item'],
                ['assistant', 'Ask the assistant'],
                ['guide', 'Mumbai sorting guide'],
                ['model', 'Model card'],
              ] as const
            ).map(([section, label]) => (
              <button
                key={section}
                type="button"
                onClick={() => onOpenDashboard(section)}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm text-white hover:bg-white/10 transition-colors"
              >
                {label}
                <ArrowRight className="w-4 h-4" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="px-6 md:px-12 lg:px-16 py-12 border-t border-white/15">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-gray-300">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-white font-semibold">VEX</span>
            <span aria-hidden="true">·</span>
            <span>ReChakra AI (Code505)</span>
            <span aria-hidden="true">·</span>
            <span>Team Doctor Doom – TEAM11 · TRIGON 2.0</span>
          </div>
          <a
            href="#top"
            className="text-white hover:text-gray-300 transition-colors whitespace-nowrap"
          >
            Back to top
          </a>
        </div>
      </footer>
    </div>
  );
};
