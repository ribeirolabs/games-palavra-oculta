import { describe, expect, it } from "vitest";
import { makeRound, makeState } from "../fixtures";
import { closedTilePoints, letterWorth } from "./letterWorth";
import { reduce } from "./reduce";
import type { ActiveEffect, CardId, GameState, Phase } from "./types";
import { publicView } from "./view";

/** Ana's turn on "pão de queijo", with these effects on her. */
function game(cards: CardId[] = [], overrides?: Partial<GameState>): GameState {
  return makeState({
    round: makeRound(),
    effects: cards.map((card, i): ActiveEffect => ({
      id: i + 1,
      card,
      from: card === "curse" ? "bruno" : "ana",
      on: "ana",
      sinceRound: 1,
      spent: false,
    })),
    nextId: 100,
    ...overrides,
  });
}

const both = (state: GameState) => {
  const view = publicView(state);
  return [letterWorth(view), closedTilePoints(view)];
};

describe("what a called letter earns on each position", () => {
  it("nothing without a Double: with no card, with a bet alone, or with no turn", () => {
    expect(both(game())).toEqual([undefined, undefined]);
    expect(both(game(["all-or-nothing"]))).toEqual([undefined, undefined]);
    expect(both(game(["double"], { turn: null }))).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("2 with one Double, 4 with two, and a bet doesn't change it", () => {
    expect(both(game(["double"]))).toEqual([2, 2]);
    expect(both(game(["double", "double"]))).toEqual([4, 4]);
    expect(both(game(["double", "all-or-nothing"]))).toEqual([2, 2]);
  });

  it("nothing while the turn player is cursed", () => {
    expect(both(game(["double", "curse"]))).toEqual([undefined, undefined]);
  });

  it("closed tiles don't show it in a Cut In guess or an X-Ray pick", () => {
    const phases: Phase[] = [
      { kind: "cutInGuess", player: "bruno" },
      { kind: "choosingPosition", play: { player: "ana", card: "x-ray" } },
    ];
    for (const phase of phases)
      expect(both(game(["double"], { phase }))).toEqual([2, undefined]);
  });

  it("is what the letter then pays, and is back after a Curse is lifted", () => {
    // P is on one position.
    const call = (cards: CardId[]) =>
      reduce(game(cards), { type: "callLetter", letter: "P", now: 0, seed: 1 });
    for (const cards of [["double"], ["double", "double"]] as CardId[][])
      expect(call(cards).players[0]!.score).toBe(
        letterWorth(publicView(game(cards))),
      );
    const cursed = call(["double", "curse"]);
    expect(cursed.players[0]!.score).toBe(0);
    expect(letterWorth(publicView(cursed))).toBe(2);
  });
});
