// Timings of anim-earn-card, in seconds. Only those that set its length or its
// sounds' times; the rest move here when a task changes them (decision 101).

/** A full streak: the first diamond lights up, and each next one 0.1 later. */
export const DIAMONDS_LIGHT_AT = 0.4;
/** The card starts turning over, later when it leaves the streak tray. */
export const FLIP_AT = 1.3;
export const TRAY_FLIP_AT = 1.5;

/** A full hand: the choose frame takes over, later when the card leaves the streak tray. */
export const CHOOSE_AT = 2.65;
export const TRAY_CHOOSE_AT = 2.85;
/** How long the choose frame plays, its last 0.34 s still. */
export const CHOOSE_HOLD = 1.2;

/** A streak or prize card held for Continuar: the still reveal the moment takes over. */
export const HELD_LENGTH = 3.15;

/** The scene's length when the card lands in the hand. */
export const HAND_LENGTH = 4.55;
export const TRAY_HAND_LENGTH = 4.45;
/** The same, under reduced motion. A full hand plays nothing there. */
export const REDUCED_LENGTH = 1.5;
