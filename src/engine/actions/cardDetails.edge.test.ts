import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { setPauseReason, startTimer } from "../timer";
import type { GameState } from "../types";
import handlers from "./cardDetails";

const open = (state: GameState, owner: string, index: number, now = 0) =>
  handlers.openCardDetails(state, {
    type: "openCardDetails",
    owner,
    index,
    now,
    seed: 0,
  });

const close = (state: GameState, now = 0) =>
  handlers.closeCardDetails(state, { type: "closeCardDetails", now, seed: 0 });

function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    players: [
      makePlayer("ana", { hand: [toHeldCard("block"), toHeldCard("double")] }),
      makePlayer("bruno", { hand: [] }),
      makePlayer("carla", { hand: [toHeldCard("x-ray")], status: "left" }),
    ],
    ...overrides,
  });
}

const withTurnTimer = (state: GameState) =>
  startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );

describe("card details edge cases", () => {
  it("a player with an empty hand has nothing to open", () => {
    const state = game();
    expect(open(state, "bruno", 0)).toBe(state);
  });

  it("odd indexes don't open anything", () => {
    const state = game();
    expect(open(state, "ana", Number.NaN)).toBe(state);
    expect(open(state, "ana", Number.POSITIVE_INFINITY)).toBe(state);
  });

  it("switching to another card of the same player keeps the remaining time", () => {
    const first = open(withTurnTimer(game()), "ana", 0, 5000);
    const next = open(first, "ana", 1, 9000);
    expect(next.cardDetails).toEqual({ owner: "ana", index: 1 });
    expect(next.turnTimer).toEqual(first.turnTimer);
    expect(close(next, 20000).turnTimer?.endsAt).toBe(75000);
  });

  it("the host's pause set while details are open outlasts them", () => {
    let state = open(withTurnTimer(game()), "ana", 0, 1000);
    state = setPauseReason(state, "manual", true, 3000);
    state = close(state, 4000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59000 });
    state = setPauseReason(state, "manual", false, 10000);
    expect(state.turnTimer).toMatchObject({ endsAt: 69000 });
  });

  it("details opened at round end hold a timer started later", () => {
    let state = open(
      game({ phase: { kind: "roundEnd", end: { kind: "nobody" } } }),
      "ana",
      0,
    );
    state = startTimer(
      state,
      "countdown",
      { kind: "shop", owner: "ana", durationMs: 15000 },
      2000,
    );
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 15000 });
    expect(close(state, 7000).countdown?.endsAt).toBe(22000);
  });

  it("a countdown already at zero stays at zero while details are open", () => {
    const state = startTimer(
      setPauseReason(game(), "reaction", true, 0),
      "countdown",
      { kind: "reaction", owner: "bruno", durationMs: 5000 },
      0,
    );
    const opened = open(state, "ana", 0, 8000);
    expect(opened.countdown).toMatchObject({ endsAt: null, remainingMs: 0 });
    expect(close(opened, 9000).countdown?.endsAt).toBe(9000);
  });

  it("a card of a player who left can still be opened", () => {
    expect(open(game(), "carla", 0).cardDetails).toEqual({
      owner: "carla",
      index: 0,
    });
  });

  it("opening and closing details never touches hands, scores or the turn", () => {
    const state = game();
    const next = close(open(state, "ana", 1, 0), 0);
    expect(next.players).toBe(state.players);
    expect(next.turn).toBe(state.turn);
    expect(next.pauseReasons).toEqual([]);
  });
});
