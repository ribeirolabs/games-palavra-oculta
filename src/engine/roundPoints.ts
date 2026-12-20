import type { PlayerId, RoundEnd } from "./types";

/** What each letter a guess turns over is worth before any card (rules.md, Scoring). */
const LETTER_POINTS = 2;

/** A player's points of the round by source, each missing when it is 0. */
export interface RoundBands {
  /** The guesser's word points, after any Toll. */
  word?: number;
  /** What the player took with Toll. */
  toll?: number;
  letters?: number;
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
  { id, roundPoints }: { id: PlayerId; roundPoints: number },
  end: RoundEnd,
): RoundBands {
  let word = 0;
  let toll = 0;
  if (end.kind === "guessed") {
    if (id === end.by)
      word =
        end.points === undefined ? roundPoints : end.points - tollTotal(end);
    toll = end.tolls?.find(({ player }) => player === id)?.points ?? 0;
  }
  const letters = roundPoints - word - toll;
  return {
    ...(word > 0 && { word }),
    ...(toll > 0 && { toll }),
    ...(letters > 0 && { letters }),
  };
}

/** What each of the `hidden` letters a guess turned over shows: its part of the word points before any Toll. */
export function tilePoints(end: RoundEnd, hidden: number): number | undefined {
  if (end.kind !== "guessed" || hidden === 0) return undefined;
  return end.points === undefined ? LETTER_POINTS : end.points / hidden;
}
