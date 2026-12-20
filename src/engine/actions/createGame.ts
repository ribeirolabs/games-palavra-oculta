import { dealStartingHands } from "../getting";
import { reduce } from "../reduce";
import type { ActionHandlers, ActionMeta, GameState } from "../types";
import { canStartGame } from "./lobby";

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
    // screens.md: no checked words on the single screen, where the host may
    // play. `usedWords` stays: every way into the lobby clears it.
    words: state.settings.screenMode === "single" ? undefined : state.words,
    turn: null,
    effects: [],
    pendingCards: [],
    heldBack: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
  };
  return dealStartingHands(game, meta);
}

const handlers = {
  // One action builds the game and starts round 1: no in-between state on the
  // TV, and one undo goes back to the lobby. reduce clears the deal's events,
  // so the starting hands don't animate. Each draw uses its own rng stream, so
  // sharing the seed is safe.
  createGame: (state, { now, seed }) => {
    if (!canStartGame(state)) return state;
    const meta = { now, seed };
    return reduce(buildGame(state, meta), { type: "startRound", ...meta });
  },
} satisfies ActionHandlers;

export default handlers;
