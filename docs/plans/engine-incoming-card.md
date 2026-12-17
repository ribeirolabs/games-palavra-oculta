# Plan: engine-incoming-card

## Goal

When a player earns a card, it goes into their hand. If the hand already has 3 cards, the card waits, and the player sees it and then either discards one of their 3 cards to keep it or gives it up and keeps the hand. Several earned cards can wait, one after another.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "A player with a full hand who earns a card sees it first, then chooses which of the four to discard. They can give up the new card and keep their hand." Also the 3-card hand, rare expiry after 3 rounds, and no duplicates.
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): defense cards are dealt face down.
- [Roadmap, File structure](roadmap.md#file-structure-that-keeps-tasks-apart): "A card reaches a hand through `src/engine/hand.ts` (engine-incoming-card)."

## Files owned

From the roadmap: `src/engine/hand.ts`, `src/engine/actions/resolveIncomingCard.ts`. Under the "Tests and stories" rule, also `src/engine/hand.test.ts` and `src/engine/actions/resolveIncomingCard.test.ts`.

## Not included

- No drawing. Which card is earned comes from `engine-deck` and the `getting-*` tasks, which call `giveCard`.
- No shop discard. `shopBuy { discard? }` discards in its own action (`shop-buy`), and can use `toHeldCard` from here.
- No Capture or Card Steal rules. Whether their card goes through the full-hand choice is G16, and a stolen card keeping its rounds left is `card-steal`'s rule (see Risks).
- No timer pause while a card waits, pending G20 (blocks `wire-incoming-card`). `PauseReason` has no reason for it.
- No automatic move when a hand gains room while a card waits (a card played, a rare card expiring, a card waiting behind another). The card still waits, and the player can keep it without discarding (step 2).
- No screen. `single-fallbacks` and `wire-incoming-card` show the waiting card.

## Steps

### 1. `src/engine/hand.ts` and its tests

Three exported functions, all pure:

- `toHeldCard(card: CardId): HeldCard`: a defense (`shield`, `reverse`, `deflect`, `capture`) comes in face down, every other card face up. A card in `config.rarity.rare` gets `roundsLeft: config.rareExpiryRounds`, every other card `null`.
- `cardsOf(state: GameState, player: PlayerId): CardId[]`: the cards in the player's hand plus the cards waiting for them in `pendingCards`. Getting tasks pass this to the deck, so a draw is never a duplicate of a waiting card either.
- `giveCard(state: GameState, player: PlayerId, card: CardId, source: CardSource): GameState`:
  - Unknown player, or a card already in `cardsOf(state, player)`: return the state unchanged. Draws never reach this, because the deck redraws duplicates. The guard keeps the "no two copies" rule true for every caller.
  - The player has fewer than `config.handSize` cards and nothing waiting: append `toHeldCard(card)` to their hand.
  - Otherwise (full hand, or a card already waiting, so order is kept): append `{ id: state.nextId, player, card, source }` to `pendingCards`.
  - In both cases, append a `cardEarned` event `{ id, kind: 'cardEarned', player, card, source, fullHand }` to `state.events`, where `fullHand` is true when the card waits. Ids come from `state.nextId`, which goes up by one for each id used (the pending card and the event get separate ids).

The defense list is a local `const defenses: readonly DefenseCardId[]`. `engine-deck` exports the same list in this wave; importing it is a later cleanup.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. `src/engine/actions/resolveIncomingCard.ts` and its tests

Default-exports `{ resolveIncomingCard } satisfies ActionHandlers`. The handler takes `{ pending, discard }`:

- No pending card with that id: return the state unchanged.
- `discard: 'new'`: remove the pending card. The hand is unchanged.
- `discard: i` with `0 <= i < hand.length`: replace `hand[i]` with `toHeldCard(pending.card)` and remove the pending card. The discarded card is gone; it does not go back anywhere.
- `discard: hand.length` while the hand has fewer than `config.handSize` cards: keep it, nothing discarded. Append `toHeldCard(pending.card)` and remove the pending card. The index names the empty slot, so the action type doesn't change.
- Any other index: return the state unchanged.
- No event. `lastAction` is set by `reduce` (scaffold-engine).

Any pending card can be resolved by id, not only the first, and other players' waiting cards are untouched.

Check: the four commands pass.

## State

No type changes. Used as they are in `src/engine/types.ts`:

- `GameState.pendingCards: PendingCard[]`, `PendingCard { id, player, card, source }`
- `HeldCard { card, faceUp, roundsLeft }`
- `ActionInput` member `{ type: 'resolveIncomingCard'; pending: number; discard: number | 'new' }`
- `GameEvent` kind `cardEarned` with `fullHand`
- `config.handSize`, `config.rareExpiryRounds`, `config.rarity.rare`

New exports from `src/engine/hand.ts`: `toHeldCard`, `cardsOf`, `giveCard`.

## Tests

Each test builds a small `GameState` in the test file (the fixtures entry is being written in parallel by `scaffold-engine`). Names follow the rule they check.

`hand.test.ts`:

- A common card is face up with no rounds left: `toHeldCard('block')` → `{ card: 'block', faceUp: true, roundsLeft: null }`.
- A defense comes in face down: `toHeldCard('capture')` → `faceUp: false`.
- A rare card starts with 3 rounds left: `toHeldCard('toll')` → `roundsLeft: 3`.
- A card goes into a hand with room: hand `[shield(face down), double]`, `giveCard(…, 'block', 'streak')` → hand has 3 cards, `block` last and face up, `pendingCards` empty, one `cardEarned` event with `fullHand: false`.
- A card waits when the hand is full: hand `[block, double, x-ray]`, give `curse` → hand unchanged, `pendingCards` = `[{ id: n, player, card: 'curse', source: 'streak' }]`, event `fullHand: true`, `nextId` = n + 2.
- A defense that waits keeps its id in the engine: full hand, give `reverse` from `lastPlace` → pending card is `reverse` (masking it is `engine-public-view`'s job).
- Several cards wait in order: full hand, give `curse` then `toll` → two pending cards, `curse` first, with different ids.
- A card waits behind another even if the hand has room: hand of 2 with one pending card (built by hand) → the new card is pending, not in the hand.
- No two copies: hand with `double`, give `double` → state unchanged, no event.
- No copy of a waiting card: `curse` pending, give `curse` → state unchanged.
- Unknown player → state unchanged.
- Another player's waiting card doesn't block this player: P1 has a pending card, P2 has room → P2's card goes into the hand.
- `cardsOf` lists hand and waiting cards: hand `[block]`, pending `curse` → `['block', 'curse']`.

`resolveIncomingCard.test.ts`:

- Keeping the hand: full hand, pending `curse`, `discard: 'new'` → hand unchanged, `pendingCards` empty.
- Swapping a card: full hand `[block, double, x-ray]`, pending `curse`, `discard: 1` → hand `[block, curse, x-ray]`, `pendingCards` empty.
- Swapping out a face-down defense: hand `[shield(face down), double, x-ray]`, `discard: 0` → shield gone, new card in slot 0.
- An incoming rare card gets its rounds: pending `toll`, `discard: 2` → slot 2 is `{ card: 'toll', faceUp: true, roundsLeft: 3 }`.
- An incoming defense stays face down: pending `deflect`, `discard: 0` → slot 0 face down.
- Several cards waiting: pending `curse` then `toll`, resolve `curse` with `'new'` → only `toll` waits; resolve `toll` with `0` → none wait.
- Resolving the second card first leaves the first waiting.
- Resolving one player's card leaves another player's waiting card.
- A waiting card can be kept when the hand has room: hand `[block, double]`, pending `curse`, `discard: 2` → hand `[block, double, curse]`, `pendingCards` empty.
- The empty slot isn't there with a full hand: full hand, `discard: 3` → state unchanged.
- Unknown pending id → state unchanged.
- Index out of range (`4` with a hand of 2, `-1`) → state unchanged.

## Stories

None. This task has no component.

## Risks and questions

- **Two defense lists** until a cleanup: `hand.ts` keeps its own, and `engine-deck` exports `defenses` for later tasks.
- **`PendingCard` has no `faceUp` or `roundsLeft`.** A card that waits is rebuilt with `toHeldCard`, so it comes in face down if it is a defense and with 3 rounds if rare. That is right for earned cards, but not for Card Steal ("a stolen rare card keeps its remaining rounds", and a revealed defense stays face up) or for Capture if G16 says they go through the full-hand choice. If G16 says yes, `PendingCard` needs a `held?: HeldCard` field: a type-change task before `card-steal` and `card-capture`.
- **Events of the last action.** `giveCard` appends to `state.events`; `reduce` (scaffold-engine) clears them at the start of each action.
- **Turn timer while a card waits (G20, pending).** This task adds no pause. If the answer is yes, it needs a new `PauseReason`, a type task before `wire-incoming-card`.
- **Duplicate guard and G16.** `giveCard` ignores a card the player already holds. For draws this never triggers. For Capture of an attack card the defender already holds, G16 is open, so `card-capture` must decide before calling `giveCard`, not rely on the guard.
