import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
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
