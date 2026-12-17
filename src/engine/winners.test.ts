import { describe, expect, it } from "vitest";
import type { GameState, Player } from "./types";
import { toPodium, winners } from "./winners";

function player(id: string, score: number): Player {
  return {
    id,
    name: id,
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
  };
}

function game(overrides: Partial<GameState> = {}): GameState {
  return {
    phase: { kind: "turn" },
    settings: {
      gameEnd: { kind: "rounds", rounds: 5 },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 1,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: 3,
      shopPrices: { defense: 2, common: 2, uncommon: 4, rare: 7 },
      hiddenLimit: 0.5,
    },
    players: [player("A", 12), player("B", 20)],
    round: null,
    roundNumber: 2,
    turn: { player: "A", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 10,
    ...overrides,
  };
}

describe("winners", () => {
  it("the highest score wins", () => {
    expect(winners([player("A", 12), player("B", 20), player("C", 7)])).toEqual(
      ["B"],
    );
  });

  it("players who tie for first share the win", () => {
    expect(
      winners([
        player("A", 20),
        player("B", 12),
        player("C", 20),
        player("D", 3),
      ]),
    ).toEqual(["A", "C"]);
  });

  it("everyone tied shares the win", () => {
    expect(winners([player("A", 0), player("B", 0)])).toEqual(["A", "B"]);
  });

  it("a tie below first doesn't share it", () => {
    expect(
      winners([player("A", 20), player("B", 12), player("C", 12)]),
    ).toEqual(["A"]);
  });

  it("no players gives no winners", () => {
    expect(winners([])).toEqual([]);
  });
});

describe("toPodium", () => {
  it("keeps the final scores", () => {
    const a = player("A", 9);
    a.hand = [{ card: "shield", faceUp: false, roundsLeft: null }];
    const state = game({ players: [a, player("B", 14)] });
    const next = toPodium(state);
    expect(next.players).toEqual(state.players);
    expect(next.round).toBe(state.round);
    expect(next.roundNumber).toBe(state.roundNumber);
  });

  it("stops the timers", () => {
    const next = toPodium(
      game({
        turnTimer: {
          id: "t1",
          kind: "turn",
          owner: "A",
          durationMs: 60000,
          endsAt: 70000,
          remainingMs: 60000,
        },
        countdown: {
          id: "t2",
          kind: "shop",
          owner: "A",
          durationMs: 15000,
          endsAt: 25000,
          remainingMs: 15000,
          onExpire: { type: "shopSkip" },
        },
      }),
    );
    expect(next.turnTimer).toBeNull();
    expect(next.countdown).toBeNull();
  });

  it("clears pauses, card details and waiting cards", () => {
    const next = toPodium(
      game({
        pauseReasons: ["cardDetails"],
        cardDetails: { owner: "A", index: 0 },
        pendingCards: [{ id: 3, player: "A", card: "double", source: "prize" }],
      }),
    );
    expect(next.pauseReasons).toEqual([]);
    expect(next.cardDetails).toBeNull();
    expect(next.pendingCards).toEqual([]);
  });

  it("adds one podium event with the winners and the next id", () => {
    const next = toPodium(game());
    expect(next.phase).toEqual({ kind: "podium", winners: ["B"] });
    expect(next.events).toEqual([{ id: 10, kind: "podium", winners: ["B"] }]);
    expect(next.nextId).toBe(11);
  });
});

describe("winners, edge cases", () => {
  it("a single player wins alone", () => {
    expect(winners([player("A", 0)])).toEqual(["A"]);
  });

  it("eight players all tied share the win", () => {
    const ids = ["A", "B", "C", "D", "E", "F", "G", "H"];
    expect(winners(ids.map((id) => player(id, 7)))).toEqual(ids);
  });

  it("a player who is out of the round can still win the game", () => {
    const out = player("A", 20);
    out.out = true;
    out.wrongGuesses = 1;
    expect(winners([out, player("B", 12)])).toEqual(["A"]);
  });
});

describe("toPodium, edge cases", () => {
  it("doesn't change the state it was given", () => {
    const state = game({
      pauseReasons: ["reaction"],
      cardDetails: { owner: "A", index: 0 },
      pendingCards: [{ id: 3, player: "A", card: "double", source: "prize" }],
    });
    const before = structuredClone(state);
    toPodium(state);
    expect(state).toEqual(before);
  });

  it("the same state always gives the same podium", () => {
    const state = game({ players: [player("A", 5), player("B", 5)] });
    expect(toPodium(state)).toEqual(toPodium(state));
  });
});
