# Plan: anim-remove-letters

**The owner hasn't approved design's scene yet.** Building waits for that.

## Goal

When Eliminar 1 letra or Eliminar 3 letras is played, the card flies up and lands on each letter it removes. Those letters stay big and bright for a moment, so everyone sees which ones went. The host's panel lights up the same keys.

## Scope

- [Roadmap task](roadmap/later.md), and [cards.md, Card list](../scope/cards.md#card-list).
- [Owner decisions](owner-decisions.md) 19 (a removed letter looks like a wrong one), 101 (timings are exported constants) and 172 (cards at any point of the turn).
- Design: scenes `um` and `tres` in [animations](../design/animations/index.html), and its answer of 2026-12-20. The values are copied here, because inbox files are deleted after the merge.

## Files owned

The roadmap leaves them to this plan. Stories and tests beside a file are included.

- `src/engine/types.ts`, `src/engine/cards/remove-1-letter.ts`, `remove-letters*.test.ts`, `cardEvents.edge.test.ts`, `view.test.ts`
- `src/animations/anim-remove-letters.tsx` and its `.timing.ts` and `.stories.tsx` (new)
- `src/animations/index.tsx` (one `fileFor` row), `motion.ts` and `anim-ban-letter.tsx` (`tileOf` moves from the second to the first)
- `src/components/Alphabet/`, `src/components/AdminTurn/`, `src/screens/admin/moments/turn.tsx`, `src/screens/admin/AdminScreen.stories.tsx`
- `src/index.css` (one animation)

### Other branches

- **`anim-attack-open`** edits other parts of `index.tsx` and `motion.ts`. It is approved and under way, so it merges first and we rebase. We don't touch its other files.
- **`card-pressure-anytime`** edits other parts of `types.ts`, `view.test.ts` and `cardEvents.edge.test.ts`. Either order works.

## The stage scene

Seconds from the click, places in canvas px.

| From                     | What happens                                                                                                   | Length | Easing |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| 0                        | A veil, `iron-975` at 60%, fades in over the stage, down to the footer                                         | 0.3    | `io`   |
| 0                        | The card flies from its well to the center, y 200, scale 2                                                     | 0.55   | `out`  |
| 0                        | The hand closes the gap                                                                                        | 0.2    | `io`   |
| 0.55, two or three cards | They spread: scale 1.7, 440 apart, centered. The outer ones, so both of two, tilt 5° outwards and sit 18 lower | 0.25   | `back` |
| 0.8 (several: 0.95)      | Each card flies onto its letter, 0.15 apart, left one first, ending as high as the key                         | 0.45   | `io`   |
| Each landing             | The card fades (0.06). The key turns red, and a bright copy pops over it to scale 1.35                         | 0.24   | `back` |
| Last landing             | One gold ring spreads from the last letter, as on a called letter                                              | 0.45   | `out`  |
| Last landing + 0.8       | The bright copies shrink to 1 and fade, and the veil fades out                                                 | 0.3    | `io`   |

It lasts 2.35 s for one letter, 2.65 s for two and 2.8 s for three. Letters go in alphabet order, cards from left to right. With fewer letters left there are fewer cards, and a single one doesn't split.

- **The cards** are `Card`s at their default size, placed with `home` and `place`. With several, at scale 1.7, their left edges go to x 362, 802 and 1242, or to 582 and 1022 for two.
- **The veil's lower edge** is the top of the footer, measured on the hand group's parent, so it's right on a tall stage too.
- **Covers.** The real keys are already red. An "unused" copy covers each one until its card lands, as in `anim-letter`, with the clickable look only where the alphabet has buttons.
- **Bright copy:** a wrong key with `wrong-680`, border `wrong-455` and a white letter.
- **Layers:** veil, covers, bright copies, ring, cards.
- **A waiting Double** doesn't move. Its badge rises 18 px above the footer, where the veil would dim it. Design says the hand is never dimmed, so a copy of the pile goes over the veil: `HandSlots` in `Over`, as in `Before`, clipped to that strip.
- **Reused:** `handWell`, `cardInWell`, `slideHand`, `home`, `place`, `toLayer`, `track`, `timeline`, `stageParts`, `Over`, `HandSlots`, and the flight, hand and card-fade lengths from the existing timing files.
- **Moved to `motion.ts`:** `tileOf`, from `anim-ban-letter`. The ring is two keyframes, so it's repeated, not shared.
- **One `track` per element and property,** so a cover stays until its landing and a later move doesn't hide an earlier one.
- **No `startFlight`:** no pick opens, so Cancelar has nothing to take over.

### What can interrupt it

- **A letter, another card, passing the turn, the menu, a pause, card details or undo** replaces or empties `events`. The scene ends at once and the keys show their real state. Nothing plays after an undo or a reload.
- **Played during a letter's scene** (TV only, since the single screen opens card details first): that scene ends at once, and this one starts from its result.
- **Clicks and keys** reach the real letters from the first frame. Until its card lands, a removed letter looks unused but does nothing.
- **Nothing waits for it.** `useRevealing` and `useBeforeLetter` ignore events they don't list, so they don't change.
- **Reduced motion:** no veil, flight, pop or ring. The bright copies show at scale 1 for 0.8 s, then fade in 0.3 s.

## The host's panel

Design's `#a93a2d` is a hair from the theme's `wrong-585` (`#a8362b`), so no new color.

The removed keys are bright red (`wrong-585`, with border `wrong-375` and a white letter) from the click, for 2.5 s. Then they fade to the normal red in 0.3 s. Nothing moves, so reduced motion changes nothing.

- `turn.tsx` reads the letters from `view.events` and passes them through `AdminTurn` to `Alphabet`, as an optional `highlight` prop.
- `Alphabet` gives those keys a CSS animation with only a starting look, so it ends on the key's own colors with no timer. Its 2.5 s are the animation's delay and its 0.3 s the length, with `animation-fill-mode: backwards`, which holds the bright look through the delay. Both come from the timing file, as `Podium` already does.
- **It ends at once** when a letter is called, because the event leaves the list.
- **After a reload** the saved state still has the event. So `turn.tsx` ignores events seen on mount, and resets that when the list is empty, as `AnimationQueue` does. It stays mounted while other moments show, so the highlight doesn't replay.

## Not included

- Any change to which letters are removed.
- A lasting mark on removed letters.
- Round pips on the flying card. They vanish as it leaves, as on the other picks.

## Steps

Run the four checks in AGENTS.md after each step, and commit each on its own.

1. **The event.** Add `lettersRemoved { player, card, index, letters }`, sent by the shared `play` in `remove-1-letter.ts`, and its `fileFor` row. `index` is already in `CardPlay`, so `playCard.ts` doesn't change. The queue skips the event until its file exists. `CardPlay.index` is optional, so the event uses `index ?? 0`, as `double.ts` does. **Check:** the engine tests.
2. **One letter on the stage.** Move `tileOf` in its own commit. Then add the timing file, the scene and reduced motion. Events with several letters call `onDone` at once until step 3. **Check:** the one-letter stories, and the `BanLetter` stories unchanged.
3. **Two and three letters.** Add the spread and the staggered landings. **Check:** their stories, and `RemoveLetters` in `cardPlay.stories.tsx` unchanged.
4. **The host's panel.** **Check:** its stories, and a reload in `pnpm dev` within 2 s of playing the card.

## Tests

- Remove 1 Letter sends one `lettersRemoved` with the player, the card, its hand index, the letter and the next id.
- Remove 3 Letters sends one event with its three letters, the same ones added to `round.removed`.
- With letters removed earlier, the event names only the new ones.
- With two letters left, Remove 3 Letters names two.
- With no letter left, the play is refused: same state, no event.
- With a Double waiting, `index` is the card's place among the held cards, and the Double still waits.
- The tests of `index` go through `playCard`, which passes it.
- Two plays in a row: each state has only its own event, with a higher id.
- Neither card sends `cardPlayed`.
- The public view passes the event through as it is.
- **Changes** in `remove-letters.test.ts`: "removing letters changes nothing else" now also allows the event and `nextId`.

## Stories

**`Animations/RemoveLetters`,** with `DoubleGame`, on the TV and the single screen:

- One letter and three, from each well, with the hand sliding.
- Three-letter card with two letters left, and with one.
- A Double waiting, and two: the badge is never dimmed.
- Covers sit exactly over the keys on a wide and a tall stage.
- A letter called by click and by key mid-scene, and a second card.
- Played during a letter's scene, on the TV.
- The turn passed mid-scene, and Chutar opened mid-scene: the word stays readable and typing works.
- Menu and undo mid-scene: no style stays, and playing again starts from the well.
- Reduced motion.

**`Alphabet` and `AdminTurn`:** highlighted keys. **`Screens/Admin`:** the highlight plays and settles, ends on a called letter and on undo, and doesn't show when mounted with the event.

## Review

`code-reviewer`, `product-manager`, `rules-tester` (the engine changes) and `design-reviewer`.

## Questions

For the owner, with the approval of this plan:

1. Is the scene approved, with the host's panel highlight, which the roadmap row doesn't name?
2. On the single screen, Chutar can open during the scene without ending it, so the word being typed stays under the veil for up to 2.8 s. Proposed: accept it. Typing works, and the other ways make the host wait or cut the scene.
