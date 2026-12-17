# Plan: getting-prize

## Goal

A player who reveals the starred position earns an Advantage card: common 60%, uncommon 30%, rare 10%, never an attack or a defense. An X-Ray reveal earns nothing. When the same letter also completes a streak, the streak card comes first; if it waits for a full-hand choice, the prize card is drawn only after that choice, leaving out the hand as it is then.

## Scope

- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Prize position: "Revealing its letter earns a card, unless it is revealed with X-Ray." Card: "A random Advantage card, never an attack or a defense. … Proposed: 60% common, 30% uncommon, 10% rare". With the shop on: "Same".
- [getting-cards.md](../scope/getting-cards.md#earning-cards): "If one letter hits the prize position and also completes a streak, the player gets both cards. The streak card comes first. The prize card is drawn after any full-hand choice for it, so it leaves out the hand as it is then."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): no two copies; a full hand waits for the choice.
- [cards.md, Card list](../scope/cards.md#card-list), Curse: a cursed letter "still counts for streaks and the prize position".
- Owner decision 26 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/getting/prize.ts`. Under the "Tests and stories" rule, also `src/engine/getting/prize.test.ts` (replacing the placeholder test).

## Not included

- No call site: `engine-call-letter` and `engine-guess-word` call `afterReveal` (`src/engine/getting/index.ts`), which already runs the streak card first and then `prizeCard`.
- No resuming: `engine-resume-after-choice` (wave 5) reads the held-back marker after the last full-hand choice and calls `drawPrize` from here.
- No X-Ray rule: `card-x-ray` sets `round.prizeLost` and never calls `afterReveal`. This task still refuses an `x-ray` reveal.
- No `prize: true` on the `letterRevealed` event: the letter's action sets it.

## Steps

### 1. Draw the prize card

`src/engine/getting/prize.ts`:

- `export function drawPrize(state: GameState, player: PlayerId, meta: ActionMeta): GameState`: `drawCard({ odds: config.prizeOdds, only: "advantage" }, cardsOf(state, player), createRng(meta.seed, "prize"))`, then `giveCard(state, player, card, "prize")`, or the state unchanged when the draw is `null`. A full hand gets the card as waiting, through `giveCard`.
- `prizeCard: GiveCardsOnReveal` (same name and type as the placeholder) returns the state unchanged when: there is no round, `round.prizePosition` is `null`, `round.prizeLost` is true, `reveal.source === "x-ray"`, or `reveal.positions` doesn't include the prize position. Otherwise `drawPrize(state, reveal.player, meta)`.

`prize.test.ts` mocks `../rng` and `../deck` as `streak.test.ts` does (`fixed.values` and a `vi.fn` around the real `drawCard`).

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: give a card for the prize position`.

### 2. Hold the prize back behind a waiting card

In `prizeCard`, before drawing: when `state.pendingCards` has a card for `reveal.player`, don't draw. Append `{ kind: "prizeDraw", player: reveal.player }` to `heldBack` (`state.heldBack ?? []`, the `HeldBack` marker from `engine-choice-types`) and return.

`drawPrize` stays exported for `engine-resume-after-choice`, which draws it once the choice is made, from the hand as it is then.

Check: the four commands pass.

Commit: `feat: hold the prize draw back while a card waits`.

## State

No type changes here. Writes the held-back marker `engine-choice-types` adds to `GameState`. Uses `Reveal`, `GiveCardsOnReveal`, `drawCard` and `Pool` (`src/engine/deck.ts`), `cardsOf` and `giveCard` (`src/engine/hand.ts`), `createRng`, `config.prizeOdds`.

New export: `drawPrize(state, player, meta)`.

## Tests

`makeState()` with `round: makeRound({ prizePosition: 4 })` (the D in "pão de queijo"), ana revealing, `reveal = { player: "ana", positions: [4], source: "letter" }`, `meta = { now: 0, seed: 1 }`. `earned(state)` reads the `cardEarned` event with `source: "prize"`.

- Revealing the prize position earns a card: → one `cardEarned` with `source: "prize"`, the card in ana's hand.
- Revealing another position earns nothing: `positions: [0]` → the same object.
- A round with no prize position earns nothing: `prizePosition: null` → the same object.
- An X-Ray reveal earns nothing: `source: "x-ray"` → the same object.
- A prize lost to X-Ray earns nothing later: `prizeLost: true`, `source: "letter"` → the same object.
- A correct guess that reveals the star earns the card: `source: "guess"`, positions including 4 → a prize card.
- The prize card is common 60%, uncommon 30%, rare 10%: `fixed.values` `[0.59, 0]` → a common Advantage card (`remove-1-letter` or `second-chance`); `[0.61, 0]` → uncommon (`double`, `x-ray`, `extra-life`); `[0.89, 0]` → uncommon; `[0.91, 0]` → rare (`all-or-nothing`, `remove-3-letters`).
- Never an attack or a defense: seeds 1 to 300 → every card has `cardType` `advantage`; `drawCard` called with `only: "advantage"`.
- No copy of a held card: ana holds `double`, values that would draw `double` → another uncommon Advantage card.
- A full hand gets the prize card as waiting: ana holds three cards → hand unchanged, one pending card with `source: "prize"`, `cardEarned` with `fullHand: true`.
- A rare prize card counts its 3 rounds from now: `[0.95, 0]` → `roundsLeft: config.rareExpiryRounds`.
- Only the revealing player earns: `reveal.player: "bruno"` → bruno's hand, not ana's.
- The prize card is given with the shop on: `settings.shop: true` through `afterReveal` → a prize card.
- Both cards when the letter also completes a streak: ana at `streak: 3`, through `afterReveal` → two `cardEarned` events, `streak` first, then `prize`, both in ana's hand.
- The prize draw is held back when the streak card waits: ana holds three cards, `streak: 3`, through `afterReveal` → one pending card (`source: "streak"`), no prize `cardEarned`, `heldBack` is `[{ kind: "prizeDraw", player: "ana" }]`.
- A card already waiting holds the prize back too: ana's hand has room but a pending card exists for ana → no draw, the same `prizeDraw` entry.
- A held-back draw keeps what was already held back: `heldBack: [{ kind: "shopOrRoundStart" }]` → both entries, the prize draw last.
- Another player's waiting card doesn't hold it back: a pending card for bruno → ana gets the prize card.
- The held-back draw leaves out the hand as it is then: `drawPrize` on a hand of `[double, x-ray]` with values that would draw `double` → a card other than `double` and `x-ray`.
- The same seed gives the same card, whatever the time: `{ now: 0, seed: 5 }` and `{ now: 777, seed: 5 }` → equal states.

## Risks and questions

- **The shared marker.** `engine-choice-types` defines `HeldBack`; `engine-next-round` and `engine-resume-after-choice` read it too. Merge after `engine-choice-types`.
- **Callers pass only new positions.** `prizeCard` trusts that `reveal.positions` holds positions revealed by this action. A position is revealed once, so the prize can't be earned twice as long as callers follow that.
- **Stale comment.** `afterReveal` in `src/engine/getting/index.ts` still calls the streak-first order "a placeholder (G34)"; owner decision 26 settled it. The file isn't owned here.

## Decisions for the owner

- A correct word guess that reveals the starred position earns the prize card. Why: the only exception the scope names is X-Ray. (default, scope silent)
- The prize draw is held back whenever the player has any card waiting for a full-hand choice, not only a streak card from the same letter. Why: "the prize card is drawn after any full-hand choice", and drawing earlier would not leave out the hand as it is then. (default)
