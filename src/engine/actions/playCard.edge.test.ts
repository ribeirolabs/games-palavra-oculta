import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  PlayerId,
} from "../types";
import { hostView } from "../view";

// Real cards and real reduce. The word is "jabuticaba": A×3, B×2, the rest once.
const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );
const play = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "ana",
  card,
});
const call = (letter: Letter): ActionInput => ({
  type: "callLetter",
  letter,
});
const missGuess: ActionInput = { type: "judgeGuess", correct: false };
/** The host passes at the turn timer's zero. */
const pass = (state: GameState) =>
  reduce(state, {
    type: "passTurn",
    now: state.turnTimer?.endsAt ?? 1000,
    seed: 1,
  });

const get = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const handOf = (state: GameState, id: PlayerId) =>
  get(state, id).hand.map((h) => h.card);

function setup(
  hands: Partial<Record<PlayerId, CardId[]>>,
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
    ),
    round: makeRound({ word: "jabuticaba" }),
    ...overrides,
  });
}

/** Refused by the action and left out of the host's playable cards. */
function expectRefused(state: GameState, card: CardId) {
  expect(handOf(state, "ana")).toContain(card);
  expect(hostView(state).playable).not.toContain(card);
  expect(act(state, play(card))).toBe(state);
}

function expectPlayable(state: GameState, card: CardId) {
  expect(hostView(state).playable).toContain(card);
  expect(handOf(act(state, play(card)), "ana")).not.toContain(card);
}

describe("turn cards only before the first letter or word guess", () => {
  it("a streak card taken through a full-hand choice waits for her next turn", () => {
    const start = setup({ ana: ["double", "curse", "extra-life"] });
    const full = act(start, call("J"), call("T"), call("C"));
    const pending = full.pendingCards[0]!;
    expect(pending).toMatchObject({ player: "ana", source: "streak" });
    const taken = act(full, {
      type: "resolveIncomingCard",
      pending: pending.id,
      discard: 0,
    });
    expect(handOf(taken, "ana")).toEqual([pending.card, "curse", "extra-life"]);
    expect(hostView(taken).playable).toEqual([]);
    for (const card of handOf(taken, "ana")) expectRefused(taken, card);

    const back = pass(pass(pass(taken)));
    expect(back.turn?.player).toBe("ana");
    expect(hostView(back).playable).toEqual(handOf(back, "ana"));
  });

  it("a Second Chance won from the star mid-turn still saves the next miss, and the turn cards stay closed", () => {
    const start = setup(
      { ana: ["second-chance", "double"] },
      { round: makeRound({ word: "jabuticaba", prizePosition: 0 }) },
    );
    const saved = act(start, call("X"), play("second-chance"));
    expectRefused(saved, "double");

    // The first seed whose prize is a Second Chance.
    const prize = [...Array(200).keys()]
      .map((seed) => reduce(saved, { ...call("J"), now: 1000, seed }))
      .find((s) => handOf(s, "ana").includes("second-chance"))!;
    const again = act(prize, call("Z"));
    expect(again.phase).toMatchObject({ kind: "afterMiss", player: "ana" });
    const savedAgain = act(again, play("second-chance"));
    expect(savedAgain.phase).toEqual({ kind: "turn" });
    expect(savedAgain.turn).toMatchObject({ player: "ana", lettersCalled: 3 });
    expectRefused(savedAgain, "double");
  });

  it("an attack reversed onto the attacker doesn't close her cards: she robs a card and plays it before her letter", () => {
    const start = setup({
      ana: ["curse", "card-steal"],
      bruno: ["reverse"],
      carla: ["double"],
    });
    const cursed = act(
      start,
      play("curse"),
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "reverse" },
    );
    expect(hostView(cursed).players[0]).toMatchObject({ cursed: true });

    const robbed = act(
      cursed,
      play("card-steal"),
      { type: "chooseTarget", target: "carla" },
      { type: "chooseSteal", from: "carla", card: "double" },
    );
    expectPlayable(robbed, "double");
    expectRefused(act(robbed, call("A")), "double");
  });

  it("the turn coming straight back is a new turn: her cards open again", () => {
    const three = setup({ ana: ["block", "double"] });
    const start = { ...three, players: three.players.slice(0, 2) };
    const called = act(
      start,
      play("block"),
      { type: "chooseTarget", target: "bruno" },
      call("A"),
    );
    expectRefused(called, "double");
    const back = act(called, call("X"));
    expect(back.turn).toMatchObject({ player: "ana", lettersCalled: 0 });
    expectPlayable(back, "double");
  });

  it("three cards played before the first letter all act later in the same turn", () => {
    const start = setup(
      { ana: ["double", "extra-life", "pressure"] },
      { settings: { ...sampleSettings, maxWrongGuesses: 1 } },
    );
    const played = act(
      start,
      play("pressure"),
      play("double"),
      play("extra-life"),
    );
    expect(handOf(played, "ana")).toEqual([]);
    // A scores 3 × 2, then B scores 2: the Double is used up once.
    const lettered = act(played, call("A"), call("B"));
    expect(get(lettered, "ana").score).toBe(8);
    // Her first wrong guess would put her out without Extra Life.
    const missed = act(lettered, missGuess);
    expect(get(missed, "ana")).toMatchObject({ wrongGuesses: 1, out: false });
    expect(missed.turn?.player).toBe("bruno");
    expect(missed.turnTimer?.durationMs).toBe(5000);
  });
});
