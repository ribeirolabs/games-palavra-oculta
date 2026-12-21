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
    // Double and All or Nothing last only for their turn and Toll for its
    // round, which end here too.
    effects: state.effects.filter(
      (e) =>
        e.card !== "double" && e.card !== "all-or-nothing" && e.card !== "toll",
    ),
    phase: { kind: "podium", winners: ids },
    events: [
      ...state.events,
      { id: state.nextId, kind: "podium", winners: ids },
    ],
    nextId: state.nextId + 1,
    turn: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    cardDetails: null,
    pendingCards: [],
    heldBack: [],
  };
}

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
