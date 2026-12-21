import type { ActionHandlers, GameState } from "../types";
import { newLobby } from "./lobby";

/**
 * A new lobby with the same players, order and settings. `nextId` stays so a
 * player added now can't reuse an old id.
 */
export function resetToLobby(state: GameState): GameState {
  return {
    ...newLobby(),
    settings: state.settings,
    players: state.players.map(({ id, name }) => ({
      id,
      name,
      score: 0,
      hand: [],
      joinedRound: 0,
      streak: 0,
      streakFrozen: false,
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
    })),
    nextId: state.nextId,
  };
}

const handlers = {
  // screens.md: the podium offers back to lobby, and the words page has Voltar.
  // Both forget the used words (owner decision 30); only Voltar keeps the list,
  // so Começar opens the same one.
  backToLobby: (state) => {
    const { phase } = state;
    if (phase.kind === "podium") return resetToLobby(state);
    if (phase.kind !== "lobby" || !phase.checking) return state;
    return { ...state, phase: { kind: "lobby" }, usedWords: [] };
  },
} satisfies ActionHandlers;

export default handlers;
