import { useLayoutEffect, useMemo, useState } from "react";

import { hideUnrevealed, revealTimes } from "../engine/defenseReveal";
import type { PublicView } from "../engine/types";

/**
 * The view with an attacked player's defenses face down until their turn, and
 * the countdown's hold dropped as it ends. Every screen draws from it, so a
 * hidden card's name is never in the page. It changes only at those times.
 */
export function useDefenseReveal<V extends PublicView>(live: V): V {
  const [now, setNow] = useState(Date.now);

  const { phase, countdown } = live;
  const end = phase.kind === "reaction" ? countdown?.heldUntil : undefined;
  const next =
    end === undefined
      ? undefined
      : [
          ...revealTimes(phase, countdown).map(({ showsAt }) => showsAt),
          end,
        ].find((at) => at > now);

  // A layout effect, as the scene uses, so both start together.
  useLayoutEffect(() => {
    if (next === undefined) return;
    const timer = setTimeout(
      // Browsers can fire a few ms early.
      () => setNow(Math.max(next, Date.now())),
      next - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [next]);

  return useMemo(() => hideUnrevealed(live, now), [live, now]);
}
