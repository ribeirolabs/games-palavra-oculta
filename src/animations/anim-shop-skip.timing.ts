// Timings of anim-shop-skip, in seconds (decision 101).
import type { GameEvent, PublicGameEvent, PublicView } from "../engine/types";

// ponytail: placeholder kinds until shop-leave-rules names the notice's event
// and its Continuar; rename them here, and drop `ShopEvent` and `noticeEvent`
// once the engine types have them.
export const SHOP_NOTICE = "shopNotice";
export const SHOP_NOTICE_CLOSED = "shopNoticeClosed";
export type ShopPlaceholderKind =
  typeof SHOP_NOTICE | typeof SHOP_NOTICE_CLOSED;
/** The engine's events, and the placeholders the engine doesn't send yet. */
export type ShopEvent =
  PublicGameEvent | { id: number; kind: ShopPlaceholderKind };
/** A placeholder event, for the stories' and tests' states and views. */
export const noticeEvent = (id: number, kind: ShopPlaceholderKind) =>
  ({ id, kind }) as unknown as GameEvent & PublicGameEvent;

/** The event is that placeholder. */
export const isPlaceholder = (event: ShopEvent, kind: ShopPlaceholderKind) =>
  event.kind === kind;

/** Pular's tap. */
export const TAP = 0.54;
/** The next player's row rolls in, until their hand is up. */
export const ROLL = 1.05;
/** "Fecha a loja": from the table leaving to the veil's fade. */
export const SHOP_CLOSE = 1;
/** Mid-shop, the notice comes in this long after the close starts. */
export const NOTICE_IN = 0.6;
/** The notice rises in. */
export const NOTICE_RISE = 0.4;
/** At the opening, the veil comes in, and the notice this long after it starts. */
export const VEIL_IN = 0.4;
export const NOTICE_AFTER_VEIL = 0.2;
/** Continuar's tap, the notice leaving and the veil lifting. */
export const NOTICE_OUT = 1;

const later = (event: ShopEvent, view: PublicView): readonly ShopEvent[] =>
  view.events.filter((e) => e.id > event.id);

/** A "nobody can buy" notice comes after `event` in the same action. */
export const noticeFollows = (event: ShopEvent, view: PublicView) =>
  later(event, view).some((e) => e.kind === SHOP_NOTICE);

/** `event` is the action's last purchase or skip, and the shop is over with no notice. */
export function closesShop(event: ShopEvent, view: PublicView): boolean {
  if (view.phase.kind === "shop" || noticeFollows(event, view)) return false;
  if (event.kind !== "shopBought" && event.kind !== "shopSkipped") return false;
  return !later(event, view).some(
    (e) => e.kind === "shopBought" || e.kind === "shopSkipped",
  );
}

type Skipped = Extract<PublicGameEvent, { kind: "shopSkipped" }>;

/** How long a skip's scene lasts, from the view after it. */
export function skipSeconds(
  event: Skipped,
  view: PublicView,
  reduced: boolean,
): number {
  // ponytail: `player: null` is the engine's old notice; it goes with shop-leave-rules.
  if (reduced || event.player === null) return 0;
  if (noticeFollows(event, view)) return TAP;
  return TAP + (closesShop(event, view) ? SHOP_CLOSE : ROLL);
}
