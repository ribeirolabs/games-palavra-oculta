# sound-word-right

**Goal:** When a player guesses the whole word right, the room hears a quick, happy "yes!" before the letters turn over.

**Scope:** [`sounds.md`](../design/sounds.md) (the "Right word guess", "A tile turns over" and "Points reach the score" rows) and [rules.md](../scope/rules.md) (word guesses). It extends [play-sounds](play-sounds.md) and [play-flip-sounds](play-flip-sounds.md). The owner picked the sound on 2026-12-21, over the animation: "i liked version 5 without the flip sound". The file, `src/sounds/word-right.mp3`, is ready: 1 s long, made from `points-up` and `letter-right`.

## Decisions to approve

1. **`word-right` plays on every right word guess,** as the results start, 0.3 s before the first letter turns. A Cut In guess is the same event, so it sounds the same.
2. **The letters a right guess turns over make no `card-turn` anymore.** Their `points-up` stays, at the same times and on the same note. Everything else that turns keeps its flip: the letters when nobody got the word, a called letter's tiles, and every card.
3. **The six numbered versions are deleted.** The game would ship every file in the folder. The four from ElevenLabs stay in its flow; 5 and 6 were edits, and 5 lives on as `word-right.mp3`.

## Files owned

- Changed: `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `docs/design/sounds.md`
- New: `src/sounds/word-right.mp3`, `tools/sound-test/word-right.json`

`Sound: round end` changes the same `roundEnded` case, so the change there stays small.

## Steps

### 1. The cue

Add `"word-right"` to `names`. In `sceneSounds`' `roundEnded` case:

- `guessed` adds `word-right` first, at `secondsBefore(event, view)`, speed 1. It comes before the check for tiles to turn, so a guess with none left still plays it.
- `cardTurn` stays only when `event.end.kind` isn't `guessed`.

No other code changes. These cases follow from it:

| Case                                         | What the room hears                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cut In                                       | The same as any right guess                                                         |
| No tiles left to turn                        | `word-right` alone                                                                  |
| The guess scores nothing                     | `word-right` alone; the letters turn in silence                                     |
| A Double or a bet ends with the guess        | `word-right` waits for that scene, as the letters already do                        |
| The guess also fills the streak              | `word-right` at the start, `streak-full` after the results, where it is today       |
| Undo                                         | Nothing: it brings back a state with no events                                      |
| Reduced motion                               | `word-right` and one `points-up`, both at once, by the rule `soundsFor` already has |
| Round completed letter by letter, or not won | No `word-right`                                                                     |

### 2. The tests

In `cues.test.ts`, by rule:

- New: a right guess plays `word-right` once, at 0; a Cut In guess too; with no tiles left, or when the guess scores nothing, it plays alone; a completed round and one nobody got don't play it; reduced motion plays it once with one `points-up`, at 0.
- Changed: the right guess tests that expect `card-turn` now expect none, and time the letters by `points-up`. The streak and Double tests expect `word-right` where the results start.

### 3. The docs

In `sounds.md`: the "Right word guess" row becomes `Done`, 1 s, with a prompt that describes the pick; "A tile turns over" says it isn't for a right guess; the notes on reduced motion, on how the file was made, on what plays so far and the totals follow. "Left out on purpose" gets the letters of a right guess.

Delete `word-right-1.mp3` to `word-right-6.mp3`, and drop `names`, `start` and the flip row from `tools/sound-test/word-right.json`, so it shows the scene as picked.

## Checks

The `AGENTS.md` checks. No story changes: nothing visual does. The owner then guesses a word right in the running game.
