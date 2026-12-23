# sit-out-getting

**Goal:** Away players get no last-place card and no shop turn, and don't count when working out who is last. The host can mark players away and back during the shop.

**Scope:** [screens.md, Player away](../scope/screens.md#corrections-during-a-game) (owner decisions 229, 233 and 234), [getting-cards.md](../scope/getting-cards.md) (Last place, Card shop). Task: [wave 9](roadmap/wave-9.md#sit-out-getting).

**Files owned:** `src/engine/getting/last-place.ts`, `src/engine/getting/shop.ts`, `src/engine/actions/playerJoins.ts`, their tests, and `src/screens/gameMenu.ts` (the shop grey only).

**Not in the roadmap's list:**

- `src/components/GameMenu/GameMenu.tsx`: `"shop"` leaves the `awayBlocked` type and its note.
- `src/components/GameMenu/GameMenu.stories.tsx`: its `AwayOffInShop` story checks the grey this task removes.
- `src/engine/actions/playerAway.test.ts`: its test that the shop refuses both actions "for now" goes.

## Not included

- Going away or back outside the shop: sit-out-engine.
- How an away player looks: sit-out-look.
- A TV scene for going away on your own shop turn. The next shopper just shows, as when a shopper leaves today.
- A sound when a player coming back reopens the shop from the notice. The buyer's pop needs a shop with a buyer before it.

## Steps

Waits for sit-out-engine and sit-out-menu. Merge main in first. Every check is "not away", so an older save reads as present.

1. **`last-place.ts`:** `lastPlaceRecipients` leaves away players out of `eligible`. The rest follows: the next present player gets the card, a tie counts only present players, and nobody gets one when all present players are level. The round end's preview uses the same function. Someone back again counts at once.
2. **`playerJoins.ts`:** the joiner's score is the lowest among present players.
3. **`shop.ts`, the order.** One rule: **an away player is in `phase.order` only while their seat hasn't passed.** No new field is needed.
   - `openShop` keeps every seat in the order, starting from `nextStarter`. "Nobody can buy" looks at present players only.
   - `seatFrom` drops the away players it reaches from the order and gives the turn to the next present one, or starts the round when none is left.
   - `leaveShop` ignores away players when it checks whether only broke players are left. Removing an away player never brings up the notice, since they weren't going to buy.
4. **`shop.ts`, `awayInShop`.** Both ways close card details, as `playerAway` does elsewhere.
   - **Away, seat not reached yet:** set the flag and keep the seat. If they could pay and only broke present players are left from the current turn on, the notice comes up.
   - **Away on their own turn, or after it:** set the flag and take the seat out of the order, through `leaveShop`. On their own turn they pay nothing, a chosen option is dropped, and the next shopper gets the turn with a full clock, or the notice comes up, or the round starts. After their turn nothing else changes.
   - **Away during the notice:** a broke player keeps their seat, so they still get their turn if the shop reopens before it. A payer's seat has always passed by then, so it leaves the order.
   - **Back:** clear the flag. If their seat is still in the order, the turn reaches them later. The current shopper and clock don't change.
   - **Back during the "nobody can buy" notice:** if their seat is still in the order and they can pay, the notice is no longer true, so the shop reopens on their turn. Broke players before them get no turn, and those after them get their usual one. Reopening passes the seats before theirs, so away players there leave the order. Otherwise the notice stays.
5. **`gameMenu.ts`:** delete the shop line of `awayBlocked`, and in `GameMenu.tsx` its `"shop"` type member and note. `addBlocked` keeps its own shop reason. The story becomes `AwayWorksInShop`: every box enabled, no note.

## Two details that follow from the rules

- The starter goes away mid-shop: the round starts with the next present player, since `startRound` asks `nextStarter` again.
- The player whose round it was to start is away when the shop opens, then comes back during it: their seat is last in that shop's order, so they still get a shop turn, and they start the round because they are present when it starts (owner decision 233).

## Clocks

No scene wait is carried over when a shopper goes away. The host marks players from the menu, which stops the clock and drops any wait (owner decision 227), so the next shopper has the full 15 seconds once it closes. The same goes for the round's first turn.

## Tests

Named after their rules. The shop's go through `reduce` with real actions, in a new `src/engine/getting/shop.away.test.ts`, because `shop.test.ts` mocks `reduce`; its "refused for now" test goes.

- **Last place:** an away player in last place gets no card and the next present one does; a player back again gets it; an away player doesn't make or break a tie; all present players level give nobody a card.
- **Joining:** the score ignores away players.
- **Order:** the shop skips away players, at the start, in the middle and at the end; an away payer doesn't stop "nobody can buy".
- **Away:** on the current turn it moves on, pays nothing and drops a chosen option, with a full clock for the next; it shows the notice when only broke players are left; the last shopper going away starts the round, also when only away players sit after them. Before their seat, the current clock doesn't change; the last payer going away then shows the notice. After their turn, nothing moves.
- **Back:** before their seat they get a shop turn, after it they don't, and neither does someone who went away on their own turn. During the notice, a payer reopens the shop, a broke player doesn't, and a payer whose seat passed doesn't. With two away payers, the second one coming back first passes the first one's seat, also if the notice then returns.
- **Leaving:** removing an away payer mid-shop doesn't bring up the notice.
- **Round start:** never refused with two present players; both starter details above.
- **Pause and details:** under the menu's pause the next clock starts stopped; open card details close.
- **Replay:** the same actions with the same values give the same game.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side, and `pnpm test:stories src/components/GameMenu`. Then code-reviewer, product-manager and rules-tester in parallel. No design-reviewer: nothing visual changes.
