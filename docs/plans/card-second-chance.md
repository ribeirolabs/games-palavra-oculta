# Plan: card-second-chance

## Goal

After a wrong letter or a wrong word guess, a player holding Second Chance can play it in the 5 second pause and keep their turn. It is never played by itself: at zero the host plays it or moves on. A wrong guess saved this way still counts toward the limit, and a miss that puts the player out offers nothing.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Second Chance: "Play it right after a wrong letter or a wrong word guess to keep your turn. It is never played automatically … A wrong word guess still counts toward the limit. It can't be played after a miss that puts the player out of the round."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Second Chance is played right after a miss."
- [cards.md, Card list](../scope/cards.md#card-list), Banned Letter: "A player holding both chooses one, because Second Chance keeps the turn going."
- Owner decisions 23 and 36 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/second-chance.ts`. Under the "Tests and stories" rule, also `src/engine/cards/second-chance.test.ts`.

## Not included

- No pause, countdown or decline: `offerAfterMiss` (`src/engine/afterMiss.ts`) opens the pause and only for a player still in and on their own turn; `declineAfterMiss` moves on.
- No closing of the pause: `playCard` already sets phase `turn`, clears the countdown and turns the `afterMiss` reason off for an `afterMiss` card before calling `play`.
- No Banned Letter: `card-banned-letter`. The tests use a fake for it.
- No screen: `wire-after-miss`.

## Steps

### 1. The Second Chance card

`src/engine/cards/second-chance.ts` default-exports a `CardDefinition`: `id: "second-chance"`, `type: "advantage"`, `timing: "afterMiss"`, `needs: "nothing"`.

- `canPlay: () => true`. The timing check in `playCard` (`inTime`: phase `afterMiss`, the pause's player, the card in `phase.cards`) and the out check in `offerAfterMiss` and `playCard` already carry every limit.
- `play: (state) => state`. By the time it runs, `playCard` has removed the card and closed the pause, and `turn.player` is still the player who missed, so the turn simply goes on. The turn timer resumes with the time it had left.

`second-chance.test.ts` mocks `./index` so `getCard` and `allCards` return only the real Second Chance plus a fake `banned-letter` (`timing: "afterMiss"`, `needs: "letter"`, `canPlay: () => true`), keeping the tests independent of other wave-5 cards. Actions run through the real `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Second Chance card`.

## State

No type changes. Uses `CardDefinition`, the `afterMiss` phase and `CardTiming` `afterMiss`.

## Tests

`makeState()` on "pão de queijo", ana to play holding `second-chance`, turn timer started at 0 for 60 s. Actions use `now: 10000` for the miss and `12000` after it, `seed: 1`. Z is not in the word.

- Second Chance is registered: `getCard("second-chance")` has `type: "advantage"`, `timing: "afterMiss"`, `needs: "nothing"`.
- It keeps the turn after a wrong letter: `callLetter Z` → phase `afterMiss { cards: ["second-chance"] }`; `playCard second-chance` → phase `turn`, `turn.player` ana, card gone from her hand, Z in `round.called`, `wrongLetters: 1`.
- The turn timer goes on with the time it had left: miss at 10000 (50 s left), play at 12000 → `turnTimer.endsAt` 62000, `afterMiss` reason gone, `countdown` `null`.
- It keeps the turn after a wrong guess, and the guess still counts: `judgeGuess false` (ana `wrongGuesses: 0`, limit 2) → pause; play → ana's turn, `wrongGuesses: 1`, `turn.guesses: 1`.
- It is refused after a miss that puts the player out: ana `wrongGuesses: 1`, `judgeGuess false` → no `afterMiss` phase, ana `out`, bruno's turn, `second-chance` still in her hand; `playCard second-chance` → same state.
- It is never played automatically: after the miss, `timerExpired` with the countdown's id past `endsAt` → same state, card still in hand.
- Moving on keeps the card and passes the turn: `declineAfterMiss` → bruno's turn, `second-chance` still in ana's hand.
- It can't be played on a normal turn: phase `turn`, `playCard second-chance` → same state.
- Holding both, the player picks one: ana holds `second-chance` and the fake `banned-letter` → the pause offers both; play `second-chance` → ana's turn, `banned-letter` still in her hand and `playCard banned-letter` → same state.
- A second miss in the same turn passes it: after the save, `callLetter K` (not in the word) → bruno's turn.
- At the wrong-letter limit the saved turn can only guess or pass: `maxWrongLetters: 1`, miss, play → `callLetter` refused, `judgeGuess true` accepted.
- A saved miss keeps the streak, because only passing the turn resets it: ana `streak: 2`, miss, play → `streak: 2`.

## Risks and questions

- **The pause is closed in `playCard`.** If `playCard` ever stops closing the `afterMiss` pause for this timing, Second Chance would leave the game in phase `afterMiss`. The timer test above catches it.
- **Merges with card-banned-letter.** Both tasks run in parallel; this one uses a fake `banned-letter`, so the order doesn't matter.

## Decisions for the owner

- Chosen: a saved miss keeps the player's streak. Why: rules.md resets the streak only when the turn passes, and Second Chance keeps the turn.
- The turn timer goes on with the time it had left, not a fresh timer. Why: "keep your turn" reads as the same turn. (default)
- Second Chance is still offered when the miss reaches the wrong-letter limit: the player keeps the turn but can only guess or pass. Why: the limit doesn't put them out, and cards.md only rules out a miss that does. (follows scope; flagged because the card is nearly useless then)
