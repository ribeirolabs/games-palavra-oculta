import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import type { WordEntry } from "../../words";
import { config } from "../config";
import { createRng } from "../rng";
import { reduce } from "../reduce";
import type { CardDefinition, GameState, PlayerId } from "../types";
import { passTheTurn } from "../turn";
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

// The real config object; `as const` is only a type, so tests can set it.
const chance = config.prizeStarChance;
function setStarChance(value: number) {
  (config as { prizeStarChance: number }).prizeStarChance = value;
}

beforeEach(() => {
  useWords(...sample);
});

afterEach(() => {
  list.length = 0;
  cards.length = 0;
  setStarChance(chance);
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

  const starOf = (seed: number) =>
    newRound(afterRound("ana"), { now: 1000, seed }).round?.prizePosition;

  it("one seed gives a star", () => {
    // Seed 2 is the first seed from 0 up whose round has a star at 1 / 3.
    const position = starOf(2);
    expect(position).toEqual(expect.any(Number));
    const round = newRound(afterRound("ana"), { now: 1000, seed: 2 }).round;
    const letter = letterAt(round?.word ?? "", position ?? -1);
    expect(letter).not.toBeNull();
    expect(["A", "E", "I", "O", "U"]).not.toContain(letter);
  });

  it("another seed gives none", () => {
    // Seed 0 is the first seed from 0 up whose round has no star at 1 / 3.
    expect(starOf(0)).toBeNull();
  });

  it("about one word in three gets a star", () => {
    const starred = seeds(300).filter((seed) => starOf(seed) !== null);
    const share = starred.length / 300;
    expect(share).toBeGreaterThanOrEqual(0.25);
    expect(share).toBeLessThanOrEqual(0.42);
  });

  it("the chance is read from config", () => {
    setStarChance(1);
    for (const seed of seeds(50)) expect(starOf(seed)).not.toBeNull();
    setStarChance(0);
    for (const seed of seeds(50)) expect(starOf(seed)).toBeNull();
  });

  it("a star from the roll is still never on a vowel", () => {
    useWords({ word: "pão de queijo", category: "food" });
    setStarChance(1);
    for (const seed of seeds(100)) {
      expect([0, 4, 7, 11]).toContain(starOf(seed));
    }
  });

  it("the roll doesn't change the word", () => {
    for (const seed of seeds(50)) {
      const round = newRound(afterRound("ana"), { now: 1000, seed }).round;
      expect(round?.word).toBe(
        pickWord(createRng(seed, "startRound"), []).word,
      );
    }
  });

  it("the same seed rolls the same star", () => {
    for (const seed of seeds(30)) expect(starOf(seed)).toBe(starOf(seed));
  });

  it("a starless round's letters earn no prize card", () => {
    useWords({ word: "pão de queijo", category: "food" });
    setStarChance(0);
    let state = start(afterRound("ana"));
    expect(state.round?.prizePosition).toBeNull();
    const events: GameState["events"] = [];
    for (const letter of ["P", "D", "Q", "J"] as const) {
      state = reduce(state, { type: "callLetter", letter, now: 2000, seed: 1 });
      // The streak card of the third letter waits for Continuar.
      state = continueHeldCards(state, 2000);
      events.push(...state.events);
    }
    expect(state.round?.revealed).toEqual(
      expect.arrayContaining([0, 4, 7, 11]),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ kind: "cardEarned", source: "prize" }),
    );
  });

  it("a starless round's word guess earns no prize card", () => {
    useWords({ word: "pão de queijo", category: "food" });
    setStarChance(0);
    const state = reduce(start(afterRound("ana")), {
      type: "guessWord",
      guess: "pão de queijo",
      now: 2000,
      seed: 1,
    });
    expect(state.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed" },
    });
    expect(state.events).not.toContainEqual(
      expect.objectContaining({ kind: "cardEarned", source: "prize" }),
    );
  });

  it("a word with no consonant has no star even when the roll hits", () => {
    useWords({ word: "aí", category: "food" });
    setStarChance(1);
    const next = start(afterRound("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.round).toMatchObject({ word: "aí", prizePosition: null });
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

  it("an away player's round is started by the next present player", () => {
    const players = [
      makePlayer("ana"),
      makePlayer("bruno", { away: true }),
      makePlayer("carla"),
    ];
    expect(starterAfter(afterRound("ana", { players }))).toBe("carla");
    // The rotation goes on from who started.
    expect(starterAfter(afterRound("carla", { players }))).toBe("ana");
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

  it("a round doesn't start while a card waits", () => {
    const pendingCards = [
      {
        id: 2,
        player: "bruno",
        card: "toll" as const,
        source: "shop" as const,
      },
    ];
    const state = afterRound("ana", { pendingCards });
    expect(start(state)).toBe(state);
  });

  it("a round doesn't start when nobody can play", () => {
    cards.push({
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "nothing",
      canPlay: () => false,
      play: (state) => state,
      turnStart: (state) => ({ state, skip: true }),
    });
    const state = afterRound("ana");
    expect(start(state)).toBe(state);
  });

  it("the round can't be restarted mid-turn", () => {
    const state = makeState();
    expect(start(state)).toBe(state);
  });
});

/** Ends the round and skips to the shop, then starts the next one. */
function nextRound(state: GameState, seed: number): GameState {
  return start(
    {
      ...state,
      phase: { kind: "shop", order: [], index: 0, option: null },
      turn: null,
    },
    seed,
  );
}

/** Plays `seeds.length` rounds from a lobby of `names`. */
function playRounds(names: string[], roundSeeds: number[]): GameState[] {
  const rounds: GameState[] = [];
  let state = start(lobby(...names), roundSeeds[0]);
  rounds.push(state);
  for (const seed of roundSeeds.slice(1)) {
    state = nextRound(state, seed);
    rounds.push(state);
  }
  return rounds;
}

describe("edge cases", () => {
  it("every word is used once before any repeats, whatever the seeds", () => {
    for (const seed of seeds(30)) {
      for (const roundSeeds of [
        [seed, seed + 1, seed + 2],
        [seed, seed, seed],
      ]) {
        const words = playRounds(["Ana", "Bruno"], roundSeeds).map(
          (s) => s.round?.word,
        );
        expect(new Set(words).size).toBe(sample.length);
      }
    }
  });

  it("a round after the list runs out still starts with a listed word", () => {
    const last = playRounds(["Ana", "Bruno"], [1, 2, 3, 4]).at(-1);
    expect(last?.phase).toEqual({ kind: "turn" });
    expect(last?.roundNumber).toBe(4);
    expect(sample.map((e) => e.word)).toContain(last?.round?.word);
    expect(last?.usedWords).toHaveLength(4);
  });

  it("the same seeds replay the same game", () => {
    const a = playRounds(["Ana", "Bruno", "Carla"], [4, 9, 2]);
    const b = playRounds(["Ana", "Bruno", "Carla"], [4, 9, 2]);
    expect(a).toEqual(b);
  });

  it("a word stored decomposed still gets its star on the ç", () => {
    const word = "açaí";
    for (const seed of seeds(50)) {
      expect(pickPrizePosition(word, createRng(seed))).toBe(1);
    }
  });

  it("the star can land on every consonant of a hyphenated phrase", () => {
    // p é - d e - m o l e q u e
    const seen = new Set(
      seeds(300).map((seed) =>
        pickPrizePosition("pé-de-moleque", createRng(seed)),
      ),
    );
    expect([...seen].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([
      0, 3, 6, 8, 10,
    ]);
  });

  it("k and w are consonants and can hold the star", () => {
    const seen = new Set(
      seeds(100).map((seed) => pickPrizePosition("kiwi", createRng(seed))),
    );
    expect(seen).toEqual(new Set([0, 2]));
  });

  it("a word with no consonant starts a round with no star", () => {
    useWords({ word: "aí", category: "food" });
    const next = start(afterRound("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.round).toMatchObject({ word: "aí", prizePosition: null });
  });

  it("the round can't be started from the podium or mid-card", () => {
    const phases: GameState["phase"][] = [
      { kind: "podium", winners: ["ana"] },
      { kind: "afterMiss", player: "ana", cards: [] },
      { kind: "cutInGuess", player: "bruno" },
    ];
    for (const phase of phases) {
      const state = afterRound("ana", { phase });
      expect(start(state)).toBe(state);
    }
  });

  it("a lobby with a blank name is refused", () => {
    const state = lobby("Ana", "  ");
    expect(start(state)).toBe(state);
  });

  it("a full lobby of eight starts with the first player", () => {
    const next = start(lobby("A", "B", "C", "D", "E", "F", "G", "H"));
    expect(next.turn?.player).toBe("p0");
    expect(next.players).toHaveLength(8);
  });

  it("after everyone was out, everyone plays the new round", () => {
    const players = ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { out: true, wrongGuesses: 2 }),
    );
    const next = start(afterRound("carla", { players }));
    expect(next.turn?.player).toBe("ana");
    expect(next.players.every((p) => !p.out && p.wrongGuesses === 0)).toBe(
      true,
    );
  });

  it("a starter who was out last round starts the next one", () => {
    const players = [
      makePlayer("ana"),
      makePlayer("bruno", { out: true }),
      makePlayer("carla"),
    ];
    expect(start(afterRound("ana", { players })).turn?.player).toBe("bruno");
  });

  it("the starter alternates over rounds with two players", () => {
    const starters = playRounds(["A", "B"], [1, 2, 3, 4]).map((s) => [
      s.round?.startingPlayer,
      s.turn?.player,
    ]);
    expect(starters).toEqual([
      ["p0", "p0"],
      ["p1", "p1"],
      ["p0", "p0"],
      ["p1", "p1"],
    ]);
  });

  it("the starter goes round all eight seats and wraps", () => {
    const names = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const starters = playRounds(names, seeds(9)).map((s) => s.turn?.player);
    expect(starters).toEqual([...seeds(8).map((i) => `p${i}`), "p0"]);
  });

  it("a carried streak thaws on its owner's first turn, not before", () => {
    const players = [
      makePlayer("ana"),
      makePlayer("bruno", { streak: 2 }),
      makePlayer("carla"),
    ];
    const started = start(afterRound("carla", { players }));
    expect(started.turn?.player).toBe("ana");
    expect(started.players[1]).toMatchObject({ streak: 2, streakFrozen: true });
    const passed = passTheTurn(started, 2000);
    expect(passed.turn?.player).toBe("bruno");
    expect(passed.players[1]).toMatchObject({ streak: 2, streakFrozen: false });
  });

  it("a starter with a carried streak who is skipped stays frozen", () => {
    cards.push({
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "nothing",
      canPlay: () => false,
      play: (state) => state,
      turnStart: (state, player) => ({ state, skip: player === "carla" }),
    });
    const players = [
      makePlayer("ana"),
      makePlayer("bruno"),
      makePlayer("carla", { streak: 1 }),
    ];
    const next = start(afterRound("bruno", { players }));
    expect(next.turn?.player).toBe("ana");
    expect(next.round?.startingPlayer).toBe("carla");
    expect(next.players[2]).toMatchObject({ streak: 1, streakFrozen: true });
  });
});
