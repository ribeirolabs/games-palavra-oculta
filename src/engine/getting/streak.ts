import { config } from "../config";
import { drawCard } from "../deck";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { GiveCardsOnReveal } from "./index";

/**
 * A streak at the lobby's length earns an uncommon card, rare 1 time in 3,
 * never a defense (a face-down card would give away which one). The streak
 * goes back to 0 even when no card is left. X-Ray never moves the streak, so
 * its reveals can't find it at the length.
 */
export const streakCard: GiveCardsOnReveal = (state, reveal, meta) => {
  const player = state.players.find((p) => p.id === reveal.player);
  if (!player || player.streak < state.settings.streakLength) return state;

  const reset = {
    ...state,
    players: state.players.map((p) =>
      p.id === player.id ? { ...p, streak: 0 } : p,
    ),
  };
  const card = drawCard(
    {
      odds: {
        uncommon: 1 - config.streakRareChance,
        rare: config.streakRareChance,
      },
      only: "notDefense",
    },
    cardsOf(state, player.id),
    createRng(meta.seed, "streak"),
  );
  return card ? giveCard(reset, player.id, card, "streak") : reset;
};
