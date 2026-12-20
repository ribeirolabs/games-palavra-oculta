# Plan: anim-attack-open

## Goal

When Block, Curse, Toll or Card Steal is played, the card flies to the centre, the board splits and the player list comes in, on the TV and the single screen. Today the list snaps in.

## Scope

- [Roadmap task](roadmap/later.md), and [cards.md, Choosing a target](../scope/cards.md#hidden-defense-cards).
- [Owner decisions](owner-decisions.md) 101, 110, 122 and 172.
- [Design](../design/animations/index.html): `opening` in the script, up to 3 s. Design's answer of 2026-12-20 adds the stone, the glow, the turn time and the short finish. Its values are copied here, because inbox files are deleted after the merge.

### Timings

Start and length in seconds, from the card leaving the hand. Places are canvas px.

- **Card, up:** 0, 0.55, `out`, to x754 y130, scale 2.2, −3°.
- **Red glow:** 0, 0.3, `io`, fades in.
- **Hand:** 0, 0.2, closes its gap as in X-Ray's flight.
- **Word:** 0.7, 0.6, `io`, from the stage's place and size to the band's.
- **Band:** 0.7, 0.45, `io`, fades in.
- **Halves and diagonal:** 0.75, 0.5, `io`, from the sides.
- **Card, left:** 0.8, 0.5, `io`, to its resting place.
- **"Nina ataca":** 1.1, 0.4, `out`, from −90 px.
- **"Quem?":** 1.15, 0.4, `out`, from +90 px.
- **Shake:** 1.2, 0.25, 5 px.
- **Turn time and Cancelar:** 1.2, 0.4, `out`, fade in together.
- **Rows:** 1.2 and 0.07 apart, 0.45 each, `out`, from +160 px.
- **Caption:** 1.25, 0.4, `out`, from 24 px below.
- **Stone around the board:** 1.25, at once.

The timing file exports these and the scene's length, as a function of the number of rows (decision 101). The last row or the caption ends it, whichever is later: 1.86 s for four rows, 2.07 s for seven.

**The short finish** plays when the target is picked in the first 1.3 s. It takes 0.25 s, `out`. The implementer may tune it between 0.2 and 0.35 s, and then tells design the value.

- The card, halves, diagonal, band and word go together from where they are to their resting places, with no shake.
- Rows and texts that aren't in yet never show. Those on screen fade out.
- Then the hit, the countdown or the card choice starts from its normal start. The stone appears when the parts arrive.

## Files owned

The roadmap leaves these to this plan.

Steps 1 to 3:

- `src/animations/anim-attack-open.timing.ts`, `anim-attack-open.stories.tsx` and `attack-board.ts` (new)
- `src/animations/anim-card-play.tsx`, `anim-cancel-play.tsx` and their stories
- `src/animations/motion.ts`: one helper taken out of `backdropIn`
- `src/screens/single/moments/cardPlay.stories.tsx`

Steps 4 and 5 add:

- `src/hooks/useOpeningFinish.ts` (new)
- `src/animations/index.tsx`: one prop
- `src/screens/tv/TvScreen.tsx` and `src/screens/single/SingleScreen.tsx`: which view they draw

`card-pressure-anytime`, in progress, also edits `anim-cancel-play.stories.tsx` and `cardPlay.stories.tsx`. Whichever merges second resolves the conflicts and adds the Pressure stories.

## Not included

- **Card Steal's card choice.** Its opening is the target list, which always comes first, even with two players. The card choice comes later and appears as today.
- **Deflect's redirect pick and the countdown** appear as today.
- **Pressure played out of turn.** Its card isn't in the footer's hand, so it will snap in, as its Cancelar does.

## How it works

**When it plays.** `anim-card-play` plays the opening when `cardPlayed` is from the turn player and the stage has a `picker-card`. Reverse, Deflect and today's Pressure never emit `cardPlayed`. Once `card-pressure-anytime` gives Pressure a target list, Pressure on your own turn opens like Block, with no change here.

**During a letter's scene** (decision 172), the new action ends that scene at once, as any action does today. The opening starts from the letter's result.

**After an undo** there is no event, so a list that comes back has no opening. Card Steal's Cancelar (decision 122) never returns to the list, and works as today.

**What moves.** Web Animations move the picker's own parts, so re-renders don't disturb them.

- **Board:** `picker-card`'s parent, never a search for a region. Its parts are found by order. The optional turn time and Cancelar come last, so they are "the rest".
- **Card:** one `track()` for both moves. Two animations with `fill: "both"` would let the later one win from the start.
- **Word:** the band's word covers the stage's word from the first frame, then shrinks. The stage's slot stays at opacity 0, so exactly one word shows. Both boxes are measured, so long phrases fit.
- **Rows:** their list is zoomed, so the 160 px is divided by its zoom.
- **Shake:** the board itself.

**Inline styles.** The effect's cleanup restores all of them, so an early unmount leaves nothing.

- **No stone** on the board and its overlay, so the stage shows behind. Back at 1.25 s.
- **The card's `z-index`,** because the band's word is drawn after it. Removed at 1.35 s.
- **The board at its overlay's full height,** or it cuts off the card on a tall stage, whose hand is below 1080 px. Removed at the end.

**Menu, card details, word peek or a pause:** the action empties `events`, so the scene unmounts and the list is complete. Keys and clicks work from the first frame.

**Cancelar during the opening.** The cancel scene already draws a copy of the picker. It runs the opening's moves on that copy and pauses them at the seconds reached.

- **The card:** `home()` on the paused copy gives its centre, and the computed `scale` and `rotate` give the rest.
- **Halves, diagonal, word and band** go back from their computed values.
- **Everything else** fades in place. The hand already works through `cardFlight()`.

Cancelar's timings don't change. The shake isn't copied, so it can jump by 5 px at most.

**The short finish** holds the old view, so it needs no copy:

- **When:** `useOpeningFinish(view)` compares each view with the one before, while rendering, as `CancelPlay` does. If the old one had the target list, the new one comes from `chooseTarget` and `cardFlight()` is under 1.3 s, it returns the old view for 0.25 s more.
- **What waits:** both screens draw that view, with their controls, `Animations` and `data-phase`. On the TV the hook goes inside `TvStage`. The real picker stays mounted, so nothing of the hit, the countdown or the card choice can show early. Then the new view arrives whole, and `attackHit` plays from its start.
- **The motion:** a prop on `Animations` tells the running opening to finish. It reads every part's current values, stops its timeline, its `onDone` timer included, and moves from there. It never calls `onDone`, which would unmount the scene and snap the list in: the hold's own end unmounts it. Reading them is shared with Cancelar.
- **The clock:** `useTicker` and `useBeforeLetter` keep the real view, and the countdown's end time comes from the engine. The ring simply appears 0.25 s in.
- **Any source:** it reacts to the new state, so a click or key on the single screen and a click on the admin work alike.
- **Another action:** any new state ends the hold and shows at once. The engine refuses a second pick, which changes nothing. Desfazer plays the cancel scene from where the opening would have been, so parts can jump a little.

## Steps

Run the four checks in AGENTS.md after each step, and commit each on its own.

### 1. Share the board's parts

- Move into `attack-board.ts` what `openBoard` in `anim-cancel-play.tsx` knows: the parts, the closed halves and diagonal, and the band word's place over the stage's word.
- **Check:** the CancelPlay stories pass unchanged.

### 2. Card, halves and word

- Add the timing file, and these moves to `attack-board.ts`, taking the board and the card's and word's starting boxes, so step 4 can run them on a copy. The other parts appear together when the halves meet.
- Call them from `anim-card-play.tsx`, with the inline styles. Take the ring's fade out of `backdropIn`, to use it for the glow.
- Don't call `startFlight` on a board yet, so Cancelar keeps starting from the resting place.
- Replace the `TargetCard` stories, which assert that nothing plays. `AfterALetter` waits for its row to show, and `ReplayedMidScene` for the opening to end.
- **Check:** the AttackOpen and CancelPlay stories.

### 3. Texts, rows and shake

- Add the remaining moves and the length function.
- **Check:** the AttackOpen stories, with eight players.

### 4. Cancelar during the opening

- Call `startFlight` for the whole opening, and start from the paused copy on a board. X-Ray and Banned Letter keep `flightBox`.
- **Check:** the early-cancel stories, X-Ray's and Banned Letter's included.

### 5. The short finish

- Add the hook, the prop and the finish's moves, and draw the held view on both screens.
- `OpensPickCardSteal` in `cardPlay.stories.tsx` waits for the card choice, which now comes 0.25 s later.
- **Check:** the early-pick stories, and the target, reaction and steal stories of both screens.

## Stories

`Animations/AttackOpen` runs the real screens in `StrictMode`. Each story checks that every frame shows one card and one word, and that no animation or inline style is left.

- **Opening:** Block and Card Steal, on both screens, starting from the well and the stage's word.
- **Toll,** with a player out of the round: their dimmed row comes in with the others.
- **No leak:** face-down cards stay face down in the rows and in the cancel copy, and the band's word shows only what the stage's does.
- **Hand:** first, middle and last card, and a waiting Double.
- **After a correct letter,** and while its scene still runs.
- **Shapes:** tall stage, with the whole card visible in the first frame; wide stage; long phrase; eight players; two players.
- **Menu, card details, word peek and pause** mid-scene.
- **The opening doesn't play:** reduced motion, Reverse, Deflect's redirect pick, Card Steal's card choice, and a list reopened by undoing a player's leave.
- **Timer:** it shows its real value during the scene.

With step 4, `Animations/CancelPlay` adds Cancelar while the card rises, the halves move and the rows come in, on both screens, and once on a tall stage. No part jumps and the hand ends complete.

With step 5, early picks, on the TV from outside the screen, as the admin does, and on the single screen by click and by key:

- **One that hits, one that opens the countdown, and Card Steal.** No part jumps. Nothing of the next screen shows before the finish ends, the target's new mark included.
- **The countdown's end time** is the engine's.
- **While the rows come in:** those showing fade, and the others never show.
- **After 1.3 s, and with reduced motion:** no finish.
- **Menu, Desfazer, Cmd Z and Esc during the finish:** it ends at once and nothing stays hidden. The three undos give the card back.
- **The same state sent again to the TV** during the finish doesn't cut it.

## Risks

- **Parts are found by order,** so a picker's markup change can break both scenes. Step 1 keeps that in one file, and the stories catch it.
- **The hold covers the single screen's control line and keys too.** For those 0.25 s, Esc is still Cancelar, as on the list being shown, and takes the whole play back, as Desfazer would. Only after the finish does it let the attack through.

- **Stories aren't part of the four checks,** which run only the engine's tests. Each step also runs the stories it names, in Storybook.

## Decision for the owner

**One branch or two?** Recommendation: one branch, with one commit per step. The alternative merges steps 1 to 3 first and puts steps 4 and 5 in a new task, `anim-attack-open-early`. That is easier to review, but until the second merges, a quick pick makes the card jump, and an early Cancelar shows the whole list for an instant before it closes.
