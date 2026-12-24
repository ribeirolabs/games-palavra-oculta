import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { Action, GameState, PlayerId } from "../types";

// The real `reduce`, from the round's end through the shop: shop.test.ts
// mocks it for the whole file.

const meta = { now: 1000, seed: 3 };

function atRoundEnd(
  scores: Record<PlayerId, number>,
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
  });
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

const nextRound: Action = { type: "nextRound", ...meta };
/** Continuar on the last-place cards. */
const goOn: Action = { type: "closeLastPlaceCards", ...meta };
const skip: Action = { type: "shopSkip", ...meta };
const closeNotice = (now: number): Action => ({
  type: "closeNobodyCanBuy",
  now,
  seed: 3,
});

const turnMs = sampleSettings.turnSeconds * 1000;

describe("shop with broke players", () => {
  it("with nobody able to pay the last-place card is still given out first, then the notice waits", () => {
    const shown = act(atRoundEnd({ ana: 0, bruno: 1, carla: 1 }), nextRound);
    const next = act(shown, goOn);
    const events = [...shown.events, ...next.events].filter(
      (e) => e.kind !== "lastPlaceShown" && e.kind !== "lastPlaceClosed",
    );
    expect(events).toEqual([
      expect.objectContaining({
        kind: "cardEarned",
        source: "lastPlace",
        player: "ana",
      }),
      {
        id: expect.any(Number),
        kind: "shopSkipped",
        player: null,
        reason: "nobodyCanBuy",
      },
    ]);
    expect(next.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    expect(next.roundNumber).toBe(1);
    expect(next.countdown).toBeNull();
  });

  it("Continuar on the notice starts the round from its now", () => {
    const notice = act(
      atRoundEnd({ ana: 0, bruno: 1, carla: 1 }),
      nextRound,
      goOn,
    );
    const next = act(notice, closeNotice(7000));
    expect(next.phase.kind).toBe("turn");
    expect(next.roundNumber).toBe(2);
    expect(next.turnTimer?.endsAt).toBe(7000 + turnMs);
    expect(act(next, closeNotice(8000))).toBe(next);
  });

  it("Continuar is refused outside the notice", () => {
    const end = atRoundEnd({ ana: 10, bruno: 10 });
    expect(act(end, closeNotice(2000))).toBe(end);
    const shop = act(end, nextRound);
    expect(shop.countdown?.owner).toBe("ana");
    expect(act(shop, closeNotice(2000))).toBe(shop);
  });

  it("a last-place card to a full hand holds the notice until the discard", () => {
    const fullHand = [
      toHeldCard("block"),
      toHeldCard("curse"),
      toHeldCard("pressure"),
    ];
    const held = act(
      atRoundEnd({ ana: 0, bruno: 1, carla: 1 }, { ana: fullHand }),
      nextRound,
    );
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.pendingCards).toHaveLength(1);
    expect(held.events.some((e) => e.kind === "shopSkipped")).toBe(false);

    const next = act(held, {
      type: "resolveIncomingCard",
      pending: held.pendingCards[0]!.id,
      discard: "new",
      ...meta,
    });
    expect(next.events).toContainEqual({
      id: expect.any(Number),
      kind: "shopSkipped",
      player: null,
      reason: "nobodyCanBuy",
    });
    expect(next.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
  });

  it("a chosen skip has no reason", () => {
    const opened = act(atRoundEnd({ ana: 10, bruno: 10 }), nextRound);
    const next = act(opened, skip);
    const [event] = next.events;
    expect(event).toStrictEqual({
      id: expect.any(Number),
      kind: "shopSkipped",
      player: "ana",
    });
    expect(event).not.toHaveProperty("reason");
  });

  it("running out of time is a skip with no reason", () => {
    const opened = act(atRoundEnd({ ana: 10, bruno: 10 }), nextRound);
    const next = act(opened, {
      type: "timerExpired",
      timerId: opened.countdown!.id,
      now: opened.countdown!.endsAt!,
      seed: 3,
    });
    const [event] = next.events;
    expect(event).toStrictEqual({
      id: expect.any(Number),
      kind: "shopSkipped",
      player: "ana",
    });
    expect(event).not.toHaveProperty("reason");
  });

  it("a buy followed by broke players hands the shop to a clockless turn", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
      nextRound,
      goOn,
    );
    expect(opened.countdown?.owner).toBe("ana");
    const next = act(
      opened,
      { type: "shopChoose", option: "defense", ...meta },
      { type: "shopBuy", ...meta },
      { type: "shopContinue", ...meta },
    );
    expect(next.events.map((e) => e.kind)).toEqual(["shopContinued"]);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.countdown).toBeNull();
  });

  it("a broke player's shop turn refuses a purchase", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 10 }),
      nextRound,
      goOn,
    );
    expect(opened.phase).toMatchObject({ kind: "shop", index: 0 });
    for (const option of ["defense", "common", "uncommon", "rare"] as const) {
      expect(act(opened, { type: "shopChoose", option, ...meta })).toBe(opened);
    }
    expect(act(opened, { type: "shopBuy", ...meta })).toBe(opened);
  });

  it("a broke player's turn moves on only on a skip", () => {
    const opened = act(
      atRoundEnd({ ana: 0, bruno: 10, carla: 10 }),
      nextRound,
      goOn,
    );
    expect(opened.countdown).toBeNull();
    const late: Action = {
      type: "timerExpired",
      timerId: "none",
      now: 999999,
      seed: 3,
    };
    expect(act(opened, late)).toBe(opened);
    const next = act(opened, { type: "shopSkip", now: 4000, seed: 3 });
    expect(next.events).toStrictEqual([
      { id: expect.any(Number), kind: "shopSkipped", player: "ana" },
    ]);
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 4000 + 1590 + 15000,
    });
  });

  it("a shopper who leaves hands over to a broke player's clockless turn", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 10, carla: 0, dani: 10 }),
      nextRound,
      goOn,
    );
    const atBruno = act(opened, skip);
    expect(atBruno.countdown?.owner).toBe("bruno");
    const next = act(atBruno, {
      type: "playerLeaves",
      player: "bruno",
      now: 5000,
      seed: 3,
    });
    expect(next.events).toEqual([]);
    expect(next.phase).toMatchObject({
      kind: "shop",
      order: ["ana", "carla", "dani"],
      index: 1,
      option: null,
    });
    expect(next.countdown).toBeNull();
  });

  it("a payer after the leaver still gets the shop", () => {
    const opened = act(
      atRoundEnd({ ana: 10, bruno: 0, carla: 10 }),
      nextRound,
      goOn,
    );
    const next = act(opened, {
      type: "playerLeaves",
      player: "ana",
      now: 5000,
      seed: 3,
    });
    expect(next.events).toEqual([]);
    expect(next.phase).toEqual({
      kind: "shop",
      order: ["bruno", "carla"],
      index: 0,
      option: null,
    });
    expect(next.countdown).toBeNull();
  });

  it("the same values give the same shop", () => {
    const run = () =>
      act(
        atRoundEnd({ ana: 10, bruno: 0, carla: 0 }),
        nextRound,
        goOn,
        { type: "shopChoose", option: "defense", ...meta },
        { type: "shopBuy", ...meta },
      );
    expect(run()).toEqual(run());
  });
});
