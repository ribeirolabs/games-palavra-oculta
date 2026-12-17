# Plan: engine-play-again

## Goal

From the podium, the host can play again with the same players and settings: scores go back to 0, new starting hands are dealt and the first word appears right away. Or the host can go back to the lobby, with the same players and settings ready to change before the next game.

## Scope

- [screens.md, Screens](../scope/screens.md#screens): "Round end and podium: each round ends with the results, and the game ends with the podium, which offers play again and back to lobby."
- [getting-cards.md, Starting hand](../scope/getting-cards.md#starting-hand): every player draws their starting cards "at the start of the game".
- [rules.md, Streaks](../scope/rules.md#streaks): the first round starts with the first player, as in a new game.

## Files owned

From the roadmap: `src/engine/actions/playAgain.ts`, `src/engine/actions/backToLobby.ts`. Under the "Tests and stories" rule, also `src/engine/actions/playAgain.test.ts` and `src/engine/actions/backToLobby.test.ts`.

Merge note: rebases on `engine-player-status` before merging, so no `Player` literal carries `status`, and merges after `engine-choice-types` (`heldBack`).

## Not included

- No new rules for a game: `buildGame` (`src/engine/actions/createGame.ts`) resets the players and deals the starting hands, and `startRound` (`src/engine/actions/startRound.ts`) opens the first round.
- No undo history: clearing it for a new game is `storage-undo` (see Risks).
- No podium screen: `ui-podium`, `single-fallbacks`, `wire-podium`.

## Steps

### 1. Play again

In `src/engine/actions/playAgain.ts`, default export `{ playAgain } satisfies ActionHandlers`. The handler takes `{ now, seed }`, `meta = { now, seed }`:

- Refused (return the state given) unless `phase.kind === "podium"`.
- `built = buildGame(state, meta)`: same players in the same order, scores and hands reset, `round: null`, `roundNumber: 0`, `usedWords: []`, starting hands dealt through `dealStartingHands`.
- `fresh = { ...built, events: [], heldBack: [], usedWords: state.usedWords }`: the starting hands don't animate (the same as `createGame`), nothing held back crosses into the new game, and the words already played this evening stay used (owner decision 30).
- `started = startRound(fresh, meta)`, called as a function (no `reduce`, so no lobby check and no import cycle). If it refuses (`started === fresh`), return the state given.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: play again from the podium`.

### 2. Back to lobby

In `src/engine/actions/backToLobby.ts`, default export `{ backToLobby } satisfies ActionHandlers`:

- Refused unless `phase.kind === "podium"`.
- Otherwise `{ ...newLobby(), settings: state.settings, players, nextId: state.nextId }`, where `newLobby` comes from `src/engine/actions/lobby.ts` and `players` keeps each player's `id`, `name` and order, with every game field back to its lobby value: `score: 0`, `hand: []`, `joinedRound: 0`, `streak: 0`, `streakFrozen: false`, `roundPoints: 0`, `wrongGuesses: 0`, `wrongLetters: 0`, `out: false`.
- `nextId` is kept, so ids keep increasing and new players can't reuse an old id.

Check: the four commands.

Commit: `feat: go back to the lobby from the podium`.

## State

No type changes. Clears `GameState.heldBack` (added by `engine-choice-types`, a dependency). Used as they are: the `playAgain` and `backToLobby` members of `ActionInput`, `usedWords`, the `podium` and `lobby` phases, `buildGame`, `startRound`, `newLobby`.

## Tests

States from `makeState` in phase `podium { winners: ["ana"] }`, after a game: scores 12, 7, 3, hands with a few cards, an effect, `roundNumber: 5`, `usedWords` with five words, `settings` with the shop on and `screenMode: "split"`, `nextId: 40`. Actions with `now: 1000, seed: 1`, through the real `reduce`.

`playAgain.test.ts` (`../getting` mocked with a `dealStartingHands` that gives each player one `double` and adds a `cardEarned` event):

- Play again keeps the players and their order: ana, bruno, carla, same ids and names.
- Play again keeps the settings: the same `settings` object.
- Play again resets scores and hands: every score 0, every hand exactly the dealt `double`, no effects, no waiting cards.
- Play again starts the first round at once: phase `turn`, `roundNumber` 1, ana's turn, a running turn timer.
- The first round starts with the first player: last game's `round.startingPlayer` was carla → ana starts.
- A word from the last game never comes back on play again: `usedWords` holds the five old words plus the new round's word, and the new word isn't one of the five.
- Nothing held back crosses into the new game: `heldBack: [{ kind: "prizeDraw", player: "ana" }]` on the podium → `heldBack: []`.
- The starting hands don't animate: no `cardEarned` event in the result.
- A player who joined mid-game plays the next game as an original: bruno `joinedRound` 3 → 0.
- Play again only from the podium: phase `roundEnd`, `turn`, `lobby` → same object.

`backToLobby.test.ts`:

- Back to lobby keeps the players and settings: phase `lobby`, same ids, names and order, the same `settings`.
- The lobby has no game left: `round` `null`, `roundNumber` 0, `turn`, both timers and `cardDetails` `null`, no effects, waiting cards, pause reasons or used words.
- Players come back to the lobby clean: every score 0, every hand empty, streaks 0, `joinedRound` 0.
- Ids keep increasing: `nextId` 40.
- A game can start again from there: `createGame` on the result → phase `turn`, round 1.
- Back to lobby only from the podium: phase `roundEnd`, `turn` → same object.

## Risks and questions

- **Undo across games.** `storage-undo` clears the history "when a new game is created". Play again is a new game too (technical.md: "That history starts empty with each new game"), so storage-undo should also clear it on `playAgain`. Its plan should check this.
- **`buildGame` changes.** Any reset `engine-create-game` adds to `buildGame` reaches play again for free; a test here would fail only if the two should differ.

## Decisions for the owner

- Play again keeps the list of used words; only going back to the lobby resets it (`createGame` starts from `[]`). Why: owner decision 30, the same table on the same evening.
- If every word has been used, `pickWord` (`startRound.ts`) already falls back to the whole list, so play again never gets stuck.
- Going back to the lobby resets each player's score and hand there, keeping names and order. Why: the lobby only sets up the next game, and `createGame` resets them anyway.
