# Plan: card-block

## Goal

A player plays Block on another player, who loses their next turn. Until that turn is lost, their panel shows the Block mark. Nobody can be blocked twice in a row: a player still waiting to lose a turn, or one who has just lost one, can't be picked. A Block on a player who is out, or one still waiting when the round ends, carries into the next round.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Block: "The target loses their next turn." Limit: "Not twice in a row on one player".
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Block, Pressure and Double wait for the turn, letter or guess they affect. If the round ends first, they carry into the next round" and "No player can be blocked twice in a row. A blocked player has the Block icon next to their name until the turn they lose."
- Owner decisions 13, 20 and 21 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/block.ts`. Under the "Tests and stories" rule, also `src/engine/cards/block.test.ts`.

## Not included

- No target step, defense window or chain: `chooseTarget`, `startAttack`, `chooseRedirectTarget`. They already call `canTarget`, so the limit applies to a deflected or reversed Block too (`canRedirectTo`).
- No skipping logic: `findTurn` in `src/engine/turn.ts` skips a player when any `turnStart` returns `skip: true`, and `peekNextPlayer` already leaves them out of `nextPlayer`.
- No view code: `publicView` turns the `mark` hook into `blocked`, and `targets` applies `canTarget`.
- No screen: `wire-card-target`, `wire-card-play`.

## Steps

### 1. The Block card

`src/engine/cards/block.ts` default-exports a `CardDefinition`: `id: "block"`, `type: "attack"`, `timing: "turn"`, `needs: "target"`.

A private `blockOn(state, player)` returns the Block effect on `player`, if any. There is at most one, because `canTarget` refuses a second.

- `canTarget(state, from, target)`: `!blockOn(state, target)`. A waiting Block (`spent: false`) and a just-lost turn (`spent: true`) both refuse. Out players can be picked.
- `canPlay(state, player)`: some other player passes `canTarget`, so `choosingTarget` never opens with nobody to pick.
- `play(state, play, meta, choice)`: with `choice.kind === "target"`, add `{ id: state.nextId, card: "block", from: play.player, on: choice.target, sinceRound: state.roundNumber, spent: false }` and raise `nextId`. Otherwise return `state`.
- `turnStart(state, player)`: a waiting Block → set `spent: true`, `skip: true` (the lost turn). A spent Block → remove it, `skip: false` (they play again, so they can be blocked again). None → unchanged.
- `mark(state, player)`: `"blocked"` while the Block on them has `spent: false`, else `null`.

Out players are passed over without hooks, and `newRound` keeps `effects`, so a Block on an out player, or one still waiting at round end, is used at their next real turn.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Block card`.

## State

No type changes. One `ActiveEffect` per blocked player: `spent: false` until the lost turn, `spent: true` ("just lost a turn") until their next played turn starts, then removed.

## Tests

`block.test.ts`. `makeState()` with ana, bruno and carla, ana to play, `turnTimer: null`. Ana holds `block`; actions run through `reduce` with `now: 1000`. `passTurn` is only accepted with the turn timer at zero, so every pass below goes through one helper `pass(s)` that dispatches it with `now: s.turnTimer?.endsAt ?? 1000`. `blockBruno()` = ana `playCard block`, then `chooseTarget bruno` (bruno holds no defense).

- Block is registered: `getCard("block")` has `type: "attack"`, `timing: "turn"`, `needs: "target"`.
- The target loses their next turn: `blockBruno()`, then `pass()` → `turn.player` is carla.
- The view marks the player blocked until the lost turn: after `blockBruno()` → `publicView(state)` bruno `blocked: true`; after the pass that skips him → `blocked: false`.
- The view's next player skips a blocked player: after `blockBruno()` → `nextPlayer` is carla.
- The turn after the lost one is played: carla passes, ana passes → bruno plays, and no Block effect is left.
- Not twice in a row, still waiting: a Block from ana waits on bruno (`spent: false`), carla to play holding `block` → carla's `chooseTarget bruno` returns the same object, and `hostView` `targets` is `["ana"]`.
- Not twice in a row, just lost a turn: bruno has just been skipped and carla is playing → carla's `chooseTarget bruno` returns the same object.
- A player can be blocked again once they have played: after bruno's next turn starts → a Block on him is accepted.
- A Block cancelled by Shield doesn't count: bruno holds a face-down `shield` and plays it → no effect, bruno not blocked; carla can then block bruno.
- A captured Block doesn't block: bruno plays `capture` → no effect, bruno holds `block`.
- A Block on an out player carries into the next round: carla `out: true`, ana blocks carla → passing skips carla with the effect still `spent: false`; after the round ends and `nextRound` starts it, carla's first turn is skipped.
- A Block at round end carries into the next round: `blockBruno()`, ana's `judgeGuess { correct: true }` ends the round → in the next round bruno (the next starter) is skipped and carla plays first.
- A reversed Block costs the attacker their next turn, not this one: `landAttack(state, redirectAttack(attack, "reverse", "ana"), meta)` → ana's turn goes on; at the next pass from ana, then around the table, ana is skipped.
- A deflected Block can't land on a player who just lost a turn: carla has a spent Block, phase `choosingRedirectTarget` for an ana → bruno Block → `chooseRedirectTarget carla` returns the same object.
- Block can't be played with nobody to block: two players, bruno already blocked → `canPlay(state, "ana")` false.

## Risks and questions

- **The `mark` hook and `nextPlayer`.** Both come from `publicView` (engine-choice-types and engine-public-view). If either doesn't run `turnStart` or `mark` as described, the view tests here will show it; the fix belongs to `src/engine/view.ts` or `src/engine/turn.ts`, which this task doesn't own.
- **Merge order.** Uses the real `shield`, `capture`, `chooseRedirectTarget` and `nextRound`, all merged.
- **Pressure on the same player.** `card-pressure` (parallel) is used up on a turn lost to Block. A combined test belongs to `rules-tester` once both are in.

## Decisions for the owner

- A Block cancelled by Shield or captured doesn't count toward "twice in a row": the player can be blocked again right away. Why: cards.md's limit is about being blocked, and a cancelled Block blocked nobody. (default, follows the scope's wording)
- "Just lost a turn" lasts until that player's next played turn, also across a round end and while they are out. Why: "twice in a row" means two turns lost one after the other. (default)
- If nobody else can play, the blocked player gets the turn straight back (the turn order's second lap). Why: that is how `src/engine/turn.ts` already works; the lost turn is still counted. (default, scope silent)
