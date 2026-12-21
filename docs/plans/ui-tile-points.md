# Plan: ui-tile-points

## Goal

While a Double is active, each closed tile shows what a called letter earns now: "+2", "+4" with two, doubling with each one more. The TV, the single screen and the host panel show it.

## Scope

- [rules.md](../scope/rules.md), Scoring. [cards.md](../scope/cards.md): Double, Curse, X-Ray.
- Design: `double-tile-points`, the `tv-double-*` and `host-panel-*double*` stills, and group "Dobro" in `docs/design/animations/index.html`. Its scenes wait 0.4 s first; times here leave that out.
- [screens.md](../scope/screens.md) gains this after "Word value":

> - **Points on closed tiles:** while the turn player has an active Double, each closed tile of the word shows what a called letter earns there: "+2" with one Double, "+4" with two, doubling with each one more. Only Double shows them: without one, no tile shows points, and All or Nothing doesn't change them. Open tiles, spaces and hyphens never have them. They are hidden while the turn player is cursed, because the next correct letter earns nothing, during a Cut In guess, while a word guess is typed and while an X-Ray position is picked. They stay while the game is paused. The TV, the single screen and the admin panel show them.

## Files owned

`C/`, `S/` and `AN/` are `src/components/`, `src/screens/` and `src/animations/`. Stories beside a file are included.

- `src/engine/letterWorth.ts` and its test (new)
- `C/WordBoard/WordBoard.tsx`, `variants.ts`
- `C/LetterPick/LetterPick.tsx`
- `S/tv/TvScreen.tsx`, `S/single/SingleScreen.tsx`, `S/admin/AdminScreen.tsx`
- `AN/anim-tile-points.timing.ts` and its test (new)
- `AN/anim-played-card.tsx`, `AN/UndoPlay.tsx`, `AN/anim-letter.tsx`, `AN/motion.ts`, `AN/index.tsx`
- `AN/anim-double.stories.tsx`, `AN/anim-all-or-nothing.stories.tsx`
- `src/fixtures/anim-double.ts`, `docs/scope/screens.md`

**Depends on:** anim-idle, anim-word-value and anim-all-or-nothing, all merged to `main`. This task starts on top of their code.

- **Shared with anim-idle:** `C/WordBoard`, `TvScreen`, `SingleScreen`, `src/fixtures/anim-double.ts`.
- **Shared with the other two:** `anim-played-card`, `anim-letter`, `motion.ts`, both story files, `src/fixtures/anim-double.ts`. `UndoPlay` and `screens.md` are only anim-word-value's.

**Check again before starting:**

- The closed face is still an inner element with a 9 px border.
- `anim-played-card.timing.ts` has the icon's landing, 0.52 s. Use it, don't add another.
- `anim-played-card` and `anim-letter` each draw their own copy of the old word, as `anim-double` and `anim-letter` do today. `Before` doesn't.
- `test:run` includes `src/animations/**/*.test.ts`.

## Not included

- Points on the small word under the attack boards.
- Animation on the host panel.
- "Letra vale ×2" on the host panel, which also stays under a Curse. That is a follow-up.

## Steps

One commit each. Run AGENTS.md's checks after each one.

### 1. The badge, still

- **`letterWorth.ts`** has two pure functions of the public view, like `roundPoints.ts`; `types.ts` doesn't change. `letterWorth` gives the turn player's `waitingDouble.times`, or nothing without a Double or when cursed. `closedTilePoints` is the same, but nothing in `cutInGuess` and `choosingPosition`.
- The three screens and `LetterPick` pass `closedTilePoints(view)` to `WordBoard`. The guess and X-Ray boards pass nothing.
- The scenes' copies of the old word get `letterWorth(before)`. It ignores the phase, so an X-Ray's scene has the badges. On the single screen, where typing had already hidden the badges, the copy gets nothing after a typed guess (`lastActionType` is `guessWord`), right or wrong. `SingleScreen` says so with a `typed` prop on `Animations`. The TV never hid them, so there they leave as usual.
- **`WordBoard`:** `points` moves to both looks, and also serves closed tiles.
- **Stage:** the round end's badge as a child of the closed face, so it turns with it. It is 16 px from the left and 244 px from the top of a full tile, which inside the border is 7 and 235. Keep `raised().badge()` as it is, because `anim-round-end` uses it.
- **Host:** centered over the bottom edge, 7 px outside it. 20 px high, 6 px side padding, 6 px corners, Share bold 15 px, the same colors, 1.5 px ring. No tile or gap changes size.
- **Host order:** the tile is a container, so the order goes on it, not on the badge. With points, each tile sits above every later one, by its index, inside an isolated board. So the badge covers the row below, and the prize tile's star still covers the next tile.
- The badge is `aria-hidden`, with `data-part="tile-points"`. Tile labels don't change: every tile has the same number, and the Double's own badge already says "×2".
- `stageWord` in the fixtures skips the badges, so `anim-attack-open`'s split on "+" still counts words.
- **Check:** the stories of the board and the screens against the stills, then `Animations/*`.

### 2. Arriving, changing and leaving

| Move         | Start                  | Motion                                                                                         |
| ------------ | ---------------------- | ---------------------------------------------------------------------------------------------- |
| Arrives      | the icon lands, 0.52 s | 0.6 to 1 with a fade, 0.24 s, `back`, 0.04 s apart left to right, the whole wave 0.4 s at most |
| "+2" to "+4" | the icon lands, 0.52 s | all at once: new number, 1.1 to 1, 0.26 s, `io`                                                |
| Leaves       | the card starts to go  | all at once: 1 to 0.6 with a fade, 0.18 s, `inn`                                               |

- `anim-tile-points.timing.ts` exports these numbers, step 3's, and `pointsGap(tiles)`. The 0.4 s runs from the first badge's start to the last one's end.
- **First Double:** the real badges wait, hidden, for their turn. A cursed player's icon lands and no badge arrives.
- **Another Double:** a copy of the old word, with the old number, covers the real one until 0.52 s.
- **Turn end and right guess:** the badges leave at 0 s, also when a bet pays first.
- **A wiped bet beside a Double:** they leave when the Double drops, and stay if Segunda chance keeps the turn.
- **"Desfaz":** `UndoPlay` draws a copy of the old word, whose badges leave at 0 s. Undoing another Double plays the change on the real badges at 0 s, down to the lower number.
- **At once, with no wave:** a Cut In, typed guess or X-Ray pick starts or ends; a Curse lands on the turn player (Reverse, Deflect), under the attack's scene, or is undone; the turn player leaves, or the player who cursed them does.
- **Check:** `Animations/Double` and `Animations/AllOrNothing`.

### 3. Letters

- **A letter that scores:** as its tile starts to turn, the badge fades in 0.12 s. The flying number starts on the badge, at 52/84 of its size times the tile's zoom, and rises to its usual place in 0.55 s, `io`, growing to full size. Then it flies as today. This replaces its pop, for the star and X-Ray too.
- Place it from the tile's root, not the badge, which can be mid-turn.
- **No badge** (no Double, or cursed): the number pops as today.
- **A correct letter that lifts the Curse,** with a Double waiting: the badges arrive with the normal wave in the scene's last 0.4 s, on the copied word. None arrive if another Curse stays or the round is over.
- **X-Ray that scores nothing:** the badge turns away with its tile.
- **A wrong letter that ends the turn:** the state has already dropped the Double, so draw the copied word there too, and let its badges leave at `WRONG_SHOWS_AT` with the card. The word's "no" moves that copy. The canvas shake is only the wiped bet's hit.
- **Check:** `Animations/Letter`, then the whole `pnpm test:stories`.

**In every scene:** reduced motion shows the final state at once. A reload, and an undo of anything but a Double, play nothing. No scene gets longer.

## Tests

**`letterWorth.test.ts`**, both functions on the public view:

- No Double, a bet alone, or no turn: nothing.
- One Double: 2. Two: 4. A bet beside one: 2.
- A Double and a Curse: nothing.
- `cutInGuess` and `choosingPosition` with one Double: `closedTilePoints` gives nothing, `letterWorth` gives 2.
- **The number is what a letter pays:** with one and two Doubles, calling a letter on one position scores `letterWorth`. A cursed one scores 0, and `letterWorth` is back after it.

**`anim-tile-points.timing.test.ts`**, on `pointsGap`: one and five tiles, 0.04 s; six and twenty, the last badge ends at 0.4 s.

## Stories

- **`Components/WordBoard`:** `Points` (with open tiles and a hyphen), `PointsFour`, `PointsEight`, `PointsPrize`, `PointsWrapped`, `HostPoints` (75, 48 and 34 px, prize tile, two rows, "+8"; tiles keep their boxes, and no badge or star is covered).
- **All three screens:** one and two Doubles, paused; none when cursed, in a Cut In or in an X-Ray pick. The stage ones also have a bet beside a Double, a bet alone (none) and Banned Letter's pick. The single screen types a guess (none), then cancels it.
- **`Animations/Double`:** check the badges in `Played`, `SecondPlayed`, `WordHit`, `WordMissWithOffer` (they stay), `UnusedTurnEnd`, `UndoPlay`, `UndoSecond` and `ReducedMotion`. New: `WordHitTyped` and `WordMissTyped` (single screen, with `guessWord`, which `WordHitSingle` doesn't use: no badge shows), `WordHitTypedTv` and `WordMissTypedTv` (the same guesses on the TV: the badges leave), `PlayedLongPhrase`, `PlayedCursed`, `PlayedInterrupted` (a letter called mid-wave), `CurseReversed` (gone, then back on undo), `LeavesOnTurn` (the player leaves: gone at once, none for the next player).
- **`Animations/AllOrNothing`:** check them in the paid, wiped and unused stories beside a Double.
- **`Animations/Letter`:** check them in `DoubleHit`, `DoubleHitFour`, `DoubleHitStar`, `DoubleHitCompletes`, `DoubleMiss`, `DoubleMissWithOffer`, `DoubleCursed` (the wave) and the `DoubleXRay*` ones. New: `DoubleHitLongPhrase`, for the number's start on a small tile.

## Risks and questions

- **Host tiles under 48 px** aren't in the design. Look at the 34 px row.
- No open questions.
