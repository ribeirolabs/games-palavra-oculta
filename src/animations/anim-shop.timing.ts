// Timings of anim-shop, in seconds. Only those that set the scene's length or
// its sounds' times; the rest move here when a task changes them (decision 101).
import type { PublicGameEvent, PublicView } from "../engine/types";

type Bought = Extract<PublicGameEvent, { kind: "shopBought" }>;

/** The result's hold in the middle. In the hand, the card stays until Continuar. */
export const shopHold = (defense: boolean) => 1 + (defense ? 0.3 : 0);

/**
 * When the table clears (`a`), the card comes forward (`m`), starts turning
 * over (`flipAt`, a face-down defense never does) and lands (`z`),
 * the result shows (`e`) and leaves (`q`), and the scene ends.
 */
export function shopSteps(full: boolean, price: number, defense: boolean) {
  const a = (full ? 0.8 : 0) + 0.3;
  const m = a + 0.25;
  const z = m + 1.15;
  const e = z + 0.3 + price * 0.13;
  const q = e + shopHold(defense);
  return { a, m, flipAt: m + 0.1, z, e, q, end: q + 1.1 };
}

/** The purchase's steps, from the view after it. */
export function boughtSteps(event: Bought, view: PublicView) {
  const earned = view.events.find(
    (e) => e.id > event.id && e.kind === "cardEarned" && e.source === "shop",
  );
  return shopSteps(
    event.discardedIndex !== null,
    view.settings.shopPrices[event.option],
    earned?.kind === "cardEarned" && earned.card.faceDown,
  );
}

/** How long the purchase's scene lasts, from the view after it. */
export const boughtSeconds = (event: Bought, view: PublicView): number =>
  boughtSteps(event, view).end;
