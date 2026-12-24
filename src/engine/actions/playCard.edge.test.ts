import { describe, expect, it } from "vitest";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import { config } from "../config";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  PlayerId,
} from "../types";
import { hostView } from "../view";

// Real cards and real reduce. The word is "jabuticaba": A×3, B×2, the rest once.
// The host presses Continuar on every streak card shown.
const at = (state: GameState, now: number, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => continueHeldCards(reduce(s, { ...input, now, seed: 1 }), now),
    state,
  );
const act = (state: GameState, ...inputs: ActionInput[]) =>
  at(state, 1000, ...inputs);
const play = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "ana",
  card,
});
const call = (letter: Letter): ActionInput => ({
  type: "callLetter",
  letter,
});
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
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

/** Ana's 60 s turn timer, started at 0. */
const timed = (state: GameState) =>
  startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );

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

describe("turn cards at any point of the turn", () => {
  it("a streak card taken through a full-hand choice is playable at once, with the rest of the hand", () => {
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
    for (const card of handOf(taken, "ana")) expectPlayable(taken, card);
  });

  it("a Second Chance won from the star mid-turn still saves the next miss, and Double can be played after each save", () => {
    const start = setup(
      { ana: ["second-chance", "double"] },
      { round: makeRound({ word: "jabuticaba", prizePosition: 0 }) },
    );
    const saved = act(start, call("X"), play("second-chance"));
    expectPlayable(saved, "double");

    // The first seed whose prize is a Second Chance.
    const prize = [...Array(200).keys()]
      .map((seed) =>
        continueHeldCards(reduce(saved, { ...call("J"), now: 1000, seed })),
      )
      .find((s) => handOf(s, "ana").includes("second-chance"))!;
    const again = act(prize, call("Z"));
    expect(again.phase).toMatchObject({ kind: "afterMiss", player: "ana" });
    const savedAgain = act(again, play("second-chance"));
    expect(savedAgain.phase).toEqual({ kind: "turn" });
    expect(savedAgain.turn).toMatchObject({ player: "ana" });
    expectPlayable(savedAgain, "double");
  });

  it("an attack reversed onto the attacker doesn't close her cards: she robs a card and can play it before or after her letter", () => {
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

    const robbed = act(cursed, play("card-steal"), {
      type: "chooseTarget",
      target: "carla",
    });
    expectPlayable(robbed, "double");
    expectPlayable(act(robbed, call("A")), "double");
  });

  it("three cards played before the first letter all act later in the same turn", () => {
    const start = setup(
      { ana: ["double", "extra-life", "pressure"] },
      { settings: { ...sampleSettings, maxWrongGuesses: 1 } },
    );
    const played = act(
      start,
      play("pressure"),
      target("bruno"),
      play("double"),
      play("extra-life"),
    );
    expect(handOf(played, "ana")).toEqual([]);
    // A scores 3 × 2, then B 2 × 2.
    const lettered = act(played, call("A"), call("B"));
    expect(get(lettered, "ana").score).toBe(10);
    // Her first wrong guess would put her out without Extra Life.
    const missed = act(lettered, missGuess);
    expect(get(missed, "ana")).toMatchObject({ wrongGuesses: 1, out: false });
    expect(missed.turn?.player).toBe("bruno");
    expect(missed.turnTimer?.durationMs).toBe(5000);
  });

  it("an attack lands after a correct letter, and the attacker's turn, streak and points stay", () => {
    const called = act(setup({ ana: ["curse"] }), call("A"));
    const landed = act(called, play("curse"), target("bruno"));
    expect(landed.phase).toEqual({ kind: "turn" });
    expect(landed.turn?.player).toBe("ana");
    expect(get(landed, "ana")).toMatchObject({ streak: 1, roundPoints: 3 });
    expect(hostView(landed).players[1]).toMatchObject({ cursed: true });
    expect(get(act(landed, call("B")), "ana").roundPoints).toBe(5);
  });

  it("an attack earned from a streak is played in the same turn, before the next letter", () => {
    const two = act(setup({}), call("J"), call("T"));
    const attacks: CardId[] = ["block", "curse", "toll"];
    // The first seed whose streak card is one of these attacks.
    const earned = [...Array(200).keys()]
      .map((seed) =>
        continueHeldCards(
          reduce(two, { ...call("C"), now: 1000, seed }),
          1000,
          seed,
        ),
      )
      .find((s) => attacks.includes(handOf(s, "ana")[0]!))!;
    const card = handOf(earned, "ana")[0]!;
    expectPlayable(earned, card);
    const landed = act(earned, play(card), target("bruno"));
    expect(landed.effects).toMatchObject([{ card, from: "ana", on: "bruno" }]);
    const next = act(landed, call("A"));
    expect(next.turn?.player).toBe("ana");
    expect(get(next, "ana").roundPoints).toBe(6);
  });

  it.each<[string, ActionInput]>([
    ["letter", call("X")],
    ["word guess", missGuess],
  ])("an attack can be played after a saved wrong %s", (_, miss) => {
    const start = setup({ ana: ["second-chance", "block"] });
    const saved = act(start, miss, play("second-chance"));
    expectPlayable(saved, "block");
    const landed = act(saved, play("block"), target("bruno"));
    expect(landed.turn?.player).toBe("ana");
    expect(hostView(landed).players[1]).toMatchObject({ blocked: true });
  });

  it("a defense countdown after a letter gives the turn back as it was, with its time", () => {
    const start = timed(setup({ ana: ["block"], bruno: ["shield"] }));
    // The letter fills the timer up again: it ends at 65000.
    const called = at(start, 5000, call("A"));
    const attacked = at(called, 20000, play("block"), target("bruno"));
    expect(attacked.phase.kind).toBe("reaction");
    expect(attacked.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 45000,
    });
    const back = at(attacked, 23000, { type: "playDefense", card: "shield" });
    expect(back.phase).toEqual({ kind: "turn" });
    expect(back.turnTimer).toMatchObject({
      endsAt: 68000 + cardWait("shield"),
    });
    expect(back.turn).toEqual(attacked.turn);
    expect(back.round?.revealed).toEqual(called.round?.revealed);
    expect(get(back, "ana").streak).toBe(1);
  });

  it.each<[CardId, string, (back: GameState) => void]>([
    [
      "block",
      "she keeps this turn and loses her next one",
      (back) => {
        expect(act(back, call("B")).turn?.player).toBe("ana");
        const carla = pass(pass(back));
        expect(carla.turn?.player).toBe("carla");
        expect(pass(carla).turn?.player).toBe("bruno");
      },
    ],
    [
      "curse",
      "only her next correct letter scores nothing",
      (back) => {
        const cursed = act(back, call("B"));
        expect(get(cursed, "ana")).toMatchObject({ roundPoints: 5, streak: 1 });
        expect(cursed.effects).toEqual([]);
        expect(get(act(cursed, call("U")), "ana").roundPoints).toBe(6);
      },
    ],
    [
      "toll",
      "the reverser takes half of her guess, not of her letters",
      (back) => {
        const won = act(back, { type: "judgeGuess", correct: true });
        // 5 letters hidden: 10 points, half each.
        expect(get(won, "ana").roundPoints).toBe(5 + 5);
        expect(get(won, "bruno").roundPoints).toBe(5);
      },
    ],
    [
      "card-steal",
      "the reverser takes the card she earned this turn, the only one she has left",
      (back) => {
        expect(handOf(back, "ana")).toEqual([]);
        const [earned] = handOf(back, "bruno");
        expect(handOf(back, "bruno")).toHaveLength(1);
        expect(back.events).toContainEqual(
          expect.objectContaining({
            kind: "cardEarned",
            player: "bruno",
            card: earned,
            source: "steal",
          }),
        );
        expect(back.phase).toEqual({ kind: "turn" });
      },
    ],
  ])(
    "a %s played after letters and reversed onto the attacker: %s",
    (card, _, check) => {
      const start = timed(
        setup({ ana: [card], bruno: ["reverse"], carla: ["double"] }),
      );
      // 5 points, and the third letter in a row earns a card.
      const called = at(start, 5000, call("A"), call("J"), call("T"));
      expect(handOf(called, "ana")).toHaveLength(2);
      const back = at(at(called, 20000, play(card), target("bruno")), 23000, {
        type: "playDefense",
        card: "reverse",
      });
      expect(back.turn?.player).toBe("ana");
      // The streak card waited for Continuar, at 5000, and its flight to the
      // hand held the timer after it.
      const held = 5000 + config.choiceWaitSeconds.keep * 1000;
      expect(back.turnTimer).toMatchObject({
        endsAt:
          23000 +
          60000 -
          (20000 - held) +
          (card === "card-steal"
            ? cardWait("reversed", "hit", "stolen")
            : cardWait("reversed", "hit")),
      });
      check(back);
    },
  );

  it("a Double played after correct letters doubles every later one", () => {
    const doubled = act(
      setup({ ana: ["double"] }),
      call("A"),
      call("J"),
      play("double"),
    );
    expect(get(doubled, "ana").roundPoints).toBe(4);
    const next = act(doubled, call("B"));
    expect(get(next, "ana").roundPoints).toBe(8);
    expect(get(act(next, call("U")), "ana").roundPoints).toBe(10);
  });

  it("a Double played after a letter is lost when the turn passes", () => {
    const passed = pass(
      act(setup({ ana: ["double"] }), call("A"), play("double")),
    );
    expect(passed.turn?.player).toBe("bruno");
    expect(passed.effects).toEqual([]);
    expect(passed.events).toContainEqual(
      expect.objectContaining({
        kind: "doubleEnded",
        player: "ana",
        scored: false,
      }),
    );
    expect(get(passed, "ana").roundPoints).toBe(3);
  });

  it("All or Nothing after a letter bets the points won this turn too", () => {
    const start = setup({ ana: ["all-or-nothing"] });
    start.players[0] = { ...get(start, "ana"), score: 12, roundPoints: 2 };
    const bet = act(start, call("A"), play("all-or-nothing"));
    expect(get(bet, "ana")).toMatchObject({ score: 15, roundPoints: 5 });
    expect(get(act(bet, missGuess), "ana")).toMatchObject({
      score: 10,
      roundPoints: 0,
    });
    // 7 letters hidden: 14 points, tripled.
    const hit = act(bet, { type: "judgeGuess", correct: true });
    expect(get(hit, "ana").score).toBe(15 + 42);
  });

  it("All or Nothing is refused once a letter leaves half or less of the word hidden", () => {
    const seven = act(setup({ ana: ["all-or-nothing"] }), call("A"));
    expectPlayable(seven, "all-or-nothing");
    expectRefused(act(seven, call("B")), "all-or-nothing");
  });

  it("in the pause after a miss only Second Chance can be played", () => {
    const start = setup({ ana: ["second-chance", "double", "block"] });
    const missed = act(start, call("A"), call("X"));
    expect(missed.phase.kind).toBe("afterMiss");
    expect(hostView(missed).playable).toEqual(["second-chance"]);
    expectRefused(missed, "double");
    expectRefused(missed, "block");
  });

  it("Remove 1 Letter and Remove 3 Letters work after a correct letter, and the turn goes on", () => {
    const called = act(
      setup({ ana: ["remove-1-letter", "remove-3-letters"] }),
      call("A"),
    );
    const one = act(called, play("remove-1-letter"));
    expect(one.round?.removed).toHaveLength(1);
    const four = act(one, play("remove-3-letters"));
    expect(four.round?.removed).toHaveLength(4);
    const next = act(four, call("B"));
    expect(next.turn?.player).toBe("ana");
    expect(get(next, "ana").roundPoints).toBe(5);
  });

  it("at the timer's zero after a letter, a card, an attack and a Cut In are still accepted", () => {
    const start = timed(setup({ ana: ["double", "block"], bruno: ["cut-in"] }));
    const called = at(start, 5000, call("A"));
    const late = called.turnTimer!.endsAt! + 5000;
    expect(handOf(at(called, late, play("double")), "ana")).toEqual(["block"]);
    expect(
      at(called, late, play("block"), target("bruno")).effects,
    ).toMatchObject([{ card: "block", on: "bruno" }]);
    expect(
      at(called, late, { type: "playCard", player: "bruno", card: "cut-in" })
        .phase,
    ).toMatchObject({ kind: "cutInGuess", player: "bruno" });
  });

  it("at the wrong-letter limit after Second Chance, a card and an attack can be played", () => {
    const start = setup(
      { ana: ["second-chance", "double", "block"] },
      { settings: { ...sampleSettings, maxWrongLetters: 1 } },
    );
    const saved = act(start, call("X"), play("second-chance"));
    expect(act(saved, call("A"))).toBe(saved);
    expectPlayable(saved, "double");
    expectPlayable(saved, "block");
  });

  it("an attack she captures back from a Reverse can be played again in the same turn", () => {
    const start = setup({ ana: ["block", "capture"], bruno: ["reverse"] });
    const back = act(
      start,
      call("A"),
      play("block"),
      target("bruno"),
      { type: "playDefense", card: "reverse" },
      { type: "playDefense", card: "capture" },
    );
    expect(back.phase).toEqual({ kind: "turn" });
    expect(handOf(back, "ana")).toEqual(["block"]);
    expect(back.effects).toEqual([]);
    const landed = act(back, call("B"), play("block"), target("carla"));
    expect(landed.effects).toMatchObject([
      { card: "block", from: "ana", on: "carla" },
    ]);
    expect(landed.turn?.player).toBe("ana");
    // bruno plays, carla loses her turn.
    expect(pass(pass(landed)).turn?.player).toBe("ana");
  });

  it("Card Steal takes back the attack bruno just captured, and it is played on him again in the same turn", () => {
    const start = setup({ ana: ["toll", "card-steal"], bruno: ["capture"] });
    start.players[0] = {
      ...get(start, "ana"),
      hand: [
        { ...toHeldCard("toll"), roundsLeft: 2 },
        toHeldCard("card-steal"),
      ],
    };
    const captured = act(start, call("A"), play("toll"), target("bruno"), {
      type: "playDefense",
      card: "capture",
    });
    expect(handOf(captured, "bruno")).toEqual(["toll"]);
    const robbed = act(
      captured,
      call("B"),
      play("card-steal"),
      target("bruno"),
    );
    // A stolen or captured rare card keeps its rounds.
    expect(get(robbed, "ana").hand).toMatchObject([
      { card: "toll", roundsLeft: 2 },
    ]);
    const landed = act(robbed, play("toll"), target("bruno"));
    expect(landed.effects).toMatchObject([
      { card: "toll", from: "ana", on: "bruno" },
    ]);
    expect(get(act(landed, call("U")), "ana").roundPoints).toBe(6);
  });
});
