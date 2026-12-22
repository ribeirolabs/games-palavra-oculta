import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { config } from "./config";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { setPauseReason, startTimer } from "./timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  PendingCard,
  PlayerId,
} from "./types";

// Edge cases of the full-hand pause and the held-back steps, across actions.
// No card rules: nothing here plays a card.
vi.mock("./cards", () => ({
  getCard: (): CardDefinition | undefined => undefined,
  allCards: () => [],
}));

const act = (state: GameState, input: ActionInput, now: number) =>
  reduce(state, { ...input, now, seed: 1 });

const choose = (
  state: GameState,
  discard: number | "new",
  now: number,
  pending = state.pendingCards[0]?.id ?? -1,
) => act(state, { type: "resolveIncomingCard", pending, discard }, now);

const pendingOf = (state: GameState, player: PlayerId) =>
  state.pendingCards.find((p) => p.player === player)?.id ?? -1;

const full: CardId[] = ["double", "x-ray", "curse"];
const cardsIn = (...cards: CardId[]) => cards.map(toHeldCard);

const waiting = (
  id: number,
  player: PlayerId,
  card: CardId,
  source: PendingCard["source"] = "streak",
): PendingCard => ({ id, player, card, source });

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card) ?? [];

/** ana to play with a full hand, one letter short of a streak card; turn timer from 0 for 60 s. */
function turn(overrides: Partial<GameState> = {}): GameState {
  const state = makeState({
    settings: { ...makeState().settings, streakLength: 3 },
    players: [
      makePlayer("ana", { streak: 2, hand: full.map(toHeldCard) }),
      makePlayer("bruno"),
      makePlayer("carla", { hand: cardsIn("shield", "pressure") }),
    ],
    round: makeRound({ prizePosition: null }),
    ...overrides,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** ana's Q at 20000, so 50 s left with the 10 s it gives back: a streak card waits; with the star on Q a prize is held back. */
const calledQ = (overrides: Partial<GameState> = {}, now = 20000) =>
  act(turn(overrides), { type: "callLetter", letter: "Q" }, now);

/** Round 1 over: `last` have 0 points and a full hand, everyone else 5. */
function roundEnd(
  overrides: Partial<GameState> = {},
  last: PlayerId[] = ["ana"],
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    players: ["ana", "bruno", "carla"].map((id) =>
      last.includes(id)
        ? makePlayer(id, { score: 0, hand: full.map(toHeldCard) })
        : makePlayer(id, { score: 5 }),
    ),
    ...overrides,
  });
}

const withShop = { settings: { ...makeState().settings, shop: true } };

/** No hand over the limit, no two copies of a card, nor a copy among its waiting cards. */
function expectValidHands(state: GameState) {
  for (const p of state.players) {
    const cards = [
      ...p.hand.map((h) => h.card),
      ...state.pendingCards.filter((w) => w.player === p.id).map((w) => w.card),
    ];
    expect(p.hand.length).toBeLessThanOrEqual(config.handSize);
    expect(new Set(cards).size).toBe(cards.length);
  }
}

describe("two players with waiting cards at once", () => {
  /** ana's streak card and carla's card wait, ana's prize is held back; the pause began at 10000. */
  const both = () =>
    setPauseReason(
      turn({
        players: [
          makePlayer("ana", { streak: 0, hand: full.map(toHeldCard) }),
          makePlayer("bruno"),
          makePlayer("carla", { hand: full.map(toHeldCard) }),
        ],
        pendingCards: [
          waiting(50, "ana", "block"),
          waiting(51, "carla", "toll", "lastPlace"),
        ],
        heldBack: [{ kind: "prizeDraw", player: "ana" }],
        nextId: 100,
      }),
      "incomingCard",
      true,
      10000,
    );

  it("a held-back prize is drawn only once every waiting card is chosen, then the turn resumes with its time left", () => {
    const anaChose = choose(both(), "new", 20000, 50);
    expect(anaChose.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
    expect(anaChose.pendingCards.map((p) => p.player)).toEqual(["carla"]);
    expect(anaChose.pauseReasons).toEqual(["incomingCard"]);
    expect(anaChose.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });

    const carlaChose = choose(anaChose, "new", 30000, 51);
    expect(carlaChose.pendingCards).toMatchObject([
      { player: "ana", source: "prize" },
    ]);
    expect(carlaChose.heldBack).toEqual([]);
    expect(carlaChose.pauseReasons).toEqual(["incomingCard"]);
    expect(carlaChose.turnTimer?.remainingMs).toBe(50000);
    expectValidHands(carlaChose);

    const done = choose(carlaChose, "new", 40000);
    expect(done.pauseReasons).toEqual([]);
    expect(done.turnTimer?.endsAt).toBe(
      90000 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(done.turn?.player).toBe("ana");
  });

  it("when the prize's owner chooses last, the prize is drawn by that same choice", () => {
    const carlaChose = choose(both(), "new", 20000, 51);
    expect(carlaChose.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
    const anaChose = choose(carlaChose, 0, 30000, 50);
    expect(anaChose.pendingCards).toMatchObject([
      { player: "ana", source: "prize" },
    ]);
    expect(handOf(anaChose, "ana")).toEqual(["block", "x-ray", "curse"]);
    expect(anaChose.heldBack).toEqual([]);
    expectValidHands(anaChose);
  });

  it("a streak card and a prize on the word's last letter: the prize comes at the round end and the next round waits for the host", () => {
    // Every letter but the Q at position 7 is already shown.
    const held = calledQ({
      round: makeRound({
        prizePosition: 7,
        revealed: [0, 1, 2, 4, 5, 8, 9, 10, 11, 12],
      }),
    });
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);

    const prize = choose(held, "new", 20000);
    expect(prize.phase.kind).toBe("roundEnd");
    expect(prize.roundNumber).toBe(1);
    expect(prize.pendingCards).toMatchObject([
      { player: "ana", source: "prize" },
    ]);

    const chosen = choose(prize, "new", 30000);
    expect(chosen.phase.kind).toBe("roundEnd");
    expect(chosen.roundNumber).toBe(1);
    expect(chosen.pauseReasons).toEqual([]);
  });
});

describe("the last-place card while the shop is held back", () => {
  it("a tie where one hand has room: the shop opens after the one choice, not before", () => {
    const state = roundEnd({
      ...withShop,
      players: [
        makePlayer("ana", { score: 0, hand: full.map(toHeldCard) }),
        makePlayer("bruno", { score: 0, hand: [toHeldCard("double")] }),
        makePlayer("carla", { score: 5 }),
      ],
      // The shop starts with carla, the one who can pay.
      round: makeRound({ startingPlayer: "bruno" }),
    });
    const shown = act(state, { type: "nextRound" }, 30000);
    const held = act(shown, { type: "closeLastPlaceCards" }, 30000);
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.countdown).toBeNull();
    expect(handOf(held, "bruno")).toHaveLength(2);
    expect(held.pendingCards).toMatchObject([{ player: "ana" }]);

    const after = choose(held, "new", 40000);
    expect(after.phase.kind).toBe("shop");
    expect(after.countdown).toMatchObject({
      kind: "shop",
      endsAt: 55000 + config.choiceWaitSeconds.refuse * 1000,
    });
    expect(after.heldBack).toEqual([]);
  });

  it("the waiting player leaving opens the held shop once, without them", () => {
    const held = act(roundEnd(withShop), { type: "nextRound" }, 30000);
    const after = act(held, { type: "playerLeaves", player: "ana" }, 40000);
    expect(after.phase).toMatchObject({
      kind: "shop",
      order: ["bruno", "carla"],
      index: 0,
    });
    expect(after.countdown).toMatchObject({ kind: "shop", endsAt: 55000 });
    expect(after.heldBack).toEqual([]);
    expect(after.pauseReasons).toEqual([]);
    expect(act(after, { type: "nextRound" }, 41000)).toBe(after);
  });
});

describe("a choice settled by a player leaving", () => {
  it("the held round start runs once: rare cards count down once and a second press does nothing", () => {
    const state = roundEnd(
      {
        players: [
          makePlayer("ana", { score: 0, hand: full.map(toHeldCard) }),
          makePlayer("bruno", { score: 0, hand: full.map(toHeldCard) }),
          makePlayer("carla", { score: 5, hand: [toHeldCard("toll")] }),
        ],
      },
      ["ana", "bruno"],
    );
    const shown = act(state, { type: "nextRound" }, 30000);
    const held = act(shown, { type: "closeLastPlaceCards" }, 30000);
    expect(held.pendingCards).toHaveLength(2);

    const left = act(held, { type: "playerLeaves", player: "bruno" }, 40000);
    expect(left.phase.kind).toBe("roundEnd");
    expect(left.heldBack).toEqual([{ kind: "shopOrRoundStart" }]);
    expect(left.pauseReasons).toEqual(["incomingCard"]);

    const after = choose(left, "new", 50000);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.heldBack).toEqual([]);
    expect(
      after.players.find((p) => p.id === "carla")?.hand[0]?.roundsLeft,
    ).toBe(config.rareExpiryRounds - 1);
    expect(act(after, { type: "nextRound" }, 51000)).toBe(after);
  });

  it("the last-place owner leaving during the choice with nobody able to pay gives the notice once", () => {
    const state = roundEnd({
      settings: { ...makeState().settings, shop: true },
      players: [
        makePlayer("ana", { score: 0, hand: full.map(toHeldCard) }),
        makePlayer("bruno", { score: 1, hand: [toHeldCard("toll")] }),
        makePlayer("carla", { score: 1 }),
        makePlayer("dani", { score: 1 }),
      ],
    });
    const held = act(state, { type: "nextRound" }, 30000);
    expect(held.pendingCards).toMatchObject([{ player: "ana" }]);

    const left = act(held, { type: "playerLeaves", player: "ana" }, 40000);
    expect(left.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    expect(
      left.events.filter((e) => e.kind === "shopSkipped" && e.player === null),
    ).toHaveLength(1);
    expect(left.heldBack).toEqual([]);
    expect(left.pauseReasons).toEqual([]);
    const toll = () =>
      left.players.find((p) => p.id === "bruno")?.hand[0]?.roundsLeft;
    expect(toll()).toBe(config.rareExpiryRounds - 1);

    const started = act(left, { type: "closeNobodyCanBuy" }, 41000);
    expect(started.phase.kind).toBe("turn");
    expect(
      started.players.find((p) => p.id === "bruno")?.hand[0]?.roundsLeft,
    ).toBe(config.rareExpiryRounds - 1);
  });

  it("under a host pause the owner leaving during the choice opens the shop with its clock stopped at full time", () => {
    const state = roundEnd({
      settings: { ...makeState().settings, shop: true },
    });
    const held = act(state, { type: "nextRound" }, 30000);
    const paused = act(
      held,
      { type: "setPause", reason: "manual", paused: true },
      35000,
    );
    const after = act(paused, { type: "playerLeaves", player: "ana" }, 40000);
    expect(after.phase.kind).toBe("shop");
    expect(after.countdown).toMatchObject({
      kind: "shop",
      endsAt: null,
      remainingMs: config.shopSeconds * 1000,
    });
  });

  it("another player leaving changes nothing about the pause", () => {
    const held = calledQ();
    const after = act(held, { type: "playerLeaves", player: "carla" }, 20000);
    expect(after.pendingCards).toHaveLength(1);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
    expect(after.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
    expect(after.turn?.player).toBe("ana");
  });

  it("the turn player leaving while someone else's card waits: the next turn starts held, with its full time once chosen", () => {
    const state = setPauseReason(
      turn({
        pendingCards: [waiting(50, "carla", "block", "shop")],
        nextId: 100,
      }),
      "incomingCard",
      true,
      10000,
    );
    const left = act(state, { type: "playerLeaves", player: "ana" }, 20000);
    expect(left.turn?.player).toBe("bruno");
    expect(left.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    expect(left.pauseReasons).toEqual(["incomingCard"]);

    const after = choose(left, "new", 30000);
    expect(after.turnTimer?.endsAt).toBe(
      90000 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(after.pauseReasons).toEqual([]);
  });

  it("the choosing player leaves with the details open on their waiting card: the next turn runs at once", () => {
    const held = calledQ();
    const open = act(
      held,
      {
        type: "openCardDetails",
        details: { kind: "pending", id: pendingOf(held, "ana") },
      },
      15000,
    );
    expect(open.cardDetails).not.toBeNull();
    const after = act(open, { type: "playerLeaves", player: "ana" }, 20000);
    expect(after.turn?.player).toBe("bruno");
    expect(after.cardDetails).toBeNull();
    expect(after.pauseReasons).toEqual([]);
    expect(after.turnTimer?.endsAt).toBe(80000);
  });
});

describe("a choice settled by a player leaving, with other rules in play", () => {
  it("the attack's target leaves with their card waiting: the attack card goes back and the turn resumes with its time left", () => {
    let state = turn({
      phase: {
        kind: "reaction",
        attack: { card: "block", from: "ana", target: "bruno", chain: [] },
      },
      players: [
        makePlayer("ana", {
          score: 4,
          hand: cardsIn("double", "x-ray"),
        }),
        makePlayer("bruno", {
          hand: cardsIn("shield", "double", "x-ray"),
        }),
        makePlayer("carla", { score: 2 }),
      ],
      pendingCards: [waiting(50, "bruno", "toll")],
      nextId: 100,
    });
    state = setPauseReason(state, "reaction", true, 4000);
    state = startTimer(
      state,
      "countdown",
      { kind: "reaction", owner: "bruno", durationMs: 5000 },
      4000,
    );
    state = setPauseReason(state, "incomingCard", true, 6000);

    const after = act(state, { type: "playerLeaves", player: "bruno" }, 20000);
    expect(after.phase.kind).toBe("turn");
    expect(after.countdown).toBeNull();
    expect(after.pendingCards).toEqual([]);
    expect(after.pauseReasons).toEqual([]);
    expect(after.turnTimer?.endsAt).toBe(76000);
    expect(handOf(after, "ana")).toEqual(["double", "x-ray", "block"]);
    expect(after.players.map((p) => p.score)).toEqual([4, 2]);
  });

  it("a player who leaves and comes back as a new one while the round start is held plays the next round, with no last-place card", () => {
    const shown = act(
      roundEnd({}, ["ana", "bruno"]),
      { type: "nextRound" },
      30000,
    );
    const held = act(shown, { type: "closeLastPlaceCards" }, 30000);
    const left = act(held, { type: "playerLeaves", player: "bruno" }, 31000);
    const back = act(left, { type: "playerJoins", name: "bruno" }, 32000);
    const newcomer = back.players[2]?.id ?? "";
    expect(newcomer).not.toBe("bruno");
    expect(back.phase.kind).toBe("roundEnd");

    const after = choose(back, "new", 40000);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.players.map((p) => p.id)).toEqual(["ana", "carla", newcomer]);
    expect(handOf(after, newcomer)).toEqual([]);
    expect(after.pendingCards).toEqual([]);
  });
});

describe("the host's pause on top of the full-hand pause", () => {
  it("lifting the host's pause first keeps the turn held, and the choice resumes it with the exact time left", () => {
    const held = calledQ();
    const paused = act(
      held,
      { type: "setPause", reason: "manual", paused: true },
      21000,
    );
    expect(choose(paused, "new", 22000)).toBe(paused);
    const unpaused = act(
      paused,
      { type: "setPause", reason: "manual", paused: false },
      30000,
    );
    expect(unpaused.pauseReasons).toEqual(["incomingCard"]);
    expect(unpaused.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });
    const after = choose(unpaused, "new", 40000);
    expect(after.turnTimer?.endsAt).toBe(
      90000 + config.choiceWaitSeconds.refuse * 1000,
    );
  });

  it("a held round start that runs under the menu starts held, with its full time once the menu closes", () => {
    const held = act(roundEnd(), { type: "nextRound" }, 30000);
    const menu = act(
      held,
      { type: "setPause", reason: "menu", paused: true },
      31000,
    );
    const left = act(menu, { type: "playerLeaves", player: "ana" }, 35000);
    expect(left.phase.kind).toBe("turn");
    expect(left.roundNumber).toBe(2);
    // Round 1 started with ana, who left: bruno, who sat after her, starts.
    expect(left.turn?.player).toBe("bruno");
    expect(left.pauseReasons).toEqual(["menu"]);
    expect(left.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    const closed = act(
      left,
      { type: "setPause", reason: "menu", paused: false },
      50000,
    );
    expect(closed.turnTimer?.endsAt).toBe(110000);
  });
});

describe("card details on top of the full-hand pause", () => {
  it("details opened and closed during the choice don't move the turn timer", () => {
    const held = calledQ();
    const open = act(
      held,
      { type: "openCardDetails", details: { owner: "ana", index: 0 } },
      21000,
    );
    expect(choose(open, "new", 22000)).toBe(open);
    const closed = act(open, { type: "closeCardDetails" }, 25000);
    expect(closed.pauseReasons).toEqual(["incomingCard"]);
    expect(closed.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });
    const after = choose(closed, "new", 30000);
    expect(after.turnTimer?.endsAt).toBe(
      80000 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(after.pauseReasons).toEqual([]);
  });
});

describe("a countdown running when the choice opens", () => {
  it("a defense countdown resumes with its own time left, and the turn stays held by the attack", () => {
    // ana attacks bruno at 4000; carla's card starts waiting at 6000.
    let state = turn({
      phase: {
        kind: "reaction",
        attack: { card: "block", from: "ana", target: "bruno", chain: [] },
      },
      players: [
        makePlayer("ana", { hand: full.map(toHeldCard) }),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla", { hand: full.map(toHeldCard) }),
      ],
      pendingCards: [waiting(50, "carla", "toll")],
      nextId: 100,
    });
    state = setPauseReason(state, "reaction", true, 4000);
    state = startTimer(
      state,
      "countdown",
      { kind: "reaction", owner: "bruno", durationMs: 5000 },
      4000,
    );
    state = setPauseReason(state, "incomingCard", true, 6000);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 3000 });

    expect(act(state, { type: "playDefense", card: "shield" }, 7000)).toBe(
      state,
    );
    const after = choose(state, "new", 20000);
    expect(after.phase.kind).toBe("reaction");
    expect(after.countdown?.endsAt).toBe(23000);
    expect(after.turnTimer).toMatchObject({ endsAt: null, remainingMs: 56000 });
    expect(after.pauseReasons).toEqual(["reaction"]);
  });
});

describe("the turn timer's last millisecond", () => {
  it("a choice opened by a letter with 1 ms left keeps that 1 ms and the letter's 10 s: the host can pass only once they run out", () => {
    const held = calledQ({}, 59999);
    expect(held.turnTimer).toMatchObject({ endsAt: null, remainingMs: 10001 });
    expect(act(held, { type: "passTurn" }, 1_000_000)).toBe(held);

    const after = choose(held, "new", 100000);
    expect(after.turnTimer?.endsAt).toBe(
      110001 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(act(after, { type: "passTurn" }, 110000)).toBe(after);
    const passed = act(
      after,
      { type: "passTurn" },
      after.turnTimer?.endsAt ?? -1,
    );
    expect(passed.turn?.player).toBe("bruno");
  });
});

describe("Play Again during a held-back step", () => {
  it("an early end with a last-place card waiting and the round start held: Play Again starts a clean game", () => {
    const held = act(roundEnd(), { type: "nextRound" }, 30000);
    const paused = act(
      held,
      { type: "setPause", reason: "manual", paused: true },
      31000,
    );
    const podium = act(paused, { type: "endGame" }, 32000);
    expect(podium.phase.kind).toBe("podium");
    expect(podium.pendingCards).toEqual([]);
    expect(podium.pauseReasons).toEqual([]);

    const again = act(podium, { type: "playAgain" }, 40000);
    expect(again.phase.kind).toBe("turn");
    expect(again.roundNumber).toBe(1);
    expect(again.heldBack).toEqual([]);
    expect(again.pendingCards).toEqual([]);
    // A new game starts on the host's pause only; the timer waits for it.
    expect(again.pauseReasons).toEqual(["manual"]);
    expect(again.turnTimer?.endsAt).toBeNull();
  });

  it("an early end with a prize held back: the new game draws no stale prize at its first choice", () => {
    const held = calledQ({ round: makeRound({ prizePosition: 7 }) });
    const again = act(
      act(held, { type: "endGame" }, 20000),
      { type: "playAgain" },
      30000,
    );
    expect(again.heldBack).toEqual([]);
    expect(again.events.some((e) => e.kind === "cardEarned")).toBe(false);
  });
});

describe("replays", () => {
  it("the same actions give the same game even when now jumps far ahead during the pause", () => {
    const run = () => {
      const held = calledQ({ round: makeRound({ prizePosition: 7 }) });
      const tick = act(
        held,
        { type: "timerExpired", timerId: held.turnTimer?.id ?? "" },
        5_000_000_000_000,
      );
      expect(tick).toBe(held);
      const prize = choose(held, 0, 5_000_000_000_000);
      return choose(prize, "new", 9_000_000_000_000);
    };
    const first = run();
    expect(first).toEqual(run());
    expect(first.turnTimer?.endsAt).toBe(
      9_000_000_000_000 + 50000 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(first.pauseReasons).toEqual([]);
    expectValidHands(first);
  });
});
