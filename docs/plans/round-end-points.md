# Plan: round-end-points

## Goal

On all three round ends, each pedestal shows where the player's points of the round came from: the word, a Toll or letters. The tiles show what each letter really paid.

## Scope

- [rules.md](../scope/rules.md), Scoring, Round end and Game end; [cards.md](../scope/cards.md#card-list).
- [Owner decision 180](owner-decisions.md): the bands and their colors.
- Heights, tiles and motion: the design the owner approved on 2026-12-20, [tv-round-end-points.html](../design/screens/tv-round-end-points.html) and `inbox/dev/round-end-points.md`, "The owner picked idea 3" ("the spec" below).

## Files owned

- `src/engine/types.ts` (`RoundEnd` only), `src/engine/actions/guessWord.ts`, `src/engine/roundPoints.ts` (new) and its test
- Existing tests: `guessWord.test.ts`, `guessWord.edge.test.ts`, `all-or-nothing.test.ts`, `toll.edge.test.ts`, `toll.combos.test.ts`
- `src/components/RoundEnd/` (with a new `heights.ts`), `src/components/Pedestal/`
- `src/components/WordBoard/rows.ts` (`LETTER_POINTS` leaves) and `WordBoard.tsx` (comments)
- `src/animations/anim-round-end.tsx` and its stories
- `src/i18n/pt-BR/ui-pedestal.ts`, `src/theme/colors.css`, `src/theme/shadows.css`
- `docs/scope/rules.md` (one paragraph)

## Not included

- No change to scoring, scene times, the podium or the admin panel.
- No written round total, "+0" or "Letras 0".

## State

The "guessed" kind of `RoundEnd` gains `points?: number`: what the guess scored before any Toll, missing only in older saves. The rest derives from it and `roundPoints`, so players gain no state.

## Steps

### 1. The engine tells the word points

`scoreGuess` adds `points` to `end`. Tests that compare the whole `end` gain the value.

Commit this alone, and rebase it on `card-pressure-anytime` and `anim-remove-letters`, which also change `types.ts`, before merging.

### 2. The points by source

`src/engine/roundPoints.ts` holds two pure functions:

- `roundBands(player, end)` returns `word`, `toll` and `letters`, each missing when it is 0. `word` is the guesser's `points` minus all `tolls`, `toll` is the player's entry in `tolls`, and `letters` is the rest of `roundPoints`.
- `tilePoints(end, hidden)` returns `points / hidden`, or nothing when nobody guessed or `hidden` is 0.

**Older saves:** without `points`, the guesser's `word` is their whole `roundPoints` and a tile is worth `LETTER_POINTS` (2), which moves here.

In `rules.md`, replace the paragraph "The end of each round shows…" with:

> The end of each round shows the revealed word and one pedestal per player. A pedestal is at least as tall as the player's score calls for, and taller when its content needs the room. A higher score never has a shorter pedestal than a lower one, and equal scores have equal heights.
>
> Each pedestal also shows where the player's points of the round came from. A source with no points isn't shown.
>
> - **Word:** the guesser's word points, after Double, All or Nothing and any Toll.
> - **Toll:** the points the player took with Toll.
> - **Letters:** the player's letter points, X-Ray's included, after Double and Curse. If All or Nothing wiped the round's points, only those earned later count.
>
> After a correct guess, each letter it turned over shows its part: the word points before any Toll, divided by the hidden letters.
>
> The podium uses the same pedestals, as tall as each player's score, with their place and score, in gold, silver and bronze for the top three. Names sit above the pedestals.

Check: `pnpm test:run`.

### 3. The screen and its animation, in one commit

The animation reads the pedestal's children and `roundPoints`, so splitting this would break it in between.

**`heights.ts`:** `pedestalHeights(row, topScore, cap = 284)` follows the spec's "Heights". Each player gets the largest own height among everyone with the same score or less. A top score of 0 counts as ratio 0.

**`Pedestal`** gains two optional round-only props: `letters`, the grey band above the score and under any gold or rust one, and `height`, which replaces the formula. The podium passes neither.

**Text and theme:** "Letras" goes in `ui-pedestal.ts`, in its own element beside "+n". `#6f7b78` joins `iron-550` as a near match. Add `iron-665` (`#505b58`) and `--shadow-iron-bar` (`inset 0 -4px 0 #333c3a`). The text uses `cream-65` and `text-shadow-drop-2`.

**`RoundEnd`** passes the bands, heights and tile points. The animation's badges use `tilePoints` too.

**Motion.** Work out the row at up to three moments, each with its scores, bands and heights, always with the final top score:

| Moment           | Guesser                                      | Toll players                            |
| ---------------- | -------------------------------------------- | --------------------------------------- |
| Before the guess | Score without the word band; letters only    | Score without their share; letters only |
| Word landed      | Score plus all `tolls`; the full word points | As before                               |
| Final            | As the still screen                          | As the still screen                     |

- **Heights:** every column that changes, neighbours included, gets one `track()` over `GROW`, then over `TOLL_MOVE` when there are `tolls`. This replaces `height`, `fitted` and the 150 px minimum.
- **Cap:** 308 at "Word landed", or 284 under a two-row word, as today.
- **Gold band:** its number counts from 0 to the full word points over `GROW`. Under a Toll it then counts down to the word band over `TOLL_MOVE`, started inside `after()`.
- **Guesser's score:** it starts with the letters in it (17, not 14, in the drawing).
- **Older saves:** `word` is all of `roundPoints`, so the score starts at `score - roundPoints`, as today, with no grey band on the guesser.
- **Grey bands** never animate: the band opening above pushes them down.
- **Other ends:** the moments are equal, so no height moves. The row order before "Bia passa Nina" keeps using `score - roundPoints`.

**Pitfalls:**

- `partsOf` must take the last child as the score, not `children[1]`.
- A Toll player without a column is skipped, but their share still counts in the guesser's numbers.

Check: the stories against the drawing, also with reduced motion, and the `Podium` stories unchanged. Then `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

The word is "jabuticaba" with A, U, T and I hidden (six positions), so a guess is worth 12, or 6 once A is open. Ana guesses unless stated.

In `roundPoints.test.ts`, through the reducer with the real cards:

- `a Double on a letter counts as letters`: Double, A, guess. Word 6, letters 6.
- `a cursed letter gives no letters band`: A under Curse, guess. Word 6 only.
- `X-Ray's points count as letters`: X-Ray on A, guess. Word 6, letters 3.
- `after All or Nothing wipes the round, only later letters count`: ana loses 5 and, on her next turn, calls A and guesses. Word 6, letters 3. Without the A, word 12 only.
- `a Toll player's letters leave out the share`: carla has 3 and a Toll on ana. Ana word 6; carla Toll 6, letters 3.
- `several Tolls leave the guesser the rest`: bruno's Toll, then carla's. Word 3, bruno 6, carla 3. Both by bruno: word 3, bruno 9.
- `a Toll player who left still lowers the word band`: carla leaves at the round end. Word 6.
- `a round nobody guessed shows only letters`: completed, and everyone out.
- `an older save keeps the guesser's points in one band`: no `points`, ana with 15. Word 15, tile 2. A Toll player with 9, 6 of them taken, still has letters 3.
- `each tile shows its part of the word points before any Toll`: 2, under a Toll too; 4 with Double; 6 with All or Nothing; 24 with two Doubles and All or Nothing.
- `no hidden letters give no tile points`: `hidden` 0, with and without `points`.

In `guessWord.test.ts`: `the round end tells the word points without the letter points`. Ana has 3; `points` is 12 in the phase and the event.

In the Toll tests, existing cases gain `points`: 12, 24 under Double, 144 under two Doubles and All or Nothing, 2 with one letter hidden.

## Stories

Existing guessed stories gain `points`, and letter points where drawn.

- **`Pedestal`:** letters only; gold with letters; rust with letters; two-digit values; score 0.
- **`RoundEnd`:**
  - `Guessed`, `Completed`, `Nobody`, `WrappedGuessed` and `WrappedToll`, with letters.
  - `EightPlayersTwoTolls`, as drawn. Its `play` checks each body's `offsetHeight`, since the row is zoomed: Nina, Rui, Ana and Leo 216, Bia 158.
  - `LowScoresToll`: Nina and Leo tied at 5 with two bands each, Davi at 0.
  - `GuessedDouble` ("+4"), `GuessedAllOrNothing` ("+6"), `GuessedHighest` ("+24").
  - `WipedPoints`: no grey band for that player.
  - `OlderSave`: one gold band, "+2".
  - `TollPlayerLeft` and `GuesserLeft`: the others keep their bands, and the tiles their points.
- **Animation:** letters in `Guessed`, `Completed`, `Nobody`, `Toll`, `TwoTolls`, `TollEightPlayers`, `TollLowScores` (neighbours grow) and `TollLongPhrase`; `points` also in `SamePlayerTwice` and `TollPlayerLast`; new `GuessedAllOrNothing` and `OlderSave`.

## Risks

- Design never played the Toll with letters, so the owner should watch `Toll` and `TollLowScores` before the merge.
