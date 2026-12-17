import type { ActionHandlers, GameState } from "../types";

/**
 * Scope (getting-cards.md, Card shop): the shopper, their score and the shop
 * phase, or `null` when a shop action must be refused. Refused under card
 * details: they may point at the card being discarded.
 */
function shopper(state: GameState) {
  const { phase } = state;
  if (phase.kind !== "shop" || state.cardDetails !== null) return null;
  const player = state.players.find((p) => p.id === phase.order[phase.index]);
  return player ? { phase, player } : null;
}

// Scope (getting-cards.md, Card shop): a player can't spend more points than
// they have, so an option they can't afford can't be chosen.
const handlers = {
  shopChoose: (state, { option }) => {
    const current = shopper(state);
    if (!current) return state;
    const { phase, player } = current;
    if (option === null) {
      if (phase.option === null) return state;
    } else if (player.score < state.settings.shopPrices[option]) {
      return state;
    }
    return { ...state, phase: { ...phase, option } };
  },
} satisfies ActionHandlers;

export default handlers;
