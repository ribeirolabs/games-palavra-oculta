import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { offerAfterMiss } from "../afterMiss";
import { allCards } from "../cards";
import { afterReveal } from "../getting";
import { reduce } from "../reduce";
import type {
  Action,
  ActionInput,
  CardDefinition,
  GameState,
  Phase,
  Player,
} from "../types";
import { newRound } from "./startRound";

vi.mock("../cards", () => ({
  allCards: vi.fn(() => []),
  getCard: () => undefined,
}));
// No importOriginal: loading the real getting loads reduce, which globs this
// handler before the mock exists.
vi.mock("../getting", () => ({
  afterReveal: vi.fn((state: GameState) => state),
}));
vi.mock("../afterMiss", () => ({ offerAfterMiss: vi.fn(() => null) }));

const meta = { now: 1000, seed: 1 };
const act = (input: ActionInput): Action => ({ ...input, ...meta });
const judge = (correct: boolean, by?: string) =>
  act({ type: "judgeGuess", correct, ...(by ? { by } : {}) });
const typed = (guess: string) => act({ type: "guessWord", guess });

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
const jbc = [0, 2, 6, 8];
const jbca = [...jbc, 1, 7, 9];

/** Ana's turn on "jabuticaba" with `revealed` shown. */
function turn(
  revealed: number[] = jbc,
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [makePlayer("ana", ana), makePlayer("bruno"), makePlayer("carla")],
    round: makeRound({ word: "jabuticaba", revealed }),
    ...overrides,
  });
}

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id);

/** Cards with only the given hooks. */
function useCards(...hooks: Partial<CardDefinition>[]) {
  vi.mocked(allCards).mockReturnValue(hooks as CardDefinition[]);
}

beforeEach(() => {
  vi.mocked(allCards).mockReset().mockReturnValue([]);
  vi.mocked(afterReveal)
    .mockReset()
    .mockImplementation((state) => state);
  vi.mocked(offerAfterMiss)
    .mockReset()
    .mockImplementation(() => null);
});

describe("a correct word guess", () => {
  it("a correct guess scores double the hidden letters", () => {
    const next = reduce(turn(), judge(true));
    expect(player(next, "ana")).toMatchObject({ score: 12, roundPoints: 12 });
  });

  it("a correct guess's round end turns over the letters still hidden", () => {
    const next = reduce(turn(), judge(true));
    expect(next.events.at(-1)).toMatchObject({
      kind: "roundEnded",
      revealed: [1, 3, 4, 5, 7, 9],
    });
  });

  it("guessing later pays less", () => {
    const next = reduce(turn(jbca), judge(true));
    expect(player(next, "ana")?.score).toBe(6);
  });

  it("typed guesses ignore accents and case", () => {
    const state = makeState();
    const next = reduce(state, typed("PAO DE QUEIJO"));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 22 },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
  });

  it("spaces and hyphens don't change a typed guess", () => {
    const next = reduce(makeState(), typed("paodequeijo"));
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("a host-marked guess scores like a typed one", () => {
    const fromTyped = reduce(turn(), typed("Jabuticaba"));
    const fromHost = reduce(turn(), judge(true));
    expect(player(fromHost, "ana")?.score).toBe(12);
    expect(player(fromTyped, "ana")?.score).toBe(12);
  });

  it("a correct guess ends the round with its guesser", () => {
    const next = reduce(turn(), judge(true));
    const end = { kind: "guessed", by: "ana", points: 12 };
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end,
      revealed: [1, 3, 4, 5, 7, 9],
      lastPlayer: "ana",
    });
    expect(next.events).toEqual([
      expect.objectContaining({ kind: "roundEnded", end }),
    ]);
    expect([...(next.round?.revealed ?? [])].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it("the round end tells the word points without the letter points", () => {
    const next = reduce(turn(jbc, { score: 3, roundPoints: 3 }), judge(true));
    const end = { kind: "guessed", by: "ana", points: 12 };
    expect(player(next, "ana")?.roundPoints).toBe(15);
    expect(next.phase).toMatchObject({ kind: "roundEnd", end });
    expect(next.events.at(-1)).toMatchObject({ kind: "roundEnded", end });
  });

  it("the round end tells Double's part of the word", () => {
    useCards({
      scoreGuess: (state, _p, points) => ({ state, points: points * 2 }),
    });
    const double = {
      id: 90,
      card: "double",
      from: "ana",
      on: "ana",
      sinceRound: 1,
      spent: false,
    } as const;
    const next = reduce(turn(jbc, {}, { effects: [double] }), judge(true));
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { points: 24, doublePoints: 12, doubleTimes: 2 },
    });
  });

  it("a correct guess adds 1 to the streak and carries it", () => {
    const state = turn(jbc, { streak: 2 });
    const withBruno = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, streak: 1 } : p,
      ),
    };
    const ended = reduce(withBruno, judge(true));
    expect(player(ended, "ana")?.streak).toBe(3);
    expect(player(ended, "bruno")?.streak).toBe(0);
    const next = newRound(ended, meta);
    expect(player(next, "ana")).toMatchObject({
      streak: 3,
      streakFrozen: true,
    });
  });

  it("getting gets the guess reveal after the streak and the round end, so its cards play after the word", () => {
    vi.mocked(afterReveal).mockImplementation((state) => {
      expect(player(state, "ana")?.streak).toBe(1);
      expect(state.phase.kind).toBe("roundEnd");
      expect(state.events.at(-1)?.kind).toBe("roundEnded");
      return state;
    });
    reduce(turn(), judge(true));
    expect(afterReveal).toHaveBeenCalledOnce();
    expect(vi.mocked(afterReveal).mock.calls[0]?.[1]).toEqual({
      player: "ana",
      positions: [1, 3, 4, 5, 7, 9],
      source: "guess",
    });
  });

  it("guess hooks change the points", () => {
    const seen: [string, number, number | undefined][] = [];
    useCards(
      {
        scoreGuess: (state, p, points) => ({
          state,
          points: p === "ana" ? points * 2 : points,
        }),
      },
      {
        afterGuessScored: (state, guesser, points) => {
          seen.push([guesser, points, player(state, guesser)?.score]);
          return state;
        },
      },
    );
    const next = reduce(turn(), judge(true));
    expect(player(next, "ana")?.score).toBe(24);
    expect(seen).toEqual([["ana", 24, 24]]);
  });

  it("a letter-limited player can still guess", () => {
    const state = turn(
      jbc,
      { wrongLetters: 1 },
      { settings: { ...makeState().settings, maxWrongLetters: 1 } },
    );
    expect(reduce(state, judge(true)).phase.kind).toBe("roundEnd");
  });

  it("guessing outside your turn needs Cut In", () => {
    const state = turn();
    expect(reduce(state, judge(true, "bruno"))).toBe(state);
  });

  it("a blank typed guess is refused", () => {
    const state = turn();
    expect(reduce(state, typed(" - "))).toBe(state);
  });

  it.each<Phase>([
    { kind: "roundEnd", end: { kind: "nobody" } },
    { kind: "afterMiss", player: "ana", cards: [] },
    { kind: "choosingTarget", play: { player: "ana", card: "block" } },
  ])("no guess outside a turn: $kind", (phase) => {
    const state = turn(jbc, {}, { phase });
    expect(reduce(state, judge(true))).toBe(state);
  });

  it("the game waits for a full-hand choice", () => {
    const state = turn(
      jbc,
      {},
      {
        pendingCards: [
          { id: 1, player: "ana", card: "shield", source: "streak" },
        ],
      },
    );
    expect(reduce(state, judge(true))).toBe(state);
  });

  it("no guess while card details are open", () => {
    const state = turn(jbc, {}, { cardDetails: { owner: "ana", index: 0 } });
    expect(reduce(state, judge(true))).toBe(state);
    expect(reduce(state, typed("jabuticaba"))).toBe(state);
  });
});

describe("a wrong word guess", () => {
  it("a wrong guess passes the turn", () => {
    const next = reduce(turn(jbc, { streak: 2, score: 5 }), judge(false));
    expect(player(next, "ana")).toMatchObject({
      wrongGuesses: 1,
      streak: 0,
      score: 5,
    });
    expect(next.turn?.player).toBe("bruno");
  });

  it("a wrong typed guess is a miss", () => {
    const fromTyped = reduce(makeState(), typed("pao de queixo"));
    const fromHost = reduce(makeState(), judge(false));
    expect(fromTyped.players).toEqual(fromHost.players);
    expect(fromTyped.turn).toEqual(fromHost.turn);
  });

  it("the limit puts a player out", () => {
    const next = reduce(turn(jbc, { wrongGuesses: 1 }), judge(false));
    expect(player(next, "ana")).toMatchObject({ wrongGuesses: 2, out: true });
    expect(next.turn?.player).toBe("bruno");
  });

  it("below the limit the player stays in", () => {
    const next = reduce(turn(), judge(false));
    expect(player(next, "ana")).toMatchObject({ wrongGuesses: 1, out: false });
  });

  it("a card can raise the limit", () => {
    useCards({
      maxWrongGuesses: (_, p, base) => (p === "ana" ? base + 1 : base),
    });
    const next = reduce(turn(jbc, { wrongGuesses: 1 }), judge(false));
    expect(player(next, "ana")).toMatchObject({ wrongGuesses: 2, out: false });
  });

  it("the miss hook runs after the guess is counted", () => {
    const seen: (number | undefined)[] = [];
    useCards({
      guessMissed: (state, p) => {
        seen.push(player(state, p)?.wrongGuesses);
        return {
          ...state,
          players: state.players.map((q) =>
            q.id === p ? { ...q, roundPoints: 0 } : q,
          ),
        };
      },
    });
    const next = reduce(turn(jbc, { roundPoints: 4 }), judge(false));
    expect(seen).toEqual([1]);
    expect(player(next, "ana")?.roundPoints).toBe(0);
  });

  it("the last player out ends the round with nobody", () => {
    const state = turn(jbc, { wrongGuesses: 1, score: 4, roundPoints: 4 });
    const othersOut = {
      ...state,
      players: state.players.map((p) =>
        p.id === "ana" ? p : { ...p, out: true },
      ),
    };
    const next = reduce(othersOut, judge(false));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: [1, 3, 4, 5, 7, 9],
      lastPlayer: "ana",
    });
    expect(player(next, "ana")).toMatchObject({ score: 4, roundPoints: 4 });
    expect(offerAfterMiss).not.toHaveBeenCalled();
  });

  it("the pause after a miss comes before the pass", () => {
    const marked = makeState({ nextId: 99 });
    vi.mocked(offerAfterMiss).mockReturnValue(marked);
    const next = reduce(turn(), judge(false));
    expect(next).toMatchObject({ nextId: 99 });
    const [given, guesser] = vi.mocked(offerAfterMiss).mock.calls[0] ?? [];
    expect(guesser).toBe("ana");
    expect(player(given!, "ana")?.wrongGuesses).toBe(1);
  });
});

describe("a Cut In guess", () => {
  /** Bruno guesses with Cut In during ana's turn, before her first letter. */
  function cutIn(bruno: Partial<Player> = {}): GameState {
    const state = turn(
      jbc,
      { streak: 2 },
      {
        phase: { kind: "cutInGuess", player: "bruno" },
        turnTimer: {
          id: "t1",
          kind: "turn",
          owner: "ana",
          durationMs: 60000,
          endsAt: null,
          remainingMs: 30000,
        },
      },
    );
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, ...bruno } : p,
      ),
    };
  }

  it("a correct Cut In guess wins the round for the guesser", () => {
    const next = reduce(cutIn(), judge(true));
    expect(player(next, "bruno")?.score).toBe(12);
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno", points: 12 },
      revealed: [1, 3, 4, 5, 7, 9],
      lastPlayer: "ana",
    });
  });

  it("a Cut In miss counts for the guesser and the turn continues", () => {
    const state = cutIn();
    const next = reduce(state, judge(false));
    expect(player(next, "bruno")?.wrongGuesses).toBe(1);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn).toBe(state.turn);
    expect(next.turnTimer).toBe(state.turnTimer);
    expect(player(next, "ana")?.streak).toBe(2);
    expect(offerAfterMiss).not.toHaveBeenCalled();
  });

  it("a Cut In miss can put the guesser out", () => {
    const next = reduce(cutIn({ wrongGuesses: 1 }), judge(false));
    expect(player(next, "bruno")).toMatchObject({ wrongGuesses: 2, out: true });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
  });

  it("only the Cut In player can guess in it", () => {
    const state = cutIn();
    expect(reduce(state, judge(true, "carla"))).toBe(state);
    expect(reduce(state, judge(true, "ana"))).toBe(state);
  });

  it("no Cut In guess while card details are open", () => {
    const state = { ...cutIn(), cardDetails: { owner: "ana", index: 0 } };
    expect(reduce(state, judge(true))).toBe(state);
    expect(reduce(state, typed("jabuticaba"))).toBe(state);
  });
});
