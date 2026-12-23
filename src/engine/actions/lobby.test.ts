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

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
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
      tickSeconds: 10,
      startingCards: 1,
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
      usedWords: [],
    });
  });

  it("a new lobby has used no word", () => {
    expect(newLobby().usedWords).toEqual([]);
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

  it("the clock ticks for one of the choices", () => {
    const state = newLobby();
    expect(state.settings.tickSeconds).toBe(10);
    for (const tickSeconds of [0, 5, 10, 15]) {
      expect(
        act(state, { type: "updateSettings", settings: { tickSeconds } })
          .settings.tickSeconds,
      ).toBe(tickSeconds);
    }
    expect(
      act(state, { type: "updateSettings", settings: { tickSeconds: 7 } }),
    ).toBe(state);
  });

  it("players start with 0 to 3 cards", () => {
    const state = newLobby();
    for (const startingCards of [0, 1, 2, 3]) {
      expect(
        act(state, { type: "updateSettings", settings: { startingCards } })
          .settings.startingCards,
      ).toBe(startingCards);
    }
    for (const startingCards of [-1, 4, 1.5, NaN, Infinity]) {
      expect(
        act(state, { type: "updateSettings", settings: { startingCards } }),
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

  it("a lobby holds at most 8 players, however many are added", () => {
    const state = Array.from({ length: 12 }, (_, i) => `J${i}`).reduce(
      (s, name) => act(s, { type: "addPlayer", name }),
      newLobby(),
    );
    expect(state.players).toHaveLength(8);
    expect(state.nextId).toBe(9);
  });

  it("removing from an empty lobby changes nothing", () => {
    const state = newLobby();
    expect(act(state, { type: "removePlayer", player: "p1" })).toBe(state);
  });

  it("a player added after a removal never reuses an id", () => {
    let state = ["Bia", "Leo", "Nina"].reduce(
      (s, name) => act(s, { type: "addPlayer", name }),
      newLobby(),
    );
    state = act(state, { type: "removePlayer", player: "p3" });
    state = act(state, { type: "addPlayer", name: "Zé" });
    expect(state.players.map((p) => p.id)).toEqual(["p1", "p2", "p4"]);
  });

  it("a full lobby takes a new player once one is removed", () => {
    let state = lobbyWith(..."ABCDEFGH");
    state = act(state, { type: "removePlayer", player: "p1" });
    state = act(state, { type: "addPlayer", name: "Zé" });
    expect(names(state)).toEqual([..."BCDEFGH", "Zé"]);
    expect(new Set(state.players.map((p) => p.id)).size).toBe(8);
  });

  it("a player can move to the last position but not to a fraction or NaN", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(
      names(act(state, { type: "movePlayer", player: "p1", toIndex: 2 })),
    ).toEqual(["Leo", "Nina", "Bia"]);
    for (const toIndex of [1.5, NaN, Infinity, -Infinity, -0.5]) {
      expect(act(state, { type: "movePlayer", player: "p1", toIndex })).toBe(
        state,
      );
    }
  });

  it("moving a player to their own position keeps the order", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    expect(
      names(act(state, { type: "movePlayer", player: "p2", toIndex: 1 })),
    ).toEqual(["Bia", "Leo", "Nina"]);
  });

  it("moving keeps every player exactly once", () => {
    const state = lobbyWith(..."ABCDEFGH");
    for (const player of state.players) {
      for (let toIndex = 0; toIndex < 8; toIndex++) {
        const next = act(state, {
          type: "movePlayer",
          player: player.id,
          toIndex,
        });
        expect(next.players[toIndex]).toBe(player);
        expect(
          [...next.players].sort((a, b) => a.id.localeCompare(b.id)),
        ).toEqual([...state.players].sort((a, b) => a.id.localeCompare(b.id)));
      }
    }
  });

  it("renaming keeps the player's id and place", () => {
    const state = lobbyWith("Bia", "Leo", "Nina");
    const next = act(state, { type: "renamePlayer", player: "p2", name: "Zé" });
    expect(next.players[1]).toEqual({ ...state.players[1], name: "Zé" });
  });

  it("the lobby can't be changed in any other phase", () => {
    const base = lobbyWith("Bia", "Leo", "Nina");
    const phases: GameState["phase"][] = [
      { kind: "turn" },
      { kind: "roundEnd", end: { kind: "nobody" } },
      { kind: "afterMiss", player: "p1", cards: [] },
      { kind: "cutInGuess", player: "p1" },
      { kind: "shop", order: ["p1"], index: 0, option: null },
      { kind: "podium", winners: ["p1"] },
    ];
    const inputs: ActionInput[] = [
      { type: "addPlayer", name: "Zé" },
      { type: "removePlayer", player: "p1" },
      { type: "movePlayer", player: "p1", toIndex: 2 },
      { type: "renamePlayer", player: "p1", name: "Zé" },
      { type: "updateSettings", settings: { shop: true } },
    ];
    for (const phase of phases) {
      const state = { ...base, phase };
      for (const input of inputs) expect(act(state, input)).toBe(state);
      expect(canStartGame(state)).toBe(false);
    }
  });

  it("a streak can't be infinite", () => {
    const state = newLobby();
    for (const streakLength of [Infinity, -Infinity]) {
      expect(
        act(state, { type: "updateSettings", settings: { streakLength } }),
      ).toBe(state);
    }
  });

  it("a refused streak keeps the other settings in the same change", () => {
    const state = newLobby();
    expect(
      act(state, {
        type: "updateSettings",
        settings: { shop: true, streakLength: 6 },
      }),
    ).toBe(state);
  });

  it("lobby actions never change their input", () => {
    const state = deepFreeze(lobbyWith("Bia", "Leo", "Nina"));
    const prices = deepFreeze({ defense: 1, common: 1, uncommon: 1, rare: 1 });
    const inputs: ActionInput[] = [
      { type: "addPlayer", name: "Zé" },
      { type: "removePlayer", player: "p2" },
      { type: "movePlayer", player: "p1", toIndex: 2 },
      { type: "renamePlayer", player: "p1", name: "Zé" },
      { type: "updateSettings", settings: { shopPrices: prices } },
      { type: "updateSettings", settings: { streakLength: 5, shop: true } },
    ];
    for (const input of inputs) expect(() => act(state, input)).not.toThrow();
    expect(config.shopPrices).toEqual({
      defense: 2,
      common: 2,
      uncommon: 4,
      rare: 7,
    });
  });

  it("new prices in one lobby don't leak into the next", () => {
    const first = act(newLobby(), {
      type: "updateSettings",
      settings: { shopPrices: { defense: 9, common: 9, uncommon: 9, rare: 9 } },
    });
    expect(first.settings.shopPrices.rare).toBe(9);
    expect(newLobby().settings.shopPrices).toEqual(config.shopPrices);
    expect(defaultSettings.shopPrices).toEqual({
      defense: 2,
      common: 2,
      uncommon: 4,
      rare: 7,
    });
  });

  it("the same lobby actions give the same lobby", () => {
    const inputs: ActionInput[] = [
      { type: "addPlayer", name: "Bia" },
      { type: "addPlayer", name: "Leo" },
      { type: "addPlayer", name: "Nina" },
      { type: "movePlayer", player: "p3", toIndex: 0 },
      { type: "removePlayer", player: "p2" },
      { type: "addPlayer", name: "Zé" },
      { type: "renamePlayer", player: "p4", name: "José" },
      { type: "updateSettings", settings: { streakLength: 4, shop: true } },
    ];
    const run = () => inputs.reduce(act, newLobby());
    expect(run()).toEqual(run());
    expect(names(run())).toEqual(["Nina", "Bia", "José"]);
  });
  it("a streak can't be a fraction or not a number", () => {
    const state = newLobby();
    for (const streakLength of [NaN, Infinity, -Infinity]) {
      expect(
        act(state, { type: "updateSettings", settings: { streakLength } }),
      ).toBe(state);
    }
  });

  it("a streak can't be cleared", () => {
    const state = newLobby();
    expect(
      act(state, {
        type: "updateSettings",
        settings: { streakLength: undefined },
      }),
    ).toBe(state);
  });

  it("a new player needs a name nobody else has", () => {
    const state = lobbyWith("Bia", "Leo");
    for (const name of ["", "   ", "bia", " Leo "]) {
      expect(act(state, { type: "addPlayer", name })).toBe(state);
    }
    expect(names(act(state, { type: "addPlayer", name: " Nina " }))).toEqual([
      "Bia",
      "Leo",
      "Nina",
    ]);
  });

  it("the game can't start with a blank or repeated name", () => {
    expect(canStartGame(lobbyWith("Bia", "Leo"))).toBe(true);
    expect(canStartGame(lobbyWith("Bia", " "))).toBe(false);
    expect(canStartGame(lobbyWith("Bia", "BIA "))).toBe(false);
  });

  it("names clash in the lobby ignoring case, accents and spaces", () => {
    const state = lobbyWith("Ana Lu");
    for (const name of ["analu", "Aná Lu"]) {
      expect(act(state, { type: "addPlayer", name })).toBe(state);
    }
  });

  it("a renamed clash stops the game from starting", () => {
    const state = act(lobbyWith("Ana Lu", "Bia"), {
      type: "renamePlayer",
      player: "p2",
      name: "ANA LU",
    });
    expect(canStartGame(state)).toBe(false);
  });

  it("a new player's name is saved tidy", () => {
    const next = act(newLobby(), { type: "addPlayer", name: " Ana   Lu " });
    expect(names(next)).toEqual(["Ana Lu"]);
  });

  it("a name being typed keeps the space after a word", () => {
    let state = lobbyWith("Bia");
    state = act(state, { type: "renamePlayer", player: "p1", name: "Ana " });
    expect(names(state)).toEqual(["Ana "]);
    state = act(state, { type: "renamePlayer", player: "p1", name: "Ana L" });
    expect(names(state)).toEqual(["Ana L"]);
  });

  it("a name being typed loses leading and repeated spaces", () => {
    const next = act(lobbyWith("Bia"), {
      type: "renamePlayer",
      player: "p1",
      name: "  Ana   Lu",
    });
    expect(names(next)).toEqual(["Ana Lu"]);
  });

  it("a lobby of 9 can't start", () => {
    expect(canStartGame(lobbyWith(..."ABCDEFGHI"))).toBe(false);
  });

  it("a name being typed loses invisible format characters", () => {
    const next = act(lobbyWith("Bia"), {
      type: "renamePlayer",
      player: "p1",
      name: "\u200bAna\u200d Lu",
    });
    expect(names(next)).toEqual(["Ana Lu"]);
  });
});
