import type { HostView } from "../../engine/types";

/**
 * A single-fallbacks layer covers the stage: the moments under it go inert
 * and drop their shortcuts. Kept in step with that plan's layer table.
 */
export function isCovered(view: HostView): boolean {
  return (
    view.cardDetails !== null ||
    view.pendingCards.length > 0 ||
    view.lastPlaceCards !== null ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek")
  );
}
