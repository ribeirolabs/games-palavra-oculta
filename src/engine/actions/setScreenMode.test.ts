import { describe, expect, it } from "vitest";
import type { GameState, ScreenMode, Timer } from "../types";
import handlers from "./setScreenMode";

const setScreenMode = handlers.setScreenMode!;

const player = (id: string, score: number): GameState["players"][number] => ({
  id,
  name: id.toUpperCase(),
  score,
  hand: [],
  status: "playing",
  joinedRound: 1,
  streak: 0,
  streakFrozen: false,
  roundPoints: 0,
  wrongGuesses: 0,
  wrongLetters: 0,
  out: false,
});

const pausedTurnTimer: Timer = {
  id: "timer-1",
  kind: "turn",
  owner: "ana",
  durationMs: 30_000,
  endsAt: null,
  remainingMs: 12_000,
};

/** Mid-turn in single mode, with a bit of everything on the table. */
const midGame: GameState = {
  phase: { kind: "turn" },
  settings: {
    gameEnd: { kind: "rounds", rounds: 5 },
    turnSeconds: 30,
    screenMode: "single",
    maxWrongGuesses: 2,
    maxWrongLetters: null,
    hints: true,
    shop: false,
    streakLength: 3,
    shopPrices: { defense: 2, common: 2, uncommon: 4, rare: 7 },
    hiddenLimit: 0.5,
  },
  players: [
    {
      ...player("ana", 7),
      hand: [
        { card: "shield", faceUp: false, roundsLeft: null },
        { card: "x-ray", faceUp: true, roundsLeft: null },
      ],
      streak: 2,
    },
    {
      ...player("bia", 4),
      hand: [{ card: "toll", faceUp: true, roundsLeft: 2 }],
    },
    player("caio", 0),
  ],
  round: {
    word: "BANANA",
    category: "Fruta",
    prizePosition: 3,
    prizeLost: false,
    revealed: [1, 3, 5],
    called: ["A", "E"],
    removed: [],
    banned: [],
    startingPlayer: "bia",
  },
  roundNumber: 2,
  turn: { player: "ana", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
  effects: [
    {
      id: 3,
      card: "curse",
      from: "bia",
      on: "ana",
      sinceRound: 2,
      spent: false,
    },
  ],
  pendingCards: [{ id: 4, player: "caio", card: "double", source: "streak" }],
  cardDetails: { owner: "ana", index: 1 },
  turnTimer: pausedTurnTimer,
  countdown: null,
  pauseReasons: ["menu"],
  events: [],
  lastAction: { type: "callLetter", letter: "A" },
  nextId: 5,
};

const switchTo = (state: GameState, mode: ScreenMode) =>
  setScreenMode(state, { type: "setScreenMode", mode, now: 0, seed: 0 });

const withMode = (state: GameState, mode: ScreenMode): GameState => ({
  ...state,
  settings: { ...state.settings, screenMode: mode },
});

describe("setScreenMode", () => {
  it("switching to split changes only the mode", () => {
    expect(switchTo(midGame, "split")).toEqual(withMode(midGame, "split"));
  });

  it("switching to single changes only the mode", () => {
    const split = withMode(midGame, "split");
    expect(switchTo(split, "single")).toEqual(midGame);
  });

  it("switching to the current mode changes nothing", () => {
    expect(switchTo(midGame, "single")).toBe(midGame);
  });

  it("switching during a defense countdown keeps it", () => {
    const reaction: GameState = {
      ...midGame,
      phase: {
        kind: "reaction",
        attack: { card: "curse", from: "bia", target: "ana", chain: [] },
      },
      countdown: {
        id: "timer-6",
        kind: "reaction",
        owner: "ana",
        durationMs: 4_000,
        endsAt: 3_000,
        remainingMs: 4_000,
        onExpire: { type: "letAttackThrough" },
      },
      pauseReasons: ["reaction"],
    };
    const next = switchTo(reaction, "split");
    expect(next.phase).toEqual(reaction.phase);
    expect(next.countdown).toEqual(reaction.countdown);
    expect(next.settings.screenMode).toBe("split");
  });

  it("switching keeps the timers as they are", () => {
    const running: GameState = {
      ...midGame,
      turnTimer: { ...pausedTurnTimer, endsAt: 20_000, remainingMs: 30_000 },
      pauseReasons: [],
    };
    const fromRunning = switchTo(running, "split");
    expect(fromRunning.turnTimer).toEqual(running.turnTimer);
    expect(fromRunning.pauseReasons).toEqual([]);

    const fromPaused = switchTo(midGame, "split");
    expect(fromPaused.turnTimer).toEqual(pausedTurnTimer);
    expect(fromPaused.pauseReasons).toEqual(["menu"]);
  });

  it("switching in the lobby sets the mode", () => {
    const lobby: GameState = {
      ...midGame,
      phase: { kind: "lobby" },
      round: null,
      turn: null,
      turnTimer: null,
      pauseReasons: [],
    };
    const next = switchTo(lobby, "split");
    expect(next.settings.screenMode).toBe("split");
    expect(next.players).toBe(lobby.players);
  });
});
