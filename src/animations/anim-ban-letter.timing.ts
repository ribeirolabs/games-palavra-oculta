// Timings of anim-ban-letter, in seconds.

/** The card flies from the top onto the letter's tile. */
export const FLY_DOWN = 0.45;
/** Landed: the card vanishes and the sign pops. */
export const CARD_FADE = 0.06;
export const SIGN_POP = 0.24;
/** Then the pick fades, and the stage is back. */
export const BACKDROP_OUT = 0.3;

/** How long the whole scene lasts. */
export const BAN_LENGTH = FLY_DOWN + SIGN_POP + BACKDROP_OUT;
