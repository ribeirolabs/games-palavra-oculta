// Timings of anim-attack-open, in seconds, from the card leaving the hand. Its
// first move, its red glow and the hand's gap last as in anim-card-play.

/** The stage's word becomes the band's, and the band fades in under it. */
export const WORD_AT = 0.7;
export const WORD = 0.6;
export const BAND_AT = 0.7;
export const BAND = 0.45;
/** The halves and the diagonal come in from the sides. */
export const HALVES_AT = 0.75;
export const HALVES = 0.5;
/** The halves have met: the stone is back around the board. */
export const CLOSED_AT = HALVES_AT + HALVES;
/** The card goes left to its resting place, then back under the board's texts. */
export const CARD_AT = 0.8;
export const CARD = 0.5;
export const CARD_DOWN_AT = 1.35;
