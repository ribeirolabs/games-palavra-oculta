import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { ActionInput, CardId, GameState, PlayerId } from "../types";

// Ana's Toll is on Bruno, who plays `card` and then guesses. "jabuticaba" with
// J, B and C revealed leaves six hidden, so a guess is worth 12.
function game(card: CardId): GameState {
  return makeState({
    players: [
      makePlayer("ana"),
      makePlayer("bruno", {
        hand: [toHeldCard(card)],
        score: 5,
        roundPoints: 5,
      }),
    ],
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    turn: { player: "bruno", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    effects: [
      {
        id: 90,
        card: "toll",
        from: "ana",
        on: "bruno",
        sinceRound: 1,
        spent: false,
      },
    ],
  });
}

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 1000, seed: 1 });
const playAndGuess = (card: CardId) =>
  act(act(game(card), { type: "playCard", player: "bruno", card }), {
    type: "judgeGuess",
    correct: true,
  });
const points = (state: GameState, id: PlayerId) => {
  const { score, roundPoints } = state.players.find((p) => p.id === id)!;
  return { score, roundPoints };
};

describe("toll combos", () => {
  it("counts the half after Double", () => {
    const next = playAndGuess("double");
    // 12 doubled is 24.
    expect(points(next, "ana")).toEqual({ score: 12, roundPoints: 12 });
    expect(points(next, "bruno")).toEqual({ score: 17, roundPoints: 17 });
  });

  it("counts the half after All or Nothing", () => {
    const next = playAndGuess("all-or-nothing");
    // 12 tripled is 36; the 5 earned before the guess are not taxed.
    expect(points(next, "ana")).toEqual({ score: 18, roundPoints: 18 });
    expect(points(next, "bruno")).toEqual({ score: 23, roundPoints: 23 });
  });

  it("the round end tells the half taken after Double", () => {
    const next = playAndGuess("double");
    const end = {
      kind: "guessed",
      by: "bruno",
      tolls: [{ player: "ana", points: 12 }],
    };
    expect(next.phase).toMatchObject({ kind: "roundEnd", end });
    expect(next.events).toContainEqual(
      expect.objectContaining({ kind: "roundEnded", end }),
    );
  });
});
