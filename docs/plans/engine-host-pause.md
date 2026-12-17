# Plan: engine-host-pause

## Goal

When the host presses pause, opens the game menu or opens "see the word", the turn timer and any running countdown (defense, pause after a miss, shop) stop where they are, on every tab. When the host resumes or closes it, they continue from the same time, unless something else still holds them.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): "The turn timer pauses while the host looks at the word, has the game menu open or presses pause. So does every other countdown: the defense countdown, the pause after a miss and the shop timer."
- [screens.md, Screens](../scope/screens.md#screens): "Seeing the word: it is in the game menu, behind a warning screen, and shows only while the host holds the button."
- [Roadmap, Timers and pauses](roadmap.md#file-structure-that-keeps-tasks-apart): "the set of pause reasons (each window adds and removes its own)".

## Files owned

From the roadmap: `src/engine/actions/setPause.ts`. Under the "Tests and stories" rule, also `src/engine/actions/setPause.test.ts`.

## Not included

- No pause logic. `setPauseReason` in `src/engine/timer.ts` (merged) already stops and resumes both timer slots by reason; this task only exposes it to the host.
- The `cardDetails`, `reaction` and `afterMiss` reasons. Their windows set and clear them (`engine-card-details`, `engine-reaction-window`, `engine-after-miss-window`), so the host can't clear one by mistake.
- A reason for the full-hand choice ("every countdown pauses until it is made"). `PauseReason` has none: a type task before `wire-incoming-card`.
- Showing the word. The single screen's view shows it while `peek` is set (`engine-public-view`), and holding the button is local state (`wire-peek-word`).
- Buttons and shortcuts: `screen-single`, `screen-admin`, `wire-admin-shortcuts`, `wire-game-menu`, `wire-peek-word`.

## Steps

### 1. The `setPause` handler

In `src/engine/actions/setPause.ts`, default-export `{ setPause } satisfies ActionHandlers`. The handler takes `{ reason, paused, now }`:

- `reason` is not `manual`, `menu` or `peek`: return the state unchanged. The list is a local `const hostReasons: readonly PauseReason[]`.
- Otherwise return `setPauseReason(state, reason, paused, now)`. When nothing changes (setting a reason already set, clearing one that isn't), `setPauseReason` returns its input, so `reduce` treats it as refused: no `lastAction`, no write.
- No phase check: it works in any phase. With no timer running (round end, the lobby) it only records the reason, so a menu opened at round end still has a reason, and a timer started while the reason is set starts paused (`startTimer`).

Write `src/engine/actions/setPause.test.ts`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: let the host pause the game`.

## State

No type changes. Uses `ActionInput` `{ type: 'setPause'; reason: PauseReason; paused: boolean }`, `GameState.pauseReasons`, `turnTimer`, `countdown`, and `setPauseReason` from `src/engine/timer.ts`.

## Tests

In `src/engine/actions/setPause.test.ts`, each named after its rule. States come from `makeState` (`src/fixtures/index.ts`), with timers built by `startTimer` at `now: 0`. Actions carry `seed: 0`.

- The host's pause stops the turn timer: turn timer of 60000, `setPause manual true` at 20000 → `endsAt: null`, `remainingMs: 40000`, `pauseReasons: ['manual']`.
- Resuming continues from the same time: then `setPause manual false` at 50000 → `endsAt: 90000`, no reasons.
- Each host reason pauses every countdown: for each of `manual`, `menu` and `peek`, and each running countdown kind (`reaction`, `afterMiss`, `shop`) with a turn timer → both paused with their remaining time; clearing the reason resumes both.
- The defense countdown pauses while the turn is already paused by it: `reaction` reason set (turn timer paused) and a `reaction` countdown running, `setPause menu true` → countdown paused; clearing `menu` → countdown resumes, turn timer still paused by `reaction`.
- A timer resumes only when no host reason is left: `manual` then `menu` set, clear `manual` → still paused; clear `menu` → running.
- Pausing twice changes nothing: `manual` already set, `setPause manual true` → the same object.
- Resuming when not paused changes nothing: no reasons, `setPause peek false` → the same object.
- Only the host's reasons: `setPause` with `cardDetails`, `reaction` or `afterMiss` (set or clear) → the same object.
- A pause with no timer only records the reason: phase `roundEnd`, both slots `null`, `setPause menu true` → `pauseReasons: ['menu']`, slots still `null`.

Through `reduceWith` with this file's map:

- A pause is recorded as the last action: accepted `setPause` → `lastAction.type` is `setPause`. A refused one leaves `lastAction` as it was.

## Stories

None. This task has no component.

## Risks and questions

- **Undo and pauses.** Each accepted `setPause` is an action: it sets `lastAction` and, with `storage-undo`, adds a history entry. Pressing pause after a wrong letter makes Undo undo the pause first. `wire-undo` (blocked by Q1) decides whether Undo skips pauses.
- **A reason left set.** If a screen sets `menu` or `peek` and never clears it (a tab closed mid-menu, a mode switch during the peek), every timer stays paused until the host opens and closes it again. The screens own clearing; `engine-mode-switch`'s plan already flags `peek`.

## Decisions for the owner

- The host's action can set or clear only `manual`, `menu` and `peek`, in any phase and either screen mode. Why: the roadmap row names those three; the other reasons belong to their windows, and with no timer running a reason is harmless. (confirmed by product-manager)
- Pausing and resuming are ordinary actions for Undo (they set `lastAction`). Why: `reduce` treats every accepted action the same, and Q1 (how Undo behaves) is still open; `wire-undo` can skip them. (confirmed by product-manager)
