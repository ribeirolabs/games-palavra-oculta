import { useLayoutEffect, useRef, useState } from "react";

import type { AnimationProps } from ".";
import { BACKDROP_IN, FLY_UP, HAND_SLIDE } from "./anim-card-play.timing";
import {
  backdropIn,
  ease,
  home,
  leftFrom,
  moveHand,
  partsRoot,
  place,
  placesChange,
  reducedMotion,
  sizeName,
  startFlight,
  timeline,
} from "./motion";

const { out, io } = ease;

/**
 * A played card that opens a pick on the stage flies from its well to the top,
 * while the backdrop fades in and the hand closes the gap. It moves the pick's
 * own parts, which are already in place. Banned Letter and X-Ray play it; a
 * card that needs a target plays nothing.
 */
export default function CardPlayAnimation({
  event,
  view,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  // Frozen at mount, so a later view doesn't start the scene again.
  const [scene] = useState(() => {
    if (event.kind !== "cardPlayed") return null;
    const player = view.players.find((p) => p.id === event.player);
    return {
      index: event.index,
      change: "out" as const,
      held: player?.hand.length ?? 0,
      waiting: player?.waitingDouble ?? null,
    };
  });

  useLayoutEffect(() => {
    const layer = root.current;
    const main = partsRoot(layer);
    const card = main?.querySelector<HTMLElement>('[data-part="pick-card"]');
    if (reducedMotion() || !scene || !layer || !main || !card) {
      onDone();
      return;
    }
    const { index, held, waiting } = scene;
    const { play, after, stop } = timeline();
    // The parts above the veil that can't be picked, on the single screen. All
    // read before the first move, so the styles are computed only once.
    const darkened = [...main.querySelectorAll('[data-part="pick-lit"] *')]
      .map((el) => [el, getComputedStyle(el).filter] as const)
      .filter(([, filter]) => filter !== "none");

    const from = leftFrom(main, layer, index, held, waiting);
    if (from) {
      const rest = home(card, layer);
      play(
        card,
        [
          place(rest, from.x, from.y, from.w / 186),
          { translate: "0 0", scale: 1, rotate: "0deg" },
        ],
        0,
        FLY_UP,
        out,
      );
      if (placesChange(scene)) sizeName(play, card, "fromFour", 0, FLY_UP, out);
    }
    backdropIn(play, main, 0);
    for (const [el, filter] of darkened)
      play(el, [{ filter: "none" }, { filter }], 0, BACKDROP_IN, io);
    moveHand(play, main, layer, scene, 0, HAND_SLIDE);

    const endFlight = startFlight(index);
    after(FLY_UP, onDone);
    return () => {
      stop();
      endFlight();
    };
  }, [scene, onDone]);

  return <div ref={root} className="absolute inset-0" />;
}
