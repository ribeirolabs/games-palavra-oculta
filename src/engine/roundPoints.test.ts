import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { continueStreakCards } from "../fixtures/fix-streak-card-dismiss";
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
// action fails here instead of quietly changing the story. The host presses
// Continuar on every streak card shown.
const run = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, action, i) => {
    const now = 1000 + i * 100_000;
    const next = reduce(s, { ...action, now, seed: 1 });
    expect(next, `${i}: ${action.type} was refused`).not.toBe(s);
    return continueStreakCards(next, now);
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

  it("a save without Double's parts keeps them in the other bands", () => {
    const end: RoundEnd = { kind: "guessed", by: "ana", points: 24 };
    expect(roundBands({ id: "ana", roundPoints: 30 }, end)).toStrictEqual({
      word: 24,
      letters: 6,
    });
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

describe("Double's own band", () => {
  it("Double's part of a letter and of the word goes on its own band", () => {
    const next = run(
      game({ ana: holding("double") }),
      play("double"),
      call("A"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 6, letters: 3, double: 9 },
      bruno: {},
      carla: {},
    });
  });

  it("a letter called before Double isn't doubled", () => {
    const next = run(
      game({ ana: holding("double") }),
      call("A"),
      play("double"),
      call("U"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 4, letters: 4, double: 5 });
  });

  it("the design's example: two Doubles on a letter of 3 and on a word of 8 under a Toll of half", () => {
    const doubles = (state: GameState): GameState => ({
      ...state,
      effects: [
        ...state.effects,
        ...[0, 1].map((i) => ({
          id: 80 + i,
          card: "double" as const,
          from: "ana",
          on: "ana",
          sinceRound: 1,
          spent: false,
        })),
      ],
    });
    // A appears three times: 3 at ×4 is 12.
    const letter = run(doubles(game()), call("A"));
    expect(letter.players[0]).toMatchObject({
      roundPoints: 12,
      doublePoints: 9,
    });
    // U and I first, without Double: four hidden make a word of 8, 32 at ×4.
    const open = run(
      game({}, [["toll", "carla", "ana"]]),
      call("U"),
      call("I"),
    );
    const next = run(doubles(open), right);
    expect(bands(next)).toStrictEqual({
      ana: { word: 4, letters: 2, double: 12 },
      bruno: {},
      carla: { toll: 16 },
    });
  });

  it("two Doubles leave a quarter on the other bands", () => {
    const next = run(
      game({}, [
        ["double", "ana", "ana"],
        ["double", "ana", "ana"],
      ]),
      call("A"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3, double: 27 });
  });

  it("a cursed letter under Double gives Double nothing", () => {
    const next = run(
      game({ ana: holding("double") }, [["curse", "bruno", "ana"]]),
      play("double"),
      call("A"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, double: 6 });
  });

  it("Double ends with the turn", () => {
    const next = run(
      game({ ana: holding("double") }),
      play("double"),
      call("A"),
      wrong,
      pass,
      pass,
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3, double: 3 });
  });

  it("Toll takes from the doubled word, and Double shows what the guesser kept thanks to it", () => {
    const next = run(
      game({}, [
        ["toll", "carla", "ana"],
        ["double", "ana", "ana"],
        ["double", "ana", "ana"],
      ]),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 6, double: 18 },
      bruno: {},
      carla: { toll: 24 },
    });
    expect(ended(next).end).toMatchObject({ doublePoints: 18, doubleTimes: 4 });
  });

  it("with several Tolls, Double's part rounds as the Tolls do", () => {
    const next = run(
      game({ ana: holding("double") }, [
        ["toll", "bruno", "ana"],
        ["toll", "carla", "ana"],
      ]),
      call("A"),
      play("double"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 2, letters: 3, double: 1 },
      bruno: { toll: 6 },
      carla: { toll: 3 },
    });
  });

  it("Tolls that leave Double nothing of the word show no Double step", () => {
    // 8 gives 4, 2 and 1, keeping 1; the plain 4 gives 2, 1 and 0, keeping 1 too.
    const next = run(
      game({ ana: holding("double") }, [
        ["toll", "bruno", "ana"],
        ["toll", "carla", "ana"],
        ["toll", "bruno", "ana"],
      ]),
      call("A"),
      call("U"),
      play("double"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 1, letters: 4 },
      bruno: { toll: 5 },
      carla: { toll: 2 },
    });
    const { end } = ended(next);
    expect(end).not.toHaveProperty("doublePoints");
    expect(end).not.toHaveProperty("doubleTimes");
  });

  it("a Toll player's own Double stays on their band, the share doesn't", () => {
    const next = run(
      game(
        { ana: holding("double"), carla: { ...earned(2), doublePoints: 1 } },
        [["toll", "carla", "ana"]],
      ),
      play("double"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 6, double: 6 },
      bruno: {},
      carla: { toll: 12, letters: 1, double: 1 },
    });
  });

  it("All or Nothing's triple stays on the word band", () => {
    const next = run(
      game({ ana: { ...holding("all-or-nothing", "double"), ...earned(5) } }),
      play("all-or-nothing"),
      play("double"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({
      word: 36,
      letters: 5,
      double: 36,
    });
  });

  it("a miss under All or Nothing wipes Double's part too", () => {
    const ana = {
      ...holding("all-or-nothing", "double"),
      ...earned(5),
      doublePoints: 2,
    };
    const wiped = run(game({ ana }), play("all-or-nothing"), wrong);
    expect(wiped.players[0]).not.toHaveProperty("doublePoints");
    const next = run(
      game({ ana }),
      play("all-or-nothing"),
      wrong,
      pass,
      pass,
      play("double"),
      call("A"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3, double: 9 });
  });

  it("a miss under All or Nothing at the limit keeps Double's part", () => {
    const ana = {
      ...holding("all-or-nothing"),
      ...earned(5),
      doublePoints: 2,
    };
    const next = run(game({ ana }), play("all-or-nothing"), call("U"), wrong);
    expect(next.players[0]).toMatchObject({ roundPoints: 6, doublePoints: 2 });
  });

  it("a Cut In guess isn't doubled, and the turn player keeps her Double band", () => {
    const next = run(
      game({ ana: holding("double"), bruno: holding("cut-in") }),
      play("double"),
      call("A"),
      { type: "playCard", player: "bruno", card: "cut-in" },
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { letters: 3, double: 3 },
      bruno: { word: 6 },
      carla: {},
    });
    expect(ended(next).end).not.toHaveProperty("doublePoints");
  });

  it("completed and nobody rounds keep Double's part of the letters", () => {
    const completed = run(
      game({ ana: holding("double") }),
      play("double"),
      call("A"),
      call("U"),
      call("T"),
      call("I"),
    );
    expect(ended(completed).end.kind).toBe("completed");
    expect(bands(completed).ana).toStrictEqual({ letters: 6, double: 6 });
    const out = { wrongGuesses: 1 };
    const nobody = run(
      game({
        ana: out,
        bruno: { ...out, ...earned(2), doublePoints: 1 },
        carla: out,
      }),
      wrong,
      wrong,
      wrong,
    );
    expect(ended(nobody).end.kind).toBe("nobody");
    expect(bands(nobody).bruno).toStrictEqual({ letters: 1, double: 1 });
  });

  it("a new round starts with no Double part", () => {
    const won = run(
      game({ ana: holding("double") }),
      play("double"),
      call("A"),
      right,
    );
    expect(won.players[0]).toMatchObject({ doublePoints: 3 });
    // The last-place cards show first.
    const next = run(
      won,
      { type: "nextRound" },
      { type: "closeLastPlaceCards" },
    );
    expect(next.roundNumber).toBe(2);
    expect(next.players[0]).not.toHaveProperty("doublePoints");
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
