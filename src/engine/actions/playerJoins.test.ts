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
    usedWords: [],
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

  it("a joiner's score ignores away players", () => {
    const state = roundEndState([12, 5, 9]);
    state.players[1]!.away = true;
    expect(join(state).players[3]!.score).toBe(9);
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
    const after = join(before);
    expect(after.players[3]!.hand).toEqual([]);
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

describe("playerJoins, edge cases", () => {
  it("joining is refused in every phase but the end of a round", () => {
    const play = { player: "p1", card: "block" as const };
    const attack = {
      card: "block" as const,
      from: "p1",
      target: "p2",
      chain: [],
    };
    const phases: Phase[] = [
      { kind: "lobby" },
      { kind: "turn" },
      { kind: "choosingTarget", play },
      { kind: "choosingPosition", play },
      { kind: "choosingLetter", play },
      { kind: "choosingSteal", play },
      { kind: "reaction", attack },
      { kind: "choosingRedirectTarget", attack },
      { kind: "afterMiss", player: "p1", cards: [] },
      { kind: "cutInGuess", player: "p2" },
      { kind: "shop", order: ["p1", "p2", "p3"], index: 2, option: "rare" },
      { kind: "podium", winners: ["p1"] },
    ];
    for (const phase of phases) {
      const before = withPhase(phase);
      expect(join(before), phase.kind).toBe(before);
    }
  });

  it("joining works however the round ended", () => {
    const ends = [
      { kind: "guessed", by: "p2" },
      { kind: "completed" },
      { kind: "nobody" },
    ] as const;
    for (const end of ends) {
      const after = join(withPhase({ kind: "roundEnd", end }));
      expect(after.players).toHaveLength(4);
    }
  });

  it("an 8th player can join and a 9th is then refused", () => {
    const eighth = join(roundEndState([1, 2, 3, 4, 5, 6, 7]), "Oito");
    expect(eighth.players).toHaveLength(8);
    expect(join(eighth, "Nove")).toBe(eighth);
  });

  it("a joiner takes a negative last-place score", () => {
    expect(join(roundEndState([4, -3, 0])).players[3]!.score).toBe(-3);
  });

  it("when everyone is tied the joiner starts level with them", () => {
    expect(join(roundEndState([6, 6, 6])).players[3]!.score).toBe(6);
  });

  it("a joiner takes last place's score, not the lowest round points", () => {
    const before = roundEndState([12, 5, 9]);
    before.players[0]!.roundPoints = -2;
    before.players[2]!.roundPoints = 1;
    expect(join(before).players[3]!.score).toBe(5);
  });

  it("two joiners in a row both start at last place, with their own ids", () => {
    const after = join(join(roundEndState([12, 5, 9]), "Rui"), "Tom");
    expect(after.players.map((p) => [p.id, p.name, p.score])).toEqual([
      ["p1", "Bia", 12],
      ["p2", "Leo", 5],
      ["p3", "Nina", 9],
      ["p10", "Rui", 5],
      ["p11", "Tom", 5],
    ]);
    expect(after.nextId).toBe(12);
  });

  it("a joiner goes at the end of the list whoever started the round", () => {
    const before = roundEndState();
    before.round = { ...before.round!, startingPlayer: "p2" };
    const after = join(before);
    expect(after.players.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p10"]);
    expect(after.round).toBe(before.round);
  });

  it("joining doesn't change the state it was given", () => {
    const before = roundEndState();
    before.players[0]!.hand = [
      { card: "shield", faceUp: false, roundsLeft: null },
    ];
    const copy = structuredClone(before);
    const deepFreeze = (o: unknown): void => {
      if (o && typeof o === "object") {
        Object.freeze(o);
        Object.values(o).forEach(deepFreeze);
      }
    };
    deepFreeze(before);
    const after = join(before);
    expect(before).toEqual(copy);
    expect(after.players).not.toBe(before.players);
  });

  it("a joining player needs a name nobody else has", () => {
    const state = roundEndState();
    const taken = state.players[0]!.name;
    for (const name of ["", "   ", taken.toUpperCase(), ` ${taken} `]) {
      expect(join(state, name)).toBe(state);
    }
  });

  it("names clash on joining ignoring case, accents and spaces", () => {
    const base = roundEndState();
    const state = {
      ...base,
      players: [...base.players, player("p4", "Ana Lu", 0)],
    };
    for (const name of ["analu", "Aná Lu"]) {
      expect(join(state, name)).toBe(state);
    }
  });

  it("a joiner's name is saved tidy", () => {
    expect(join(roundEndState(), " Ana   Lu ").players.at(-1)!.name).toBe(
      "Ana Lu",
    );
  });
});
