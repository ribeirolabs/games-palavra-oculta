# Plan: anim-card-details

## Goal

On the TV and the single screen, an opened card flies from its place to the big card's place, and back on closing. Jogar plays the big card itself. The admin's block fades in.

## Scope

- [screens.md, Card details](../scope/screens.md#card-details).
- [Design](../design/animations/index.html): `DT` and the `dt_*` scenes. Design's answer of 2026-12-21 is copied here, because inbox files are deleted.

### Timings, in seconds

- **Opening:** backdrop 0.3 `io`, to its own opacity. Band 0.4 `out`, from 430 px below. Card 0.45 `io`. The small face covers the big one and fades from 0.08 to 0.2.
- **Closing:** backdrop 0.2 `io`. Band 0.22 `inn`. Card 0.32 `io`, with the small face back from 0.16 to 0.28.
- **No place on screen:** the card rises with the band (0.4 `out`) or drops with it (0.25 `inn`).
- **Jogar, every card:** backdrop 0.3 `io`, band 0.22 `inn`. The card takes its scene's flight, `FLY_UP`, with the small face in from 0.12 to 0.24. Extra Life drops with the band.
- **Jogar, Double and All or Nothing:** the card lands in its lifted place in 0.32 `io`, already lifted, so neither it nor its icon plays the 28 px rise. Everything else in `anim-played-card` starts one shared 0.32 s later, with the same lengths and curves: the badge pops at 0.32, the icon leaves then and lands at 0.84, and so do its bump, the "Palavra vale" count and the tiles' "+2". The line and the tiles show the old values until then. A second Double lands behind the first in place of its own slide. The other cards close the gap from 0. From the hand nothing changes, and reduced motion shows everything at once.
- **The X** fades with the backdrop. **Admin:** 0.2 `out`, rising 12 px, and no closing.

## Files owned

The roadmap has no row for this task, so I propose:

- New in `src/animations/`: `CardDetailsMotion.tsx`, its stories, and `card-details.timing.ts`
- `src/animations/`: `index.tsx`, `motion.ts`, `undone-play.ts`, `attack-board.ts`, `anim-card-play.tsx`, `anim-remove-letters.tsx`, `anim-remove-letters.timing.ts`, `anim-played-card.tsx`, `WordValue.tsx`, `word-value.timing.ts` and its test, and the `CardDetailsMidScene` story of `anim-attack-open`
- `src/components/`: `Stage/`, `CardDetails/CardDetails.tsx`, `AttackCountdown/AttackCountdown.tsx`, `AfterMissPrompt/AfterMissPrompt.tsx`, `AdminMoment/AdminMoment.tsx`
- `src/screens/single/moments/cardDetails.tsx`, `cutIn.tsx`, and the stories of `cardDetails` and `cardPlay`
- `src/screens/admin/moments/cardDetails.tsx`

**Merges after anim-all-or-nothing,** which turns `anim-double.tsx` into `anim-played-card.tsx`, adds `undone-play.ts`, and edits `motion.ts`, `index.tsx` and `Stage.tsx`. Steps 1 and 2 can be built before; steps 3 and 4 start from its code.

**Conflicts with anim-idle:** `CardDetails`, `AttackCountdown`, `AfterMissPrompt` and `index.tsx`. Whoever merges second also marks this scene `data-playing`, so cards lie flat while it plays.

## Not included

- No engine change: the public view already has `cardDetails.at`, and its card is masked.
- No change to `anim-cancel-play`.
- The tiles' "+2" isn't in this branch. Whichever task merges second adds the shared delay to it (`LANDED_AT` in `card-details.timing.ts`).

## How it works

**One component,** `CardDetailsMotion`, is the first child of `AnimationLayer`. `Animations` passes it `view` and `finishing`. It compares views while rendering, as `useUndone` does, and goes from opening to open, then to closing or played. Details already open on mount start as open.

**The flying card** is drawn in the layer, over the real big card, which stays hidden meanwhile. Its small face is a clone of the element it came from, so a face-down card stays masked. It scales width and height apart, since the two cards' shapes differ, and takes the tilt from its place's computed `rotate`. The clone and the closing copy are `inert`.

**The closing** draws a copy of `CardDetails` from the previous view, so the real one unmounts at once and the turn's controls, keys and timers work as today.

**The card's place** is found from `at` and measured again on closing. The first match wins:

1. `attack`: the picker's or the countdown's attack card.
2. `pending`: the full-hand choice's new card.
3. `waiting`: the footer's lifted card. A second Double played by Jogar lands on `second-double` instead, behind the first.
4. `hand`: its last-place card, full-hand card, countdown defense or after-miss card. Then, only in phases that leave the stage visible, the footer for the turn player (their panel draws no cards) or `[data-hand]` in the owner's panel.

Attack boards and round results cover the stage, so a hand card under them has no place. On closing, the place counts only if it holds the same card.

**The empty place** has opacity 0 for as long as the details are open, and until the card lands. A layout effect sets it on every commit and its cleanup restores it, so it also holds when mounted open, under reduced motion and after a remount. It hides the wrapper where there is one, so no glow, badge or red mark stays.

**What interrupts it:**

- **Another card during the opening:** its card and text show at rest. The band and backdrop carry on, in an effect that doesn't depend on `at`.
- **Closing or Jogar during the opening:** card, band and backdrop start from where they are, read from the animations' own progress.
- **The menu or the peek** during the opening: the details show at rest.
- **Closing and played** end on any change in `ground()`, exported from `undone-play.ts`.
- A closing that arrives with another event doesn't start. Undo adds no replay.

**Jogar is two saves.** `closeCardDetails` and `playCard` usually reach the screens as two states, but stories batch them, so "played" can follow open or closing. It needs `lastActionType` to be `playCard`, `lastCard` to be that card and the owner's hand to be shorter, since `lastCard` can be left from an earlier play.

**Where a played card starts.** `motion.ts` holds the big card's current box with its player and card. The played state's layout effect sets it, and its cleanup clears it. Picks and attack boards (`anim-card-play`) and `anim-remove-letters` start from it when both match, and skip `sizeName`; otherwise they use `leftFrom`, which doesn't change. Their card then moves under ours, and shows when ours ends.

- Our card needs the flight's end: the pick card's rest, or the top position of the board or the removed letters, which become exported constants.
- `anim-played-card` and the count in `WordValue` add the shared delay when the box matches.
- With that box, the pick's veil and the removed letters' veil start at full opacity.
- When `finishing` is true, our card goes away and the board's own card finishes.

## Steps

Run the four checks after each step, plus the stories named.

### 1. Details over the real stage

Today the single screen's details draw a second, plain stage, so an attack board would vanish in the first frame.

- `Stage` gets `clear`: no stone, so what is behind shows. `Details` calls `Stage` directly instead of `SingleStage`, with only the overlay and the controls. `HostControls` is opaque and as tall as the line behind, so Chutar and Cartas don't show through.
- The Cut In and Pressure tabs stay, inert, under the details.
- `AtRoundEnd` checks the results of the moment behind.
- **Check:** single `cardDetails`, `cutIn`, `fallbacks`; `Stage`.
- **Commit:** `refactor: draw card details over the real stage`

### 2. Admin

- `AdminMoment` takes a `className`. The details pass a `starting:` transition with `motion-reduce:transition-none`, as `CancelPill` does.
- **Check:** admin `cardDetails`.
- **Commit:** `feat: fade in the admin's card details`

### 3. Opening and closing

- Add the component, the timings and the `data-part` names on the details' parts, the countdown's cards and the after-miss card.
- Raise `AnimationLayer` from `z-10` to `z-30`, above the TV's details (`z-20`).
- **Check:** the new stories, `CardDetailsMidScene`, TV `cardDetails`.
- **Commit:** `feat: animate card details opening and closing`

### 4. Jogar

- Add the played state and the start box.
- `PlaysDouble` and `PlaysAllOrNothing` wait for the card to land.
- **Check:** the new stories, `cardPlay`, `anim-double`, `anim-all-or-nothing`, one story per pick in AttackOpen, CancelPlay, BanLetter and RemoveLetters.
- **Commit:** `feat: play a card from its open details`

## Stories

`Animations/CardDetails` uses `UndoGame`, with one behavior each:

- **Opens and closes,** one card visible in every frame: footer, a panel's face-down card (no defense id in the page), tilted attack card, waiting Double, new card.
- **No place:** a hand card under the round results rises. A card gone on closing drops.
- **Another card during the opening:** the band doesn't jump.
- **Closing during the opening:** nothing jumps.
- **Closing lets go:** a letter clicked at once is called, and the scene ends.
- **Menu during the opening:** nothing is drawn over it.
- **Jogar:** X-Ray, Block, Remove 3 Letters, Double, second Double, All or Nothing, Extra Life. The card starts at the big card's box. Double, second Double and All or Nothing assert the 0.32 s delay.
- **Stale box:** Extra Life from its details, then X-Ray from the footer, which starts at its well.
- **Jogar in two states,** on the TV.
- **Early target** after Jogar: no jump.
- **Mounted open** and **reduced motion:** no scene, and the card's place is empty until closing.
- **Tall stage.**

`Stage` gets a `Clear` story.

## Risks

- **Answered by design:** a played Double's or All or Nothing's icon waits for the card to land, and all after it with it, as one shared delay.
- **Known limit:** an early Cancelar or an early banned letter, within `FLY_UP` of Jogar, makes the card jump to the path from its well, and the backdrop can lighten in one frame.
- **Known limit:** closing a card and playing the same card from the hand within 0.32 s plays it from the details' place.
- **Effect order:** the start box must be set before the played scene measures, so the component comes first in the layer. Its card uses `z-1` to stay on top.
- **A resize mid-flight** can misplace the card until the scene ends, as in the other scenes.
