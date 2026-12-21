import { useLayoutEffect, useState } from "react";

import { discardSteps } from "../animations/anim-discard.timing";
import { reducedMotion } from "../animations/motion";
import type { PublicView } from "../engine/types";

/** How long the results stay, if a full-hand choice just let the game go on from them. */
function holdSeconds(before: PublicView, after: PublicView): number {
  if (before.phase.kind !== "roundEnd" || after.phase.kind === "roundEnd")
    return 0;
  const made = after.events.find((e) => e.kind === "incomingCardResolved");
  return made && !reducedMotion()
    ? discardSteps(made.discard, true).settled
    : 0;
}

/**
 * The view to draw under the scenes. After the full-hand choice at a round end
 * it is the results, without the choice, until anim-discard's cards are in
 * place: only then the next word or the shop shows. Only the picture waits, and
 * any other change ends the hold.
 */
export function useHeldRoundEnd<V extends PublicView>(view: V): V {
  const [{ last, held, seconds }, setState] = useState<{
    last: V;
    held: V | null;
    seconds: number;
  }>({ last: view, held: null, seconds: 0 });
  // Compared while rendering, so the next round never shows first.
  if (last !== view) {
    const same = held !== null && JSON.stringify(last) === JSON.stringify(view);
    const wait = holdSeconds(last, view);
    setState({
      last: view,
      held: same ? held : wait > 0 ? { ...last, pendingCards: [] } : null,
      seconds: same ? seconds : wait,
    });
  }

  // A layout effect, as the scene uses, so both start together.
  useLayoutEffect(() => {
    if (!held) return;
    const timer = setTimeout(
      () => setState((state) => ({ ...state, held: null })),
      seconds * 1000,
    );
    return () => clearTimeout(timer);
  }, [held, seconds]);

  return held ?? view;
}
