# sound-letter-out

**Goal:** When Eliminar 1 letra or Eliminar 3 letras is played, the room hears each letter go out as its card lands on it, and hears the card split when it splits.

**Scope:** [cards.md](../scope/cards.md) (Remove 1 Letter, Remove 3 Letters) and [sounds.md](../design/sounds.md) (the "A letter goes out" row, and a new "The card splits" row). It extends [sound-card-play](sound-card-play.md). The owner asked for the sound on 2026-12-21. On 2026-12-22 they picked version 1 of `letter-out` and version 5 of `card-spread`, both heard over the real animation, with three letters played each a step higher.

## When it plays

All of it comes from `lettersRemoved`, after the `card-play` it already makes at 0 s. The times come from `anim-remove-letters.timing.ts`, `anim-card-play.timing.ts` and `anim-ban-letter.timing.ts`, never from copied numbers. `count` is `event.letters.length`, the letters the card really removed.

| Sound         | When                                                                                                               | Speed                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `card-spread` | Only when `count > 1`, at `FLY_UP` (0.55 s), as the card spreads at the top                                        | 1                                         |
| `letter-out`  | Once for each letter, as its card lands: `landsAt(i, count)`, so 1.25 s for one, and 1.4, 1.55 and 1.7 s for three | `steps[i]`: 1, 1.12, 1.26, as `points-up` |

The scene's own rule moves to `anim-remove-letters.timing.ts` as `landsAt(i: number, count: number): number`, which is `(count > 1 ? SEVERAL_LEAVE_AT : LEAVES_AT) + CARD_GAP * i + FLY_DOWN`. The scene calls it (and still uses 0 when `still`), and `cues.ts` calls it too, so the sound and the picture can't drift apart.

| Case                                              | Sounds                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| Remove 1 Letter                                   | `card-play` 0, `letter-out` 1.25                                             |
| Remove 3 Letters                                  | `card-play` 0, `card-spread` 0.55, `letter-out` 1.4, 1.55, 1.7, each higher  |
| Remove 3 Letters with two letters left            | `card-play` 0, `card-spread` 0.55, `letter-out` 1.4, 1.55                    |
| Remove 3 Letters with one letter left (no spread) | `card-play` 0, `letter-out` 1.25                                             |
| Reduced motion (no card flies, the letters show)  | `card-play` 0, `letter-out` 0, once. No `card-spread`, since nothing spreads |
| Any undo, or the menu emptying the events         | Nothing                                                                      |

Reduced motion: `sceneSounds` leaves out `card-spread` when `reduced`, and `soundsFor` already keeps only the first cue of each name, at 0.

A letter called, another card, or the menu during the scene cuts the picture short. The sounds still due keep playing, as they already do for every other scene. Nothing changes there.

## Steps

### 1. The sounds

- `src/sounds/letter-out.mp3` is version 1 at a -8 dB peak (level 0.4), the volume the owner heard. `src/sounds/card-spread.mp3` is version 5, `card-turn` three times, 0.06 s apart, each a step higher, at -8 dB too.
- The numbered files, `letter-out-1.mp3` to `letter-out-6.mp3` and `card-spread-5.mp3` and `card-spread-6.mp3`, were never committed and are deleted once the owner approves this plan, since `cues.ts` bundles every file in the folder. The ElevenLabs originals stay in its flow.
- `cues.ts`: the names `letter-out` and `card-spread`. `lettersRemoved` gets its own case, as in the table.

No engine change.

### 2. Docs

`sounds.md`: the `letter-out` row is `Done`, with its real times, length 0.47 and prompt. A new row, "The card splits", `card-spread`, `Done`, 0.55 s, Quiet, made by editing `card-turn` (the edit written in the row instead of a prompt). The intro's "The game plays only…" gains the removed letters, and the totals change. "Left out on purpose" drops "letters removed by a card", keeping only the rare card expiring. "Keeping secrets" gains one line: the removed letters are never in the word and the TV shows them, so their sounds tell nothing.

### 3. Check

Every check in `AGENTS.md`. Then the owner tries it with `pnpm dev`: Remove 1 Letter, Remove 3 Letters, and an undo.

## Secrets

The removed letters are never in the word, and the TV shows them anyway. The sound says nothing about the word.

## Tests

`cues.test.ts`, with real engine states:

- Remove 1 Letter: `card-play` 0 and `letter-out` at 1.25.
- Remove 3 Letters: `card-play`, `card-spread` at 0.55, and three `letter-out` at 1.4, 1.55 and 1.7, at speeds 1, 1.12 and 1.26.
- Remove 3 Letters with two letters left, and with one left.
- Reduced motion: `card-play` and one `letter-out`, both at 0.
- Undo is silent.
- The test that every card makes exactly one `card-play` ("%s sounds once, at once…") compares only the `card-play` cues, filtered by name, so it still checks every card and these two cards' other sounds stay with the tests above.

## Files owned

`src/sounds/letter-out.mp3`, `src/sounds/card-spread.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/animations/anim-remove-letters.tsx`, `src/animations/anim-remove-letters.timing.ts`, `tools/sound-test/letter-out-one.json`, `tools/sound-test/letter-out-three.json`, `docs/design/sounds.md`, this plan

## Not included

The boost, helping-card and buzzer sounds, made in other sessions.

## Risks

- `sound-boost`, `sound-card-help` and `sound-buzzer` also change `sounds.md`, `cues.ts` and `cues.test.ts`. Merge `main` before asking for the merge.
- Three `letter-out` 0.15 s apart, each 0.47 s long, overlap. The owner heard exactly that on the test page and picked it.
