import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, GameState, Timer } from "../types";
import handlers from "./timerExpired";

// The follow-up goes through `reduce`; a fake one checks it without other
// handlers. Only `reduce` is mocked: loading the real module in the factory
// would load this handler before the mock exists (reduce.ts globs actions/).
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => ({ ...state, roundNumber: 99 })),
}));
const { reduceWith } =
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

const shop = (timer: Partial<Timer> = {}) =>
  withTimer("countdown", {
    kind: "shop",
    onExpire: { type: "shopSkip" },
    ...timer,
  });

describe("timerExpired", () => {
  beforeEach(() => vi.mocked(reduce).mockClear());

  it("changes nothing for a stale id", () => {
    const state = shop();
    expect(run(state, expire("nope", 20000))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("changes nothing for a restarted timer's old id", () => {
    const options = {
      kind: "shop",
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

  it("reduces the timer's onExpire with the tick's now and seed", () => {
    const turnTimer = withTimer("turnTimer", { id: "t0" }).turnTimer;
    const state = { ...shop(), turnTimer };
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
    const once = run(shop(), expire("t1", 20000));
    run(once, expire("t1", 20001));
    expect(reduce).toHaveBeenCalledOnce();
  });

  it("doesn't fire a paused timer", () => {
    const state = shop({ endsAt: null, remainingMs: 4000 });
    expect(run(state, expire("t1", 99999))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("doesn't fire an early tick", () => {
    const state = shop();
    expect(run(state, expire("t1", 14999))).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("fires exactly at the end time", () => {
    run(shop(), expire("t1", 15000));
    expect(reduce).toHaveBeenCalledOnce();
  });
});
