import { config } from "./config";
import { timeLeft } from "./timer";
import type { GameState, PublicTimer } from "./types";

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

/**
 * The open pick's window as a timer: the turn timer, ending earlier by the
 * turn time that is left once the window closes. So it drains, stops and
 * resumes with the turn, and never outlives it.
 */
export function cancelWindow(state: GameState): PublicTimer | null {
  const { phase, turn, turnTimer } = state;
  const fromMs = turn?.cancelFromMs ?? null;
  // Only the four picks of a played card have `play`.
  if (!("play" in phase) || !turnTimer || fromMs === null) return null;
  const durationMs = config.cancelWindowSeconds * 1000;
  const after = Math.max(0, fromMs - durationMs);
  const { id, kind, owner, endsAt, heldUntil, remainingMs } = turnTimer;
  return {
    id,
    kind,
    owner,
    durationMs,
    endsAt: endsAt === null ? null : endsAt - after,
    heldUntil,
    remainingMs: Math.min(durationMs, Math.max(0, remainingMs - after)),
  };
}
