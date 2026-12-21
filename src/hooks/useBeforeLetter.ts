import { useLayoutEffect, useState } from "react";

import { reducedMotion } from "../animations/motion";
import {
  guessWait,
  showingEvent,
  showTime,
} from "../animations/turn-slide.timing";
import type { PublicView } from "../engine/types";

/** What a hold is for: the event, or the new turn after a wrong word guess, which often has none. */
function holdKey(
  view: PublicView,
  last?: { view: PublicView; key: string | null },
): string | null {
  const event = showingEvent(view);
  if (event) return `event ${event.id}`;
  const turn = `turn ${view.turnTimer?.id}`;
  return last && (last.key === turn || guessWait(last.view, view) > 0)
    ? turn
    : null;
}

/**
 * The view from before a called letter, until its scene shows the result; null
 * the rest of the time. Despite the name, a Double or bet that ends outside a letter
 * (a word guess or an unused turn) holds it too, until its card has gone, and a
 * wrong word guess until the plate leaves. Like `useRevealing`, what is seen on
 * mount is done, and nothing to hold for (after an undo) forgets the last one.
 */
export function useBeforeLetter<V extends PublicView>(view: V): V | null {
  const [last, setLast] = useState<{
    view: V;
    key: string | null;
    before: V | null;
  }>(() => ({ view, key: holdKey(view), before: null }));
  if (last.view !== view) {
    const key = holdKey(view, last);
    // A later change with the same key (the clock) keeps the view from before it.
    setLast({ view, key, before: key === last.key ? last.before : last.view });
  }
  const { key, before } = last;
  const seconds = (before && showTime(before, view)) ?? 0;
  const [done, setDone] = useState(key);
  if (key === null && done !== null) setDone(null);
  const holds = key !== null && key !== done;

  // A layout effect, as the scene uses, so both timers start together.
  useLayoutEffect(() => {
    if (!holds) return;
    const timer = setTimeout(() => setDone(key), seconds * 1000);
    return () => clearTimeout(timer);
  }, [holds, key, seconds]);

  return holds && !reducedMotion() ? before : null;
}
