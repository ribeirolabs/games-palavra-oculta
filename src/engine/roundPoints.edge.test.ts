import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { continueStreakCards } from "../fixtures/fix-streak-card-dismiss";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng, pick } from "./rng";
import { roundBands, tilePoints } from "./roundPoints";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  Player,
  PlayerId,
} from "./types";
import { hostView } from "./view";
import { hiddenCount, letterCount } from "./word";

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9, with J, B and C open: six hidden, so a guess
// is worth 12. Five hidden is half of the word, All or Nothing's limit.

type Hands = Partial<Record<PlayerId, CardId[]>>;

/** Ana's turn. `tolls` are [from, on], in the order they landed. */
function game(
  hands: Hands = {},
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
  tolls: [from: PlayerId, on: PlayerId][] = [],
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        ...players[id],
      }),
    ),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    effects: tolls.map(([from, on], i) => ({
      id: 90 + i,
      card: "toll",
      from,
      on,
      sinceRound: 1,
      spent: false,
    })),
    nextId: 100,
  });
}

const earned = (points: number) => ({ score: points, roundPoints: points });

const play = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const leave = (player: PlayerId): ActionInput => ({
  type: "playerLeaves",
  player,
});
const xRay = (position: number): ActionInput[] => [
  play("x-ray"),
  { type: "choosePosition", position },
];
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
const bands = (state: GameState) =>
  Object.fromEntries(
    state.players.map((p) => [p.id, roundBands(p, ended(state).end)]),
  );
const tile = (state: GameState) => {
  const { end, revealed = [] } = ended(state);
  return tilePoints(end, revealed.length);
};

describe("round points by source when cards combine", () => {
  it("a Double after a lone X-Ray letter goes to the word", () => {
    // U is alone, so the X-Ray scores 0. Five hidden: 10 doubled is 20.
    const next = run(
      game({ ana: ["double", "x-ray"] }),
      play("double"),
      ...xRay(3),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 10, double: 10 });
    expect(tile(next)).toBe(4);
  });

  it("a Double that an X-Ray scored with pays the word too", () => {
    const next = run(
      game({ ana: ["double", "x-ray"] }),
      play("double"),
      ...xRay(1),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3, double: 9 });
    expect(tile(next)).toBe(4);
  });

  it("a cursed player's X-Ray pays letters, the next letter nothing and the word in full", () => {
    const state = game({ ana: ["x-ray"] });
    const curse = { card: "curse", from: "bruno", on: "ana" } as const;
    const cursed = {
      ...state,
      effects: [{ ...curse, id: 90, sinceRound: 1, spent: false }],
    };
    const next = run(cursed, ...xRay(1), call("U"), call("T"), right);
    // A pays 3, U nothing, T 1, and only I is left.
    expect(bands(next).ana).toStrictEqual({ word: 2, letters: 4 });
  });

  it("All or Nothing judged at the limit pays the plain word and keeps the letters", () => {
    const start = game({ ana: ["all-or-nothing"] }, { ana: earned(5) });
    const atLimit = run(start, play("all-or-nothing"), call("U"));
    const hit = run(atLimit, right);
    expect(bands(hit).ana).toStrictEqual({ word: 10, letters: 6 });
    expect(tile(hit)).toBe(2);
    const missed = run(atLimit, wrong, right);
    expect(bands(missed)).toStrictEqual({
      ana: { letters: 6 },
      bruno: { word: 10 },
      carla: {},
    });
  });

  it("after a wiped round and a Second Chance, the same turn's letters and Toll split right", () => {
    const next = run(
      game(
        { ana: ["all-or-nothing", "second-chance"] },
        { ana: earned(5), carla: earned(2) },
        [["carla", "ana"]],
      ),
      play("all-or-nothing"),
      wrong,
      play("second-chance"),
      call("U"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 5, letters: 1 },
      bruno: {},
      carla: { toll: 5, letters: 2 },
    });
  });

  it("three Tolls on an odd half leave the odd points in the guesser's word", () => {
    // Five hidden: 10 gives 5, then 2 of 5, then 1 of 3.
    const next = run(
      game({}, {}, [
        ["bruno", "ana"],
        ["carla", "ana"],
        ["bruno", "ana"],
      ]),
      call("U"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 2, letters: 1 },
      bruno: { toll: 6 },
      carla: { toll: 2 },
    });
    expect(tile(next)).toBe(2);
  });

  it("a second Toll with nothing left to take shows no band", () => {
    const next = run(
      game({}, {}, [
        ["bruno", "ana"],
        ["carla", "ana"],
      ]),
      call("A"),
      call("U"),
      call("T"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 1, letters: 5 },
      bruno: { toll: 1 },
      carla: {},
    });
  });

  it("a Toll player who is out keeps their letters beside the share", () => {
    const out = { ...earned(3), out: true, wrongGuesses: 2 };
    const next = run(game({}, { bruno: out }, [["bruno", "ana"]]), right);
    expect(bands(next).bruno).toStrictEqual({ toll: 6, letters: 3 });
  });

  it("a Toll player who leaves before the guess takes nothing out of the word", () => {
    const next = run(
      game({}, {}, [["carla", "ana"]]),
      call("A"),
      leave("carla"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { word: 6, letters: 3 },
      bruno: {},
    });
  });

  it("a Cut In under a Toll leaves the turn player only their letters", () => {
    const next = run(
      game({ bruno: ["cut-in"] }, { bruno: earned(2) }, [["carla", "bruno"]]),
      call("A"),
      play("cut-in", "bruno"),
      right,
    );
    expect(bands(next)).toStrictEqual({
      ana: { letters: 3 },
      bruno: { word: 3, letters: 2 },
      carla: { toll: 3 },
    });
  });

  it("when the guesser leaves and someone joins, the others' bands and the tiles stay", () => {
    const next = run(
      game({}, { carla: earned(3) }, [["carla", "ana"]]),
      right,
      leave("ana"),
      { type: "playerJoins", name: "Duda" },
    );
    expect(Object.values(bands(next))).toStrictEqual([
      {},
      { toll: 6, letters: 3 },
      {},
    ]);
    expect(tile(next)).toBe(2);
  });
});

// Random games through the reducer. `ledger` is worked out from the scope
// beside the engine: letters from what each letter said it paid, split by the
// player's Doubles before the action, the word and the Tolls from the state
// before the guess.

const GAMES = 60;
const STEPS = 150;
// Doubles and Tolls come up more often, so they pile up.
const deals: CardId[] = [
  ...Array<CardId>(4).fill("double"),
  ...Array<CardId>(8).fill("toll"),
  "all-or-nothing",
  "all-or-nothing",
  "curse",
  "x-ray",
  "cut-in",
  "second-chance",
  "card-steal",
  "reverse",
  "deflect",
  "extra-life",
];

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/**
 * One legal-looking move for the open phase; the engine may still refuse it.
 * `hit` is the chance that a word guess is right.
 */
function move(state: GameState, rng: () => number, hit: number): ActionInput {
  const view = hostView(state);
  const { phase } = state;
  const anyone = () => pick(rng, state.players).id;
  // The view lists none while the last-place cards are shown.
  const [waiting] = view.pendingCards;
  if (waiting)
    return {
      type: "resolveIncomingCard",
      pending: waiting.id,
      discard: "new",
    };
  if (rng() < 0.01) return leave(anyone());
  switch (phase.kind) {
    case "choosingTarget":
      return { type: "chooseTarget", target: pick(rng, view.targets) };
    case "choosingRedirectTarget":
      return { type: "chooseRedirectTarget", target: pick(rng, view.targets) };
    case "choosingPosition":
      return {
        type: "choosePosition",
        position: Math.floor(rng() * view.tiles.length),
      };
    case "choosingSteal": {
      const from = pick(rng, state.players);
      const card = from.hand.length ? pick(rng, from.hand).card : "toll";
      return { type: "chooseSteal", from: from.id, card };
    }
    case "reaction":
      return view.playable.length && rng() < 0.7
        ? { type: "playDefense", card: pick(rng, view.playable) as "reverse" }
        : { type: "letAttackThrough" };
    case "afterMiss":
      return rng() < 0.7
        ? play("second-chance", phase.player)
        : { type: "declineAfterMiss" };
    case "cutInGuess":
      return rng() < hit ? right : wrong;
    case "roundEnd":
      if (rng() < 0.1) return { type: "playerJoins", name: `N${rng()}` };
      return view.lastPlaceCards
        ? { type: "closeLastPlaceCards" }
        : { type: "nextRound" };
    case "shop":
      return { type: "shopSkip" };
  }
  const roll = rng();
  if (roll < 0.45 && view.playable.length)
    return play(pick(rng, view.playable), state.turn!.player);
  if (roll < 0.5 && view.cutIn.length)
    return play("cut-in", pick(rng, view.cutIn));
  if (roll < 0.6) return rng() < hit ? right : wrong;
  if (roll < 0.68) return { type: "passTurn" };
  const unused = ([..."ABCDEFGHIJLMNOPQRSTUVXZ"] as Letter[]).filter(
    (letter) => view.letters[letter] === "unused",
  );
  return unused.length ? call(pick(rng, unused)) : { type: "passTurn" };
}

type Ledger = Record<
  PlayerId,
  { word: number; toll: number; letters: number; double: number }
>;

/** The ledger after `action` took `before` to `after`. */
function record(
  ledger: Ledger,
  before: GameState,
  action: ActionInput,
  after: GameState,
): Ledger {
  const next = structuredClone(
    after.roundNumber === before.roundNumber ? ledger : {},
  );
  for (const { id } of after.players)
    next[id] ??= { word: 0, toll: 0, letters: 0, double: 0 };
  const timesOf = (player: PlayerId) =>
    2 **
    before.effects.filter((e) => e.card === "double" && e.on === player).length;
  for (const e of after.events)
    if (e.kind === "letterRevealed") {
      const plain = e.points / timesOf(e.player);
      next[e.player]!.letters += plain;
      next[e.player]!.double += e.points - plain;
    }
  if (action.type !== "judgeGuess") return next;

  const by =
    before.phase.kind === "cutInGuess"
      ? before.phase.player
      : before.turn!.player;
  const on = (card: CardId) =>
    before.effects.filter((e) => e.card === card && e.on === by);
  const { word, revealed } = before.round!;
  const hidden = hiddenCount(word, revealed);
  const bet = on("all-or-nothing").length > 0 && hidden * 2 > letterCount(word);
  if (!action.correct) {
    if (bet) next[by]!.letters = next[by]!.double = 0;
    return next;
  }
  const times = timesOf(by);
  const points = 2 * hidden * times * (bet ? 3 : 1);
  expect(tile(after)! * hidden).toBe(points);
  expect(ended(after).end).toMatchObject({ points });
  /** What the guesser keeps of `worth` after the Tolls, paying the takers when `pay`. */
  const kept = (worth: number, pay: boolean) => {
    let left = worth;
    for (const { from } of on("toll")) {
      const taken = Math.floor(left / 2);
      if (pay) next[from]!.toll += taken;
      left -= taken;
    }
    return left;
  };
  const plain = kept(points / times, false);
  next[by]!.word = plain;
  next[by]!.double += kept(points, true) - plain;
  return next;
}

describe("in any game, the sources add up to the round's points", () => {
  it("the four bands add up to the round's points after every round end, also after undoing", () => {
    const seen = {
      guessed: 0,
      completed: 0,
      nobody: 0,
      tolls: 0,
      manyTolls: 0,
      paidMore: 0,
      doubledWord: 0,
      undone: 0,
    };
    for (let seed = 1; seed <= GAMES; seed++) {
      const rng = createRng(seed, "round-points");
      const deal = (s: GameState): GameState => ({
        ...s,
        players: s.players.map((p) => ({
          ...p,
          hand: [...new Set([0, 1, 2].map(() => pick(rng, deals)))].map(
            toHeldCard,
          ),
        })),
      });
      const base = game();
      let state = deal({
        ...base,
        settings: {
          ...sampleSettings,
          gameEnd: { kind: "endless" },
          shop: seed % 4 === 0,
          maxWrongGuesses: seed % 3 ? 2 : 1,
        },
        players: [...base.players, makePlayer("davi"), makePlayer("eva")],
      });
      let ledger = record({}, state, { type: "passTurn" }, state);
      let last: [GameState, Ledger] | null = null;
      for (let i = 0; i < STEPS; i++) {
        // The host's undo: back to the state before the last action.
        if (last && rng() < 0.08) {
          [state, ledger] = last;
          last = null;
          seen.undone++;
          continue;
        }
        // More cards than a real game gives.
        if (state.phase.kind === "turn" && rng() < 0.3) state = deal(state);
        deepFreeze(state);
        const action = move(state, rng, seed % 2 ? 0.05 : 0.5);
        const next = reduce(state, { ...action, now: i * 100_000, seed: i });
        if (next === state) continue;
        last = [state, ledger];
        ledger = record(ledger, state, action, next);
        state = next;

        const story = `game ${seed}, step ${i}: ${action.type}`;
        for (const p of state.players) {
          const { word, toll, letters, double } = ledger[p.id]!;
          expect(p.roundPoints, story).toBe(word + toll + letters + double);
          if (state.phase.kind !== "roundEnd") continue;
          expect(roundBands(p, state.phase.end), story).toStrictEqual({
            ...(word && { word }),
            ...(toll && { toll }),
            ...(letters && { letters }),
            ...(double && { double }),
          });
        }
        if (state.events.some((e) => e.kind === "roundEnded")) {
          const { end } = ended(state);
          seen[end.kind]++;
          if (end.kind !== "guessed") continue;
          if (end.tolls) seen.tolls++;
          if ((end.tolls?.length ?? 0) > 1) seen.manyTolls++;
          if (tile(state)! > 2) seen.paidMore++;
          if (end.doublePoints) seen.doubledWord++;
        }
      }
    }
    // The random games did reach the hard cases.
    for (const [name, times] of Object.entries(seen))
      expect(times, name).toBeGreaterThan(0);
  });
});

// Double's band against the other rules. Every expected value is worked out
// from rules.md, Round end, and cards.md: the bands add up to `roundPoints`,
// and the round's score change is `roundPoints`.

const pass: ActionInput = { type: "passTurn" };
const aim = (card: CardId, player: PlayerId, target: PlayerId) => [
  play(card, player),
  { type: "chooseTarget", target } as ActionInput,
];
/** `state` with more effects, [card, from, on], landed in this order. */
const withEffects = (
  state: GameState,
  ...effects: [card: CardId, from: PlayerId, on: PlayerId][]
): GameState => ({
  ...state,
  effects: [
    ...state.effects,
    ...effects.map(([card, from, on], i) => ({
      id: 80 + i,
      card,
      from,
      on,
      sinceRound: 1,
      spent: false,
    })),
  ],
});

/** Ana gets another Double, as if drawn after she played hers. */
const rearm = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "ana" ? { ...p, hand: [...p.hand, toHeldCard("double")] } : p,
  ),
});

/** The bands, checked against the player's round points and score change. */
function checked(start: GameState, state: GameState) {
  const all = bands(state);
  for (const p of state.players) {
    const parts = Object.values(all[p.id]!);
    expect(parts.every((n) => n > 0)).toBe(true);
    expect(
      parts.reduce((a, b) => a + b, 0),
      p.id,
    ).toBe(p.roundPoints);
    const before = start.players.find(({ id }) => id === p.id)!;
    expect(p.score - before.score, p.id).toBe(
      p.roundPoints - before.roundPoints,
    );
  }
  return all;
}

describe("Double's band with other cards", () => {
  it("two Doubles played at different times split letters, X-Ray and the word", () => {
    // U ×2: 2. A by X-Ray ×4: 12. T and I left: 4 ×4 = 16.
    const start = game({ ana: ["double", "x-ray"] });
    const next = run(
      rearm(run(start, play("double"), call("U"))),
      play("double"),
      ...xRay(1),
      right,
    );
    expect(checked(start, next).ana).toStrictEqual({
      word: 4,
      letters: 4,
      double: 22,
    });
    expect(ended(next).end).toMatchObject({ points: 16, doubleTimes: 4 });
  });

  it("a Toll on a word doubled after letters and X-Ray takes none of Double's letters", () => {
    // As above, carla takes 8 of 16; the plain 4 would have kept 2.
    const start = game({ ana: ["double", "x-ray"] }, {}, [["carla", "ana"]]);
    const next = run(
      rearm(run(start, play("double"), call("U"))),
      play("double"),
      ...xRay(1),
      right,
    );
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 2, letters: 4, double: 16 },
      bruno: {},
      carla: { toll: 8 },
    });
    expect(ended(next).end).toMatchObject({ doublePoints: 6 });
  });

  it("a cursed player's doubled X-Ray keeps the curse for the next letter", () => {
    // X-Ray A ×2: 6. U cursed: 0. T ×2: 2. I left: 2 ×2 = 4.
    const start = withEffects(game({ ana: ["double", "x-ray"] }), [
      "curse",
      "bruno",
      "ana",
    ]);
    const next = run(
      start,
      play("double"),
      ...xRay(1),
      call("U"),
      call("T"),
      right,
    );
    expect(checked(start, next).ana).toStrictEqual({
      word: 2,
      letters: 4,
      double: 6,
    });
  });

  it("three Tolls on a word doubled twice round each path on its own", () => {
    // 48 gives 24, 12 and 6, keeping 6; the plain 12 gives 6, 3 and 1, keeping 2.
    const start = withEffects(
      game({}, {}, [
        ["bruno", "ana"],
        ["carla", "ana"],
        ["bruno", "ana"],
      ]),
      ["double", "ana", "ana"],
      ["double", "ana", "ana"],
    );
    const next = run(start, right);
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 2, double: 4 },
      bruno: { toll: 30 },
      carla: { toll: 12 },
    });
    expect(ended(next).end).toMatchObject({ doublePoints: 4, doubleTimes: 4 });
  });

  it("All or Nothing, two Doubles and three Tolls: the triple stays on the word, the rest rounds", () => {
    // 12 ×3 ×4 = 144 gives 72, 36 and 18, keeping 18; plain 36 gives 18, 9
    // and 4, keeping 5.
    const start = game(
      { ana: ["all-or-nothing", "double"] },
      { ana: earned(5) },
      [
        ["bruno", "ana"],
        ["carla", "ana"],
        ["bruno", "ana"],
      ],
    );
    const next = run(
      withEffects(start, ["double", "ana", "ana"]),
      play("all-or-nothing"),
      play("double"),
      right,
    );
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 5, letters: 5, double: 13 },
      bruno: { toll: 90 },
      carla: { toll: 36 },
    });
  });

  it("All or Nothing, Double and one Toll: half of the tripled double goes to the taker", () => {
    const start = game(
      { ana: ["all-or-nothing", "double"] },
      { ana: earned(5) },
      [["carla", "ana"]],
    );
    const next = run(start, play("all-or-nothing"), play("double"), right);
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 18, letters: 5, double: 18 },
      bruno: {},
      carla: { toll: 36 },
    });
  });

  it("a Toll player who doubled her own letters keeps them on Double, the share on Toll", () => {
    // Carla's turn: Double, A ×2 = 6, Toll on ana. Ana's turn ends the
    // Double; her guess of 6 gives carla 3.
    const start = game({ carla: ["double", "toll"] });
    const next = run(
      start,
      pass,
      pass,
      play("double", "carla"),
      call("A"),
      ...aim("toll", "carla", "ana"),
      pass,
      right,
    );
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 3 },
      bruno: {},
      carla: { toll: 3, letters: 3, double: 3 },
    });
    expect(ended(next).end).not.toHaveProperty("doublePoints");
  });

  it("a turn player under Double takes her Toll share of a Cut In plain", () => {
    // Ana: Double, A ×2 = 6, Toll on bruno. Bruno's Cut In: 6, ana takes 3.
    const start = game({ ana: ["double", "toll"], bruno: ["cut-in"] });
    const next = run(
      start,
      play("double"),
      call("A"),
      ...aim("toll", "ana", "bruno"),
      play("cut-in", "bruno"),
      right,
    );
    expect(checked(start, next)).toStrictEqual({
      ana: { toll: 3, letters: 3, double: 3 },
      bruno: { word: 3 },
      carla: {},
    });
  });
});

describe("Double's band through misses and turns", () => {
  it("a Cut In miss leaves the turn player's Double on for her letter and word", () => {
    const start = game({ ana: ["double"], bruno: ["cut-in"] });
    const next = run(
      start,
      play("double"),
      play("cut-in", "bruno"),
      wrong,
      call("A"),
      right,
    );
    expect(checked(start, next)).toStrictEqual({
      ana: { word: 6, letters: 3, double: 9 },
      bruno: {},
      carla: {},
    });
  });

  it("Second Chance after a wrong letter keeps Double for the next letter and the word", () => {
    // A ×2: 6. Z misses. U ×2: 2. T and I left: 4 ×2 = 8.
    const start = game({ ana: ["double", "second-chance"] });
    const next = run(
      start,
      play("double"),
      call("A"),
      call("Z"),
      play("second-chance"),
      call("U"),
      right,
    );
    expect(checked(start, next).ana).toStrictEqual({
      word: 4,
      letters: 4,
      double: 8,
    });
  });

  it("with Extra Life, a wrong guess on the old limit and a Second Chance keep Double", () => {
    const start = game(
      { ana: ["extra-life", "double", "second-chance"] },
      { ana: { wrongGuesses: 1 } },
    );
    const next = run(
      start,
      play("extra-life"),
      play("double"),
      call("A"),
      wrong,
      play("second-chance"),
      right,
    );
    expect(checked(start, next).ana).toStrictEqual({
      word: 6,
      letters: 3,
      double: 9,
    });
  });

  it("a wrong guess on the last allowed one keeps the doubled letters for someone else's round", () => {
    const start = game({ ana: ["double"] }, { ana: { wrongGuesses: 1 } });
    const next = run(start, play("double"), call("A"), wrong, right);
    expect(checked(start, next)).toStrictEqual({
      ana: { letters: 3, double: 3 },
      bruno: { word: 6 },
      carla: {},
    });
  });

  it("the last player in missing under Double ends a round nobody won with her Double band", () => {
    const out = { out: true, wrongGuesses: 2 };
    const start = game(
      { ana: ["double"] },
      { ana: { wrongGuesses: 1 }, bruno: out, carla: out },
    );
    const next = run(start, play("double"), call("A"), wrong);
    expect(ended(next).end.kind).toBe("nobody");
    expect(checked(start, next).ana).toStrictEqual({ letters: 3, double: 3 });
  });

  it("an All or Nothing miss above the limit, then a Second Chance, starts Double's band again", () => {
    const start = game(
      { ana: ["all-or-nothing", "double", "second-chance"] },
      { ana: { ...earned(5), doublePoints: 2 } },
    );
    const next = run(
      start,
      play("all-or-nothing"),
      play("double"),
      wrong,
      play("second-chance"),
      call("A"),
      right,
    );
    expect(bands(next).ana).toStrictEqual({ word: 6, letters: 3, double: 9 });
    expect(next.players[0]!.score).toBe(18);
  });

  it("an All or Nothing miss at the limit under Double keeps its letters' part, and the word is doubled only", () => {
    // U ×2: 2, leaving five hidden. After the miss, 10 ×2 = 20, not tripled.
    const start = game(
      { ana: ["all-or-nothing", "double", "second-chance"] },
      { ana: earned(5) },
    );
    const next = run(
      start,
      play("all-or-nothing"),
      play("double"),
      call("U"),
      wrong,
      play("second-chance"),
      right,
    );
    expect(checked(start, next).ana).toStrictEqual({
      word: 10,
      letters: 6,
      double: 11,
    });
  });

  it("an All or Nothing miss that puts the player out wipes Double's part", () => {
    const start = game(
      { ana: ["all-or-nothing", "double"] },
      { ana: { ...earned(5), doublePoints: 2, wrongGuesses: 1 } },
    );
    const next = run(
      start,
      play("all-or-nothing"),
      play("double"),
      wrong,
      right,
    );
    expect(next.players[0]).not.toHaveProperty("doublePoints");
    expect(bands(next)).toStrictEqual({
      ana: {},
      bruno: { word: 12 },
      carla: {},
    });
  });

  it("a Double whose owner leaves doubles nobody's word", () => {
    const start = game({ ana: ["double"] });
    const next = run(start, play("double"), call("A"), leave("ana"), right);
    expect(checked(start, next)).toStrictEqual({
      bruno: { word: 6 },
      carla: {},
    });
    expect(ended(next).end).not.toHaveProperty("doublePoints");
  });

  it("a doubled X-Ray that completes the word keeps Double's band on a completed round", () => {
    // U, T and I ×2: 6. X-Ray on A ×2: 6, and nothing is hidden.
    const start = game({ ana: ["double", "x-ray"] });
    const next = run(
      start,
      play("double"),
      call("U"),
      call("T"),
      call("I"),
      ...xRay(1),
    );
    expect(ended(next).end.kind).toBe("completed");
    expect(checked(start, next).ana).toStrictEqual({ letters: 6, double: 6 });
  });
});

describe("Double's band across saves and games", () => {
  it("a save from before, mid-round, keeps its earlier doubled letters on Letters", () => {
    // The 6 were doubled before saves had `doublePoints`.
    const start = withEffects(game({}, { ana: earned(6) }), [
      "double",
      "ana",
      "ana",
    ]);
    const next = run(start, right);
    expect(checked(start, next).ana).toStrictEqual({
      word: 12,
      letters: 6,
      double: 12,
    });
  });

  it("undoing a doubled guess gives back the state before it, Double still on", () => {
    const start = game({ ana: ["double"] });
    const before = run(start, play("double"), call("A"));
    deepFreeze(before);
    const won = run(before, right);
    expect(ended(won).end).toMatchObject({ doublePoints: 6, doubleTimes: 2 });
    // The host's undo is the state before; it was never changed.
    expect(before.players[0]).toMatchObject({
      roundPoints: 6,
      doublePoints: 3,
    });
    expect(before.effects.some((e) => e.card === "double")).toBe(true);
    expect(run(before, right)).toStrictEqual(won);
  });

  it("Play Again after a doubled round starts with no Double part", () => {
    const won = run(
      game({ ana: ["double"] }),
      play("double"),
      call("A"),
      right,
    );
    const podium = run(won, { type: "endGame" });
    expect(podium.phase.kind).toBe("podium");
    const again = run(podium, { type: "playAgain" });
    for (const p of again.players) expect(p).not.toHaveProperty("doublePoints");
  });
});

describe("in any game, the round's score change is its round points", () => {
  it("score minus round points stays put through a round, and the bands are positive and add up", () => {
    let doubledWords = 0;
    for (let seed = 1; seed <= GAMES; seed++) {
      const rng = createRng(seed, "round-score");
      const deal = (s: GameState): GameState => ({
        ...s,
        players: s.players.map((p) => ({
          ...p,
          hand: [...new Set([0, 1, 2].map(() => pick(rng, deals)))].map(
            toHeldCard,
          ),
        })),
      });
      const base = game();
      let state = deal({
        ...base,
        settings: {
          ...sampleSettings,
          gameEnd: { kind: "endless" },
          shop: seed % 2 === 0,
          maxWrongGuesses: seed % 3 ? 2 : 1,
        },
        players: [...base.players, makePlayer("davi"), makePlayer("eva")],
      });
      const rest = (s: GameState) =>
        Object.fromEntries(
          s.players.map((p) => [p.id, p.score - p.roundPoints]),
        );
      let kept = rest(state);
      for (let i = 0; i < STEPS; i++) {
        if (state.phase.kind === "turn" && rng() < 0.3) state = deal(state);
        const action = move(state, rng, seed % 2 ? 0.1 : 0.5);
        const next = reduce(state, { ...action, now: i * 100_000, seed: i });
        if (next === state) continue;
        const story = `game ${seed}, step ${i}: ${action.type}`;
        // The shop spends score, and a new round or player starts over.
        const fresh = next.roundNumber !== state.roundNumber;
        const now = rest(next);
        for (const p of next.players) {
          if (!fresh && action.type !== "shopBuy" && p.id in kept)
            expect(now[p.id], `${story}, ${p.id}`).toBe(kept[p.id]);
          if (next.phase.kind !== "roundEnd") continue;
          const parts = Object.values(roundBands(p, next.phase.end));
          expect(
            parts.every((n) => n > 0),
            story,
          ).toBe(true);
          expect(
            parts.reduce((a, b) => a + b, 0),
            story,
          ).toBe(p.roundPoints);
        }
        if (next.events.some((e) => e.kind === "roundEnded"))
          if (
            ended(next).end.kind === "guessed" &&
            "doubleTimes" in ended(next).end
          )
            doubledWords++;
        kept = now;
        state = next;
      }
    }
    expect(doubledWords).toBeGreaterThan(0);
  });
});
