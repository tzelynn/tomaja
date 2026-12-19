export type FruitShape = 'round' | 'cherry' | 'pear' | 'oblong' | 'flat';

/** The fruit silhouette for a variety id; unknown ids are round. */
export function varietyShape(id: string): FruitShape {
  if (id === 'yellow-pear') return 'pear';
  if (id === 'roma' || id === 'san-marzano') return 'oblong';
  if (id === 'beefsteak' || id === 'brandywine') return 'flat';
  if (id === 'cherry' || id === 'sungold') return 'cherry';
  return 'round';
}

/**
 * Small touches that make an earned variety look like itself rather than a recoloured tomato.
 * Art draws them only once the variety is earned (ripe), so locked plants stay a mystery.
 */
export interface VarietyDetail {
  /** Yellow stripes on the fruit (round shape). */
  stripes?: boolean;
  /** Darker shoulders around the stem (round shape). */
  shoulders?: boolean;
  /** A peach-like crease down one side (round shape): Momotaro is the peach boy. */
  crease?: boolean;
  /** A pointed blossom end (oblong shape). */
  pointed?: boolean;
  /** Broad, smooth "potato leaf" foliage on the plant. */
  potatoLeaf?: boolean;
  /** A little crown on top. */
  crown?: boolean;
  /** A morning-sun sparkle beside the fruit. */
  sparkle?: boolean;
}

const DETAILS: Record<string, VarietyDetail> = {
  'green-zebra': { stripes: true },
  'black-krim': { shoulders: true },
  momotaro: { crease: true },
  'san-marzano': { pointed: true },
  brandywine: { potatoLeaf: true },
  'golden-harvest': { crown: true },
  'first-light': { sparkle: true },
};

const NONE: VarietyDetail = Object.freeze({});

/** Per-variety details; unknown ids have none, so new varieties need no code. */
export function varietyDetail(id: string): VarietyDetail {
  return DETAILS[id] ?? NONE;
}

/** Ids with their own art details (for tests: each must be a real variety). */
export const DETAILED_IDS = Object.keys(DETAILS);
