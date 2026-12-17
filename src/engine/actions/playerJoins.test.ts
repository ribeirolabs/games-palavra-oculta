import { describe, expect, it } from "vitest";
import { config } from "../config";
import type { GameState, Phase, Player } from "../types";
import handlers from "./playerJoins";

const { playerJoins } = handlers;

const join = (state: GameState, name = "Rui") =>
  playerJoins(state, { type: "playerJoins", name, now: 0, seed: 0 });

function player(id: string, name: string, score: number): Player {
  return {
    id,
    name,
    score,
    hand: [],
    status: "playing",
    joinedRound: 0,
    streak: 0,
    streakFrozen: false,
    roundPoints: 0,
    wrongGuesses: 0,
    wrongLetters: 0,
    out: false,
  };
}

// Local helper: src/fixtures is being written in parallel.
function roundEndState(scores = [12, 5, 9]): GameState {
  const names = ["Bia", "Leo", "Nina"];
  return {
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    settings: {
      gameEnd: { kind: "rounds", rounds: 10 },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 3,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: config.streakLength.default,
      shopPrices: config.shopPrices,
      hiddenLimit: config.hiddenLimit,
    },
    players: scores.map((score, i) =>
      player(`p${i + 1}`, names[i] ?? `P${i + 1}`, score),
    ),
    round: {
      word: "CASA",
      category: "Lugares",
      prizePosition: null,
      prizeLost: false,
      revealed: [0, 1, 2, 3],
      called: ["C", "A", "S"],
      removed: [],
      banned: [],
      startingPlayer: "p1",
    },
    roundNumber: 3,
    turn: null,
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 10,
  };
}

const withPhase = (phase: Phase): GameState => ({
  ...roundEndState(),
  phase,
});

describe("playerJoins", () => {
  it("a joiner starts with last place's score", () => {
    expect(join(roundEndState([12, 5, 9])).players[3]!.score).toBe(5);
  });

  it("a tie for last gives that score", () => {
    expect(join(roundEndState([7, 7, 10])).players[3]!.score).toBe(7);
  });

  it("a joiner goes last in the turn order", () => {
    const before = roundEndState();
    const after = join(before);
    expect(after.players.map((p) => p.name)).toEqual([
      "Bia",
      "Leo",
      "Nina",
      "Rui",
    ]);
    expect(after.players.slice(0, 3)).toEqual(before.players);
  });

  it("a joiner has no cards", () => {
    const before = roundEndState();
    before.players[0]!.hand = [
      { card: "shield", faceUp: false, roundsLeft: null },
    ];
    before.players[1]!.hand = [{ card: "cut-in", faceUp: true, roundsLeft: 2 }];
    before.pendingCards = [
      { id: 4, player: "p2", card: "block", source: "lastPlace" },
    ];
    const after = join(before);
    expect(after.players[3]!.hand).toEqual([]);
    expect(after.pendingCards).toEqual(before.pendingCards);
  });

  it("a joiner is marked for the last-place card", () => {
    expect(join(roundEndState()).players[3]!.joinedRound).toBe(3);
  });

  it("a joiner starts clean", () => {
    const after = join(roundEndState());
    expect(after.players[3]).toEqual({
      id: "p10",
      name: "Rui",
      score: 5,
      hand: [],
      status: "playing",
      joinedRound: 3,
      streak: 0,
      streakFrozen: false,
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
    });
    expect(after.nextId).toBe(11);
  });

  it("only the player list changes", () => {
    const before = roundEndState();
    before.effects = [
      {
        id: 7,
        card: "curse",
        from: "p1",
        on: "p2",
        sinceRound: 3,
        spent: false,
      },
    ];
    const after = join(before);
    expect(after).toEqual({
      ...before,
      players: after.players,
      nextId: after.nextId,
    });
  });

  it("joining mid-round is refused", () => {
    const play = { player: "p1", card: "block" as const };
    const phases: Phase[] = [
      { kind: "turn" },
      {
        kind: "reaction",
        attack: { card: "block", from: "p1", target: "p2", chain: [] },
      },
      { kind: "afterMiss", player: "p1", cards: [] },
      { kind: "choosingTarget", play },
    ];
    for (const phase of phases) {
      const before = withPhase(phase);
      expect(join(before)).toBe(before);
    }
  });

  it("joining during the shopping round is refused", () => {
    const before = withPhase({
      kind: "shop",
      order: ["p1", "p2", "p3"],
      index: 0,
      option: null,
    });
    expect(join(before)).toBe(before);
  });

  it("joining in the lobby or at the podium is refused", () => {
    for (const phase of [
      { kind: "lobby" },
      { kind: "podium", winners: ["p1"] },
    ] satisfies Phase[]) {
      const before = withPhase(phase);
      expect(join(before)).toBe(before);
    }
  });

  it("a 9th player is refused", () => {
    const before = roundEndState([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(join(before)).toBe(before);
  });

  it("a place freed by a player who left can be taken", () => {
    const after = join(roundEndState([1, 2, 3, 4, 5, 6, 7]));
    expect(after.players).toHaveLength(8);
    expect(after.players[7]!.name).toBe("Rui");
  });
});
