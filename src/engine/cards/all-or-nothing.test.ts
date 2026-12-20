import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { getCard } from "./index";

// Only the real All or Nothing, so no other card's hook changes the points.
vi.mock("./index", async () => {
  const card = (await import("./all-or-nothing")).default;
  return {
    getCard: (id: CardId) => (id === card.id ? card : undefined),
    allCards: () => [card],
  };
});

const act = (input: ActionInput): Action => ({ ...input, now: 1000, seed: 1 });
const play = act({ type: "playCard", player: "ana", card: "all-or-nothing" });
const judge = (correct: boolean) => act({ type: "judgeGuess", correct });
const call = (letter: Letter) => act({ type: "callLetter", letter });

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
const jbc = [0, 2, 6, 8];
const jbct = [...jbc, 4];

/** Ana's turn on "jabuticaba", holding All or Nothing, 4 points this round. */
function turn(
  revealed: number[] = jbc,
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", {
        hand: [toHeldCard("all-or-nothing")],
        score: 30,
        roundPoints: 4,
        ...ana,
      }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    round: makeRound({ word: "jabuticaba", revealed }),
    ...overrides,
  });
}

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;
const effects = (state: GameState) =>
  state.effects.filter((e) => e.card === "all-or-nothing");
/** Gives the turn back to ana, as if the others had played. */
const anaAgain = (state: GameState): GameState => ({
  ...state,
  phase: { kind: "turn" },
  turn: { player: "ana", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
});

describe("all-or-nothing", () => {
  it("is registered as a turn advantage that needs nothing", () => {
    expect(getCard("all-or-nothing")).toMatchObject({
      type: "advantage",
      timing: "turn",
      needs: "nothing",
    });
  });

  it("a correct guess scores triple", () => {
    const next = reduce(reduce(turn(), play), judge(true));
    expect(player(next, "ana")).toMatchObject({ score: 66, roundPoints: 40 });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 36 },
      revealed: expect.any(Array),
    });
  });

  it("a miss wipes the round's points and counts as a wrong guess", () => {
    const next = reduce(reduce(turn(), play), judge(false));
    expect(player(next, "ana")).toMatchObject({
      score: 26,
      roundPoints: 0,
      wrongGuesses: 1,
      out: false,
    });
    expect(next.turn?.player).toBe("bruno");
  });

  it("a miss with no guesses left still wipes, and the player is out", () => {
    const next = reduce(
      reduce(turn(jbc, { wrongGuesses: 1 }), play),
      judge(false),
    );
    expect(player(next, "ana")).toMatchObject({
      score: 26,
      roundPoints: 0,
      out: true,
    });
  });

  it("is used up by the guess", () => {
    const missed = reduce(reduce(turn(), play), judge(false));
    expect(effects(missed)).toEqual([]);
    const next = reduce(anaAgain(missed), judge(true));
    // 6 hidden × 2, not tripled, on top of the wiped 26.
    expect(player(next, "ana").score).toBe(38);
  });

  it("needs at least 1 point this round", () => {
    const state = turn(jbc, { roundPoints: 0 });
    expect(canPlayCard(state, "ana", "all-or-nothing")).toBe(false);
    expect(reduce(state, play)).toBe(state);
    expect(
      canPlayCard(turn(jbc, { roundPoints: 1 }), "ana", "all-or-nothing"),
    ).toBe(true);
  });

  it("needs more than half of the word hidden", () => {
    const half = turn(jbct);
    expect(canPlayCard(half, "ana", "all-or-nothing")).toBe(false);
    expect(reduce(half, play)).toBe(half);
    expect(canPlayCard(turn(), "ana", "all-or-nothing")).toBe(true);
    expect(effects(reduce(turn(), play))).toEqual([
      {
        id: 1,
        card: "all-or-nothing",
        from: "ana",
        on: "ana",
        sinceRound: 1,
        spent: false,
      } satisfies ActiveEffect,
    ]);
  });

  it("a correct letter in the same turn keeps it", () => {
    const lettered = reduce(reduce(turn([0]), play), call("T"));
    expect(player(lettered, "ana").score).toBe(31);
    expect(effects(lettered)).toHaveLength(1);
    const next = reduce(lettered, judge(true));
    expect(player(next, "ana").score).toBe(31 + 48);
  });

  it("the limit is checked again when the guess is made", () => {
    const lettered = reduce(reduce(turn(), play), call("T"));
    const next = reduce(lettered, judge(true));
    expect(player(next, "ana").score).toBe(31 + 10);
    expect(effects(next)).toEqual([]);
  });

  it("a miss once half or less is hidden wipes nothing", () => {
    const lettered = reduce(reduce(turn(), play), call("T"));
    const next = reduce(lettered, judge(false));
    expect(player(next, "ana")).toMatchObject({
      score: 31,
      roundPoints: 5,
      wrongGuesses: 1,
    });
    expect(effects(next)).toEqual([]);
  });

  // A Second Chance keeps the turn, so the miss itself must use it up.
  it("is used up by a miss even when the turn goes on", () => {
    const card = getCard("all-or-nothing")!;
    const above = card.guessMissed!(reduce(turn(), play), "ana");
    expect(effects(above)).toEqual([]);
    expect(player(above, "ana").roundPoints).toBe(0);
    const lettered = reduce(reduce(turn(), play), call("T"));
    const below = card.guessMissed!(lettered, "ana");
    expect(effects(below)).toEqual([]);
    expect(player(below, "ana").roundPoints).toBe(5);
  });

  it("ends with the turn", () => {
    const missed = reduce(reduce(turn(), play), call("Z"));
    expect(missed.turn?.player).toBe("bruno");
    expect(effects(missed)).toEqual([]);
    const next = reduce(anaAgain(missed), judge(true));
    expect(player(next, "ana").score).toBe(30 + 12);
  });

  it("ends when the turn is passed", () => {
    const passed = reduce(reduce(turn(), play), act({ type: "passTurn" }));
    expect(passed.turn?.player).toBe("bruno");
    expect(effects(passed)).toEqual([]);
  });

  it("another player's Cut In guess doesn't use it", () => {
    const played = reduce(turn(), play);
    const cutIn = {
      ...played,
      phase: { kind: "cutInGuess", player: "bruno" },
    } satisfies GameState;
    const next = reduce(cutIn, judge(true));
    expect(player(next, "bruno").score).toBe(12);
    expect(player(next, "ana").score).toBe(30);
  });

  it("ends with the round when unused", () => {
    const next = closeRound(reduce(turn(), play), { kind: "nobody" });
    expect(effects(next)).toEqual([]);
  });

  it("only one at a time", () => {
    const played = reduce(turn(), play);
    expect(getCard("all-or-nothing")!.canPlay(played, "ana")).toBe(false);
  });
});
