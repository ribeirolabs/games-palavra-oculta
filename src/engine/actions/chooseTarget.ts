import { getCard } from "../cards";
import { startAttack } from "../reaction";
import type { ActionHandlers } from "../types";

/**
 * The host picks who an attack hits (cards.md, Hidden defense cards). Out
 * players can be picked unless the card's own `canTarget` refuses them; away
 * players never (screens.md, Player away).
 * `startAttack` opens the defense countdown or lands the attack at once.
 */
export default {
  chooseTarget(state, { target, now, seed }) {
    const { phase } = state;
    if (
      phase.kind !== "choosingTarget" ||
      state.cardDetails !== null ||
      state.pendingCards.length > 0
    )
      return state;
    const { play } = phase;
    if (
      target === play.player ||
      !state.players.some((p) => p.id === target && !p.away)
    )
      return state;
    if (getCard(play.card)?.canTarget?.(state, play.player, target) === false)
      return state;
    return startAttack(
      state,
      {
        card: play.card,
        from: play.player,
        caster: play.player,
        target,
        chain: [],
        roundsLeft: play.roundsLeft ?? null,
      },
      { now, seed },
    );
  },
} satisfies ActionHandlers;
