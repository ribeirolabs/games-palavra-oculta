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

const shopEvents = (state: GameState) =>
  state.events.filter((e) => e.kind === "shopSkipped");

describe("broke players in the shop, edge cases", () => {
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

  it("after a last purchase two broke players' Pular start the round, its clock waiting for the skip's close", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", ...meta },
      { type: "shopBuy", ...meta },
      { type: "shopContinue", ...meta },
      skipAt(2000),
      skipAt(3000),
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.countdown).toBeNull();
    expect(next.turnTimer?.endsAt).toBe(3000 + 1540 + turnMs);
  });

  it("with two players and the first broke, the second's Continuar starts the round, its clock waiting for the shop's close", () => {
    const opened = act(atRoundEnd({ ana: 0, bruno: 10 }), nextRound, goOn);
    expect(opened.countdown).toBeNull();
    const next = act(
      opened,
      skipAt(4000),
      { type: "shopChoose", option: "defense", now: 5000, seed: 3 },
      { type: "shopBuy", now: 5000, seed: 3 },
      { type: "shopContinue", now: 9000, seed: 3 },
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(9000 + 1540 + turnMs);
    expect(shopEvents(next)).toEqual([]);
  });

  it("a shop opened under the host's pause gives the broke player a clockless turn", () => {
    const paused = act(atRoundEnd({ ana: 0, bruno: 10 }), pause(true, now));
    const opened = act(paused, nextRound, goOn);
    expect(shopEvents(opened)).toEqual([]);
    expect(opened.phase).toMatchObject({ kind: "shop", index: 0 });
    expect(opened.countdown).toBeNull();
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

  it("a broke player who leaves on their clockless turn hands over to the next payer", () => {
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
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 5000 + shopMs,
    });
  });

  it("a payer leaving before their place leaves the broke players their turns", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 10, dani: 0 }),
      nextRound,
      goOn,
    );
    const left = act(opened, leave("carla", 2000));
    const next = act(left, skipAt(3000));
    expect(shopEvents(next)).toEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
    ]);
    expect(next.phase).toMatchObject({
      kind: "shop",
      order: ["ana", "bruno", "dani"],
      index: 1,
    });
    expect(next.countdown).toBeNull();
  });

  it("a shop price of 0 lets a player with no points buy, and the next one gets the clock after Continuar's scene", () => {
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
      { type: "shopContinue", now: 9000, seed: 3 },
    );
    expect(next.players.find((p) => p.id === "ana")).toMatchObject({
      score: 0,
    });
    expect(next.players.find((p) => p.id === "ana")?.hand).toHaveLength(1);
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 9000 + 1590 + shopMs,
    });
  });

  it("with everyone tied at zero nobody gets the last-place card and the notice waits", () => {
    const next = act(atRoundEnd({ ana: 0, bruno: 0, carla: 0 }), nextRound);
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.phase).toMatchObject({
      kind: "shop",
      order: ["ana", "bruno", "carla"],
      index: 3,
      option: null,
      nobodyCanBuy: true,
    });
    expect(next.countdown).toBeNull();
    expect(next.turnTimer).toBeNull();
  });

  it("Continuar under a host pause starts the turn clock stopped", () => {
    const notice = act(atRoundEnd({ ana: 0, bruno: 0, carla: 0 }), nextRound);
    const paused = act(notice, pause(true, 2000));
    const next = act(paused, { type: "closeNobodyCanBuy", now: 3000, seed: 3 });
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: turnMs });
  });

  it("a player who joins at the round's end with last place's low score gets a clockless turn at their place, last", () => {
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
    const next = act(opened, skipAt(3000), skipAt(4000));
    expect(next.phase).toMatchObject({
      kind: "shop",
      order: ["ana", "bruno", carla],
      index: 2,
    });
    expect(next.countdown).toBeNull();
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
    expect(next.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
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
    expect(next.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    expect(next.pauseReasons).not.toContain("incomingCard");
  });

  it("the last payer leaving with only broke players after them gives the notice", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    expect(opened.countdown?.owner).toBe("ana");
    const next = act(opened, leave("ana", 5000));
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["bruno", "carla"],
      index: 2,
      option: null,
      nobodyCanBuy: true,
    });
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.countdown).toBeNull();
  });

  it("a payer leaving during a broke turn with only broke players left gives the notice", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 10, dani: 0 }),
      nextRound,
      goOn,
    );
    const atBruno = act(opened, skipAt(2000));
    expect(atBruno.phase).toMatchObject({ index: 1 });
    expect(atBruno.countdown).toBeNull();
    const next = act(atBruno, leave("carla", 3000));
    expect(next.phase).toMatchObject({
      order: ["ana", "bruno", "dani"],
      index: 3,
      nobodyCanBuy: true,
    });
    expect(shopEvents(next)).toHaveLength(1);
  });

  it("a leave during the notice keeps it waiting", () => {
    const notice = act(
      atRoundEnd({ ana: 0, bruno: 0, carla: 0, dani: 0 }),
      nextRound,
    );
    const next = act(notice, leave("bruno", 3000));
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["ana", "carla", "dani"],
      index: 3,
      option: null,
      nobodyCanBuy: true,
    });
    expect(next.events).toEqual([]);
    expect(next.countdown).toBeNull();
  });

  it("the same actions replay to the same game", () => {
    const run = () =>
      act(
        atRoundEnd({ ana: 0, bruno: 10, carla: 0, dani: 0 }),
        nextRound,
        goOn,
        skipAt(1500),
        leave("bruno", 2000),
        { type: "closeNobodyCanBuy", now: 3000, seed: 5 },
      );
    const first = run();
    expect(first.phase.kind).toBe("turn");
    expect(first.turnTimer?.endsAt).toBe(3000 + turnMs);
    expect(first).toEqual(run());
  });
});
