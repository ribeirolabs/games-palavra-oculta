// Timings of anim-attack-redirect, in seconds unless named in ms.

/** The countdown the copy draws: its length, and what it shows left. */
export const COUNTDOWN_MS = 5000;
export const COUNTDOWN_LEFT_MS = 2600;

/** When the attack meets the defense. */
export const CLASH = 0.78;

/** When a Deflect with nobody to pick clears the cards the attack must not meet. */
export const FALLBACK_CLEAR_AT = CLASH + 0.15;
/** When a Deflect with nobody to pick drops the attack back in, and for how long. */
export const FALL_AT = CLASH + 0.75;
export const FALL = 0.45;
export const FALL_SHAKE_AT = FALL_AT + 0.42;

/** When the scene fades into the next moment, per case, and for how long. */
export const REVERSE_FADE_AT = CLASH + 0.95;
export const DEFLECT_FADE_AT = CLASH + 1;
export const FALLBACK_FADE_AT = CLASH + 1.3;
/** The fall-back with no countdown: the hit's own scene drops the attack. */
export const FALLBACK_HIT_FADE_AT = CLASH + 0.55;
export const FADE = 0.3;

/** The scene's length, per case. */
export const REVERSE_LENGTH = REVERSE_FADE_AT + FADE;
export const DEFLECT_LENGTH = DEFLECT_FADE_AT + FADE;
export const FALLBACK_LENGTH = FALLBACK_FADE_AT + FADE;
export const FALLBACK_HIT_LENGTH = FALLBACK_HIT_FADE_AT + FADE;
