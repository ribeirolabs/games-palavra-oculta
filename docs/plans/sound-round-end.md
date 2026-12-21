# sound-round-end

**Goal:** The room hears a proud chord as the headline of a won round arrives, notes climbing as the guesser's pedestal grows, a slide and a pop when a player overtakes another, and a small gift sound when the last-place card pops in.

**Scope:** [technical.md](../scope/technical.md) (Sound), [sounds.md](../design/sounds.md) (the `round-end` row, "The turn change", "Left out on purpose"). It extends [play-flip-sounds](play-flip-sounds.md). The owner picked every sound on 2026-12-21, on the whole scene. The files are ready: `round-end.mp3`, `score-grow.mp3`, `card-free.mp3` and a louder `turn-slide.mp3`.

## Decisions to approve

1. **`round-end` plays once in every won round,** at `titleAt`, after a right guess and after a word completed by its last letter. A round nobody won stays without it.
2. **A position change plays `turn-slide`, then `turn-change`,** the same two sounds as the turn (owner's pick). It happens on screen only after a completed word: after a guess the pedestals rise already in order. Several players moving at once make one slide and one pop.
3. **The slide is 3.5 times louder in the turn change too,** since it is the same file (owner request). It is still about a third as loud as the pop.
4. **`card-free` plays as the last-place card pops in,** after any round that gives one, also one nobody won. Tied players' cards pop in together and make one sound. The later screen that shows which cards they are keeps its own planned sound, `card-arrive`.
5. **`score-grow` plays as the guesser's pedestal starts to grow** and ends in a chord 1.1 s later, as the score lands (owner request). Only when it grows: not when the guess scored nothing or Tolls took it all. With a Double it plays for the first growth only, and a Toll's points move in silence.
6. **Reduced motion** follows the rule in `sounds.md`: each different sound plays once, at once. So `round-end` and `card-free` play with the scene's other sounds. The position change and `score-grow` are silent, since nothing moves or grows.

## Files owned

- `src/sounds/cues.ts` and `cues.test.ts`: the `roundEnded` case, shared with sound-word-right
- `src/animations/anim-round-end.timing.ts` and `anim-round-end.tsx`
- `docs/design/sounds.md`, `tools/sound-test/round-end-*.json`, `tools/sound-test/turn-change.json`
- `src/sounds/round-end.mp3`, `score-grow.mp3`, `card-free.mp3`, `turn-slide.mp3`

## Steps

### 1. Timings

The overtaking's times are written inside `anim-round-end.tsx`. Move the ones the sound needs to the timing file, with the same values:

- `roundEndSteps` also returns `passAt`: `risen + 0.6`, today's `z`.
- `PASS_SLIDE_AT = 0.2` and `PASS_SLIDE = 0.55`: when the overtaking pedestal sets off after `passAt`, and how long it slides.
- `rowBefore(row)`: the players in the order they had before the round's points, from the row as it ends. Today's sort by `score - roundPoints`, moved. It takes plain players, and the scene orders its columns from it. Ties keep the final order.

The scene uses all of them and looks the same.

### 2. Sounds

Add `"round-end"`, `"score-grow"` and `"card-free"` to `names`. In the `roundEnded` case, the early return when no tiles turn becomes an empty list of tile sounds, so a completed word goes on. Then, all from `secondsBefore(event, view)`:

| Sound         | When                                  | Only if                                                                        |
| ------------- | ------------------------------------- | ------------------------------------------------------------------------------ |
| `round-end`   | `titleAt`                             | `end.kind` isn't `nobody`                                                      |
| `turn-slide`  | `passAt + PASS_SLIDE_AT`              | A completed word, the order changed, full motion                               |
| `turn-change` | `passAt + PASS_SLIDE_AT + PASS_SLIDE` | The same                                                                       |
| `score-grow`  | `risen + GROW_AT`                     | A player has a `word` band in `roundBands`, as the scene draws it, full motion |
| `card-free`   | `freeCardAt`                          | `view.afterRound.lastPlace` has anyone                                         |

The case checks `reduced` for the slide, the pop and `score-grow` itself, since `soundsFor` would only move them to 0. The order changed when the players sorted by score differ from `rowBefore` of them.

Nothing to add for an undo, which has no events, nor for a round that ends the game: its round end plays the same scene, with no last-place card, and the podium comes later with its own event.

### 3. Tests, in `cues.test.ts`

- A right guess plays `round-end` once, at `titleAt`, after `word-right` and the last letter's points.
- A completed word plays it after the letter's scene, and after a streak card's scene when there is one.
- It waits for a Double that scores first.
- A round nobody won has no `round-end`, and still has `card-free` when someone gets a card.
- An overtaking plays the slide and the pop at their times. No change of order, a tie that keeps the order, and a guess play neither.
- A right guess plays `score-grow` once, as the pedestal grows, also with a Double. A guess that scored nothing, one Tolls took whole, a completed word and a round nobody won don't.
- `card-free` plays once for two tied players, and never with no one in last place.
- A round that ends the game plays `round-end`.
- Reduced motion: `round-end` and `card-free` at 0, no slide, pop or `score-grow`.
- A completed word with a streak card, an overtaking and a last-place card plays them all in order, the card after the pop.

Existing tests that list every sound of a round end get the new ones.

### 4. Docs

`sounds.md`: the `round-end` row (done, 2 s, its new prompt), new `score-grow` and `card-free` rows, `pedestal-rise` no longer covering the guesser's growth, the position change under "The turn change", the slide's new level, the last-place card taken out of "Left out on purpose", where the rank arrows stay, a word in the `card-arrive` row that the round end has its own, and the totals.

## Not included

- `round-nobody`, the headline sound of a round nobody won.
- `pedestal-rise` and `card-arrive`, planned in `sounds.md`.

## Check

The `AGENTS.md` checks, and `pnpm test:stories` with the round end animation's stories, since its code is touched. Then the owner listens to both endings in the game, for how the sounds stack up.
