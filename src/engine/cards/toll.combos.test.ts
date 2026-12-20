import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  CardId,
  DefenseCardId,
  GameState,
  PlayerId,
} from "../types";
import { hostView } from "../view";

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
      points: 24,
      tolls: [{ player: "ana", points: 12 }],
      // Bruno keeps 12 of 24, and would have kept 6 of 12.
      doublePoints: 6,
      doubleTimes: 2,
    };
    expect(next.phase).toMatchObject({ kind: "roundEnd", end });
    expect(next.events).toContainEqual(
      expect.objectContaining({ kind: "roundEnded", end }),
    );
  });
});

/** Three players, ana to play, the word worth 12; `hands` are face up. */
function table(
  hands: Partial<Record<PlayerId, CardId[]>>,
  earned: Partial<Record<PlayerId, number>> = {},
  tolls: [from: PlayerId, on: PlayerId][] = [],
): GameState {
  const base = game("shield");
  return {
    ...base,
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        score: earned[id] ?? 0,
        roundPoints: earned[id] ?? 0,
      }),
    ),
    turn: { player: "ana", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    effects: tolls.map(([from, on], i) => ({
      ...base.effects[0]!,
      id: 90 + i,
      from,
      on,
    })),
    nextId: 100,
  };
}
// A turn's length apart, so `passTurn` finds the timer at zero. A refused
// action fails here instead of quietly changing the story.
const run = (state: GameState, actions: ActionInput[]) =>
  actions.reduce((s, action, i) => {
    const next = reduce(s, { ...action, now: 1000 + i * 100_000, seed: 1 });
    expect(next, `${i}: ${action.type} was refused`).not.toBe(s);
    return next;
  }, state);

const aim = (
  player: PlayerId,
  card: CardId,
  target: PlayerId,
): ActionInput[] => [
  { type: "playCard", player, card },
  { type: "chooseTarget", target },
];
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const pass: ActionInput = { type: "passTurn" };
const right: ActionInput = { type: "judgeGuess", correct: true };
const wrong: ActionInput = { type: "judgeGuess", correct: false };

/** The round end, which the phase and the event must tell the same way. */
const endOf = (state: GameState) => {
  const end = state.phase.kind === "roundEnd" ? state.phase.end : undefined;
  const event = state.events.find((e) => e.kind === "roundEnded");
  expect(event?.end).toStrictEqual(end);
  return end;
};
const scores = (state: GameState) => state.players.map((p) => p.score);
const took = (by: PlayerId, player: PlayerId, points: number, word = 12) => ({
  kind: "guessed",
  by,
  points: word,
  tolls: [{ player, points }],
});

describe("what the round end tells about redirected and combined Tolls", () => {
  it("a reversed Toll lists the player who reversed it, not who played it", () => {
    const next = run(table({ ana: ["toll"], bruno: ["reverse"] }), [
      ...aim("ana", "toll", "bruno"),
      defend("reverse"),
      right,
    ]);
    expect(endOf(next)).toStrictEqual(took("ana", "bruno", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("a Toll deflected twice back onto its sender lists only the last deflector", () => {
    const next = run(
      table({ ana: ["toll"], bruno: ["deflect"], carla: ["deflect"] }),
      [
        ...aim("ana", "toll", "bruno"),
        defend("deflect"),
        { type: "chooseRedirectTarget", target: "carla" },
        defend("deflect"),
        { type: "chooseRedirectTarget", target: "ana" },
        right,
      ],
    );
    expect(endOf(next)).toStrictEqual(took("ana", "carla", 6));
    expect(scores(next)).toEqual([6, 0, 6]);
  });

  it("a Toll reversed twice lists its first sender again", () => {
    const next = run(table({ ana: ["toll", "reverse"], bruno: ["reverse"] }), [
      ...aim("ana", "toll", "bruno"),
      defend("reverse"),
      defend("reverse"),
      pass,
      right,
    ]);
    expect(endOf(next)).toStrictEqual(took("bruno", "ana", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("a captured Toll lists the captor once they play it on its first owner", () => {
    const next = run(table({ ana: ["toll"], bruno: ["capture"] }), [
      ...aim("ana", "toll", "bruno"),
      defend("capture"),
      pass,
      ...aim("bruno", "toll", "ana"),
      pass,
      pass,
      right,
    ]);
    expect(endOf(next)).toStrictEqual(took("ana", "bruno", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("a Toll taken with Card Steal lists the thief", () => {
    const next = run(table({ ana: ["card-steal"], bruno: ["toll"] }), [
      ...aim("ana", "card-steal", "bruno"),
      { type: "chooseSteal", from: "bruno", card: "toll" },
      ...aim("ana", "toll", "bruno"),
      pass,
      right,
    ]);
    expect(endOf(next)).toStrictEqual(took("bruno", "ana", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("half of a guess under two Doubles and All or Nothing goes to the Toll, without the points earned before", () => {
    // The second Double is stolen: 12 doubled twice and tripled is 144.
    const next = run(
      table(
        { ana: ["double", "card-steal", "all-or-nothing"], bruno: ["double"] },
        { ana: 5, carla: 2 },
        [["carla", "ana"]],
      ),
      [
        { type: "playCard", player: "ana", card: "double" },
        ...aim("ana", "card-steal", "bruno"),
        { type: "chooseSteal", from: "bruno", card: "double" },
        { type: "playCard", player: "ana", card: "double" },
        { type: "playCard", player: "ana", card: "all-or-nothing" },
        right,
      ],
    );
    // Ana keeps 72 of 144, and would have kept 18 of 36.
    expect(endOf(next)).toStrictEqual({
      ...took("ana", "carla", 72, 144),
      doublePoints: 54,
      doubleTimes: 4,
    });
    expect(scores(next)).toEqual([77, 0, 74]);
  });

  it("after a lost All or Nothing and a Second Chance, the Toll takes half of the plain guess", () => {
    const next = run(
      table({ ana: ["all-or-nothing", "second-chance"] }, { ana: 5 }, [
        ["bruno", "ana"],
      ]),
      [
        { type: "playCard", player: "ana", card: "all-or-nothing" },
        wrong,
        { type: "playCard", player: "ana", card: "second-chance" },
        right,
      ],
    );
    expect(endOf(next)).toStrictEqual(took("ana", "bruno", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("a Toll player who lost their round points on All or Nothing still shows the whole share", () => {
    const next = run(
      table({ ana: ["all-or-nothing"] }, { ana: 5 }, [["ana", "bruno"]]),
      [
        { type: "playCard", player: "ana", card: "all-or-nothing" },
        wrong,
        right,
      ],
    );
    expect(endOf(next)).toStrictEqual(took("bruno", "ana", 6));
    expect(scores(next)).toEqual([6, 6, 0]);
  });

  it("a Toll player who cuts in on their own target shows no tolls", () => {
    const next = run(table({ bruno: ["cut-in"] }, {}, [["bruno", "ana"]]), [
      { type: "playCard", player: "bruno", card: "cut-in" },
      right,
    ]);
    expect(endOf(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
    });
    expect(scores(next)).toEqual([0, 12, 0]);
  });

  it("when the first of two Toll players leaves during the Cut In guess, the other takes the full half", () => {
    const next = run(
      table({ bruno: ["cut-in"] }, {}, [
        ["carla", "bruno"],
        ["ana", "bruno"],
      ]),
      [
        { type: "playCard", player: "bruno", card: "cut-in" },
        { type: "playerLeaves", player: "carla" },
        right,
      ],
    );
    expect(endOf(next)).toStrictEqual(took("bruno", "ana", 6));
    expect(scores(next)).toEqual([6, 6]);
  });

  it("a Toll player who leaves at the round end gives nothing back to the guesser", () => {
    const ended = run(table({}, {}, [["carla", "ana"]]), [right]);
    const left = run(ended, [{ type: "playerLeaves", player: "carla" }]);
    expect(left.phase).toStrictEqual(ended.phase);
    expect(scores(left)).toEqual([6, 0]);
  });

  it("undoing the guess brings the Toll back, and the next result tells only its own", () => {
    const before = table({}, {}, [["carla", "ana"]]);
    const saved = structuredClone(before);
    const first = run(before, [right]);
    // Undo restores the state from before the guess, so nothing may touch it.
    expect(before).toStrictEqual(saved);
    expect(run(saved, [right])).toStrictEqual(first);
    const other = run(saved, [wrong, right]);
    expect(endOf(other)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
    });
    expect(scores(other)).toEqual([0, 12, 0]);
  });

  it("the next round starts without the Toll or its points, and its guess tells none", () => {
    const started = run(table({}, {}, [["carla", "bruno"]]), [
      pass,
      right,
      { type: "nextRound" },
      { type: "closeLastPlaceCards" },
    ]);
    expect(started.phase).toStrictEqual({ kind: "turn" });
    expect(started.effects).toEqual([]);
    expect(started.events.some((e) => e.kind === "roundEnded")).toBe(false);
    expect(started.players.map((p) => p.roundPoints)).toEqual([0, 0, 0]);
    // The same player guesses again, now in full.
    expect(started.turn?.player).toBe("bruno");
    const value = hostView(started).wordValue;
    const next = run(started, [right]);
    expect(endOf(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: value,
    });
    expect(scores(next)).toEqual([0, 6 + value, 6]);
  });
});
