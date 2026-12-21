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
 * Calling the starred position's letter earns a prize card; X-Ray or a word
 * guess revealing it earns none, and X-Ray also costs it for the round. While a card waits for the player's
 * full-hand choice, the draw is held back, so it leaves out the hand as it is
 * after that choice; engine-resume-after-choice then calls `drawPrize`.
 */
export const prizeCard: GiveCardsOnReveal = (state, reveal, meta) => {
  const round = state.round;
  if (
    !round ||
    round.prizePosition === null ||
    round.prizeLost ||
    reveal.source !== "letter" ||
    !reveal.positions.includes(round.prizePosition)
  )
    return state;

  if (state.pendingCards.some((p) => p.player === reveal.player))
    return {
      ...state,
      heldBack: [
        ...(state.heldBack ?? []),
        { kind: "prizeDraw", player: reveal.player },
      ],
    };

  return drawPrize(state, reveal.player, meta);
};
