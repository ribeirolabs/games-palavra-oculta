# Plan: fix-round-end-toll

## Goal

After a correct guess under a Toll, the round end shows the guesser's reduced share and each Toll player's share. The guesser earns everything first, then the Toll's part moves to the player who takes it.

## Scope

- [cards.md, Toll](../scope/cards.md#card-list), and [owner decisions 48 and 160](owner-decisions.md).
- Look: [tv-round-end-toll.html](../design/screens/tv-round-end-toll.html). Motion: design's answer in `inbox/dev/fix-round-end-toll.md`.

## Files owned

From the roadmap: `src/components/RoundEnd/`, `src/components/Pedestal/`, `src/animations/anim-round-end.tsx` and their stories.

The plan also needs these, which the coordinator should add:

- `src/engine/types.ts` (`RoundEnd` only) and `src/engine/actions/guessWord.ts`
- `src/engine/cards/toll.edge.test.ts` and `toll.combos.test.ts` (new tests only)
- `src/animations/anim-round-end.timing.ts`
- `src/hooks/useRevealing.ts` (the `roundEndSteps` call)
- `src/theme/colors.css` and `src/theme/shadows.css` (new tokens)

`fix-toll-mark` also owns `types.ts` and the Toll tests, and `card-pressure-anytime` expects `types.ts`. The edits are on different lines; whichever merges second rebases.

## Not included

- No change to how a Toll splits points, and none to `toll.ts`.
- No "-4" or icon on the guesser, and nothing flying between pedestals.
- No shares on the admin panel.

## Steps

### 1. The engine records what each Toll player took

In `types.ts`, the "guessed" kind of `RoundEnd` gains `tolls?: { player: PlayerId; points: number }[]`. Its comment says: one entry per player, their Tolls added up, only above 0, missing when nothing was taken and in older saves.

In `scoreGuess`, compare every other player's `roundPoints` before and after the `afterGuessScored` hooks, and list those who gained, in seat order. Leave the key out when the list is empty. `closeRound` already puts `end` in the phase and the event, and both reach the screens unchanged.

Check: `pnpm test:run`.

### 2. The rust band

- **Theme:** add `rust-545` (`#8f6a5f`), `rust-690` (`#6b4a41`), `--shadow-rust-bar` (`inset 0 -4px 0 #4a302a`) and `--text-shadow-drop-2` (`0 2px 0 rgb(0 0 0 / 0.45)`). The number is the existing `cream-65`.
- **`Pedestal`:** add `toll?: number`, round only, never together with `gain`. It draws a band in the same place and size as the gold one, with `CardArt` `toll` and then "+n". Name, cap and body stay iron.
- **Icon size:** 52 px with a 12 px gap, written in `em` of the 64 px number, so both shrink with the font when the band opens.
- **Screen readers:** the icon's wrapper has `role="img"` and the label `t("i18n-cards.toll.name")`, "Pedágio". No new text is needed.
- **`RoundEnd`:** pass each player's `points` from `end.tolls`. The guesser's `gain` stays `roundPoints`, which is already reduced.

Check: the stories below, against the design page.

### 3. The points move

**Timing.** In `anim-round-end.timing.ts`, add `TOLL_HOLD = 0.35` and `TOLL_MOVE = 0.8`. `roundEndSteps` takes the whole `RoundEnd` as `end` instead of its kind, so the scene and `useRevealing` can't disagree. When `end.tolls` is present, `freeCardAt` is 1.15 s later, and the arrows, card, bar and `length` follow. Otherwise every time stays as today.

Seconds after the last pedestal lands:

| From | To   | What happens                                                                                                                                                                                            |
| ---- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.45 | 1.55 | The guesser grows to their points before the Toll (`roundPoints` plus all `tolls`): "+8", 25                                                                                                            |
| 1.55 | 1.9  | Hold                                                                                                                                                                                                    |
| 1.9  | 2.7  | `io`, together: the guesser comes down (band 8 to 4, score 25 to 21); each Toll player's band opens from 0 (height and font size), its number counts from 0, their score counts up and their body grows |
| 2.7  | 3.02 | The guesser's and Toll players' scores pop. The guesser's doesn't pop at 1.55                                                                                                                           |
| 3.5  |      | The last-place card, or the bar (2.35 today)                                                                                                                                                            |

**Heights.** The scale uses the final top score throughout, so no other pedestal moves.

- The guesser's height before the Toll is Pedestal's formula without its cap at the top score, limited to 308 px (284 + 24). Under a two-row word the limit stays 284 px, or the names would cover the tiles: a leader who stays first keeps their height while the numbers count down.
- A Toll player's body starts at the formula for `score - points taken`.
- A body with an open band is at least 150 px (76 band, 6 margin, 68 score). Animate to the larger of that and the formula, so `min-h-fit` never cuts the motion short. The guesser's growth without a Toll uses the same helper: same end, smoother for low scores.

**Pitfalls.**

- The guesser's body height moves twice, so use one `track()` from `motion.ts`. Two `play()` calls on one property cover each other.
- `count()` writes its first value at once. Start the second count of a number inside `after()`.
- Set the guesser's band number to its value before the Toll on mount, and restore every counted text in the cleanups.
- A band's number is its `lastChild` text node: React splits `+{n}` in two, and a Toll band starts with the icon. `count()` writes the number without the "+". `children[0]` of a body is a band only for the guesser and the Toll players.
- Skip a Toll player without a column. This only guards the code: the scene plays right after the guess, with everyone still in the game. A player who leaves later is only missing from the still screen.

**Reduced motion** keeps ending the scene at once, showing the final screen.

Check: the animation stories, also with reduced motion, then `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

The guess is worth 12 unless stated. Each test checks `phase.end` and the `roundEnded` event's `end`.

In `toll.edge.test.ts`:

- `the round end tells what a Toll took`: ana's Toll on bruno, ana with 3 letter points. `tolls` is ana 6, without the 3.
- `the round end tells what each of two Toll players took`: carla's Toll lands first, then ana's. Ana 3, carla 6.
- `the round end adds up two Tolls by the same player`: one entry, ana 9.
- `a Toll that took 0 is left out of the round end`: one tile hidden (2 points), ana's Toll, then carla's. Only ana 1.
- `a Cut In guess under a Toll tells the share too`: bruno guesses on ana's turn under carla's Toll. Carla 6.
- `a Toll player who is out still shows their share`: ana is out when bruno guesses. Ana 6.
- `without a Toll on the guesser the round end has no tolls`: no Toll, a Toll on another player, and a sender who left before the guess. `toStrictEqual({ kind: "guessed", by })`.

In `toll.combos.test.ts`, with the real cards:

- `the round end tells the half taken after Double`: ana 12.

## Stories

- **`Pedestal`:** `RoundToll`; `RoundTollLow` (score 1 of 40, band and score uncut); a two-digit "+12".
- **`RoundEnd`:**
  - `GuessedToll`, the design's main board.
  - `TwoTolls`, where one Toll player also has letter points.
  - `SamePlayerTwice`: one "+6", guesser "+2".
  - `EightPlayersTwoTolls`, the design's third frame.
  - `WrappedToll`.
  - `LowScoresToll`: a band taller than a neighbor with more points.
  - `TollPlayerLast`: band and last-place card.
  - `TollPlayerLeft`: no band for them, guesser still reduced.
- **Animation:** `Toll`, `TwoTolls`, `SamePlayerTwice`, `TollEightPlayers`, `TollLongPhrase`, `TollLowScores`, `TollPlayerLast`. `Guessed` must play as before.

## Open questions

None.

## Risks

- Design drew the motion's start and end but never played it, so the owner should watch the `Toll` story before the merge.
