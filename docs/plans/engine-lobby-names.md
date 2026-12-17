# Plan: engine-lobby-names

## Goal

Two players can't end up with names that only differ by case, accents or spaces: "Ana Lu", "analu" and "Aná Lu" clash in the lobby and when someone joins mid-game. Names are saved tidy, with no spaces at the ends and single spaces inside. A lobby with more than 8 players can't start.

## Scope

- [screens.md, Screens](../scope/screens.md#screens), Lobby: "A name can't be blank, and no two players can share one (upper or lower case, accents and spaces don't count, so "Ana Lu", "analu" and "Aná Lu" clash). A name is saved with spaces at the ends removed and repeated spaces squeezed to one. This holds for players who join mid-game too." Also "add 2 to 8 players".
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game), Player joins.

## Files owned

From the roadmap: `src/engine/names.ts`, `src/engine/actions/lobby.ts` (`nameIsFree`, `canStartGame`, adding and renaming), `src/engine/actions/playerJoins.ts`. Under the "Tests and stories" rule, also `src/engine/names.test.ts`, `src/engine/actions/lobby.test.ts` and `src/engine/actions/playerJoins.test.ts`.

Runs after `engine-player-status`, which edits the same `lobby.ts` and `playerJoins.ts`.

Not owned, and not needed: `src/engine/actions/createGame.ts`. `buildGame` already trims each name, which is all a lobby name still needs by then (see Step 2).

## Not included

- No UI: `screen-lobby` shows the "blank" and "taken" marks that `ui-lobby-players` already draws, and `wire-game-menu` uses `nameIsFree` for joining.
- No other characters are ignored: hyphens, dots and apostrophes still count.
- No length limit on names: the scope sets none.

## Steps

### 1. One name rule, in `src/engine/names.ts`

```ts
/** Ends trimmed, inner runs of spaces squeezed to one. */
export function cleanName(name: string): string;

/** What makes two names clash: no case, no accents, no spaces at all. */
export function nameKey(name: string): string; // fold(name).replace(/\s+/g, "")

/** Not blank, and no other player has the same key. */
export function nameIsFree(
  players: readonly Pick<Player, "id" | "name">[],
  name: string,
  except?: PlayerId,
): boolean;
```

`nameKey` reuses `fold` from `src/engine/word.ts`, which removes accents (Á, Ã, Ç) and uppercases. "Spaces" means any whitespace (`\s`), so a tab or a pasted non-breaking space counts as a space. A name is blank when `nameKey` is `""`.

`src/engine/actions/lobby.ts`: delete the local `nameKey` and `nameIsFree`, and re-export `nameIsFree` from `../names`. `GameMenu.stories.tsx` imports it from `lobby`, so that import keeps working.

`src/engine/actions/playerJoins.ts`: replace the inline `key`/`taken` check with `nameIsFree(state.players, name)`.

Check: the four commands pass. The existing lobby and joining tests still pass, since the new key only clashes more often.

Commit: `feat: names clash ignoring case, accents and spaces`.

### 2. Save names tidy, and cap the lobby at 8

- `addPlayer` and `playerJoins` save `cleanName(name)` instead of `name.trim()`.
- `renamePlayer` saves `name.replace(/\s+/g, " ").trimStart()`. The lobby input dispatches on every key and reads its value back from the state (`LobbyPlayers` calls `onRename` from `onChange`), so trimming the end would swallow the space between "Ana" and "Lu" as it is typed. Squeezing and trimming the start are safe while typing. The one space left at the end is removed by `buildGame`'s existing `name.trim()`, so every name in a started game is clean. Update the comment above `renamePlayer` to say this.
- `canStartGame` also requires `state.players.length <= config.maxPlayers`. `addPlayer` already refuses a 9th player. The check covers a lobby built any other way, such as a stored record.

Check: the four commands pass.

Commit: `feat: save names tidy and refuse a lobby of more than 8`.

## Tests

`src/engine/names.test.ts`:

- Case, accents and spaces don't count: `nameKey` of "Ana Lu", "analu" and "Aná Lu" are equal.
- A cedilla doesn't count: "Conceição" and "conceicao" are equal.
- Any whitespace counts as a space: `"Ana\tLu"` and `"Ana Lu"` have the same key as "analu".
- A hyphen still counts: "Ana-Lu" and "Ana Lu" differ.
- A name is saved with its ends trimmed and repeated spaces squeezed: `cleanName(" Ana   Lu ")` is "Ana Lu".
- A blank name is never free: `nameIsFree([], name)` is false for `""`, `"   "` and `"\t"`.
- A player may keep their own name: `nameIsFree([{ id: "p1", name: "Ana" }], "ana", "p1")` → true.

`src/engine/actions/lobby.test.ts` (with `lobbyWith`):

- Names clash in the lobby ignoring case, accents and spaces: lobby with "Ana Lu"; adding "analu" or "Aná Lu" → same state.
- A renamed clash stops the game from starting: lobby "Ana Lu", "Bia"; rename p2 to "ANA LU" → `canStartGame` false.
- A new player's name is saved tidy: `addPlayer " Ana   Lu "` → name "Ana Lu".
- A name being typed keeps the space after a word: rename p1 to "Ana " → "Ana ", then to "Ana L" → "Ana L" (the existing "names are kept as typed" test still passes).
- A name being typed loses leading and repeated spaces: rename to " Ana Lu" → "Ana Lu".
- A lobby of 9 can't start: `lobbyWith` nine names → `canStartGame` false. The existing "a game needs 2 players" test still shows 8 can start.

`src/engine/actions/playerJoins.test.ts` (with `roundEndState`, names Bia, Leo, Nina):

- Names clash on joining ignoring case, accents and spaces: with "Ana Lu" among the players, joining as "analu" or "Aná Lu" → same state.
- A joiner's name is saved tidy: joining as " Ana Lu " → name "Ana Lu".

## Risks and questions

- **The lobby keeps one trailing space.** A name like "Ana " stays that way in the lobby record until the game is built. `nameIsFree` ignores it, and `buildGame` trims it, so no screen after the lobby sees it. If the owner prefers the lobby record always clean, `screen-lobby` must keep the typed text locally and dispatch on blur instead.
- **`buildGame` only trims.** It doesn't squeeze inner spaces, but by then `renamePlayer` already has. If a later task lets names in some other way, it should call `cleanName`, or `buildGame` should (one line in `src/engine/actions/createGame.ts`, not owned here).

## Decisions for the owner

- Renaming in the lobby squeezes spaces and trims the start, but keeps one space at the end while the name is typed. `buildGame` removes it when the game starts. Why: the lobby input dispatches on every key, so trimming the end would make "Ana Lu" impossible to type. Adding and joining save the fully clean name.
- Any whitespace counts as a space (tabs, non-breaking spaces). Why: the scope's "spaces don't count" means space-like gaps, and a pasted name can carry them.
- Hyphens and other symbols still count, so "Ana-Lu" and "Ana Lu" don't clash. Why: the scope names case, accents and spaces only.
