import { config } from "../config";
import { defenses, drawCard } from "../deck";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { CardId } from "../types";
import type { GiveCards } from "./index";

/**
 * Gives the last-place player a card before each round from round 2 on.
 * Players tied for last each get one, with no chance of rare; nobody does
 * when every score is equal. A player who joined is left out until they have
 * played one full round. `state.roundNumber` is the round just played.
 */
export const lastPlaceCard: GiveCards = (state, meta) => {
  const upcoming = state.roundNumber + 1;
  if (upcoming < config.lastPlaceFromRound) return state;

  const eligible = state.players.filter((p) => p.joinedRound + 2 <= upcoming);
  const lowest = Math.min(...eligible.map((p) => p.score));
  const last = eligible.filter((p) => p.score === lowest);
  if (eligible.length < 2 || last.length === eligible.length) return state;

  const tied = last.length > 1;
  const rng = createRng(meta.seed, "last-place");

  return last.reduce((next, { id }) => {
    const exclude = cardsOf(next, id);
    let card: CardId | null = null;
    if (!tied && rng() < config.lastPlaceRareChance) {
      card = drawCard({ odds: { rare: 1 } }, exclude, rng);
    }
    if (!card) {
      const holdsDefense = exclude.some((c) =>
        (defenses as readonly CardId[]).includes(c),
      );
      card = holdsDefense
        ? drawCard({ odds: { common: 1 }, only: "notDefense" }, exclude, rng)
        : drawCard({ odds: config.defenseOdds, only: "defense" }, exclude, rng);
    }
    return card ? giveCard(next, id, card, "lastPlace") : next;
  }, state);
};
