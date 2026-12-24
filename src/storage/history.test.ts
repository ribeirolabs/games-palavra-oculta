import { expect, test } from "vitest";

import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import { startTimer } from "../engine/timer";
import type { ActionInput, CardId, GameState } from "../engine/types";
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

/** Plays the actions a second apart, keeping the history as useGame does. */
function play(before: GameState, actions: ActionInput[]) {
  const history: { state: GameState; at: number }[] = [];
  const state = actions.reduce((s, action, i) => {
    const next = reduce(s, { ...action, now: i * 1000, seed: 1 });
    if (next !== s && !noHistory.has(action.type) && !followUp.has(action.type))
      history.push({ state: s, at: i * 1000 });
    return next;
  }, before);
  return { state, history };
}

test("a purchase undoes in one press", () => {
  const before = shopping();
  const { state, history } = play(before, [
    { type: "shopChoose", option: "common" },
    { type: "shopBuy", discard: 0 },
  ]);

  expect(state.players[0]!.score).toBeLessThan(10);
  expect(history).toHaveLength(1);
  const undone = restore(history[0]!, state, 5000);
  expect(undone.phase).toEqual(before.phase);
  expect(undone.players).toEqual(before.players);
});

test("undoing a skipped word brings the turn back, with its time left", () => {
  const before = startTimer(
    makeState({
      players: [makePlayer("ana", { streak: 2 }), makePlayer("bruno")],
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  );
  const state = reduce(before, { type: "skipWord", now: 20_000, seed: 1 });
  expect(state.phase.kind).toBe("roundEnd");
  expect(noHistory.has("skipWord") || followUp.has("skipWord")).toBe(false);

  const undone = restore({ state: before, at: 20_000 }, state, 50_000);
  expect(undone.phase).toEqual(before.phase);
  expect(undone.players).toEqual(before.players);
  expect(undone.round).toEqual(before.round);
  expect(undone.turnTimer?.endsAt).toBe(90_000);
});

/** Ana to play Card Steal on bruno, who holds only this card. */
const robbing = (card: CardId): GameState =>
  startTimer(
    makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("card-steal")] }),
        makePlayer("bruno", { hand: [toHeldCard(card)] }),
      ],
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  );
const stealFromBruno: ActionInput[] = [
  { type: "playCard", player: "ana", card: "card-steal" },
  { type: "chooseTarget", target: "bruno" },
];

test("one press takes back a steal with no pick and no countdown", () => {
  const before = robbing("curse");
  const { state, history } = play(before, stealFromBruno);
  expect(state.phase).toEqual({ kind: "turn" });
  expect(state.players[0]!.hand).toEqual([toHeldCard("curse")]);

  expect(history).toHaveLength(1);
  const undone = restore(history[0]!, state, 5000);
  expect(undone.phase).toEqual(before.phase);
  expect(undone.players).toEqual(before.players);
});

test("two presses take back a steal with no pick that was let through", () => {
  const before = robbing("shield");
  const { state, history } = play(before, [
    ...stealFromBruno,
    { type: "letAttackThrough" },
  ]);
  expect(state.phase).toEqual({ kind: "turn" });
  expect(state.players[0]!.hand.map((h) => h.card)).toEqual(["shield"]);

  expect(history).toHaveLength(2);
  const countdown = restore(history[1]!, state, 5000);
  expect(countdown.phase.kind).toBe("reaction");
  expect(countdown.players[1]!.hand.map((h) => h.card)).toEqual(["shield"]);
  const undone = restore(history[0]!, countdown, 6000);
  expect(undone.phase).toEqual(before.phase);
  expect(undone.players).toEqual(before.players);
});
