import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { config } from "../config";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { Action, GameState, PlayerId } from "../types";
import { BROKE_SCENE_MS, NOBODY_CAN_BUY_MS } from "./shop";

// Edge cases for broke players in the shop, through the real `reduce`.

const now = 1000;
const meta = { now, seed: 3 };
const shopMs = config.shopSeconds * 1000;
const turnMs = sampleSettings.turnSeconds * 1000;

function atRoundEnd(
  scores: Record<PlayerId, number>,
  overrides: Partial<GameState> = {},
  hands: Partial<Record<PlayerId, GameState["players"][number]["hand"]>> = {},
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    roundNumber: 1,
    // The last seat started round 1, so the shop and round 2 start at the first.
    round: makeRound({ startingPlayer: Object.keys(scores).at(-1) }),
    settings: { ...sampleSettings, shop: true },
    players: Object.entries(scores).map(([id, score]) =>
      makePlayer(id, { score, hand: hands[id] ?? [] }),
    ),
    ...overrides,
  });
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

const nextRound: Action = { type: "nextRound", ...meta };
/** Continuar on the last-place cards. */
const goOn: Action = { type: "closeLastPlaceCards", ...meta };
const skipAt = (at: number): Action => ({ type: "shopSkip", now: at, seed: 3 });
const leave = (player: PlayerId, at: number): Action => ({
  type: "playerLeaves",
  player,
  now: at,
  seed: 3,
});
const pause = (paused: boolean, at: number): Action => ({
  type: "setPause",
  reason: "manual",
  paused,
  now: at,
  seed: 3,
});

const brokeSkip = (player: PlayerId) => ({
  id: expect.any(Number),
  kind: "shopSkipped",
  player,
  reason: "broke",
});

const shopEvents = (state: GameState) =>
  state.events.filter((e) => e.kind === "shopSkipped");

const eightScores = (last: number) =>
  Object.fromEntries(
    ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"].map((id, i) => [
      id,
      i === 7 ? last : 0,
    ]),
  );

describe("broke players in the shop, edge cases", () => {
  it("with eight players all broke but the last the shop opens on them after seven broke scenes", () => {
    const opened = act(atRoundEnd(eightScores(10)), nextRound, goOn);
    expect(shopEvents(opened)).toEqual(
      ["p1", "p2", "p3", "p4", "p5", "p6", "p7"].map(brokeSkip),
    );
    expect(opened.phase).toMatchObject({ kind: "shop", index: 7 });
    expect(opened.countdown).toMatchObject({
      kind: "shop",
      owner: "p8",
      endsAt: now + 7 * BROKE_SCENE_MS + shopMs,
      durationMs: shopMs,
    });
    expect(opened.turnTimer).toBeNull();
  });

  it("event ids stay unique and increasing across broke skips, the purchase and the round start", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", ...meta },
      { type: "shopBuy", ...meta },
    );
    const ids = next.events.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(...ids)).toBeLessThan(next.nextId);
  });

  it("the round after a last purchase and two broke players waits for both scenes", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", ...meta },
      { type: "shopBuy", ...meta },
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.countdown).toBeNull();
    expect(next.turnTimer?.endsAt).toBe(now + 2 * BROKE_SCENE_MS + turnMs);
  });

  it("with two players and the first broke, the second's purchase starts the round with no wait", () => {
    const opened = act(atRoundEnd({ ana: 0, bruno: 10 }), nextRound, goOn);
    expect(opened.countdown?.owner).toBe("bruno");
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", now: 5000, seed: 3 },
      { type: "shopBuy", now: 5000, seed: 3 },
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(5000 + turnMs);
    expect(shopEvents(next)).toEqual([]);
  });

  it("a delayed shop timer doesn't expire at the time an undelayed one would", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 10 }),
      nextRound,
      goOn,
    );
    const early = act(opened, {
      type: "timerExpired",
      timerId: opened.countdown!.id,
      now: now + shopMs,
      seed: 3,
    });
    expect(early).toBe(opened);
  });

  it("a delayed shop timer that runs out hands over to the next payer with a full clock", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 10 }),
      nextRound,
      goOn,
    );
    const end = now + BROKE_SCENE_MS + shopMs;
    const next = act(opened, {
      type: "timerExpired",
      timerId: opened.countdown!.id,
      now: end,
      seed: 3,
    });
    expect(next.events).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "bruno" },
    ]);
    expect(next.countdown).toMatchObject({
      owner: "carla",
      endsAt: end + shopMs,
    });
  });

  it("a timed-out shopper with only broke players after them starts the round after their scenes", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 0 }),
      nextRound,
      goOn,
    );
    const end = opened.countdown!.endsAt!;
    const next = act(opened, {
      type: "timerExpired",
      timerId: opened.countdown!.id,
      now: end,
      seed: 3,
    });
    expect(shopEvents(next)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "bruno" },
      brokeSkip("carla"),
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(end + BROKE_SCENE_MS + turnMs);
  });

  it("a pause during a broke scene drops the rest of the wait", () => {
    const opened = act(atRoundEnd({ ana: 0, bruno: 10 }), nextRound, goOn);
    const paused = act(opened, pause(true, now + 500));
    expect(paused.countdown).toMatchObject({
      endsAt: null,
      remainingMs: shopMs,
    });
    const resumed = act(paused, pause(false, 9000));
    expect(resumed.countdown?.endsAt).toBe(9000 + shopMs);
  });

  it("a shop opened under the host's pause skips broke players and starts the payer's clock paused", () => {
    const paused = act(atRoundEnd({ ana: 0, bruno: 10 }), pause(true, now));
    const opened = act(paused, nextRound, goOn);
    expect(shopEvents(opened)).toEqual([brokeSkip("ana")]);
    expect(opened.countdown).toMatchObject({
      owner: "bruno",
      endsAt: null,
      remainingMs: shopMs,
    });
  });

  it("under the host's pause Skip is refused, so no broke player is skipped", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 10 }),
      nextRound,
      goOn,
    );
    const paused = act(opened, pause(true, 2000));
    expect(act(paused, skipAt(2000))).toBe(paused);
  });

  it("a shopper who leaves under the host's pause hands over past broke players with a paused clock", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0, dani: 10 }),
      nextRound,
      goOn,
    );
    const paused = act(opened, pause(true, 2000));
    const next = act(paused, leave("ana", 3000));
    expect(next.events).toEqual([brokeSkip("bruno"), brokeSkip("carla")]);
    expect(next.countdown).toMatchObject({
      owner: "dani",
      endsAt: null,
      remainingMs: shopMs,
    });
  });

  it("the last payer leaving with only broke players after them starts the round, with no 'nobody can buy'", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0, dani: 0 }),
      nextRound,
      goOn,
    );
    const next = act(opened, leave("ana", 5000));
    expect(shopEvents(next)).toEqual([
      brokeSkip("bruno"),
      brokeSkip("carla"),
      brokeSkip("dani"),
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.players.map((p) => p.id)).toEqual(["bruno", "carla", "dani"]);
    expect(next.turnTimer?.endsAt).toBe(5000 + 3 * BROKE_SCENE_MS + turnMs);
  });

  it("with three players the shopper leaving past two broke players starts the round with two", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    const next = act(opened, leave("ana", 5000));
    expect(shopEvents(next)).toEqual([brokeSkip("bruno"), brokeSkip("carla")]);
    expect(next.phase.kind).toBe("turn");
    expect(next.players).toHaveLength(2);
    expect(["bruno", "carla"]).toContain(next.turn?.player);
  });

  it("a broke player already skipped who leaves keeps the current shopper and their clock", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 10 }),
      nextRound,
      goOn,
    );
    const next = act(opened, leave("ana", 5000));
    expect(next.events).toEqual([]);
    expect(next.phase).toMatchObject({
      kind: "shop",
      order: ["bruno", "carla"],
      index: 0,
    });
    expect(next.countdown).toEqual(opened.countdown);
  });

  it("a broke player who leaves before their place gets no broke scene", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0, dani: 10 }),
      nextRound,
      goOn,
    );
    const left = act(opened, leave("bruno", 2000));
    expect(left.events).toEqual([]);
    expect(left.countdown).toEqual(opened.countdown);
    const next = act(left, skipAt(3000));
    expect(shopEvents(next)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
      brokeSkip("carla"),
    ]);
    expect(next.countdown).toMatchObject({
      owner: "dani",
      endsAt: 3000 + BROKE_SCENE_MS + shopMs,
    });
  });

  it("a payer leaving before their place isn't replaced by a broke skip", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 10, dani: 0 }),
      nextRound,
      goOn,
    );
    const left = act(opened, leave("carla", 2000));
    const next = act(left, skipAt(3000));
    expect(shopEvents(next)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
      brokeSkip("bruno"),
      brokeSkip("dani"),
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(3000 + 2 * BROKE_SCENE_MS + turnMs);
  });

  it("a shop price of 0 lets a player with no points buy, and the next one gets the clock at once", () => {
    const prices = { ...sampleSettings.shopPrices, defense: 0 };
    const opened = act(
      atRoundEnd(
        { ana: 0, bruno: 0, carla: 0 },
        { settings: { ...sampleSettings, shop: true, shopPrices: prices } },
      ),
      nextRound,
    );
    expect(shopEvents(opened)).toEqual([]);
    expect(opened.countdown?.owner).toBe("ana");
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", now: 4000, seed: 3 },
      { type: "shopBuy", now: 4000, seed: 3 },
    );
    expect(next.players.find((p) => p.id === "ana")).toMatchObject({
      score: 0,
    });
    expect(next.players.find((p) => p.id === "ana")?.hand).toHaveLength(1);
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 4000 + shopMs,
    });
  });

  it("with everyone tied at zero nobody gets the last-place card and the only event is 'nobody can buy'", () => {
    const next = act(atRoundEnd({ ana: 0, bruno: 0, carla: 0 }), nextRound);
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(now + NOBODY_CAN_BUY_MS + turnMs);
  });

  it("a player who joins at the round's end with last place's low score is skipped at their place, last", () => {
    const joined = act(atRoundEnd({ ana: 10, bruno: 1 }), {
      type: "playerJoins",
      name: "carla",
      ...meta,
    });
    const carla = joined.players[2]!.id;
    // As if the newcomer had started round 1, so the shop starts with ana.
    const round = makeRound({ startingPlayer: carla });
    const opened = act({ ...joined, round }, nextRound, goOn);
    expect(opened.countdown?.owner).toBe("ana");
    const next = act(opened, skipAt(3000));
    expect(shopEvents(next)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
      brokeSkip("bruno"),
      brokeSkip(carla),
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(3000 + 2 * BROKE_SCENE_MS + turnMs);
  });

  it("a player who joins when everyone is broke doesn't stop 'nobody can buy'", () => {
    const joined = act(atRoundEnd({ ana: 1, bruno: 0 }), {
      type: "playerJoins",
      name: "carla",
      ...meta,
    });
    const next = act(joined, nextRound, goOn);
    expect(shopEvents(next)).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.phase.kind).toBe("turn");
  });

  it("broke skips never change a score or a hand", () => {
    const start = atRoundEnd({ ana: 1, bruno: 10, carla: 1, dani: 1 });
    const opened = act(start, nextRound, goOn);
    const next = act(opened, skipAt(3000));
    expect(next.phase.kind).toBe("turn");
    for (const id of ["ana", "carla", "dani"]) {
      const before = opened.players.find((p) => p.id === id)!;
      const after = next.players.find((p) => p.id === id)!;
      expect(after.score).toBe(before.score);
      expect(after.hand).toEqual(before.hand);
    }
  });

  it("the last-place card owner leaving during the full-hand choice still gives 'nobody can buy' once", () => {
    const fullHand = [
      toHeldCard("block"),
      toHeldCard("curse"),
      toHeldCard("pressure"),
    ];
    const held = act(
      atRoundEnd(
        { ana: 0, bruno: 1, carla: 1, dani: 1 },
        {},
        { ana: fullHand },
      ),
      nextRound,
    );
    expect(held.pendingCards).toHaveLength(1);
    const next = act(held, leave("ana", 5000));
    expect(shopEvents(next)).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.pauseReasons).not.toContain("incomingCard");
  });

  it("the same values give the same game through broke skips, a leave and the round start", () => {
    const run = () =>
      act(
        atRoundEnd(eightScores(10)),
        nextRound,
        goOn,
        { type: "shopChoose", option: "rare", now: 2000, seed: 5 },
        { type: "shopBuy", now: 2000, seed: 5 },
      );
    const first = run();
    expect(first.phase.kind).toBe("turn");
    expect(first).toEqual(run());

    const leaveRun = () =>
      act(
        atRoundEnd({ ana: 10, bruno: 0, carla: 0, dani: 0 }),
        nextRound,
        goOn,
        leave("ana", 5000),
      );
    expect(leaveRun()).toEqual(leaveRun());
  });
});
