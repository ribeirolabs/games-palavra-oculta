import { describe, expect, it } from "vitest";
import { makeState } from "../../fixtures";
import { reduceWith } from "../reduce";
import { startTimer } from "../timer";
import type { Action, GameState, PauseReason, TimerKind } from "../types";
import handlers from "./setPause";

const pauseAction = (
  reason: PauseReason,
  paused: boolean,
  now: number,
): Extract<Action, { type: "setPause" }> => ({
  type: "setPause",
  reason,
  paused,
  now,
  seed: 0,
});

const pause = (
  state: GameState,
  reason: PauseReason,
  paused: boolean,
  now: number,
) => handlers.setPause(state, pauseAction(reason, paused, now));

const turn = { kind: "turn", owner: "ana", durationMs: 60000 } as const;

function withTurnTimer(overrides?: Partial<GameState>): GameState {
  return startTimer(makeState(overrides), "turnTimer", turn, 0);
}

function withCountdown(kind: TimerKind, state = withTurnTimer()): GameState {
  return startTimer(
    state,
    "countdown",
    { kind, owner: "bruno", durationMs: 5000 },
    0,
  );
}

describe("setPause", () => {
  it("the host's pause stops the turn timer", () => {
    const state = pause(withTurnTimer(), "manual", true, 20000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
    expect(state.pauseReasons).toEqual(["manual"]);
  });

  it("resuming continues from the same time", () => {
    let state = pause(withTurnTimer(), "manual", true, 20000);
    state = pause(state, "manual", false, 50000);
    expect(state.turnTimer).toMatchObject({ endsAt: 90000 });
    expect(state.pauseReasons).toEqual([]);
  });

  const hostReasons: PauseReason[] = ["manual", "menu", "peek"];
  const countdownKinds: TimerKind[] = ["reaction", "afterMiss", "shop"];
  for (const reason of hostReasons) {
    for (const kind of countdownKinds) {
      it(`each host reason pauses every countdown (${reason}, ${kind})`, () => {
        let state = pause(withCountdown(kind), reason, true, 2000);
        expect(state.turnTimer).toMatchObject({
          endsAt: null,
          remainingMs: 58000,
        });
        expect(state.countdown).toMatchObject({
          endsAt: null,
          remainingMs: 3000,
        });

        state = pause(state, reason, false, 10000);
        expect(state.turnTimer).toMatchObject({ endsAt: 68000 });
        expect(state.countdown).toMatchObject({ endsAt: 13000 });
      });
    }
  }

  it("the defense countdown pauses while the turn is already paused by it", () => {
    const pausedTurn = withTurnTimer({ pauseReasons: ["reaction"] });
    let state = withCountdown("reaction", pausedTurn);
    expect(state.turnTimer?.endsAt).toBeNull();
    expect(state.countdown?.endsAt).toBe(5000);

    state = pause(state, "menu", true, 1000);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 4000 });

    state = pause(state, "menu", false, 3000);
    expect(state.countdown).toMatchObject({ endsAt: 7000 });
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    expect(state.pauseReasons).toEqual(["reaction"]);
  });

  it("a timer resumes only when no host reason is left", () => {
    let state = pause(withTurnTimer(), "manual", true, 10000);
    state = pause(state, "menu", true, 12000);
    state = pause(state, "manual", false, 15000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });

    state = pause(state, "menu", false, 20000);
    expect(state.turnTimer).toMatchObject({ endsAt: 70000 });
  });

  it("pausing twice changes nothing", () => {
    const state = pause(withTurnTimer(), "manual", true, 1000);
    expect(pause(state, "manual", true, 2000)).toBe(state);
  });

  it("resuming when not paused changes nothing", () => {
    const state = withTurnTimer();
    expect(pause(state, "peek", false, 1000)).toBe(state);
  });

  const windowReasons: PauseReason[] = ["cardDetails", "reaction", "afterMiss"];
  for (const reason of windowReasons) {
    it(`only the host's reasons (${reason})`, () => {
      const state = withTurnTimer();
      expect(pause(state, reason, true, 1000)).toBe(state);

      const set = withTurnTimer({ pauseReasons: [reason] });
      expect(pause(set, reason, false, 1000)).toBe(set);
    });
  }

  it("a pause with no timer only records the reason", () => {
    const state = makeState({
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
      turnTimer: null,
      countdown: null,
    });
    const next = pause(state, "menu", true, 1000);
    expect(next.pauseReasons).toEqual(["menu"]);
    expect(next.turnTimer).toBeNull();
    expect(next.countdown).toBeNull();
  });

  it("a pause is recorded as the last action", () => {
    const action = pauseAction("manual", true, 1000);
    const accepted = reduceWith(handlers, withTurnTimer(), action);
    expect(accepted.lastAction?.type).toBe("setPause");

    const refused = reduceWith(handlers, accepted, action);
    expect(refused).toBe(accepted);
    expect(refused.lastAction).toBe(accepted.lastAction);
  });
});
