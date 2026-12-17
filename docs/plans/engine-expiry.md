# Plan: engine-expiry

## Goal

Rare cards don't last forever. At the end of each round, every rare card in a hand shows one round less, and a card that reaches zero leaves the hand. A card received mid-round can be used that round and the next two; a card given between rounds gets the next three.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "All rare cards expire and disappear if they are not used within 3 rounds. … The round a card is received counts as the first of the 3, and a card given between rounds counts the next round as its first. The count goes down at the end of each round. The card shows how many rounds are left."
- [cards.md, Card Steal](../scope/cards.md#card-list): "A stolen rare card keeps its remaining rounds."
- [technical.md](../scope/technical.md): Footer on the TV, "rare cards show the rounds they have left".

## Files owned

From the roadmap: `src/engine/expiry.ts`. Under the "Tests and stories" rule, also `src/engine/expiry.test.ts`.

## Not included

- No starting value. A rare card gets `roundsLeft: config.rareExpiryRounds` when it enters a hand, in `toHeldCard` (`src/engine/hand.ts`, `engine-incoming-card`). Cards that aren't rare have `null`, and this task only looks at that field, not at rarity.
- No call site. `engine-next-round` calls `countDownRareCards` once at the end of each round, before the last-place card and the shop (roadmap).
- No event or animation for an expired card. `GameEvent` has no kind for it, and the design shows none.
- No countdown for cards waiting in `pendingCards`. `PendingCard` has no `roundsLeft`, and a waiting card gets its full count when it enters the hand.

## Steps

### 1. `src/engine/expiry.ts` and its tests

One pure function:

- `countDownRareCards(state: GameState): GameState`: for every player, every held card with a number in `roundsLeft` goes down by 1, and a card that reaches 0 is removed from the hand. Cards with `null` are untouched, and the other cards keep their order. Nothing else in the state changes.

Both first-round rules follow from where it runs, with no extra field: every card starts at 3, and the count runs only at round end. A card received mid-round loses its first count at the end of that round. A card given between rounds arrives after that round's count, so the next round is its first.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Used as they are in `src/engine/types.ts`: `HeldCard.roundsLeft: number | null`, `Player.hand`. `config.rareExpiryRounds` is used only in tests.

New export from `src/engine/expiry.ts`: `countDownRareCards`.

## Tests

Each test builds a small `GameState` in the test file. "Round end" means one call to `countDownRareCards`.

- The count drops at the end of a round: hand `[toll (3)]` → `[toll (2)]`.
- A rare card goes at zero: hand `[block, toll (1), double]` → `[block, double]`, with `block` and `double` still in that order.
- A card received mid-round counts that round as its first: `toll (3)` put in the hand during round 1, then round ends after rounds 1 and 2 → still there with 1 for round 3; the end of round 3 → gone.
- A card given between rounds counts the next round as its first: round 1 ends (count runs), then `toll (3)` is added (last place or shop) → it survives the ends of rounds 2 and 3 with 1 left, and goes at the end of round 4.
- Cards that aren't rare never change: `[block, shield (face down)]`, both `null` → hand unchanged, `shield` still face down.
- Every rare card counts down separately: hand `[cut-in (3), toll (1)]` → `[cut-in (2)]`.
- A stolen rare card keeps its own count: P1 holds `toll (1)`, P2 holds `toll (3)` (as if stolen earlier with its count) → P1's goes, P2's shows 2.
- Every player counts down: three players with rare cards → each one drops.
- Nothing else changes: scores, `pendingCards` (with a waiting `toll`), `effects` and `nextId` are the same objects before and after.

## Risks and questions

- **The caller must run it once per round end, before giving cards.** If `engine-next-round` ran it after the last-place card or the shop, those cards would lose a round early. Its plan should test the order (the roadmap row says so).
- **Card details pointing at a removed card.** `cardDetails` holds `{ owner, index }`. If details are open on a hand when a card leaves, the index can point at a different card or past the end. `engine-next-round` should run the count with no details open, or close them first. Note for that plan.
- **A card waiting in `pendingCards` across a round end** gets its full 3 when it enters the hand later. The scope doesn't cover it; it only happens if a full-hand choice is left open at round end.
