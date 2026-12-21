// When and how "Palavra vale" counts, in seconds.
import { BET_TIMES } from "../components/ValueIcons/icons";
import { WIPED_SCENE_MS } from "../engine/cards/all-or-nothing";
import type { PublicView } from "../engine/types";
import { letterCountsAt, WRONG_SHOWS_AT } from "./anim-letter.timing";
import { LANDS_AT } from "./anim-played-card.timing";
import { curve } from "./motion";
import { guessWait } from "./turn-slide.timing";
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
/** The word has said no, and the bet drops. */
const WIPED_AT = 0.35;

/** The number on screen, and the count on its way. */
export interface Shown {
  value: number;
  /** Where the count takes it: `value` at rest. */
  to: number;
  /** A count is still to start. */
  waits: boolean;
}

/** A count to `value`, `at` seconds after the view came. */
export interface CountStep {
  value: number;
  at: number;
}

/**
 * The counts that take the number to `view`'s value. None when it changes at
 * once, or when a count is already on its way there.
 */
export function countsTo(
  before: PublicView,
  view: PublicView,
  shown: Shown,
  /** The card played now lands first: seconds until its icon leaves. */
  landing = 0,
): CountStep[] {
  const value = view.wordValue;
  // The round is over, or it is a new round's word.
  if (!view.turn || view.roundNumber !== before.roundNumber) return [];
  if (value === shown.value) return [];
  const ids = before.events.map(({ id }) => id);
  if (value === shown.to) {
    // The scene it waits for was cut short.
    const cut =
      shown.waits && view.events.map(({ id }) => id).join() !== ids.join();
    return cut ? [{ value, at: 0 }] : [];
  }
  for (const event of view.events) {
    if (ids.includes(event.id)) continue;
    switch (event.kind) {
      case "doublePlayed":
      case "allOrNothingPlayed":
        return [{ value, at: landing + LANDS_AT }];
      case "letterRevealed":
        return [{ value, at: letterCountsAt(event.positions.length) }];
      case "letterMissed":
        return [{ value, at: WRONG_SHOWS_AT }];
      case "allOrNothingEnded": {
        if (event.outcome !== "wiped") break;
        const single = before.wordValue / BET_TIMES;
        const wiped = { value: single, at: WIPED_AT };
        // Its Doubles are lost too, after the wipe's scene.
        return value === single
          ? [wiped]
          : [wiped, { value, at: WIPED_SCENE_MS / 1000 }];
      }
    }
  }
  if (undonePlay(before, view)) return [{ value, at: UNDONE_AT }];
  const falls = value < shown.value;
  // After a wrong guess, with the plate; but it falls with a Double that drops.
  const wait = guessWait(before, view);
  if (wait > 0 && !(falls && view.events.some((e) => e.kind === "doubleEnded")))
    return [{ value, at: wait }];
  return falls ? [{ value, at: 0 }] : [];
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
