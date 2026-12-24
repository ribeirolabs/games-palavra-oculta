// Sample states for tests and stories. Types and config only, so engine tests
// can import it. Later tasks add `src/fixtures/<task-id>.ts` built from these.
import { config } from "../engine/config";
import { revealSeconds } from "../engine/defenseReveal";
import type {
  GameState,
  Player,
  PlayerId,
  RoundState,
  Settings,
} from "../engine/types";

export const sampleSettings: Settings = {
  // Sample values, not the lobby defaults (engine-lobby owns those)
  gameEnd: { kind: "rounds", rounds: 5 },
  turnSeconds: 60,
  screenMode: "single",
  // The scope's example
  maxWrongGuesses: 2,
  maxWrongLetters: null,
  hints: true,
  shop: false,
  streakLength: config.streakLength.default,
  shopPrices: { ...config.shopPrices },
  tickSeconds: config.tickSeconds.default,
  startingCards: config.startingCards,
};

/** A player added in the lobby. */
export function makePlayer(id: PlayerId, overrides?: Partial<Player>): Player {
  return {
    id,
    name: id,
    score: 0,
    hand: [],
    joinedRound: 0,
    streak: 0,
    streakFrozen: false,
    roundPoints: 0,
    wrongGuesses: 0,
    wrongLetters: 0,
    out: false,
    ...overrides,
  };
}

export function makeRound(overrides?: Partial<RoundState>): RoundState {
  return {
    word: "pão de queijo",
    category: "food",
    prizePosition: null,
    prizeLost: false,
    revealed: [],
    called: [],
    removed: [],
    banned: [],
    startingPlayer: "ana",
    ...overrides,
  };
}

/**
 * A game mid-turn: ana, bruno and carla, ana to play. A lobby state is
 * `makeState({ phase: { kind: "lobby" }, round: null, turn: null, roundNumber: 0 })`.
 */
export function makeState(overrides?: Partial<GameState>): GameState {
  return {
    phase: { kind: "turn" },
    settings: sampleSettings,
    players: [makePlayer("ana"), makePlayer("bruno"), makePlayer("carla")],
    round: makeRound(),
    roundNumber: 1,
    turn: { player: "ana" },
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
    ...overrides,
  };
}

/**
 * How long the defense countdown waits to start, in ms: for `count` face-down
 * defenses, after a pick or after a redirect's scene in the same action.
 */
export const revealWait = (count = 1, after?: "reversed" | "deflected") =>
  Math.round(
    1000 *
      ((after
        ? config.cardWaitSeconds[after]
        : config.defenseRevealSeconds.arrive) +
        revealSeconds(count)),
  );

/** How long the turn timer waits for these scenes of a played card, in ms. */
export const cardWait = (...scenes: (keyof typeof config.cardWaitSeconds)[]) =>
  Math.round(
    1000 * scenes.reduce((sum, s) => sum + config.cardWaitSeconds[s], 0),
  );
