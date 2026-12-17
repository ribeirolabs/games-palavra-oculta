# Plan: card-shield

## Goal

A player under attack plays Shield during the defense countdown, and the attack is cancelled: it has no effect, the Shield is gone from their hand, and the attacker's turn goes on.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Shield: "Cancel an attack."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): the target chooses whether to use a revealed defense during the countdown, also after zero, before the host lets it through.
- [cards.md, Hand rules](../scope/cards.md#hand-rules): a player who is out can still answer attacks with a defense.

## Files owned

From the roadmap: `src/engine/cards/shield.ts`. Under the "Tests and stories" rule, also `src/engine/cards/shield.test.ts`.

## Not included

- No countdown, events or hand removal: `playDefense` (`src/engine/actions/playDefense.ts`) checks the target holds the card, removes it, stops the countdown, adds `attackDefended` and clears the `reaction` reason when the card's `play` returns phase `turn`.
- No attack cards: the tests use a fake one.
- No animation: `anim-attack-defend`.

## Steps

### 1. The Shield card

`src/engine/cards/shield.ts` default-exports a `CardDefinition`: `id: "shield"`, `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.

- `canPlay(state, player)`: the phase is `reaction` and `phase.attack.target === player`. No out check: an out player can still defend.
- `play(state)`: `{ ...state, phase: { kind: "turn" } }`. That is the "cancelled" result in the `playDefense` contract (engine-reaction-window); the attack card's `play` never runs. No events of its own.

`shield.test.ts` mocks `./index` so `getCard` returns the real Shield and a fake `block` attack whose `play` is a `vi.fn` (real files for every other id). Defense actions run through `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Shield card`.

## State

No type changes. Uses `CardDefinition`, phase `reaction { attack }` and the `playDefense` contract.

## Tests

`makeState()`, ana to play, turn timer started at 0. Bruno holds a face-down `shield` and a `double`. The window opens with `startAttack(state, { card: "block", from: "ana", target: "bruno", chain: [] }, { now: 1000, seed: 1 })`; actions use `now: 2000`.

- Shield is registered: `getCard("shield")` has `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.
- Shield cancels an attack: bruno `playDefense { card: "shield" }` → `block`'s `play` never called, no `attackHit` event, one `attackDefended { defense: "shield" }`, phase `turn`.
- Shield is used up: → bruno's hand is `[double]`.
- The attacker's turn goes on: → `turn.player` still ana, countdown `null`, `reaction` reason gone, the turn timer running again.
- Shield works after the countdown's zero: `playDefense` at `now: 9000` → cancelled.
- An out player can shield: bruno `out: true` → cancelled.
- Shield cancels a chained attack: the window opened on bruno for an attack with one `reverse` link from carla → cancelled, `block`'s `play` never called.
- Shield can't be played outside an attack on its holder: `canPlay` false in phase `turn`, and false for carla when the attack targets bruno.
- Shield can't be played from the turn: ana holds `shield`, `playCard { player: "ana", card: "shield" }` in phase `turn` → the same object.

## Risks and questions

- **Merge order.** Rebase on `engine-player-status` (no `status` in `Player` literals).
- **Mocking `./index` from inside `cards/`.** `playDefense` imports `../cards`, the same module. If the partial mock proves awkward, the fake `block` can be dropped: with no `block` file `landAttack` just closes the window, and "never called" becomes "no `attackHit` event".
