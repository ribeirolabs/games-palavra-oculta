import { landAttack } from "../reaction";
import type { ActionHandlers } from "../types";

/** The host lets the attack hit, before or after the countdown's zero. */
export default {
  letAttackThrough(state, { now, seed }) {
    if (state.phase.kind !== "reaction" || state.cardDetails !== null)
      return state;
    return landAttack(state, state.phase.attack, { now, seed });
  },
} satisfies ActionHandlers;
