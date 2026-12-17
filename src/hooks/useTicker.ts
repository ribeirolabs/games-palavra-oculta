import { useEffect, useEffectEvent, useState } from "react";
import type { PublicTimer } from "../engine/types";
import type { Dispatch } from "../storage/useGame";

/** Sends `timerExpired` once per `(id, endsAt)`, unless paused, replaced or unmounted first. */
function useExpiry(timer: PublicTimer | null, dispatch: Dispatch): void {
  const id = timer?.id;
  const endsAt = timer?.endsAt ?? null;

  const expire = useEffectEvent((timerId: string) =>
    dispatch({ type: "timerExpired", timerId }),
  );

  useEffect(() => {
    if (id === undefined || endsAt === null) return;
    let handle: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const left = endsAt - Date.now();
      // Browsers can fire a few ms early: wait for the rest.
      if (left > 0) handle = setTimeout(schedule, left);
      else expire(id);
    };
    handle = setTimeout(schedule, Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(handle);
  }, [id, endsAt]);
}

/**
 * Sends `timerExpired` when a running timer reaches zero.
 * Only the host's tab (single screen or admin) calls it; the TV never does.
 */
export function useTicker(
  timers: { turnTimer: PublicTimer | null; countdown: PublicTimer | null },
  dispatch: Dispatch,
): void {
  useExpiry(timers.turnTimer, dispatch);
  useExpiry(timers.countdown, dispatch);
}

/** The current time, refreshed every `intervalMs`, for drawing remaining time. */
export function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const handle = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(handle);
  }, [intervalMs]);
  return now;
}
