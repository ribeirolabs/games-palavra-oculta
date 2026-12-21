import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import type { ActionInput, CardId, GameState, PlayerId } from "./types";
import { publicView } from "./view";

// Real cards, played through `reduce`: what the screens show just before a
// correct guess is what that guess scores.
describe("the word's value after real plays", () => {
  const run = (state: GameState, ...inputs: ActionInput[]) =>
    inputs.reduce((s, input) => {
      const next = reduce(s, { ...input, now: 1000, seed: 1 });
      expect(next, `${input.type} was refused`).not.toBe(s);
      return next;
    }, state);
  const play = (card: CardId, player = "ana"): ActionInput => ({
    type: "playCard",
    player,
    card,
  });
  const xRay = (position: number): ActionInput[] => [
    play("x-ray"),
    { type: "choosePosition", position },
  ];
  const value = (state: GameState) => publicView(state).wordValue;
  const score = (state: GameState, id: PlayerId) =>
    state.players.find((p) => p.id === id)?.score ?? NaN;
  const guess: ActionInput = { type: "judgeGuess", correct: true };
  /** ana, with points this round so All or Nothing can be played. */
  const anaHolds = (...cards: CardId[]) => [
    makePlayer("ana", {
      hand: cards.map((card) => toHeldCard(card)),
      score: 3,
      roundPoints: 3,
    }),
    makePlayer("bruno"),
    makePlayer("carla"),
  ];

  // "pão de queijo", 11 letters: P once, O twice.
  it.each([
    ["scores nothing keeps the Double in the value", 0, 40],
    ["scores keeps the Double in the value too", 2, 36],
  ])("an X-Ray that %s", (_, position, points) => {
    const start = makeState({ players: anaHolds("double", "x-ray") });
    const state = run(start, play("double"), ...xRay(position));
    expect(value(state)).toBe(points);
    expect(score(run(state, guess), "ana") - score(state, "ana")).toBe(points);
  });

  it("an X-Ray down to half hidden drops All or Nothing but not the Double", () => {
    const start = makeState({
      players: anaHolds("double", "all-or-nothing", "x-ray"),
      // J, B and C shown: 6 of 10 letters hidden.
      round: makeRound({
        word: "jabuticaba",
        revealed: [0, 2, 6, 8],
        called: ["J", "B", "C"],
      }),
    });
    const bet = run(start, play("double"), play("all-or-nothing"));
    expect(value(bet)).toBe(72);
    const state = run(bet, ...xRay(3));
    expect(value(state)).toBe(20);
    expect(score(run(state, guess), "ana") - score(state, "ana")).toBe(20);
  });

  it("a Toll splits the value shown, Double included", () => {
    const start = makeState({
      players: anaHolds("double"),
      effects: [
        {
          id: 100,
          card: "toll",
          from: "bruno",
          on: "ana",
          sinceRound: 1,
          spent: false,
        },
      ],
    });
    const state = run(start, play("double"));
    expect(value(state)).toBe(44);
    const end = run(state, guess);
    expect(score(end, "ana") - score(state, "ana")).toBe(22);
    expect(score(end, "bruno")).toBe(22);
  });

  it("a player who leaves takes their Double out of the value", () => {
    const start = makeState({ players: anaHolds("double") });
    const state = run(start, play("double"), {
      type: "playerLeaves",
      player: "ana",
    });
    expect(state.turn?.player).toBe("bruno");
    expect(value(state)).toBe(22);
    expect(score(run(state, guess), "bruno")).toBe(22);
  });
});
