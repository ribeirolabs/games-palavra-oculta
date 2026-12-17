# Plan: card-reverse

## Goal

A player under attack plays Reverse during the countdown, and the attack goes back to whoever sent it last: the original attacker, or after a Deflect the deflector. That player can answer with their own defense in a new countdown.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Reverse: "Send an attack back to the player who used it. They can answer with their own defense."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "Chaining" and "Reverse after Deflect: the attack goes back to the player who deflected it, not to the original attacker."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): an out player can still defend.
- [engine-attack-redirect plan](engine-attack-redirect.md), Risks: Reverse onto a refused player.

## Files owned

From the roadmap: `src/engine/cards/reverse.ts`. Under the "Tests and stories" rule, also `src/engine/cards/reverse.test.ts`.

## Not included

- No countdown, event or landing: `playDefense` sees phase `reaction` with a new attack, adds `attackRedirected` and calls `startAttack`, which opens the new target's countdown or lands the attack.
- No attack cards: the tests use fakes.
- No screen: `wire-reaction`.

## Steps

### 1. The Reverse card

`src/engine/cards/reverse.ts` default-exports a `CardDefinition`: `id: "reverse"`, `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.

- `canPlay(state, player)`: phase `reaction`, `phase.attack.target === player`, and `canRedirectTo(state, attack, attack.from)` (from `src/engine/redirect.ts`). That refuses a Reverse the attack card's limit forbids, such as a Toll back to a sender who is out. No out check on the player.
- `play(state)`: in phase `reaction`, `{ ...state, phase: { kind: "reaction", attack: redirectAttack(attack, "reverse", attack.from) } }`. Otherwise `state`. Since `from` is whoever sent it last, this goes to the deflector after a Deflect.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Reverse card`.

## State

No type changes. Uses phase `reaction`, `redirectAttack`, `canRedirectTo`, `ChainLink`.

## Tests

`reverse.test.ts` mocks `./index` so `getCard` returns the real Reverse and Shield, a fake `block` attack whose `play` is a `vi.fn`, and a fake `toll` whose `canTarget` refuses out players. Ana, bruno and carla, ana to play, turn timer started at 0. Bruno holds a face-down `reverse`. `open(attack)` = `startAttack(state, attack, { now: 1000, seed: 1 })`; actions use `now: 2000`. `block = { card: "block", from: "ana", target: "bruno", chain: [] }`.

- Reverse is registered: `getCard("reverse")` has `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.
- Reverse sends the attack back to the attacker: bruno `playDefense reverse` (ana holds nothing) → `block`'s `play` called with `{ player: "bruno", card: "block" }` and target ana, one `attackRedirected { defense: "reverse" }`, one `attackHit` with `chain: [{ by: "bruno", defense: "reverse", to: "ana" }]`, phase `turn`, `reaction` reason gone.
- Reverse is used up: → bruno's hand has no `reverse`.
- The attacker can defend a reversed attack: ana holds a face-down `shield` → phase `reaction` with target ana and from bruno, ana's shield face up, a new countdown owned by ana ending at 7000; ana plays `shield` → `block`'s `play` never called.
- Reverse after Deflect goes to the deflector: the window opened on carla for `redirectAttack(block, "deflect", "carla")`, carla holds `reverse`, bruno holds a face-down `shield` → after carla's Reverse the target is bruno, not ana, and bruno gets the countdown with his shield face up.
- A chain ends when nobody answers: ana also holds `reverse` → she sends it back to bruno, who has no defense left → `block`'s `play` called with target bruno and two links.
- Reverse can't send an attack where its card refuses it: the window opened on carla for a `toll` deflected by bruno, bruno `out: true` → `canPlay(state, "carla")` false and `playDefense reverse` returns the same object.
- An out player can reverse: bruno `out: true` with `block` → the attack goes to ana.
- Reverse can't be played outside an attack on its holder: `canPlay` false in phase `turn`, and false for carla when the attack targets bruno.

## Risks and questions

- **Mocking `./index` from inside `cards/`.** As in `card-shield`. If it is awkward, drop the fake `block` and check for the `attackHit` event instead of the `play` call.
- **Merge order.** Doesn't need `card-deflect`: the deflected attack is built with `redirectAttack`.

## Decisions for the owner

- Reverse can't be played when the attack card refuses the sender (a Toll back to a sender who is out, a Block back to a player who just lost a turn). The player can still use another defense or let it through. Why: cards.md calls a reversed attack "a new attack", so the card's limit applies (as the engine-attack-redirect plan assumed). (default, scope silent)
