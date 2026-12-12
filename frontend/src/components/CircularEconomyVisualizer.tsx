import card from '../data/model_card_data.json';
import React, { useEffect, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { motion } from 'motion/react';

export interface CircularStage {
  index: string;
  title: 'Identify' | 'Separate' | 'Recover' | 'Reuse' | 'Repeat';
  summary: string;
  mechanism: string;
  mumbaiContext: string;
  outcome: string;
}

const CIRCULAR_STAGES: CircularStage[] = [
  {
    index: '01',
    title: 'Identify',
    summary:
      'Optical material recognition across household biomass, clean dry recyclables, and multi-layer composites with explicit confidence transparency.',
    mechanism:
      'MobileNetV3-Large evaluates surface grain, specular reflections, and seam structure—routing uncertain items below threshold to clarification instead of guessing.',
    mumbaiContext:
      'Distinguishes lookalike foil-lined snack pouches and PE-lined cups from clean mono-material paper before disposal.',
    outcome: `Test accuracy ${card.test.accuracy.toFixed(3)}, macro-F1 ${card.test.macro_f1.toFixed(3)} (non-recyclable precision ${card.test_with_clarification.per_class.NON_RECYCLABLE.precision.toFixed(3)} after clarification).`,
  },
  {
    index: '02',
    title: 'Separate',
    summary:
      'Actionable preparation checklists aligned with Mumbai source-segregation rules—preventing wet-to-dry contamination before collection.',
    mechanism:
      'Maps every classification into Wet, Dry, Sanitary, or Special Care steps—prompting quick drain, rinse, and dry actions at the bin.',
    mumbaiContext:
      'Stops damp food residue from ruining dry cardboard and paper bundles before morning housing-society collection.',
    outcome: 'Higher source-level purity across household waste streams.',
  },
  {
    index: '03',
    title: 'Recover',
    summary:
      'High-purity streams reach dry recovery centres and housing-society Organic Waste Converters without load rejection.',
    mechanism:
      'Clean, segregated batches allow material recovery facilities and kabadiwala channels to sort PET, aluminum, glass, and kraft board efficiently.',
    mumbaiContext:
      'Supports on-site OWC composting for wet kitchen organics and dedicated dry recovery logistics across Mumbai.',
    outcome: 'Maximizes recoverable mass diverted away from municipal landfills.',
  },
  {
    index: '04',
    title: 'Reuse',
    summary:
      'Clean aluminum, PET, kraft board, glass, and composted organics re-enter production cycles instead of landfill layers.',
    mechanism:
      'Recovered PET flakes become rPET textile/packaging resin, aluminum remelts at ~95% energy savings, and composted biomass enriches urban soil.',
    mumbaiContext:
      'Turns daily household discards into secondary raw material feedstock and garden-grade compost.',
    outcome: 'Closes the physical resource loop with measurable diversion progress.',
  },
  {
    index: '05',
    title: 'Repeat',
    summary:
      'Continuous scan history, honest impact metrics, and AI advisory close the loop on everyday material decisions.',
    mechanism:
      'Anonymous station tracking logs confirmed disposals, updates the Doomsday Clock diversion metaphor, and feeds user corrections back into model review.',
    mumbaiContext:
      'Reinforces daily segregation streaks across English, Hindi, and Marathi guidance for every member of a household.',
    outcome: 'Sustained behavioural consistency across every disposal cycle.',
  },
];

export const CircularEconomyVisualizer: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % CIRCULAR_STAGES.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  const activeStage = CIRCULAR_STAGES[activeIdx];

  // SVG 5-node orbital coordinates
  const cx = 140;
  const cy = 140;
  const radius = 98;
  const nodes = CIRCULAR_STAGES.map((stage, i) => {
    const angleDeg = -90 + i * 72;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      stage,
      i,
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  });

  const progressRatio = (activeIdx + 1) / CIRCULAR_STAGES.length;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="space-y-6">
      {/* Interactive Stage Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="5-stage circular economy process"
          className="flex flex-wrap items-center gap-2"
        >
          {CIRCULAR_STAGES.map((stage, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <button
                key={stage.index}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => {
                  setAutoPlay(false);
                  setActiveIdx(idx);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-white text-black'
                    : 'liquid-glass border border-white/20 text-white hover:bg-white/10'
                }`}
              >
                <span className="font-mono text-[11px] opacity-70 tabular-nums">
                  {stage.index}
                </span>
                <span>{stage.title}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAutoPlay((v) => !v)}
          className="px-3.5 py-2 rounded-lg border border-white/20 text-xs text-gray-300 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          {autoPlay ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              Pause Cycle
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              Auto-Cycle Loop
            </>
          )}
        </button>
      </div>

      {/* Main Split Visualizer: Orbital Ring Diagram + Active Stage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Orbital SVG Ring */}
        <div className="lg:col-span-5 liquid-glass border border-white/20 rounded-xl p-6 flex flex-col items-center justify-center">
          <svg
            viewBox="0 0 280 280"
            className="w-full max-w-[270px] aspect-square"
            role="img"
            aria-label={`Circular economy loop highlighting stage ${activeStage.index} ${activeStage.title}`}
          >
            {/* Base loop ring */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />

            {/* Animated progress arc around loop */}
            <motion.circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              animate={{ strokeDashoffset: circumference * (1 - progressRatio) }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              style={{
                transformOrigin: `${cx}px ${cy}px`,
                transform: 'rotate(-90deg)',
              }}
            />

            {/* Center label */}
            <text
              x={cx}
              y={cy - 10}
              textAnchor="middle"
              fill="rgba(255,255,255,0.55)"
              fontSize="11"
              className="tabular-nums"
            >
              STAGE {activeStage.index} / 05
            </text>
            <text
              x={cx}
              y={cy + 14}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="20"
              fontWeight="500"
            >
              {activeStage.title}
            </text>

            {/* 5 Interactive Orbital Nodes */}
            {nodes.map(({ stage, i, x, y }) => {
              const isSelected = i === activeIdx;
              const isPassed = i <= activeIdx;
              return (
                <g
                  key={stage.index}
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveIdx(i);
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 19 : 14}
                    fill={isSelected ? '#ffffff' : '#09090b'}
                    stroke={isPassed ? '#ffffff' : 'rgba(255,255,255,0.3)'}
                    strokeWidth={isSelected ? 2 : 1.25}
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fill={isSelected ? '#000000' : '#ffffff'}
                    fontSize="10"
                    fontWeight="600"
                    className="tabular-nums pointer-events-none"
                  >
                    {stage.index}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Active Stage Detail Card */}
        <motion.div
          key={activeStage.index}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 liquid-glass border border-white/20 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-gray-300 tabular-nums">
              <span>CIRCULAR PROCESS · STAGE {activeStage.index} OF 05</span>
              <span>
                Next:{' '}
                {CIRCULAR_STAGES[(activeIdx + 1) % CIRCULAR_STAGES.length].title}
              </span>
            </div>

            <h3
              className="text-2xl sm:text-3xl font-medium text-white"
              style={{ letterSpacing: '-0.03em' }}
            >
              {activeStage.title}
            </h3>

            <p className="text-sm sm:text-base text-gray-300 font-light leading-relaxed">
              {activeStage.summary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/15 text-xs sm:text-sm">
              <div className="space-y-1">
                <p className="text-xs text-gray-400">System Mechanism</p>
                <p className="text-gray-200 leading-relaxed">
                  {activeStage.mechanism}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-gray-400">Mumbai Household Context</p>
                <p className="text-gray-200 leading-relaxed">
                  {activeStage.mumbaiContext}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-white/90">
              <span className="text-gray-400">Outcome: </span>
              {activeStage.outcome}
            </p>

            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setActiveIdx((prev) => (prev + 1) % CIRCULAR_STAGES.length);
              }}
              className="px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-gray-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              Next Stage
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
