import React from 'react';
import { WasteCategory } from '../types';

interface ScannerOrbProps {
  mode: 'idle' | 'scanning' | 'result' | 'clarify';
  category?: WasteCategory;
  size?: 'sm' | 'md' | 'lg';
}

const ACCENT_PALETTE: Record<
  'idle' | WasteCategory,
  { core: string; rim: string; glow: string; ring: string }
> = {
  idle: {
    core: 'radial-gradient(circle at 32% 28%, rgba(52, 211, 153, 0.92), rgba(14, 165, 233, 0.55) 48%, rgba(7, 13, 18, 0.95) 86%)',
    rim: 'rgba(52, 211, 153, 0.42)',
    glow: 'rgba(16, 185, 129, 0.22)',
    ring: '#34D399',
  },
  ORGANIC: {
    core: 'radial-gradient(circle at 32% 28%, rgba(110, 231, 183, 0.95), rgba(16, 185, 129, 0.68) 46%, rgba(6, 26, 20, 0.96) 86%)',
    rim: 'rgba(52, 211, 153, 0.55)',
    glow: 'rgba(16, 185, 129, 0.3)',
    ring: '#10B981',
  },
  RECYCLABLE: {
    core: 'radial-gradient(circle at 32% 28%, rgba(125, 211, 252, 0.95), rgba(14, 165, 233, 0.68) 46%, rgba(8, 22, 34, 0.96) 86%)',
    rim: 'rgba(56, 189, 248, 0.55)',
    glow: 'rgba(14, 165, 233, 0.28)',
    ring: '#38BDF8',
  },
  'NON-RECYCLABLE': {
    core: 'radial-gradient(circle at 32% 28%, rgba(252, 211, 77, 0.94), rgba(245, 158, 11, 0.65) 46%, rgba(30, 18, 6, 0.96) 86%)',
    rim: 'rgba(251, 191, 36, 0.5)',
    glow: 'rgba(245, 158, 11, 0.26)',
    ring: '#F59E0B',
  },
};

export const ScannerOrb: React.FC<ScannerOrbProps> = ({
  mode,
  category,
  size = 'md',
}) => {
  const paletteKey: 'idle' | WasteCategory =
    mode === 'clarify'
      ? 'NON-RECYCLABLE'
      : mode === 'result' && category
        ? category
        : 'idle';

  const palette = ACCENT_PALETTE[paletteKey];

  const dimensions =
    size === 'sm'
      ? 'w-14 h-14'
      : size === 'lg'
        ? 'w-32 h-32 sm:w-36 sm:h-36'
        : 'w-20 h-20 sm:w-24 sm:h-24';

  const isScanning = mode === 'scanning';

  return (
    <div
      className={`relative ${dimensions} flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      {/* Controlled volumetric ambient aura */}
      <div
        className="absolute inset-0 rounded-full blur-2xl transition-colors duration-500"
        style={{
          background: palette.glow,
          transform: isScanning ? 'scale(1.18)' : 'scale(1)',
        }}
      />

      {/* Precision SVG orbital gyroscope rings */}
      <svg
        viewBox="0 0 120 120"
        className={`absolute inset-0 w-full h-full ${isScanning ? 'animate-orbit-fast' : 'animate-orbit-slow'}`}
      >
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={palette.ring}
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeDasharray="10 8"
        />
        <path
          d="M 60 6 A 54 54 0 0 1 114 60"
          fill="none"
          stroke={palette.ring}
          strokeOpacity="0.78"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Counter-rotating inner telemetry ring */}
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-1.5 w-[calc(100%-12px)] h-[calc(100%-12px)] animate-orbit-reverse"
      >
        <ellipse
          cx="60"
          cy="60"
          rx="46"
          ry="22"
          fill="none"
          stroke={palette.ring}
          strokeOpacity={isScanning ? '0.55' : '0.28'}
          strokeWidth="1"
          transform="rotate(-24 60 60)"
        />
        <ellipse
          cx="60"
          cy="60"
          rx="46"
          ry="22"
          fill="none"
          stroke="#94A3B8"
          strokeOpacity="0.18"
          strokeWidth="0.9"
          transform="rotate(36 60 60)"
        />
      </svg>

      {/* 3D-inspired specular optical sphere core */}
      <div
        className={`relative w-[62%] h-[62%] rounded-full transition-all duration-500 ${
          isScanning ? 'scale-105' : 'animate-orb-breathe'
        }`}
        style={{
          background: palette.core,
          boxShadow: `inset -10px -12px 22px rgba(2, 6, 12, 0.82), inset 5px 6px 14px rgba(255, 255, 255, 0.24), 0 0 24px ${palette.glow}`,
          border: `1px solid ${palette.rim}`,
        }}
      >
        {/* Specular lens highlight */}
        <div
          className="absolute top-[16%] left-[18%] w-[30%] h-[22%] rounded-full opacity-60 blur-[2px]"
          style={{
            background:
              'linear-gradient(135deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        {/* Inner optical aperture line */}
        <div className="absolute inset-[22%] rounded-full border border-white/15" />
      </div>
    </div>
  );
};
