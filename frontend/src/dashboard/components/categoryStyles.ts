import { SwmStream, WasteStreamCategory } from '../types';

export const CATEGORY_THEME: Record<
  WasteStreamCategory,
  {
    label: string;
    short: string;
    hex: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    barClass: string;
    surfaceTint: string;
  }
> = {
  ORGANIC: {
    label: 'ORGANIC',
    short: 'Organic',
    hex: '#6FBF73',
    textClass: 'text-[#6FBF73]',
    bgClass: 'bg-[#6FBF73]/12',
    borderClass: 'border-[#6FBF73]/35',
    barClass: 'bg-[#6FBF73]',
    surfaceTint: 'rgba(111, 191, 115, 0.08)',
  },
  RECYCLABLE: {
    label: 'RECYCLABLE',
    short: 'Recyclable',
    hex: '#4FA8D8',
    textClass: 'text-[#4FA8D8]',
    bgClass: 'bg-[#4FA8D8]/12',
    borderClass: 'border-[#4FA8D8]/35',
    barClass: 'bg-[#4FA8D8]',
    surfaceTint: 'rgba(79, 168, 216, 0.08)',
  },
  'NON-RECYCLABLE': {
    label: 'NON-RECYCLABLE',
    short: 'Non-Recyclable',
    hex: '#D97757',
    textClass: 'text-[#D97757]',
    bgClass: 'bg-[#D97757]/12',
    borderClass: 'border-[#D97757]/35',
    barClass: 'bg-[#D97757]',
    surfaceTint: 'rgba(217, 119, 87, 0.08)',
  },
};

export const STREAM_THEME: Record<
  SwmStream,
  {
    title: string;
    subtitle: string;
    textClass: string;
    borderClass: string;
    hex: string;
  }
> = {
  WET: {
    title: 'WET',
    subtitle: 'Biodegradable kitchen & garden biomass',
    textClass: 'text-[#6FBF73]',
    borderClass: 'border-[#6FBF73]/35',
    hex: '#6FBF73',
  },
  DRY: {
    title: 'DRY',
    subtitle: 'Clean recyclables & dry residual packaging',
    textClass: 'text-[#4FA8D8]',
    borderClass: 'border-[#4FA8D8]/35',
    hex: '#4FA8D8',
  },
  SANITARY: {
    title: 'SANITARY',
    subtitle: 'Wrapped personal hygiene & medical absorbent waste',
    textClass: 'text-[#D97757]',
    borderClass: 'border-[#D97757]/35',
    hex: '#D97757',
  },
  'SPECIAL CARE': {
    title: 'SPECIAL CARE',
    subtitle: 'Batteries, small e-waste, medicines & domestic hazardous',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/35',
    hex: '#FCD34D',
  },
};
