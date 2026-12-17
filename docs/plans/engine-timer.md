# Plan: engine-timer

## Goal

Nobody notices it directly. Every countdown in the game (turn, defense, after-miss, shop) is stored as an end time, so both tabs show the same seconds. It stops while something pauses it and picks up where it left off. When a timer reaches zero it either does nothing (the turn timer, where the host passes the turn) or runs the follow-up it was started with (a shop skip).

## Scope

- [technical.md](../scope/technical.md): Timers ("countdowns are stored as an end time … One timer module handles start, pause, resume and expiry, and the rules decide how much time a player gets and what happens at zero. Remaining time can be stored per player"), Reaction window.
- [rules.md, Turns](../scope/rules.md): "When the turn timer reaches zero, nothing happens by itself: the host passes the turn." and "The turn timer pauses while the host looks at the word, has the game menu open or presses pause. So does every other countdown: the defense countdown, the pause after a miss and the shop timer."
- [screens.md, Card details](../scope/screens.md): "The turn timer and every other countdown pause while the modal is open."
- [cards.md, Second Chance](../scope/cards.md#card-list): after a miss "the game pauses".
- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): 15 s per player, and "Running out of time counts as skipping."
- [later.md, Chess clock](../scope/later.md): leave room only.
- [Roadmap, Timers and pauses](roadmap.md#file-structure-that-keeps-tasks-apart).

## Files owned

From the roadmap: `src/engine/timer.ts`, `src/engine/actions/timerExpired.ts`. Under the "Tests and stories" rule, also `src/engine/timer.test.ts` and `src/engine/actions/timerExpired.test.ts`.

Depends on `scaffold-engine` (same wave): step 2 imports `reduce` from `src/engine/reduce.ts`. Merge order: `scaffold-engine` first. Step 1 can run in parallel; rebase on it before step 2.

## Not included

- No `setPause` action. That is `engine-host-pause` (wave 3), which calls `setPauseReason` from here. The windows (card details, reaction, after-miss) do the same.
- No rule for how long a timer runs or which one starts when. Callers pass `durationMs`: `engine-turn-order` uses the setting or a card's `turnSeconds` (Pressure), `shop-round` uses `config.shopSeconds`. The defense and after-miss lengths wait for G1.
- No `onExpire` for any timer. `shop-round` sets `{ type: 'shopSkip' }`; the after-miss timer gets one only if G1 says so.
- No chess clock. The room for it is that every timer has an `owner` and gets its length from the caller, so a later per-player budget passes the player's remaining time as `durationMs` and reads `timeLeft` back at turn end. Nothing is stored per player now.
- No ticker. `app-ticker` dispatches `timerExpired`.
- No stop helper: a caller ends a timer with `{ ...state, countdown: null }`.

## Steps

### 1. `src/engine/timer.ts` and its tests

All pure, no `Date.now()`: `now` comes from the action.

- `type TimerSlot = 'turnTimer' | 'countdown'` (the two `GameState` fields).
- `const pausedBy: Record<TimerKind, readonly PauseReason[]>`: which reasons stop which timer.
  - `turn`: all six reasons (`manual`, `menu`, `peek`, `cardDetails`, `reaction`, `afterMiss`). Each comes from the scope lines above.
  - `reaction`, `afterMiss`, `shop`: `manual`, `menu`, `peek`, `cardDetails` (rules.md, screens.md). A countdown is never paused by its own window's reason.
- `startTimer(state, slot, { kind, owner, durationMs, onExpire? }, now): GameState`: puts a new timer in the slot, replacing any old one. Its id is `String(state.nextId)`, and `nextId` goes up by one, so an old timer's id becomes stale. It starts running (`endsAt = now + durationMs`, `remainingMs = durationMs`), or paused (`endsAt = null`) if a reason in `pauseReasons` stops its kind.
- `setPauseReason(state, reason, on: boolean, now): GameState`: adds the reason to `pauseReasons` (once) or removes it, then brings both slots in line:
  - A running timer that a reason now stops: `remainingMs = max(0, endsAt - now)`, `endsAt = null`.
  - A paused timer that no reason stops any more: `endsAt = now + remainingMs`.
  - Anything else, and an empty slot, is left as it is.
- `timeLeft(timer, now): number`: `remainingMs` when paused, `max(0, endsAt - now)` when running. For the ticker and the views.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. `src/engine/actions/timerExpired.ts` and its tests

After rebasing on `scaffold-engine`. Default-exports `{ timerExpired } satisfies ActionHandlers`. The handler takes `{ timerId, now, seed }`:

- No slot holds a timer with that id (stale: restarted, cleared or already expired): return the state unchanged.
- The timer is paused, or `now < endsAt`: return the state unchanged. A late tick after a pause must not fire.
- The timer has no `onExpire` (the turn timer, the defense countdown): return the state unchanged. The host acts.
- Otherwise: clear the slot, then return `reduce(cleared, { ...timer.onExpire, now, seed })`. Clearing first makes a second `timerExpired` for the same id stale, so the follow-up runs once, and lets the follow-up start a new timer in the same slot (the next shop player).

Check: the four commands pass.

## State

No type changes. Used as they are in `src/engine/types.ts`: `Timer`, `TimerKind`, `PauseReason`, `GameState.turnTimer`, `countdown`, `pauseReasons`, `nextId`, and the `timerExpired { timerId }` member of `ActionInput`.

New exports from `src/engine/timer.ts`: `TimerSlot`, `startTimer`, `setPauseReason`, `timeLeft`. `pausedBy` stays private.

## Tests

Each test builds a small `GameState` in the test file, with `now` as plain numbers.

`timer.test.ts`:

- A started timer runs from now: empty state, `startTimer(…, 'turnTimer', { kind: 'turn', owner: 'p1', durationMs: 60000 }, 1000)` → `endsAt: 61000`, `remainingMs: 60000`, id `String(nextId)`, `nextId` + 1.
- Restarting replaces the timer with a new id: start twice in `turnTimer` → the second id differs, and only one timer is in the slot.
- A timer started during a pause starts paused: `pauseReasons: ['menu']`, start a turn timer → `endsAt: null`, `remainingMs: 60000`.
- A pause keeps the remaining time: turn timer started at 0 for 60000, `setPauseReason('manual', true, 20000)` → `endsAt: null`, `remainingMs: 40000`.
- Resuming continues from the remaining time: then `setPauseReason('manual', false, 50000)` → `endsAt: 90000`.
- The timer resumes only when no reason is left: pause with `manual` at 10000 and `cardDetails` at 15000, clear `manual` at 20000 → still paused with 50000 left; clear `cardDetails` at 30000 → `endsAt: 80000`.
- Card details during the defense countdown: turn timer paused by `reaction`, open and close card details → the turn timer stays paused until `reaction` is cleared too.
- The defense countdown runs while the turn is paused: turn timer and a `reaction` countdown, add `reaction` → turn timer paused, countdown still running with the same `endsAt`.
- The after-miss countdown runs while the turn is paused: same with `afterMiss`.
- The host's pause, the menu, the peek and card details pause every countdown: for each of `manual`, `menu`, `peek` and `cardDetails`, a running `reaction`, `afterMiss` and `shop` countdown → paused with its remaining time; clearing the reason resumes it.
- Card details during the defense countdown pause the countdown too: `reaction` set, countdown running, add `cardDetails` → countdown paused; clear it → countdown resumes, turn timer still paused by `reaction`.
- A reason is listed once: add `manual` twice → `pauseReasons: ['manual']`, remaining time unchanged by the second call. Removing a reason that isn't there changes nothing.
- Pausing after the end time keeps zero, not a negative: started at 0 for 5000, pause at 7000 → `remainingMs: 0`.
- A pause with no timers only changes the list: both slots `null`, add `peek` → slots still `null`.
- `timeLeft` reads both states: running at `endsAt: 10000`, `now: 4000` → 6000; `now: 12000` → 0; paused with `remainingMs: 3000` → 3000.
- Pressure's length comes from the caller: `startTimer` with `durationMs: config.pressureSeconds * 1000` at 0 → `endsAt: 5000`.

`timerExpired.test.ts` (mocks `../reduce` with `vi.mock`, so the follow-up can be checked without other handlers):

- A stale id changes nothing: `timerId: 'nope'` → same state, `reduce` not called.
- A restarted timer's old id changes nothing: start, restart, expire the first id → same state.
- The turn timer at zero changes nothing: turn timer with no `onExpire`, `now` past `endsAt` → same state, `reduce` not called.
- The defense countdown at zero waits for the host: `reaction` countdown with no `onExpire`, past `endsAt` → same state.
- A timer's `onExpire` is reduced: `shop` countdown with `onExpire: { type: 'shopSkip' }`, `now: 20000`, `seed: 7` → `reduce` called once with `countdown: null` and `{ type: 'shopSkip', now: 20000, seed: 7 }`, and its result is returned. The turn timer slot is untouched.
- The follow-up runs once: the same `timerExpired` twice → `reduce` called once.
- A paused timer doesn't fire: a shop countdown built paused (`endsAt: null`), `now` past its time → same state.
- An early tick doesn't fire: `now` one ms before `endsAt` → same state.

## Risks and questions

- **Import cycle.** `reduce.ts` loads `actions/*.ts`, and `timerExpired.ts` imports `reduce`. This works because `reduce` builds its map lazily and is only called inside the handler, never at load time. A test that imports `timerExpired.ts` directly mocks `../reduce`, as this plan's test does.
- **Events and `lastAction` of the follow-up.** The outer `reduce` sets `lastAction` to `timerExpired`, so Undo is labelled as the timer. The follow-up's events (a `shopSkipped`) stay, because `reduce` clears `events` before the handler runs. Both match `scaffold-engine`'s plan.
- **The turn timer at zero is not an undo step.** The handler returns its input, so `reduce` treats it as refused: no `lastAction`, and storage skips the write.
- **Same clock.** The early-tick guard assumes `app-ticker` and the storage dispatch both use `Date.now()`, so a tick at zero arrives with `now >= endsAt`.
- G1 is not needed here: the timer takes any length and any `onExpire`.
