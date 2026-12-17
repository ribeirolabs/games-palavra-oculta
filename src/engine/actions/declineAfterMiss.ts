import { setPauseReason } from "../timer";
import { passTheTurn } from "../turn";
import type { ActionHandlers } from "../types";

/**
 * The host moves on from the pause after a miss, before or after its zero:
 * the cards stay in the hand and the turn passes. Closes the pause the same
 * way `playCard` does.
 */
export default {
  declineAfterMiss(state, { now }) {
    if (
      state.phase.kind !== "afterMiss" ||
      state.cardDetails !== null ||
      state.pendingCards.length > 0
    )
      return state;
    const closed = setPauseReason(
      { ...state, phase: { kind: "turn" }, countdown: null },
      "afterMiss",
      false,
      now,
    );
    return passTheTurn(closed, now);
  },
} satisfies ActionHandlers;
