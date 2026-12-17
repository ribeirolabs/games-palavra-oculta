import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import type { WordEntry } from "../../words";
import { createRng } from "../rng";
import { reduce } from "../reduce";
import type { CardDefinition, GameState, PlayerId } from "../types";
import { letterAt } from "../word";
import { newRound, pickPrizePosition, pickWord } from "./startRound";

// The word list, replaced per test.
const { list } = vi.hoisted(() => ({ list: [] as WordEntry[] }));
vi.mock("../../words", () => ({ words: list }));

// The registered cards, replaced per test with fakes that only have hooks.
const { cards } = vi.hoisted(() => ({ cards: [] as CardDefinition[] }));
vi.mock("../cards", () => ({ allCards: () => cards }));

const sample: WordEntry[] = [
  { word: "jacaré", category: "animals" },
  { word: "pão de queijo", category: "food" },
  { word: "açaí", category: "food" },
];

function useWords(...entries: WordEntry[]) {
  list.splice(0, list.length, ...entries);
}

beforeEach(() => {
  useWords(...sample);
});

afterEach(() => {
  list.length = 0;
  cards.length = 0;
});

const seeds = (count: number) => Array.from({ length: count }, (_, i) => i);

describe("word and star", () => {
  it("the word comes from the list with its category", () => {
    for (const seed of seeds(20)) {
      expect(sample).toContainEqual(pickWord(createRng(seed), []));
    }
  });

  it("the same seed picks the same word", () => {
    expect(pickWord(createRng(7), [])).toEqual(pickWord(createRng(7), []));
  });

  it("a word never repeats within a game", () => {
    for (const seed of seeds(50)) {
      expect(pickWord(createRng(seed), ["jacaré", "pão de queijo"])).toEqual(
        sample[2],
      );
    }
  });

  it("a list with every word used still gives a word", () => {
    useWords({ word: "onça", category: "animals" });
    expect(pickWord(createRng(0), ["onça"])).toEqual({
      word: "onça",
      category: "animals",
    });
  });

  it("the star is never on a vowel, space or hyphen", () => {
    const word = "pão de queijo";
    for (const seed of seeds(100)) {
      const position = pickPrizePosition(word, createRng(seed));
      expect(position).not.toBeNull();
      const letter = letterAt(word, position ?? -1);
      expect(letter).not.toBeNull();
      expect(["A", "E", "I", "O", "U"]).not.toContain(letter);
      expect([1, 2, 3, 5, 6, 8, 9, 10, 12]).not.toContain(position);
    }
  });

  it("the star never lands on an accented vowel", () => {
    for (const seed of seeds(50)) {
      expect(pickPrizePosition("açaí", createRng(seed))).toBe(1);
    }
  });

  it("a hyphenated word's star skips the hyphen", () => {
    for (const seed of seeds(100)) {
      expect(pickPrizePosition("beija-flor", createRng(seed))).not.toBe(5);
    }
  });

  it("a word with no consonant has no star", () => {
    expect(pickPrizePosition("aí", createRng(0))).toBeNull();
  });
});

const meta = { now: 1000, seed: 3 };

/** In the shop between rounds: the last round was started by `starter`. */
function afterRound(starter: PlayerId, overrides?: Partial<GameState>) {
  return makeState({
    phase: { kind: "shop", order: [], index: 0, option: null },
    round: makeRound({ startingPlayer: starter }),
    turn: null,
    ...overrides,
  });
}

function starterAfter(state: GameState): PlayerId | undefined {
  return newRound(state, meta).round?.startingPlayer;
}

describe("the new round's word", () => {
  it("the word comes from the list with its category", () => {
    for (const seed of seeds(20)) {
      const round = newRound(afterRound("ana"), { now: 1000, seed }).round;
      expect(sample).toContainEqual({
        word: round?.word,
        category: round?.category,
      });
    }
  });

  it("the same seed picks the same word and star", () => {
    const a = newRound(afterRound("ana"), { now: 1000, seed: 7 });
    const b = newRound(afterRound("ana"), { now: 1000, seed: 7 });
    expect(a.round).toEqual(b.round);
  });

  it("the picked word is remembered", () => {
    const next = newRound(afterRound("ana", { usedWords: ["jacaré"] }), meta);
    expect(next.usedWords).toEqual(["jacaré", next.round?.word]);
  });
});

describe("rotation", () => {
  it("the first round starts with the first player", () => {
    const lobby = makeState({
      phase: { kind: "lobby" },
      round: null,
      turn: null,
      roundNumber: 0,
    });
    const next = newRound(lobby, meta);
    expect(next.round?.startingPlayer).toBe("ana");
    expect(next.roundNumber).toBe(1);
  });

  it("the starting player rotates", () => {
    expect(starterAfter(afterRound("ana"))).toBe("bruno");
  });

  it("the rotation wraps", () => {
    expect(starterAfter(afterRound("carla"))).toBe("ana");
  });

  it("whoever won doesn't matter", () => {
    const state = afterRound("ana", {
      phase: { kind: "roundEnd", end: { kind: "guessed", by: "carla" } },
    });
    expect(starterAfter(state)).toBe("bruno");
  });

  it("a starter who left is followed by the player after them", () => {
    // zé sat between ana and bruno; engine-player-leaves moved the seat to ana.
    expect(starterAfter(afterRound("ana"))).toBe("bruno");
  });

  it("an unknown starter falls back to the first player", () => {
    expect(starterAfter(afterRound("zé"))).toBe("ana");
  });
});

describe("players and streaks", () => {
  it("the round starts clean", () => {
    const state = afterRound("ana", {
      round: makeRound({
        revealed: [0, 4],
        called: ["P", "D"],
        removed: ["Z"],
        banned: [{ letter: "Q", by: "bruno" }],
        prizeLost: true,
      }),
    });
    const round = newRound(state, meta).round;
    expect(round).toMatchObject({
      revealed: [],
      called: [],
      removed: [],
      banned: [],
      prizeLost: false,
    });
  });

  it("per-round counters reset", () => {
    const state = afterRound("ana", {
      players: [
        makePlayer("ana"),
        makePlayer("bruno", {
          out: true,
          wrongGuesses: 2,
          wrongLetters: 4,
          roundPoints: 9,
        }),
        makePlayer("carla"),
      ],
    });
    const bruno = newRound(state, meta).players[1];
    expect(bruno).toMatchObject({
      out: false,
      wrongGuesses: 0,
      wrongLetters: 0,
      roundPoints: 0,
    });
  });

  it("scores and hands carry over", () => {
    const hand = [{ card: "x-ray" as const, faceUp: false, roundsLeft: 2 }];
    const players = [
      makePlayer("ana", { score: 10, hand }),
      makePlayer("bruno", { score: 4 }),
      makePlayer("carla"),
    ];
    const next = newRound(afterRound("ana", { players }), meta).players;
    expect(next.map((p) => p.score)).toEqual([10, 4, 0]);
    expect(next[0]?.hand).toEqual(hand);
  });

  it("a carried streak is frozen", () => {
    const players = [
      makePlayer("ana"),
      makePlayer("bruno", { streak: 2 }),
      makePlayer("carla"),
    ];
    const bruno = newRound(afterRound("carla", { players }), meta).players[1];
    expect(bruno).toMatchObject({ streak: 2, streakFrozen: true });
  });

  it("a zero streak isn't frozen", () => {
    const ana = newRound(afterRound("carla"), meta).players[0];
    expect(ana).toMatchObject({ streak: 0, streakFrozen: false });
  });

  it("a Curse carries into the next round", () => {
    const effects = [
      {
        id: 1,
        card: "curse" as const,
        from: "ana",
        on: "bruno",
        sinceRound: 1,
        spent: false,
      },
    ];
    const state = afterRound("ana", { effects });
    expect(newRound(state, meta).effects).toEqual(effects);
  });

  it("a waiting card still waits", () => {
    const pendingCards = [
      {
        id: 2,
        player: "bruno",
        card: "toll" as const,
        source: "shop" as const,
      },
    ];
    const state = afterRound("ana", { pendingCards });
    expect(newRound(state, meta).pendingCards).toEqual(pendingCards);
  });
});

function start(state: GameState, seed = 3): GameState {
  return reduce(state, { type: "startRound", now: 1000, seed });
}

const lobby = (...names: string[]) =>
  makeState({
    phase: { kind: "lobby" },
    round: null,
    turn: null,
    roundNumber: 0,
    players: names.map((name, i) => makePlayer(`p${i}`, { name })),
  });

describe("first turn and action", () => {
  it("the first round starts with the first player", () => {
    const next = start(lobby("Ana", "Bruno"));
    expect(next.round?.startingPlayer).toBe("p0");
    expect(next.turn?.player).toBe("p0");
    expect(next.roundNumber).toBe(1);
  });

  it("a card that skips the starter passes the first turn on", () => {
    cards.push({
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "nothing",
      canPlay: () => false,
      play: (state) => state,
      turnStart: (state, player) => ({ state, skip: player === "bruno" }),
    });
    const next = start(afterRound("ana"));
    expect(next.turn?.player).toBe("carla");
    expect(next.round?.startingPlayer).toBe("bruno");
  });

  it("the starter's own carried streak is live at once", () => {
    const players = [
      makePlayer("ana"),
      makePlayer("bruno"),
      makePlayer("carla", { streak: 2 }),
    ];
    const next = start(afterRound("bruno", { players }));
    expect(next.turn?.player).toBe("carla");
    expect(next.players[2]).toMatchObject({ streak: 2, streakFrozen: false });
  });

  it("the turn timer starts for the first player", () => {
    const timer = start(afterRound("carla")).turnTimer;
    expect(timer).toMatchObject({ owner: "ana", endsAt: 61000 });
  });

  it("a host pause carries over", () => {
    const next = start(afterRound("carla", { pauseReasons: ["manual"] }));
    expect(next.pauseReasons).toEqual(["manual"]);
    expect(next.turnTimer?.endsAt).toBeNull();
  });

  it("a new game starts from the lobby", () => {
    const next = start(lobby("Ana", "Bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.roundNumber).toBe(1);
  });

  it("a lobby that can't start is refused", () => {
    const alone = lobby("Ana");
    expect(start(alone)).toBe(alone);
    const twins = lobby("Ana", "ana ");
    expect(start(twins)).toBe(twins);
  });

  it("the round starts after the shop", () => {
    const state = afterRound("ana");
    const next = start(state);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.roundNumber).toBe(state.roundNumber + 1);
  });

  it("the round can't be started over a round end", () => {
    const state = afterRound("ana", {
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
    });
    expect(start(state)).toBe(state);
  });

  it("the round can't be restarted mid-turn", () => {
    const state = makeState();
    expect(start(state)).toBe(state);
  });
});
