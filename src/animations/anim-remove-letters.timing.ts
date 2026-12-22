// Timings of anim-remove-letters, in seconds. The flights, the veil and the
// card's fade are anim-card-play's and anim-ban-letter's.

import { FLY_DOWN } from "./anim-ban-letter.timing";

/** The top, where the card stops first: `place()`'s x, y and size. */
export const REMOVE_TOP = [774, 200, 2] as const;
/** At the top, the card spreads into one for each letter. */
export const SPREAD = 0.25;
/** A single card leaves for its letter, or the first of several does. */
export const LEAVES_AT = 0.8;
export const SEVERAL_LEAVE_AT = 0.95;
/** Each next card leaves this much later. */
export const CARD_GAP = 0.15;
/** When the card of letter `i`, of `count`, lands on it. */
export const landsAt = (i: number, count: number) =>
  (count > 1 ? SEVERAL_LEAVE_AT : LEAVES_AT) + CARD_GAP * i + FLY_DOWN;
/** Landed: the letter's bright copy pops. */
export const LETTER_POP = 0.24;
/** A gold ring spreads from the last letter. */
export const RING = 0.45;
/** How long the letters stay bright after the last card lands. */
export const BRIGHT_HOLD = 0.8;

/** On the host's panel: the removed keys stay bright from the click, then fade. */
export const PANEL_HOLD = 2.5;
export const PANEL_FADE = 0.3;
