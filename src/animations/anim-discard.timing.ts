// Timings of anim-discard, in seconds.
import { HANDOVER } from "../hooks/useRevealing";

/** The card that leaves lifts, waits, then falls out of the screen. */
export const LIFT = 0.2;
export const FALL_AT = 0.55;
export const FALL = 0.45;

/** The new card's way to the hand, then its settling, up and down. */
export const ENTER_AT = 1.05;
export const ENTER = 0.55;
export const BOUNCE_UP = 0.1;
export const BOUNCE_DOWN = 0.12;

export const VEIL = 0.45;

/** When the veil goes, when the hand is as it stays, and the scene's length. */
export function discardSteps(discard: number | "new") {
  const veilAt = discard === "new" ? FALL_AT + FALL : ENTER_AT + 0.1;
  const settled =
    discard === "new"
      ? veilAt + VEIL
      : ENTER_AT + ENTER + BOUNCE_UP + BOUNCE_DOWN;
  // The next choice comes up under the still end.
  return { veilAt, settled, length: settled + HANDOVER };
}
