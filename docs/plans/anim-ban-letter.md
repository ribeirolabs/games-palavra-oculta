# Plan: anim-ban-letter

## Goal

When Banned Letter is played, the card flies from the hand to the top while the stage goes dark. When a letter is picked, the card flies onto it, the letter turns banned and the stage comes back. Both stage screens play it: the TV and the single screen.

## Scope

- Roadmap row `anim-ban-letter` in [later.md](roadmap/later.md). Its "then the turn passes" is older than decision 117: the same player's turn goes on.
- [Owner decisions](owner-decisions.md) 101 (timings are exported constants), 110 (Cancelar is undo), 117, 118, 127 and 128.
- Design: the answer in `inbox/dev/anim-ban-letter.md`. Its values are copied into the steps, because the file is deleted after the merge.

## Files owned

Stories and tests beside a file are included. `AN/`, `C/` and `S/` are the roadmap's abbreviations.

- `src/engine/types.ts` (two events), `src/engine/actions/playCard.ts`, `src/engine/cards/banned-letter.ts`, `src/engine/view.test.ts`
- `AN/anim-card-play.tsx`, `AN/anim-ban-letter.tsx` and their `.timing.ts` files (new)
- `AN/index.tsx` (two `fileFor` rows), `AN/motion.ts` (the helpers below)
- `C/LetterPick/` (new), `C/XRayPick/` (part names and one class)
- `S/single/moments/bannedLetter.tsx`, `S/tv/moments/bannedLetter.tsx`
- `src/fixtures/anim-double.ts` (a `word` option, for the long phrase)

### Agreed with anim-cancel-play

- **We merge first**, and they rebase on us.
- **Ours:** the engine events, both new scenes, the `bannedLetter` moments, and any edit to `XRayPick`, `Alphabet` or `StageFooter`.
- **Theirs:** `AN/anim-cancel-play.*`. They redraw the pickers as copies, edit no moment, and import our backdrop and hand-slide lengths. They may edit `TargetPicker` and `StealPicker`, only to add `data-part="picker-card"`, which our scene doesn't look for.
- **Shared:** in `AN/index.tsx`, we add `fileFor` rows, and they add one import and one element inside `Animations`. `AN/motion.ts` gets additions only, told to the other first.

We add these to `AN/motion.ts` for both:

- `handWell(main: HTMLElement, index: number, waiting: WaitingDouble): HTMLElement | undefined`: the footer well of a hand index, using `wellOf`.
- `cardFlight(): { elapsed: number; index: number } | null`: the seconds since the running flight up started, and the hand index the card left. `null` when none is running.
- `flightBox(from: Box, rest: Box, elapsed: number): Box`: where the card is after `elapsed`, from its old place to its resting place, by `curve.out`. It stays at `rest` once the flight's time is up. `from` is the card's box in its old well, not the well's, which is 6 px bigger on each side; the comment says so.

`single-guess-line` owns `S/single/moments/turn.tsx` and `cutIn.tsx`, which we don't touch.

## Not included

- Cancelar's motion (`anim-cancel-play`). Until it merges, Cancelar snaps back.
- The flight up on the target and steal pickers.
- Animations on the host panel.

## Steps

After each step, run the four checks in AGENTS.md and commit.

### 1. The events

- `cardPlayed { player, card, index }`: sent by `playCard` only when the card opens a choice (`needs` isn't `"nothing"`). `index` is the card's place in the hand before the play, as in `attackDefended`.
- `letterBanned { player, letter }`: sent by the `play` of `banned-letter.ts`.
- Each takes its id from `nextId`. Everyone already sees both facts, and `playCard` refuses defenses, so the TV leaks nothing.
- `fileFor` must name every event, so its two rows come in this step. The queue skips an event whose file doesn't exist yet.
- **Check:** the engine tests below.

### 2. `LetterPick`

- Both `bannedLetter` moments draw `StagePick`, the word and the alphabet's copy over the footer. Move that to `C/LetterPick/`, where the ban scene uses it too. Keys, clicks and controls stay in the moments, which look and work as before. Its props take the alphabet's `pick` and `onLetter` and the word's `dimmed`, so a frozen copy can ask for either look, with an empty `onLetter` in an `inert` box.
- `StagePick` gets the part names `pick-veil`, `pick-card`, `pick-text`, and `pick-lit` on the word's box. `LetterPick` puts `pick-lit` on the alphabet's box too.
- The card in `StagePick` gets `pointer-events-none`, so the flight never blocks a click.
- **Check:** the stories of both moments and of the X-Ray pick pass unchanged.

### 3. The card goes up (`cardPlayed`)

The scene moves the real parts of the pick, as `doublePlayed` does.

- **Card:** from its old well to its place at the top, 0.55 s, `out`. Its place comes from the event's `index`. The `card` slot in `XRayPick/variants.ts` gets a `z-index`, or the card would pass under the alphabet's right end, which is drawn after it.
- **Hand:** the cards to the right of the slot are already in their new wells. Each slides there from its old one, 0 to 0.2 s, `io`, under the flying card. A waiting Double keeps its well, and a card that has to pass it moves two wells, behind it.
- **Backdrop:** the veil, the text and the card's gold ring fade in together, 0.3 s, `io`, the mirror of design's answer for Cancelar. The word and the alphabet are above it from the start and never dip.
- **Darkened letters** (single screen): they darken in the same 0.3 s. The scene finds them as the parts of `pick-lit` that have a filter.
- **X-Ray** plays the same flight and backdrop, approved by design. Only its word is above the backdrop. Its darkened tiles follow the same rule.
- **No `pick-card` on screen** (a target card): `onDone` at once.
- `anim-card-play.timing.ts` exports the lengths of the flight, the backdrop and the hand's slide.

Two guarantees for `anim-cancel-play`:

- The scene stops and cleans up as soon as its event leaves `view.events`.
- When it ends, the pick's card is visible at its resting place.

**`cardFlight()` never returns an old flight.** The scene's layout effect records the start, and its cleanup clears it, however the scene ends. A new scene must therefore read it while it first renders, in its `useState` initializer: the old scene's cleanup runs only after that. StrictMode's double effects clear the record and start it again together with the moves.

**Check:** the `Animations/CardPlay` stories.

### 4. The card bans the letter (`letterBanned`)

The state is already back in the turn, so the scene draws `LetterPick` from `before`, in a box `absolute inset-y-0 -inset-x-(--bleed)` that lines up on wide stages too. What it draws is frozen at mount, except the timer's number: it reads the live view's timer, so it always agrees with the real one. `AnimationLayer` lets clicks through, so the real letters under the copy work from 0 s.

| From   | What happens                                                        | Length | Easing |
| ------ | ------------------------------------------------------------------- | ------ | ------ |
| 0 s    | The card flies onto the letter's tile, centered, above the alphabet | 0.45 s | `io`   |
| 0.45 s | The copy's letters change to the new view's, then the card fades    | 0.06 s | linear |
| 0.45 s | The sign pops from 1.4 to 1                                         | 0.24 s | `back` |
| 0.69 s | The whole copy fades, with the veil, name, question and timer       | 0.3 s  | `io`   |

- **Size:** the card ends as high as the tile (104 px), so it is about 77 px wide and covers it. It aims at the tile's resting place, not its hovered one.
- **Order:** the card's fade and the pop start in a layout effect once the new letters are drawn, with its own `timeline()` and `stop`, not on a separate timer. The tile is then always banned under the card.
- **Finding the tile:** by the letter's place among the 26 children of the copy's alphabet.
- **Layers:** the card is above the alphabet, by the `z-index` of step 3.
- **Darkened letters:** the copy has no pick look, so they are bright again at once.
- **Picked before the card arrived:** with `cardFlight()`, the card starts at its `flightBox`. The backdrop, the text and the hand's slide play again with a start of minus `elapsed`, so they carry on from where they were. The backdrop and text do that and their fade-out in one `track` each, since a later animation on the same property would hide the earlier one.
- **No `before`, or `before` not in `choosingLetter`:** `onDone` at once.
- `anim-ban-letter.timing.ts` exports the lengths of the flight, the card's fade, the sign and the backdrop, and the whole scene's (0.99 s).
- **Nothing waits for it.** The controls aren't held, and `useRevealing` and `useBeforeLetter` don't change. A letter called during the scene cuts it short and plays its own.
- **Check:** the `Animations/BanLetter` stories, and an early pick in `pnpm dev`. For 0.99 s the copy repeats "Qual letra?", the letters and the banned one, so existing stories that ban a letter (`Bans`, `Typed` and `TimeUp`) must wait for it to leave. Find them all by `chooseLetter` and "Proibir a letra".

### Both scenes

- **Reduced motion:** they end at once.
- **Undo and reload:** nothing plays.
- **A pause or the menu** also empties `events`, so it ends a scene early.

## Tests

- A played card that opens a choice sends `cardPlayed`: X-Ray, Block and Banned Letter, each with the player, the card, its index and the next id. Also with a Double waiting.
- A card with no choice (Double) doesn't send it.
- A refused play returns the same state, with no event.
- A banned letter sends only `letterBanned`, and the turn goes on.
- A called, removed or already banned letter returns the same state, with no new event, and the choice stays open.
- Banned Letter with a Double waiting: one `letterBanned`, and the Double still waits.
- Block, then its target: the later ids are higher than the play's.
- The public view passes both events through as they are.

Update any existing test that compares an exact `nextId` or the whole event list after these actions.

## Stories

They use `DoubleGame`, on the TV and the single screen. Order checks wait for the part to appear, not for a fixed time.

**`Animations/CardPlay`**

- From each of the three wells, with the hand sliding.
- With a Double waiting in the first and in the middle well.
- X-Ray, and a target card that plays nothing.
- Undone during the flight: no part keeps a style, and playing the card again starts from the well.

**`Animations/BanLetter`**

- A letter in each row, and the last letter of a row.
- A two-row phrase, and a wide and a tall stage: the copy sits exactly over the real alphabet.
- A letter picked early, before 0.2 s and after 0.3 s: the card, the backdrop and the hand don't jump.
- A letter picked after a finished flight: the card starts from the top.
- A letter clicked during the scene: the click reaches the real letter, and its own scene plays.

**Both:** undo, and reduced motion.

**`LetterPick`:** open, paused, the TV's look, a long phrase and a long name.

## Review

`code-reviewer`, `product-manager`, `rules-tester` (the engine changes) and `design-reviewer`.

## Risks and questions

- **Wells on the single screen.** In a turn, its free letters have no wells, but the pick's do. The wells appear at once with the pick and fade out with the copy. On the TV, the two alphabets are identical.
- **The hand's cards are zoomed** (`[zoom:.95]`), so divide a distance between wells by that zoom before moving them.
- **`elapsed` can be one frame ahead** of what is on screen, because a browser starts a move on the next frame. Check that an early pick doesn't show it.
- No open questions. The owner approved this plan on 2026-12-20.
