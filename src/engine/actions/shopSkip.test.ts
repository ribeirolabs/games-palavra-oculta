import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { openShop } from "../getting/shop";
import { reduce } from "../reduce";
import type { Action, GameState, HeldCard } from "../types";

const meta = { now: 1000, seed: 3 };
const skip: Action = { type: "shopSkip", ...meta };

const fullHand: HeldCard[] = [
  { card: "shield", faceUp: false, roundsLeft: null },
  { card: "shield", faceUp: false, roundsLeft: null },
  { card: "shield", faceUp: false, roundsLeft: null },
];

function shop(overrides: Partial<GameState> = {}): GameState {
  return openShop(makeState({ roundNumber: 1, ...overrides }), meta);
}

const expire = (timerId: string, now: number): Action => ({
  type: "timerExpired",
  timerId,
  now,
  seed: 3,
});

describe("shopSkip", () => {
  it("skip moves to the next player", () => {
    const state = shop();
    const next = reduce(state, skip);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.countdown?.owner).toBe("bruno");
    expect(next.events).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
    ]);
    expect(next.players).toEqual(state.players);
  });

  it("skipping after choosing an option costs nothing", () => {
    const players = [
      makePlayer("ana", { score: 10, hand: fullHand }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ];
    const opened = shop({ players });
    const state: GameState = {
      ...opened,
      phase: { ...opened.phase, option: "rare" } as GameState["phase"],
    };
    const next = reduce(state, skip);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1, option: null });
    expect(next.players).toEqual(players);
  });

  it("running out of time counts as skipping", () => {
    const state = shop();
    const next = reduce(state, expire(state.countdown!.id, 16000));
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.events).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
    ]);
  });

  it("a stale expiry doesn't skip twice", () => {
    const state = shop();
    const skipped = reduce(state, skip);
    const tick = expire(state.countdown!.id, 16000);
    expect(reduce(skipped, tick)).toBe(skipped);
  });

  it("a paused shop timer doesn't skip", () => {
    const opened = shop();
    // setPause isn't merged yet: pause by hand.
    const state: GameState = {
      ...opened,
      pauseReasons: ["manual"],
      countdown: { ...opened.countdown!, endsAt: null, remainingMs: 15000 },
    };
    expect(reduce(state, expire(state.countdown!.id, 99999))).toBe(state);
  });

  it("skip is refused outside the shop", () => {
    const state = makeState({ phase: { kind: "turn" } });
    expect(reduce(state, skip)).toBe(state);
  });
});
