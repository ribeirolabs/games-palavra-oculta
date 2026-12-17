import type { ActionHandlers, GameState } from "../types";
import { toPodium } from "../winners";

/**
 * rules.md, Game end: checked only at a round end, so the current round is
 * always finished first. `roundNumber` is the round just played.
 */
export function gameIsOver(state: GameState): boolean {
  const { gameEnd } = state.settings;
  switch (gameEnd.kind) {
    case "rounds":
      return state.roundNumber >= gameEnd.rounds;
    case "points":
      return state.players.some((p) => p.score >= gameEnd.target);
    case "endless":
      return false;
  }
}

const handlers = {
  nextRound: (state) => {
    if (state.phase.kind !== "roundEnd" || state.cardDetails !== null) {
      return state;
    }
    // Drops a card still waiting, as an early end does.
    if (gameIsOver(state)) return toPodium(state);
    return state;
  },
} satisfies ActionHandlers;

export default handlers;
