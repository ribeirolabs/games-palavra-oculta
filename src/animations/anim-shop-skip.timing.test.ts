import { expect, test } from "vitest";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameEvent, GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { restore } from "../storage/history";
import {
  closesShop,
  NOTICE_AFTER_VEIL,
  NOTICE_IN,
  NOTICE_RISE,
  noticeCloses,
  noticeFrom,
  noticeShown,
  ROLL,
  SHOP_CLOSE,
  skipSeconds,
  TAP,
  viewBefore,
} from "./anim-shop-skip.timing";

const shop: GameState["phase"] = {
  kind: "shop",
  order: ["ana", "bia"],
  index: 1,
  option: null,
};
const view = (events: GameEvent[], phase: GameState["phase"] = shop) =>
  publicView(
    makeState({
      players: [makePlayer("ana"), makePlayer("bia")],
      phase,
      events,
    }),
  );
const round: GameState["phase"] = { kind: "turn" };
const skip = (
  id: number,
  player: string | null = "ana",
): Extract<GameEvent, { kind: "shopSkipped" }> =>
  player === null
    ? { id, kind: "shopSkipped", player: null, reason: "nobodyCanBuy" }
    : { id, kind: "shopSkipped", player };
const buy = (id: number): GameEvent => ({
  id,
  kind: "shopBought",
  player: "bia",
  option: "common",
  discarded: null,
  discardedIndex: null,
});

test("the shop closes on the action's last purchase or skip, and never before a notice", () => {
  const last = view([skip(1)], round);
  expect(closesShop(last.events[0]!, last)).toBe(true);
  const bought = view([buy(1)], round);
  expect(closesShop(bought.events[0]!, bought)).toBe(true);

  const twice = view([skip(1), buy(2)], round);
  expect(closesShop(twice.events[0]!, twice)).toBe(false);
  expect(closesShop(twice.events[1]!, twice)).toBe(true);

  const notice = view([skip(1), skip(2, null)]);
  expect(closesShop(notice.events[0]!, notice)).toBe(false);
  expect(closesShop(notice.events[1]!, notice)).toBe(false);

  const open = view([skip(1)]);
  expect(closesShop(open.events[0]!, open)).toBe(false);
});

test("a skip rolls to the next player, closes the shop, or only taps before a notice", () => {
  const next = view([skip(1)]);
  expect(skipSeconds(skip(1), next, false)).toBe(TAP + ROLL);
  const last = view([skip(1)], round);
  expect(skipSeconds(skip(1), last, false)).toBe(TAP + SHOP_CLOSE);
  const notice = view([skip(1), skip(2, null)]);
  expect(skipSeconds(skip(1), notice, false)).toBe(TAP);
  expect(skipSeconds(skip(1), next, true)).toBe(0);
});

test("the notice comes in after the veil, after the close, or alone after a purchase", () => {
  const opening = view([skip(1, null)]);
  const [notice] = opening.events;
  expect(noticeFrom(notice!, opening)).toBe("opening");
  expect(skipSeconds(skip(1, null), opening, false)).toBe(
    NOTICE_AFTER_VEIL + NOTICE_RISE,
  );
  // Someone was shopping before the action, as when the shopper leaves.
  expect(noticeFrom(notice!, opening, view([]))).toBe("shop");

  const skipped = view([skip(1), skip(2, null)]);
  expect(skipSeconds(skip(2, null), skipped, false)).toBe(
    NOTICE_IN + NOTICE_RISE,
  );
  const bought = view([buy(1), skip(2, null)]);
  expect(skipSeconds(skip(2, null), bought, false)).toBe(NOTICE_RISE);
  expect(skipSeconds(skip(2, null), bought, true)).toBe(0);
});

test("Continuar's exit plays after Continuar only, not after an undo past the notice", () => {
  const results = makeState({
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    settings: { ...sampleSettings, shop: true },
    turn: null,
    players: [makePlayer("ana"), makePlayer("bia")],
    usedWords: ["pão de queijo"],
  });
  const act = (state: GameState, action: ActionInput) =>
    reduce(state, { ...action, now: 0, seed: 1 });
  const notice = act(results, { type: "nextRound" });
  expect(noticeShown(publicView(notice))).toBe(true);
  const started = act(notice, { type: "closeNobodyCanBuy" });
  expect(noticeCloses(notice, publicView(started))).toBe(true);

  const back = restore({ state: results, at: 0 }, notice, 0);
  expect(noticeCloses(notice, publicView(back))).toBe(false);
  expect(noticeCloses(results, publicView(started))).toBe(false);
});

test("the queue keeps the view before the action while the action's events stay", () => {
  const before = view([]);
  const after = view([skip(1)]);
  const tick = view([skip(1)]);
  expect(viewBefore(before, null, after)).toBe(before);
  expect(viewBefore(after, before, tick)).toBe(before);
  const next = view([skip(2)]);
  expect(viewBefore(tick, before, next)).toBe(tick);
});
