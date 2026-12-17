import { dealStartingHands } from "../getting";
import type { ActionHandlers, ActionMeta, GameState } from "../types";

/**
 * A fresh game from the lobby's players and settings, hands dealt, no round
 * started. No phase check: playAgain calls it from the podium too.
 */
export function buildGame(state: GameState, meta: ActionMeta): GameState {
  const game: GameState = {
    ...state,
    phase: { kind: "lobby" },
    // Same order: the lobby order is the turn order (screens.md)
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      score: 0,
      hand: [],
      status: "playing",
      joinedRound: 0,
      streak: 0,
      streakFrozen: false,
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
    })),
    // `null` so the first round starts with the first player
    round: null,
    roundNumber: 0,
    usedWords: [],
    turn: null,
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
  };
  return dealStartingHands(game, meta);
}

const handlers = {} satisfies ActionHandlers;

export default handlers;
