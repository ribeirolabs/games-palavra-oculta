import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { restore } from "../../storage/history";
import { config } from "../config";
import { reduce } from "../reduce";
import type { Action, GameState } from "../types";
import { openShop } from "./shop";

// getting-cards.md, Card shop, Timer: at zero the shop waits, still on that
// buyer, until the host acts.

const zero = config.shopSeconds * 1000;
const at = (now: number) => ({ now, seed: 3 });

/** ana, then bruno, both able to buy; ana's clock has just reached zero. */
function atZero(): GameState {
  const opened = openShop(
    makeState({
      turn: null,
      round: makeRound({ startingPlayer: "bruno" }),
      players: ["ana", "bruno"].map((id) => makePlayer(id, { score: 10 })),
    }),
    at(0),
  );
  const tick: Action = {
    type: "timerExpired",
    timerId: opened.countdown!.id,
    ...at(zero),
  };
  const next = reduce(opened, tick);
  expect(next).toBe(opened);
  expect(next.phase).toMatchObject({ kind: "shop", index: 0 });
  return next;
}

describe("the shop at zero", () => {
  it("nothing happens by itself, and Pular still moves to the next buyer", () => {
    const next = reduce(atZero(), { type: "shopSkip", ...at(60_000) });
    expect(next.events.map((e) => e.kind)).toEqual(["shopSkipped"]);
    expect(next.phase).toMatchObject({ kind: "shop", index: 1 });
    expect(next.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 60_000 + config.shopWaitSeconds.skipped * 1000 + zero,
    });
  });

  it("the last buyer's Pular at zero ends the shop", () => {
    const last = reduce(atZero(), { type: "shopSkip", ...at(20_000) });
    const late = last.countdown!.endsAt! + 5000;
    const tick: Action = {
      type: "timerExpired",
      timerId: last.countdown!.id,
      ...at(late),
    };
    expect(reduce(last, tick)).toBe(last);
    const next = reduce(last, { type: "shopSkip", ...at(late) });
    expect(next.phase.kind).not.toBe("shop");
    expect(next.countdown).toBeNull();
  });

  it("the buyer can still choose and buy", () => {
    const next = [
      { type: "shopChoose", option: "common", ...at(60_000) } as const,
      { type: "shopBuy", ...at(61_000) } as const,
    ].reduce<GameState>(reduce, atZero());
    expect(next.phase).toMatchObject({ index: 0, bought: "common" });
    expect(next.players[0]).toMatchObject({
      score: 10 - config.shopPrices.common,
    });
    expect(next.players[0]!.hand).toHaveLength(1);
  });

  it("undoing a Pular made at zero gives the buyer back at zero, still waiting", () => {
    const state = atZero();
    const skipped = reduce(state, { type: "shopSkip", ...at(20_000) });
    const back = restore({ state, at: 20_000 }, skipped, 30_000);
    expect(back.phase).toMatchObject({ kind: "shop", index: 0 });
    expect(back.countdown).toMatchObject({ owner: "ana", endsAt: 30_000 });
    const tick: Action = {
      type: "timerExpired",
      timerId: back.countdown!.id,
      ...at(30_000),
    };
    expect(reduce(back, tick)).toBe(back);
  });
});
