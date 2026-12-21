import type { RoundBands } from "../../engine/roundPoints";
import { bodyHeights } from "../Pedestal/variants";

// What the content needs: the score with its space, plus each band.
const SCORE = 82;
const BAND = 76;
const LETTERS = 58;
const DOUBLE = 58;

const [MIN, MAX] = bodyHeights.round;

/**
 * Every pedestal's body height in px, in `row`'s order: as tall as the score
 * calls for (up to `cap`) or as the content needs, and never under a pedestal
 * with the same score or less.
 */
export function pedestalHeights(
  row: { score: number; bands: RoundBands }[],
  topScore: number,
  cap: number = MAX,
): number[] {
  const own = row.map(({ score, bands: { word, toll, letters, double } }) =>
    Math.max(
      SCORE +
        (word || toll ? BAND : 0) +
        (letters ? LETTERS : 0) +
        (double ? DOUBLE : 0),
      Math.min(MIN + (MAX - MIN) * (topScore > 0 ? score / topScore : 0), cap),
    ),
  );
  return row.map(({ score }) =>
    Math.max(...own.filter((_, i) => row[i]!.score <= score)),
  );
}
