import { startAttack } from "../reaction";
import { canRedirectTo, redirectAttack } from "../redirect";
import type { ActionHandlers } from "../types";

/**
 * The host sends a deflected attack on, to any other player, the one who sent
 * it included (cards.md, Deflect). Only Deflect opens this step, and `playDefense` already
 * told the TV, so there is no event here.
 */
export default {
  chooseRedirectTarget(state, { target, now, seed }) {
    const { phase } = state;
    if (
      phase.kind !== "choosingRedirectTarget" ||
      state.cardDetails !== null ||
      state.pendingCards.length > 0
    )
      return state;
    const { attack } = phase;
    if (!canRedirectTo(state, attack, target)) return state;
    return startAttack(state, redirectAttack(attack, "deflect", target), {
      now,
      seed,
    });
  },
} satisfies ActionHandlers;
