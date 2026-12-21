// Timings of anim-letter, in seconds. Only those that set a right letter's
// length or its sounds' times; the rest move here when a task changes them
// (decision 101).

import { config } from "../engine/config";

/**
 * Until then the panels, the line under the word and the hand stay as they
 * were, so they don't tell before the letter does: a right one tells as it
 * lands on its key, a wrong one once the word has said no. The panels of a
 * letter that scores wait longer, until `pointsLandAt`.
 */
export const RIGHT_SHOWS_AT = 0.68;
export const WRONG_SHOWS_AT = config.wrongLetterSceneMs / 1000;

/** A wrong letter: the word starts shaking. */
export const WORD_SHAKES_AT = 0.75;

/**
 * A letter that opens half of the word, as "Palavra vale" starts to count: the
 * bet drops from its lift and goes grey, its badge goes, and its icon turns to
 * its grey side.
 */
export const BET_DROP = 0.4;
export const BET_TURN = 0.45;

/** The first tile starts turning, and each next one this much later. */
export const FIRST_TILE_AT = 1;
export const TILE_GAP = 0.3;
/** "Palavra vale" counts down once for the letter, as its last tile shows its face. */
export const letterCountsAt = (tiles: number) =>
  FIRST_TILE_AT + TILE_GAP * (tiles - 1) + 0.35;
/** The star tile turns this much later than another would. */
export const STAR_TURN_AFTER = 0.04;
/** From a tile's time to its points reaching the score; the star tile's take longer. */
export const POINTS_AFTER = 1.34;
export const STAR_POINTS_AFTER = 1.37;
/** The last tile's points reach the score: only then do the panels add them. */
export const pointsLandAt = (tiles: number, star: boolean) =>
  FIRST_TILE_AT +
  TILE_GAP * (tiles - 1) +
  (star ? STAR_POINTS_AFTER : POINTS_AFTER);
/** From the last tile to the streak's new diamond; a star letter's comes sooner. */
export const DIAMOND_AFTER = 1.6;
export const STAR_DIAMOND_AFTER = 1.5;
/** From the diamond to the end of the scene. */
export const DIAMOND_HOLD = 1.1;

/** When the diamond lands and the scene ends, for a letter that turns `tiles` over. */
export function letterSteps(
  tiles: number,
  prize: boolean,
): { diamondAt: number; length: number } {
  const diamondAt =
    FIRST_TILE_AT +
    TILE_GAP * (tiles - 1) +
    (prize ? STAR_DIAMOND_AFTER : DIAMOND_AFTER);
  return { diamondAt, length: diamondAt + DIAMOND_HOLD };
}
