import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { roundBands, tilePoints } from "./roundPoints";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  Player,
  PlayerId,
  RoundEnd,
} from "./types";

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9, with J, B and C open: six hidden, so a guess
// is worth 12, or 6 once A is open.

/** Ana's turn. `effects` are [card, from, on], in the order they landed. */
function game(
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
  effects: [card: CardId, from: PlayerId, on: PlayerId][] = [],
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, players[id])),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    effects: effects.map(([card, from, on], i) => ({
      id: 90 + i,
      card,
      from,
      on,
      sinceRound: 1,
      spent: false,
    })),
    nextId: 100,
  });
}

const holding = (...cards: CardId[]) => ({ hand: cards.map(toHeldCard) });
const earned = (points: number) => ({ score: points, roundPoints: points });

const play = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "ana",
  card,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const pass: ActionInput = { type: "passTurn" };
const right: ActionInput = { type: "judgeGuess", correct: true };
const wrong: ActionInput = { type: "judgeGuess", correct: false };

// A turn's length apart, so `passTurn` finds the timer at zero. A refused
// action fails here instead of quietly changing the story.
const run = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, action, i) => {
    const next = reduce(s, { ...action, now: 1000 + i * 100_000, seed: 1 });
    expect(next, `${i}: ${action.type} was refused`).not.toBe(s);
    return next;
  }, state);

function ended(state: GameState) {
  if (state.phase.kind !== "roundEnd") throw new Error("the round goes on");
  return state.phase;
}

/** Every player's bands at the round end. */
const bands = (state: GameState) =>
  Object.fromEntries(
    state.players.map((p) => [p.id, roundBands(p, ended(state).end)]),
  );

const tile = (state: GameState) => {
  const { end, revealed = [] } = ended(state);
  return tilePoints(end, revealed.length);
};

describe("a player's round points by source", () => {
  it("a Double on a letter counts as letters", () => {
    const next = run(
      game({ ana: holding("double") }),
      play("double"),
      call("A"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 12, letters: 6 },
      bruno: {},
      carla: {},
    });
  });

  it("a cursed letter gives no letters band", () => {
    const next = run(game({}, [["curse", "bruno", "ana"]]), call("A"), right);
    expect(bands(next).ana).toStrictEqual({ word: 6 });
  });

  it("X-Ray's points count as letters", () => {
    const next = run(
      game({ ana: holding("x-ray") }),
      play("x-ray"),
      { type: "choosePosition", position: 1 },
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3 });
  });

  it("after All or Nothing wipes the round, only later letters count", () => {
    const wiped = run(
      game({ ana: { ...holding("all-or-nothing"), ...earned(5) } }),
      play("all-or-nothing"),
      wrong,
      pass,
      pass,
    );
    expect(bands(run(wiped, call("A"), right)).ana).toStrictEqual({
      word: 6,
      letters: 3,
    });
    expect(bands(run(wiped, right)).ana).toStrictEqual({ word: 12 });
  });

  it("a Toll player's letters leave out the share", () => {
    const next = run(
      game({ carla: earned(3) }, [["toll", "carla", "ana"]]),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 6 },
      bruno: {},
      carla: { toll: 6, letters: 3 },
    });
  });

  it("several Tolls leave the guesser the rest", () => {
    const two = run(
      game({}, [
        ["toll", "bruno", "ana"],
        ["toll", "carla", "ana"],
      ]),
      right,
    );
    expect(bands(two)).toStrictEqual({
      ana: { word: 3 },
      bruno: { toll: 6 },
      carla: { toll: 3 },
    });
    const same = run(
      game({}, [
        ["toll", "bruno", "ana"],
        ["toll", "bruno", "ana"],
      ]),
      right,
    );
    expect(bands(same)).toStrictEqual({
      ana: { word: 3 },
      bruno: { toll: 9 },
      carla: {},
    });
  });

  it("a Toll player who left still lowers the word band", () => {
    const next = run(game({}, [["toll", "carla", "ana"]]), right, {
      type: "playerLeaves",
      player: "carla",
    });
    expect(bands(next)).toStrictEqual({ ana: { word: 6 }, bruno: {} });
  });

  it("a round nobody guessed shows only letters", () => {
    const completed = run(game(), call("A"), call("U"), call("T"), call("I"));
    expect(ended(completed).end.kind).toBe("completed");
    expect(bands(completed)).toStrictEqual({
      ana: { letters: 6 },
      bruno: {},
      carla: {},
    });
    const out = { wrongGuesses: 1 };
    const nobody = run(
      game({ ana: out, bruno: { ...out, ...earned(2) }, carla: out }),
      wrong,
      wrong,
      wrong,
    );
    expect(ended(nobody).end.kind).toBe("nobody");
    expect(bands(nobody)).toStrictEqual({
      ana: {},
      bruno: { letters: 2 },
      carla: {},
    });
    expect(tile(nobody)).toBeUndefined();
  });

  it("an older save keeps the guesser's points in one band", () => {
    const end: RoundEnd = {
      kind: "guessed",
      by: "ana",
      tolls: [{ player: "carla", points: 6 }],
    };
    expect(roundBands({ id: "ana", roundPoints: 15 }, end)).toStrictEqual({
      word: 15,
    });
    expect(roundBands({ id: "carla", roundPoints: 9 }, end)).toStrictEqual({
      toll: 6,
      letters: 3,
    });
    expect(tilePoints(end, 6)).toBe(2);
  });
});

describe("what each turned tile shows", () => {
  it("each tile shows its part of the word points before any Toll", () => {
    expect(tile(run(game(), right))).toBe(2);
    expect(tile(run(game({}, [["toll", "carla", "ana"]]), right))).toBe(2);
    expect(
      tile(run(game({ ana: holding("double") }), play("double"), right)),
    ).toBe(4);
    const ana = { ...holding("all-or-nothing"), ...earned(5) };
    expect(tile(run(game({ ana }), play("all-or-nothing"), right))).toBe(6);
    const doubles = game({ ana }, [
      ["double", "ana", "ana"],
      ["double", "ana", "ana"],
    ]);
    expect(tile(run(doubles, play("all-or-nothing"), right))).toBe(24);
  });

  it("no hidden letters give no tile points", () => {
    expect(
      tilePoints({ kind: "guessed", by: "ana", points: 12 }, 0),
    ).toBeUndefined();
    expect(tilePoints({ kind: "guessed", by: "ana" }, 0)).toBeUndefined();
  });
});
