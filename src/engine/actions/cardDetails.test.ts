import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { setPauseReason, startTimer } from "../timer";
import type { CardDetails, CardId, GameState, TimerKind } from "../types";
import { publicView } from "../view";
import handlers from "./cardDetails";

const open = (state: GameState, owner: string, index: number, now = 0) =>
  handlers.openCardDetails(state, {
    type: "openCardDetails",
    details: { owner, index },
    now,
    seed: 0,
  });

const openAt = (state: GameState, details: CardDetails, now = 0) =>
  handlers.openCardDetails(state, {
    type: "openCardDetails",
    details,
    now,
    seed: 0,
  });

const close = (state: GameState, now = 0) =>
  handlers.closeCardDetails(state, { type: "closeCardDetails", now, seed: 0 });

const hand = (...cards: CardId[]) => cards.map(toHeldCard);

/** ana holds two cards, bruno a face-down shield, carla two cards. */
function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    players: [
      makePlayer("ana", { hand: hand("block", "double") }),
      makePlayer("bruno", { hand: [toHeldCard("shield")] }),
      makePlayer("carla", { hand: hand("x-ray", "curse") }),
    ],
    ...overrides,
  });
}

function withTimers(state: GameState, countdown: TimerKind): GameState {
  const turn = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startTimer(
    turn,
    "countdown",
    { kind: countdown, owner: null, durationMs: 15000 },
    0,
  );
}

describe("card details", () => {
  it("opening a card pauses every countdown", () => {
    const next = open(withTimers(game(), "shop"), "ana", 0, 5000);
    expect(next.cardDetails).toEqual({ kind: "hand", owner: "ana", index: 0 });
    expect(next.pauseReasons).toEqual(["cardDetails"]);
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 55000 });
    expect(next.countdown).toMatchObject({ endsAt: null, remainingMs: 10000 });
  });

  it("closing resumes them", () => {
    const opened = open(withTimers(game(), "shop"), "ana", 0, 5000);
    const next = close(opened, 9000);
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).toEqual([]);
    expect(next.turnTimer?.endsAt).toBe(64000);
    expect(next.countdown?.endsAt).toBe(19000);
  });

  it('a face-down card opens as "a defense"', () => {
    const state = game();
    const next = open(state, "bruno", 0);
    expect(next).not.toBe(state);
    expect(next.cardDetails).toEqual({
      kind: "hand",
      owner: "bruno",
      index: 0,
    });
    expect(next.players[1]?.hand[0]).toEqual({
      card: "shield",
      faceUp: false,
      roundsLeft: null,
    });
  });

  it("opening another card replaces it", () => {
    const first = open(withTimers(game(), "shop"), "ana", 0, 5000);
    const next = open(first, "carla", 1, 7000);
    expect(next.cardDetails).toEqual({
      kind: "hand",
      owner: "carla",
      index: 1,
    });
    expect(next.pauseReasons).toEqual(["cardDetails"]);
    expect(next.turnTimer).toEqual(first.turnTimer);
    expect(next.countdown).toEqual(first.countdown);
  });

  it("opening the open card again changes nothing", () => {
    const state = open(game(), "ana", 0);
    expect(open(state, "ana", 0, 3000)).toBe(state);
    expect(openAt(state, { kind: "hand", owner: "ana", index: 0 })).toBe(state);
  });

  it("only a card in a hand opens", () => {
    const state = game();
    expect(open(state, "nobody", 0)).toBe(state);
    expect(open(state, "ana", -1)).toBe(state);
    expect(open(state, "ana", 2)).toBe(state);
    expect(open(state, "ana", 0.5)).toBe(state);
  });

  it("details open on a waiting card", () => {
    const state = game({
      players: [makePlayer("ana", { hand: hand("block", "double", "x-ray") })],
      pendingCards: [{ id: 1, player: "ana", card: "curse", source: "streak" }],
    });
    const next = openAt(state, { kind: "pending", id: 1 });
    expect(next.cardDetails).toEqual({ kind: "pending", id: 1 });
    expect(next.pauseReasons).toEqual(["cardDetails"]);
  });

  it("a card that no longer waits can't open", () => {
    const state = game({
      pendingCards: [{ id: 1, player: "ana", card: "curse", source: "streak" }],
    });
    expect(openAt(state, { kind: "pending", id: 7 })).toBe(state);
  });

  const attack = {
    card: "block" as const,
    from: "ana",
    target: "bruno",
    chain: [],
  };

  it("details open on the attack card during the countdown", () => {
    const next = openAt(game({ phase: { kind: "reaction", attack } }), {
      kind: "attack",
    });
    expect(next.cardDetails).toEqual({ kind: "attack" });
    expect(next.pauseReasons).toEqual(["cardDetails"]);
  });

  it("details open on the attack card while its target is chosen", () => {
    const state = game({
      phase: {
        kind: "choosingTarget",
        play: { player: "ana", card: "block" },
      },
    });
    expect(openAt(state, { kind: "attack" }).cardDetails).toEqual({
      kind: "attack",
    });
  });

  it("details open on the attack card while a deflected attack waits for its new target", () => {
    const state = game({ phase: { kind: "choosingRedirectTarget", attack } });
    expect(openAt(state, { kind: "attack" }).cardDetails).toEqual({
      kind: "attack",
    });
  });

  // Decision 111.
  describe("during the X-Ray pick", () => {
    // X-Ray already left carla's hand.
    const picking = (overrides?: Partial<GameState>) =>
      game({
        players: [
          makePlayer("ana", { hand: hand("block", "double") }),
          makePlayer("bruno", { hand: [toHeldCard("shield")] }),
          makePlayer("carla", { hand: hand("curse") }),
        ],
        phase: {
          kind: "choosingPosition",
          play: { player: "carla", card: "x-ray" },
        },
        ...overrides,
      });

    it("card details don't open", () => {
      const state = picking();
      const next = open(state, "ana", 0);
      expect(next).toBe(state);
      expect(next.cardDetails).toBeNull();
      expect(next.pauseReasons).toEqual([]);
    });

    it("not the picking player's own hand either", () => {
      const state = picking();
      expect(open(state, "carla", 0)).toBe(state);
    });

    it("not the card being played", () => {
      const state = picking();
      expect(openAt(state, { kind: "attack" })).toBe(state);
    });

    it("details still open in the turn", () => {
      const next = open(picking({ phase: { kind: "turn" } }), "ana", 0);
      expect(next.cardDetails).toEqual({
        kind: "hand",
        owner: "ana",
        index: 0,
      });
    });
  });

  // Decision 111 is only about X-Ray: screens.md opens any other card.
  it.each([
    ["choosingTarget", "block"],
    ["choosingLetter", "banned-letter"],
    ["choosingSteal", "card-steal"],
  ] as const)("a hand card still opens during %s", (kind, card) => {
    const state = withTimers(
      game({ phase: { kind, play: { player: "ana", card } } }),
      "shop",
    );
    const next = open(state, "bruno", 0, 5000);
    expect(next.cardDetails).toEqual({
      kind: "hand",
      owner: "bruno",
      index: 0,
    });
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 55000 });
    expect(close(next, 9000).turnTimer?.endsAt).toBe(64000);
  });

  it("no attack card outside an attack", () => {
    const turn = game();
    expect(openAt(turn, { kind: "attack" })).toBe(turn);
    const end = game({ phase: { kind: "roundEnd", end: { kind: "nobody" } } });
    expect(openAt(end, { kind: "attack" })).toBe(end);
  });

  it("switching from a hand card to the attack card keeps the time left", () => {
    const state = withTimers(
      game({ phase: { kind: "reaction", attack } }),
      "reaction",
    );
    const first = open(state, "ana", 0, 5000);
    const next = openAt(first, { kind: "attack" }, 9000);
    expect(next.cardDetails).toEqual({ kind: "attack" });
    expect(next.turnTimer).toEqual(first.turnTimer);
    expect(next.countdown).toEqual(first.countdown);
  });

  it("closing with nothing open changes nothing", () => {
    const state = game();
    expect(close(state)).toBe(state);
  });

  it("closing keeps the host's pause", () => {
    const paused = setPauseReason(
      withTimers(game(), "shop"),
      "manual",
      true,
      0,
    );
    const next = close(open(paused, "ana", 0, 1000), 2000);
    expect(next.pauseReasons).toEqual(["manual"]);
    expect(next.turnTimer?.endsAt).toBeNull();
  });

  for (const kind of ["reaction", "afterMiss"] as const) {
    it(`details during the ${kind} countdown pause it too`, () => {
      const state = setPauseReason(withTimers(game(), kind), kind, true, 1000);
      const opened = open(state, "ana", 0, 3000);
      expect(opened.countdown).toMatchObject({
        endsAt: null,
        remainingMs: 12000,
      });
      const next = close(opened, 4000);
      expect(next.countdown?.endsAt).toBe(16000);
      expect(next.turnTimer).toMatchObject({
        endsAt: null,
        remainingMs: 59000,
      });
      expect(next.pauseReasons).toEqual([kind]);
    });
  }

  it("details open while a full-hand card waits", () => {
    const state = game({
      players: [
        makePlayer("ana", {
          hand: hand("block", "double", "x-ray"),
        }),
      ],
      pendingCards: [{ id: 1, player: "ana", card: "curse", source: "streak" }],
    });
    expect(open(state, "ana", 2).cardDetails).toEqual({
      kind: "hand",
      owner: "ana",
      index: 2,
    });
  });

  it("details open at round end", () => {
    const state = game({
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
    });
    const next = open(state, "ana", 1);
    expect(next.cardDetails).toEqual({ kind: "hand", owner: "ana", index: 1 });
    expect(next.pauseReasons).toEqual(["cardDetails"]);
  });

  it("a waiting Double opens as a face-up card", () => {
    const state = game({
      effects: [
        {
          id: 1,
          card: "double",
          from: "ana",
          on: "ana",
          sinceRound: 1,
          spent: false,
          slot: 1,
        },
      ],
    });
    const at: CardDetails = { kind: "waiting", owner: "ana" };
    const next = openAt(state, at);
    expect(next.pauseReasons).toEqual(["cardDetails"]);
    expect(publicView(next).cardDetails).toEqual({
      at,
      owner: "ana",
      card: { faceDown: false, card: "double", roundsLeft: null },
    });
    expect(openAt(next, at)).toBe(next);
    expect(openAt(state, { kind: "waiting", owner: "bruno" })).toBe(state);
  });

  it("a waiting Double can't open when none waits", () => {
    const state = game();
    expect(openAt(state, { kind: "waiting", owner: "ana" })).toBe(state);
  });
});
