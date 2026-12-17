# Plan: getting-starting-hand

## Goal

When a game starts, every player gets two random cards, or one with the card shop on. They are common 2 times in 3 and uncommon 1 time in 3, never rare and never two of the same card. Defenses come in face down.

## Scope

- [getting-cards.md, Starting hand](../scope/getting-cards.md#starting-hand): "Each card is common 2 times in 3 and uncommon 1 time in 3 … With the card shop on, they draw one card instead of two." Rare cards are left out.
- [cards.md, Hand rules](../scope/cards.md#hand-rules): no two copies of one card.
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): defenses are dealt face down.

## Files owned

From the roadmap: `src/engine/getting/starting-hand.ts`. Under the "Tests and stories" rule, also `src/engine/getting/starting-hand.test.ts`, which replaces the placeholder test.

## Not included

- No call site. `dealStartingHands` in `src/engine/getting/index.ts` already points at `startingHand`, and `engine-create-game` and `engine-play-again` call it.
- No clearing of old hands. `playAgain` empties hands before dealing.
- No new odds or counts: `config.startingHand` and `config.startingHandOdds` are already in `src/engine/config.ts`.

## Steps

### 1. Deal the starting hands

`src/engine/getting/starting-hand.ts`: replace the placeholder body, keep the `GiveCards` type.

- `const count = config.startingHand[state.settings.shop ? "withShop" : "default"]`.
- `const rng = createRng(meta.seed, "starting-hand")` (`src/engine/rng.ts`), one generator for the whole deal.
- For each player in `state.players` order, `count` times: `drawCard({ odds: config.startingHandOdds }, cardsOf(state, player.id), rng)` (`src/engine/deck.ts`, `src/engine/hand.ts`), then `giveCard(state, player.id, card, "start")` if the card isn't `null`. Passing the updated state each time makes `cardsOf` leave out the card just dealt, so the two cards differ.
- `deck.ts` already keeps the fallback inside common and uncommon, so a rare card can't come in even if a level runs out.

`src/engine/getting/starting-hand.test.ts`: the tests below, replacing "gives no card yet".

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Used as they are: `GiveCards` (`getting/index.ts`), `drawCard` (`deck.ts`), `cardsOf`, `giveCard` (`hand.ts`), `createRng` (`rng.ts`), `config.startingHand`, `config.startingHandOdds`, `config.rarity`. `giveCard` adds one `cardEarned` event with `source: "start"` per card and moves `nextId`.

## Tests

`starting-hand.test.ts`. Most tests use the real generator over many seeds ("sweep": seeds 1 to 300). The odds test wraps `drawCard` with `vi.mock("../deck", …)` so it can read the pool it was called with, and still returns the real draw.

- Each player gets 2 cards with the shop off: `makeState()` with empty hands → every hand has 2 cards, `pendingCards` empty.
- Each player gets 1 card with the shop on: `settings.shop: true` → every hand has 1 card.
- No rare card in a starting hand: sweep → no card in `config.rarity.rare`.
- No two copies in one hand: sweep → the 2 cards of each hand always differ.
- The draw uses the 2 in 3 common odds: `drawCard` called with `{ odds: config.startingHandOdds }` and no `only`, once per card.
- Common and uncommon both come up: sweep → both levels appear (catches a pool that drops a level).
- A defense is dealt face down: sweep until a hand holds a defense → that card has `faceUp: false`, every other card `faceUp: true`.
- The same seed deals the same hands: two calls with `{ now: 0, seed: 7 }` → equal states.
- Each card dealt is announced: 3 players, shop off → 6 `cardEarned` events with `source: "start"` and `fullHand: false`.
- Eight players each get their cards: 8 players → 16 cards, every hand of 2 distinct cards.

## Risks and questions

- **Animations on the deal.** `giveCard` adds a `cardEarned` event per card, so `createGame` produces 2 per player. `anim-earn-card` may want to skip `source: "start"`, or play them as the deal. That is its plan's call.
- **Tests depend on `engine-deck`'s pool shape.** If `Pool` changes, the odds test changes with it.

## Decisions for the owner

None. The owner's 2 in 3 answer (G23) covers the open point.
