import { describe, expect, it } from "vitest";
import { makeRound, makePlayer, makeState } from "../../fixtures";
import { openShop } from "../getting/shop";
import { reduce } from "../reduce";
import { setPauseReason } from "../timer";
import type { Action, GameState, HeldCard } from "../types";

const meta = { now: 1000, seed: 3 };
const skip: Action = { type: "shopSkip", ...meta };

const fullHand: HeldCard[] = [
  { card: "shield", faceUp: false, roundsLeft: null },
  { card: "shield", faceUp: false, roundsLeft: null },
  { card: "shield", faceUp: false, roundsLeft: null },
];

// Everyone can afford the cheapest option, so nobody is skipped as broke.
const paying = ["ana", "bruno", "carla"].map((id) =>
  makePlayer(id, { score: 10 }),
);

function shop(overrides: Partial<GameState> = {}): GameState {
  return openShop(
    makeState({
      roundNumber: 1,
      round: makeRound({ startingPlayer: "carla" }),
      players: paying,
      ...overrides,
    }),
    meta,
  );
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
      makePlayer("bruno", { score: 10 }),
      makePlayer("carla", { score: 10 }),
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

describe("shopSkip edge cases", () => {
  // Only the shop's own events: the round start adds its own once merged.
  const skips = (s: GameState) =>
    s.events.filter((e) => e.kind === "shopSkipped");
  const players = (n: number) =>
    Array.from({ length: n }, (_, i) => makePlayer(`p${i}`, { score: 10 + i }));

  it("a shop with 2 players ends after the second skip", () => {
    const first = reduce(shop({ players: players(2) }), skip);
    expect(first.countdown?.owner).toBe("p1");
    const last = reduce(first, skip);
    expect(last.countdown).toBeNull();
    expect(skips(last)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "p1" },
    ]);
  });

  it("a shop with 8 players gives each a fresh timer in turn order", () => {
    const start = shop({ players: players(8) });
    let state = start;
    const ids = new Set<string>();
    for (let i = 0; i < 8; i++) {
      expect(state.countdown?.owner).toBe(`p${i}`);
      ids.add(state.countdown!.id);
      state = reduce(state, skip);
      expect(skips(state)).toEqual([
        { id: expect.any(Number), kind: "shopSkipped", player: `p${i}` },
      ]);
    }
    expect(ids.size).toBe(8);
    expect(state.countdown).toBeNull();
    expect(state.players).toEqual(start.players);
  });

  it("a player who joined at the round's end shops last", () => {
    const joined = makePlayer("dani", { joinedRound: 1, score: 10 });
    const state = shop({
      players: [
        makePlayer("ana", { score: 10 }),
        makePlayer("bruno", { score: 10 }),
        joined,
      ],
    });
    expect(state.phase).toMatchObject({ order: ["ana", "bruno", "dani"] });
  });

  it("a skip with card details open starts the next player's time paused", () => {
    const opened = setPauseReason(shop(), "cardDetails", true, 5000);
    const next = reduce(opened, { type: "shopSkip", now: 6000, seed: 3 });
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: null,
      remainingMs: 15000,
    });
    const resumed = setPauseReason(next, "cardDetails", false, 50000);
    expect(resumed.countdown?.endsAt).toBe(65000);
  });

  it.each(["manual", "menu", "peek", "cardDetails"] as const)(
    "a timer paused for %s keeps the seconds left and never skips",
    (reason) => {
      const paused = setPauseReason(shop(), reason, true, 5000);
      expect(reduce(paused, expire(paused.countdown!.id, 99999))).toBe(paused);
      const resumed = setPauseReason(paused, reason, false, 100000);
      expect(resumed.countdown?.endsAt).toBe(111000);
    },
  );

  it("a leftover reaction pause doesn't stop the shop timer", () => {
    const state = shop({ pauseReasons: ["reaction", "afterMiss"] });
    expect(state.countdown?.endsAt).toBe(16000);
  });

  it("an early tick doesn't skip", () => {
    const state = shop();
    expect(reduce(state, expire(state.countdown!.id, 15999))).toBe(state);
  });

  it("the shop timer runs out exactly at its end time", () => {
    const state = shop();
    const next = reduce(state, expire(state.countdown!.id, 16000));
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
  });

  it("a stale tick from the previous shopper never skips the next one", () => {
    const state = shop();
    const bruno = reduce(state, skip);
    expect(reduce(bruno, expire(state.countdown!.id, 99999))).toBe(bruno);
  });

  it("the last shopper running out of time ends the shop", () => {
    let state = reduce(reduce(shop(), skip), skip);
    expect(state.countdown?.owner).toBe("carla");
    state = reduce(
      state,
      expire(state.countdown!.id, state.countdown!.endsAt!),
    );
    expect(state.countdown).toBeNull();
    expect(skips(state)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "carla" },
    ]);
  });

  it("the same skips with the same values give the same shop", () => {
    const run = () => {
      let state = shop({ players: players(4) });
      state = reduce(state, skip);
      state = reduce(state, expire(state.countdown!.id, 16000));
      return reduce(state, { type: "shopSkip", now: 17000, seed: 9 });
    };
    expect(run()).toEqual(run());
  });
});
