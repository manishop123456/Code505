import React, { Component, Suspense, lazy, useState } from 'react';
import { motion } from 'motion/react';
import { WasteStreamCategory } from '../types';

const Orb3D = lazy(() => import('./Orb3D'));

function canRender3D(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (new URLSearchParams(window.location.search).has('no3d')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** If the 3D chunk cannot load (offline) or WebGL fails, the CSS orb is shown instead. */
class OrbBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export type OrbState = 'idle' | 'analyzing' | 'resolved' | 'unsure';

interface ScannerOrbProps {
  state: OrbState;
  category?: WasteStreamCategory;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_MAP = {
  sm: 56,
  md: 96,
  lg: 132,
};

function getOrbPalette(state: OrbState, category?: WasteStreamCategory) {
  if (state === 'unsure') {
    return {
      core: '#9CA3AF',
      mid: '#71717A',
      glow: 'rgba(156, 163, 175, 0.32)',
      ring: 'rgba(212, 212, 216, 0.45)',
    };
  }
  if (state === 'analyzing') {
    return {
      core: '#6FBF73',
      mid: '#4FA8D8',
      glow: 'rgba(111, 191, 115, 0.36)',
      ring: 'rgba(111, 191, 115, 0.55)',
    };
  }
  if (state === 'resolved') {
    if (category === 'RECYCLABLE') {
      return {
        core: '#4FA8D8',
        mid: '#2E7DA8',
        glow: 'rgba(79, 168, 216, 0.34)',
        ring: 'rgba(79, 168, 216, 0.5)',
      };
    }
    if (category === 'NON-RECYCLABLE') {
      return {
        core: '#D97757',
        mid: '#A85237',
        glow: 'rgba(217, 119, 87, 0.34)',
        ring: 'rgba(217, 119, 87, 0.5)',
      };
    }
    return {
      core: '#6FBF73',
      mid: '#3F8E45',
      glow: 'rgba(111, 191, 115, 0.34)',
      ring: 'rgba(111, 191, 115, 0.5)',
    };
  }
  return {
    core: '#8FA895',
    mid: '#3F5246',
    glow: 'rgba(143, 168, 149, 0.18)',
    ring: 'rgba(255, 255, 255, 0.22)',
  };
}

export const ScannerOrb: React.FC<ScannerOrbProps> = ({
  state,
  category,
  size = 'md',
  label,
}) => {
  const px = SIZE_MAP[size];
  const palette = getOrbPalette(state, category);
  const isUnsure = state === 'unsure';
  const isAnalyzing = state === 'analyzing';
  // Small orbs stay CSS: one WebGL context per tiny badge is not worth it.
  const [use3D, setUse3D] = useState(() => size !== 'sm' && canRender3D());

  const cssOrb = (
        <motion.div
          className="relative rounded-full overflow-hidden flex items-center justify-center"
          style={{
            width: Math.round(px * 0.62),
            height: Math.round(px * 0.62),
            background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${palette.core} 38%, ${palette.mid} 85%, #090b0d 100%)`,
            boxShadow: `0 0 ${Math.round(px * 0.35)}px ${palette.glow}`,
          }}
          animate={
            isAnalyzing
              ? { scale: [0.92, 1.08, 0.92], rotate: [0, 180, 360] }
              : isUnsure
                ? { scale: [0.92, 1.06, 0.92], opacity: [0.72, 1, 0.72] }
                : { scale: [0.98, 1.02, 0.98] }
          }
          transition={{
            duration: isAnalyzing ? 1.5 : isUnsure ? 1.7 : 3.4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          {/* Specular lens highlight */}
          <div
            className="absolute top-[14%] left-[18%] rounded-full bg-white/55 blur-[2px]"
            style={{
              width: Math.round(px * 0.2),
              height: Math.round(px * 0.12),
            }}
          />
        </motion.div>
  );

  return (
    <div
      className="inline-flex flex-col items-center justify-center gap-2.5 select-none"
      aria-label={label || `Scanner orb status: ${state}`}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: px, height: px }}
      >
        {/* Expanding ambient pulse wave (grey when unsure, active green/cyan when analyzing) */}
        <motion.div
          className="absolute inset-0 rounded-full"
          style={{
            border: `1.5px solid ${palette.ring}`,
            boxShadow: `0 0 28px ${palette.glow}`,
          }}
          animate={
            isAnalyzing
              ? { scale: [0.85, 1.28, 0.85], opacity: [0.2, 0.85, 0.2] }
              : isUnsure
                ? { scale: [0.88, 1.24, 0.88], opacity: [0.25, 0.8, 0.25] }
                : { scale: [0.96, 1.06, 0.96], opacity: [0.25, 0.45, 0.25] }
          }
          transition={{
            duration: isAnalyzing ? 1.35 : isUnsure ? 1.7 : 3.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        {/* Second staggered pulse ring for unsure / analyzing states */}
        {(isAnalyzing || isUnsure) && (
          <motion.div
            className="absolute inset-2 rounded-full"
            style={{ border: `1px dashed ${palette.ring}` }}
            animate={
              isAnalyzing
                ? { rotate: 360, scale: [0.94, 1.08, 0.94] }
                : { scale: [0.92, 1.15, 0.92], opacity: [0.55, 0.15, 0.55] }
            }
            transition={{
              duration: isAnalyzing ? 2.8 : 1.7,
              delay: isUnsure ? 0.35 : 0,
              repeat: Infinity,
              ease: isAnalyzing ? 'linear' : 'easeInOut',
            }}
          />
        )}

        {/* Luminous orb sphere: 3D when available, CSS otherwise */}
        {use3D ? (
          <OrbBoundary fallback={cssOrb}>
            <Suspense fallback={cssOrb}>
              <div className="absolute inset-0">
                <Orb3D state={state} core={palette.core} onFail={() => setUse3D(false)} />
              </div>
            </Suspense>
          </OrbBoundary>
        ) : (
          cssOrb
        )}
      </div>

      {label && (
        <span
          className={`text-[11px] font-medium tracking-[0.14em] uppercase ${
            isUnsure ? 'text-zinc-400' : 'text-zinc-200'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
};
