import type {
  ActionInput,
  GameState,
  PauseReason,
  PlayerId,
  Timer,
  TimerKind,
} from "./types";

// Countdowns are end times, so every tab shows the same seconds. `now` always
// comes from the action.

/** The two `GameState` fields that hold a timer. */
export type TimerSlot = "turnTimer" | "countdown";

// cards.md, Hand rules: every countdown pauses while a full-hand choice waits.
const stopAll = [
  "manual",
  "menu",
  "peek",
  "cardDetails",
  "incomingCard",
] as const;

/** Which reasons stop which timer. A countdown never stops for its own window. */
const pausedBy: Record<TimerKind, readonly PauseReason[]> = {
  turn: [...stopAll, "reaction", "afterMiss"],
  reaction: stopAll,
  afterMiss: stopAll,
  shop: stopAll,
};

const slots: readonly TimerSlot[] = ["turnTimer", "countdown"];

function isStopped(kind: TimerKind, reasons: readonly PauseReason[]): boolean {
  return pausedBy[kind].some((reason) => reasons.includes(reason));
}

export function timeLeft(timer: Timer, now: number): number {
  return timer.endsAt === null
    ? timer.remainingMs
    : Math.min(
        timer.durationMs,
        Math.max(0, timer.endsAt - Math.max(now, timer.heldUntil ?? now)),
      );
}

/** Stopped by a pause reason, or held while a streak card's or a full-hand choice's scene plays. */
export function isPaused(
  timer: Pick<Timer, "endsAt" | "heldUntil">,
  now: number,
): boolean {
  return timer.endsAt === null || now < (timer.heldUntil ?? now);
}

/** Holds a running turn timer for `ms`; then it counts on by itself. */
export function holdTurnTimer(
  state: GameState,
  ms: number,
  now: number,
): GameState {
  const timer = state.turnTimer;
  if (!timer || timer.endsAt === null || ms === 0) return state;
  return {
    ...state,
    turnTimer: { ...timer, endsAt: timer.endsAt + ms, heldUntil: now + ms },
  };
}

/** Ends a hold early: the next action cuts the scene it waits for. */
export function releaseTurnTimer(state: GameState, now: number): GameState {
  const timer = state.turnTimer;
  if (!timer || timer.endsAt === null || !isPaused(timer, now)) return state;
  return {
    ...state,
    turnTimer: {
      ...timer,
      endsAt: now + timeLeft(timer, now),
      heldUntil: undefined,
    },
  };
}

/** Gives time back to the turn timer, running or paused, up to its full length. */
export function addTurnTime(
  state: GameState,
  ms: number,
  now: number,
): GameState {
  const timer = state.turnTimer;
  if (!timer) return state;
  const left = Math.min(timer.durationMs, timeLeft(timer, now) + ms);
  return {
    ...state,
    turnTimer: {
      ...timer,
      endsAt: timer.endsAt === null ? null : now + left,
      remainingMs: left,
    },
  };
}

/**
 * Cuts the turn timer, running or paused, to `ms` long with at most `ms` left
 * (Pressure). Running, with all of `ms` left, it starts counting after
 * `waitMs`; `timeLeft` shows `ms` until then, and a pause or a letter drops
 * the wait. The new id makes the screens redraw the bar.
 */
export function capTurnTime(
  state: GameState,
  ms: number,
  waitMs: number,
  now: number,
): GameState {
  const timer = state.turnTimer;
  if (!timer) return state;
  const before = timeLeft(timer, now);
  const left = Math.min(ms, before);
  const wait = before < ms ? 0 : waitMs;
  return {
    ...state,
    turnTimer: {
      ...timer,
      id: String(state.nextId),
      durationMs: Math.min(timer.durationMs, ms),
      endsAt: timer.endsAt === null ? null : now + wait + left,
      remainingMs: left,
    },
    nextId: state.nextId + 1,
  };
}

/** Replaces any timer in the slot; the new id makes the old one stale. */
export function startTimer(
  state: GameState,
  slot: TimerSlot,
  options: {
    kind: TimerKind;
    owner: PlayerId | null;
    durationMs: number;
    onExpire?: ActionInput;
  },
  now: number,
): GameState {
  const timer: Timer = {
    id: String(state.nextId),
    ...options,
    endsAt: isStopped(options.kind, state.pauseReasons)
      ? null
      : now + options.durationMs,
    remainingMs: options.durationMs,
  };
  return { ...state, [slot]: timer, nextId: state.nextId + 1 };
}

/** Adds or removes a pause reason, then pauses or resumes both slots to match. */
export function setPauseReason(
  state: GameState,
  reason: PauseReason,
  on: boolean,
  now: number,
): GameState {
  const has = state.pauseReasons.includes(reason);
  if (has === on) return state;
  const pauseReasons = on
    ? [...state.pauseReasons, reason]
    : state.pauseReasons.filter((r) => r !== reason);

  const next: GameState = { ...state, pauseReasons };
  for (const slot of slots) {
    const timer = state[slot];
    if (!timer) continue;
    const stopped = isStopped(timer.kind, pauseReasons);
    if (stopped && timer.endsAt !== null) {
      next[slot] = {
        ...timer,
        endsAt: null,
        remainingMs: timeLeft(timer, now),
      };
    } else if (!stopped && timer.endsAt === null) {
      next[slot] = {
        ...timer,
        endsAt: now + timer.remainingMs,
        heldUntil: undefined,
      };
    }
  }
  return next;
}
