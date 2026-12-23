# sit-out-targets

**Goal:** While a player is away, nobody can aim a card at them, steal from them or deflect an attack to them. The host sees them greyed in the pickers, and a card that would have only away players to pick can't be played.

**Scope:** [screens.md, Player away](../scope/screens.md#corrections-during-a-game) (owner decision 229), [cards.md](../scope/cards.md) (Choosing a target, and Deflect). Task: [wave 9](roadmap/wave-9.md#sit-out-targets).

**Files owned:** `src/engine/redirect.ts` (`canRedirectTo`), `src/engine/actions/chooseTarget.ts`, `src/engine/view.ts` (`targets` only), `src/engine/cards/` `toll.ts`, `block.ts`, `pressure.ts`, `card-steal.ts` (`canPlay` only), and their tests. `deflect.ts` and `curse.ts` need only a comment.

## Not included

- Marking a player away or back, and ending open picks and countdowns: sit-out-engine.
- How an away row looks in the pickers: sit-out-look. `TargetPicker` already greys whoever isn't in `HostView.targets`, so no component changes.
- The admin's Pressure list, `HostView.pressure`: an away player playing nothing is the owner check in `playCard.ts`, which sit-out-engine owns.

## Steps

Waits for sit-out-types (the `away` flag on `Player`). Merge main in first. A save without the flag reads as present, so every check is "not away", never "present is true".

1. **The three places that accept a target.** Each refuses an away player before asking the card's own `canTarget`:
   - `chooseTarget` returns the state unchanged.
   - `canRedirectTo` returns false. That covers `chooseRedirectTarget`, the redirect half of `targets`, Reverse, and both `canPlay` and `deflectFallback` in `deflect.ts`, which all go through it. So Deflect with only the attacker and away players left goes back to the attacker without a pick (owner decision 98), and a pick already open that empties does the same when sit-out-engine asks `deflectFallback` (decision 99). The code of `deflect.ts` doesn't change; its comment gets the away case.
   - `targets` in `view.ts` leaves them out while `choosingTarget`.

   The check stays out of each card's `canTarget`, because Curse has none and a new card would have to remember it.

2. **The cards that count who is left.** `canPlay` in Toll, Block, Pressure and Card Steal skips away players when it looks for someone to pick. Curse stays always playable: at least two players are always present, so the caster always has someone. Its comment says so. Banned Letter, X-Ray and the other cards pick no player.

`play` and the effects don't change: a Block, Pressure or Curse already on an away player waits, and a Toll cast by one still pays.

## Tests

Each sets `away: true` on fixture players directly, so none needs sit-out-engine.

- `chooseTarget.test.ts`: an away player can't be targeted, and the state comes back unchanged; a player back again can be targeted at once.
- `redirect.test.ts`: an attack can't be redirected to an away player, even with no limit on its card.
- `chooseRedirectTarget.test.ts`: an away player is refused and the pick stays open.
- `view.test.ts`: an away player is never in `targets`, in the target pick and in the redirect pick; back again, they are listed.
- `deflect.test.ts`: with only the attacker and away players left, the attack goes back to the attacker without a pick; with only away players and an attacker the card refuses (a Toll from an attacker who is out), Deflect can't be played; with one other player present, the pick still opens.
- `reverse.test.ts`: can't be played when the player who sent the attack is away.
- `toll.test.ts`: can't be played when every other present player is out, though an away player is still in the round; can be played again once that player is back.
- `block.test.ts`: can't be played when the only player not blocked is away.
- `pressure.test.ts`: can't be played when the only player not under pressure is away.
- `card-steal.test.ts`: an away player can't be the victim; it can't be played when only an away player has cards to take.
- `curse.test.ts`: can be aimed at the present player only, with everyone else away.

If this merges after sit-out-engine, it also adds to `playerAway.test.ts` the dead-end tests that task names: a Block pick and a Deflect pick whose only valid target goes away.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side. No stories change. Then code-reviewer, product-manager and rules-tester in parallel.
