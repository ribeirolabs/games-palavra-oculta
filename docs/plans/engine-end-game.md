# Plan: engine-end-game

## Goal

The host can end any game at any moment and everyone sees the podium with the current scores. The highest score wins, and players tied for first all share the win. `engine-next-round` reuses the same step to end a game by its mode.

## Scope

- [rules.md, Game end](../scope/rules.md#game-end): "The highest score wins in all of them." "The host can end any game early. Ending it always shows the podium with the final scores." "Players who tie for first share the win."
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game): a player who leaves "is removed from the game: from the turn order, the scoreboard and the podium". So every player in `players` is still in the game.

## Files owned

From the roadmap: `src/engine/winners.ts`, `src/engine/actions/endGame.ts`. Under the "Tests and stories" rule, also `src/engine/winners.test.ts` and `src/engine/actions/endGame.test.ts`.

## Not included

- No ending by mode (rounds, points). `engine-next-round` checks the mode after a round and calls `toPodium` from here.
- No places for 2nd and 3rd, or gold, silver and bronze. `ui-podium` ranks players by score from the view.
- No play again or back to lobby: `engine-play-again`.
- No confirmation step. Whether the menu asks "are you sure" is `ui-game-menu` and `wire-game-menu`.
- No finishing of the current round when the host ends early. The scores are taken as they are.

## Steps

### 1. `src/engine/winners.ts` and its tests

- `winners(players: Player[]): PlayerId[]`: the ids of every player whose `score` equals the highest score, in turn order (the order of `players`). A player who left is no longer in the list (`engine-player-leaves` removes them). An empty list gives `[]`.
- `toPodium(state: GameState): GameState`: the shared "game is over" step.
  - `phase` = `{ kind: 'podium', winners: winners(state.players) }`.
  - Append a `podium` event `{ id: state.nextId, kind: 'podium', winners }` and add 1 to `nextId`.
  - Stop everything that could still act: `turnTimer` and `countdown` = `null` (so a later `timerExpired` is stale and a shop timer's `onExpire` never fires), `pauseReasons` = `[]`, `cardDetails` = `null`, `pendingCards` = `[]`.
  - Scores, hands, `round` and `roundNumber` stay as they are.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. `src/engine/actions/endGame.ts` and its tests

Default-exports `{ endGame } satisfies ActionHandlers`:

- Phase `lobby` or `podium`: return the state unchanged (there is no game to end, or it already ended).
- Any other phase (`turn`, every choosing step, `reaction`, `afterMiss`, `cutInGuess`, `roundEnd`, `shop`): return `toPodium(state)`.

Check: the four commands pass.

## State

No type changes. Used as they are in `src/engine/types.ts`: `Phase` kind `podium { winners }`, `GameEvent` kind `podium { winners }`, `Player.score`, the `endGame` action, `GameState.turnTimer`, `countdown`, `pauseReasons`, `cardDetails`, `pendingCards`, `nextId`.

New exports: `winners` and `toPodium` from `src/engine/winners.ts`.

## Tests

Each test builds a small `GameState` in the test file.

`winners.test.ts`:

- The highest score wins: scores A 12, B 20, C 7 → `['B']`.
- Players who tie for first share the win: A 20, B 12, C 20, D 3 → `['A', 'C']`, in turn order.
- Everyone tied shares the win: A 0, B 0 → `['A', 'B']`.
- A tie below first doesn't share it: A 20, B 12, C 12 → `['A']`.
- `toPodium` keeps the final scores: scores and hands before and after are equal.
- `toPodium` stops the timers: a running `turnTimer` and a shop `countdown` with `onExpire: { type: 'shopSkip' }` → both `null`.
- `toPodium` clears pauses, card details and waiting cards: `pauseReasons: ['cardDetails']`, `cardDetails` open, one pending card → all empty.
- `toPodium` adds one `podium` event with the winners and the next id.

`endGame.test.ts`:

- Ending early goes to the podium: phase `turn` mid-round, A 9, B 14 → phase `{ kind: 'podium', winners: ['B'] }`, scores unchanged.
- Ending early with a tie for first: phase `turn`, A 14, B 14 → winners `['A', 'B']`.
- An endless game ends only this way: settings `gameEnd: { kind: 'endless' }`, phase `roundEnd` → podium.
- Ending during a defense countdown: phase `reaction` with a `countdown` and `pauseReasons: ['reaction']` → podium, `countdown` null, no pause reasons.
- Ending during the shop: phase `shop` with a shop timer → podium, timer null.
- Ending while a card waits for the full-hand choice: one pending card → podium, no pending cards.
- Ending a cursed player's game doesn't touch effects: an active Curse effect → `effects` unchanged (they no longer matter on the podium).
- Nothing to end in the lobby: phase `lobby` → state unchanged.
- Ending twice changes nothing: phase `podium` → state unchanged.

## Stories

None. This task has no component.

## Risks and questions

- **Events of the last action.** `toPodium` appends to `state.events`; `reduce` (scaffold-engine) clears them at the start of each action.
- **`engine-next-round` depends on `toPodium`.** Its signature is the contract: `(state: GameState) => GameState`. Ending by points, where "the current round is finished first", is that task's job before it calls `toPodium`.
