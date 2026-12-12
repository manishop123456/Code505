export const COLORS = {
  hazard: '#E5322D',
  organic: '#6FBF73',
  recyclable: '#4FA8D8',
  nonRecyclable: '#D97757',
  specialCare: '#C9A227',
} as const;

export type CatKey = 'ORGANIC' | 'RECYCLABLE' | 'NON_RECYCLABLE';

export const CAT_COLOR: Record<CatKey, string> = {
  ORGANIC: COLORS.organic,
  RECYCLABLE: COLORS.recyclable,
  NON_RECYCLABLE: COLORS.nonRecyclable,
};

export const CAT_LABEL: Record<CatKey, string> = {
  ORGANIC: 'Organic',
  RECYCLABLE: 'Recyclable',
  NON_RECYCLABLE: 'Non-recyclable',
};

export type Shape = 'ico' | 'box' | 'cyl' | 'tet' | 'cone' | 'oct' | 'carton';

export interface WasteItem {
  name: string;
  cat: CatKey;
  shape: Shape;
}

/** The low-poly "waste" on the globe. Names are used to look up the real Mumbai bin. */
export const WASTE_ITEMS: WasteItem[] = [
  { name: 'Banana peel', cat: 'ORGANIC', shape: 'ico' },
  { name: 'Vegetable scraps', cat: 'ORGANIC', shape: 'oct' },
  { name: 'Plastic bottle', cat: 'RECYCLABLE', shape: 'cyl' },
  { name: 'Cardboard box', cat: 'RECYCLABLE', shape: 'carton' },
  { name: 'Aluminium can', cat: 'RECYCLABLE', shape: 'box' },
  { name: 'Chip packet', cat: 'NON_RECYCLABLE', shape: 'tet' },
  { name: 'Coffee cup', cat: 'NON_RECYCLABLE', shape: 'cone' },
];

export const SOURCES = {
  waste: 'https://thebetterindia.com/web-stories/environment/swm-2026-rules-4-way-segregation-digital-tracking-penalties-explained-11123308',
  law: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2246814',
  github: 'https://github.com/manishop123456/Code505',
};
