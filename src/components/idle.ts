import { useLayoutEffect, useRef } from "react";

import { ease, reducedMotion } from "../animations/motion";
import type { PlayerId } from "../engine/types";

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

/**
 * The hand and the row grow from rest when the turn passes and no scene plays:
 * both change at once then, with nothing to settle them. Each single-screen
 * moment draws the stage anew, so this is called above them.
 */
export function useGrowOnTurn(player: PlayerId | undefined) {
  const last = useRef(player);
  useLayoutEffect(() => {
    const passed = last.current !== undefined && last.current !== player;
    last.current = player;
    if (!passed || player === undefined || reducedMotion()) return;
    // By then, a scene that had nothing to play is gone. Still before the paint.
    queueMicrotask(() => {
      if (!document.querySelector("[data-playing]"))
        document.documentElement.animate(
          { "--idle-turn": [0, 1] },
          { duration: 800, easing: ease.io },
        );
    });
  }, [player]);
}
