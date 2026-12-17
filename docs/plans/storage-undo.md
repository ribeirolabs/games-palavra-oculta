# Plan: storage-undo

## Goal

The host can take back the last action, and press again to go further back, across round ends, to the start of the game. Letters, points, cards, streaks and the turn come back as they were, countdowns come back with the time they had left, and nothing animates again. Nobody sees a button yet: `wire-undo` (wave 6) adds it.

## Scope

- [screens.md](../scope/screens.md), Corrections during a game, Undo: "takes the game back to just before the last action, as a whole … The host can press it again to go further back, across round ends, up to the start of the game. Pausing, the game menu, the word peek and card details are not actions, so undo skips them. Countdowns come back with the time they had left."
- [technical.md](../scope/technical.md), Game engine: "the previous states are stored and the last one restored. That history starts empty with each new game."
- [app-animations](app-animations.md), Contract with storage-undo: the restored state has `events: []`, and every other field, `nextId` and `lastAction` included, is restored as it was.
- Roadmap "Storage hook" row and this task's row.

## Files owned

From the roadmap: `src/storage/history.ts`, `src/storage/useGame.ts`, `src/storage/db.ts`. Under the "Tests and stories" rule, also `src/storage/useGame.stories.tsx` (next to `useGame.ts`).

## Not included

- No button, label or shortcut: `wire-undo`.
- No redo.
- No engine change. `reduce` still returns `undo` unchanged; this task catches it before `reduce`.
- No tests: Vitest only runs `src/engine/**` (`vite.config.ts`, not owned), and tests stay engine-only. The story is the check.
- No size limit on the history (see Risks).

## Steps

### 1. The history table and the restore function

- `src/storage/db.ts`: add the table and bump the version.
  - `export interface HistoryEntry { id?: number; state: GameState; at: number }`: `state` is the game just before an action, `at` is that action's `now`, the moment the state stopped being current.
  - The `db` type gains `history: Table<HistoryEntry, number>`.
  - `db.version(2).stores({ game: "", history: "++id" })` replaces the `version(1)` line. Dexie keeps the `game` table and its record.
- `src/storage/history.ts`, pure parts first:
  - `noHistory: ReadonlySet<ActionInput["type"]>` = `setPause`, `openCardDetails`, `closeCardDetails`, `timerExpired`. These add no entry (see Decisions for `timerExpired`).
  - `newGame: ReadonlySet<ActionInput["type"]>` = `createGame`, `playAgain`. These empty the history and add no entry.
  - `restore(entry: HistoryEntry, current: GameState, now: number): GameState`:
    1. Start from `entry.state` with `events: []` and `cardDetails: null`.
    2. Hold each timer in `turnTimer` and `countdown`: `endsAt: null`, `remainingMs: timeLeft(timer, entry.at)` (`timeLeft` from `src/engine/timer.ts`). A timer already paused keeps its `remainingMs`.
    3. `pauseReasons`: the saved state's window reasons (`reaction`, `afterMiss` and anything else that isn't `manual`, `menu`, `peek` or `cardDetails`), plus the current state's `manual`, `menu` and `peek`, plus `cardDetails`.
    4. Return `setPauseReason(held, "cardDetails", false, now)`. Clearing `cardDetails` resumes every timer that no remaining reason stops, from the time it had left, with `endsAt = now + remainingMs`. This reuses the timer module's own rule for which reason stops which timer.
- Check: `pnpm typecheck && pnpm lint`. Opening the existing `Storage/Game record` story still loads the game (the version bump keeps the record).

### 2. Record and undo in `dispatch`

`src/storage/useGame.ts`, keeping its exports and types:

- The transaction covers both tables: `db.transaction("rw", [db.game, db.history], …)`.
- After `reduce`, when the write happens (same condition as today):
  - `newGame` type: `db.history.clear()`.
  - Else, when there was a record and the type isn't in `noHistory`: `db.history.add({ state: current, at: action.now })`.
  - A type in `noHistory` is written as `{ ...next, lastAction: base.lastAction }`, so `lastAction` always names the action the next undo would undo (pausing doesn't change the label).
- `input.type === "undo"` never reaches `reduce`: `dispatch` calls `undo(Date.now())` from `history.ts`, which, in one read-write transaction over both tables, reads the last entry (`db.history.toCollection().last()`) and the record; with either missing it does nothing; otherwise it writes `restore(entry, current, now)` and deletes the entry.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, the lobby still works (lobby actions add entries, `createGame` clears them).

### 3. The story

`src/storage/useGame.stories.tsx`: a second story, `Undo`, next to `Record`. Developer labels, not game text. It shows phase, players, screen mode, `lastAction?.type`, `events.length`, `pauseReasons`, the turn timer's seconds left (redrawn with `useNow` from `src/hooks/useTicker.ts`) and the history count (`useLiveQuery(() => db.history.count())`). Buttons:

- "New game": `openLobby`, two `addPlayer`, then `createGame` (empties the history).
- "Switch mode": `setScreenMode` to the other mode, an action that is merged today and changes the state.
- "Pause" and "Resume": `setPause` with `manual`.
- "End game": `endGame`, crossing into the podium. If `engine-call-letter` has merged by then, also "Call A" (`callLetter`) and use it to cross a real round end.
- "Undo": `dispatch({ type: "undo" })`.
- "Clear": deletes the record and the history.

Check, by hand, with the story open in two tabs:

- "New game", "Switch mode" twice, "Undo": both tabs show the state after the first switch, with `lastAction` `setScreenMode` and `events.length` 0. History went from 2 to 1.
- "Switch mode", "Pause", "Undo": the switch is undone, the game stays paused, and `lastAction` still names the action before the switch.
- Wait 10 s after "Switch mode", then "Undo": the turn timer shows about the seconds it had at the switch, and counts down.
- "End game", "Undo": the turn is back, with its timer.
- "Undo" until the history is 0: the state is the one right after `createGame`, and one more "Undo" changes nothing.
- "New game" again: the history is 0.
- All four commands pass.

## State

No engine change. App-side:

- `HistoryEntry` and `db.history` (`src/storage/db.ts`, version 2).
- `restore`, `undo`, `noHistory` and `newGame` (`src/storage/history.ts`).
- Contract for `wire-undo`: `view.lastActionType` names what undo would undo. There is nothing to undo when it is `null`, `createGame` or `playAgain`.

## Stories

- `Storage/Game record` → `Record` (unchanged) and `Undo`: no history, two actions then undo, undo after a pause, a restored countdown, undo across the podium, history cleared by a new game, undo with nothing left.

## Risks and questions

- **History size.** One full `GameState` per action, never trimmed within a game. A long evening is a few thousand entries of a few KB each, well within IndexedDB. `ponytail:` no cap; trim the oldest entries if it ever shows up in DevTools as slow.
- **`lastAction` rewritten by storage.** For the four `noHistory` types, storage keeps the previous `lastAction` instead of the one `reduce` set. The engine never reads `lastAction`, and the view only shows its type. The `types.ts` comment ("Set by `reduce` on every action except `undo`") becomes slightly inaccurate; a later type task can reword it.
- **`createGame`'s comment** says "one undo goes back to the lobby". The scope and this row say the history starts empty with each new game, so undo stops at the state right after `createGame`. The comment is in `A/createGame.ts`, not owned; flag for a later cleanup.
- **Two host tabs** pressing undo at once: each undo is one transaction, so they run one after the other and take two steps back, as two presses would.

## Decisions for the owner

- Assumed: a shop timeout (`timerExpired`) adds no history entry, so undo after it goes back past the timeout to the action before. Why: the restored shop timer would have 0 s left and expire again at once, so undoing only the timeout would loop forever.
- Assumed: undo keeps the host's current pause, menu and peek as they are, and closes any open card details. Why: pausing isn't an action, so undo shouldn't switch it off; an open card may not exist in the restored hand.
- Assumed: Jogar de novo (`playAgain`) also empties the history, like creating a game. Why: technical.md says the history starts empty with each new game, and play again starts one.
- Assumed: actions in the lobby add history entries that `createGame` then clears, and the lobby has no undo. Why: no screen offers undo in the lobby, and this keeps the rule to "every accepted action except the four".
