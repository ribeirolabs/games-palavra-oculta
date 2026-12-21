// Timings of anim-last-place, in seconds.
import { HANDOVER } from "../hooks/useRevealing";

/** The veil and the title fade in, then the cards pop in, one after the other. */
export const VEIL = 0.4;
export const FIRST_AT = 0.45;
export const GAP = 0.25;
export const POP = 0.32;
/** After Continuar everything fades out together. */
export const CLOSE = 0.3;

/** When the last of `cards` has landed. */
export const landedAt = (cards: number) => FIRST_AT + GAP * (cards - 1) + POP;

/** The reveal's length: its last frame stays still while the moment takes over. */
export const lastPlaceSeconds = (cards: number) => landedAt(cards) + HANDOVER;
