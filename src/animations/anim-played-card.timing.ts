// Timings of anim-played-card, in seconds.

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
