import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { timeLeft } from "../timer";
import type { Action, GameState, PlayerId } from "../types";

// Owner decision 228 through the real `reduce`: after the last purchase or
// skip, the round's first turn clock waits for the TV's scene and the shop's
// close, showing the full turn time until then.

const turnMs = sampleSettings.turnSeconds * 1000;
const at = (now: number) => ({ now, seed: 3 });
const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

/** Round 1 just ended; the shop opens at 1000 with ana, then bruno. */
function shopOpen(
  scores: Record<PlayerId, number> = { ana: 10, bruno: 10 },
  hand: GameState["players"][number]["hand"] = [],
): GameState {
  const ended = makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    roundNumber: 1,
    round: makeRound({ startingPlayer: "bruno" }),
    settings: { ...sampleSettings, shop: true },
    players: Object.entries(scores).map(([id, score]) =>
      makePlayer(id, { score, hand: id === "bruno" ? hand : [] }),
    ),
  });
  return act(
    ended,
    { type: "nextRound", ...at(1000) },
    { type: "closeLastPlaceCards", ...at(1000) },
  );
}

/** ana skips at 1000; bruno, the last, buys a rare at 2000. */
const lastBuy = (opened: GameState, discard?: number) =>
  act(
    opened,
    { type: "shopSkip", ...at(1000) },
    { type: "shopChoose", option: "rare", ...at(2000) },
    { type: "shopBuy", ...at(2000), discard },
  );

describe("the round's first turn clock waits for the shop's close", () => {
  it("after the last purchase the first turn's clock ends at now + the purchase scene + the close + the turn time", () => {
    const next = lastBuy(shopOpen());
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer).toMatchObject({
      endsAt: 2000 + 7910 + turnMs,
      heldUntil: 2000 + 7910,
    });
    expect(timeLeft(next.turnTimer!, 2000)).toBe(turnMs);
    expect(timeLeft(next.turnTimer!, 9910)).toBe(turnMs);
    expect(timeLeft(next.turnTimer!, 10910)).toBe(turnMs - 1000);
  });

  it("a full-hand discard lengthens the last purchase's wait", () => {
    const hand = (["double", "x-ray", "block"] as const).map((c) =>
      toHeldCard(c),
    );
    const next = lastBuy(shopOpen({ ana: 10, bruno: 10 }, hand), 0);
    expect(next.turnTimer?.endsAt).toBe(2000 + 8710 + turnMs);
  });

  it("after the last skip the first turn's clock ends at now + the skip scene + the close + the turn time", () => {
    const next = act(
      shopOpen(),
      { type: "shopSkip", ...at(1000) },
      { type: "shopSkip", ...at(2000) },
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer).toMatchObject({
      endsAt: 2000 + 1540 + turnMs,
      heldUntil: 2000 + 1540,
    });
  });

  it("the nobody-can-buy notice's Continuar starts the round's clock at now", () => {
    const opened = shopOpen({ ana: 0, bruno: 0 });
    expect(opened.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    const next = act(opened, { type: "closeNobodyCanBuy", ...at(3000) });
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBe(3000 + turnMs);
    expect(next.turnTimer?.heldUntil).toBeUndefined();
  });

  it("a host pause during the wait keeps the turn clock stopped with the full turn time", () => {
    const next = act(
      shopOpen(),
      { type: "shopSkip", ...at(1000) },
      { type: "shopSkip", ...at(2000) },
    );
    const paused = act(next, {
      type: "setPause",
      reason: "manual",
      paused: true,
      ...at(2500),
    });
    expect(paused.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: turnMs,
    });
    const resumed = act(paused, {
      type: "setPause",
      reason: "manual",
      paused: false,
      ...at(9000),
    });
    expect(resumed.turnTimer?.endsAt).toBe(9000 + turnMs);
  });

  it("the same actions replay to the same game", () => {
    expect(lastBuy(shopOpen())).toEqual(lastBuy(shopOpen()));
  });
});
