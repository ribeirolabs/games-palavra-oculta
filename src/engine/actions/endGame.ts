import type { ActionHandlers, GameState } from "../types";
import { toPodium } from "../winners";

/** The host ends the game at any moment; the scores are taken as they are. */
function endGame(state: GameState): GameState {
  const { kind } = state.phase;
  if (kind === "lobby" || kind === "podium") return state;
  return toPodium(state);
}

export default { endGame } satisfies ActionHandlers;
