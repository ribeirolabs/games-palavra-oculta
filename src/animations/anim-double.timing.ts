// Timings of anim-double, and of the moves anim-letter shares with it, in seconds.
import { DOUBLE_DROP_MS } from "../engine/cards/double";
import { FIRST_TILE_AT } from "./anim-letter.timing";

/** Played: the card lifts out of its well, then its badge pops. */
export const LIFT = 0.25;
export const BADGE_AFTER = 0.1;
export const BADGE_POP = 0.24;
/** Another Double slides in behind the first, whose badge pops again. */
export const SECOND = 0.3;

/** It scores: the badge swells, then the card flies to the score, which bumps. */
export const SCORE_POP = 0.2;
export const FLY = 0.5;
export const BUMP = 0.25;
/** It is lost: the card drops. */
export const DROP = DOUBLE_DROP_MS / 1000;

/** On a letter, the card lands on the score with the first tile's chip. */
export const LETTER_LANDS_AT = FIRST_TILE_AT + 1.35;
/** Then the score counts up: short, to end well before the letter's scene. */
export const COUNT_UP = 0.5;

/** How long the scene of a Double that ends outside a letter lasts. */
export const doubleEndedSeconds = (scored: boolean) =>
  scored ? SCORE_POP + FLY + BUMP : DROP;
