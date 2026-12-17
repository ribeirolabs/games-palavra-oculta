import type { GameState, Player, PlayerId } from "./types";

/** Every player with the highest score, in turn order. Ties share the win. */
export function winners(players: Player[]): PlayerId[] {
  const top = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === top).map((p) => p.id);
}

/** Ends the game: shows the podium and stops anything that could still act. */
export function toPodium(state: GameState): GameState {
  const ids = winners(state.players);
  return {
    ...state,
    phase: { kind: "podium", winners: ids },
    events: [
      ...state.events,
      { id: state.nextId, kind: "podium", winners: ids },
    ],
    nextId: state.nextId + 1,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    cardDetails: null,
    pendingCards: [],
  };
}
