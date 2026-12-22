import { expect, test } from "vitest";

import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { followUp, noHistory, restore } from "./history";

/** Ana buys first, with a full hand. */
const shopping = (): GameState =>
  makeState({
    settings: { ...sampleSettings, shop: true },
    phase: { kind: "shop", order: ["ana", "bruno"], index: 0, option: null },
    turn: null,
    players: [
      makePlayer("ana", {
        score: 10,
        hand: (["block", "x-ray", "double"] as const).map(toHeldCard),
      }),
      makePlayer("bruno", { score: 10 }),
    ],
    nextId: 100,
  });

test("a purchase undoes in one press", () => {
  const before = shopping();
  const history: { state: GameState; at: number }[] = [];
  const state = (
    [
      { type: "shopChoose", option: "common" },
      { type: "shopBuy", discard: 0 },
    ] satisfies ActionInput[]
  ).reduce((s, action, i) => {
    const next = reduce(s, { ...action, now: i * 1000, seed: 1 });
    if (next !== s && !noHistory.has(action.type) && !followUp.has(action.type))
      history.push({ state: s, at: i * 1000 });
    return next;
  }, before);

  expect(state.players[0]!.score).toBeLessThan(10);
  expect(history).toHaveLength(1);
  const undone = restore(history[0]!, state, 5000);
  expect(undone.phase).toEqual(before.phase);
  expect(undone.players).toEqual(before.players);
});
