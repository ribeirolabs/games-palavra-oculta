# sound-boost

**Goal:** A played Double or All or Nothing makes the `boost` sound as its icon reaches the word's value, after the `card-play` it already makes.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md) (the "A boost lands" row, Notes for wiring). It extends [sound-card-play](sound-card-play.md). The owner picked version 3 on 2026-12-22, at a level of 0.5, and chose the same sound for both cards and for a second Double.

## When it plays

| Case                                                                                              | `boost`                                                                                                              |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| A Double or an All or Nothing played from the hand                                                | At `LANDS_AT` (0.52 s), as the icon lands and the number bumps. `card-play` stays at 0                               |
| A second Double while one is waiting                                                              | The same: its icon flies into the first one at `LANDS_AT`. Same speed                                                |
| Either card played from its open details (Jogar)                                                  | At `LANDED_AT + LANDS_AT`: the scene waits for the big card to land, as `anim-played-card` does. A second Double too |
| Jogar with the menu or peek open                                                                  | At `LANDS_AT`: the details play no scene then, so the played card's starts at once                                   |
| Details opened and closed, then the card played from the hand, or details of a card not in a hand | At `LANDS_AT`                                                                                                        |
| Undo, a reload, the menu, the TV's window                                                         | None, and an undo stops one still to come. `useSounds` already does this                                             |
| Reduced motion                                                                                    | At once, with `card-play`, as `soundsFor` already does it                                                            |
| The boost pays off or is lost (`doubleEnded`, `allOrNothingEnded`)                                | No `boost`: the points and the right or wrong word sounds cover it. A later `card-drop` is its own task              |

## Files owned

`src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/animations/CardDetailsMotion.tsx` (only to move `isPlayed` out), a new `src/animations/played-from-details.ts`, free of React and the DOM (it inlines the one-line `handOf` rather than import `undone-play.ts`), `src/hooks/useSounds.stories.tsx`, `docs/design/sounds.md`. Already committed: `src/sounds/boost.mp3`, `tools/sound-test/boost.json`.

## Steps

### 1. The cues

In `cues.ts`, add `"boost"` to `names`. Split `doublePlayed` and `allOrNothingPlayed` from the `cardPlay` case: they return `card-play` at 0, as today, and `boost` at `secondsBefore(event, view) + LANDS_AT`, imported from `anim-played-card.timing`, plus `LANDED_AT` from `card-details.timing` when the card came from its details. `secondsBefore` is 0 for a play today, but keeps the sound on its scene if an event ever comes before it.

`soundsFor` gets one more argument, `fromDetails: boolean`, default `false`. Only these two cases read it.

### 2. Where it is known

Not from `detailsBox`: only `CardDetailsMotion` records the big card, and the admin window, which plays the sounds, doesn't mount it. So it comes from the views, which both windows have:

- Move `isPlayed` from `CardDetailsMotion.tsx` to `played-from-details.ts`, unchanged, and import it back. Add there `playedFromDetails(details, before, after)`: `details` not null, `isPlayed(details, before, after)`, and neither the menu nor peek among `after.pauseReasons`, the same `still` test `CardDetailsMotion` uses (reduced motion is left to `soundsFor`).
- In `useSounds`, `playNew` reads the view before from `last.current`, which it runs ahead of. As `CardDetailsMotion.next` does, the details are `last.current.cardDetails`, or those of a closing that came as its own view: one that closed them with no new event and without the menu or peek, as `sceneOf` and `still` decide. Keep those only for the view right after the closing, and clear them on any other. The motion keeps them for its close scene, about 0.3 s, so a comment names that small difference.
- Pass the result to `soundsFor` for every new event.

### 3. Tests

In `cues.test.ts`, with real engine states:

- Double and All or Nothing played: `card-play` at 0, then `boost` at `LANDS_AT`, speed 1.
- A second Double: the same two.
- `playedFromDetails`, in its own test file, with real states: open details then Jogar is true; also when the closing came as its own view right before the play; false when another view came between the closing and the play, when the closing or the play happened with the menu or peek open, for details opened and closed before a play from the hand, and for a card whose details aren't in a hand.
- From the details: `boost` at `LANDED_AT + LANDS_AT`, `card-play` still at 0. A second Double from the details too.
- Reduced motion: both at 0, once each.
- Undo silent, and the ends (`doubleEnded`, `allOrNothingEnded`) add no `boost`.
- "%s sounds once, at once, and its undo is silent" leaves out only `double` and `all-or-nothing`, which now make two sounds. Their own test keeps its undo and menu checks.

In `useSounds.stories.tsx`, `PlayedCard` expects `boost` after `card-play` for the Double, and `ReducedMotion` gains a Double, with both at 0.

### 4. Docs

`sounds.md`: the intro's "The game plays only…" gains the boost, and the row, already `Done`, names the details case.

## Not included

- Any change to the animation, the engine or the sound's file.
- A different pitch for a second Double or for All or Nothing: the owner chose one sound for all.
