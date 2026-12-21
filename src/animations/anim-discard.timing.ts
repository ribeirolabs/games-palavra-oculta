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

/** The hand's other cards, back to their places in the footer. */
export const SETTLE = 0.3;

/**
 * When the hand settles, when the veil goes, when every card is as it stays,
 * and the scene's length. With `nextRound` the veil waits for the cards, and
 * the next word or the shop comes up under it (useHeldRoundEnd).
 */
export function discardSteps(discard: number | "new", nextRound = false) {
  const refused = discard === "new";
  const handAt = refused ? FALL_AT + FALL : ENTER_AT + 0.1;
  const landed = refused
    ? handAt + SETTLE
    : ENTER_AT + ENTER + BOUNCE_UP + BOUNCE_DOWN;
  if (nextRound)
    return { handAt, veilAt: landed, settled: landed, length: landed + VEIL };
  const settled = Math.max(landed, handAt + VEIL);
  // The next choice comes up under the still end.
  return { handAt, veilAt: handAt, settled, length: settled + HANDOVER };
}
