import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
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
});

describe("a correct word guess", () => {
  it("a correct guess scores double the hidden letters", () => {
    const next = reduce(turn(), judge(true));
    expect(player(next, "ana")).toMatchObject({ score: 12, roundPoints: 12 });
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
      end: { kind: "guessed", by: "ana" },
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
    const end = { kind: "guessed", by: "ana" };
    expect(next.phase).toEqual({ kind: "roundEnd", end });
    expect(next.events).toEqual([
      expect.objectContaining({ kind: "roundEnded", end }),
    ]);
    expect([...(next.round?.revealed ?? [])].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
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

  it("getting gets the guess reveal after the streak", () => {
    vi.mocked(afterReveal).mockImplementation((state) => {
      expect(player(state, "ana")?.streak).toBe(1);
      expect(state.phase.kind).toBe("turn");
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
