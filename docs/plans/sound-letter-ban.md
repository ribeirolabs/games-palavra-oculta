# sound-letter-ban

**Goal:** The Ban card (Letra Proibida) makes the `letter-ban` sound as it lands on the letter it bans. Today the ban is silent: only `card-play` sounds, when the card is played.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md) (the "A letter is banned" row). The owner picked version 6 on 2026-12-23, by ear on the real scene in Storybook: `letter-out` at 0.8 speed, at a level of 0.4. Already committed: `src/sounds/letter-ban.mp3` and the row.

## When it plays

| Case                                      | `letter-ban`                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The letter is chosen (`letterBanned`)     | At `secondsBefore(event, view) + FLY_DOWN` (0.45 s), from `anim-ban-letter.timing`, as the card lands. Speed 1 |
| The card is played and its pick opens     | Unchanged: `card-play` at 0, from `cardPlayed`. The ban adds no second `card-play`                             |
| Cancelar, before a letter is chosen       | None: no `letterBanned`                                                                                        |
| Undo, a reload, the menu, the TV's window | None, and an undo stops one still to come. `useSounds` already does this                                       |
| Reduced motion                            | At once, as `soundsFor` already does it                                                                        |

## Files owned

`src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `docs/design/sounds.md`.

## Steps

1. **Cue.** In `cues.ts`, add `"letter-ban"` to `names`, import `FLY_DOWN`, and add a `letterBanned` case returning `letter-ban` at `secondsBefore(event, view) + FLY_DOWN`, speed 1.
2. **Tests,** in `cues.test.ts`, with real engine states (play the card, then `chooseLetter`):
   - The chosen letter: only `letter-ban` at 0.45, speed 1.
   - Reduced motion: `letter-ban` at 0.
   - Undone is silent.
   - "other events are silent" uses `doubleEnded` instead of `letterBanned`: still silent, and not an event the parallel `Sound: defenses` session wires, as it may `attackDefended`.
3. **Docs.** `sounds.md`: the intro's "The game plays only…" gains the banned letter.

## Not included

- Any change to the animation, the engine, `useSounds` or the sound's file.
