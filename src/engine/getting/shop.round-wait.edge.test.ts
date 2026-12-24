import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { reduce } from "../reduce";
import { timeLeft } from "../timer";
import type { Action, ActiveEffect, GameState } from "../types";

// Owner decision 228, edge cases through the real `reduce`: the round's first
// turn clock starts when the TV's closing scene ends.

const turnMs = sampleSettings.turnSeconds * 1000;
const skipCloseMs = 1540;
const at = (now: number) => ({ now, seed: 3 });
const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce(reduce, state);

const effect = (card: "block" | "pressure", on: string): ActiveEffect => ({
  id: 90,
  card,
  from: "bruno",
  on,
  sinceRound: 1,
  spent: false,
});

/** Round 1 just ended; the shop opens at 1000 with ana, then bruno. */
function shopOpen(effects: ActiveEffect[] = []): GameState {
  const ended = makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    roundNumber: 1,
    round: makeRound({ startingPlayer: "bruno" }),
    settings: { ...sampleSettings, shop: true },
    players: ["ana", "bruno"].map((id) => makePlayer(id, { score: 10 })),
    effects,
  });
  return act(
    ended,
    { type: "nextRound", ...at(1000) },
    { type: "closeLastPlaceCards", ...at(1000) },
  );
}

/** ana skips at 1000; bruno, the last, skips at 2000. */
const lastSkip = (opened = shopOpen()) =>
  act(
    opened,
    { type: "shopSkip", ...at(1000) },
    { type: "shopSkip", ...at(2000) },
  );

/** ana skips at 1000; bruno, the last, buys a rare at 1500 and continues at 2000. */
const lastBuy = (opened = shopOpen()) =>
  act(
    opened,
    { type: "shopSkip", ...at(1000) },
    { type: "shopChoose", option: "rare", ...at(1500) },
    { type: "shopBuy", ...at(1500) },
    { type: "shopContinue", ...at(2000) },
  );

describe("the round's first turn clock waiting for the shop's close, edge cases", () => {
  it("the last shopper's clock running out skips, and the first turn's clock waits for the skip's close", () => {
    const second = act(shopOpen(), { type: "shopSkip", ...at(1000) });
    const clock = second.countdown!;
    expect(clock.kind).toBe("shop");
    const expiry = clock.endsAt!;
    const next = act(second, {
      type: "timerExpired",
      timerId: clock.id,
      ...at(expiry),
    });
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer).toMatchObject({
      endsAt: expiry + skipCloseMs + turnMs,
      heldUntil: expiry + skipCloseMs,
    });
  });

  it("a blocked starter is skipped, and the next player's first clock waits for the close", () => {
    const next = lastBuy(shopOpen([effect("block", "ana")]));
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: 2000 + skipCloseMs + turnMs,
      heldUntil: 2000 + skipCloseMs,
    });
  });

  it("a starter under Pressure keeps 5 seconds, which wait for the close", () => {
    const next = lastSkip(shopOpen([effect("pressure", "ana")]));
    expect(next.turn?.player).toBe("ana");
    expect(timeLeft(next.turnTimer!, 2000)).toBe(5000);
    expect(timeLeft(next.turnTimer!, 2000 + skipCloseMs)).toBe(5000);
    expect(timeLeft(next.turnTimer!, 2000 + skipCloseMs + 1000)).toBe(4000);
  });

  it("a letter during the close cuts the wait, so the clock runs from the letter", () => {
    const next = act(lastBuy(), {
      type: "callLetter",
      letter: "Z",
      ...at(3000),
    });
    expect(next.turnTimer?.heldUntil).toBeUndefined();
    expect(timeLeft(next.turnTimer!, 4000)).toBe(turnMs - 1000);
  });

  // screens.md: the host can change these mid-game; nothing else changes.
  it("changing the tick sound during the close leaves the first turn's clock waiting", () => {
    const held = lastBuy();
    const next = act(held, { type: "setTickSeconds", seconds: 5, ...at(3000) });
    expect(next.settings.tickSeconds).toBe(5);
    expect(next.turnTimer).toEqual(held.turnTimer);
  });

  it("switching the screen mode during the close leaves the first turn's clock waiting", () => {
    const held = lastBuy();
    const next = act(held, {
      type: "setScreenMode",
      mode: held.settings.screenMode === "split" ? "single" : "split",
      ...at(3000),
    });
    expect(next.turnTimer).toEqual(held.turnTimer);
  });
});
