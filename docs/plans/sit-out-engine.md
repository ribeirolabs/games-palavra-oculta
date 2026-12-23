# sit-out-engine

**Goal:** The host marks a player away and later back. Turns skip them, nothing waits on them, and they keep their score, hand and seat.

**Scope:** [screens.md, Player away](../scope/screens.md#corrections-during-a-game) (owner decision 229). Task: [wave 9](roadmap/wave-9.md#sit-out-engine).

**Files owned:** a new `src/engine/actions/playerAway.ts` and its tests, `src/engine/turn.ts` (`findTurn`), `src/engine/round.ts` (`roundOver`), `src/engine/actions/playCard.ts` (the owner check), `src/engine/actions/playerLeaves.ts` (exports and the guard) and its guard test.

**Added by the owner's answer (2026-12-23):** `src/engine/actions/startRound.ts` (`nextStarter`) and its test.

**Not in the roadmap's list:** `src/engine/reduce.test.ts`, to delete sit-out-types' test that both actions do nothing "for now". `playAgain.ts` needs no change: `buildGame` already drops `away`, so only a test is added.

## Not included

- Targets, pickers and who a Deflect can reach: sit-out-targets.
- What away and back do during the shop, and last-place cards: sit-out-getting, through `awayInShop`.
- The menu and the away look: sit-out-menu and sit-out-look.

## Steps

Waits for sit-out-types. Merge main in first.

1. **Who takes part.** Small checks, all "not away", so an older save reads as present:
   - `findTurn` passes over an away player as it does an out one, without card hooks. So their Block, Pressure and Curse wait, and Banned Letter, which counts the seats passed, still lifts their ban (owner decision 46).
   - `roundOver` ends the round with nobody when every player is out or away.
   - The owner check in `playCard.ts` refuses an away player, which also empties the Cut In and Pressure lists.
   - `nextStarter` picks the first present player after the last starter and records them as the round's starter. So with Bruno away on his round, Carla starts it and Davi starts the next one (owner's answer). The shop order follows, since it uses `nextStarter`. A blocked starter keeps counting as the starter, as today.
2. **The present-players guard.** `playerLeaves.ts` exports `tooFewWithout(state, player)`: fewer than `config.minPlayers` players other than this one are present. It replaces `players.length <= config.minPlayers`. An away player can still be removed with two present, since that leaves two.
3. **The shared helpers.** `playerLeaves.ts` exports `leavable`, `endStep`, `giveBack` and `endDeadEnd`. `endDeadEnd` takes how to close a stuck pick; a leave still discards the card. The lines in `remove` that close card details become an exported `closeDetails`. Leaving behaves as today.
4. **`playerAway.ts`.**
   - **`playerAway`** returns the state unchanged when the player is unknown or already away, the phase isn't in `leavable` or is `cutInGuess`, a pending card or the last-place hold is theirs, or `tooFewWithout` says so. In the shop it then returns `awayInShop(state, player, true, meta)`. Otherwise, in order:
     1. End what waits on them (below).
     2. Set `away: true` and close card details, which may point at an attack that just ended.
     3. End a pick left with nobody to choose: a Deflect falls back on the attacker when it can (owner decision 99), and any other card goes back to its player.
     4. At the round end, stop here. Otherwise, if `roundOver` says so, close the round.
     5. If it was their turn, `passTheTurn`, which resets the streak and lets a waiting Double or All or Nothing be lost, as in a normal pass.
   - **`playerBack`** returns the state unchanged when the player is unknown or present, or in the same phases. In the shop it returns `awayInShop(state, player, false, meta)`. Otherwise it only removes the flag. `out` isn't touched.

**What ends, with the card back in its player's hand and its rounds kept:**

| Open step                        | Ends when this player goes away                                                                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Countdown, or the Deflect's pick | the caster, the current sender, the target, or the turn player. An earlier deflector has no further part, so it goes on                                   |
| Target, position or letter pick  | whoever played the card, or the turn player (someone else's Pressure, as in owner decision 176)                                                           |
| Card Steal's pick                | the thief, the victim or the turn player. The card goes to the turn player, who always played it (a leave still gives it to the thief, owner decision 45) |
| Pause after a miss               | the player who missed. There is no card to return: Second Chance is still in the hand, the miss stays                                                     |

The cancel window needs no code: `pickCancel` closes it once the last action isn't the play.

## Tests

In `playerAway.test.ts`, with the real cards and `reduce`, three or four players, ana on turn unless said. Each is named after its rule.

- **Turn:** away on the turn passes it and resets the streak, with a full clock for the next player; under the menu that clock starts stopped. Away off the turn leaves the turn, the clock and the streak alone. A carried, frozen streak survives being away. A waiting Double is lost with the turn.
- **Skipping:** turns and `nextPlayer` pass over an away player, also when the round would start with them. The round after an away player's start begins with the player after whoever took it (Ana, Bruno away, Carla, Davi: Carla, then Davi). A blocked starter still counts as the starter.
- **What they keep:** score, hand, face-down defenses and seat. Their rare cards count down at the next round. They can win at the podium.
- **Playing nothing:** an away player can't play Cut In or Pressure, and isn't in either list.
- **Effects:** a Block, a Pressure and a Curse on them are still there when they come back, and the Block then costs them a turn. A Pressure on the running turn is spent. Their banned letter opens when their seat comes round. A Toll they cast pays them.
- **Round end:** the round ends with no winner when every present player is out, both when the last one goes out and when the last one in goes away. The next round starts with them still away.
- **Open steps:** one test per row and role of the table, checking the hand, the phase, the clock and the turn. They include a rare card's count, a Pressure played by someone off the turn, and a Card Steal that was redirected.
- **Not involved:** someone outside the pick or countdown, or an earlier deflector, goes away and it goes on. `pickCancel` then says Cancelar can't be used, and the same after someone comes back.
- **Card details** open on the attack close when it ends, and the clock runs again.
- **Refused:** at the podium, in the lobby and in a Cut In guess, both actions; away twice; back while present; an unknown player; their own full-hand choice, shown streak card and shown last-place card. Another player's waiting card doesn't refuse it.
- **Limits:** two present players refuse a third away and refuse a removal; removing the away one still works. With eight players and one away, a ninth can't join. `playerLeaves.test.ts` gets the guard cases.
- **Coming back:** they play when the turn reaches their seat; out this round, they stay out, and play the next.
- **Shop:** both actions go to `awayInShop`, which refuses them for now.
- **Play again** and back to the lobby start everyone present.
- **Replay:** the same actions with the same values give the same game.

**Dead ends:** whichever of this task and sit-out-targets merges second adds a Block pick and a Deflect pick whose only valid target goes away.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side. No stories change. Then code-reviewer, product-manager and rules-tester in parallel.
