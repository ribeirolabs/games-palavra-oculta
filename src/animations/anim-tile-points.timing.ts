// Timings of the points on the word's closed tiles, in seconds.

/** One arrives, left to right, and the whole wave from its first start to its last end. */
export const POINTS_IN = 0.24;
export const POINTS_WAVE = 0.4;
const GAP = 0.04;
/** How far apart they start on this many closed tiles. */
export const pointsGap = (tiles: number) =>
  Math.min(GAP, (POINTS_WAVE - POINTS_IN) / Math.max(tiles - 1, 1));

/** All at once: another number, and gone. */
export const POINTS_CHANGE = 0.26;
export const POINTS_OUT = 0.18;

/** A letter that scores: its tile's fade, and the number rises from there. */
export const POINTS_FADE = 0.12;
export const POINTS_RISE = 0.55;
