// Timings of anim-attack-defend, in seconds unless named in ms.

/** The countdown the copy draws: its length, and what it shows left. */
export const COUNTDOWN_MS = 5000;
export const COUNTDOWN_LEFT_MS = 2600;

/** Before a Shield or Capture, the attack lunges at LUNGE_AT for LUNGE. */
export const LUNGE_AT = 0.3;
export const LUNGE = 0.48;
/** When the attack meets the defense, per outcome. */
export const DEFENDED_CLASH = LUNGE_AT + LUNGE;
export const HIT_CLASH = 0.54;
/** With no countdown, when the card lands on the target's name. */
export const DIRECT_HIT = 0.6;

/** When the copy opens onto the stage, per outcome. */
export const SHIELD_EXIT = DEFENDED_CLASH + 2.7;
export const CAPTURE_EXIT = DEFENDED_CLASH + 3;
export const HIT_EXIT = HIT_CLASH + 2.3;

/** The scene's length, per outcome. */
export const SHIELD_LENGTH = SHIELD_EXIT + 0.6;
export const CAPTURE_LENGTH = CAPTURE_EXIT + 0.9;
export const HIT_LENGTH = HIT_EXIT + 0.9;
/** The same when Card Steal's pick opens after it: until the last card is in. */
export const HIT_PICK_LENGTH = HIT_EXIT + 0.95;
/** A hit with no countdown: the card flies straight to the target. */
export const DIRECT_LENGTH = DIRECT_HIT + 0.3;
/** Any outcome with a duel, under reduced motion. */
export const REDUCED_LENGTH = 2;
