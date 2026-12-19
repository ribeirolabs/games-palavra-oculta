import { describe, expect, it } from "vitest";
import { config } from "./config";
import { heldByHost } from "./reduce";
import { addTurnTime, setPauseReason, startTimer, timeLeft } from "./timer";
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
    usedWords: [],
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

describe("timer edge cases", () => {
  it("resumes the defense countdown when the host's pause ends but keeps the turn paused by the defense", () => {
    let state = withTurnAndCountdown("reaction");
    state = setPauseReason(state, "reaction", true, 0);
    state = setPauseReason(state, "manual", true, 1000);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 4000 });
    state = setPauseReason(state, "manual", false, 9000);
    expect(state.countdown?.endsAt).toBe(13000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
  });

  it("keeps everything paused when the defense ends during the host's pause", () => {
    let state = withTurnAndCountdown("reaction");
    state = setPauseReason(state, "reaction", true, 0);
    state = setPauseReason(state, "manual", true, 1000);
    state = setPauseReason(
      { ...state, countdown: null },
      "reaction",
      false,
      2000,
    );
    expect(state.pauseReasons).toEqual(["manual"]);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
    state = setPauseReason(state, "manual", false, 7000);
    expect(state.turnTimer?.endsAt).toBe(67000);
  });

  it("doesn't take time off the turn twice when a host pause stacks on the defense pause", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "reaction", true, 10000);
    state = setPauseReason(state, "peek", true, 30000);
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
    state = setPauseReason(state, "reaction", false, 40000);
    state = setPauseReason(state, "peek", false, 45000);
    expect(state.turnTimer?.endsAt).toBe(95000);
  });

  it("runs a countdown started while the turn is paused by the after-miss window, and leaves it alone when the window closes", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "afterMiss", true, 10000);
    state = startTimer(
      state,
      "countdown",
      { kind: "afterMiss", owner: "p2", durationMs: 5000 },
      10000,
    );
    expect(state.countdown).toMatchObject({ endsAt: 15000, remainingMs: 5000 });
    const countdown = state.countdown;
    state = setPauseReason(state, "afterMiss", false, 12000);
    expect(state.countdown).toEqual(countdown);
    expect(state.turnTimer?.endsAt).toBe(62000);
  });

  it("starts a countdown paused during the host's pause, with its full length", () => {
    const state = startTimer(
      makeState({ pauseReasons: ["manual"] }),
      "countdown",
      { kind: "shop", owner: "p1", durationMs: 15000 },
      3000,
    );
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 15000 });
    expect(setPauseReason(state, "manual", false, 9000).countdown?.endsAt).toBe(
      24000,
    );
  });

  it("starts a turn timer paused while the defense countdown runs", () => {
    const state = startTimer(
      makeState({ pauseReasons: ["reaction"] }),
      "turnTimer",
      turn,
      0,
    );
    expect(state.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
  });

  it("keeps zero when paused exactly at the end time, and resumes already at zero", () => {
    let state = startTimer(
      makeState(),
      "countdown",
      { kind: "shop", owner: "p1", durationMs: 5000 },
      0,
    );
    state = setPauseReason(state, "menu", true, 5000);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 0 });
    state = setPauseReason(state, "menu", false, 8000);
    expect(state.countdown?.endsAt).toBe(8000);
    expect(timeLeft(state.countdown!, 8000)).toBe(0);
  });

  it("never shows negative time after resuming a timer that ran out", () => {
    let state = startTimer(
      makeState(),
      "turnTimer",
      { ...turn, durationMs: 1000 },
      0,
    );
    state = setPauseReason(state, "manual", true, 4000);
    state = setPauseReason(state, "manual", false, 6000);
    expect(timeLeft(state.turnTimer!, 100000)).toBe(0);
  });

  it("counts only running time over many pauses", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    let now = 0;
    for (let i = 0; i < 10; i++) {
      now += 1000;
      state = setPauseReason(state, "manual", true, now);
      now += 7000;
      state = setPauseReason(state, "manual", false, now);
    }
    expect(timeLeft(state.turnTimer!, now)).toBe(50000);
  });

  it("keeps the remaining time when the clock goes back during a pause", () => {
    let state = startTimer(makeState(), "turnTimer", turn, 0);
    state = setPauseReason(state, "manual", true, 20000);
    state = setPauseReason(state, "manual", false, 5000);
    expect(state.turnTimer).toMatchObject({
      endsAt: 45000,
      remainingMs: 40000,
    });
  });

  it("keeps the same time left after a reload, running or paused", () => {
    let state = withTurnAndCountdown("reaction", 1000);
    state = setPauseReason(state, "reaction", true, 2000);
    const reloaded = JSON.parse(JSON.stringify(state)) as GameState;
    expect(timeLeft(reloaded.turnTimer!, 4000)).toBe(
      timeLeft(state.turnTimer!, 4000),
    );
    expect(timeLeft(reloaded.countdown!, 4000)).toBe(2000);
  });

  it("gives the same timers for the same actions", () => {
    const play = () => {
      let state = withTurnAndCountdown("afterMiss", 500);
      state = setPauseReason(state, "afterMiss", true, 600);
      state = setPauseReason(state, "peek", true, 900);
      return setPauseReason(state, "peek", false, 4000);
    };
    expect(play()).toEqual(play());
  });

  it("doesn't change the state it was given", () => {
    const before = withTurnAndCountdown("reaction");
    const copy = structuredClone(before);
    startTimer(
      before,
      "countdown",
      { kind: "shop", owner: "p1", durationMs: 1 },
      5,
    );
    setPauseReason(before, "manual", true, 1000);
    setPauseReason(before, "reaction", true, 1000);
    const paused = setPauseReason(before, "menu", true, 1000);
    const pausedCopy = structuredClone(paused);
    setPauseReason(paused, "menu", false, 3000);
    expect(before).toEqual(copy);
    expect(paused).toEqual(pausedCopy);
  });

  it("never shows more than a timer's length when the clock goes back", () => {
    const timer: Timer = {
      id: "1",
      kind: "turn",
      owner: null,
      durationMs: 5000,
      endsAt: 15000,
      remainingMs: 5000,
    };
    expect(timeLeft(timer, 5000)).toBe(5000);
  });
});

describe("the full-hand pause", () => {
  /** Paused at 4000, resumed at 9000. */
  function pausedAndResumed(state: GameState) {
    const paused = setPauseReason(state, "incomingCard", true, 4000);
    return {
      paused,
      resumed: setPauseReason(paused, "incomingCard", false, 9000),
    };
  }

  it("a full-hand choice pauses the turn timer", () => {
    const { paused, resumed } = pausedAndResumed(
      startTimer(makeState(), "turnTimer", turn, 0),
    );
    expect(paused.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 56000,
    });
    expect(resumed.turnTimer?.endsAt).toBe(65000);
  });

  it.each(["reaction", "afterMiss", "shop"] as const)(
    "it pauses the %s countdown",
    (kind) => {
      const state = startTimer(
        makeState(),
        "countdown",
        { kind, owner: "p2", durationMs: 15000 },
        0,
      );
      const { paused, resumed } = pausedAndResumed(state);
      expect(paused.countdown).toMatchObject({
        endsAt: null,
        remainingMs: 11000,
      });
      expect(resumed.countdown?.endsAt).toBe(20000);
    },
  );

  it("it is not a host reason", () => {
    expect(heldByHost).not.toContain("incomingCard");
  });
});

describe("time given back to the turn timer", () => {
  const running = startTimer(makeState(), "turnTimer", turn, 0);

  it("adds to the time left", () => {
    const next = addTurnTime(running, 10000, 30000);
    expect(timeLeft(next.turnTimer!, 30000)).toBe(40000);
  });

  it("never goes past the time the turn started with", () => {
    const next = addTurnTime(running, 10000, 4000);
    expect(timeLeft(next.turnTimer!, 4000)).toBe(60000);
  });

  it("a timer at zero gets only the time given back", () => {
    const next = addTurnTime(running, 10000, 90000);
    expect(timeLeft(next.turnTimer!, 90000)).toBe(10000);
  });

  it("a paused timer gets it too and stays paused", () => {
    const paused = setPauseReason(running, "manual", true, 30000);
    const next = addTurnTime(paused, 10000, 50000);
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
    expect(setPauseReason(next, "manual", false, 70000).turnTimer?.endsAt).toBe(
      110000,
    );
  });

  it("does nothing without a turn timer", () => {
    const state = makeState();
    expect(addTurnTime(state, 10000, 0)).toBe(state);
  });
});
