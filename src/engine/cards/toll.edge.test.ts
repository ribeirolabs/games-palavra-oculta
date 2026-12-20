import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { countDownRareCards } from "../expiry";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { redirectAttack } from "../redirect";
import { closeRound } from "../round";
import type {
  ActionInput,
  ActiveEffect,
  CardDefinition,
  CardId,
  GameState,
  HeldCard,
  Player,
  PlayerId,
} from "../types";

// Edge cases of Toll with other rules. Toll, Shield and Capture are the real
// files; Double, All or Nothing, Reverse and Deflect are fakes (their files
// don't exist yet), and "pressure" stands in for a guess bonus that makes an
// odd total.
const { fakes, bonus } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
  bonus: { points: 0 },
}));
vi.mock("./index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./index")>();
  return {
    ...actual,
    getCard: (id: CardId) => fakes[id] ?? actual.getCard(id),
    allCards: () => [
      ...actual.allCards().filter((c) => !fakes[c.id]),
      ...(Object.values(fakes) as CardDefinition[]),
    ],
  };
});

const hasEffect = (state: GameState, card: CardId, player: PlayerId) =>
  state.effects.some((e) => e.card === card && e.on === player);

const multiplier = (id: CardId, factor: number): CardDefinition => ({
  id,
  type: "advantage",
  timing: "turn",
  needs: "nothing",
  canPlay: () => false,
  play: (state) => state,
  scoreGuess: (state, player, points) => ({
    state,
    points: hasEffect(state, id, player) ? points * factor : points,
  }),
});

const defense = (
  id: "reverse" | "deflect",
  play: CardDefinition["play"],
): CardDefinition => ({
  id,
  type: "reaction",
  timing: "defense",
  needs: "nothing",
  canPlay: (s, player) =>
    s.phase.kind === "reaction" && s.phase.attack.target === player,
  play,
});

beforeEach(() => {
  bonus.points = 0;
  fakes.double = multiplier("double", 2);
  fakes["all-or-nothing"] = multiplier("all-or-nothing", 3);
  fakes.pressure = {
    ...multiplier("pressure", 1),
    scoreGuess: (state, _player, points) => ({
      state,
      points: points + bonus.points,
    }),
  };
  fakes.reverse = defense("reverse", (s) =>
    s.phase.kind === "reaction"
      ? {
          ...s,
          phase: {
            kind: "reaction",
            attack: redirectAttack(
              s.phase.attack,
              "reverse",
              s.phase.attack.from,
            ),
          },
        }
      : s,
  );
  fakes.deflect = defense("deflect", (s) =>
    s.phase.kind === "reaction"
      ? {
          ...s,
          phase: { kind: "choosingRedirectTarget", attack: s.phase.attack },
        }
      : s,
  );
});

// "jabuticaba" with J, B and C revealed: six hidden, a guess is worth 12.
const effect = (
  card: CardId,
  from: PlayerId,
  on: PlayerId,
  id: number,
): ActiveEffect => ({ id, card, from, on, sinceRound: 1, spent: false });
const toll = (from: PlayerId, on: PlayerId, id = 90) =>
  effect("toll", from, on, id);

function game(
  options: {
    turn?: PlayerId;
    effects?: ActiveEffect[];
    ids?: PlayerId[];
    players?: Partial<Record<PlayerId, Partial<Player>>>;
  } = {},
): GameState {
  const players = options.players ?? {};
  const ids = options.ids ?? ["ana", "bruno", "carla"];
  return makeState({
    players: ids.map((id) => makePlayer(id, players[id])),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    turn: {
      player: options.turn ?? "ana",
      lettersCalled: 0,
      guesses: 0,
      cardsPlayed: 0,
    },
    effects: options.effects ?? [],
    nextId: 100,
  });
}

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 1000, seed: 1 });
// Each action a turn's length later, so `passTurn` finds the timer at zero.
const run = (state: GameState, actions: ActionInput[]) =>
  actions.reduce(
    (s, action, i) =>
      reduce(s, { ...action, now: 1000 + i * 100_000, seed: 1 }),
    state,
  );
const guess = (state: GameState, correct = true) =>
  act(state, { type: "judgeGuess", correct });
const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const score = (state: GameState, id: PlayerId) => player(state, id).score;
const tolls = (state: GameState) =>
  state.effects.filter((e) => e.card === "toll");
/** `end` of the round-end phase and of the event, which must match. */
const roundEnd = (state: GameState) => {
  const event = state.events.find((e) => e.kind === "roundEnded");
  const end = state.phase.kind === "roundEnd" ? state.phase.end : undefined;
  expect(event?.end).toStrictEqual(end);
  return end;
};
const tollCard = (roundsLeft: number): HeldCard => ({
  card: "toll",
  faceUp: true,
  roundsLeft,
});
const aimToll = (target: PlayerId): ActionInput[] => [
  { type: "playCard", player: "ana", card: "toll" },
  { type: "chooseTarget", target },
];

describe("toll edge cases", () => {
  it("takes half of a guess doubled by Double", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno"), effect("double", "bruno", "bruno", 91)],
      }),
    );
    expect(score(next, "bruno")).toBe(12);
    expect(score(next, "ana")).toBe(12);
  });

  it("takes half of a guess tripled by All or Nothing", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [
          effect("all-or-nothing", "bruno", "bruno", 91),
          toll("ana", "bruno"),
        ],
      }),
    );
    expect(score(next, "bruno")).toBe(18);
    expect(score(next, "ana")).toBe(18);
  });

  it("leaves the odd point of a guess with the guesser", () => {
    bonus.points = 1;
    const next = guess(
      game({ turn: "bruno", effects: [toll("ana", "bruno")] }),
    );
    expect(score(next, "ana")).toBe(6);
    expect(score(next, "bruno")).toBe(7);
  });

  it("takes 6 then 3 when one player tolls the same guesser twice", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno", 90), toll("ana", "bruno", 91)],
      }),
    );
    expect(score(next, "ana")).toBe(9);
    expect(score(next, "bruno")).toBe(3);
  });

  it("pays three Tolls from three players in the order they landed", () => {
    const next = guess(
      game({
        turn: "bruno",
        ids: ["ana", "bruno", "carla", "dani"],
        effects: [
          toll("dani", "bruno", 90),
          toll("ana", "bruno", 91),
          toll("carla", "bruno", 92),
        ],
      }),
    );
    expect(score(next, "dani")).toBe(6);
    expect(score(next, "ana")).toBe(3);
    expect(score(next, "carla")).toBe(1);
    expect(score(next, "bruno")).toBe(2);
  });

  it("pays Tolls played over two turns in landing order, not seat order", () => {
    const start = game({
      turn: "carla",
      players: {
        ana: { hand: [toHeldCard("toll")] },
        carla: { hand: [toHeldCard("toll")] },
      },
    });
    const next = run(start, [
      { type: "playCard", player: "carla", card: "toll" },
      { type: "chooseTarget", target: "bruno" },
      { type: "passTurn" },
      ...aimToll("bruno"),
      { type: "passTurn" },
      { type: "judgeGuess", correct: true },
    ]);
    expect(score(next, "carla")).toBe(6);
    expect(score(next, "ana")).toBe(3);
    expect(score(next, "bruno")).toBe(3);
  });

  it("replays the same Toll game to the same state", () => {
    const start = game({
      turn: "carla",
      players: {
        ana: { hand: [toHeldCard("toll")] },
        bruno: { hand: [toHeldCard("shield")] },
        carla: { hand: [toHeldCard("toll")] },
      },
    });
    const actions: ActionInput[] = [
      { type: "playCard", player: "carla", card: "toll" },
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "shield" },
      { type: "passTurn" },
      ...aimToll("bruno"),
      { type: "passTurn" },
      { type: "judgeGuess", correct: true },
    ];
    expect(run(start, actions)).toEqual(run(start, actions));
  });

  it("takes nothing when its sender left before the guess", () => {
    const state = game({ effects: [toll("ana", "bruno")] });
    const left = act(state, { type: "playerLeaves", player: "ana" });
    expect(left.turn?.player).toBe("bruno");
    const next = guess(left);
    expect(score(next, "bruno")).toBe(12);
  });

  it("is discarded when its sender leaves during the defense countdown", () => {
    const state = game({
      players: {
        ana: { hand: [tollCard(2)] },
        bruno: { hand: [toHeldCard("shield")] },
      },
    });
    const waiting = run(state, aimToll("bruno"));
    expect(waiting.phase.kind).toBe("reaction");
    const left = act(waiting, { type: "playerLeaves", player: "ana" });
    expect(tolls(left)).toEqual([]);
    expect(left.players.flatMap((p) => p.hand.map((h) => h.card))).toEqual([
      "shield",
    ]);
  });

  it("goes back to its sender with its rounds left when the target leaves during the countdown", () => {
    const state = game({
      players: {
        ana: { hand: [tollCard(2)] },
        bruno: { hand: [toHeldCard("shield")] },
      },
    });
    const left = act(run(state, aimToll("bruno")), {
      type: "playerLeaves",
      player: "bruno",
    });
    expect(tolls(left)).toEqual([]);
    expect(player(left, "ana").hand).toEqual([tollCard(2)]);
  });

  it("still pays a sender who is out of the round", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno")],
        players: { ana: { out: true, wrongGuesses: 2 } },
      }),
    );
    expect(score(next, "ana")).toBe(6);
    expect(score(next, "bruno")).toBe(6);
  });

  it("can't be aimed at a player who is out, from any hand", () => {
    const state = game({
      players: { ana: { hand: [tollCard(1)] }, bruno: { out: true } },
    });
    const aimed = act(state, { type: "playCard", player: "ana", card: "toll" });
    expect(act(aimed, { type: "chooseTarget", target: "bruno" })).toBe(aimed);
  });

  it("does nothing on a wrong guess by the target", () => {
    const state = game({ turn: "bruno", effects: [toll("ana", "bruno")] });
    const next = guess(state, false);
    expect(next.players.map((p) => p.score)).toEqual([0, 0, 0]);
    expect(tolls(next)).toHaveLength(1);
  });

  it("never pays when its target goes out, and ends with the round", () => {
    const state = game({
      turn: "bruno",
      effects: [toll("ana", "bruno")],
      players: { bruno: { wrongGuesses: 1 } },
    });
    const missed = guess(state, false);
    expect(player(missed, "bruno").out).toBe(true);
    expect(missed.turn?.player).toBe("carla");
    const next = guess(missed);
    expect(score(next, "carla")).toBe(12);
    expect(score(next, "ana")).toBe(0);
    expect(score(next, "bruno")).toBe(0);
    expect(tolls(next)).toEqual([]);
  });

  it("changes no score when the round ends without the target guessing", () => {
    const state = game({
      effects: [toll("ana", "bruno")],
      players: { ana: { score: 5 }, bruno: { score: 3 } },
    });
    const closed = closeRound(state, { kind: "completed" });
    expect(closed.players.map((p) => p.score)).toEqual([5, 3, 0]);
    expect(tolls(closed)).toEqual([]);
  });

  it("doesn't reach a guess in the next round", () => {
    const closed = closeRound(game({ effects: [toll("ana", "bruno")] }), {
      kind: "nobody",
    });
    const roundTwo: GameState = {
      ...closed,
      phase: { kind: "turn" },
      roundNumber: 2,
      round: game().round,
      turn: { player: "bruno", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    };
    const next = guess(roundTwo);
    expect(score(next, "bruno")).toBe(12);
    expect(score(next, "ana")).toBe(0);
  });

  it("still pays when played on the last round of a rare card", () => {
    const state = game({ players: { ana: { hand: [tollCard(1)] } } });
    const landed = run(state, [...aimToll("bruno"), { type: "passTurn" }]);
    const next = guess(landed);
    expect(score(next, "ana")).toBe(6);
  });

  it("leaves the hand unplayed when its last round ends", () => {
    const state = game({ players: { ana: { hand: [tollCard(1)] } } });
    expect(player(countDownRareCards(state), "ana").hand).toEqual([]);
  });

  it("is cancelled by Shield and the guess pays in full", () => {
    const state = game({
      players: {
        ana: { hand: [toHeldCard("toll")] },
        bruno: { hand: [toHeldCard("shield")] },
      },
    });
    const shielded = run(state, [
      ...aimToll("bruno"),
      { type: "playDefense", card: "shield" },
      { type: "passTurn" },
    ]);
    expect(tolls(shielded)).toEqual([]);
    expect(score(guess(shielded), "bruno")).toBe(12);
  });

  it("is kept with its rounds left by Capture, and takes nothing", () => {
    const state = game({
      players: {
        ana: { hand: [tollCard(2)] },
        bruno: { hand: [toHeldCard("capture"), toHeldCard("x-ray")] },
      },
    });
    const captured = run(state, [
      ...aimToll("bruno"),
      { type: "playDefense", card: "capture" },
      { type: "passTurn" },
    ]);
    expect(tolls(captured)).toEqual([]);
    expect(player(captured, "bruno").hand).toEqual([
      toHeldCard("x-ray"),
      tollCard(2),
    ]);
    expect(score(guess(captured), "bruno")).toBe(12);
  });

  it("is discarded by a Capture from a player who already holds a Toll", () => {
    const state = game({
      players: {
        ana: { hand: [tollCard(1)] },
        bruno: {
          hand: [toHeldCard("capture"), tollCard(3), toHeldCard("x-ray")],
        },
      },
    });
    const captured = run(state, [
      ...aimToll("bruno"),
      { type: "playDefense", card: "capture" },
    ]);
    expect(player(captured, "bruno").hand).toEqual([
      tollCard(3),
      toHeldCard("x-ray"),
    ]);
    expect(tolls(captured)).toEqual([]);
  });

  it("is collected by the deflector from the new target", () => {
    const state = game({
      players: {
        ana: { hand: [toHeldCard("toll")] },
        bruno: { hand: [toHeldCard("deflect")] },
      },
    });
    const deflected = run(state, [
      ...aimToll("bruno"),
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "carla" },
      { type: "passTurn" },
      { type: "passTurn" },
    ]);
    expect(tolls(deflected)).toEqual([
      expect.objectContaining({ from: "bruno", on: "carla" }),
    ]);
    expect(deflected.turn?.player).toBe("carla");
    const next = guess(deflected);
    expect(score(next, "bruno")).toBe(6);
    expect(score(next, "carla")).toBe(6);
    expect(score(next, "ana")).toBe(0);
  });

  it("reversed after a deflect goes back to the deflector and pays the reverser", () => {
    const state = game({
      players: {
        ana: { hand: [toHeldCard("toll")] },
        bruno: { hand: [toHeldCard("deflect")] },
        carla: { hand: [toHeldCard("reverse")] },
      },
    });
    const landed = run(state, [
      ...aimToll("bruno"),
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "carla" },
      { type: "playDefense", card: "reverse" },
      { type: "passTurn" },
    ]);
    expect(tolls(landed)).toEqual([
      expect.objectContaining({ from: "carla", on: "bruno" }),
    ]);
    const next = guess(landed);
    expect(score(next, "carla")).toBe(6);
    expect(score(next, "bruno")).toBe(6);
  });

  it("costs nothing on a Cut In miss by the target and pays on their later guess", () => {
    const state: GameState = {
      ...game({ effects: [toll("ana", "bruno")] }),
      phase: { kind: "cutInGuess", player: "bruno" },
    };
    const missed = guess(state, false);
    expect(missed.phase.kind).toBe("turn");
    expect(missed.turn?.player).toBe("ana");
    expect(tolls(missed)).toHaveLength(1);
    const next = guess(run(missed, [{ type: "passTurn" }]));
    expect(score(next, "bruno")).toBe(6);
    expect(score(next, "ana")).toBe(6);
  });

  it("takes nothing from a Cut In guess during the target's turn", () => {
    const state: GameState = {
      ...game({ turn: "bruno", effects: [toll("ana", "bruno")] }),
      phase: { kind: "cutInGuess", player: "carla" },
    };
    const next = guess(state);
    expect(score(next, "carla")).toBe(12);
    expect(score(next, "ana")).toBe(0);
  });

  it("can decide a points game for its collector", () => {
    const state: GameState = {
      ...game({
        turn: "bruno",
        effects: [toll("ana", "bruno")],
        players: { ana: { score: 5 } },
      }),
      settings: { ...game().settings, gameEnd: { kind: "points", target: 10 } },
    };
    const end = act(guess(state), { type: "nextRound" });
    expect(end.phase).toEqual({ kind: "podium", winners: ["ana"] });
  });

  it("only moves points: never negative, and the total grows by the guess", () => {
    for (const extra of [0, 1, 3]) {
      for (const count of [1, 2, 3]) {
        bonus.points = extra;
        const takers: PlayerId[] = ["ana", "carla", "ana"];
        const state = game({
          turn: "bruno",
          effects: takers
            .slice(0, count)
            .map((from, i) => toll(from, "bruno", 90 + i)),
        });
        const next = guess(state);
        const total = next.players.reduce((sum, p) => sum + p.score, 0);
        expect(total).toBe(12 + extra);
        for (const p of next.players) {
          expect(p.score).toBeGreaterThanOrEqual(0);
          expect(p.roundPoints).toBe(p.score);
        }
        expect(score(next, "bruno")).toBeGreaterThan(0);
      }
    }
  });

  it("the round end tells what a Toll took", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno")],
        players: { ana: { score: 3, roundPoints: 3 } },
      }),
    );
    expect(roundEnd(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
      tolls: [{ player: "ana", points: 6 }],
    });
  });

  it("the round end tells what each of two Toll players took", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("carla", "bruno", 90), toll("ana", "bruno", 91)],
      }),
    );
    expect(roundEnd(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
      tolls: [
        { player: "ana", points: 3 },
        { player: "carla", points: 6 },
      ],
    });
  });

  it("the round end adds up two Tolls by the same player", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno", 90), toll("ana", "bruno", 91)],
      }),
    );
    expect(roundEnd(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
      tolls: [{ player: "ana", points: 9 }],
    });
  });

  it("a Toll that took 0 is left out of the round end", () => {
    const state = game({
      turn: "bruno",
      effects: [toll("ana", "bruno", 90), toll("carla", "bruno", 91)],
    });
    // Only the T is hidden: a guess is worth 2.
    const round = { ...state.round!, revealed: [0, 1, 2, 3, 5, 6, 7, 8, 9] };
    expect(roundEnd(guess({ ...state, round }))).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 2,
      tolls: [{ player: "ana", points: 1 }],
    });
  });

  it("a Cut In guess under a Toll tells the share too", () => {
    const next = guess({
      ...game({ turn: "ana", effects: [toll("carla", "bruno")] }),
      phase: { kind: "cutInGuess", player: "bruno" },
    });
    expect(roundEnd(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
      tolls: [{ player: "carla", points: 6 }],
    });
  });

  it("a Toll player who is out still shows their share", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno")],
        players: { ana: { out: true, wrongGuesses: 2 } },
      }),
    );
    expect(roundEnd(next)).toStrictEqual({
      kind: "guessed",
      by: "bruno",
      points: 12,
      tolls: [{ player: "ana", points: 6 }],
    });
  });

  it("without a Toll on the guesser the round end has no tolls", () => {
    const left = act(game({ effects: [toll("ana", "bruno")] }), {
      type: "playerLeaves",
      player: "ana",
    });
    expect(left.turn?.player).toBe("bruno");
    for (const state of [
      game({ turn: "bruno" }),
      game({ turn: "bruno", effects: [toll("carla", "ana")] }),
      left,
    ])
      expect(roundEnd(guess(state))).toStrictEqual({
        kind: "guessed",
        by: "bruno",
        points: 12,
      });
  });
});
