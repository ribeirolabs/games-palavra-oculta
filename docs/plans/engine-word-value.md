# Plan: engine-word-value

## Goal

"Vale N" on the TV, the single screen, the admin and the Cut In judge shows what a correct word guess would score right now, with waiting Doubles and All or Nothing counted.

## Scope

- [Roadmap task](roadmap/wave-6.md#engine-word-value) and [owner decisions](owner-decisions.md) 109 (show the real score) and 47 (All or Nothing rechecks its limit at the guess).
- [rules.md](../scope/rules.md), Scoring, and [cards.md](../scope/cards.md#card-list): Double, All or Nothing, Toll, Cut In.

## Files owned

From the roadmap: `src/engine/view.ts` (`wordValue` only, plus the new exported `guessPoints` it needs) and `src/engine/view.test.ts`.

**Two more files need approval.** The task doesn't own them:

- `src/engine/actions/guessWord.ts`, the points loop at the top of `scoreGuess` only. Without it, the same loop exists twice, and the shown value can drift from the score.
- `src/engine/types.ts`, the comment on `PublicView.wordValue` only. It still says "double the hidden letters". `banned-letter-cleanup` also owns one comment in this file, on other lines.

`engine-turn-cards-first` (to do) also edits `view.test.ts`. This task only adds a new `describe` there, so the second to merge rebases.

## Not included

- No screen, component or translation change. They already read `view.wordValue`.
- No animation or mark when the value changes. `ui-double-waiting` (wave 7) owns that.
- No scope edit here: the session in `main/` adds one line on "Vale" to `screens.md`, with the answers below.
- No change to what a guess scores, or to when Cut In can be played (`card-cut-in-on-card`).

## Steps

1. **Share the calculation.** In `view.ts`, next to `maxWrongGuessesOf`, export `guessPoints(state, guesser: PlayerId | undefined)`, which returns `{ state, points }`.
   - It starts from twice the hidden letters and runs the `scoreGuess` hook of every card in `allCards()` for the guesser, passing the state and points along, as `guessWord.ts` does today.
   - With no round it returns 0 points. With no guesser it returns the plain value and runs no hook.
   - In `guessWord.ts`, `scoreGuess` calls it instead of its own loop and keeps the returned state, which has the cards used up. It still needs its `hidden` positions for the reveal.
   - Check: every existing test passes unchanged.
2. **Show it.** In `publicView`, `wordValue` becomes the `points` of `guessPoints` and the returned state is thrown away, so nothing is used up. The guesser is `phase.player` in `cutInGuess`, otherwise `state.turn?.player`. Update the comment in `types.ts` and add the tests below.
   - Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Then, in `pnpm dev`, play a Double and see "Vale" double at once, and return to normal after the next letter.

Nothing names a card, so Toll stays out by itself: it uses `afterGuessScored`, which this never calls. `guessWord.ts` already imports from `view.ts`, so there is no new import cycle.

## State

No new types or actions. `wordValue` stays a `number`.

## Tests

In a new `describe` in `view.test.ts`. The file replaces `./cards` with an empty list, so each case registers the real definitions it needs, imported from `./cards/double`, `./cards/all-or-nothing` and `./cards/toll`.

Unless a line says otherwise, the word is "pão de queijo" with nothing revealed (11 hidden), and it is ana's turn.

- No card → 22. The existing test, "the word is worth double its hidden letters", already covers this, 16 with P and both E's revealed, and 0 with no round. It stays as it is.
- One Double on ana → 44.
- Two Doubles on ana → 88.
- All or Nothing on ana → 66.
- One Double and All or Nothing on ana → 132.
- All or Nothing at the limit, with "jabuticaba" (10 letters): J, B and C revealed (positions 0, 2, 6, 8), 6 hidden → 36. A and B revealed (1, 2, 7, 8, 9), exactly half hidden → 10, and 20 with a Double too.
- Double on bruno during ana's turn → 22.
- Cut In by bruno, with Double and All or Nothing on ana → 22.
- Cut In by bruno, with a Double on bruno → 44. Play can't reach this today; it fixes whose effects count.
- After a wrong guess through `reduce` uses up a Double, with ana still in → 22 in `afterMiss`, and 22 again after Second Chance.
- Toll on ana → 22 (a guard for question 2). With a Double too → 44.
- No round, with a Double on ana → 0.
- Round end by "nobody" through `closeRound`, with a Double on ana → 22, as today, because the turn and the Double are gone. After a correct guess → 0, because nothing is hidden.
- No turn but a round, with a leftover Double on ana → 22.
- Building the view uses nothing up: with a deep-frozen state holding a Double and All or Nothing, `hostView` gives 132 and its `effects` still lists both.
- **The shown value is the score.** For no card, one Double, two Doubles, All or Nothing, both together, All or Nothing at half hidden, and the Cut In by bruno over ana's effects: read `wordValue`, run `judgeGuess` with `correct: true` through `reduce`, and expect the guesser's score to rise by exactly that number.

The existing `guessWord`, Double, All or Nothing and Toll tests cover the moved loop.

## Stories

None to add: the prop and its look don't change. No existing story or test shows a different number. The only effects in story states are Curse and Block, and the one `wordValue` test uses no cards.

## Risks and questions

- "Vale" can drop by more than the letters found. With All or Nothing on "jabuticaba", going from 6 to 5 hidden takes it from 36 to 10. That is decision 47 made visible, not a bug.
- While Cut In is only offered, the screens show the turn player's value. It changes to the cutter's when the host picks them.

For the owner to confirm (both recommended by product-manager, and assumed above):

1. **On the Cut In screen, whose multipliers count?** Recommended: the cutter's, since the cutter gets the points. In practice it shows the plain value, because Double and All or Nothing only last for their own player's turn. Until `card-cut-in-on-card` merges, a Cut In can still follow the turn player's Double, so "Vale" falls from 44 to 22 during that guess and returns to 44 after a miss. That is temporary: afterwards, playing a Double closes the Cut In offer.
2. **Does Toll lower the value?** Recommended: no. The guess still scores the full value, and Toll then moves half of it to another player.
