import type { GameState, RoundEnd } from "./types";
import { hiddenCount } from "./word";

/**
 * How the round ends after letters or outs, or `null` while it goes on. A
 * correct guess isn't detected here: its action names the guesser.
 */
export function roundOver(state: GameState): RoundEnd | null {
  const { round } = state;
  if (round === null) return null;
  if (hiddenCount(round.word, round.revealed) === 0) {
    return { kind: "completed" };
  }
  // screens.md: a player who leaves is removed from the game.
  const inGame = state.players.filter((p) => p.status === "playing");
  if (inGame.every((p) => p.out)) return { kind: "nobody" };
  return null;
}
