// Timings of anim-shop-skip, in seconds (decision 101).
import type { PublicGameEvent, PublicView } from "../engine/types";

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

type Skipped = Extract<PublicGameEvent, { kind: "shopSkipped" }>;

/** The "nobody can buy" notice comes up with this event. */
export const isNotice = (e: PublicGameEvent) =>
  e.kind === "shopSkipped" && e.player === null;

/** The game waits on the notice's Continuar. */
export const noticeShown = ({ phase }: Pick<PublicView, "phase">) =>
  phase.kind === "shop" && phase.nobodyCanBuy === true;

/**
 * Continuar was pressed: the notice was up and its action gave `view`. It
 * sends no event. An undo back past the notice isn't it.
 */
export const noticeCloses = (
  before: Pick<PublicView, "phase">,
  view: Pick<PublicView, "phase" | "lastActionType">,
) => noticeShown(before) && view.lastActionType === "closeNobodyCanBuy";

/**
 * The view before the action, for `AnimationQueue`: a later view with the
 * same events, as a clock tick gives, keeps it, so a scene that mounts late
 * in the action (the notice after a tap) still sees it.
 */
export function viewBefore<V extends Pick<PublicView, "events">>(
  last: V,
  before: V | null,
  view: V,
): V | null {
  const ids = (v: V) => v.events.map((e) => e.id).join();
  return ids(view) === ids(last) ? before : last;
}

const later = (event: PublicGameEvent, view: PublicView) =>
  view.events.filter((e) => e.id > event.id);

/** A "nobody can buy" notice comes after `event` in the same action. */
export const noticeFollows = (event: PublicGameEvent, view: PublicView) =>
  later(event, view).some(isNotice);

const shops = (e: PublicGameEvent) =>
  e.kind === "shopBought" || (e.kind === "shopSkipped" && e.player !== null);

/** `event` is the action's last purchase or skip, and the shop is over with no notice. */
export const closesShop = (event: PublicGameEvent, view: PublicView) =>
  view.phase.kind !== "shop" &&
  shops(event) &&
  !later(event, view).some((e) => shops(e) || isNotice(e));

/**
 * Where the notice comes from: after a purchase (anim-shop has closed the
 * table), after the last shopper's table (a skip, or someone shopping in
 * `before`), or at the shop's opening.
 */
export function noticeFrom(
  event: PublicGameEvent,
  view: PublicView,
  before?: PublicView | null,
): "purchase" | "shop" | "opening" {
  const earlier = view.events.filter((e) => e.id < event.id);
  if (earlier.some((e) => e.kind === "shopBought")) return "purchase";
  if (earlier.some(shops)) return "shop";
  return before?.phase.kind === "shop" && !noticeShown(before)
    ? "shop"
    : "opening";
}

/** How long the notice takes to come in. */
export const noticeSeconds = (from: ReturnType<typeof noticeFrom>) =>
  NOTICE_RISE +
  (from === "shop" ? NOTICE_IN : from === "opening" ? NOTICE_AFTER_VEIL : 0);

/** How long a skip's scene, or the notice's arrival, lasts, from the view after it. */
export function skipSeconds(
  event: Skipped,
  view: PublicView,
  reduced: boolean,
): number {
  if (reduced) return 0;
  if (event.player === null) return noticeSeconds(noticeFrom(event, view));
  if (noticeFollows(event, view)) return TAP;
  return TAP + (closesShop(event, view) ? SHOP_CLOSE : ROLL);
}
