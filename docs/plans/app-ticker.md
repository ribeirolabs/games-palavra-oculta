# Plan: app-ticker

## Goal

When a countdown reaches zero, the game moves on by itself where the rules say so: a shop turn that runs out counts as a skip. Only the tab the host works in sends that, once; the TV only watches.

## Scope

- [technical.md](../scope/technical.md), "Timers": "countdowns are stored as an end time, so both tabs show the same remaining time … the rules decide … what happens at zero."
- [rules.md](../scope/rules.md), "Turns": at zero the turn timer does nothing by itself; the host passes the turn.
- [Roadmap](roadmap.md), "Timers and pauses" row: "`timerExpired { timerId }` ignores stale ids and reduces the timer's `onExpire` … Only the single-screen or admin tab runs the ticker (`app-ticker`). The TV tab never writes the game record."

## Files owned

From the roadmap: `src/hooks/useTicker.ts`. Under the "Tests and stories" rule, also `src/hooks/useTicker.stories.tsx`.

## Not included

- No display of the remaining time: `ui-turn-timer` and `ui-countdown-ring` draw it. The hook file only gives them `useNow()` to refresh with (step 1).
- No calls from screens: `screen-single` and `screen-admin` call `useTicker(view, dispatch)`. `screen-tv` doesn't.
- No decision about what happens at zero: `timerExpired` (engine-timer) already does that.
- No engine change and no test: only the engine has tests. The story is the check.

## Steps

### 1. The hook

`src/hooks/useTicker.ts`:

- `export function useTicker(timers: { turnTimer: PublicTimer | null; countdown: PublicTimer | null }, dispatch: Dispatch): void`. A `HostView` fits as is, and the hook never needs `onExpire` (hidden in `PublicTimer`).
- An inner `useExpiry(timer, dispatch)`, called once for each slot:
  - `useEffect` with deps `[timer?.id, timer?.endsAt]`. `dispatch` goes through `useEffectEvent` (as `useShortcuts` does), so a new `dispatch` identity never re-runs the effect.
  - A paused timer (`endsAt === null`) or no timer: nothing.
  - Otherwise a `setTimeout` for `endsAt - Date.now()` (0 when already past). When it fires, if `Date.now() < endsAt` (a browser firing a few ms early) it schedules again for the rest; otherwise it dispatches `{ type: "timerExpired", timerId: timer.id }` once.
  - The cleanup clears the timeout, so a pause, a new timer or an unmount cancels it.
- One dispatch per `(id, endsAt)`: a paused and resumed timer gets a new `endsAt` and can fire again, which covers a pause landing at the very moment of zero. A turn timer left at zero keeps its `endsAt`, so it isn't sent again.
- Also `export function useNow(intervalMs = 250): number`: `useState(Date.now)` plus a `setInterval` in `useEffect` (deps `[intervalMs]`) that sets `Date.now()`, cleared on unmount. Screens pass its value as `now` to `ui-turn-timer` and `ui-countdown-ring`, so the numbers move while the engine state stays still.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The story

`src/hooks/useTicker.stories.tsx`, title `Hooks/useTicker`, one story `Countdown`:

- Holds one `PublicTimer` (`kind: "shop"`, 3 s) in `useState` in the `countdown` slot, and calls `useTicker({ turnTimer: null, countdown: timer }, dispatch)`, where `dispatch` appends the action and the time to a log on screen.
- Shows the seconds left, from `useNow(100)`, and the log.
- Buttons (developer labels): "Start" (new id, `endsAt = Date.now() + 3000`), "Pause" (`endsAt: null`, `remainingMs` kept), "Resume" (`endsAt = Date.now() + remainingMs`).
- Theme tokens only for styling.
- Check, by hand: "Start", wait 10 s: exactly one `timerExpired` line, at about 3 s. "Start", "Pause" at 1 s, wait 5 s: no line. "Resume": one line about 2 s later. "Start" twice quickly: one line, for the second id. All four commands pass.

## Stories

- `Hooks/useTicker` → `Countdown`: one dispatch at zero, none while paused, one after resuming, none for a replaced timer.

## Risks and questions

- **Hidden tabs.** Browsers slow timers in background tabs (to once a minute after five minutes in Chrome). The admin and single screen are the host's visible window, so this holds. A hidden admin tab would expire the shop late.
- **Two host tabs** both send `timerExpired`. The second finds the slot cleared or the id stale and changes nothing, and `storage-game-record` skips the write.
- **A reload sends again** for a timer already at zero. For the turn timer that is a no-op; a timer with `onExpire` was already cleared by the first one.

## Decisions for the owner

- Assumed: the ticker sends `timerExpired` for every timer that reaches zero, including the turn timer, which has no `onExpire` and so changes nothing. Why: the views hide `onExpire`, and a no-op action costs nothing (no write). (confirmed by product-manager)
