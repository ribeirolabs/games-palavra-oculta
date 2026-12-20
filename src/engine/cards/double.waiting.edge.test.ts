import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng } from "../rng";
import { setPauseReason, startTimer } from "../timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Letter,
  Player,
} from "../types";
import { hostView, publicView } from "../view";
import { letterAt } from "../word";

// Edge cases of the waiting Double's slot, views and events.
// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12 (11 letters).

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );

const play = (state: GameState, card: CardId, player = "ana") =>
  act(state, { type: "playCard", player, card });

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

const double = (slot?: number, id = 50): ActiveEffect => ({
  id,
  card: "double",
  from: "ana",
  on: "ana",
  sinceRound: 1,
  spent: false,
  ...(slot !== undefined && { slot }),
});

/** Ana to play with a Double waiting in slot 1. */
const game = (
  hands: { ana?: HeldCard[]; bruno?: HeldCard[]; carla?: HeldCard[] } = {},
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
): GameState =>
  makeState({
    players: [
      makePlayer("ana", { hand: hands.ana ?? [], ...ana }),
      makePlayer("bruno", { hand: hands.bruno ?? [] }),
      makePlayer("carla", { hand: hands.carla ?? [] }),
    ],
    effects: [double(1)],
    nextId: 100,
    ...overrides,
  });

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;

const cards = (state: GameState, id = "ana") =>
  player(state, id).hand.map((h) => h.card);

const waitingOf = (state: GameState, id = "ana") =>
  publicView(state).players.find((p) => p.id === id)?.waitingDouble;

const kinds = (state: GameState) => state.events.map((e) => e.kind);

const ended = (state: GameState) =>
  state.events.flatMap((e) => (e.kind === "doubleEnded" ? [e.scored] : []));

const steal = (state: GameState, from: string, card: CardId) =>
  act(
    play(state, "card-steal"),
    { type: "chooseTarget", target: from },
    { type: "chooseSteal", from, card },
  );

const details: ActionInput = {
  type: "openCardDetails",
  details: { kind: "waiting", owner: "ana" },
};

/** Freezes all the way down, so a handler that writes into it throws. */
function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

describe("undo, then another action", () => {
  const played = freeze(
    play(
      game(
        { ana: ["double", "x-ray"].map((c) => up(c as CardId)) },
        {
          effects: [],
        },
      ),
      "double",
    ),
  );
  const xRay = (position: number): ActionInput[] => [
    { type: "playCard", player: "ana", card: "x-ray" },
    { type: "choosePosition", position },
  ];

  it.each<[string, ActionInput[], boolean[], boolean]>([
    ["a letter", [{ type: "callLetter", letter: "E" }], [], false],
    ["a miss", [{ type: "callLetter", letter: "Z" }], [], false],
    ["a right guess", [{ type: "judgeGuess", correct: true }], [true], false],
    ["a wrong guess", [{ type: "judgeGuess", correct: false }], [false], false],
    ["a pass", [{ type: "passTurn" }], [false], false],
    ["an X-Ray that scores", xRay(5), [], false],
    ["an X-Ray that doesn't", xRay(0), [], true],
  ])(
    "from the same played Double, %s ends it in its own way",
    (_, inputs, events, waits) => {
      const next = act(played, ...inputs);
      expect(ended(next)).toEqual(events);
      expect(waitingOf(next) !== null).toBe(waits);
      // The state undo goes back to is untouched.
      expect(waitingOf(played)).toEqual({ slot: 0, times: 2 });
    },
  );

  it("before the Double was played nothing waits, and it can be played from another slot", () => {
    const before = freeze(
      game(
        { ana: [up("block"), up("double")], bruno: [up("curse")] },
        {
          effects: [],
        },
      ),
    );
    expect(waitingOf(play(before, "double"))).toEqual({ slot: 1, times: 2 });
    expect(waitingOf(before)).toBeNull();
    const other = act(play(before, "block"), {
      type: "chooseTarget",
      target: "bruno",
    });
    expect(waitingOf(play(other, "double"))).toEqual({ slot: 0, times: 2 });
  });
});

describe("a game saved before slots", () => {
  const saved = () => game({ ana: [up("double")] }, { effects: [double()] });

  it("a second Double keeps slot 0, and a pass ends both once", () => {
    const next = play(saved(), "double");
    expect(waitingOf(next)).toEqual({ slot: 0, times: 4 });
    const passed = act(next, { type: "passTurn" });
    expect(ended(passed)).toEqual([false]);
    expect(waitingOf(passed)).toBeNull();
  });

  it("its details open and its letter still scores double", () => {
    expect(publicView(act(saved(), details)).cardDetails?.card).toEqual({
      faceDown: false,
      card: "double",
      roundsLeft: null,
    });
    const next = act(saved(), { type: "callLetter", letter: "E" });
    expect(player(next, "ana").score).toBe(4);
  });
});

describe("Card Steal while Doubles wait", () => {
  it("a steal of a Card Steal and then of a Double ends with two waiting and one card", () => {
    let state = game(
      {
        ana: [up("block"), up("card-steal"), up("double")],
        bruno: [up("card-steal")],
        carla: [up("double")],
      },
      { effects: [] },
    );
    state = play(state, "double");
    state = steal(state, "bruno", "card-steal");
    expect(cards(state)).toEqual(["block", "card-steal"]);
    state = play(steal(state, "carla", "double"), "double");
    expect(cards(state)).toEqual(["block"]);
    expect(waitingOf(state)).toEqual({ slot: 2, times: 4 });
    expect(publicView(state).wordValue).toBe(88);
  });

  it("three waiting make ×8 and end with one event", () => {
    const state = game(
      {},
      { effects: [double(2), double(0, 51), double(0, 52)] },
    );
    expect(waitingOf(state)).toEqual({ slot: 2, times: 8 });
    const hit = act(state, { type: "judgeGuess", correct: true });
    expect(player(hit, "ana").score).toBe(176);
    expect(ended(hit)).toEqual([true]);
    expect(ended(act(state, { type: "passTurn" }))).toEqual([false]);
  });

  it("the only thing left to steal can't be the waiting Double", () => {
    // Nobody but ana, who can't rob herself, has a card.
    const state = game({ ana: [up("card-steal")] });
    expect(play(state, "card-steal")).toBe(state);
  });
});

describe("other cards leave it waiting", () => {
  it.each<[CardId, ActionInput[]]>([
    ["extra-life", []],
    ["remove-1-letter", []],
    ["remove-3-letters", []],
    ["all-or-nothing", []],
    ["pressure", [{ type: "chooseTarget", target: "bruno" }]],
    ["block", [{ type: "chooseTarget", target: "bruno" }]],
    ["curse", [{ type: "chooseTarget", target: "bruno" }]],
    ["toll", [{ type: "chooseTarget", target: "bruno" }]],
    ["banned-letter", [{ type: "chooseLetter", letter: "Z" }]],
  ])("%s", (card, choices) => {
    const state = game({ ana: [up(card)] }, {}, { score: 2, roundPoints: 2 });
    const next = act(play(state, card), ...choices);
    expect(next.phase.kind).toBe("turn");
    expect(cards(next)).toEqual([]);
    expect(waitingOf(next)).toEqual({ slot: 1, times: 2 });
    expect(ended(next)).toEqual([]);
  });

  it("a missed All or Nothing wipes the points and ends the Double once", () => {
    const state = play(
      game({ ana: [up("all-or-nothing")] }, {}, { score: 5, roundPoints: 3 }),
      "all-or-nothing",
    );
    const next = act(state, { type: "judgeGuess", correct: false });
    expect(player(next, "ana").score).toBe(2);
    expect(ended(next)).toEqual([false]);
  });

  it("a wrong guess ends it once, and neither Second Chance nor its refusal ends it again", () => {
    const missed = act(game({ ana: [up("second-chance")] }), {
      type: "judgeGuess",
      correct: false,
    });
    expect(missed.phase.kind).toBe("afterMiss");
    expect(ended(missed)).toEqual([false]);
    const kept = play(missed, "second-chance");
    expect(kept.turn?.player).toBe("ana");
    expect(ended(kept)).toEqual([]);
    expect(waitingOf(kept)).toBeNull();
    const declined = act(missed, { type: "declineAfterMiss" });
    expect(declined.turn?.player).toBe("bruno");
    expect(ended(declined)).toEqual([]);
  });
});

describe("attacks that come back to the turn player", () => {
  it("a Curse reversed onto the turn player leaves it waiting, and the cursed letter uses it up for 0", () => {
    const state = game({
      ana: [up("curse")],
      bruno: [toHeldCard("reverse")],
    });
    const next = act(
      play(state, "curse"),
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "reverse" },
    );
    expect(publicView(next).players[0]!.cursed).toBe(true);
    expect(waitingOf(next)).toEqual({ slot: 1, times: 2 });
    // The cursed letter uses it up, scores 0 and lifts the curse.
    const letter = act(next, { type: "callLetter", letter: "E" });
    expect(player(letter, "ana").score).toBe(0);
    expect(publicView(letter).players[0]).toMatchObject({
      cursed: false,
      waitingDouble: null,
    });
    expect(ended(letter)).toEqual([]);
  });

  it("Capture takes back the turn player's own card, and the hand and the Double stay within three", () => {
    const state = game(
      {
        ana: [up("block"), toHeldCard("capture")],
        bruno: [toHeldCard("reverse")],
      },
      { effects: [double(0)] },
    );
    const open = act(
      play(state, "block"),
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "reverse" },
    );
    expect(open.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "ana" },
    });
    const next = act(open, { type: "playDefense", card: "capture" });
    expect(cards(next)).toEqual(["block"]);
    expect(waitingOf(next)).toEqual({ slot: 0, times: 2 });
  });
});

describe("players leaving and joining", () => {
  const aimed = () =>
    act(
      play(
        game({
          ana: [up("block"), up("x-ray")],
          bruno: [toHeldCard("shield")],
        }),
        "block",
      ),
      { type: "chooseTarget", target: "bruno" },
    );

  it("the attack's target leaves: the card comes back and the Double waits", () => {
    const next = act(aimed(), { type: "playerLeaves", player: "bruno" });
    expect(cards(next)).toEqual(["x-ray", "block"]);
    expect(waitingOf(next)).toEqual({ slot: 1, times: 2 });
    expect(ended(next)).toEqual([]);
  });

  it("the turn player leaves during the countdown: no event, and nobody has a Double", () => {
    const next = act(aimed(), { type: "playerLeaves", player: "ana" });
    expect(next.turn?.player).toBe("bruno");
    expect(ended(next)).toEqual([]);
    expect(next.effects).toEqual([]);
    expect(
      publicView(next).players.every((p) => p.waitingDouble === null),
    ).toBe(true);
  });

  it("the robbed player leaves during the pick: Card Steal comes back, at most three in all", () => {
    const state = game({
      ana: [up("card-steal"), up("block")],
      bruno: [up("curse")],
    });
    const picking = act(play(state, "card-steal"), {
      type: "chooseTarget",
      target: "bruno",
    });
    const next = act(picking, { type: "playerLeaves", player: "bruno" });
    expect(cards(next)).toEqual(["block", "card-steal"]);
    expect(waitingOf(next)).toEqual({ slot: 1, times: 2 });
  });

  it("a player who leaves while the Double's details are open closes them, and it still waits", () => {
    const next = act(game(), details, {
      type: "playerLeaves",
      player: "carla",
    });
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).toEqual([]);
    expect(waitingOf(next)).toEqual({ slot: 1, times: 2 });
  });

  it("nobody joins during the turn, and whoever joins after the guess has no Double", () => {
    const state = game();
    const join: ActionInput = { type: "playerJoins", name: "Davi" };
    expect(act(state, join)).toBe(state);
    const next = act(state, { type: "judgeGuess", correct: true }, join);
    expect(next.players).toHaveLength(4);
    expect(publicView(next).players.map((p) => p.waitingDouble)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(ended(next)).toEqual([]);
  });
});

describe("time and pauses", () => {
  const timed = () =>
    startTimer(
      game({ ana: [up("double")] }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
  const at = (state: GameState, now: number, input: ActionInput) =>
    reduce(state, { ...input, now, seed: 1 });

  it("the turn timer at zero leaves it waiting until the host passes", () => {
    const state = timed();
    const expired = at(state, 60000, {
      type: "timerExpired",
      timerId: state.turnTimer!.id,
    });
    expect(expired).toBe(state);
    expect(at(state, 59999, { type: "passTurn" })).toBe(state);
    expect(ended(at(state, 60000, { type: "passTurn" }))).toEqual([false]);
  });

  it("during the host's pause a second Double is refused, and a pass at zero still ends the first", () => {
    const paused = setPauseReason(timed(), "manual", true, 60000);
    expect(play(paused, "double")).toBe(paused);
    const next = at(paused, 70000, { type: "passTurn" });
    expect(ended(next)).toEqual([false]);
    expect(next.pauseReasons).toEqual(["manual"]);
  });

  it("a player at the wrong-letter limit who passes early loses it once", () => {
    const state = timed();
    state.settings = { ...sampleSettings, maxWrongLetters: 1 };
    state.players[0]!.wrongLetters = 1;
    expect(ended(at(state, 5000, { type: "passTurn" }))).toEqual([false]);
  });

  it("a pass over a blocked player ends it once", () => {
    const state = game();
    state.effects.push({ ...double(), id: 60, card: "block", on: "bruno" });
    const next = act(state, { type: "passTurn" });
    expect(next.turn?.player).toBe("carla");
    expect(ended(next)).toEqual([false]);
  });

  it("the last player still in who passes starts her new turn without it", () => {
    const state = game();
    for (const p of state.players.slice(1)) p.out = true;
    const next = act(state, { type: "passTurn" });
    expect(next.turn?.player).toBe("ana");
    expect(ended(next)).toEqual([false]);
    expect(waitingOf(next)).toBeNull();
  });
});

describe("details of a waiting Double", () => {
  it("hold letters, guesses and cards until closed, then time goes on", () => {
    const state = startTimer(
      game({ ana: [up("double")] }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
    const open = act(state, details);
    expect(act(open, { type: "callLetter", letter: "E" })).toBe(open);
    expect(act(open, { type: "judgeGuess", correct: true })).toBe(open);
    expect(play(open, "double")).toBe(open);
    const closed = act(open, { type: "closeCardDetails" });
    expect(closed.turnTimer?.endsAt).toBe(60000);
    expect(waitingOf(closed)).toEqual({ slot: 1, times: 2 });
  });

  it("switch between the hand's Double and the waiting one", () => {
    const open = act(game({ ana: [up("double")] }), details);
    const hand = act(open, {
      type: "openCardDetails",
      details: { kind: "hand", owner: "ana", index: 0 },
    });
    expect(publicView(hand).cardDetails?.at.kind).toBe("hand");
    expect(act(hand, details).cardDetails).toEqual({
      kind: "waiting",
      owner: "ana",
    });
  });

  // screens.md, Card details: time is held while the modal is open. Once the
  // Double ended no modal shows, so nothing may still be held for it.
  it("close when a passed turn ends the Double, so the next player can play", () => {
    const passed = act(game(), details, { type: "passTurn" });
    const view = publicView(passed);
    expect(passed.cardDetails === null).toBe(view.cardDetails === null);
    expect(view.pauseReasons.includes("cardDetails")).toBe(
      view.cardDetails !== null,
    );
  });
});

describe("the last card", () => {
  it("is the card waiting for its pick, and none once it is picked", () => {
    const picking = play(game({ ana: [up("x-ray")] }), "x-ray");
    expect(publicView(picking).lastCard).toBe("x-ray");
    const done = act(picking, { type: "choosePosition", position: 0 });
    expect(publicView(done).lastCard).toBeNull();
  });

  it("is never a defense, face down or face up", () => {
    const state = play(
      game({
        ana: [up("block"), toHeldCard("shield")],
        bruno: [toHeldCard("shield")],
      }),
      "block",
    );
    const refused = play(state, "shield");
    expect(refused).toBe(state);
    const defended = act(
      state,
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "shield" },
    );
    expect(kinds(defended)).toContain("attackDefended");
    expect(publicView(defended).lastCard).toBeNull();
  });
});

// cards.md, Hand rules: Double lasts only for the turn it is played in.
it("ending the game during the turn leaves no Double waiting at the podium", () => {
  const next = act(game(), { type: "endGame" });
  expect(next.phase.kind).toBe("podium");
  expect(ended(next)).toEqual([]);
  expect(waitingOf(next)).toBeNull();
});

describe("whatever the sequence", () => {
  const pool: CardId[] = [
    "double",
    "double",
    "card-steal",
    "card-steal",
    "x-ray",
    "second-chance",
    "all-or-nothing",
    "cut-in",
    "block",
    "curse",
    "pressure",
    "toll",
    "banned-letter",
    "extra-life",
    "shield",
    "reverse",
    "deflect",
    "capture",
  ];
  const defenses: DefenseCardId[] = ["shield", "reverse", "deflect", "capture"];
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

  function moves(state: GameState, rng: () => number): ActionInput[] {
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rng() * list.length)]!;
    const { phase } = state;
    const some = pick(state.players);
    const rare: ActionInput[] =
      rng() < 0.05
        ? [
            { type: "playerLeaves", player: some.id },
            { type: "playerJoins", name: `N${state.nextId}` },
          ]
        : [];
    if (state.cardDetails) return [{ type: "closeCardDetails" }];
    if (state.heldBack?.some((h) => h.kind === "lastPlaceCards"))
      return [{ type: "closeLastPlaceCards" }];
    const pending = state.pendingCards[0];
    if (pending)
      return [
        {
          type: "resolveIncomingCard",
          pending: pending.id,
          discard: pick(["new", 0, 1, 2] as const),
        },
      ];
    switch (phase.kind) {
      case "turn": {
        const turn = state.players.find((p) => p.id === state.turn?.player)!;
        const hand = turn.hand.map((h): ActionInput => ({
          type: "playCard",
          player: turn.id,
          card: h.card,
        }));
        return [
          ...rare,
          ...hand,
          ...hand,
          { type: "playCard", player: some.id, card: "cut-in" },
          { type: "playCard", player: some.id, card: "pressure" },
          { type: "callLetter", letter: pick(alphabet) },
          { type: "judgeGuess", correct: rng() < 0.3 },
          { type: "passTurn" },
          ...(rng() < 0.2
            ? [
                {
                  type: "openCardDetails" as const,
                  details: { kind: "waiting" as const, owner: turn.id },
                },
              ]
            : []),
        ];
      }
      case "choosingTarget":
      case "choosingRedirectTarget":
        return [
          ...rare,
          {
            type:
              phase.kind === "choosingTarget"
                ? "chooseTarget"
                : "chooseRedirectTarget",
            target: some.id,
          },
        ];
      case "choosingPosition":
        return [
          ...rare,
          { type: "choosePosition", position: Math.floor(rng() * 13) },
        ];
      case "choosingLetter":
        return [...rare, { type: "chooseLetter", letter: pick(alphabet) }];
      case "choosingSteal":
        return [
          ...rare,
          ...some.hand.map((h): ActionInput => ({
            type: "chooseSteal",
            from: some.id,
            card: h.card,
          })),
        ];
      case "reaction":
        return [
          ...rare,
          { type: "letAttackThrough" },
          ...defenses.map((card): ActionInput => ({
            type: "playDefense",
            card,
          })),
        ];
      case "afterMiss":
        return [
          ...rare,
          { type: "declineAfterMiss" },
          { type: "playCard", player: phase.player, card: "second-chance" },
        ];
      case "cutInGuess":
        return [...rare, { type: "judgeGuess", correct: rng() < 0.3 }];
      default:
        return [...rare, { type: "nextRound" }];
    }
  }

  const waitingIn = (state: GameState, id: string) =>
    state.effects.filter((e) => e.card === "double" && e.on === id).length;

  function check(before: GameState, after: GameState, action: ActionInput) {
    const view = publicView(after);
    for (const p of after.players) {
      const waits = waitingIn(after, p.id);
      expect(p.hand.length + waits).toBeLessThanOrEqual(3);
      const single = p.hand
        .map((h) => h.card)
        .filter((c) => !(defenses as CardId[]).includes(c));
      expect(new Set(single).size).toBe(single.length);
    }
    for (const p of view.players)
      if (p.waitingDouble) expect(p.id).toBe(after.turn?.player);

    const ends = after.events.filter((e) => e.kind === "doubleEnded");
    expect(ends.length).toBeLessThanOrEqual(1);
    const letter = after.events.some(
      (e) => e.kind === "letterRevealed" || e.kind === "letterMissed",
    );
    if (ends[0]) {
      expect(letter).toBe(false);
      expect(waitingIn(before, ends[0].player)).toBeGreaterThan(0);
      expect(waitingIn(after, ends[0].player)).toBe(0);
    } else {
      // Gone without an event: only a letter, the round's end or a leaver.
      const gone = before.players.some(
        (p) => waitingIn(before, p.id) > 0 && waitingIn(after, p.id) === 0,
      );
      if (gone)
        expect(
          letter ||
            kinds(after).includes("roundEnded") ||
            action.type === "playerLeaves",
        ).toBe(true);
    }
    const ids = after.events.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toBeLessThan(after.nextId);

    // Another hidden defense, or other hidden letters, must look the same.
    const swapped: GameState = {
      ...after,
      players: after.players.map((p) => ({
        ...p,
        hand: p.hand.map((h) =>
          h.faceUp
            ? h
            : { ...h, card: h.card === "shield" ? "reverse" : "shield" },
        ),
      })),
    };
    expect(publicView(swapped)).toEqual(view);
    const { round } = after;
    if (round && after.turn) {
      const free = alphabet.find(
        (l) =>
          !round.called.includes(l) &&
          !round.removed.includes(l) &&
          !round.word.toUpperCase().includes(l),
      );
      if (free) {
        const word = Array.from(round.word.normalize("NFC"))
          .map((char, i) =>
            letterAt(round.word, i) === null || round.revealed.includes(i)
              ? char
              : free,
          )
          .join("");
        expect(publicView({ ...after, round: { ...round, word } })).toEqual(
          view,
        );
      }
    }
    expect(hostView(after).players).toEqual(view.players);
  }

  it("the waiting Double keeps its limits, its events and its secrets", () => {
    let seen = 0;
    for (let seed = 1; seed <= 250; seed++) {
      const rng = createRng(seed, "walk");
      const hand = () => {
        const cardsOf = new Set<CardId>();
        while (cardsOf.size < 3)
          cardsOf.add(pool[Math.floor(rng() * pool.length)]!);
        return [...cardsOf].map(toHeldCard);
      };
      let state = makeState({
        settings: {
          ...sampleSettings,
          gameEnd: { kind: "endless" },
        },
        players: ["ana", "bruno", "carla", "davi"].map((id) =>
          makePlayer(id, { hand: hand(), score: 3, roundPoints: 3 }),
        ),
        round: makeRound({ prizePosition: 0 }),
        nextId: 10,
      });
      const history = [state];
      for (let step = 0; step < 50; step++) {
        // Undo to any earlier point, then go another way.
        if (rng() < 0.1)
          state = structuredClone(history[Math.floor(rng() * history.length)]!);
        freeze(state);
        const list = moves(state, rng);
        const action = list[Math.floor(rng() * list.length)];
        if (!action) continue;
        const next = act(state, action);
        expect(act(structuredClone(state), action)).toEqual(next);
        if (next === state) continue;
        check(state, next, action);
        seen += kinds(next).includes("doubleEnded") ? 1 : 0;
        history.push(next);
        state = next;
      }
    }
    // The walk did reach what it checks.
    expect(seen).toBeGreaterThan(50);
    // Takes 2 to 4 s alone, more on a busy machine.
  }, 30_000);
});
