# Plan: card-pressure

## Goal

A player plays Pressure on their turn and the player who plays next gets only 5 seconds on their next turn. That player can answer with a defense first. If they reverse or deflect it, the new target gets the 5 seconds on their next turn instead. A Pressure still waiting when the round ends carries into the next round.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Pressure: "The next player has 5 seconds to play on their next turn. If it is reversed or deflected, the new target gets the 5 seconds on their next turn instead."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Block, Pressure and Double wait for the turn, letter or guess they affect. If the round ends first, they carry into the next round, as Curse does."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): defense window and chaining.
- Owner decisions 20, 21 and 25 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/pressure.ts`. Under the "Tests and stories" rule, also `src/engine/cards/pressure.test.ts`.

## Not included

- No target choice: the target is always whoever plays next, so `needs` is `nothing` and no `choosingTarget` step opens.
- No defense window, countdown or chain handling: `startAttack`, `landAttack` (`src/engine/reaction.ts`) and `chooseRedirectTarget` do them.
- No change to the turn timer code: `startTurnFrom` in `src/engine/turn.ts` already takes the shortest `turnSeconds` any card asks for.
- No screen: `wire-card-play`.

## Steps

### 1. The attack on the next player

`src/engine/cards/pressure.ts` default-exports a `CardDefinition`: `id: "pressure"`, `type: "attack"`, `timing: "turn"`, `needs: "nothing"`.

- `canPlay(state, player)`: `peekNextPlayer(state)` (from `src/engine/turn.ts`) is not `null` and not `player`. With two players and the other out, the next player is the attacker, so it is refused.
- `play(state, play, meta, choice)` has two calls:
  - From `playCard` (no `choice`): `startAttack(state, { card: "pressure", from: play.player, target: peekNextPlayer(state), chain: [], roundsLeft: play.roundsLeft ?? null }, meta)`. `peekNextPlayer` already skips out players and players a Block will skip.
  - From `landAttack` (`choice.kind === "target"`): add `{ id: state.nextId, card: "pressure", from: play.player, on: choice.target, sinceRound: state.roundNumber, spent: false }` to `effects` and raise `nextId`. `play.player` is whoever sent it last, so after a Reverse or Deflect it is the redirector.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Pressure attack`.

### 2. The 5-second turn

Add two hooks to the same file:

- `turnStart(state, player)`: when a `block` effect is on `player`, return the state unchanged: this turn is lost, so the Pressure keeps waiting. Otherwise first remove Pressure effects on `player` with `spent: true` (the turn they already had at 5 s), then set `spent: true` on the ones still waiting. Always `skip: false`.
- `turnSeconds(state, player)`: `config.pressureSeconds` when a Pressure effect on `player` has `spent: true`, else `null`.

Why the Block check works: `allCards()` runs the hooks in the files' sorted glob order, so Block's `turnStart` runs first. After it, a Block effect left on the player always means this turn is lost: Block turns a waiting Block into its "just lost" marker and skips, and removes that marker when the player does play. A comment in the hook names this order, and the Block test below breaks if it changes. Reading another card's effect has a precedent: X-Ray reads Double's.

`startTurnFrom` runs `turnStart` before `turnSeconds`, so the waiting Pressure is marked and read in the same turn start. Out players are passed over without hooks, so a Pressure on them waits. `newRound` keeps `effects`, so it carries over.

This step needs `card-block` merged (rebase on it first), because the Block test runs the real Block hook.

Check as above. Commit: `feat: give a pressured player 5 seconds`.

## State

No type changes. One `ActiveEffect` per Pressure: `spent: false` while it waits, `spent: true` during the 5-second turn, removed at that player's following turn start.

## Tests

`pressure.test.ts`. `makeState()` with ana, bruno and carla, ana to play, `turnTimer: null`, `settings.turnSeconds: 60`. Actions run through `reduce` with `now: 1000`. `passTurn` is only accepted with the turn timer at zero, so one helper `pass(s)` dispatches it with `now: s.turnTimer?.endsAt ?? 1000`.

- Pressure is registered: `getCard("pressure")` has `type: "attack"`, `timing: "turn"`, `needs: "nothing"`.
- Pressure hits the next player: ana `playCard pressure`, bruno holds nothing → one `attackHit` with target bruno, one effect `{ card: "pressure", from: "ana", on: "bruno", spent: false }`, phase `turn`, pressure gone from ana's hand.
- The next turn lasts 5 seconds: then `pass()` → bruno's `turnTimer.durationMs` is 5000.
- The following turn is normal: then `pass()` three times (carla, ana, bruno) → carla and ana get 60000, bruno gets 60000, and no Pressure effect is left.
- Pressure skips a player who is out: bruno `out: true` → the effect is on carla.
- The next player can defend: bruno holds a face-down `shield` → phase `reaction` with target bruno, a `reaction` countdown, no effect yet; `letAttackThrough` → effect on bruno.
- A shielded Pressure does nothing: bruno plays `shield` → no effect, bruno's next turn is 60000.
- A deflected Pressure goes to the new target: phase `choosingRedirectTarget { attack: { card: "pressure", from: "ana", target: "bruno", chain: [] } }`, `chooseRedirectTarget carla` → effect on carla from bruno; then passing to carla gives her 5000, and bruno got 60000.
- A reversed Pressure waits for the attacker's next turn: `landAttack(state, redirectAttack(attack, "reverse", "ana"), meta)` with ana's turn timer running → effect on ana, ana's current `turnTimer` unchanged; three passes later ana's turn is 5000.
- Pressure carries into the next round: effect on bruno not yet spent, `judgeGuess { correct: true }` by ana → round ends; `nextRound` → bruno (the next starter) gets 5000.
- Pressure on an out player waits for the next round: effect on carla, carla `out: true` → passing from bruno skips carla and the effect stays `spent: false`; in the next round carla's first turn is 5000.
- Pressure waits through a turn lost to Block: effects on bruno of a waiting Block and a waiting Pressure, `pass()` from ana → bruno skipped, carla plays 60000, the Pressure still `spent: false`; two more passes → bruno plays 5000.
- Pressure isn't used up while its target's lost turn is checked for the next player: the same state → `publicView` `nextPlayer` is carla and the Pressure is unchanged in the real state.
- Pressure can't be played on yourself: two players, bruno `out: true` → `canPlay(state, "ana")` false, and `playCard` returns the same object.
- Pressure is played only on your turn: bruno `playCard pressure` during ana's turn → the same object.

## Risks and questions

- **Import cycle.** `pressure.ts` imports `../reaction` and `../turn`, which import `./cards`. `src/engine/cards/index.ts` builds its map on first use, so the cycle is safe as long as nothing reads it at load time. If it bites, say so; don't move code into files this task doesn't own.
- **Merge order.** Uses the real `chooseRedirectTarget`, `letAttackThrough`, `shield` and `nextRound`, all merged. Doesn't need `card-deflect` or `card-reverse`: the tests build the redirected attack. Step 2 needs `card-block`: the roadmap row should list it under Depends on.
- **Hook order.** The Block check relies on `block` running before `pressure` in `allCards()`. Renaming either file would break it; the Block test catches that.

## Decisions for the owner

- Pressure targets whoever plays next, skipping players who are out or will lose the turn to Block, with no target choice. Why: cards.md says "the next player". (default)
- A Pressure on a player who loses that turn to Block is not used up: it waits for the next turn they actually play. Why: cards.md, Pressure and Block "wait for the turn … they affect", and a lost turn isn't played. (chosen default, settled in review)
- Two Pressures on one player give one 5-second turn. Why: rare, and 5 seconds can't get shorter. (default, scope silent)
