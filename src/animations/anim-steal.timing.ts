// Timings of anim-steal, in seconds, and its sizes in canvas px: `RB` in
// docs/design/animations ("Roubo de carta").

/** The card lifts out of the victim's hand, and their panel dips and comes back. */
export const LIFT = 0.12;
export const LIFT_BY = 18;
/** From the pick's board it also grows by this much of its width. */
export const LIFT_GROWS = 0.04;
export const DIP_DOWN = 0.1;
export const DIP_BACK = 0.2;
export const DIP_BY = 6;
/** Then the victim's other cards close the gap. */
export const GAP = 0.2;

/** To the centre. A panel's small face gives way to the big one on the way. */
export const FLY_AT = LIFT;
export const FLY = 0.45;
export const FACE_AT = FLY_AT + 0.08;
export const FACE = 0.12;
export const VEIL_IN = 0.35;
/** After a pick, the Card Steal on the board fades with its texts. */
export const BOARD_OUT = 0.25;
/** Its two headlines leave to the sides. */
export const TEXTS_OUT = 0.22;

/** It lands with a pop, and the caption comes in. */
export const LANDS_AT = FLY_AT + FLY;
export const POP_UP = 0.1;
export const POP_BACK = 0.15;
export const POP_BY = 11;
export const CAPTION_IN = 0.3;
export const READ = 1.3;

/** To the thief's hand, then its settling. */
export const HOME_AT = LANDS_AT + READ;
export const CAPTION_OUT = 0.15;
export const VEIL_OUT = 0.4;
export const HOME = 0.55;
export const HOME_LANDS_AT = HOME_AT + HOME;
export const SETTLE_UP = 0.1;
export const SETTLE_BACK = 0.12;
export const SETTLE_BY = 4;

export const LENGTH = HOME_LANDS_AT + SETTLE_UP + SETTLE_BACK;
/** The still card and caption, under reduced motion. */
export const REDUCED_LENGTH = 1.5;
