import type { PlayerId, RoundEnd } from "./types";

/** What each letter a guess turns over is worth before any card (rules.md, Scoring). */
const LETTER_POINTS = 2;

/** A player's points of the round by source, each missing when it is 0. */
export interface RoundBands {
  /** The guesser's word points without Double, after any Toll. */
  word?: number;
  /** What the player took with Toll. */
  toll?: number;
  /** Letter and X-Ray points without Double. */
  letters?: number;
  /** What the player had only because of Double. */
  double?: number;
}

/** Everything the round's Tolls took from the guess. */
export const tollTotal = (end: RoundEnd): number =>
  end.kind === "guessed"
    ? (end.tolls ?? []).reduce((sum, { points }) => sum + points, 0)
    : 0;

/**
 * rules.md, Round end: where the player's points of the round came from. An
 * older save doesn't tell the guesser's word points apart, so all of their
 * `roundPoints` count as the word.
 */
export function roundBands(
  {
    id,
    roundPoints,
    doublePoints = 0,
  }: { id: PlayerId; roundPoints: number; doublePoints?: number },
  end: RoundEnd,
): RoundBands {
  let word = 0;
  let toll = 0;
  let double = doublePoints;
  if (end.kind === "guessed") {
    if (id === end.by) {
      const wordDouble = end.doublePoints ?? 0;
      word =
        end.points === undefined
          ? roundPoints - double
          : end.points - tollTotal(end) - wordDouble;
      double += wordDouble;
    }
    toll = end.tolls?.find(({ player }) => player === id)?.points ?? 0;
  }
  const letters = roundPoints - word - toll - double;
  return {
    ...(word > 0 && { word }),
    ...(toll > 0 && { toll }),
    ...(letters > 0 && { letters }),
    ...(double > 0 && { double }),
  };
}

/** What each of the `hidden` letters a guess turned over shows: its part of the word points before any Toll. */
export function tilePoints(end: RoundEnd, hidden: number): number | undefined {
  if (end.kind !== "guessed" || hidden === 0) return undefined;
  return end.points === undefined ? LETTER_POINTS : end.points / hidden;
}
