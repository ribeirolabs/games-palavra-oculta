import { describe, expect, it } from "vitest";
import { config } from "../config";
import type { Action, ActionInput, GameState } from "../types";
import handlers, { canStartGame, defaultSettings, newLobby } from "./lobby";

// ponytail: stands in for reduceWith until scaffold-engine merges; same
// "no handler returns the state" rule, minus lastAction and events.
function act(state: GameState, input: ActionInput): GameState {
  const handler = handlers[input.type] as
    ((state: GameState, action: Action) => GameState) | undefined;
  return handler ? handler(state, { ...input, now: 0, seed: 0 }) : state;
}

function lobbyWith(...names: string[]): GameState {
  return {
    ...newLobby(),
    players: names.map((name, i) => ({
      id: `p${i + 1}`,
      name,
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
    nextId: names.length + 1,
  };
}

function inPhase(state: GameState, kind: "turn" | "roundEnd"): GameState {
  const phase: GameState["phase"] =
    kind === "turn" ? { kind } : { kind, end: { kind: "nobody" } };
  return { ...state, phase };
}

describe("lobby", () => {
  it("a new game has the default settings", () => {
    expect(newLobby().settings).toEqual({
      gameEnd: { kind: "rounds", rounds: 10 },
      turnSeconds: 60,
      screenMode: "split",
      shop: false,
      maxWrongGuesses: 2,
      maxWrongLetters: null,
      hints: true,
      streakLength: 3,
      shopPrices: config.shopPrices,
      hiddenLimit: config.hiddenLimit,
    });
    expect(newLobby().settings).toEqual(defaultSettings);
  });

  it("the lobby opens empty", () => {
    expect(newLobby()).toEqual({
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
    });
  });

  it("opening the lobby again keeps its players", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(act(state, { type: "openLobby" })).toBe(state);
  });

  it("opening the lobby never wipes a game", () => {
    const state = inPhase(lobbyWith("Bia", "Leo", "Nina"), "turn");
    expect(act(state, { type: "openLobby" })).toBe(state);
  });

  it("a game needs 2 players", () => {
    expect(canStartGame(lobbyWith())).toBe(false);
    expect(canStartGame(lobbyWith("Bia"))).toBe(false);
    expect(canStartGame(lobbyWith("Bia", "Leo"))).toBe(true);
    expect(canStartGame(lobbyWith(..."ABCDEFGH"))).toBe(true);
    expect(canStartGame(inPhase(lobbyWith(..."ABCD"), "turn"))).toBe(false);
  });
});
