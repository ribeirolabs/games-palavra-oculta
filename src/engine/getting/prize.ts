import { config } from "../config";
import { drawCard } from "../deck";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { ActionMeta, GameState, PlayerId } from "../types";
import type { GiveCardsOnReveal } from "./index";

/**
 * Draws the prize card: an Advantage card, common 60%, uncommon 30%, rare
 * 10%, leaving out the hand and waiting cards as they are now.
 */
export function drawPrize(
  state: GameState,
  player: PlayerId,
  meta: ActionMeta,
): GameState {
  const card = drawCard(
    { odds: config.prizeOdds, only: "advantage" },
    cardsOf(state, player),
    createRng(meta.seed, "prize"),
  );
  return card ? giveCard(state, player, card, "prize") : state;
}

/**
 * Revealing the starred position earns a prize card, unless X-Ray reveals it
 * or has already cost it this round.
 */
export const prizeCard: GiveCardsOnReveal = (state, reveal, meta) => {
  const round = state.round;
  if (
    !round ||
    round.prizePosition === null ||
    round.prizeLost ||
    reveal.source === "x-ray" ||
    !reveal.positions.includes(round.prizePosition)
  )
    return state;

  return drawPrize(state, reveal.player, meta);
};
