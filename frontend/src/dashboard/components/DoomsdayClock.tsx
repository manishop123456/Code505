import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/AnimatedNumber';

interface DoomsdayClockProps {
  /** Diversion rate between 0 and 1 */
  diversionRate: number;
  totalClassified: number;
  variant?: 'full' | 'mini';
  scopeLabel?: string;
  onOpenImpact?: () => void;
}

export const DoomsdayClock: React.FC<DoomsdayClockProps> = ({
  diversionRate,
  totalClassified,
  variant = 'full',
  scopeLabel,
  onOpenImpact,
}) => {
  const clampedRate = Math.max(0, Math.min(1, diversionRate));
  // Pulse once when the diversion rate rises (the clock moved back).
  const prevRate = useRef(clampedRate);
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (clampedRate > prevRate.current + 1e-6) {
      setPulse(true);
      const id = window.setTimeout(() => setPulse(false), 1600);
      prevRate.current = clampedRate;
      return () => window.clearTimeout(id);
    }
    prevRate.current = clampedRate;
  }, [clampedRate]);
  const pulseCls = pulse ? ' ring-2 ring-[#6FBF73]/70 shadow-[0_0_32px_rgba(111,191,115,0.35)]' : '';
  // Formula: minutesToMidnight = 2 + (13 * diversion_rate), range 2–15 minutes
  const minutesToMidnight = 2 + 13 * clampedRate;
  const minutesOnDial = 60 - minutesToMidnight;
  const handAngleDeg = -(minutesToMidnight / 60) * 360;

  const displayWholeMinutes = Math.floor(minutesOnDial);
  const displaySeconds = Math.round((minutesOnDial - displayWholeMinutes) * 60) % 60;
  const formattedClock = `11:${String(displayWholeMinutes).padStart(2, '0')}:${String(
    displaySeconds
  ).padStart(2, '0')}`;

  const safetyProgress = (minutesToMidnight - 2) / 13;
  const accentColor =
    safetyProgress >= 0.65
      ? '#6FBF73'
      : safetyProgress >= 0.35
        ? '#4FA8D8'
        : '#D97757';

  const statusText =
    safetyProgress >= 0.65
      ? 'Strong circular diversion buffer'
      : safetyProgress >= 0.35
        ? 'Steady recovery trajectory'
        : 'Elevated landfill pressure';

  const cx = 140;
  const cy = 140;
  const r = 108;
  const ticks = Array.from({ length: 60 }, (_, i) => i);

  const polarToCartesian = (angleDeg: number, radius: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const arcStart = polarToCartesian(handAngleDeg, r);
  const arcEnd = polarToCartesian(0, r);
  const arcPath = `M ${arcStart.x} ${arcStart.y} A ${r} ${r} 0 0 1 ${arcEnd.x} ${arcEnd.y}`;

  if (variant === 'mini') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        onClick={onOpenImpact}
        role={onOpenImpact ? 'button' : undefined}
        tabIndex={onOpenImpact ? 0 : undefined}
        onKeyDown={
          onOpenImpact
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenImpact();
                }
              }
            : undefined
        }
        className={`rounded-2xl border border-white/10 bg-gradient-to-br from-[#0F1215] to-[#080A0C] p-5 flex flex-col justify-between gap-4 h-full transition-shadow duration-500${pulseCls} ${
          onOpenImpact ? 'cursor-pointer hover:border-white/20 transition-colors' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
            DOOMSDAY CLOCK — VISUAL METAPHOR.
          </p>
          {onOpenImpact && (
            <span className="text-[11px] text-zinc-400">Impact →</span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="w-[104px] h-[104px] shrink-0">
            <svg
              viewBox="0 0 280 280"
              className="w-full h-full"
              role="img"
              aria-label={`Mini Doomsday Clock visual metaphor showing ${minutesToMidnight.toFixed(1)} minutes to midnight`}
            >
              <circle
                cx={cx}
                cy={cy}
                r={130}
                fill="#060809"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="2"
              />
              <path
                d={`M ${polarToCartesian(-90, r).x} ${polarToCartesian(-90, r).y} A ${r} ${r} 0 0 1 ${polarToCartesian(0, r).x} ${polarToCartesian(0, r).y}`}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <motion.path
                d={arcPath}
                fill="none"
                stroke={accentColor}
                strokeWidth="10"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              />
              <line
                x1={cx}
                y1={cy}
                x2={polarToCartesian(-6, 54).x}
                y2={polarToCartesian(-6, 54).y}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <motion.g
                initial={{ rotate: -12 }}
                animate={{ rotate: handAngleDeg }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: `${cx}px ${cy}px` }}
              >
                <line
                  x1={cx}
                  y1={cy + 14}
                  x2={cx}
                  y2={cy - 88}
                  stroke={accentColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </motion.g>
              <circle cx={cx} cy={cy} r="8" fill="#0B0C0E" stroke="#ffffff" strokeWidth="3" />
            </svg>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span
                className="text-3xl font-semibold text-white tracking-tight"
                style={{ letterSpacing: '-0.03em' }}
              >
                <AnimatedNumber
                  value={Number(minutesToMidnight.toFixed(1))}
                  decimals={1}
                  durationMs={900}
                />
              </span>
              <span className="text-xs text-zinc-400">min to midnight</span>
            </div>
            <p className="text-xs font-medium tabular-nums" style={{ color: accentColor }}>
              Dial {formattedClock} · {(clampedRate * 100).toFixed(1)}% diverted
            </p>
            <p className="text-[11px] text-zinc-400">
              Every confirmed organic or recyclable log moves the clock back.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-2xl border border-white/10 bg-gradient-to-b from-[#0E1113] to-[#080A0C] p-6 lg:p-8 flex flex-col justify-between gap-6 h-full transition-shadow duration-500${pulseCls}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
            DOOMSDAY CLOCK — VISUAL METAPHOR.
          </p>
          <h2 className="text-xl md:text-2xl font-medium tracking-tight text-white">
            {scopeLabel ? `${scopeLabel} · Minutes to Midnight` : 'Minutes to Midnight'}
          </h2>
        </div>

        <div className="text-right tabular-nums">
          <p className="text-xs text-zinc-400">Diversion Rate</p>
          <p className="text-lg font-semibold text-[#6FBF73]">
            <AnimatedNumber
              value={Number((clampedRate * 100).toFixed(1))}
              decimals={1}
              suffix="%"
              durationMs={950}
            />
          </p>
        </div>
      </div>

      {/* Main Instrument Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Precision SVG Chronometer */}
        <div className="md:col-span-6 flex items-center justify-center">
          <div className="relative w-full max-w-[270px] aspect-square">
            <svg
              viewBox="0 0 280 280"
              className="w-full h-full"
              role="img"
              aria-label={`Doomsday Clock visual metaphor showing ${minutesToMidnight.toFixed(1)} minutes to midnight`}
            >
              {/* Soft inner ambient glow */}
              <defs>
                <radialGradient id="clockAmbient" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={accentColor} stopOpacity="0.14" />
                  <stop offset="70%" stopColor={accentColor} stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#050607" stopOpacity="0" />
                </radialGradient>
              </defs>

              <circle
                cx={cx}
                cy={cy}
                r={132}
                fill="#060809"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1.25"
              />
              <circle cx={cx} cy={cy} r={126} fill="url(#clockAmbient)" />
              <circle
                cx={cx}
                cy={cy}
                r={118}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />

              {/* 15-minute operating corridor track (11:45 to 12:00) */}
              <path
                d={`M ${polarToCartesian(-90, r).x} ${polarToCartesian(-90, r).y} A ${r} ${r} 0 0 1 ${polarToCartesian(0, r).x} ${polarToCartesian(0, r).y}`}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="6.5"
                strokeLinecap="round"
              />

              {/* Active arc showing current buffer before midnight */}
              <motion.path
                d={arcPath}
                fill="none"
                stroke={accentColor}
                strokeWidth="6.5"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
              />

              {/* 60-minute dial ticks */}
              {ticks.map((i) => {
                const isMajor = i % 5 === 0;
                const isMidnight = i === 0;
                const inWindow = i === 0 || i >= 45;
                const outer = polarToCartesian(i * 6, 124);
                const inner = polarToCartesian(i * 6, isMajor ? 112 : 118);
                return (
                  <line
                    key={i}
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke={
                      isMidnight
                        ? '#ffffff'
                        : inWindow
                          ? 'rgba(255,255,255,0.55)'
                          : 'rgba(255,255,255,0.16)'
                    }
                    strokeWidth={isMidnight ? 2.5 : isMajor ? 1.5 : 0.8}
                  />
                );
              })}

              {/* Cardinal labels */}
              <text
                x={cx}
                y={40}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="600"
                className="tabular-nums"
              >
                12
              </text>
              <text
                x={cx - 94}
                y={cy + 4}
                textAnchor="middle"
                fill="rgba(255,255,255,0.55)"
                fontSize="10"
                className="tabular-nums"
              >
                45
              </text>
              <text
                x={cx + 94}
                y={cy + 4}
                textAnchor="middle"
                fill="rgba(255,255,255,0.26)"
                fontSize="10"
                className="tabular-nums"
              >
                15
              </text>
              <text
                x={cx}
                y={246}
                textAnchor="middle"
                fill="rgba(255,255,255,0.26)"
                fontSize="10"
                className="tabular-nums"
              >
                30
              </text>

              {/* Hour hand near 12 */}
              <line
                x1={cx}
                y1={cy}
                x2={polarToCartesian(-6, 56).x}
                y2={polarToCartesian(-6, 56).y}
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* Animated minute hand */}
              <motion.g
                initial={{ rotate: -12 }}
                animate={{ rotate: handAngleDeg }}
                transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: `${cx}px ${cy}px` }}
              >
                <line
                  x1={cx}
                  y1={cy + 16}
                  x2={cx}
                  y2={cy - 92}
                  stroke={accentColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx={cx} cy={cy - 92} r="3.5" fill={accentColor} />
              </motion.g>

              {/* Center hub */}
              <circle cx={cx} cy={cy} r="6" fill="#0B0C0E" stroke="#ffffff" strokeWidth="2" />
            </svg>
          </div>
        </div>

        {/* Numeric Readout */}
        <div className="md:col-span-6 space-y-5">
          <div>
            <p className="text-xs text-zinc-400">Circular Time Buffer</p>
            <div className="flex items-baseline gap-2.5 mt-1 tabular-nums">
              <span
                className="text-4xl lg:text-5xl font-semibold tracking-tight text-white"
                style={{ letterSpacing: '-0.04em' }}
              >
                <AnimatedNumber
                  value={Number(minutesToMidnight.toFixed(1))}
                  decimals={1}
                  durationMs={1000}
                />
              </span>
              <span className="text-sm text-zinc-400">min to midnight</span>
            </div>
            <p className="text-sm mt-2" style={{ color: accentColor }}>
              {statusText} · Dial {formattedClock}
            </p>
          </div>

          <div className="space-y-2 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between text-xs text-zinc-400 tabular-nums">
              <span>2 min (0% diversion)</span>
              <span>15 min (100% diversion)</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: accentColor }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(4, safetyProgress * 100)}%` }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <p className="text-xs text-zinc-400 tabular-nums pt-1">
              Driven by {totalClassified} confirmed disposals · Scale: 2 to 15 minutes
            </p>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span className="font-medium tracking-wide text-zinc-200">
          DOOMSDAY CLOCK — VISUAL METAPHOR.
        </span>
        <span>Not a scientific environmental prediction</span>
      </div>
    </motion.div>
  );
};
