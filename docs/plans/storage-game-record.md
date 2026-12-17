# Plan: storage-game-record

## Goal

The game lives in the browser and survives a reload: pressing Jogar on the startup screen opens the lobby, and the lobby is still there after F5. Every tab of the same browser sees the same game, so an action in the admin tab shows on the TV tab at once.

## Scope

- [technical.md](../scope/technical.md), "Storage and sync": "Dexie stores the whole game as one record in IndexedDB. Its `useLiveQuery` hook updates each tab when the record changes, with no server." Also "Game engine" (pure functions) and "Same browser".
- [AGENTS.md](../../AGENTS.md): no `Date.now()` or `Math.random()` inside the engine: "time and randomness come in as arguments". This file is where they come in.
- [Roadmap](roadmap.md), "Storage hook" row and this task's row: "`dispatch` reads, reduces and writes in one read-write transaction, skipping the write when `reduce` returns the same object."

## Files owned

From the roadmap: `src/storage/db.ts`, `src/storage/useGame.ts`. Under the "Tests and stories" rule, also `src/storage/useGame.stories.tsx`.

## Not included

- No undo and no history: `storage-undo` (wave 4) adds the history table and catches `undo`. Until then `undo` reaches `reduce`, which returns the state unchanged, so nothing is written.
- No way back to the startup screen from the app. Once the lobby is written, `pnpm dev` shows the lobby placeholder until the record is cleared (the story's Clear button or DevTools).
- No migration of old records (see Decisions).
- No engine change. `App.tsx` already calls `useGame()` and passes `state` and `dispatch` on.

## Steps

### 1. The record and the hook

- `src/storage/db.ts`:
  - `export const db = new Dexie("palavra-oculta") as Dexie & { game: Table<GameState, string> }`.
  - `db.version(1).stores({ game: "" })`: one table with outbound keys, so the record is the bare `GameState`.
  - `export const gameKey = "current"`: the one record's key.
- `src/storage/useGame.ts`, replacing the placeholder and keeping both exports and their types (`Dispatch`, `useGame(): { state: GameState | null | undefined; dispatch: Dispatch }`):
  - `dispatch` is a module-level `async function`, so its identity never changes (screens and `useTicker` can use it in effect deps):
    1. Adds `now: Date.now()` and `seed: Math.random()` to the input. `createRng` hashes the seed as text, so a fraction is fine.
    2. In `db.transaction("rw", db.game, …)`: reads the record, reduces `current ?? newLobby()` (from `src/engine/actions/lobby.ts`), and writes only when the result is not the same object as `current`.
  - With no record, `openLobby` (which has no handler) returns the fresh `newLobby()` object, which is not `current`, so the lobby is written. That is how Jogar opens the lobby, as `newLobby`'s comment says. In a game, `openLobby` returns the state unchanged, so it never wipes a game.
  - `useGame` returns `useLiveQuery(() => db.game.get(gameKey).then((s) => s ?? null))` as `state`: `undefined` while loading, `null` with no record, as `App.tsx` expects.
  - A failed transaction rejects the returned promise and writes nothing, so the record is never half-written. No catch: the error shows in the console.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`: the startup placeholder shows; Jogar shows the lobby placeholder; a reload still shows the lobby; a second tab with `?view=tv` shows the TV placeholder with `data-phase="lobby"`.

### 2. The story

`src/storage/useGame.stories.tsx`, title `Storage/Game record`, one story `Record`. It calls `useGame()` and shows:

- The phase, the player names, `nextId` and `lastAction?.type`, or "no record" / "loading".
- Buttons (developer labels, not game text):
  - "Write sample": `db.game.put(makeState(), gameKey)` with `makeState` from `src/fixtures`.
  - "Open lobby": `dispatch({ type: "openLobby" })`.
  - "Add player": `dispatch({ type: "addPlayer", name: "Jogador " + n })`, refused outside the lobby.
  - "Clear": `db.game.delete(gameKey)`.
- Theme tokens only for styling.
- Check, by hand: open the story in two tabs. "Write sample" in one shows the sample in both. "Clear", then "Open lobby" and "Add player" twice in one tab: the other shows two players. "Add player" on the sample (not a lobby) changes nothing in either tab, and IndexedDB in DevTools shows no new write (`lastAction` unchanged). All four commands pass.

## State

No engine change. App-side:

- `db: Dexie & { game: Table<GameState, string> }` and `gameKey = "current"` (`src/storage/db.ts`). `storage-undo` adds `version(2)` with its history table to this file.
- `dispatch(action: ActionInput): Promise<void>`, stable, assignable to the existing `Dispatch` type.

## Stories

- `Storage/Game record` → `Record`: no record, the lobby, the sample game, and a refused action.

## Risks and questions

- **Shared origin on GitHub Pages.** Every `ribeirolabs.github.io` site shares one IndexedDB origin, so the database is named `palavra-oculta`, not something generic.
- **A record from an older build.** If `GameState` changes shape after a deploy, a game saved before it may break the screens. During development, clear it with the story or DevTools.
- **Two admin tabs** dispatching at once are safe: IndexedDB runs read-write transactions on the same table one after the other, across tabs.
- **`useLiveQuery` and the TV tab.** The TV tab reads with `useGame()` too, but only `dispatch` writes, and `App.tsx` never gives the TV a `dispatch`.

## Decisions for the owner

- Assumed: one database `palavra-oculta`, one table `game`, one record under the key `current`, holding the `GameState` as is. Why: the scope's "one record", with nothing extra to keep in sync. (confirmed by product-manager)
- Assumed: no version number or migration for saved games; a game saved by an older build may need clearing after a deploy that changes the state. Why: a game lasts one evening, and migrations would be built for states nobody keeps. (confirmed by product-manager)
- Assumed: an action with no record starts from the empty lobby (`newLobby()`), which is how Jogar creates the record. Why: `engine-lobby` already says storage writes the lobby when there is no record, and `openLobby` has no handler. (confirmed by product-manager)
