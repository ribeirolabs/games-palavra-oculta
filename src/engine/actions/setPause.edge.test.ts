import { describe, expect, it } from "vitest";
import { makeState } from "../../fixtures";
import { reduceWith } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type { GameState, PauseReason } from "../types";
import handlers from "./setPause";

const pause = (
  state: GameState,
  reason: PauseReason,
  paused: boolean,
  now: number,
) => handlers.setPause(state, { reason, paused, now });

const withTurnTimer = (overrides?: Partial<GameState>) =>
  startTimer(
    makeState(overrides),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );

describe("setPause edge cases", () => {
  it("pausing and resuming many times only loses the time spent running", () => {
    let state = pause(withTurnTimer(), "manual", true, 10000);
    state = pause(state, "manual", false, 20000);
    state = pause(state, "manual", true, 30000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
    state = pause(state, "manual", false, 100000);
    expect(state.turnTimer).toMatchObject({ endsAt: 140000 });
  });

  it("all three host reasons cleared in another order resume only at the last", () => {
    let state = withTurnTimer();
    state = pause(state, "manual", true, 1000);
    state = pause(state, "menu", true, 2000);
    state = pause(state, "peek", true, 3000);
    state = pause(state, "menu", false, 4000);
    state = pause(state, "manual", false, 5000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59000 });
    state = pause(state, "peek", false, 9000);
    expect(state.turnTimer).toMatchObject({ endsAt: 68000 });
    expect(state.pauseReasons).toEqual([]);
  });

  it("a timer started while the menu is open starts paused and keeps its full time", () => {
    let state = pause(
      makeState({ phase: { kind: "roundEnd", end: { kind: "nobody" } } }),
      "menu",
      true,
      0,
    );
    state = startTimer(
      state,
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      5000,
    );
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    state = pause(state, "menu", false, 30000);
    expect(state.turnTimer).toMatchObject({ endsAt: 90000 });
  });

  it("a turn timer already at zero stays at zero through a pause", () => {
    let state = pause(withTurnTimer(), "manual", true, 75000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 0 });
    state = pause(state, "manual", false, 80000);
    expect(state.turnTimer).toMatchObject({ endsAt: 80000 });
  });

  it("the host's pause outlasts the after-miss window that also held the turn", () => {
    let state = startTimer(
      withTurnTimer({ pauseReasons: ["afterMiss"] }),
      "countdown",
      { kind: "afterMiss", owner: "ana", durationMs: 5000 },
      0,
    );
    state = pause(state, "manual", true, 2000);
    // The window closes while the host still holds the pause
    state = setPauseReason(state, "afterMiss", false, 3000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    state = pause(state, "manual", false, 10000);
    expect(state.turnTimer).toMatchObject({ endsAt: 70000 });
  });

  it("the host can't clear card details even while details are open", () => {
    const state = withTurnTimer({
      cardDetails: { owner: "ana", index: 0 },
      pauseReasons: ["cardDetails"],
    });
    expect(pause(state, "cardDetails", false, 1000)).toBe(state);
    const paused = pause(state, "manual", true, 1000);
    expect(pause(paused, "manual", false, 2000).turnTimer?.endsAt).toBeNull();
  });

  it("the same pauses replayed give the same game", () => {
    const run = () => {
      let state = withTurnTimer();
      for (const [reason, on, now] of [
        ["menu", true, 100],
        ["peek", true, 200],
        ["menu", false, 300],
        ["peek", false, 400],
      ] as const) {
        state = reduceWith(handlers, state, {
          type: "setPause",
          reason,
          paused: on,
          now,
          seed: 0,
        });
      }
      return state;
    };
    expect(run()).toEqual(run());
  });

  it("a pause never touches scores, hands or the turn", () => {
    const state = withTurnTimer();
    const next = pause(state, "peek", true, 1000);
    expect(next.players).toBe(state.players);
    expect(next.turn).toBe(state.turn);
    expect(next.round).toBe(state.round);
  });
});
