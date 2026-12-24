# card-clock-wait

The owner, playing: a player with 4 seconds left played Remove Letters and the timer kept running under the animation. "If the player already decided to use a card, we should wait for the card effect to end and then continue the timer."

Once a card takes effect, the turn timer shows the time it had and waits for the effect's scene. Then it counts on by itself. Looking at details still stops it only while they are open, and choosing (target, position, letter, steal) keeps it running (decisions 41, 110, 112).

## How

The engine already has the hold: `holdTurnTimer` in `src/engine/timer.ts` (decisions 219 and 228), applied after every action in `settleIncoming` (`src/engine/resume.ts`). It does nothing to a stopped timer, `releaseTurnTimer` ends it on the next accepted action with no time lost or gained, and the bar, the ticks and the buzzer already follow `heldUntil`.

1. **`config.cardWaitSeconds`**: one number per scene, covering the timing files (decision 101), as the other waits do.
2. **`src/engine/cardScene.ts`**, new: `cardSceneMs(state, action)` adds up the waits of the action's own events, since scenes play one after the other. No card file changes, except Pressure's.
3. **`settleIncoming`** holds the turn timer for the choice's scene plus the card's. The shop clock keeps only the choice's.
4. **`cancelWindow`** passes the turn timer's `heldUntil` on. Without it the window would look like it runs during the hold. A Card Steal pick opened by a landing then keeps its whole 5 seconds until the scene ends, and is drawn grey until then. `pickCancel` (`src/screens/pickCancel.ts`) turns Cancelar off while the window is held, as it does when it is stopped: Esc would otherwise reopen the countdown under the scene. `CancelPill` and `PickActions` read "stopped" from `endsAt === null`; they use `isPaused` instead, so they turn grey and don't drain.
5. **Pressure**: its own wait (`pressureWaitSeconds`, `sceneSeconds`, `capTurnTime`'s `waitMs`) goes, and the shared hold replaces it.

| What happened (event)                                                       | Scene                                           | Wait                                                      |
| --------------------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------- |
| Remove 1 or 3 Letters (`lettersRemoved`)                                    | last card lands, hold, veil out                 | 2.35 + 0.15 per card after the first, + 0.15 with several |
| Double, All or Nothing (`doublePlayed`, `allOrNothingPlayed`)               | `LANDED_AT + PLAYED`, from details              | 1.14                                                      |
| X-Ray (`letterRevealed` of `choosePosition`)                                | `letterSteps`                                   | 3.7 + 0.3 per tile after the first                        |
| Banned Letter (`letterBanned`)                                              | `BAN_LENGTH`                                    | 0.99                                                      |
| Second Chance, Extra Life (`playCard`, no event)                            | `SG`, `VD`                                      | 0.77, 0.88                                                |
| Attack lands: Block, Toll, Curse, Card Steal, Pressure (`attackHit`)        | `DIRECT_LENGTH`; let through: `HIT_PICK_LENGTH` | 0.9; 3.79                                                 |
| Shield, Capture (`attackDefended`)                                          | `SHIELD_LENGTH`, `CAPTURE_LENGTH`               | 4.08, 4.68                                                |
| Reverse, Deflect with nobody to pick (`attackRedirected`), then the landing | `REVERSE_LENGTH`, `FALLBACK_LENGTH`             | 2.03, 2.38, + 0.9                                         |
| A stolen card (`cardEarned`, source `steal`)                                | anim-steal's `LENGTH`                           | 2.64, after the landing's                                 |

A redirect that opens another countdown or pick needs no wait: the timer is stopped then.

A timer already at zero isn't held: `holdTurnTimer` returns the state as it is, or the buzzer would sound a second time.

## What changes for Pressure

Decision 177 stays: the 5 seconds show at once and count after the animation. Four things follow from sharing the hold:

- with less than 5 seconds left, the timer also waits, with the time it had (today it runs under the scene);
- a hit with no countdown also waits, 0.9 s (today 0);
- the waits last the whole scene, not only while it covers the word: an attack let through 3.79 s (today 2.9), a Reverse 2.93 s and a Deflect with nobody to pick 3.28 s (today 2.4);
- the bar is grey while it waits, as in every other wait (today it looks like it runs).

## Not held

- The card flying to a pick (`cardPlayed`): that is choosing.
- Cut In: its guess stops the timer and it plays no effect scene (decision 44).
- A letter, or a bet or Double ending with a guess: not a card being played.

## Cases

- **Pause, menu, peek or details during the scene**: the timer stops with the time it had, and counts from there when resumed. The rest of the scene isn't waited for, as with the existing waits.
- **Another card or a letter during the scene**: the hold ends with the time it had, and the new card starts its own.
- **Undo and Cancelar**: `restore` uses `timeLeft`, which already knows the hold. No change.
- **Reduced motion**: the engine can't know it, so the wait is the same (as decision 219).

## Tests

`src/engine/cardScene.test.ts`, through `reduce`, each named after its rule:

1. every wait covers its scene's length from the timing files, and by no more than 0.1 s;
2. with 4 seconds left, Remove 3 Letters keeps 4 seconds until its scene ends, then counts down;
3. each card in the table holds for its own scene, a Reverse and a steal adding up;
4. picks and card details add no wait;
5. a pause during the scene, and two cards in a row, keep the exact time;
6. undo of a card, and of a card played during another's scene, gives back the right time;
7. a Card Steal pick after a let-through attack has 5 seconds to cancel once the scene ends;
8. Cancelar is off while the window is held, and on after it;
9. no tick or buzzer is due during the wait, and a card played after zero doesn't start the timer again.

Tests that assert the old end times (Pressure's wait first) change to the new ones.

## Checks

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Then `pnpm test:stories` with the stories of `CancelPill` and `PickActions`, which get a held state.
