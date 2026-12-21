// Timings of anim-played-card, and of the moves anim-letter shares with it, in seconds.
import { WIPED_SCENE_MS } from "../engine/cards/all-or-nothing";
import { DOUBLE_DROP_MS } from "../engine/cards/double";
import type { PublicGameEvent } from "../engine/types";
import { FIRST_TILE_AT } from "./anim-letter.timing";

/** The card lifts out of its well, and its badge pops. */
export const LIFT = 0.25;
export const BADGE_AT = 0.2;
export const BADGE_POP = 0.25;
/** A second Double slides in behind the first, whose badge pops at once. */
export const SECOND = 0.3;

/** The icon goes to the number across and down, one a little after the other: a curve. */
export const FLIGHT = 0.44;
export const LAG = 0.08;
export const LANDS_AT = FLIGHT + LAG;
/** It covers what is under it before it moves away, then turns from the card's cream to gold. */
export const COVER = 0.1;
export const GILD_AT = COVER;
export const GILD = 0.3;
/** It bumps from just before it lands, so it never stands still there. */
export const BUMP_AT = FLIGHT;
export const BUMP_UP = 0.12;
export const BUMP_DOWN = 0.26;
export const PLAYED = BUMP_AT + BUMP_UP + BUMP_DOWN;

// Desfaz: the same moves, back.

/** The badge goes at once, and the card settles into its well as the icon lands on it. */
export const BADGE_OUT = 0.18;
export const SETTLE_AT = 0.2;
export const SETTLE = 0.3;
/** The icon goes back across and down, one LAG after the other, over UNDONE. */
export const FLIGHT_BACK = 0.42;
export const UNDONE = FLIGHT_BACK + LAG;
/** Out of the card's shape for a second Double, which wasn't in the hand. */
export const APPEAR = 0.15;

// How a played card ends.

/** It pays: the icon grows on its way to the score, goes in, and the score bumps as it lands. */
export const TOSS = 0.55;
export const TOSS_UP = 0.28;
export const TOSS_LANDS = 0.54;
export const BUMP = 0.25;
/** Its card drops out of the hand meanwhile. */
export const PAID_DROP_AT = 0.2;
/** A Double beside a paid bet pays this much later. */
export const PAYS_NEXT = 0.35;
/** The card, or a lost one and its icon, drops. */
export const DROP = DOUBLE_DROP_MS / 1000;
/** An icon that stays closes the gap of the one that left. */
export const CLOSE_GAP = 0.25;

/** A Double's badge swells when it doubles a letter. */
export const SCORE_POP = 0.2;
/** A Double's card that flies to the score on a letter. */
export const FLY = 0.5;
/** On a letter that ends the round, a Double lands on the score with the first tile's chip. */
export const LETTER_LANDS_AT = FIRST_TILE_AT + 1.35;
/** Then the score counts up: short, to end well before the letter's scene. */
export const COUNT_UP = 0.5;

/**
 * A miss wipes the round's points: the word says no, then the chip leaves the
 * line, pulls back and hits them. The one hard stop is the hit.
 */
export const WIPE = {
  leaves: 0.35,
  pull: 0.25,
  strikes: 0.6,
  /** Across a little later than down. */
  strikesAcross: 0.68,
  hits: 0.9,
  /** The points fly off, and the score counts down. */
  pointsFall: 0.55,
  countAt: 0.98,
  count: 0.4,
  scoreRests: 1.38,
  chipFalls: 1.02,
  chipFall: 0.5,
} as const;
export const WIPED = WIPED_SCENE_MS / 1000;

type Ended = Extract<
  PublicGameEvent,
  { kind: "allOrNothingEnded" | "doubleEnded" }
>;

/**
 * How long the end of a played card lasts, outside a letter. A bet's plays its
 * Double's too, so that one's own is 0.
 */
export function endedSeconds(event: Ended, events: PublicGameEvent[]): number {
  const paid = TOSS_LANDS + BUMP;
  const double = events.find((e) => e.kind === "doubleEnded");
  if (event.kind === "allOrNothingEnded" && event.outcome === "paid")
    return paid + (double ? PAYS_NEXT : 0);
  if (event.kind === "allOrNothingEnded" && event.outcome === "wiped")
    return WIPED + (double ? DROP : 0);
  if (
    event.kind === "doubleEnded" &&
    events.some((e) => e.kind === "allOrNothingEnded")
  )
    return 0;
  return double?.scored ? paid : DROP;
}
