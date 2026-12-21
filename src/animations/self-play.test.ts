import { describe, expect, it } from "vitest";

import { reduce } from "../engine/reduce";
import type { ActionInput, CardId, GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { doubleGame, type DoubleSetup } from "../fixtures/anim-double";
import { up } from "../fixtures/wire-reaction";
import { selfPlay } from "./self-play";

const game = (setup: DoubleSetup) =>
  doubleGame({ doubles: 0, called: "at", ...setup }, "split", 0);
const next = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 0, seed: 1 });
const play = (state: GameState, card: CardId) =>
  next(state, { type: "playCard", player: "nina", card });
const miss = (state: GameState, letter: "B" | "C" = "B") =>
  next(state, { type: "callLetter", letter });
const scene = (before: GameState, after: GameState) =>
  selfPlay(publicView(before), publicView(after));
/** As storage-undo does: the previous state, with no events. */
const undo = (from: GameState, to: GameState) =>
  scene(from, { ...to, events: [] });
/** Nina gets `card`, as a letter that earns it would give it. */
const give = (state: GameState, card: CardId): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "nina" ? { ...p, hand: [...p.hand, up(card)] } : p,
  ),
});
const brief = (found: ReturnType<typeof selfPlay>) =>
  found && {
    card: found.card,
    player: found.player,
    index: found.index,
    held: found.held,
    waiting: found.waiting,
  };

describe("finds Second Chance played", () => {
  it("after a wrong letter", () => {
    const paused = miss(game({ hand: ["x-ray", "second-chance", "block"] }));
    expect(paused.phase.kind).toBe("afterMiss");
    expect(brief(scene(paused, play(paused, "second-chance")))).toEqual({
      card: "second-chance",
      player: "nina",
      index: 1,
      held: 2,
      waiting: { double: null, bet: null },
    });
  });

  it("after a wrong word guess", () => {
    const paused = next(game({ hand: ["second-chance"] }), {
      type: "judgeGuess",
      correct: false,
    });
    expect(scene(paused, play(paused, "second-chance"))?.card).toBe(
      "second-chance",
    );
  });
});

describe("finds no Second Chance", () => {
  const paused = miss(game({ hand: ["x-ray", "second-chance"] }));

  it("on Não usar", () => {
    expect(scene(paused, next(paused, { type: "declineAfterMiss" }))).toBe(
      null,
    );
  });

  it("when its play is undone", () => {
    expect(undo(play(paused, "second-chance"), paused)).toBeNull();
  });

  it("when a letter that earned another one is undone", () => {
    const played = play(paused, "second-chance");
    const earned = give(
      next(played, { type: "callLetter", letter: "R" }),
      "second-chance",
    );
    expect(publicView(played).lastCard).toBe("second-chance");
    expect(undo(earned, played)).toBeNull();
  });

  it("when a later miss is undone, after the card came back", () => {
    const again = give(play(paused, "second-chance"), "second-chance");
    const missed = miss(again, "C");
    expect(missed.phase.kind).toBe("afterMiss");
    expect(publicView(again).lastCard).toBe("second-chance");
    expect(undo(missed, again)).toBeNull();
  });
});

describe("finds Extra Life played", () => {
  it("from the middle of the hand", () => {
    const start = game({ hand: ["x-ray", "extra-life", "block"] });
    const found = scene(start, play(start, "extra-life"));
    expect(brief(found)).toEqual({
      card: "extra-life",
      player: "nina",
      index: 1,
      held: 2,
      waiting: { double: null, bet: null },
    });
  });

  it("a second time, from 3 to 4", () => {
    const start = game({ hand: ["extra-life", "x-ray"] });
    const one = give(play(start, "extra-life"), "extra-life");
    const two = play(one, "extra-life");
    const limit = (state: GameState) =>
      publicView(state).players.find((p) => p.id === "nina")!.maxWrongGuesses;
    expect([limit(start), limit(one), limit(two)]).toEqual([2, 3, 4]);
    expect(scene(start, play(start, "extra-life"))).not.toBeNull();
    expect(scene(one, two)?.index).toBe(1);
  });

  it("beside a waiting Double, counting only the hand's places", () => {
    const start = game({ doubles: 1, hand: ["extra-life", "x-ray"] });
    const found = scene(start, play(start, "extra-life"));
    expect(found?.waiting.double?.slot).toBe(0);
    expect(found?.index).toBe(0);
    expect(found?.held).toBe(1);
  });
});

describe("finds no Extra Life", () => {
  const start = game({ hand: ["x-ray", "extra-life"] });
  const played = play(start, "extra-life");

  it("when its play is undone", () => {
    expect(undo(played, start)).toBeNull();
  });

  it("when a letter that earned another one is undone", () => {
    const earned = give(
      next(played, { type: "callLetter", letter: "R" }),
      "extra-life",
    );
    expect(undo(earned, played)).toBeNull();
  });
});

describe("finds none", () => {
  const start = game({ hand: ["x-ray", "extra-life"] });

  it("for another card, a pass or a new round", () => {
    const xRay = play(start, "x-ray");
    const late = game({ hand: ["extra-life"], timeUp: true });
    const passed = next(late, { type: "passTurn" });
    const won = next(start, { type: "judgeGuess", correct: true });
    expect(scene(start, xRay)).toBeNull();
    expect(scene(late, passed)).toBeNull();
    expect(scene(won, next(won, { type: "nextRound" }))).toBeNull();
  });
});
