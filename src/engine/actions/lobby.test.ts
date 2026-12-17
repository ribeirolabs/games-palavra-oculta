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

function names(state: GameState): string[] {
  return state.players.map((p) => p.name);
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

  it("a new player starts with no score and no cards", () => {
    const state = act(newLobby(), { type: "addPlayer", name: "Bia" });
    expect(state.players).toEqual([
      {
        id: "p1",
        name: "Bia",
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
      },
    ]);
    expect(state.nextId).toBe(2);
  });

  it("players keep the order they were added", () => {
    const state = ["Bia", "Leo", "Nina"].reduce(
      (s, name) => act(s, { type: "addPlayer", name }),
      newLobby(),
    );
    expect(names(state)).toEqual(["Bia", "Leo", "Nina"]);
    expect(new Set(state.players.map((p) => p.id)).size).toBe(3);
  });

  it("a lobby holds at most 8 players", () => {
    const state = lobbyWith(..."ABCDEFGH");
    expect(act(state, { type: "addPlayer", name: "Zé" })).toBe(state);
  });

  it("players are added only in the lobby", () => {
    const state = inPhase(lobbyWith("Bia", "Leo"), "roundEnd");
    expect(act(state, { type: "addPlayer", name: "Nina" })).toBe(state);
  });

  it("a removed player leaves the turn order", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(names(act(state, { type: "removePlayer", player: "p2" }))).toEqual([
      "Bia",
      "Nina",
    ]);
  });

  it("the lobby may drop to no players", () => {
    const state = lobbyWith("Bia");
    expect(act(state, { type: "removePlayer", player: "p1" }).players).toEqual(
      [],
    );
  });

  it("an unknown player can't be removed, moved or renamed", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(act(state, { type: "removePlayer", player: "p9" })).toBe(state);
    expect(act(state, { type: "movePlayer", player: "p9", toIndex: 0 })).toBe(
      state,
    );
    expect(act(state, { type: "renamePlayer", player: "p9", name: "Zé" })).toBe(
      state,
    );
  });

  it("players are removed, moved and renamed only in the lobby", () => {
    const state = inPhase(lobbyWith("Bia", "Leo", "Nina"), "turn");
    expect(act(state, { type: "removePlayer", player: "p1" })).toBe(state);
    expect(act(state, { type: "movePlayer", player: "p1", toIndex: 2 })).toBe(
      state,
    );
    expect(act(state, { type: "renamePlayer", player: "p1", name: "Zé" })).toBe(
      state,
    );
  });

  it("a moved player lands at the chosen position", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(
      names(act(state, { type: "movePlayer", player: "p1", toIndex: 2 })),
    ).toEqual(["Leo", "Nina", "Bia"]);
    expect(
      names(act(state, { type: "movePlayer", player: "p3", toIndex: 0 })),
    ).toEqual(["Nina", "Bia", "Leo"]);
  });

  it("a player can't move outside the list", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(act(state, { type: "movePlayer", player: "p1", toIndex: -1 })).toBe(
      state,
    );
    expect(act(state, { type: "movePlayer", player: "p1", toIndex: 3 })).toBe(
      state,
    );
  });

  it("names are kept as typed", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    const next = act(state, {
      type: "renamePlayer",
      player: "p2",
      name: "Ana ",
    });
    expect(names(next)).toEqual(["Bia", "Ana ", "Nina"]);
    expect(next.players[0]).toBe(state.players[0]);
    expect(next.players[2]).toBe(state.players[2]);
  });

  it("a setting change touches only that setting", () => {
    const state = act(newLobby(), {
      type: "updateSettings",
      settings: { shop: true },
    });
    expect(state.settings).toEqual({ ...defaultSettings, shop: true });
    expect(state.settings.streakLength).toBe(3);
  });

  it("a game end setting is replaced whole", () => {
    const points = act(newLobby(), {
      type: "updateSettings",
      settings: { gameEnd: { kind: "points", target: 50 } },
    });
    expect(points.settings.gameEnd).toEqual({ kind: "points", target: 50 });
    const endless = act(points, {
      type: "updateSettings",
      settings: { gameEnd: { kind: "endless" } },
    });
    expect(endless.settings.gameEnd).toEqual({ kind: "endless" });
  });

  it("the wrong-letter limit can go back to none", () => {
    const limited = act(newLobby(), {
      type: "updateSettings",
      settings: { maxWrongLetters: 5 },
    });
    expect(limited.settings.maxWrongLetters).toBe(5);
    const none = act(limited, {
      type: "updateSettings",
      settings: { maxWrongLetters: null },
    });
    expect(none.settings.maxWrongLetters).toBeNull();
  });

  it("a streak is 3 to 5 long", () => {
    const state = newLobby();
    for (const streakLength of [3, 5]) {
      expect(
        act(state, { type: "updateSettings", settings: { streakLength } })
          .settings.streakLength,
      ).toBe(streakLength);
    }
    for (const streakLength of [2, 6]) {
      expect(
        act(state, { type: "updateSettings", settings: { streakLength } }),
      ).toBe(state);
    }
  });

  it("settings change only in the lobby", () => {
    const state = inPhase(lobbyWith("Bia", "Leo"), "turn");
    expect(
      act(state, { type: "updateSettings", settings: { shop: true } }),
    ).toBe(state);
  });

  it("a game needs 2 players", () => {
    expect(canStartGame(lobbyWith())).toBe(false);
    expect(canStartGame(lobbyWith("Bia"))).toBe(false);
    expect(canStartGame(lobbyWith("Bia", "Leo"))).toBe(true);
    expect(canStartGame(lobbyWith(..."ABCDEFGH"))).toBe(true);
    expect(canStartGame(inPhase(lobbyWith(..."ABCD"), "turn"))).toBe(false);
  });
});
