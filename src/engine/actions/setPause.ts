import { setPauseReason } from "../timer";
import type { ActionHandlers, GameState, PauseReason } from "../types";

// The other reasons belong to their windows, so the host can't clear them.
const hostReasons: readonly PauseReason[] = ["manual", "menu", "peek"];

/** rules.md: pause, the game menu and "see the word" stop every countdown. */
function setPause(
  state: GameState,
  {
    reason,
    paused,
    now,
  }: { reason: PauseReason; paused: boolean; now: number },
): GameState {
  if (!hostReasons.includes(reason)) return state;
  return setPauseReason(state, reason, paused, now);
}

export default { setPause } satisfies ActionHandlers;
