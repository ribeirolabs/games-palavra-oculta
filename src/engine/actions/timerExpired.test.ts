import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type { Action, GameState, PauseReason, Timer } from "../types";
import handlers from "./timerExpired";

// The follow-up goes through `reduce`; a fake one checks it without other
// handlers. Only `reduce` is mocked: loading the real module in the factory
// would load this handler before the mock exists (reduce.ts globs actions/).
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => ({ ...state, roundNumber: 99 })),
}));
const { reduceWith, reduce: realReduce } =
  await vi.importActual<typeof import("../reduce")>("../reduce");

const expire = (timerId: string, now: number, seed = 1): Action => ({
  type: "timerExpired",
  timerId,
  now,
  seed,
});

const run = (state: GameState, action: Action) =>
  reduceWith(handlers, state, action);

function withTimer(slot: "turnTimer" | "countdown", timer: Partial<Timer>) {
  return makeState({
    [slot]: {
      id: "t1",
      kind: "turn",
      owner: "ana",
      durationMs: 15000,
      endsAt: 15000,
      remainingMs: 15000,
      ...timer,
    },
  });
}

/** A countdown with a follow-up; today no real timer has one. */
const counting = (timer: Partial<Timer> = {}) =>
  withTimer("countdown", {
    kind: "reaction",
    onExpire: { type: "shopSkip" },
    ...timer,
  });

describe("timerExpired", () => {
  beforeEach(() => vi.mocked(reduce).mockClear());

  it("changes nothing for a stale id", () => {
    const state = counting();
    expect(run(state, expire("nope", 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("changes nothing for a restarted timer's old id", () => {
    const options = {
      kind: "reaction",
      owner: "ana",
      durationMs: 15000,
      onExpire: { type: "shopSkip" },
    } as const;
    const first = startTimer(makeState(), "countdown", options, 0);
    const state = startTimer(first, "countdown", options, 1000);
    expect(run(state, expire(first.countdown!.id, 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("changes nothing when the turn timer reaches zero", () => {
    const state = withTimer("turnTimer", {});
    expect(run(state, expire("t1", 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("waits for the host when the defense countdown reaches zero", () => {
    const state = withTimer("countdown", { kind: "reaction" });
    expect(run(state, expire("t1", 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("a game saved with the shop's old skip waits for the host too", () => {
    const state = counting({ kind: "shop" });
    expect(run(state, expire("t1", 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("reduces the timer's onExpire with the tick's now and seed", () => {
    const turnTimer = withTimer("turnTimer", { id: "t0" }).turnTimer;
    const state = { ...counting(), turnTimer };
    const next = run(state, expire("t1", 20000, 7));
    expect(reduce).toHaveBeenCalledOnce();
    expect(reduce).toHaveBeenCalledWith(
      expect.objectContaining({ countdown: null, turnTimer }),
      { type: "shopSkip", now: 20000, seed: 7 },
    );
    expect(next.roundNumber).toBe(99);
    expect(next.turnTimer).toBe(turnTimer);
  });

  it("runs the follow-up once", () => {
    vi.mocked(reduce).mockImplementationOnce((s) => s);
    const once = run(counting(), expire("t1", 20000));
    run(once, expire("t1", 20001));
    expect(reduce).toHaveBeenCalledOnce();
  });

  it("doesn't fire a paused timer", () => {
    const state = counting({ endsAt: null, remainingMs: 4000 });
    expect(run(state, expire("t1", 99999))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("doesn't fire an early tick", () => {
    const state = counting();
    expect(run(state, expire("t1", 14999))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("fires exactly at the end time", () => {
    run(counting(), expire("t1", 15000));
    expect(reduce).toHaveBeenCalledOnce();
  });
});

describe("timerExpired with the host and the rules around it", () => {
  beforeEach(() => vi.mocked(reduce).mockClear());

  const hostReasons: PauseReason[] = ["manual", "menu", "peek", "cardDetails"];

  it.each(hostReasons)(
    "a countdown paused by %s doesn't run out, even past its old end time",
    (reason) => {
      const state = setPauseReason(counting(), reason, true, 5000);
      expect(run(state, expire("t1", 15000))).toBe(state);
      expect(run(state, expire("t1", 99999))).toBe(state);
      expect(reduce).not.toHaveBeenCalled();
    },
  );

  it("a resumed countdown runs out at its new end time, not the old one", () => {
    const paused = setPauseReason(counting(), "manual", true, 5000);
    const resumed = setPauseReason(paused, "manual", false, 8000);
    expect(run(resumed, expire("t1", 15000))).toBe(resumed);
    expect(run(resumed, expire("t1", 17999))).toBe(resumed);
    expect(reduce).not.toHaveBeenCalled();
    run(resumed, expire("t1", 18000));
    expect(reduce).toHaveBeenCalledOnce();
  });

  it("a countdown paused right at zero runs out once it resumes", () => {
    const paused = setPauseReason(counting(), "menu", true, 15000);
    expect(run(paused, expire("t1", 15000))).toBe(paused);
    const resumed = setPauseReason(paused, "menu", false, 20000);
    run(resumed, expire("t1", 20000));
    expect(reduce).toHaveBeenCalledOnce();
  });

  it("when both timers reach zero together only the countdown's follow-up runs and the turn timer stays", () => {
    const turnTimer = withTimer("turnTimer", { id: "t0" }).turnTimer;
    const state = { ...counting(), turnTimer };
    expect(run(state, expire("t0", 15000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
    vi.mocked(reduce).mockImplementationOnce((s) => s);
    const after = run(state, expire("t1", 15000));
    expect(reduce).toHaveBeenCalledOnce();
    expect(after.turnTimer).toBe(turnTimer);
    expect(after.countdown).toBeNull();
    expect(run(after, expire("t0", 15000))).toBe(after);
    expect(reduce).toHaveBeenCalledOnce();
  });

  it("a follow-up that starts the next countdown makes the old tick stale and the new one fires on its own", () => {
    const options = {
      kind: "reaction",
      owner: "bruno",
      durationMs: 15000,
      onExpire: { type: "shopSkip" },
    } as const;
    vi.mocked(reduce).mockImplementationOnce((s, a) =>
      startTimer(s, "countdown", options, a.now),
    );
    const first = startTimer(makeState(), "countdown", options, 0);
    const firstId = first.countdown!.id;
    const second = run(first, expire(firstId, 15000));
    expect(second.countdown!.id).not.toBe(firstId);
    expect(second.countdown!.endsAt).toBe(30000);
    expect(run(second, expire(firstId, 30000))).toBe(second);
    expect(reduce).toHaveBeenCalledOnce();
    run(second, expire(second.countdown!.id, 30000));
    expect(reduce).toHaveBeenCalledTimes(2);
  });

  it("an expiry keeps the follow-up's events and names the tick as the last action", () => {
    vi.mocked(reduce).mockImplementationOnce(realReduce);
    const state = {
      ...counting({ onExpire: { type: "endGame" } }),
      events: [{ id: 0, kind: "shopSkipped", player: "ana" }],
      nextId: 5,
    } satisfies GameState;
    const tick = expire("t1", 15000, 3);
    const next = run(state, tick);
    expect(next.phase.kind).toBe("podium");
    expect(next.events).toEqual([
      { id: 5, kind: "podium", winners: ["ana", "bruno", "carla"] },
    ]);
    expect(next.lastAction).toEqual(tick);
    expect(next.countdown).toBeNull();
  });

  it("an expiry doesn't change the state it was given", () => {
    vi.mocked(reduce).mockImplementationOnce(realReduce);
    const state = structuredClone(counting({ onExpire: { type: "endGame" } }));
    const copy = structuredClone(state);
    run(state, expire("t1", 15000));
    expect(state).toEqual(copy);
  });

  it("a refused tick keeps the last action and events of the action before", () => {
    const state = {
      ...counting(),
      events: [{ id: 0, kind: "shopSkipped", player: "ana" }],
      lastAction: { type: "shopSkip" },
    } satisfies GameState;
    expect(run(state, expire("t1", 14999))).toBe(state);
    expect(run(state, expire("old", 99999))).toBe(state);
  });
});
