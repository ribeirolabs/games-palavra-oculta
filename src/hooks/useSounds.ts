import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

import { reducedMotion } from "../animations/motion";
import type { PublicView } from "../engine/types";
import { soundsFor } from "../sounds/cues";
import { playSounds, prepareOnGesture } from "../sounds/player";

/**
 * Plays the last action's sounds in time with its scenes, by `AnimationQueue`'s
 * rule: events seen on mount are silent, and an empty list (after an undo)
 * resets the ids seen. Only the host's window calls it, never the TV.
 */
export function useSounds(
  view: PublicView,
  /** Returns what stops the sounds still to come. Only stories pass one. */
  play: typeof playSounds = playSounds,
) {
  useEffect(prepareOnGesture, []);

  const highest = Math.max(0, ...view.events.map((event) => event.id));
  const seen = useRef(highest);
  const playNew = useEffectEvent(() => {
    // All the new ones: a letter can come before the card or round end it brings.
    const cues = view.events
      .filter((event) => event.id > seen.current)
      .flatMap((event) => soundsFor(event, view, reducedMotion()));
    seen.current = highest;
    return cues.length > 0 ? play(cues) : undefined;
  });

  // A layout effect, as the scenes use, so both start together.
  useLayoutEffect(() => playNew(), [highest]);
}
