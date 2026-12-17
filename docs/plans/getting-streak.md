# Plan: getting-streak

## Goal

A player whose streak reaches the length set in the lobby (3 by default, up to 5) earns an uncommon card, rare 1 time in 3, never a defense, and the streak goes back to 0, so a long run earns more than one card. With the card shop on there are no streak cards.

## Scope

- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Streak row: "The streak then goes back to 0 and starts counting again, so a long run can earn more than one card." Card: "Uncommon, with a chance of rare. Proposed: 1 in 3". With the shop on: "Off".
- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): "The shop replaces streak cards".
- [rules.md, Streaks](../scope/rules.md#streaks): letters and correct guesses add to the streak.
- [cards.md, X-Ray](../scope/cards.md#card-list): "The reveal doesn't count toward the streak, and doesn't reset it."

## Files owned

From the roadmap: `src/engine/getting/streak.ts`. Under the "Tests and stories" rule, also `src/engine/getting/streak.test.ts`, which replaces the placeholder test.

## Not included

- No counting. `engine-call-letter` and `engine-guess-word` add 1 to `player.streak`, then call `afterReveal` (`getting/index.ts`), which calls `streakCard`. `engine-pass-turn` and `engine-turn-order` reset it.
- No shop check here: `afterReveal` already skips `streakCard` with the shop on (tested in `getting/index.test.ts`). This plan adds one test through `afterReveal` to prove the rule end to end.
- No tray. `ui-streak-tray` draws it, and `engine-public-view` hides the streak with the shop on.

## Steps

### 1. Give the streak card and reset the streak

`src/engine/getting/streak.ts`: replace the placeholder body, keep the `GiveCardsOnReveal` type.

- Find `reveal.player` in `state.players`. If missing, or `player.streak < state.settings.streakLength`, return the state unchanged.
- Otherwise set that player's `streak` to 0, then draw `drawCard({ odds: { uncommon: 1 - config.streakRareChance, rare: config.streakRareChance }, only: "notDefense" }, cardsOf(state, player.id), createRng(meta.seed, "streak"))` and pass a non-null card to `giveCard(…, "streak")`. `only: "notDefense"` keeps Reverse and Capture out, so a face-down streak card never gives away which defense it is.
- No check on `reveal.source`: X-Ray never changes the streak, and the streak is reset each time it reaches the length, so an X-Ray reveal can't find it at the length.

`src/engine/getting/streak.test.ts`: the tests below, replacing "gives no card yet".

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Used as they are: `GiveCardsOnReveal`, `afterReveal` (`getting/index.ts`), `Reveal`, `Player.streak`, `Settings.streakLength`, `config.streakRareChance`, `drawCard`, `cardsOf`, `giveCard`, `createRng`.

## Tests

`streak.test.ts`. Tests that need exact random values mock `../rng` so `createRng` returns `seq(…)` (fixed values in order), as in `deck.test.ts`. `reveal` is `{ player: "ana", positions: [0], source: "letter" }`.

- A streak of 3 earns a card: length 3, ana at streak 3 → one card in ana's hand with `source: "streak"` in the `cardEarned` event, ana's streak 0.
- No card before the length: streak 2 → state unchanged (`toBe`).
- A length of 5 waits for 5: length 5, streak 3 → unchanged; streak 5 → a card and streak 0.
- A long run earns two cards: length 3, streak 3 → card; set streak to 3 again on the result → a second, different card, streak 0.
- The streak card is uncommon or rare at 1 in 3: `seq(0.66, 0)` → an uncommon card; `seq(0.67, 0)` → a rare card.
- Never a common card: sweep seeds 1 to 300 → no card in `config.rarity.common`.
- A streak card is never a defense: sweep seeds 1 to 300 → no card in `defenses` (`deck.ts`), and `drawCard` gets `only: "notDefense"`.
- A correct guess can complete a streak: `source: "guess"`, streak 3 → a card.
- Only the revealing player earns: bruno at streak 3, reveal by ana at streak 3 → only ana gets a card, bruno's streak stays 3.
- A full hand gets the card as waiting: ana holds 3 cards → the card is in `pendingCards`, streak 0.
- No copy of a held card: ana holds `double`, `seq(0, 0.1)` (uncommon, would be `double`) → a different card.
- The streak resets even when no card is left: `../deck` mocked to return `null` → no card, streak 0.
- No streak cards with the shop on: `afterReveal` with `settings.shop: true`, ana at streak 3 → no `cardEarned` with `source: "streak"`.

## Risks and questions

- **The prize test file mocks nothing.** The shop-on test goes through `afterReveal`, so it also runs `prizeCard`. With no `prizePosition` in the fixture's round it gives nothing, now and after `getting-prize`.
- **Order with the prize card (G34)** stays in `getting/index.ts`. Not touched here.

## Decisions for the owner

- Changed by product-manager: a streak card is never a defense (`only: "notDefense"`). Why: a face-down streak card could only be Reverse or Capture, the same leak the shop rules out for its common and uncommon options.
- The streak goes back to 0 even when no card is left to give. Why: "The streak then goes back to 0" has no condition. (confirmed by product-manager)
- When the drawn level has no card left for the player, the card comes evenly from every allowed card in uncommon and rare, not by their 2 in 3 odds. Why: that is `engine-deck`'s fallback ("any card the trigger allows"), already merged. (confirmed by product-manager)
