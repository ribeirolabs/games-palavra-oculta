import { describe, expect, it } from "vitest";
import type { GameState, Player, Timer } from "../types";
import handlers from "./endGame";

const endGame = handlers.endGame;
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
    players: [player("A", 9), player("B", 14)],
    round: null,
    roundNumber: 2,
    turn: { player: "A", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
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

function timer(kind: Timer["kind"], extra: Partial<Timer> = {}): Timer {
  return {
    id: `t-${kind}`,
    kind,
    owner: "A",
    durationMs: 5000,
    endsAt: 5000,
    remainingMs: 5000,
    ...extra,
  };
}

describe("endGame", () => {
  it("ending early goes to the podium", () => {
    const state = game();
    const next = endGame(state);
    expect(next.phase).toEqual({ kind: "podium", winners: ["B"] });
    expect(next.players).toEqual(state.players);
  });

  it("ending early with a tie for first shares the win", () => {
    const next = endGame(game({ players: [player("A", 14), player("B", 14)] }));
    expect(next.phase).toEqual({ kind: "podium", winners: ["A", "B"] });
  });

  it("an endless game ends only this way", () => {
    const state = game({
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
    });
    state.settings.gameEnd = { kind: "endless" };
    expect(endGame(state).phase.kind).toBe("podium");
  });

  it("ending during a defense countdown stops it", () => {
    const next = endGame(
      game({
        phase: {
          kind: "reaction",
          attack: { card: "block", from: "A", target: "B", chain: [] },
        },
        countdown: timer("reaction", {
          onExpire: { type: "letAttackThrough" },
        }),
        pauseReasons: ["reaction"],
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual([]);
  });

  it("ending during the shop stops the shop timer", () => {
    const next = endGame(
      game({
        phase: { kind: "shop", order: ["A", "B"], index: 0, option: null },
        countdown: timer("shop", { onExpire: { type: "shopSkip" } }),
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.countdown).toBeNull();
  });

  it("ending while a card waits for the full-hand choice drops it", () => {
    const next = endGame(
      game({
        pendingCards: [{ id: 3, player: "A", card: "double", source: "prize" }],
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.pendingCards).toEqual([]);
  });

  it("ending a cursed player's game doesn't touch effects", () => {
    const state = game({
      effects: [
        {
          id: 4,
          card: "curse",
          from: "B",
          on: "A",
          sinceRound: 2,
          spent: false,
        },
      ],
    });
    expect(endGame(state).effects).toEqual(state.effects);
  });

  it("there is nothing to end in the lobby", () => {
    const state = game({ phase: { kind: "lobby" } });
    expect(endGame(state)).toBe(state);
  });

  it("ending twice changes nothing", () => {
    const state = game({ phase: { kind: "podium", winners: ["B"] } });
    expect(endGame(state)).toBe(state);
  });
});
