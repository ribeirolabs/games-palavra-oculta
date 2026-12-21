# Plan: anim-cancel-play

## Goal

When Cancelar takes a card back, the card flies from the pick to its place in the hand instead of snapping there. The TV and the single screen both show it, for X-Ray, Banned Letter, the target list and Card Steal's card choice.

## Scope

- Roadmap row `anim-cancel-play` in [later.md](roadmap/later.md).
- [Owner decisions](owner-decisions.md): 89 (the play and its choice are one undo step), 101 (timings are exported constants), 110 (Cancelar is undo), 113 (nothing moves on by itself).
- Design's answers of 2026-12-20, copied below because inbox files are deleted after the merge. They win over the row, whose 0.3 s fade now applies only to X-Ray and Banned Letter.

### Design's values

**The card, on every pick.** It takes 0.5 s, `io`, from the pick's size and tilt to straight and the hand's size. The attack boards draw it at 2× and −4°. It stays above everything and never fades.

**The hand, on every pick.**

- The cards to the right of the returning card each move to their next well from 0.3 s to 0.5 s, `io`. The well it lands in is empty underneath.
- A waiting Double keeps its well. A card that has to pass it moves two wells, behind it.
- If the returning card is the last one, nothing else moves.

**X-Ray and Banned Letter.** The text and the backdrop fade together in 0.3 s, `io`.

**Attack boards: target list and Card Steal.** There is no overall fade. Everything starts at 0 s unless noted, and the scene lasts 0.6 s.

- **The red and iron halves** slide off to the left and right in 0.55 s, `io`. The diagonal goes with the red one.
- **The band's word** rises to the stage word's place and size in 0.6 s, `io`. The real word stays hidden until it arrives.
- **The titles, the caption, the player rows or the target's cards, the turn time and the Cancelar button** fade out in 0.22 s, `inn`.
- **The band** fades out in 0.4 s, from 0.1 s.
- On a wide or tall window, the stone around the board goes at once, as every attack already ends.

**The frame around the card** travels with it and fades: the gold ring in 0.3 s, `io`, and the attack card's red glow in 0.22 s, `inn`.

**The old turn time** fades in place with its text and doesn't count, while the real timer has already jumped back.

**No motion** when the card doesn't return to the turn player's hand, or with reduced motion. The timer jumps back with no count-up.

**Cancelar during the flight up:** our motion starts from where the card is.

## Files owned

- `src/animations/anim-cancel-play.tsx`, `.timing.ts` and `.stories.tsx` (new)
- `src/animations/index.tsx`: one import, and one sibling of `AnimationQueue` inside `Animations`
- `src/components/TargetPicker/TargetPicker.tsx` and `src/components/StealPicker/StealPicker.tsx`: only `data-part="picker-card"` on the stage card's tilted wrapper

## Shared with anim-ban-letter

That task merges first. Then `main` is merged into this branch before steps 2 and 3 and the final checks.

- **It owns** the events `cardPlayed` and `letterBanned`, `anim-card-play.*` (the flight up, X-Ray and Banned Letter only), `anim-ban-letter.*`, the `bannedLetter` moments, and every edit to `XRayPick`, `Alphabet` and `StageFooter`.
- **We use from it.** Its plan isn't approved yet, so check these names after the merge:
  - In `motion.ts`:
    - `handWell(main, index, waiting): HTMLElement | undefined`
    - `cardFlight(): { elapsed: number; index: number } | null`: the running flight up, or `null`
    - `flightBox(from: Box, rest: Box, elapsed: number): Box`: where that flight's card is
  - The shared `LetterPick` in `src/components/LetterPick/`.
  - `data-part="pick-card"` on `StagePick`.
  - The lengths of the backdrop and the hand's slide, from `anim-card-play.timing.ts`.
- **The names differ on purpose.** The attack pickers say `picker-card`, so its flight up doesn't start there.
- **If its plan is held back,** we add `handWell` and `pick-card` ourselves with those names, draw the alphabet copy as the moments do today, and drop step 3.

`single-guess-line` changes `turn.tsx` and `cutIn.tsx` in the single screen's moments. We touch neither.

## Not included

- **Playing a target or steal card still snaps in.** Only its Cancelar moves. See Decisions.
- **Deflect's "who gets it" snaps back, as today.** Its Cancelar returns to the countdown, and the defense goes to the defender's hand, not the turn player's. The trigger leaves `choosingRedirectTarget` out.
- **Desfazer after the choice was made snaps back, as today.** The pick is already closed, so there is nothing to fly from. The row covers only Cancelar.
- No motion on the admin.
- No engine change, no new text, and no change to `useRevealing` or `useBeforeLetter`.

## How it works

**When it plays.** An undo leaves `events` empty, so there is no event to play. The component keeps the previous view in state, as `AnimationQueue` does, and plays when all of these are true:

- The previous phase was `choosingPosition`, `choosingLetter`, `choosingTarget` or `choosingSteal`, with its `play`.
- The new view has no events and is no longer in one of those phases.
- `play.player` is the turn player, and their hand has `play.card` now and didn't before.
- The players are the same in both views. Without this, a target who leaves during a Card Steal pick would match: the card goes back to the thief with no event, but nobody pressed Cancelar.

A finished Card Steal emits `cardEarned`, so it can't match, even when it takes another Card Steal. Going back to a countdown or to the target list doesn't return the card, so it can't match either. Desfazer during a pick is the same undo, so it plays too.

**What it draws.** The scene freezes the two views when it starts.

- **The copy.** An inert copy of the pick, drawn from the previous view. On the single screen it has what that screen draws: number chips, turn time, Cancelar, darkened letters and tiles. `targets` exists only in the single screen's view, which tells the two apart. A pick that was paused is copied paused, with no Cancelar. Any other copy has it, because only a pick that Cancelar could undo starts the scene.
- **The card.** The copy's own card is hidden. A separate `Card` flies from its measured box to the real card's box in the well. It carries its own ring or glow, which fades on the way. It is drawn above the hand, and above a waiting Double.
- **X-Ray and Banned Letter.** The whole copy fades as one group over the identical real word and alphabet, so nothing dips or doubles. It reaches a wide stage's sides with `--bleed`.
- **Attack boards.** The parts are found by their order in the region, as `exit` in `anim-attack-defend` does, with the same end positions. The word's end place and size are measured from the real word, so long phrases land right. The real word's slot waits at opacity 0, not `visibility: hidden`, so a word guess opened at once still gets the focus.

**The real hand.** It already shows the card back. Web Animations hide that card until the scene ends and hold the cards to its right at their old wells until 0.3 s, so re-renders can't undo it. The old and new wells come from `wellOf` with the waiting Double. A card that has to pass that Double moves behind it. A hand can't hold the same power card twice, so the returned card is found by its id.

**When it stops early.** The layer ignores clicks and keys, so the host can act at once. The scene ends, and everything it hid comes back, as soon as:

- events arrive, or the phase, the turn player, their hand or the word changes
- card details, the menu or the word peek open, because the scene is drawn above them. It also doesn't start under them.

A manual pause covers nothing, so it doesn't stop the scene. The next letter pressed mid-scene removes it in the same render, before `anim-letter` measures the stage.

## Steps

Run the four checks in AGENTS.md after each step: `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`.

### 1. Attack pickers (can be built now)

- Add `picker-card` to both pickers, and the timing constants.
- Write the trigger, the card's flight, the hand and the opening board. Until step 2, the trigger knows only `choosingTarget` and `choosingSteal`, so the other two picks keep snapping.
- Mount it in `index.tsx`. The glob there also loads this file, so it needs a default export. With no `fileFor` row it never plays as an event, like `anim-startup`.
- Until `handWell` arrives, find the hand's group by its `aria-label` and take the child at `wellOf(...)`, as `useHiddenCards` does. `stageParts(...).hand` is only a box.
- **Check:** the target and Card Steal stories, and the existing undo, target, steal and `Animations` stories.
- **Commit:** `feat: animate Cancelar on the attack pickers`

### 2. X-Ray and Banned Letter (after the merge)

- Add the copy with `StagePick` and `LetterPick` (for its open look, an empty `onLetter` inside the inert box), fading as one group, and fly the card from `pick-card`. Switch to `handWell`.
- **Check:** the X-Ray and Banned Letter stories.
- **Commit:** `feat: animate Cancelar on the X-Ray and Banned Letter picks`

### 3. Cancelar during the flight up (after the merge)

`cardFlight()` tells whether a flight up was running. With a flight, everything starts where it had got to, with no jump:

- **The card** leaves from `flightBox`, between its well and the copy's `pick-card`, still in 0.5 s.
- **The copy and the card's gold ring** start their 0.3 s fade at the opacity they had reached: both fade in by `io` and are full from 0.3 s on.
- **The hand's cards** start from where they were in their 0.2 s slide, wait there until 0.3 s, then move home.
- **The card's place in the hand** is the flight's `index`.

**Read `cardFlight()` in the scene's `useState` initializer, never in an effect.** The flight's cleanup clears it in the commit that removes the pick. Our structure allows this:

- The trigger compares the views while it renders and sets its state there. React then renders it again at once and mounts the scene in the same pass, before that commit.
- So the trigger must not move into an effect, and each play needs a new `key`, so the initializer runs again.
- StrictMode runs the initializer twice, but both runs come before the commit. Its second run of the effects uses the value already kept in state.

**Check:** the early-cancel stories.
**Commit:** `feat: start Cancelar's motion from a card in flight`

## Stories

`Animations/CancelPlay` runs on the real `TvScreen` and `SingleScreen`. One harness in the story file starts from `doubleGame`, plays a list of actions and undoes with the real `restore` and `followUp`. No fixture file is needed. Each `play` uses `record` and `eventually` from `fixtures/anim-double`.

- **Each pick cancelled**, on the TV and on the single screen: X-Ray, Banned Letter, the target list, Card Steal. The card is never missing or drawn twice, and the attack boards never show two words. Two more cover a paused pick undone with Desfazer, and a Card Steal pick with nothing to take.
- **The hand:** a middle card with one to its right, the last card, and a waiting Double to pass.
- **Nothing plays:** a finished pick, a steal that takes another Card Steal, a return to the countdown from Card Steal and from Deflect's redirect pick, Desfazer after the choice was made, a target who leaves during the Card Steal pick, and reduced motion.
- **Host acts mid-scene:** a letter is pressed, the menu is opened, and the same card is played again at once. The scene is gone and nothing stays hidden.
- **Cancelar during the flight up:** X-Ray and Banned Letter only. The card's first place is where the flight left it.
- **Shapes:** a tall stage, a wide stage, and eight players with a long name.

## Review

`code-reviewer`, `product-manager` and `design-reviewer`. `rules-tester` doesn't run, because `src/engine` doesn't change.

## Assumptions

- The band's fade is `io`, as in `exit`.

## Risks

- **The helpers from anim-ban-letter aren't written yet,** and its plan isn't approved. Both plans agree on what they do: `from` is the card's box in its old well, not the well's, and `flightBox` stays at `rest` once the flight's time is up.
- **An early Cancelar on the single screen.** The pick's letter wells appear at once, but our copy starts partly faded, so they may lighten a little in the first frame. Check it in `pnpm dev`.
- **The hand's cards have their own zoom** (`[zoom:.95]`), so a distance between wells is divided by it.
- **The parts are found by order.** A later change to a picker's markup can break the opening. The two-words check in the stories would catch it.

## Decisions for the owner

1. **Should playing a target or steal card get its motion too?** The design has one: the card flies to the centre, then the board splits and the list comes in (`opening` in `docs/design/animations`). No roadmap task covers it, so after this task those cards snap in but fly back. Recommendation: yes, as a separate task in `later.md`.
