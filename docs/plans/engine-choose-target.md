# Plan: engine-choose-target

## Goal

After a player plays an attack card, the host picks who it hits. A target holding a defense gets the defense countdown, and anyone else is hit at once. Players who are out of the round can be picked, unless the attack card's own limit refuses them (Toll).

## Scope

- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards), Choosing a target: "Players who are out of the round are dimmed, but can still be picked unless the card's limit says otherwise."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "A player who is out of the round can still answer attacks with a defense".
- [cards.md, Card list](../scope/cards.md#card-list): Toll "Target must still be in the round", Block "Not twice in a row on one player". Both limits live in each card's `canTarget`, not here.
- Owner decision 20 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/actions/chooseTarget.ts`. Under the "Tests and stories" rule, also `src/engine/actions/chooseTarget.test.ts`.

## Not included

- No defense countdown logic: `startAttack` and `landAttack` in `src/engine/reaction.ts` (engine-reaction-window) open the window or land the attack.
- No card limits: Toll's "still in the round" and Block's "not twice in a row" are `canTarget` in `card-toll` and `card-block` (wave 5). Pressure's fixed next player is `card-pressure`'s choice.
- No way to cancel the choice and get the card back. A mistake is fixed with undo (storage-undo).
- No pause check for the host's pause, the menu or the peek: `engine-pause-gate` refuses `chooseTarget` in `reduce`.
- `targets` in `src/engine/view.ts` already lists the same players (`id !== player` and `canTarget`); it isn't touched.

## Steps

### 1. The `chooseTarget` handler

`src/engine/actions/chooseTarget.ts` default-exports `{ chooseTarget } satisfies ActionHandlers`. With `{ target, now, seed }`:

- Refused (state unchanged) when the phase is not `choosingTarget`, card details are open (`cardDetails !== null`, as `playDefense` does), `target` is the card's player (`phase.play.player`), or `target` isn't in `players`.
- Refused when `getCard(play.card)?.canTarget?.(state, play.player, target) === false`. No `canTarget` means anyone else.
- Otherwise `startAttack(state, { card: play.card, from: play.player, target, chain: [], roundsLeft: play.roundsLeft ?? null }, { now, seed })`. The attack keeps the played card's count (`engine-choice-types`), so a captured or returned Toll keeps it. `startAttack` replaces the `choosingTarget` phase with `reaction`, or lands the attack and sets `turn`.
- No out check: an out target is a valid pick and, holding a defense, gets the countdown like anyone.

`chooseTarget.test.ts` mocks `../cards` with a mutable map from `vi.hoisted` (as `reaction.test.ts` does): a fake `block` attack whose `play` is a `vi.fn`, and a fake `toll` whose `canTarget` refuses out players.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: choose the target of an attack`.

## State

No type changes. Uses phase `choosingTarget { play }`, `CardPlay.roundsLeft` and `Attack.roundsLeft` (added by `engine-choice-types`, a dependency), `Attack`, `ActionInput` `chooseTarget { target }`, `CardDefinition.canTarget`, and `startAttack` from `src/engine/reaction.ts`.

## Tests

`makeState()` (ana, bruno, carla, ana to play) with phase `{ kind: "choosingTarget", play: { player: "ana", card: "block" } }` and a turn timer started at 0. `meta = { now: 1000, seed: 4 }`.

- A target with no defense is hit at once: bruno holds `[double]` → `block`'s `play` called with `{ player: "ana", card: "block" }`, the meta and `{ kind: "target", target: "bruno" }`, an `attackHit` event, phase `turn`, no countdown.
- A target with a defense gets the countdown: bruno holds a face-down `shield` → phase `reaction` with `{ card: "block", from: "ana", target: "bruno", chain: [], roundsLeft: null }`, the shield face up, a `reaction` countdown owned by bruno, `block`'s `play` not called.
- An out player can be picked: bruno `out: true`, no defense → accepted, the attack lands on bruno.
- An out player can still defend: bruno `out: true` with a face-down `shield` → phase `reaction`.
- The attack keeps the played card's rounds left: phase with `play: { player: "ana", card: "toll", roundsLeft: 2 }`, target carla, who holds a face-down `capture` → `phase.attack.roundsLeft` 2. A play with no `roundsLeft` (an old literal) → `roundsLeft: null`.
- A card's own target rule can refuse a player: phase with `toll`, bruno `out: true` → the same object; carla in the round → accepted.
- A card's target rule gets the attacker and the target: `toll`'s `canTarget` called with `(state, "ana", "carla")`.
- The attacker can't target themselves: target `ana` → the same object.
- A player not in the game can't be targeted: target `zoe` → the same object.
- Refused outside the target step: phase `turn` → the same object; phase `choosingPosition` → the same object.
- Refused while card details are open → the same object.

## Risks and questions

- **Merge order.** Rebase on `engine-player-status` (no `status` in `Player` literals) and `engine-choice-types` (`roundsLeft` on `CardPlay` and `Attack`) before merging.
- **A card with no valid target.** If every other player is refused (Block with everyone just blocked, Toll with everyone out), the phase would wait forever. Each attack card's `canPlay` must refuse when it has no target; `card-block` and `card-toll` own that.

## Decisions for the owner

- `chooseTarget` is refused while card details are open. Why: the same as `playDefense` and `letAttackThrough`; every timer is paused under the modal. (default, scope silent)
- A picked target can't be undone except through undo: the card is already spent. Why: cards.md gives no cancel, and undo covers misclicks. (default, scope silent)
