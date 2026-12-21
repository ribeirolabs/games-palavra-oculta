import { useLayoutEffect, useState } from "react";

import {
  RIGHT_SHOWS_AT,
  WRONG_SHOWS_AT,
} from "../animations/anim-letter.timing";
import { DROP, endedSeconds } from "../animations/anim-played-card.timing";
import { reducedMotion } from "../animations/motion";
import type { PublicGameEvent, PublicView } from "../engine/types";

/** When the event's scene shows its result: a lost Double drops first. */
function showsAt(
  event: PublicGameEvent,
  events: PublicGameEvent[],
  doubleLost: boolean,
) {
  switch (event.kind) {
    case "letterRevealed":
      return RIGHT_SHOWS_AT;
    case "letterMissed":
      return WRONG_SHOWS_AT + (doubleLost ? DROP : 0);
    case "allOrNothingEnded":
    case "doubleEnded":
      return endedSeconds(event, events);
    default:
      return null;
  }
}

/**
 * The view from before a called letter, until its scene shows the result; null
 * the rest of the time. Despite the name, a Double or bet that ends outside a letter
 * (a word guess or an unused turn) holds it too, until its card has gone. Like
 * `useRevealing`, an event seen on mount is done, and an empty event list
 * (after an undo) resets the ids seen.
 */
export function useBeforeLetter<V extends PublicView>(view: V): V | null {
  const event = view.events.find(
    (e) => showsAt(e, view.events, false) !== null,
  );
  const id = event?.id ?? 0;
  const [views, setViews] = useState<{ view: V; id: number; before: V | null }>(
    { view, id, before: null },
  );
  // A later change with the same event (the clock) keeps the view from before it.
  if (views.view !== view)
    setViews({ view, id, before: views.id === id ? views.before : views.view });
  const hasDouble = (v: V | null) => !!v?.players.some((p) => p.waitingDouble);
  // Second Chance can keep the turn, and the Double with it.
  const doubleLost = hasDouble(views.before) && !hasDouble(view);
  const seconds = (event && showsAt(event, view.events, doubleLost)) ?? 0;
  const [seen, setSeen] = useState(id);
  if (view.events.length === 0 && seen !== 0) setSeen(0);

  // A layout effect, as the scene uses, so both timers start together.
  useLayoutEffect(() => {
    if (id <= seen) return;
    const timer = setTimeout(() => setSeen(id), seconds * 1000);
    return () => clearTimeout(timer);
  }, [id, seen, seconds]);

  return id > seen && !reducedMotion() ? views.before : null;
}
