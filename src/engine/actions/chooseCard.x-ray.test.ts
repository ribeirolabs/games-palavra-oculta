import { describe, expect, it } from "vitest";
import { makeRound, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import type { GameState } from "../types";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const choosing = (revealed: number[] = []): GameState =>
  makeState({
    phase: { kind: "choosingPosition", play: { player: "ana", card: "x-ray" } },
    round: makeRound({ revealed }),
  });

const choose = (state: GameState, position: number) =>
  reduce(state, { type: "choosePosition", position, now: 500, seed: 9 });

describe("X-Ray through choosePosition", () => {
  it("reveals the chosen position", () => {
    const next = choose(choosing(), 2);
    expect(next.round?.revealed).toEqual([2, 12]);
    expect(next.players[0]?.score).toBe(2);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("can finish the word", () => {
    const next = choose(choosing([0, 1, 4, 5, 7, 8, 9, 10, 11]), 2);
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed" },
      lastPlayer: "ana",
    });
    expect(next.players[0]?.score).toBe(2);
  });

  it("refuses a space and keeps the choice open", () => {
    const state = choosing();
    expect(choose(state, 3)).toBe(state);
  });
});
