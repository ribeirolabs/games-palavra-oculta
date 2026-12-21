import { useEffectEvent, useLayoutEffect, type RefObject } from "react";

/**
 * How far the arc runs past `now` before it waits for the next one: longer than
 * the 250 ms of `useNow`, short enough to stop in a scene that freezes the clock.
 */
const RUN_MS = 400;

/** `now` comes in ticks; between them the element keeps draining on its own. `frame` is its look with `left` ms to go. */
export function useDrain(
  ref: RefObject<Element | null>,
  ms: number,
  paused: boolean,
  frame: (left: number) => Keyframe,
): void {
  const frameAt = useEffectEvent(frame);
  useLayoutEffect(() => {
    if (paused || ms === 0) return;
    const run = Math.min(RUN_MS, ms);
    const drain = ref.current?.animate([frameAt(ms), frameAt(ms - run)], {
      duration: run,
      fill: "forwards",
    });
    return () => drain?.cancel();
  }, [ref, ms, paused]);
}
