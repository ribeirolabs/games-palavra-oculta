import { reduce } from "../reduce";
import type { TimerSlot } from "../timer";
import type { ActionHandlers } from "../types";

const slots: readonly TimerSlot[] = ["turnTimer", "countdown"];

// technical.md: at zero a timer runs the follow-up it was started with, or
// nothing (the turn timer: the host passes the turn).
const handlers = {
  timerExpired: (state, { timerId, now, seed }) => {
    const slot = slots.find((s) => state[s]?.id === timerId);
    const timer = slot && state[slot];
    // Stale, paused, early or no follow-up: the host acts, or a later tick does.
    if (!timer || timer.endsAt === null || now < timer.endsAt) return state;
    if (!timer.onExpire) return state;
    // Clearing first makes a second tick stale and lets the follow-up start a
    // new timer in the same slot.
    return reduce({ ...state, [slot]: null }, { ...timer.onExpire, now, seed });
  },
} satisfies ActionHandlers;

export default handlers;
