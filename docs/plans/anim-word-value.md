# Plan: anim-word-value

## Goal

A played Tudo ou nada or Dobro lifts, its icon flies to "Palavra vale", and the number counts up. Undoing the play sends the icon back. "Palavra vale" now counts down every time it falls. The TV and the single screen play it.

## Scope

- [screens.md](../scope/screens.md): Word value, Undo. [cards.md](../scope/cards.md): All or Nothing, Double.
- Design: `inbox/dev/anim-all-or-nothing.md`, 2026-12-21 00:13, 00:33 and 00:46. Exact values are in `docs/design/animations/index.html` (`ap_*`, `db_*`, `certa`, `estrela`).

## Files owned

Stories beside a file are included.

- `AN/WordValue.tsx`, `AN/word-value.timing.ts` and its test (new)
- `AN/anim-played-card.tsx`, its `.timing.ts`, `AN/FlyingIcon.tsx` (new)
- `AN/UndoPlay.tsx`, `AN/undone-play.ts` and its test (new)
- `AN/anim-all-or-nothing.stories.tsx` (back from eb173f0)
- `AN/anim-double.tsx` and its `.timing.ts`, `AN/anim-letter.tsx` and its `.timing.ts`, `AN/anim-cancel-play.tsx` (two exports), `AN/motion.ts`, `AN/index.tsx`
- `src/fixtures/anim-double.ts`, `docs/scope/screens.md`

**Depends on:** ui-value-icons, step 1.

## Not included

- How a played card ends: [anim-all-or-nothing](anim-all-or-nothing.md). Until then the ends look as today, but the number counts.
- Motion on the host panel, and sound (there is no sound code).
- A count for a rise without a play, such as an undone letter, turn end or wipe, or a missed Cut In. The number and any icon change at once.

## Steps

One commit each. **After step 1 the implementer stops and the owner judges it live.**

### 1. Joga

- **`WordValue`** sits beside `AnimationQueue`, so it outlives every scene, and no scene touches the number. Its rules:
  - It keeps the number on screen in its own ref and never reads it from the DOM.
  - A layout effect writes on every view change, so React's final number never flashes. It writes the ref's number while a count waits or runs, and the view's own otherwise.
  - While a count waits or runs, a frame loop writes the number and its width on every `worth-number`, and `--grow` on every `worth`. So a scene's copy that mounts in a second commit is right before its first paint. At rest it writes only the real line, because a copy shows its own old view.
  - It changes the existing text node's `nodeValue`, never `textContent`, which would remove React's node.
  - Its cleanup can run twice, as under StrictMode: it stops the loop and writes the last view's value.
- From eb173f0 it keeps the easing, the growth and the width that opens once to the last number's. The card's loop, its path and the copied line don't come back.
- **`anim-played-card`** plays `allOrNothingPlayed` and `doublePlayed`. The `doublePlayed` branch of `anim-double.tsx` goes, with the timings only it used. The real card lifts, its badge pops at 0.2 s, and a copy of its icon flies from the card's art, cream turning gold. Across and down are two moves, 0.08 s apart, on two nested boxes, which makes the curve. The real icon is hidden until the copy lands at 0.52 s, then bumps while the number counts.
- **A second Double** slides in and pops "×4" as built. Its icon starts from the place it was held in. A copy of the old line shows "×2" until 0.52 s.
- **Check:** the owner sees "Joga" and "Joga com Dobro ao lado" at normal speed, then both Double scenes.

### 2. Desfaz

- An undo has no event. **`UndoPlay`**, also beside the queue, compares the view before and after. A pure function tells the undo: no events, the same round, turn player and tiles, the old effects without the last one, which was the turn player's Double or bet, and that card back in their hand. Only undoing that play fits. A reload has one view, so nothing plays.
- The badge leaves, the icon flies back, and the real card settles and stays clickable. It stops when the game moves on, by `CancelPlay`'s own check.
- **Second Double:** one icon leaves from the shared one's place, and the badge and the icon that stays read "×2" at once. The other cards make room with `moveHand`.
- **Undone before the icon lands:** it starts back from its place beside the number. The number hadn't started to rise, so it doesn't count.

### 3. Every fall

- One pure function in `word-value.timing.ts` says when to count and to what, from the two views and the number on screen. The last row wins over the others:

| Change                                      | Count starts                              |
| ------------------------------------------- | ----------------------------------------- |
| Card played                                 | 0.52 s, growing to 1.4                    |
| Letter or X-Ray                             | 0.35 s after its last tile starts to turn |
| Wrong letter that loses the card            | 1.2 s, as the card drops                  |
| Bet wiped                                   | 0.35 s, without the triple                |
| Double lost after a wipe                    | a second count, at `WIPED_SCENE_MS`       |
| Turn ends with the card unused              | at once                                   |
| Play undone                                 | 0.05 s                                    |
| Other falls (a Cut In guess, a player left) | at once                                   |
| Round over, even by a wipe, or a new round  | never                                     |

- **During a count**, a new one starts from the number on screen. If the scene it waits for is cut short, it starts at once. A view with the same value doesn't restart it.
- **`anim-letter`** loses its bump of "Palavra vale" at each tile. A copy of the old line stays only when a card leaves or the round ends.
- **Half open:** the bet's drop moves from 0.68 s to the start of the count, as the "×3" leaves and the icon turns grey. Until then both keep their open look.
- Pressure doesn't change the value. No count holds a clock: after a turn end its last 0.45 s run over the next turn.
- `screens.md`, Word value, gains: "On the TV and the single screen the value counts to its new number when a card raises it and whenever it falls, except at a round end or for a new round's word."
- **Check:** all of `pnpm test:stories`.

**In every scene:** reduced motion shows the final state at once. Moves overlap, so nothing stops between them.

## Tests

The count's function, in node:

- One line per row of the table, with one and three tiles, a star and an X-Ray.
- **Wipe with two Doubles:** 168 to 56, then to 14. With Segunda chance offered, only to 56. When it ends the round, no count.
- **Cut In guess with a bet and two Doubles on:** it falls to the cutter's value at once. When the guess ends in a miss, the value goes back up with no count.
- **Turn player leaves with a bet on:** one count at once, to the next player's value.
- **Letter during "Joga":** from the number on screen, up or down.
- **Undone before 0.52 s, the same value, or a rise with no play:** no count.
- **Details opened before a letter's count:** it starts at once.
- **Played, undone and played again, with the same effect id:** it counts each time.

The undo's function:

- **Found:** the bet, a Double, a second Double, a bet beside a Double, and both undos of a card played twice with the same effect id.
- **Not found:** an undone letter, turn end or X-Ray, Cancelar, a round end, and a view where only the clock changed.

## Stories

- **`Animations/AllOrNothing`**, on both screens: `Played`, `PlayedBesideDouble`, `PlayedBesideTwoDoubles`, `PlayedGainsDigit`, `PlayedFivePlaces`, `PlayedCrowd`, `PlayedInterrupted`, `Undo`, `UndoBesideDouble`, `UndoMidScene`, `CutInFalls` (no icons), `Reload`, `ReducedMotion`.
- **`Animations/Double`:** `PlayedGainsDigit`, `UndoPlay`, `UndoSecond`.
- **`Animations/Letter`:** `CountsDown` for one tile, three, a star and an X-Ray. No frame shows the final number first.

**Must change:** `Letter/BetDrops*` expects one jump at the drop, now a count. `Double/PlayedIntoFourthPlace` counts two moves, and `Played` waits for the badge after the lift.

## Risks and questions

- No open questions.
