# Plan: round-end-double

## Goal

On all three round ends, a pedestal gets its own Double band: the points the player had only because of Double. The other bands show their points without Double, so the bands add up to the round's points. After a doubled word, Double's band opens before any Toll takes its share.

## Scope

- [rules.md](../scope/rules.md), Round end; [cards.md](../scope/cards.md#card-list), Double.
- The owner-approved design of 2026-12-20 in `inbox/dev/round-end-double.md`: "Show what Double gave at the round end" ("the spec") and "Toll band timing with a doubled word" ("the Toll answer"); the five Double frames of [tv-round-end-points.html](../design/screens/tv-round-end-points.html) and `rd_dobro` in [the animations](../design/animations/index.html).
- Builds on [round-end-points](round-end-points.md).

## Files owned

- `src/engine/types.ts` (`Player`, `RoundEnd` only), `src/engine/cards/double.ts`, `x-ray.ts`, `all-or-nothing.ts`, `src/engine/actions/callLetter.ts`, `guessWord.ts`, `startRound.ts`
- `src/engine/roundPoints.ts`, `roundPoints.test.ts`, `roundPoints.edge.test.ts`
- Existing tests, only where they compare a whole `end` or player under Double: `guessWord*`, `toll.*`, `double*`, `x-ray*`, `all-or-nothing*`, `callLetter*`, `startRound*`
- `src/components/Pedestal/`, `src/components/RoundEnd/`, `src/screens/RoundResults.tsx`
- `src/animations/anim-round-end.tsx`, `.timing.ts`, `.stories.tsx`
- `src/theme/shadows.css`
- `docs/scope/rules.md` (one paragraph)

## Not included

- No new text: the band shows Double's icon (labelled `i18n-cards.double.name`, as Toll's) and "+N".
- No change to scoring, the tiles' values, the podium or the host's panel.

## State

- `Player.doublePoints?: number`: Double's part of the round's letter and X-Ray points.
- The "guessed" `RoundEnd` gains `doublePoints?: number`, Double's part of the word points the guesser kept after any Toll, and `doubleTimes?: number` (`2^n` for `n` Doubles). Both are set together, only when Double's part of the word is above 0: several Tolls can make it 0 even with Doubles, and then the round end plays as today. The animation needs the word without Double and before the Toll (`points / doubleTimes`), which the Tolls' rounding doesn't let it work out from the other numbers.

All three are missing when there is no Double and in older saves; the engine removes the key rather than writing 0 or `undefined`. They are state, so undo and saves keep them. A save from before this task shows no Double band, and its bands still add up.

## Steps

### 1. The engine records Double's part (its own commit)

- `double.ts` exports `doublePart(state, player, final)`: `final` is what the letter scored after every hook, Curse included, and the result is `final - final / 2^n`, with `n` the player's active Doubles in `state`. `callLetter.ts` and `x-ray.ts` add it to `doublePoints` when above 0.
- `guessWord.ts`, `scoreGuess`, only when the guesser has active Doubles before `guessPoints` ends them: `doubleTimes` is `2^n` and `plain` is `points / doubleTimes`. Rerun the cards' `afterGuessScored` on `next` (doubled points added, before the Toll) with `plain`, dropping the state; kept without Double is `plain` minus the guesser's loss in that rerun. Double's part is what the guesser kept minus that; only when it is above 0 does `end` get `doublePoints` and `doubleTimes`. Without Doubles there is no rerun (`guessWord.test.ts` expects one call).
- `all-or-nothing.ts` removes `doublePoints` only where the wipe zeroes `roundPoints` (above the limit). `startRound.ts` removes it in the new round.

Check: `pnpm test:run`.

### 2. The bands

`roundBands` returns `double`: the player's `doublePoints`, plus `end.doublePoints` for the guesser. `word` loses `end.doublePoints`; `letters` is `roundPoints - word - toll - double`.

In `rules.md`, replace the paragraph "Each pedestal also shows…", its list and the tiles' sentence with:

> Each pedestal also shows where the player's points of the round came from. A source with no points isn't shown. Word and Letters show their points without Double, and Double shows the rest, so the sources add up to the round's points.
>
> - **Word:** the guesser's word points, after All or Nothing and any Toll.
> - **Toll:** all the points the player took with Toll. None of them count as Double's, for either player.
> - **Letters:** the player's letter points, X-Ray's included, after Curse.
> - **Double:** what the player would not have had without it: their doubled letter points minus the normal ones, and the word points they kept minus those they would have kept without Double, after the same Tolls.
>
> If All or Nothing wiped the round's points, only those earned later count, Double's included.
>
> After a correct guess, each letter it turned over shows its part of the word points before any Toll, Double's included. So the tiles add up to the word band plus the word's part of Double and any Toll.

### 3. The still screen

- **`Pedestal`** gains `double`, a band of the spec's sizes after `letters`; icon and gap in em, as Toll's, so they shrink when the band opens. Every band and the score get a `data-part` (`word`, `toll`, `letters`, `double`, `score`).
- **Theme:** gradient `brass-420` to `brass-620`; add `--shadow-brass-bar`, `inset 0 -4px 0 var(--color-advantage-to)`.
- **`heights.ts`:** the Double band adds 58, so the tallest stack is 274.
- **`RoundEndPlayer`** gains `doublePoints?`, passed by `RoundResults` and the animation. The animation keeps `double` as is in every moment, so nothing moves yet.

### 4. The Double step

`partsOf` finds the parts by `data-part`. With `end.doubleTimes` set and `plain = points / doubleTimes`, the guesser's moments are:

| Moment               | Guesser: gold, Double, score                  | Toll players |
| -------------------- | --------------------------------------------- | ------------ |
| Before the guess     | none; letters' part; as today                 | as today     |
| Gold landed (`GROW`) | `plain`; letters' part; plus `plain`          | as before    |
| Double in            | `plain`; plus `points - plain`; plus `points` | as before    |
| Final (Toll move)    | as the still screen                           | as today     |

- **Double in** starts 0.25 s after the gold step and lasts 0.6 s, `io`. Its band opens (`open`) when it was missing, or counts on from the letters' part. No pop.
- **Toll move**, after `TOLL_HOLD` as today: gold counts down to `word` and Double to its final value, while each Toll player's band opens with their whole share.
- **Heights:** every column tracks each moment. Before the Toll, the cap is today's: 308, or 284 under a two-row word.
- **Pop:** the guesser's score pops once, at the end of the Toll move, or without a Toll at `growAt + GROW + 0.85`, the end of Double in.
- **Timing:** `DOUBLE_AFTER` (0.25) and `DOUBLE_OPEN` (0.6) go in `.timing.ts`. `roundEndSteps` adds their 0.85 s to `freeCardAt`, and the component adds it to its own `moveAt` (`growAt + GROW + TOLL_HOLD`). The height steps, today a `GROW` step plus one when `taken > 0`, gain the Double in step.

Check: the stories against the drawing, `rd_dobro` and the Toll answer's table, also with reduced motion. Then `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

"jabuticaba" with six hidden, so a guess is worth 12, or 6 once A is open. Ana guesses unless stated. In `roundPoints.test.ts`:

- `Double's part of a letter and of the word goes on its own band`: Double, A, guess. Word 6, letters 3, Double 9. Replaces "a Double on a letter counts as letters".
- `a letter called before Double isn't doubled`: A, Double, U, guess. Word 4, letters 4, Double 5.
- `two Doubles leave a quarter on the other bands`: two Doubles, A, guess. Word 6, letters 3, Double 27.
- `a cursed letter under Double gives Double nothing`: Curse, Double, A, guess. Word 6, Double 6.
- `Double ends with the turn`: Double, A, a wrong guess; her next turn, guess. Word 6, letters 3, Double 3.
- `Toll takes from the doubled word, and Double shows what the guesser kept thanks to it`: carla's Toll, two Doubles, guess. Ana word 6, Double 18; carla Toll 24; `end` has `doublePoints` 18, `doubleTimes` 4.
- `with several Tolls, Double's part rounds as the Tolls do`: bruno's and carla's Tolls; A, Double, guess. Ana word 2, letters 3, Double 1; bruno 6, carla 3.
- `Tolls that leave Double nothing of the word show no Double step`: bruno's, carla's and bruno's Tolls; A, U, Double, guess. 8 gives 4, 2 and 1, keeping 1; plain 4 gives 2, 1 and 0, keeping 1 too. Ana word 1, letters 4; bruno Toll 5, carla 2; `end` has neither `doublePoints` nor `doubleTimes`.
- `a Toll player's own Double stays on their band, the share doesn't`: carla has 2, 1 from Double, and a Toll; ana Double, guess. Ana word 6, Double 6; carla Toll 12, letters 1, Double 1.
- `All or Nothing's triple stays on the word band`: ana has 5; All or Nothing, Double, guess. Word 36, letters 5, Double 36.
- `a miss under All or Nothing wipes Double's part too`: ana has 5, 2 from Double; All or Nothing, miss: no `doublePoints`. Her next turn: Double, A, guess. Word 6, letters 3, Double 9.
- `a miss under All or Nothing at the limit keeps Double's part`: the same 5 and 2; All or Nothing, U, miss. `doublePoints` stays 2.
- `a Cut In guess isn't doubled, and the turn player keeps her Double band`: ana Double, A; bruno's Cut In guess. Bruno word 6; ana letters 3, Double 3; no `end.doublePoints`.
- `completed and nobody rounds keep Double's part of the letters`: Double, A, U, T, I: letters 6, Double 6. Nobody, bruno with 2, 1 from Double: letters 1, Double 1.
- `a new round starts with no Double part`: the key is gone.
- `a save without Double's parts keeps them in the other bands`: `points` 24, no `doublePoints`, ana 30. Word 24, letters 6.

Updated: in the edge file, the lone X-Ray becomes word 10, Double 10, and the scoring X-Ray word 6, letters 3, Double 9. The random games' ledger gains `double` (letter events split by the player's Doubles before the action, the word by the rule above, wiped with the rest); the test, renamed `the four bands add up to the round's points…`, asserts that sum for every player. In `double.edge.test.ts` the ×8 turn gives word 10, letters 6, Double 82. In `guessWord.test.ts`: `the round end tells Double's part of the word`: Double, guess; `doublePoints` 12, `doubleTimes` 2.

## Stories

- **`Pedestal`:** Double alone; letters and Double; gold, letters and Double; rust, letters and Double; three digits ("+72", 113).
- **`RoundEnd`:** the drawn frames `GuessedMixedDouble`, `WrappedDouble`, `GuessedHighest` (now +24, Letras +3, Dobro +72), `EightPlayersDoubleToll` and `NobodyDouble`; also `CompletedDouble`, `GuessedDouble` updated and `SaveBeforeDoubleBand`. Each `play` checks no body's content overflows.
- **Animation:** `Double` (as `rd_dobro`); `DoubleLettersAndWord` (counts on); `DoubleLettersOnly` (no added time); `DoubleToll`, the Toll answer's example (a word of 8 at ×4: gold +8, Double +24, then gold +4, Double +12, Leo +16), with Nina's letters also doubled so the Toll leaves their part on Double; `DoubleTwoTolls` (the same 32: the Tolls take 16 and 8, leaving 8; plain 8 leaves 2, so gold +8 to +2, Double +24 to +6, Toll players +16 and +8); `DoubleEightPlayers`; `DoubleLongPhrase`; `NobodyDouble`; `CompletedDouble`.

## Risks

- Likely conflicts: `types.ts`, `double.ts`, `callLetter.ts` and `x-ray.ts` with the Double hand tasks; `Pedestal/` and `shadows.css` with other visual work.
- `inbox/dev/round-end-double.md` also holds the Double hand answers: delete it only when those are merged too.

## For the coordinator

- **Roadmap, `round-end-double`:** Covers becomes the spec, the Toll answer and the frames. Files owned: this plan's list. Depends on: double-whole-turn (merged); the design wait is over.
- **Owner decision, 2026-12-20:** Double's points get their own band at the round end, after Letras; the other bands and the tiles follow the spec's points 3 to 5.
