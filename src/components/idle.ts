import { useEffect, useMemo, useState } from "react";

import { reducedMotion } from "../animations/motion";
import {
  endsAt,
  landsAt,
  moves,
  nextSlide,
  release,
  type TurnSlide,
} from "../animations/turn-slide.timing";
import type { PublicGameEvent, PublicView } from "../engine/types";
import { timelineNow } from "./marks";

// What moves at rest is in `src/theme/idle.css`. Here is what CSS can't do.

/** How far apart the loops of things side by side are, in seconds. */
export const HAND_APART = 0.9;
export const MINI_APART = 0.9;
export const PLAYERS_APART = 1.3;
export const TILES_APART = 0.45;

/**
 * A ref for an element with an idle loop: every loop counts from the page's
 * start, so a scene's copy, or a stage drawn anew, is at its original's pose.
 */
export function inStep(el: Element | null) {
  for (const loop of el?.getAnimations() ?? [])
    if (loop instanceof CSSAnimation) loop.startTime = 0;
}

/** A view from `useTurnSlide`: the plate's motion, and whether the row and hand rest for it. */
export type Slid<V> = V & { slide?: TurnSlide; sliding?: boolean };

/**
 * `view` with the plate's motion on it, until it has dipped. A held slide
 * starts once the scenes are idle on `view` (`idle`, from `Animations`'
 * `onIdle`). `sliding` from the slide's creation until it lands, never for a
 * refill: the row and the hand rest meanwhile, and grow back once it lands.
 * Like `useMarkExits`, it compares the views while rendering.
 */
export function useTurnSlide<V extends PublicView>(
  view: V,
  idle: PublicGameEvent[] | null,
): Slid<V> {
  const [state, setState] = useState<{ last: V; slide: TurnSlide | null }>({
    last: view,
    slide: null,
  });
  const [tick, setTick] = useState(0);
  const now = timelineNow();
  let { slide } = state;
  if (state.last !== view)
    slide = nextSlide(
      slide,
      state.last,
      view,
      now,
      // The timers' clock: the timeline counts from the page's start.
      performance.timeOrigin + now,
      reducedMotion(),
    );
  slide = release(slide, view, idle, now);
  if (state.last !== view || slide !== state.slide)
    setState({ last: view, slide });

  const ends = slide && endsAt(slide);
  const shown = slide && (ends === null || now < ends) ? slide : null;
  const lands = shown && moves(shown) ? landsAt(shown) : null;
  const sliding = !!shown && moves(shown) && (lands === null || now < lands);
  const next = sliding ? lands : shown ? ends : null;
  useEffect(() => {
    if (next === null) return;
    const timer = setTimeout(
      () => setTick((t) => t + 1),
      next - timelineNow() + 1,
    );
    return () => clearTimeout(timer);
    // Again after each tick: a timer can fire a little early.
  }, [next, tick]);

  return useMemo(
    () => (shown ? { ...view, slide: shown, sliding } : view),
    [view, shown, sliding],
  );
}
