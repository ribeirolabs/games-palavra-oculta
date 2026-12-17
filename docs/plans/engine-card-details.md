# Plan: engine-card-details

## Goal

When the host clicks any card in a hand, its details open, in split mode on the admin and the TV at once, and every timer stops until the host closes them. A face-down defense opens as "a defense" and is never named.

## Scope

- [screens.md, Card details](../scope/screens.md#card-details): "Clicking any card opens a modal …", "In split mode, the host clicks the card in the admin panel and the modal also opens on the TV", "The host closes it from the admin panel, with a button or the Esc key", "The turn timer and every other countdown pause while the modal is open."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "Details modal: clicking a face-down card only explains that it is one of the defense cards." and "Host: the admin panel also shows it face down".
- [Roadmap, Timers and pauses](roadmap.md#file-structure-that-keeps-tasks-apart): each window adds and removes its own reason.

## Files owned

From the roadmap: `src/engine/actions/cardDetails.ts`. Under the "Tests and stories" rule, also `src/engine/actions/cardDetails.test.ts`.

## Not included

- Masking. `GameState.cardDetails` holds only `{ owner, index }`, never a card id, and `engine-public-view` turns a face-down card into a `FaceDownCard` in every view. The modal's text for a defense is `ui-card-details` and `i18n-cards`.
- The modal, its Esc key and the mirror on the TV: `ui-card-details`, `wire-card-details`, `single-fallbacks`. Both tabs read the same record, so opening it in the engine is what opens it on the TV.
- Details for a card outside a hand (a waiting full-hand card, the attack card in a countdown, a shop option). `CardDetails` points into a hand. A type change before `wire-incoming-card` lets the waiting card and the countdown's attack card open details (roadmap note on that row).
- Closing the details when a hand changes under them. `playCard` and the defense actions refuse while details are open (their plans); the others are listed under Risks.

## Steps

### 1. Open and close

In `src/engine/actions/cardDetails.ts`, default-export `{ openCardDetails, closeCardDetails } satisfies ActionHandlers`:

- `openCardDetails { owner, index, now }`:
  - No player `owner`, or `index` is not an integer in `0 … hand.length - 1`: return the state unchanged.
  - The same card is already open (`owner` and `index` equal): return the state unchanged.
  - Otherwise set `cardDetails: { owner, index }` and `setPauseReason(…, 'cardDetails', true, now)`. Opening another card while one is open replaces it, and the reason stays set once, so the timers keep their remaining time.
  - The card itself is untouched: a face-down defense stays face down.
- `closeCardDetails { now }`:
  - `cardDetails` is `null`: return the state unchanged.
  - Otherwise `cardDetails: null` and `setPauseReason(…, 'cardDetails', false, now)`. Timers resume only if no other reason holds them.
- No phase check: any card in a hand can be opened in any phase, including the full-hand choice, a countdown and round end. The lobby has no cards, so the index check refuses it.

Write `src/engine/actions/cardDetails.test.ts`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: open and close card details with their own pause`.

## State

No type changes. Uses `ActionInput` `{ type: 'openCardDetails'; owner; index }` and `{ type: 'closeCardDetails' }`, `GameState.cardDetails: CardDetails | null`, `pauseReasons`, the `cardDetails` reason, and `setPauseReason` from `src/engine/timer.ts`.

## Tests

In `src/engine/actions/cardDetails.test.ts`, each named after its rule. States come from `makeState` (`src/fixtures/index.ts`) with hands built from `toHeldCard` (`src/engine/hand.ts`), and timers from `startTimer` at `now: 0`. Actions carry `seed: 0`.

- Opening a card pauses every countdown: turn timer of 60000 and a `shop` countdown of 15000, open ana's card 0 at 5000 → `cardDetails: { owner: 'ana', index: 0 }`, `pauseReasons: ['cardDetails']`, turn timer 55000 left, countdown 10000 left, both `endsAt: null`.
- Closing resumes them: then close at 9000 → `cardDetails: null`, no reasons, turn timer `endsAt: 64000`, countdown `endsAt: 19000`.
- A face-down card opens as "a defense": bruno holds a face-down `shield`, open bruno 0 → accepted, `cardDetails` is `{ owner: 'bruno', index: 0 }` with no card id, and the shield is still face down.
- Opening another card replaces it: open ana 0, then carla 1 → `cardDetails: { owner: 'carla', index: 1 }`, `pauseReasons` has `cardDetails` once, remaining times unchanged.
- Opening the open card again changes nothing → the same object.
- Only a card in a hand opens: unknown owner, `index: -1`, `index` equal to the hand's length and `index: 0.5` → the same object.
- Closing with nothing open changes nothing → the same object.
- Closing keeps the host's pause: `manual` set, open, close → turn timer still paused, `pauseReasons: ['manual']`.
- Details during the defense countdown: `reaction` reason set (turn timer paused) and a `reaction` countdown running, open → countdown paused; close → countdown resumes, turn timer still paused by `reaction`.
- Details during the pause after a miss pause its countdown too: the same with `afterMiss`.
- Details open while a full-hand card waits: a pending card for ana, open ana 2 → accepted.
- Details open at round end: phase `roundEnd`, no timers → accepted, reason recorded.

## Stories

None. This task has no component.

## Risks and questions

- **A hand that changes under open details.** `cardDetails` is an index, so if the card at that index leaves the hand, the modal shows the next card or nothing. `playCard`, `playDefense` and `letAttackThrough` refuse while details are open (their plans). `resolveIncomingCard` (merged) doesn't; the screens close the details before the full-hand choice, and `ui-card-details` must handle an index past the end by showing nothing.
- **Undo.** Opening and closing are actions, so they set `lastAction` and add Undo history, like `setPause`. `wire-undo` (Q1) decides whether Undo skips them.

## Decisions for the owner

- For now only cards in a hand can be opened in the engine. Why: `CardDetails` (merged) is `{ owner, index }` into a hand, and changing it is a type task. (confirmed by product-manager, who added that a type change before `wire-incoming-card` must let the waiting full-hand card and the countdown's attack card open details)
- Clicking another card while details are open switches to it, without closing first. Why: there is one modal, and switching keeps the timers paused with the same remaining time. (confirmed by product-manager)
