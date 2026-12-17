# Plan: shop-buy

## Goal

In the shopping round, the host picks one of the four mystery options (defense, common, uncommon, rare) for the current player, then confirms the purchase. The price comes off their score, they get a random card of that kind, and the next player shops. Nobody can spend more points than they have. With a full hand they also pick a card to discard, and that discard only happens when the purchase goes through, so skipping at that point keeps the hand.

## Scope

- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): Cost ("A player can't spend more points than they have."), When ("each player buys one card or skips"), Full hand ("The discard only happens if the purchase goes through, so skipping at that point costs nothing."), Prices, and Mystery ("The defense option follows rarity: Shield or Deflect 2 times in 3, Reverse or Capture 1 time in 3. Common and uncommon never give a defense here").
- [cards.md, Hand rules](../scope/cards.md#hand-rules): no two copies; rare cards count 3 rounds, a card given between rounds counting the next round as its first; defenses come face down.

## Files owned

From the roadmap: `src/engine/actions/shopBuy.ts` (handles `shopChoose` and `shopBuy`). Under the "Tests and stories" rule, also `src/engine/actions/shopBuy.test.ts`.

## Not included

- No shop order, timer or skip: `shop-round` (`openShop`, `nextShopper`, `shopSkip`). A purchase calls `nextShopper`.
- No pause check for the host's pause, the menu or the peek: `engine-pause-gate` refuses both actions in `reduce`.
- No screen or animation: `ui-shop`, `wire-shop`, `anim-shop`.
- No auto-skip for a player who can't afford anything (owner decision 4).

## Steps

### 1. Choose an option

`src/engine/actions/shopBuy.ts` default-exports `{ shopChoose } satisfies ActionHandlers` for now. `shopChoose { option }`:

- Refused (state unchanged) when the phase is not `shop`, card details are open, there is no current shopper (`phase.order[phase.index]`), or the shopper isn't in `players`.
- `option: null` goes back to the option step (the admin's Voltar): phase `{ ...phase, option: null }`. Refused when no option is chosen, so nothing changes.
- An option is refused when the shopper's `score` is below `settings.shopPrices[option]`.
- Otherwise phase `{ ...phase, option }`. Choosing again changes the option, so a misclick can be fixed.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: choose a shop option`.

### 2. Buy it

Add `shopBuy { discard? }` to the same map:

- Refused (state unchanged) when the phase is not `shop`, card details are open, `phase.option` is `null`, the shopper is missing, or their `score` is below the option's price (checked again: the price setting or score may have changed).
- Full hand (`hand.length >= config.handSize`): `discard` must be an integer index into the hand, else refused. Hand with room: `discard` must be `undefined`, else refused.
- Draw before anything changes: `drawCard(pools[option], cardsOf(state, shopper), createRng(seed, "shop"))`. The pools:
  - `defense`: `{ odds: config.defenseOdds, only: "defense" }`.
  - `common`: `{ odds: { common: 1 }, only: "notDefense" }`.
  - `uncommon`: `{ odds: { uncommon: 1 }, only: "notDefense" }`.
  - `rare`: `{ odds: { rare: 1 } }`.
- A `null` draw refuses the purchase (nothing paid, nothing discarded).
- Otherwise, in this order: take the price off `score` (not `roundPoints`), remove the hand card at `discard` if given, add a `shopBought { player, option }` event, then `giveCard(…, card, "shop")`, which puts the card in the hand (face down for a defense, `roundsLeft` 3 for a rare card) and adds `cardEarned`. Then `nextShopper(state, { now, seed })`: the next player's turn, or the round starts after the last one.

The drawn card leaves out the whole hand, including the card about to be discarded, so the purchase never gives back what is thrown away.

Check: the four commands pass.

Commit: `feat: buy a mystery card in the shop`.

## State

No type changes here. `ActionInput` `shopChoose { option: ShopOption | null }` comes from `engine-choice-types` (a dependency). Uses phase `shop { order, index, option }`, `ShopOption`, `Settings.shopPrices`, `shopChoose` and `shopBuy { discard? }`, event `shopBought`, `drawCard` and `Pool` (`src/engine/deck.ts`), `cardsOf` and `giveCard` (`src/engine/hand.ts`), `createRng`, `config.defenseOdds` and `config.handSize`, `nextShopper` (`src/engine/getting/shop.ts`).

## Tests

States from `openShop(makeState({ roundNumber: 1, … }), meta)` (as `shopSkip.test.ts`), actions through `reduce`, `meta = { now: 1000, seed: 3 }`. Ana shops first with `score: 10` and an empty hand unless said. `rng` and `deck` are mocked as in `streak.test.ts` (`fixed.values`, `drawCard` wrapped in `vi.fn`).

- Choosing sets the option: `shopChoose { option: "common" }` → phase `option: "common"`, `index: 0`.
- Choosing again changes the option: `common` then `rare` → `option: "rare"`.
- Going back returns to the option step: `common`, then `shopChoose { option: null }` → `option: null`, same `index`, the same countdown, score and hand unchanged.
- Going back with nothing chosen changes nothing: `option: null` at `option: null` → the same object.
- Going back keeps the hand at the discard: full hand, `common`, then `null` → hand unchanged.
- A purchase is refused without enough points: ana `score: 6`, `shopChoose { option: "rare" }` (price 7) → the same object.
- Exactly enough points can buy: ana `score: 2`, `common` → bought, score 0.
- Prices come from the lobby settings: `shopPrices.common: 3`, ana `score: 2` → `shopChoose` refused.
- Buying takes the price off the score: `common`, then `shopBuy` → ana `score: 8`, `roundPoints` unchanged, one new card in her hand, events `shopBought { player: "ana", option: "common" }` then `cardEarned` with `source: "shop"`.
- Buying passes to the next shopper: → phase `index: 1`, countdown owned by bruno with 15 s.
- The last purchase starts the round: carla shopping (`index: 2`) buys → `roundNumber` 2, phase no longer `shop`.
- Buying is refused before an option is chosen: `shopBuy` with `option: null` → the same object.
- Buying is refused when the score dropped below the price: option `rare` chosen at score 10, score set to 6 → the same object.
- Common never gives a defense: seeds 1 to 300 → never a defense; `drawCard` called with `only: "notDefense"` and `odds: { common: 1 }`.
- Uncommon never gives a defense: the same with `odds: { uncommon: 1 }`.
- The defense option follows rarity: `fixed.values` `[0.66, 0]` → `shield`; `[0.67, 0]` → `reverse`; every seed 1 to 300 gives one of the four defenses.
- A bought defense comes in face down: `defense` → the new card has `faceUp: false`.
- A rare card counts its 3 rounds from the next round: `rare` → `roundsLeft: config.rareExpiryRounds`.
- No copy of a held card: ana holds `remove-1-letter`, values that would draw it → another common card.
- A full hand needs a discard: ana holds three cards, `shopBuy` without `discard` → the same object.
- A full hand swaps the discarded card: `shopBuy { discard: 1 }` → the card at 1 gone, the other two kept, the new card in, three cards.
- The discarded card is never bought back: full hand, values that would draw the card at `discard` → a different card.
- A discard out of range is refused: `discard: 3` and `discard: -1` → the same object.
- A discard with room in the hand is refused: two cards, `discard: 0` → the same object.
- Skipping at the discard keeps the hand: full hand, `shopChoose` then `shopSkip` → hand and score unchanged.
- No card left refuses the purchase: `drawCard` mocked to `null` once → the same object.
- Refused outside the shop: phase `turn` → both actions return the same object.
- Refused while card details are open → the same object for both.
- The same seed gives the same card, whatever the time: two purchases with `seed: 5` at `now` 1000 and 2000 → the same card.

## Risks and questions

- **Two events per purchase.** `shopBought` (with the option) and `cardEarned` (with the card, masked in the views when it is a defense). `anim-shop` and `anim-earn-card` must agree on which one animates a shop card, or both will play.
- **A purchase is never refused for lack of cards.** With at most 3 cards in hand and no waiting card, every option has at least one card left (4 defenses, 4 common and 6 uncommon non-defenses, 4 rare). The `null` case is a guard only.
- **Merge order.** Merge after `engine-pause-gate` and `engine-choice-types` (the `null` option), and rebase on `engine-player-status` (no `status` in `Player` literals).

## Decisions for the owner

- An option the player can't afford can't even be chosen, and `shopBuy` checks again. Why: "A player can't spend more points than they have", and `ui-shop` shows that option disabled. (default)
- The option can be changed before buying, or cleared with Voltar (`option: null`). Why: the host clicks for the player, and a misclick shouldn't force a skip. The timer keeps running while going back. (default, scope silent)
- The bought card leaves out the whole hand, including the card about to be discarded. Why: the same as every draw ("cards a player already holds are left out"), and buying back the discarded card would waste the purchase. (default, scope silent)
- The shop actions are refused while card details are open. Why: the details may point at the hand card being discarded, and every timer is paused under the modal. (default, scope silent)
- With room in the hand, a `discard` is refused instead of ignored. Why: it means the screen and the state disagree. (default)
