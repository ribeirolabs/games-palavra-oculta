import { useLayoutEffect, useState } from "react";

import { FINISH, FINISH_UNTIL } from "../animations/anim-attack-open.timing";
import { cardFlight } from "../animations/motion";
import type { PublicView } from "../engine/types";

/** A target picked while the attack board was still closing over the stage. */
const pickedEarly = (before: PublicView, after: PublicView) =>
  before.phase.kind === "choosingTarget" &&
  after.lastActionType === "chooseTarget" &&
  // An undone play can bring back an older `chooseTarget`, but no event.
  (after.phase.kind === "reaction" || after.events.length > 0) &&
  (cardFlight()?.elapsed ?? Infinity) < FINISH_UNTIL;

/**
 * The view to draw. After an early pick it is the target list for FINISH more
 * seconds, while the opening `finishing` takes its parts to their places. Only
 * the picture waits: clocks keep the real view. Any other change ends the hold.
 */
export function useOpeningFinish<V extends PublicView>(
  view: V,
): { view: V; finishing: boolean } {
  const [{ last, held }, setState] = useState<{ last: V; held: V | null }>({
    last: view,
    held: null,
  });
  // Compared while rendering, so the new view never shows first.
  if (last !== view) {
    const same = held !== null && JSON.stringify(last) === JSON.stringify(view);
    setState({
      last: view,
      held: same ? held : !held && pickedEarly(last, view) ? last : null,
    });
  }

  // A layout effect, as the scene uses, so both start together.
  useLayoutEffect(() => {
    if (!held) return;
    const timer = setTimeout(
      () => setState((state) => ({ ...state, held: null })),
      FINISH * 1000,
    );
    return () => clearTimeout(timer);
  }, [held]);

  return { view: held ?? view, finishing: held !== null };
}
