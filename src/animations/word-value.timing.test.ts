import { describe, expect, it } from "vitest";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { doubleGame } from "../fixtures/anim-double";
import { LANDS_AT } from "./anim-played-card.timing";
import { COUNT, COUNT_ENDS, countAt, countLook } from "./word-value.timing";

const start = doubleGame(
  { doubles: 0, called: "at", hand: ["double", "all-or-nothing"] },
  "split",
  0,
);
const play = (card: "double" | "all-or-nothing"): ActionInput => ({
  type: "playCard",
  player: "nina",
  card,
});
const next = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 0, seed: 1 });
const at = (before: GameState, state: GameState) =>
  countAt(publicView(before), publicView(state));

describe("when the word's value counts", () => {
  it("counts up once a played bet's or Double's icon lands", () => {
    const bet = next(start, play("all-or-nothing"));
    expect(at(start, bet)).toBe(LANDS_AT);
    expect(at(bet, next(bet, play("double")))).toBe(LANDS_AT);
  });

  it("counts again when the card is undone and played again", () => {
    const undone = { ...start, events: [] };
    expect(at(undone, next(undone, play("double")))).toBe(LANDS_AT);
  });

  it("changes at once on an undo and on a letter", () => {
    const bet = next(start, play("all-or-nothing"));
    expect(at(bet, { ...start, events: [] })).toBeNull();
    expect(at(bet, next(bet, { type: "callLetter", letter: "E" }))).toBeNull();
  });
});

describe("the count", () => {
  const from = { value: 8, width: 20, grow: 1 };
  const to = { value: 24, width: 41 };
  const look = (t: number) => countLook(t, from, to);

  it("starts from the number on screen and ends on the new one", () => {
    expect(look(0)).toEqual(from);
    expect(look(COUNT).value).toBe(24);
    expect(look(COUNT_ENDS)).toEqual({ ...to, grow: 1 });
  });

  it("never goes back, and has its whole width before it gains a digit", () => {
    for (let t = 0; t < COUNT_ENDS; t += 0.01) {
      expect(look(t + 0.01).value).toBeGreaterThanOrEqual(look(t).value);
      if (look(t).value > 9) expect(look(t).width).toBeCloseTo(41, 0);
    }
  });
});
