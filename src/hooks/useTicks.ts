import { useEffect, useEffectEvent } from "react";

import { tickSeconds } from "../engine/config";
import type { PublicTimer, PublicView } from "../engine/types";
import { ticksFor } from "../sounds/cues";
import { playSounds } from "../sounds/player";

/** Plans the ticks and the buzzer each time the countdown starts, stops or changes, and stops the old ones. */
function useTimerTicks(
  timer: PublicTimer | null,
  seconds: number,
  play: typeof playSounds,
): void {
  const plan = useEffectEvent(() => {
    const ticks = ticksFor(timer, seconds, Date.now());
    return ticks.length > 0 ? play(ticks) : undefined;
  });
  useEffect(
    () => plan(),
    [timer?.id, timer?.endsAt, timer?.heldUntil, seconds],
  );
}

/**
 * Ticks over the last seconds of any countdown, for as long as the host chose,
 * and buzzes when it reaches zero.
 * Only the host's window calls it, never the TV.
 */
export function useTicks(
  view: Pick<PublicView, "turnTimer" | "countdown" | "settings">,
  /** Returns what stops the ticks still to come. Only stories pass one. */
  play: typeof playSounds = playSounds,
): void {
  const seconds = tickSeconds(view.settings);
  useTimerTicks(view.turnTimer, seconds, play);
  useTimerTicks(view.countdown, seconds, play);
}
