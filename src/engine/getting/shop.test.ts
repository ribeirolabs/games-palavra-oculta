import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import type {
  GameEvent,
  GameState,
  HeldCard,
  ShopOption,
  Timer,
} from "../types";
import shopBuy from "../actions/shopBuy";
import shopSkip from "../actions/shopSkip";
import { setPauseReason, timeLeft } from "../timer";
import { awayInShop, nextShopper, openShop } from "./shop";

// The round start goes through `reduce`; a fake one checks the call without
// the other handlers, as in timerExpired.test.ts.
vi.mock("../reduce", () => ({
  reduce: vi.fn((state: GameState) => state),
}));

const meta = { now: 1000, seed: 3 };

/** Players in turn order with the given scores. */
function scored(scores: Record<string, number>) {
  return Object.entries(scores).map(([id, score]) => makePlayer(id, { score }));
}

const rich = scored({ ana: 10, bruno: 10, carla: 10 });

/** carla, the last seat, started round 1, so the shop starts with ana. */
const lastSeat = makeRound({ startingPlayer: "carla" });

function shopAt(
  index: number,
  overrides: Partial<GameState> = {},
  option: ShopOption | null = null,
) {
  const players = overrides.players ?? rich;
  return makeState({
    players,
    phase: { kind: "shop", order: players.map((p) => p.id), index, option },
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
    // Everyone at 0: still no shop and no "nobody can buy" notice.
    const state = makeState({ roundNumber: 0 });
    expect(openShop(state, meta)).toBe(state);
  });

  it("the shop opens in turn order", () => {
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players: rich }),
      meta,
    );
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["ana", "bruno", "carla"],
      index: 0,
      option: null,
    });
  });

  it("the shop starts with the coming round's starting player and wraps round", () => {
    const round = makeRound({ startingPlayer: "bruno" });
    const next = openShop(
      makeState({ roundNumber: 1, round, players: rich }),
      meta,
    );
    expect(next.phase).toMatchObject({ order: ["carla", "ana", "bruno"] });
  });

  it("each player has 15 seconds", () => {
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players: rich }),
      meta,
    );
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
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players: rich, turnTimer }),
      meta,
    );
    expect(next.turnTimer).toBe(turnTimer);
  });

  it("a broke player's shop turn has no clock", () => {
    const players = scored({ ana: 0, bruno: 5, carla: 5 });
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players }),
      meta,
    );
    expect(next.phase).toMatchObject({ kind: "shop", index: 0 });
    expect(next.countdown).toBeNull();
  });

  it("a broke player gets no timer and no skip at the opening", () => {
    const players = scored({ ana: 0, bruno: 5, carla: 5 });
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players, nextId: 4 }),
      meta,
    );
    expect(next.countdown).toBeNull();
    expect(next.events).toEqual([]);
    expect(next.nextId).toBe(4);
  });

  it("a player with exactly the cheapest price gets a turn", () => {
    const players = scored({ ana: 2, bruno: 0, carla: 0 });
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players }),
      meta,
    );
    expect(next.phase).toMatchObject({ kind: "shop", index: 0 });
    expect(next.countdown?.owner).toBe("ana");
    expect(next.events).toEqual([]);
  });

  it("prices changed in the lobby set the cheapest", () => {
    const settings = {
      ...makeState().settings,
      shopPrices: { defense: 3, common: 5, uncommon: 6, rare: 9 },
    };
    const players = scored({ ana: 2, bruno: 3, carla: 0 });
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, players, settings }),
      meta,
    );
    expect(next.phase).toMatchObject({ index: 0 });
    expect(next.countdown).toBeNull();
    expect(nextShopper(next, meta).countdown?.owner).toBe("bruno");
  });

  it("a shop price of 0 lets a player with no points shop", () => {
    const settings = {
      ...makeState().settings,
      shopPrices: { defense: 0, common: 2, uncommon: 4, rare: 7 },
    };
    const next = openShop(
      makeState({ roundNumber: 1, round: lastSeat, settings }),
      meta,
    );
    expect(next.countdown?.owner).toBe("ana");
    expect(next.events).toEqual([]);
  });

  it("with nobody able to pay the shop waits on the notice", () => {
    vi.mocked(reduce).mockClear();
    const phase = { kind: "roundEnd", end: { kind: "nobody" } } as const;
    const state = makeState({ roundNumber: 1, round: lastSeat, phase });
    const next = openShop(state, meta);
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["ana", "bruno", "carla"],
      index: 3,
      option: null,
      nobodyCanBuy: true,
    });
    expect(next.countdown).toBeNull();
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(reduce).not.toHaveBeenCalled();
    const skip = { type: "shopSkip", ...meta } as const;
    expect(shopSkip.shopSkip(next, skip)).toBe(next);
  });

  it("a shop opened during a host pause waits", () => {
    const state = makeState({
      roundNumber: 1,
      players: rich,
      pauseReasons: ["menu"],
    });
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

  it("a broke player in the middle of the order gets a clockless turn at their place", () => {
    const players = scored({ ana: 10, bruno: 0, carla: 10 });
    const next = nextShopper(shopAt(0, { players }), meta);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1, option: null });
    expect(next.countdown).toBeNull();
    expect(next.events).toEqual([]);
    expect(reduce).not.toHaveBeenCalled();
  });

  it("broke players after the last payer still get their turn", () => {
    const players = scored({ ana: 10, bruno: 0, carla: 0 });
    const next = nextShopper(shopAt(0, { players }), meta);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.countdown).toBeNull();
    expect(reduce).not.toHaveBeenCalled();
  });

  it("a payer with no broke player before them gets the clock at now", () => {
    const next = nextShopper(shopAt(0), meta);
    expect(next.countdown).toMatchObject({ owner: "bruno", endsAt: 16000 });
  });

  it("outside the shop nothing moves", () => {
    const state = makeState({ phase: { kind: "turn" } });
    expect(nextShopper(state, meta)).toBe(state);
    expect(reduce).not.toHaveBeenCalled();
  });
});

// Owner decision 227: the next buyer's 15 seconds start when the TV's purchase
// or skip scene ends. Literal lengths, from the timing files.
describe("the shop clock waits for the scene", () => {
  beforeEach(() => vi.mocked(reduce).mockClear());

  const fullHand: HeldCard[] = [
    { card: "double", faceUp: true, roundsLeft: null },
    { card: "x-ray", faceUp: true, roundsLeft: null },
    { card: "block", faceUp: true, roundsLeft: null },
  ];
  const buy = (state: GameState, discard?: number) =>
    shopBuy.shopBuy(state, { type: "shopBuy", ...meta, discard });
  const skip = (state: GameState) =>
    shopSkip.shopSkip(state, { type: "shopSkip", ...meta });

  it("after a purchase the next buyer's clock ends at now + the purchase scene + 15 s", () => {
    const next = buy(shopAt(0, {}, "rare"));
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 1000 + 5010 + 15000,
      heldUntil: 1000 + 5010,
    });
    expect(timeLeft(next.countdown!, 1000)).toBe(15000);
    expect(timeLeft(next.countdown!, 6010)).toBe(15000);
    expect(timeLeft(next.countdown!, 7010)).toBe(14000);
  });

  it("a full-hand discard and a face-down defense lengthen the purchase scene", () => {
    const players = [
      makePlayer("ana", { score: 10, hand: fullHand }),
      ...rich.slice(1),
    ];
    const next = buy(shopAt(0, { players }, "defense"), 0);
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 1000 + 5460 + 15000,
    });
  });

  it("after a skip the next buyer's clock ends at now + the skip scene + 15 s", () => {
    const next = skip(shopAt(0));
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 1000 + 1590 + 15000,
      heldUntil: 1000 + 1590,
    });
  });

  it("a broke next player still has no clock after a purchase or a skip", () => {
    const players = scored({ ana: 10, bruno: 0, carla: 10 });
    expect(buy(shopAt(0, { players }, "rare")).countdown).toBeNull();
    expect(skip(shopAt(0, { players })).countdown).toBeNull();
  });

  it("the last purchase or skip starts the round at now", () => {
    buy(
      shopAt(2, {
        phase: {
          kind: "shop",
          order: ["ana", "bruno", "carla"],
          index: 2,
          option: "rare",
        },
      }),
    );
    skip(shopAt(2));
    expect(vi.mocked(reduce).mock.calls.map((c) => c[1])).toEqual([
      { type: "startRound", now: 1000, seed: 3 },
      { type: "startRound", now: 1000, seed: 3 },
    ]);
  });

  it("a host pause during the scene keeps the shop clock stopped with 15 s left", () => {
    const paused = setPauseReason(skip(shopAt(0)), "manual", true, 2000);
    expect(paused.countdown).toMatchObject({
      endsAt: null,
      remainingMs: 15000,
    });
    // The resume gives the full 15 from then, as decision 219's hold does.
    expect(
      setPauseReason(paused, "manual", false, 9000).countdown?.endsAt,
    ).toBe(9000 + 15000);
  });

  it("the same actions replay to the same game", () => {
    const play = () => skip(buy(shopAt(0, {}, "rare")));
    expect(play()).toEqual(play());
  });
});

it.each([true, false])(
  "marking a player away or back is refused during the shop for now (away: %s)",
  (away) => {
    const state = shopAt(0);
    expect(awayInShop(state, "ana", away, meta)).toBe(state);
  },
);
