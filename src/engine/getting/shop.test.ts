import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeState } from "../../fixtures";
import { reduce } from "../reduce";
import type { GameEvent, GameState, ShopOption, Timer } from "../types";
import { nextShopper, openShop } from "./shop";

// The round start goes through `reduce`; a fake one checks the call without
// the other handlers, as in timerExpired.test.ts.
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => state),
}));

const meta = { now: 1000, seed: 3 };

function shopAt(
  index: number,
  overrides: Partial<GameState> = {},
  option: ShopOption | null = null,
) {
  return makeState({
    phase: { kind: "shop", order: ["ana", "bruno", "carla"], index, option },
    countdown: {
      id: "old",
      kind: "shop",
      owner: "ana",
      durationMs: 15000,
      endsAt: 15000,
      remainingMs: 15000,
      onExpire: { type: "shopSkip" },
    },
    ...overrides,
  });
}

describe("openShop", () => {
  it("no shop before round 2", () => {
    const state = makeState({ roundNumber: 0 });
    expect(openShop(state, meta)).toBe(state);
  });

  it("the shop opens in turn order", () => {
    const next = openShop(makeState({ roundNumber: 1 }), meta);
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["ana", "bruno", "carla"],
      index: 0,
      option: null,
    });
  });

  it("each player has 15 seconds", () => {
    const next = openShop(makeState({ roundNumber: 1 }), meta);
    expect(next.countdown).toMatchObject({
      kind: "shop",
      owner: "ana",
      durationMs: 15000,
      endsAt: 16000,
      onExpire: { type: "shopSkip" },
    });
  });

  it("the shop timer is separate from the turn timer", () => {
    const turnTimer: Timer = {
      id: "t0",
      kind: "turn",
      owner: "ana",
      durationMs: 60000,
      endsAt: 50000,
      remainingMs: 60000,
    };
    const next = openShop(makeState({ roundNumber: 1, turnTimer }), meta);
    expect(next.turnTimer).toBe(turnTimer);
  });

  it("a shop opened during a host pause waits", () => {
    const state = makeState({ roundNumber: 1, pauseReasons: ["menu"] });
    expect(openShop(state, meta).countdown?.endsAt).toBeNull();
  });
});

describe("nextShopper", () => {
  beforeEach(() => vi.mocked(reduce).mockClear());

  it("the next player gets a fresh 15 seconds", () => {
    const next = nextShopper(shopAt(0, {}, "rare"), meta);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1, option: null });
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      durationMs: 15000,
      endsAt: 16000,
    });
    expect(next.countdown?.id).not.toBe("old");
    expect(reduce).not.toHaveBeenCalled();
  });

  it("the round starts after the last player", () => {
    const started = makeState({ roundNumber: 2 });
    vi.mocked(reduce).mockReturnValueOnce(started);
    const next = nextShopper(shopAt(2), meta);
    expect(reduce).toHaveBeenCalledOnce();
    expect(reduce).toHaveBeenCalledWith(
      expect.objectContaining({ countdown: null }),
      { type: "startRound", now: 1000, seed: 3 },
    );
    expect(next).toEqual(started);
  });

  it("the round starts even when given the whole skip action as meta", () => {
    const action = { type: "shopSkip" as const, ...meta };
    nextShopper(shopAt(2), action);
    expect(reduce).toHaveBeenCalledWith(expect.anything(), {
      type: "startRound",
      now: 1000,
      seed: 3,
    });
  });

  it("the last shopper's skip is kept with the round start's events", () => {
    const skipped: GameEvent = { id: 1, kind: "shopSkipped", player: "carla" };
    const marker: GameEvent = { id: 2, kind: "shopSkipped", player: "ana" };
    vi.mocked(reduce).mockImplementationOnce((s) => ({
      ...s,
      roundNumber: 2,
      events: [marker],
    }));
    const next = nextShopper(shopAt(2, { events: [skipped] }), meta);
    expect(next.events).toEqual([skipped, marker]);
  });

  it("a refused round start keeps the shop's events once", () => {
    const skipped: GameEvent = { id: 1, kind: "shopSkipped", player: "carla" };
    const next = nextShopper(shopAt(2, { events: [skipped] }), meta);
    expect(next.countdown).toBeNull();
    expect(next.events).toEqual([skipped]);
  });

  it("outside the shop nothing moves", () => {
    const state = makeState({ phase: { kind: "turn" } });
    expect(nextShopper(state, meta)).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });
});
