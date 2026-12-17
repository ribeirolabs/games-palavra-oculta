import { describe, expect, it } from "vitest";
import { config } from "./config";
import { setPauseReason, startTimer, timeLeft } from "./timer";
import type { GameState, PauseReason, Timer, TimerKind } from "./types";

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    phase: { kind: "turn" },
    settings: {
      gameEnd: { kind: "rounds", rounds: 5 },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 3,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: 3,
      shopPrices: config.shopPrices,
      hiddenLimit: config.hiddenLimit,
    },
    players: [],
    round: null,
    roundNumber: 1,
    turn: null,
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 1,
    ...overrides,
  };
}

const turn = { kind: "turn", owner: "p1", durationMs: 60000 } as const;

function withTurnAndCountdown(kind: TimerKind, now = 0): GameState {
  const state = startTimer(makeState(), "turnTimer", turn, now);
  return startTimer(
    state,
    "countdown",
    { kind, owner: "p2", durationMs: 5000 },
    now,
  );
}

describe("timer", () => {
  it("starts a timer running from now", () => {
    const state = startTimer(makeState({ nextId: 4 }), "turnTimer", turn, 1000);
    expect(state.turnTimer).toEqual<Timer>({
      id: "4",
      kind: "turn",
      owner: "p1",
      durationMs: 60000,
      endsAt: 61000,
      remainingMs: 60000,
    });
    expect(state.nextId).toBe(5);
  });

  it("replaces the timer with a new id when restarted", () => {
    const first = startTimer(makeState(), "turnTimer", turn, 0);
    const second = startTimer(first, "turnTimer", turn, 1000);
    expect(second.turnTimer?.id).not.toBe(first.turnTimer?.id);
    expect(second.turnTimer?.endsAt).toBe(61000);
    expect(second.countdown).toBeNull();
  });

  it("starts a timer paused during a pause", () => {
    const state = startTimer(
      makeState({ pauseReasons: ["menu"] }),
      "turnTimer",
      turn,
      0,
    );
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
  });

  it("keeps the remaining time on a pause", () => {
    const state = setPauseReason(
      startTimer(makeState(), "turnTimer", turn, 0),
      "manual",
      true,
      20000,
    );
    expect(state.pauseReasons).toEqual(["manual"]);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
  });

  it("resumes from the remaining time", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "manual", true, 20000);
    state = setPauseReason(state, "manual", false, 50000);
    expect(state.pauseReasons).toEqual([]);
    expect(state.turnTimer).toMatchObject({
      endsAt: 90000,
      remainingMs: 40000,
    });
  });

  it("resumes only when no reason is left", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "manual", true, 10000);
    state = setPauseReason(state, "cardDetails", true, 15000);
    state = setPauseReason(state, "manual", false, 20000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
    state = setPauseReason(state, "cardDetails", false, 30000);
    expect(state.turnTimer?.endsAt).toBe(80000);
  });

  it("keeps the turn timer paused by the defense countdown after card details close", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "reaction", true, 10000);
    state = setPauseReason(state, "cardDetails", true, 12000);
    state = setPauseReason(state, "cardDetails", false, 14000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
    state = setPauseReason(state, "reaction", false, 20000);
    expect(state.turnTimer?.endsAt).toBe(70000);
  });

  it("runs the defense countdown while the turn is paused", () => {
    const before = withTurnAndCountdown("reaction");
    const state = setPauseReason(before, "reaction", true, 1000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59000 });
    expect(state.countdown).toEqual(before.countdown);
  });

  it("runs the after-miss countdown while the turn is paused", () => {
    const before = withTurnAndCountdown("afterMiss");
    const state = setPauseReason(before, "afterMiss", true, 1000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59000 });
    expect(state.countdown).toEqual(before.countdown);
  });

  const hostReasons: PauseReason[] = ["manual", "menu", "peek", "cardDetails"];
  const countdowns: TimerKind[] = ["reaction", "afterMiss", "shop"];

  for (const reason of hostReasons) {
    for (const kind of countdowns) {
      it(`pauses the ${kind} countdown for ${reason}, the host's pause, the menu, the peek and card details`, () => {
        let state = setPauseReason(
          withTurnAndCountdown(kind),
          reason,
          true,
          2000,
        );
        expect(state.countdown).toMatchObject({
          endsAt: null,
          remainingMs: 3000,
        });
        expect(state.turnTimer).toMatchObject({ endsAt: null });
        state = setPauseReason(state, reason, false, 10000);
        expect(state.countdown?.endsAt).toBe(13000);
        expect(state.turnTimer?.endsAt).toBe(68000);
      });
    }
  }

  it("pauses the defense countdown for card details too", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "reaction", true, 0);
    state = startTimer(
      state,
      "countdown",
      { kind: "reaction", owner: "p2", durationMs: 5000 },
      0,
    );
    expect(state.countdown?.endsAt).toBe(5000);
    state = setPauseReason(state, "cardDetails", true, 1000);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 4000 });
    state = setPauseReason(state, "cardDetails", false, 3000);
    expect(state.countdown?.endsAt).toBe(7000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
  });

  it("lists a reason once", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "manual", true, 10000);
    state = setPauseReason(state, "manual", true, 20000);
    expect(state.pauseReasons).toEqual(["manual"]);
    expect(state.turnTimer?.remainingMs).toBe(50000);
  });

  it("changes nothing when removing a reason that isn't there", () => {
    const before = startTimer(makeState(), "turnTimer", turn, 0);
    const state = setPauseReason(before, "peek", false, 10000);
    expect(state).toEqual(before);
  });

  it("keeps zero, not a negative, when pausing after the end time", () => {
    let state = startTimer(
      makeState(),
      "turnTimer",
      { ...turn, durationMs: 5000 },
      0,
    );
    state = setPauseReason(state, "manual", true, 7000);
    expect(state.turnTimer?.remainingMs).toBe(0);
  });

  it("only changes the list when there are no timers", () => {
    const state = setPauseReason(makeState(), "peek", true, 1000);
    expect(state.pauseReasons).toEqual(["peek"]);
    expect(state.turnTimer).toBeNull();
    expect(state.countdown).toBeNull();
  });

  it("reads the time left while running and while paused", () => {
    const running: Timer = {
      id: "1",
      kind: "turn",
      owner: null,
      durationMs: 10000,
      endsAt: 10000,
      remainingMs: 10000,
    };
    expect(timeLeft(running, 4000)).toBe(6000);
    expect(timeLeft(running, 12000)).toBe(0);
    expect(timeLeft({ ...running, endsAt: null, remainingMs: 3000 }, 0)).toBe(
      3000,
    );
  });

  it("takes Pressure's length from the caller", () => {
    const state = startTimer(
      makeState(),
      "turnTimer",
      { kind: "turn", owner: "p1", durationMs: config.pressureSeconds * 1000 },
      0,
    );
    expect(state.turnTimer?.endsAt).toBe(5000);
  });
});
