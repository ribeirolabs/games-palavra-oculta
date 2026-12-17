# Plan: engine-player-joins

## Goal

At the end of a round, the host can add someone who just arrived. They go last in the turn order with the same score as last place among players still playing, and no cards, and they won't take the last-place card until they have played a full round.

## Scope

- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game): "**Player joins:** the host can add someone at the end of a round, but not during the shopping round. They go last in the turn order and start with no cards and the same score as last place, counting only players still playing. They are ignored when the last-place card is given out until they have played one full round, so joining never takes that card, or its chance of a rare, from another player."
- [screens.md, Screens](../scope/screens.md#screens): "add 2 to 8 players" (`config.maxPlayers`).
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game): "**Player leaves:** they are removed from the game … They can only come back as a new player, following the rules for joining."
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards): the last-place row, which reads the flag this task sets.

## Files owned

From the roadmap: `src/engine/actions/playerJoins.ts`. Under the roadmap's "Tests and stories" rule, also `src/engine/actions/playerJoins.test.ts`.

## Not included

- Giving or skipping the last-place card: `getting-last-place` reads `joinedRound`. This task only sets it.
- A mid-game reorder action: the joiner goes last, and nobody moves.
- The Partida menu's "add a player" and its disabled state mid-round: `ui-game-menu`, `wire-game-menu`.
- A separate return for players who left: they come back only by joining as a new player (screens.md, Player leaves).
- Adding players in the lobby: `addPlayer` in `engine-lobby`.

## Steps

### 1. The `playerJoins` handler

- In `src/engine/actions/playerJoins.ts`, default-export `{ playerJoins }` as `ActionHandlers`:
  - Refused (state unchanged) unless the phase is `roundEnd`. `turn` and the choosing, reaction, after-miss and cut-in phases are mid-round, `lobby` uses `addPlayer`, `podium` is over, and `shop` is excluded by the scope ("not during the shopping round").
  - Refused when `players.length` is already `config.maxPlayers`. Only players in the game count: a player who leaves is removed from `players` (screens.md, Player leaves).
  - Otherwise appends the player in State (last in the turn order) and increments `nextId`. Nothing else changes: other players, `pendingCards`, `effects`, timers, `pauseReasons` and `phase` stay as they are.
- Last place's score is the lowest `score` in `players`, or 0 if the list is empty. Everyone in the list is still playing.
- Write `src/engine/actions/playerJoins.test.ts` with a local helper that builds a `roundEnd` state, since `src/fixtures/` is being written in parallel.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

One step: the handler is about 25 lines.

## State

No type changes. Uses `ActionInput` `{ type: 'playerJoins'; name: string }` and `Player` from `src/engine/types.ts`.

The new player:

`{ id: 'p<nextId>', name, score: <last place>, hand: [], status: 'playing', joinedRound: state.roundNumber, streak: 0, streakFrozen: false, roundPoints: 0, wrongGuesses: 0, wrongLetters: 0, out: false }`

- **The flag is `joinedRound`.** It holds `state.roundNumber` at the moment they join, which during `roundEnd` is the round just played. `engine-lobby` sets it the same way (0 in the lobby). So `getting-last-place` has one rule for everyone: a player counts for last place at the start of round R when R ≥ `joinedRound` + 2. For lobby players that is round 2 on, which matches `config.lastPlaceFromRound`. For someone who joins after round 3, it is round 5 on, after they have played round 4.
- The id uses the same `` `p${nextId}` `` form as `addPlayer`. `nextId` is shared, so ids never clash whatever the prefix.
- The name is stored as given, like `renamePlayer`.

## Tests

In `src/engine/actions/playerJoins.test.ts`, each named after its rule. Actions carry `now: 0, seed: 0`. The base state is phase `roundEnd`, `roundNumber` 3, three playing players.

- A joiner starts with last place's score: scores 12, 5 and 9 → the joiner has 5.
- A tie for last gives that score: scores 7, 7 and 10 → 7.
- A joiner goes last in the turn order: Bia, Leo, Nina, then the joiner. The other players are unchanged.
- A joiner has no cards: other players hold cards and a `pendingCards` entry is waiting for one of them → the joiner's hand is empty and `pendingCards` is unchanged.
- A joiner is marked for the last-place card: `joinedRound` is 3.
- A joiner starts clean: streak 0, not frozen, round points 0, no wrong guesses or letters, not out, status `playing`, id from `nextId`, and `nextId` goes up by 1.
- Only the player list changes: `effects` (a Curse on Leo that carries into the next round), `round`, `phase` and the timers are equal to before.
- Joining mid-round is refused: phases `turn`, `reaction`, `afterMiss` and `choosingTarget` → state unchanged.
- Joining during the shopping round is refused: phase `shop` → state unchanged.
- Joining in the lobby or at the podium is refused → state unchanged.
- A 9th player is refused: 8 players → state unchanged.
- A place freed by a player who left can be taken: 7 players (one left earlier and was removed) → the joiner is added.

## Stories

None. This task has no component.

## Risks and questions

- **`getting-last-place` must ignore the joiner completely, not count them as tied.** A joiner starts level with last place, so the next round always has a "tie for last" unless the joiner is filtered out before ties are checked. The scope says joining "never takes that card, or its chance of a rare, from another player", so the filter comes first. Its plan should test it.
- **`engine-create-game` and `engine-play-again` reset players.** If they rewrite `joinedRound`, they should use 0, or the R ≥ `joinedRound` + 2 rule breaks for round 2.
- **`roundNumber` during `roundEnd`.** The plan assumes it holds the round just played, which is true whether `engine-start-round` or `engine-next-round` increments it, as long as neither increments it before `roundEnd`.
- **`Player.status` still has `'left'`** in `types.ts`, though nobody is ever marked left now. This task sets `'playing'` and reads nothing else; whether the field goes is noted in `engine-player-leaves`.
