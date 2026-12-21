import { describe, expect, it } from "vitest";

import { reduce } from "../engine/reduce";
import type { ActionInput, CardId, GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { doubleGame, type DoubleSetup } from "../fixtures/anim-double";
import { undonePlay } from "./undone-play";

const game = (setup: DoubleSetup) =>
  doubleGame({ doubles: 0, called: "at", ...setup }, "split", 0);
const next = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 0, seed: 1 });
const play = (state: GameState, card: CardId) =>
  next(state, { type: "playCard", player: "nina", card });
/** As storage-undo does: the previous state, with no events. */
const undo = (from: GameState, to: GameState) =>
  undonePlay(publicView(from), publicView({ ...to, events: [] }));

describe("finds an undone play", () => {
  it("of a bet", () => {
    const start = game({ hand: ["x-ray", "all-or-nothing"] });
    expect(undo(play(start, "all-or-nothing"), start)).toEqual({
      card: "all-or-nothing",
      index: 1,
      second: false,
    });
  });

  it("of a Double, and of a second one", () => {
    const start = game({ hand: ["x-ray", "double"] });
    expect(undo(play(start, "double"), start)).toEqual({
      card: "double",
      index: 1,
      second: false,
    });
    const one = game({ doubles: 1, hand: ["double", "x-ray"] });
    expect(undo(play(one, "double"), one)).toEqual({
      card: "double",
      index: 0,
      second: true,
    });
  });

  it("of a bet beside a Double, and of that Double after it", () => {
    const start = game({ hand: ["double", "all-or-nothing"] });
    const one = play(start, "double");
    const two = play(one, "all-or-nothing");
    expect(undo(two, one)?.card).toBe("all-or-nothing");
    expect(undo(one, start)?.card).toBe("double");
  });

  it("each time a card is played, with the same effect id", () => {
    const start = { ...game({ hand: ["double"] }), events: [] };
    const first = play(start, "double");
    const again = play(start, "double");
    expect(again.effects.at(-1)!.id).toBe(first.effects.at(-1)!.id);
    expect(undo(first, start)).not.toBeNull();
    expect(undo(again, start)).not.toBeNull();
  });
});

describe("finds none", () => {
  const bet = play(
    game({ hand: ["all-or-nothing", "x-ray"] }),
    "all-or-nothing",
  );

  it("when a letter, a turn end or an X-Ray is undone", () => {
    const letter = next(bet, { type: "callLetter", letter: "E" });
    const passed = next(game({ hand: ["double"], timeUp: true }), {
      type: "passTurn",
    });
    const xRay = play(bet, "x-ray");
    const shown = next(xRay, { type: "choosePosition", position: 1 });
    expect(undo(letter, bet)).toBeNull();
    expect(undo(passed, game({ hand: ["double"], timeUp: true }))).toBeNull();
    expect(undo(shown, xRay)).toBeNull();
  });

  it("on Cancelar", () => {
    expect(undo(play(bet, "x-ray"), bet)).toBeNull();
  });

  it("when the bet leaves with the turn or the round", () => {
    const wrong = next(bet, { type: "judgeGuess", correct: false });
    const right = next(bet, { type: "judgeGuess", correct: true });
    for (const ended of [wrong, right]) {
      expect(ended.effects).toEqual([]);
      expect(undonePlay(publicView(bet), publicView(ended))).toBeNull();
      expect(undo(bet, ended)).toBeNull();
      // Nor when that is undone and the bet comes back.
      expect(undo(ended, bet)).toBeNull();
    }
  });

  it("when only the clock changed", () => {
    expect(undo(bet, { ...bet, turnTimer: null })).toBeNull();
  });
});
