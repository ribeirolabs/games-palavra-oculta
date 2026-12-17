# Plan: card-capture

## Goal

A player under attack plays Capture during the defense countdown: the attack is cancelled and the attack card goes into their hand, face up, with its rounds left if it is rare. If they already hold that card, the attack is still cancelled and the card is discarded. Capture never opens a full-hand choice, because the Capture played leaves room.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Capture: "Cancel an attack and keep the card that was used, with its remaining rounds if it is rare. If you already hold that card, the attack is still cancelled and the card is discarded."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Card Steal and Capture never need it: the card played leaves room for the one taken." and "A player can't hold two copies of the same card."
- Owner decision 24 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/capture.ts`. Under the "Tests and stories" rule, also `src/engine/cards/capture.test.ts`.

Reads `Attack.roundsLeft`, which `engine-choice-types` (a dependency) adds and `engine-choose-target` fills.

## Not included

- No countdown, events or removal of the Capture itself: `playDefense` does them and adds `attackDefended { defense: "capture" }` when `play` returns phase `turn`.
- No `cardEarned` event: defenses add no events of their own (engine-reaction-window contract), and `attackDefended` with `capture` tells `anim-attack-defend` the card moved.
- No attack cards: the tests use fake ones.

## Steps

### 1. The Capture card

`src/engine/cards/capture.ts` default-exports a `CardDefinition`: `id: "capture"`, `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.

- `canPlay(state, player)`: the phase is `reaction` and `phase.attack.target === player`. No out check.
- `play(state, { player })`: refuse (return the state) when the phase isn't `reaction`. Otherwise, with `attack = phase.attack`:
  - The player already holds `attack.card`: only `{ ...state, phase: { kind: "turn" } }`. The card is gone.
  - Otherwise append `{ card: attack.card, faceUp: true, roundsLeft: attack.roundsLeft ?? null }` to the player's hand (face up, since attack cards are never defenses, and with the count the card had when played), and set phase `turn`.
- The card goes straight into the hand, not through `giveCard`: the Capture has already left the hand, so it always has room and nothing waits.

`capture.test.ts` mocks `./index` so `getCard` returns the real Capture and fake `block` and `toll` attacks whose `play` is a `vi.fn`. Defense actions run through `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Capture card`.

## State

No type changes in this task. Reads `Attack.roundsLeft` (`engine-choice-types`). Uses `CardDefinition`, phase `reaction { attack }`, `HeldCard`.

## Tests

`makeState()`, ana to play, turn timer started at 0. Bruno holds a face-down `capture` and a `double`. The window opens with `startAttack(state, attack, { now: 1000, seed: 1 })` where `attack = { card: "block", from: "ana", target: "bruno", chain: [] }`; actions use `now: 2000`.

- Capture is registered: `getCard("capture")` has `type: "reaction"`, `timing: "defense"`, `needs: "nothing"`.
- Capture cancels the attack: bruno `playDefense { card: "capture" }` → `block`'s `play` never called, one `attackDefended { defense: "capture" }`, phase `turn`, countdown `null`, `reaction` reason gone, `turn.player` still ana.
- The attack card goes into the hand: → bruno's hand `[double, block]`, `block` face up with `roundsLeft: null`.
- No full-hand choice opens: bruno holds `capture`, `double` and `x-ray` (three cards) → hand `[double, x-ray, block]`, `pendingCards` empty, no `cardEarned` event.
- A card already held is discarded and the attack is still cancelled: bruno holds `capture` and `block` → phase `turn`, `block`'s `play` never called, bruno's hand `[block]` (one copy).
- A rare card keeps its count: attack `{ card: "toll", …, roundsLeft: 1 }` → bruno's `toll` has `roundsLeft: 1`.
- An attack with no count stays without one: attack with no `roundsLeft` field → the captured card has `roundsLeft: null`.
- Capture takes the card from a chained attack: the window opened on bruno for an attack with one `reverse` link from carla → bruno gets `block`.
- An out player can capture: bruno `out: true` → cancelled, card in hand.
- Capture can't be played outside an attack on its holder: `canPlay` false in phase `turn`, and false for carla when the attack targets bruno.

## Risks and questions

- **The count's path.** `playCard` reads it from the hand (`engine-choice-types`), `engine-choose-target` copies it into the attack, and `engine-attack-redirect` keeps it through its spread. If any of them drops it, a captured Toll never expires; the tests here use an attack literal, so `engine-choose-target`'s test covers the copy.
- **Merge order.** Rebase on `engine-player-status` (no `status` in `Player` literals) and `engine-choice-types`.
- **Mocking `./index` from inside `cards/`.** As in `card-shield`: if the partial mock is awkward, drop the fake attacks and check for no `attackHit` event instead.

## Decisions for the owner

- The captured card goes to the end of the hand, face up. Why: it is an attack card, so it was already public. (default, scope silent)
- Capturing makes no `cardEarned` event; `attackDefended` with `capture` is the only one. Why: the reaction-window contract keeps defense events in `playDefense`, and one event avoids two animations. (default)
