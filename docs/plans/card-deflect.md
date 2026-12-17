# Plan: card-deflect

## Goal

A player under attack plays Deflect during the countdown, and the host sends the attack to another player, never back to whoever sent it. The new target gets their own countdown if they hold a defense. The admin only lists players the attack can really go to, and Deflect can't be played when there is nobody.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Deflect: "Send an attack to another player you choose, other than the attacker. They can answer with their own defense."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): chaining, "a reversed or deflected attack counts as a new attack".
- [cards.md, Hand rules](../scope/cards.md#hand-rules): an out player can still defend.
- [engine-attack-redirect plan](engine-attack-redirect.md), Risks: the view's redirect targets and Deflect with nobody to send to.

## Files owned

From the roadmap: `src/engine/cards/deflect.ts`, `src/engine/view.ts` (the `choosingRedirectTarget` branch of `targets`). Under the "Tests and stories" rule, also `src/engine/cards/deflect.test.ts`. The view test lives there too, so `src/engine/view.test.ts` is not touched.

## Not included

- No redirect handling: `playDefense` turns phase `choosingRedirectTarget` into an `attackRedirected` event and keeps the `reaction` reason on; `chooseRedirectTarget` checks the pick (`target !== attack.from` and `canRedirectTo`) and opens the new countdown.
- No attack cards: the tests use fakes.
- No screen: `wire-reaction`.

## Steps

### 1. The Deflect card

`src/engine/cards/deflect.ts` default-exports a `CardDefinition`: `id: "deflect"`, `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.

- `canPlay(state, player)`: phase `reaction`, `phase.attack.target === player`, and some player `p` passes `p.id !== attack.from && canRedirectTo(state, attack, p.id)` (from `src/engine/redirect.ts`). No out check.
- `play(state)`: in phase `reaction`, `{ ...state, phase: { kind: "choosingRedirectTarget", attack: state.phase.attack } }`. Otherwise `state`. No events: `playDefense` adds them.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Deflect card`.

### 2. The admin's redirect targets

In `src/engine/view.ts`, the `choosingRedirectTarget` branch of `targets` becomes `ids.filter((id) => id !== from && canRedirectTo(state, phase.attack, id))`. `canRedirectTo` already leaves out the deflector and missing players, and applies the attack card's `canTarget` from the deflector. Import it from `./redirect`. This also makes `playerLeaves`' dead-end check (which reads `hostView(state).targets`) agree with the handler.

Check as above. Commit: `fix: list only redirect targets the attack card allows`.

## State

No type changes. Uses phases `reaction` and `choosingRedirectTarget`, `canRedirectTo`, `HostView.targets`.

## Tests

`deflect.test.ts` mocks `./index` so `getCard` returns the real Deflect and Shield, a fake `block` attack whose `play` is a `vi.fn`, and a fake `toll` whose `canTarget` refuses out players (every other id is its real file). Four players, ana to play, turn timer started at 0. Bruno holds a face-down `deflect`. `open(attack)` = `startAttack(state, attack, { now: 1000, seed: 1 })`; actions use `now: 2000`. `block = { card: "block", from: "ana", target: "bruno", chain: [] }`.

- Deflect is registered: `getCard("deflect")` has `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.
- Deflect opens the redirect step: bruno `playDefense deflect` → phase `choosingRedirectTarget { attack: block }`, deflect gone from bruno's hand, one `attackRedirected { defense: "deflect" }`, the `reaction` reason still on, `block`'s `play` not called.
- The attacker can't be chosen: then `chooseRedirectTarget ana` → the same object.
- The host view lists everyone but the attacker and the deflector: → `hostView(state).targets` is `["carla", "dora"]`.
- The new target can defend: carla holds a face-down `shield`, `chooseRedirectTarget carla` → phase `reaction` with target carla, from bruno, one `deflect` link; carla's shield face up; a new countdown owned by carla.
- The new target with no defense is hit: `chooseRedirectTarget dora` → `block`'s `play` called with `{ player: "bruno", card: "block" }` and target dora, phase `turn`, `reaction` reason gone.
- The host view leaves out a target the attack card refuses: `toll` from ana on bruno, carla `out: true` → after the Deflect, `targets` is `["dora"]`, and `chooseRedirectTarget carla` returns the same object.
- Deflect can't be played with nobody to send to: three players, `toll` from ana on bruno, carla `out: true` → `canPlay(state, "bruno")` false, `playDefense deflect` returns the same object, and `hostView(state).playable` doesn't list it.
- Deflect can't be played in a two-player game: ana and bruno only → `canPlay` false.
- After a Reverse, the attacker Deflect avoids is whoever sent it last: the window opened on ana for `redirectAttack(block, "reverse", "ana")` (from bruno), ana holds `deflect` → after her Deflect, `targets` is `["carla", "dora"]`.
- An out player can deflect: bruno `out: true` → phase `choosingRedirectTarget`.
- Deflect can't be played outside an attack on its holder: `canPlay` false in phase `turn`, and false for carla when the attack targets bruno.

## Risks and questions

- **Mocking `./index` from inside `cards/`.** `view.ts`, `redirect.ts` and `playDefense.ts` import the same module. As in `card-shield`, if the partial mock is awkward, swap the fake `toll` for a real card's limit once `card-toll` or `card-block` has merged.
- **Shared file.** `src/engine/view.ts` changes in this task only; no other wave-5 task owns it.

## Decisions for the owner

- Deflect can't be played when nobody can receive the attack (every other player is refused by the attack card). The player can still use another defense or let it through. Why: otherwise the game waits for a pick that can't be made. (default, scope silent)
- **Owner flag:** in a two-player game Deflect is never playable. The only other player is the attacker, whom Deflect can't choose, so a face-down Deflect there is a dead card (it still shows as a defense and can be stolen once revealed). Confirm, or say what Deflect should do with two players. (default, follows the scope's "other than the attacker")
