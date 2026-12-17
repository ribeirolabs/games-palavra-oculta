# Plan: engine-turn-order

## Goal

When a turn ends, the next player in turn order gets it, with a fresh turn timer. Players who are out of the round are passed over, a card such as Block can make a player lose their turn, the player who passed loses their streak, and a carried streak wakes up on its owner's first turn.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): a wrong letter or wrong guess "passes it to the next player"; the timer at zero means the host passes the turn, which "resets the streak but doesn't count as a wrong letter"; a player at the wrong-letter limit "stays in and can still guess the word on their turn".
- [rules.md, Streaks](../scope/rules.md#streaks): "Passing the turn resets it to 0." and "A carried streak stays frozen until its owner's first turn."
- [README, Terms](../scope/README.md#terms): a lap is "one turn for every player still in the round".
- [technical.md](../scope/technical.md): timers ("the rules decide how much time a player gets"), cards ("cards can be added or rebalanced without changing the turn logic").
- [cards.md, Card list](../scope/cards.md#card-list): Block ("loses their next turn"), Pressure (5 seconds), Banned Letter ("until your next turn would start"). Only the hooks are called here; each card's rule is its own task.

## Files owned

From the roadmap: `src/engine/turn.ts`. Under the "Tests and stories" rule, also `src/engine/turn.test.ts`.

Merge note: `engine-public-view` and `engine-start-round` import from `turn.ts` in their last step, so this task should merge first in wave 3 (see Risks).

## Not included

- No action. `passTurn` is `engine-pass-turn` (wave 4), and letters, guesses and the after-miss window call `passTheTurn` from their own actions.
- No round end. When nobody can take the turn, `passTheTurn` changes nothing; callers check `roundOver` (`engine-round-state`) first.
- No card rule. Block, Pressure and Banned Letter answer through `turnStart` and `turnSeconds`; whether their effects carry into the next round is G15.
- No events: `GameEvent` has no turn-change kind, and the views read `turn.player`.
- No chess clock. The timer's `owner` is set, which is the room technical.md asks for.

## Steps

One commit per step.

### 1. Finding the next player

In `src/engine/turn.ts`, a private `findTurn(state, first): { state: GameState; player: PlayerId } | null`:

- Walks the players in turn order starting at `first` (inclusive), wrapping round, for at most two laps.
- Skips a player who is `out`, without calling any hook for them (their turn would not start).
- For any other candidate, calls `turnStart(state, candidate)` on every card in `allCards()` that has it, threading the returned state through. If any hook returns `skip: true`, the candidate loses this turn and the walk goes on from the hooks' state. Otherwise the candidate gets the turn.
- Two laps because hooks change the state: a player who loses a turn is marked by Block (`spent`), so in the rare case where everyone is skipped in the first lap, someone plays in the second.
- Returns `null` when nobody can play, or when `first` isn't a player.

Exported on top of it:

- `peekNextPlayer(state: GameState): PlayerId | null`: `null` when `state.turn` is `null`; otherwise the player `findTurn` gives from the player after `turn.player`. The hooks' state is thrown away, so it is safe for `engine-public-view` to call. It can be the current player, when they are the only one still in.

Tests for the walk through `peekNextPlayer`. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. Starting and passing a turn

- `startTurnFrom(state: GameState, first: PlayerId, now: number): GameState`: runs `findTurn`. If it returns `null`, returns `state` unchanged. Otherwise, from the hooks' state:
  - `turn = { player, lettersCalled: 0, guesses: 0, cardsPlayed: 0 }` and `phase = { kind: 'turn' }`.
  - The player's `streakFrozen` becomes `false`: their first turn has started, so a carried streak counts again. The streak value is kept.
  - The turn timer starts with `startTimer(state, 'turnTimer', { kind: 'turn', owner: player, durationMs }, now)` from `timer.ts`. `durationMs` is the smallest non-null `turnSeconds(state, player)` among the cards that have the hook, times 1000, or `settings.turnSeconds * 1000` when none answers. `startTimer` already starts it paused if a pause reason is set.
  - `engine-start-round` calls this for the round's first turn, so a carried Block or Pressure (G15) would apply there too.
- `passTheTurn(state: GameState, now: number): GameState`: returns `state` unchanged when `state.turn` is `null` or nobody can play. Otherwise sets the current player's `streak` to 0, then `startTurnFrom` the player after them. This is the `passTheTurn(...)` that `src/engine/afterMiss.ts` names.

Tests for the turn, the streak and the timer. Check: the four commands.

## State

No type changes. Used as they are: `TurnState`, `Phase` `turn`, `Player.out`, `streak`, `streakFrozen`, `Settings.turnSeconds`, `CardDefinition.turnStart` and `turnSeconds`, `Timer` (`kind: 'turn'`, `owner`), `startTimer` from `src/engine/timer.ts`, `allCards` from `src/engine/cards/index.ts`.

New exports from `src/engine/turn.ts`: `peekNextPlayer`, `startTurnFrom`, `passTheTurn`.

## Tests

In `src/engine/turn.test.ts`, built on `makeState` from `src/fixtures` (ana, bruno, carla, ana to play). `./cards` is mocked with `vi.mock` and a `vi.hoisted` list of fake `CardDefinition`s, so hooks can be added per test. `now` is a plain number.

- The turn goes to the next player in order: ana passes → bruno's turn, phase `turn`.
- After the last player comes the first: carla's turn, pass → ana.
- Players who are out are passed over: bruno `out`, ana passes → carla.
- A player at the wrong-letter limit still gets a turn: bruno with `wrongLetters` at `maxWrongLetters`, not out → bruno.
- The only player still in keeps the turn: bruno and carla out, ana passes → ana again, with a new timer id and `lettersCalled` 0.
- Nobody to pass to changes nothing: everyone out → `passTheTurn` returns the same object.
- Passing resets the passer's streak: ana with streak 2 passes → ana 0.
- Passing touches no other streak: carla streak 1 → still 1.
- A carried streak wakes on its owner's first turn: bruno streak 2, frozen; ana passes → bruno's turn, streak 2, not frozen.
- A carried streak stays frozen until then: carla streak 2, frozen; ana passes to bruno → carla still frozen with 2.
- A card hook that skips a turn: fake card whose `turnStart` returns `skip: true` for bruno and records "spent" in the state → ana passes → carla's turn, and the recorded change is kept.
- A skipped player's streak is untouched: bruno streak 1, frozen, skipped → still 1 and frozen (they didn't play).
- Hooks run until someone plays: a `turnStart` that only records which players it saw, ana passes → it saw bruno only.
- An out player's hooks don't run: bruno out, recording hook → it saw carla only.
- Everyone skipped in one lap plays in the second: two players, a fake hook that skips each player once (it marks them) → the first unmarked candidate of the second lap gets the turn.
- The new turn starts clean: `lettersCalled` 3, `guesses` 1, `cardsPlayed` 2 for ana → bruno's turn has all 0.
- The turn timer restarts with the setting: `turnSeconds` 60, pass at `now` 1000 → `turnTimer` kind `turn`, owner bruno, `endsAt` 61000, id `String(nextId)`.
- A card can shorten the turn: fake `turnSeconds` returning 5 for bruno → `endsAt` = now + 5000; another fake returning 20 at the same time → still 5000 (the smallest wins).
- A card answering `null` keeps the setting: fake `turnSeconds` returning `null` → 60000.
- The timer starts paused during a pause: `pauseReasons: ['manual']` → `endsAt: null`, `remainingMs: 60000`.
- Starting from a player gives them the turn: `startTurnFrom(state, 'carla', 0)` → carla, and from a skipped carla → ana.
- Peeking doesn't change the game: deep-frozen state with a recording hook, `peekNextPlayer` → bruno, and the state is the same object with no hook change kept.
- Peeking with no turn: `turn: null` → `null`.
- Peek and pass agree: for the out, skip and only-player-left states above, `peekNextPlayer(s)` equals `passTheTurn(s, 0).turn.player`.

## Risks and questions

- **Merge order inside wave 3.** `engine-public-view` (for `nextPlayer`) and `engine-start-round` (for the first turn) import from here in their last step, the same way `engine-timer` waited for `scaffold-engine` in wave 2. The roadmap lists both edges.
- **Hooks with state changes.** A `turnStart` hook can change the state (Banned Letter lifting its ban, Block marking a lost turn). The walk keeps those changes only in `startTurnFrom` and `passTheTurn`; the peek throws them away.
- **A player who leaves on their turn** (`engine-player-leaves`, G13): once removed, `turn.player` isn't in the list, so `passTheTurn` finds nobody after them. That task should call `startTurnFrom` with the player who sat after them.
- **The pause after a miss.** `passTheTurn` sets the phase to `turn` but doesn't clear the after-miss countdown or its pause reason; `engine-after-miss-window` does that before passing.

## Decisions for the owner

- A turn lost to a card (Block) leaves that player's streak and its frozen state as they were. Why: rules.md resets the streak of the player who passes, and a skipped player never played; it also keeps a carried streak alive until a turn they actually play. (confirmed by product-manager)
- Card hooks also run for the round's first turn (`startTurnFrom` is used by `engine-start-round`). Why: one path for every turn start, so if G15 says Block or Pressure carries into the next round, nothing else changes. (confirmed by product-manager)
