import { describe, expect, it } from "vitest";

import { WIPED_SCENE_MS } from "../engine/cards/all-or-nothing";
import { reduce } from "../engine/reduce";
import type { ActionInput, GameState, Letter } from "../engine/types";
import { publicView } from "../engine/view";
import { doubleGame, type DoubleSetup } from "../fixtures/anim-double";
import { LANDS_AT } from "./anim-played-card.timing";
import { LANDED_AT } from "./card-details.timing";
import { SLIDE } from "./turn-slide.timing";
import {
  COUNT,
  COUNT_ENDS,
  countLook,
  countsTo,
  type Shown,
} from "./word-value.timing";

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
const undone = (state: GameState) => ({ ...state, events: [] });
const letter = (state: GameState, letter: Letter) =>
  next(state, { type: "callLetter", letter });
const game = (setup: DoubleSetup) =>
  doubleGame({ called: "at", ...setup }, "split", 0);

/** The counts as [seconds, value], with the old value at rest on screen, or `shown`. */
const counts = (
  before: GameState,
  state: GameState,
  shown: Partial<Shown> = {},
) => {
  const [a, b] = [publicView(before), publicView(state)];
  const value = shown.value ?? a.wordValue;
  return countsTo(a, b, { to: value, waits: false, ...shown, value }).map(
    ({ at, value }) => [Number(at.toFixed(3)), value],
  );
};

describe("when the word's value counts", () => {
  const bet = next(start, play("all-or-nothing"));

  it("card played: as its icon lands", () => {
    expect(counts(start, bet)).toEqual([[LANDS_AT, 42]]);
    expect(counts(bet, next(bet, play("double")))).toEqual([[LANDS_AT, 84]]);
  });

  it("card played from its open details: as much later as the card lands", () => {
    const shown = { value: 14, to: 14, waits: false };
    expect(
      countsTo(publicView(start), publicView(bet), shown, LANDED_AT),
    ).toEqual([{ at: LANDED_AT + LANDS_AT, value: 42 }]);
  });

  it("play undone: as the icon leaves, unless it hadn't landed", () => {
    expect(counts(bet, undone(start))).toEqual([[0.05, 14]]);
    expect(
      counts(bet, undone(start), { value: 14, to: 42, waits: true }),
    ).toEqual([]);
  });

  it("played, undone and played again with the same effect id: each time", () => {
    const first = next(undone(start), play("double"));
    const again = next(undone(start), play("double"));
    expect(again.effects).toEqual(first.effects);
    expect(counts(undone(start), first)).toEqual([[LANDS_AT, 28]]);
    expect(counts(first, undone(start))).toEqual([[0.05, 14]]);
    expect(counts(undone(start), again)).toEqual([[LANDS_AT, 28]]);
  });

  it("letter: 0.35 s after its last tile starts to turn", () => {
    expect(counts(start, letter(start, "P"))).toEqual([[1.35, 12]]);
    const three = game({ doubles: 0, called: "atrpm" });
    expect(counts(three, letter(three, "O"))).toEqual([[1.95, 2]]);
    const star = game({ doubles: 0, prizePosition: 4 });
    expect(counts(star, letter(star, "P"))).toEqual([[1.35, 12]]);
  });

  it("X-Ray: as a letter", () => {
    const picking = game({ doubles: 0, picking: true });
    const position = { type: "choosePosition", position: 3 } as const;
    expect(counts(picking, next(picking, position))).toEqual([[1.95, 8]]);
  });

  it("wrong letter that loses the card: as the card drops", () => {
    expect(counts(bet, letter(bet, "Z"))).toEqual([[1.2, 14]]);
    const offer = game({ betSlot: 1, hand: ["second-chance"] });
    expect(counts(offer, letter(offer, "Z"))).toEqual([]);
  });

  describe("bet wiped", () => {
    const miss: ActionInput = { type: "judgeGuess", correct: false };

    it("falls to its third, and again as the Doubles drop", () => {
      const two = game({ doubles: 2, betSlot: 1 });
      expect(counts(two, next(two, miss))).toEqual([
        [0.35, 56],
        [WIPED_SCENE_MS / 1000, 14],
      ]);
      expect(counts(bet, next(bet, miss))).toEqual([[0.35, 14]]);
    });

    it("falls once while Second Chance is offered", () => {
      const two = game({ doubles: 2, betSlot: 1, hand: ["second-chance"] });
      expect(counts(two, next(two, miss))).toEqual([[0.35, 56]]);
    });

    it("doesn't count when it ends the round", () => {
      const last = game({ doubles: 2, betSlot: 1, alone: true });
      expect(counts(last, next(last, miss))).toEqual([]);
    });
  });

  it("turn ends with the card unused: at once", () => {
    const late = game({ betSlot: 1, timeUp: true });
    expect(counts(late, next(late, { type: "passTurn" }))).toEqual([[0, 14]]);
  });

  describe("wrong guess with no bet", () => {
    const miss: ActionInput = { type: "guessWord", guess: "avião" };

    it("the next player's different value shows as the plate leaves, up or down", () => {
      const [a, b] = [publicView(start), publicView(next(start, miss))];
      // No card gives the next player another value today.
      for (const value of [28, 7])
        expect(
          countsTo(
            a,
            { ...b, wordValue: value },
            { value: 14, to: 14, waits: false },
          ),
        ).toEqual([{ value, at: SLIDE.guess }]);
    });

    it("falls at once with a Double that drops", () => {
      const doubled = game({ doubles: 1 });
      expect(counts(doubled, next(doubled, miss))).toEqual([[0, 14]]);
    });
  });

  it("Cut In guess: falls to the cutter's at once, and rises back with no count", () => {
    const own = game({ doubles: 2, betSlot: 1 });
    const cut = undone({
      ...own,
      phase: { kind: "cutInGuess", player: "rui" },
    });
    expect(counts(own, cut)).toEqual([[0, 14]]);
    expect(counts(cut, undone(own))).toEqual([]);
  });

  it("turn player leaves with a bet on: once, to the next player's", () => {
    const left = next(bet, { type: "playerLeaves", player: "nina" });
    expect(counts(bet, left)).toEqual([[0, 14]]);
  });

  it("round over, or a new round: never", () => {
    const over = next(bet, { type: "judgeGuess", correct: true });
    expect(counts(bet, over)).toEqual([]);
    const other = game({ doubles: 0, word: "cinema", called: "ci" });
    expect(counts(bet, { ...other, roundNumber: 4 })).toEqual([]);
  });

  it("the same value, or a rise with no play: never", () => {
    expect(counts(bet, { ...bet, turnTimer: null })).toEqual([]);
    expect(counts(letter(bet, "P"), undone(bet))).toEqual([]);
  });

  it("letter during Joga: from the number on screen, up or down", () => {
    const p = letter(bet, "P");
    expect(counts(bet, p, { value: 14, to: 42, waits: true })).toEqual([
      [1.35, 36],
    ]);
    expect(counts(bet, p, { value: 40, to: 42 })).toEqual([[1.35, 36]]);
  });

  it("starts at once when the scene it waits for is cut short", () => {
    const p = letter(start, "P");
    const waiting = { value: 14, to: 12, waits: true };
    const opened = next(p, {
      type: "openCardDetails",
      details: { owner: "nina", index: 0 },
    });
    expect(counts(p, opened, waiting)).toEqual([[0, 12]]);
    // Not for the clock, nor once it runs.
    expect(counts(p, { ...p, turnTimer: null }, waiting)).toEqual([]);
    expect(counts(p, opened, { ...waiting, value: 13, waits: false })).toEqual(
      [],
    );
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

  it("grows less when it falls", () => {
    expect(look(0.2).grow).toBeCloseTo(1.4);
    expect(countLook(0.2, { ...to, grow: 1 }, from).grow).toBeCloseTo(1.2);
  });

  it("never goes back, and has its whole width before it gains a digit", () => {
    for (let t = 0; t < COUNT_ENDS; t += 0.01) {
      expect(look(t + 0.01).value).toBeGreaterThanOrEqual(look(t).value);
      if (look(t).value > 9) expect(look(t).width).toBeCloseTo(41, 0);
    }
  });
});
