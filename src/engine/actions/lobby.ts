import { config } from "../config";
import type { ActionHandlers, GameState, Settings } from "../types";

/** What a new game starts with (screens.md, rules.md, getting-cards.md). */
export const defaultSettings: Settings = {
  gameEnd: { kind: "rounds", rounds: 10 },
  turnSeconds: 60,
  screenMode: "split",
  shop: false,
  maxWrongGuesses: 2,
  maxWrongLetters: null,
  hints: true,
  streakLength: config.streakLength.default,
  shopPrices: config.shopPrices,
  hiddenLimit: config.hiddenLimit,
};

/**
 * The empty lobby. Storage writes this when there is no game record: the
 * `openLobby` action has no handler, so it never wipes a game in progress.
 */
export function newLobby(): GameState {
  return {
    phase: { kind: "lobby" },
    settings: defaultSettings,
    players: [],
    round: null,
    roundNumber: 0,
    turn: null,
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 1,
  };
}

export function canStartGame(state: GameState): boolean {
  return (
    state.phase.kind === "lobby" && state.players.length >= config.minPlayers
  );
}

const handlers: ActionHandlers = {};

export default handlers;
