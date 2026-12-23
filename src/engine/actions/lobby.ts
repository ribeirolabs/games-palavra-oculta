import { config, startingCards } from "../config";
import { cleanName, nameIsFree, typedName } from "../names";
import type {
  ActionHandlers,
  GameState,
  Player,
  PlayerId,
  Settings,
} from "../types";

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
  tickSeconds: config.tickSeconds.default,
  startingCards: config.startingCards,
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
    usedWords: [],
  };
}

export { nameIsFree };

export function canStartGame(state: GameState): boolean {
  return (
    state.phase.kind === "lobby" &&
    state.players.length >= config.minPlayers &&
    state.players.length <= config.maxPlayers &&
    state.players.every((p) => nameIsFree(state.players, p.name, p.id))
  );
}

// getting-cards.md: a streak is 3 up to 5 letters. Not config.streakLength.default:
// that the default is also 3 is a coincidence.
const minStreakLength = 3;

const inLobby = (state: GameState) => state.phase.kind === "lobby";

const indexOf = (state: GameState, player: PlayerId) =>
  state.players.findIndex((p) => p.id === player);

const handlers: ActionHandlers = {
  addPlayer(state, { name }) {
    if (
      !inLobby(state) ||
      state.players.length >= config.maxPlayers ||
      !nameIsFree(state.players, name)
    ) {
      return state;
    }
    const player: Player = {
      id: `p${state.nextId}`,
      name: cleanName(name),
      score: 0,
      hand: [],
      joinedRound: state.roundNumber,
      streak: 0,
      streakFrozen: false,
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
    };
    return {
      ...state,
      players: [...state.players, player],
      nextId: state.nextId + 1,
    };
  },

  removePlayer(state, { player }) {
    if (!inLobby(state) || indexOf(state, player) === -1) return state;
    return { ...state, players: state.players.filter((p) => p.id !== player) };
  },

  movePlayer(state, { player, toIndex }) {
    const moving = state.players.find((p) => p.id === player);
    if (
      !inLobby(state) ||
      !moving ||
      !Number.isInteger(toIndex) ||
      toIndex < 0 ||
      toIndex >= state.players.length
    ) {
      return state;
    }
    const players = state.players.filter((p) => p !== moving);
    return { ...state, players: players.toSpliced(toIndex, 0, moving) };
  },

  /**
   * The input dispatches on every key, so a name may be blank or taken for a
   * moment: canStartGame refuses that. Spaces are squeezed and the start
   * trimmed, but one space may stay at the end so "Ana Lu" can be typed;
   * buildGame trims it when the game starts.
   */
  renamePlayer(state, { player, name }) {
    if (!inLobby(state) || indexOf(state, player) === -1) return state;
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === player ? { ...p, name: typedName(name) } : p,
      ),
    };
  },

  /** One level deep: `gameEnd` and `shopPrices` are replaced whole. */
  updateSettings(state, { settings }) {
    if (!inLobby(state)) return state;
    const next = { ...state.settings, ...settings };
    const cards = startingCards(next);
    if (
      !Number.isInteger(next.streakLength) ||
      next.streakLength < minStreakLength ||
      next.streakLength > config.streakLength.max ||
      !Number.isInteger(cards) ||
      cards < 0 ||
      cards > config.handSize ||
      // Only a value it was given: older saves have none.
      (settings.tickSeconds !== undefined &&
        !config.tickSeconds.choices.includes(settings.tickSeconds))
    ) {
      return state;
    }
    return { ...state, settings: next };
  },
};

export default handlers;
