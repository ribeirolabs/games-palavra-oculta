// When and how "Palavra vale" counts, in seconds.
import type { PublicView } from "../engine/types";
import { LANDS_AT } from "./anim-played-card.timing";
import { curve } from "./motion";
import { undonePlay } from "./undone-play";

export const COUNT = 0.5;
/** The number is larger while it runs. */
const GROW = 0.2;
const RISE = 1.4;
const FALL = 1.2;
const SHRINK = 0.3;
export const COUNT_ENDS = COUNT + SHRINK;
/** After an undo, as the icon leaves. */
const UNDONE_AT = 0.05;

/**
 * How long after `view` came the number counts to its value: `null` when it
 * changes at once. `shown` is the number on screen.
 */
export function countAt(
  before: PublicView,
  view: PublicView,
  shown: number,
): number | null {
  if (view.wordValue < shown) return undonePlay(before, view) && UNDONE_AT;
  const played = view.events.some(
    (event) =>
      (event.kind === "doublePlayed" || event.kind === "allOrNothingPlayed") &&
      !before.events.some(({ id }) => id === event.id),
  );
  return played && view.wordValue > shown ? LANDS_AT : null;
}

/** The number as drawn: its text, the px it takes in the line and its size. */
export interface Look {
  value: number;
  width: number;
  grow: number;
}

/**
 * The number `t` seconds into a count. Room for a longer number opens before it
 * shows, and closes after a longer one is gone, once: the line slides, and
 * doesn't follow each number's own width.
 */
export function countLook(t: number, from: Look, to: Omit<Look, "grow">): Look {
  const part = (start: number, length: number) =>
    Math.min(Math.max((t - start) / length, 0), 1);
  const mix = (a: number, b: number, p: number) => a + (b - a) * p;
  const opening = curve.out(part(0, GROW));
  const closing = curve.io(part(COUNT, SHRINK));
  return {
    value: Math.round(mix(from.value, to.value, curve.io(part(0, COUNT)))),
    width: mix(from.width, to.width, to.width > from.width ? opening : closing),
    grow: mix(
      mix(from.grow, to.value < from.value ? FALL : RISE, opening),
      1,
      closing,
    ),
  };
}
