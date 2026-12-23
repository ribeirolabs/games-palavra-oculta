import { config } from "../config";
import { defenses, drawCard } from "../deck";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { CardId, GameState, PlayerId } from "../types";
import type { GiveCards } from "./index";

/**
 * Who gets the last-place card before the next round, from round 2 on:
 * everyone tied for last, nobody when every score is equal. A player who
 * joined is left out until they have played one full round, and an away one
 * while they are away.
 * `state.roundNumber` is the round just played.
 */
export function lastPlaceRecipients(state: GameState): PlayerId[] {
  const upcoming = state.roundNumber + 1;
  if (upcoming < config.lastPlaceFromRound) return [];

  const eligible = state.players.filter(
    (p) => !p.away && p.joinedRound + 2 <= upcoming,
  );
  const lowest = Math.min(...eligible.map((p) => p.score));
  const last = eligible.filter((p) => p.score === lowest);
  if (eligible.length < 2 || last.length === eligible.length) return [];
  return last.map((p) => p.id);
}

/** Gives each `lastPlaceRecipients` player a card; tied players get no chance of rare. */
export const lastPlaceCard: GiveCards = (state, meta) => {
  const last = lastPlaceRecipients(state);
  if (last.length === 0) return state;

  const tied = last.length > 1;
  const rng = createRng(meta.seed, "last-place");

  return last.reduce((next, id) => {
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

/** The players whose last-place card is on screen until the host continues, or `null`. */
export function lastPlaceHold(state: GameState): PlayerId[] | null {
  const held = state.heldBack?.find((h) => h.kind === "lastPlaceCards");
  return held?.players ?? null;
}
