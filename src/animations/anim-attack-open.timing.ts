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

/** "Nina ataca", "Quem?", the caption, the turn time with Cancelar. */
export const TEXT = 0.4;
export const HEADLINE_AT = 1.1;
export const WHO_AT = 1.15;
export const EXTRAS_AT = 1.2;
export const CAPTION_AT = 1.25;
/** The halves' clash. */
export const SHAKE_AT = 1.2;
/** The player rows, one after the other. */
export const ROWS_AT = 1.2;
export const ROW_STEP = 0.07;
export const ROW = 0.45;

/** The whole scene: the last of `rows` players or the caption ends it. */
export const openingSeconds = (rows: number) =>
  Math.max(ROWS_AT + ROW_STEP * (rows - 1) + ROW, CAPTION_AT + TEXT);

/** A target picked while the card or the halves still move: they finish in FINISH, and only then does the next scene show. */
export const FINISH_UNTIL = 1.3;
export const FINISH = 0.25;
