import { timeLeft } from "./timer";
import type { GameState } from "./types";

// cards.md, Choosing a target: Cancelar works for a few seconds of the turn
// timer after the play. Only its start is recorded; the engine refuses nothing.

/** Opens a new cancel window at the turn time left, or none without a turn timer. */
export function startCancelWindow(state: GameState, now: number): GameState {
  const { turn, turnTimer } = state;
  return {
    ...state,
    turn: turn && {
      ...turn,
      cancelFromMs: turnTimer && timeLeft(turnTimer, now),
    },
  };
}
