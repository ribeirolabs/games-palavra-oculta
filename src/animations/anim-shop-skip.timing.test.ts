import { expect, test } from "vitest";

import type { GameEvent, GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeState } from "../fixtures";
import {
  closesShop,
  NOTICE_AFTER_VEIL,
  NOTICE_IN,
  NOTICE_RISE,
  noticeCloses,
  noticeFrom,
  ROLL,
  SHOP_CLOSE,
  skipSeconds,
  TAP,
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

test("Continuar's exit plays only when the notice was up and the shop is over", () => {
  // ponytail: `nobodyCanBuy` comes with shop-leave-rules.
  const phase = { ...shop, nobodyCanBuy: true as const };
  const waiting = { phase };
  expect(noticeCloses(waiting, { phase: round })).toBe(true);
  expect(noticeCloses({ phase: shop }, { phase: round })).toBe(false);
  expect(noticeCloses(waiting, waiting)).toBe(false);
});
