# Plan: engine-deck

## Goal

Every way of getting a card (starting hand, streak, prize, last place, shop) draws through one function. It picks the level by the odds the caller gives, then a card at random within that level, optionally only Advantage cards, only defenses or no defenses, and never a card the player already has. If that level has nothing left for the player, it takes any other card the draw allows, and if there is none, no card. Players see the right kind of card show up, at the proposed odds, and never a second copy.

## Scope

- [cards.md, Rarity](../scope/cards.md#rarity): the three levels, "Within a level, cards are drawn at random."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Cards a player already holds are left out of every draw. The level is still picked by its odds; if that level has no card left for the player, the draw takes any card the trigger allows that they don't hold. If there is none, they get no card."
- [cards.md, Card list](../scope/cards.md#card-list): which cards are Advantage, and the four defenses.
- [getting-cards.md](../scope/getting-cards.md): the callers' odds (streak 1 in 3 rare, prize 60/30/10 and "never an attack or a defense", last place, shop "Mystery": "The defense option follows rarity … Common and uncommon never give a defense here").

## Files owned

From the roadmap: `src/engine/deck.ts`. Under the "Tests and stories" rule, also `src/engine/deck.test.ts`.

## Not included

- No card into a hand. The caller passes the result to `giveCard` (`src/engine/hand.ts`, `engine-incoming-card`).
- No getting rules: which odds to use, the last-place branches (rare, else a defense if they hold none, else common), the shop options. Those are the `getting-*` and `shop-*` tasks. The deck only takes the odds.
- No seeded generator. The caller passes `random: () => number`, which `Rng` from `engine-rng` fits (`createRng(action.seed, '<stream>')`).
- No duplicate rule for Capture or Card Steal. Those don't draw (G16).

## Steps

### 1. `src/engine/deck.ts` and its tests

- Two exported runtime lists from cards.md, the first other tasks can import (`ui-card` reads them for its type label):
  - `export const cardType: Record<CardId, CardType>`: each card's type from the card list. The `Record` makes `pnpm typecheck` fail if a card is missing.
  - `export const defenses: readonly DefenseCardId[]`: `shield`, `reverse`, `deflect`, `capture`.
  - The draw builds its filters from them: `advantage` keeps cards whose `cardType` is `advantage`, `defense` keeps `defenses`, `notDefense` drops them. `hand.ts` (engine-incoming-card, same wave) keeps its own 4-item list.
- `export interface Pool { odds: Partial<Record<Rarity, number>>; only?: 'advantage' | 'defense' | 'notDefense' }`. Odds are relative weights, so `{ common: 1, uncommon: 1 }` and `{ common: 0.5, uncommon: 0.5 }` mean the same. A missing level is never drawn.
- `export function drawCard(pool: Pool, exclude: readonly CardId[], random: () => number): CardId | null`:
  1. Pick the level with one `random()`: walk `common`, `uncommon`, `rare` in that order and take the first whose running total of odds is above `random() * total`. If rounding leaves none, take the last level with odds above 0.
  2. List that level's cards from `config.rarity`, in config order, keep only those `only` allows, and drop those in `exclude`.
  3. If that list is empty, fall back: list every card in a level with odds above 0 that `only` allows, minus `exclude`, in config order. That is "any card the trigger allows".
  4. Pick one with a second `random()`: `list[Math.floor(r * list.length)]`. If the list is still empty, return `null`: no card.
  - A draw always uses exactly two random numbers, fallback or not, so a replay stays in step.
- `exclude` is the player's hand plus their waiting cards. Callers pass `cardsOf(state, player)` from `hand.ts`, so a face-down defense counts too, though nobody knows which one it is.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes and no new state: the deck reads `config.rarity` and returns a card id. Used as they are: `CardId`, `CardType`, `DefenseCardId`, `Rarity` from `src/engine/types.ts`, and `config.rarity`, `config.prizeOdds`, `config.streakRareChance` from `src/engine/config.ts`.

New exports from `src/engine/deck.ts`: `cardType`, `defenses`, `Pool`, `drawCard`.

## Tests

`seq(...values)` in the test file returns the values in order as `random`. A "sweep" tries every pair of random values from 0 to 0.99 in steps of 0.01.

- Prize odds pick the level: `{ odds: config.prizeOdds, only: 'advantage' }`, second value 0 → first value 0.59 gives `remove-1-letter` (common), 0.61 and 0.89 give `double` (uncommon), 0.91 gives `all-or-nothing` (rare). The values stay off the exact edges, because `0.6 + 0.3 + 0.1` isn't exactly 1 in floating point.
- Streak odds pick the level: `{ odds: { uncommon: 1 - config.streakRareChance, rare: config.streakRareChance } }` → 0.66 gives an uncommon card, 0.67 a rare one.
- Each card in a level is equally likely: common Advantage, first value 0 → second value 0 and 0.49 give `remove-1-letter`, 0.5 and 0.99 give `second-chance`.
- A level left out is never drawn: sweep `{ odds: { common: 1 } }` → every result is in `config.rarity.common`, and all 6 show up.
- The prize card is never an attack or a defense: sweep with prize odds and `only: 'advantage'` → exactly the 7 Advantage cards show up, nothing else.
- The defense option gives only defenses, by rarity: sweep `{ odds: { common: 1, uncommon: 1 }, only: 'defense' }` → exactly `shield`, `deflect`, `reverse`, `capture`. Common draws give `shield` or `deflect`, uncommon draws `reverse` or `capture`.
- Common and uncommon never give a defense in the shop: sweep `{ odds: { common: 1 }, only: 'notDefense' }` and the same for uncommon → no defense ever shows up.
- Held cards are left out of the draw: sweep `{ odds: { uncommon: 1 }, only: 'advantage' }` with `exclude: ['x-ray']` → never `x-ray`, and both `double` and `extra-life` show up.
- A held face-down defense is never drawn again: sweep the defense option with `exclude: ['shield']` → never `shield`.
- A waiting card counts as held: `exclude: ['double', 'x-ray']` (one in the hand, one waiting), uncommon Advantage sweep → only `extra-life`.
- The same random values give the same card: two draws with `seq(0.42, 0.17)` → the same card.
- A draw uses exactly two random numbers: a counting `random` → called twice, for a draw with one level, for one with three, and for one that falls back.
- The level is still picked by its odds when part of it is held: prize odds, `exclude: ['remove-1-letter']`, first value 0.59 → `second-chance` (still common).
- A level with nothing left falls back to any allowed card: prize odds, `exclude: ['remove-1-letter', 'second-chance']`, first value 0.59 (common) → an uncommon or rare Advantage card; a sweep of the second value shows all 5 of them, and no attack or defense.
- The fallback stays inside the trigger's levels: streak odds, every uncommon card excluded, first value 0.1 (uncommon) → a rare card, never a common one.
- No card when nothing is left: `{ odds: { common: 1 }, only: 'advantage' }` with both common Advantage cards excluded → `null`.

## Risks and questions

- **The defense list is written twice** until a cleanup: `hand.ts` keeps its own, since it is built in parallel. Later tasks (`getting-last-place`, `engine-public-view`, `ui-card`) import `defenses` from here.
- **"The trigger allows" is read as the caller's `Pool`:** its levels with odds above 0 and its `only` filter. So a shop option for one level (`{ common: 1 }`) falls back to nothing, and a streak never falls back to a common card. The owner may want to confirm this reading.
- **Callers must handle `null`** ("they get no card"). The `getting-*` and `shop-buy` plans say what the player sees, for example a shop option that can't be bought.
- **Odds the scope doesn't give** belong to the callers: G23 (starting hand) and G24 (the defense option and last place's defense). The deck takes any odds.
