import { config, startingCards } from "../config";
import { drawCard } from "../deck";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { GiveCards } from "./index";

/**
 * Deals each player the lobby's number of cards, common 2 times in 3 and
 * uncommon 1 in 3, never rare (getting-cards.md). `cardsOf` sees the card just dealt,
 * so a hand never holds two of one card, unless it is a defense.
 */
export const startingHand: GiveCards = (state, meta) => {
  const count = startingCards(state.settings);
  const rng = createRng(meta.seed, "starting-hand");
  let next = state;
  for (const player of state.players) {
    for (let i = 0; i < count; i++) {
      const pool = { odds: config.startingHandOdds };
      const card = drawCard(pool, cardsOf(next, player.id), rng);
      if (card) next = giveCard(next, player.id, card, "start");
    }
  }
  return next;
};
