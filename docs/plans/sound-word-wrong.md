# sound-word-wrong

**Goal:** The room hears three falling drum hits as soon as a word guess is wrong, a bigger relative of the wrong letter.

**Scope:** [technical.md](../scope/technical.md) (Sound), [rules.md](../scope/rules.md) (Turns, Round end), [cards.md](../scope/cards.md) (Cut In, Second Chance, Extra Life, All or Nothing) and [sounds.md](../design/sounds.md) (the "Wrong word guess" row, Notes for wiring). It extends [play-sounds](play-sounds.md) and [sound-turn-change](sound-turn-change.md). The owner picked version 7 on 2026-12-21.

## When it plays

At once, once, whenever a player's count of wrong guesses goes up.

| Case                                                | `word-wrong` | What else sounds                                                   |
| --------------------------------------------------- | ------------ | ------------------------------------------------------------------ |
| Typed guess the game checks, or one the host judges | At 0         | The turn change: slide at 0, pop at 0.55 s                         |
| The same, with an active Double or a bet            | At 0         | The turn change waits for its end, as today                        |
| All or Nothing missed                               | At 0         | As above. The wiped points have no sound                           |
| Second Chance can be played                         | At 0         | The turn change only once the pause ends without it                |
| Cut In                                              | At 0         | Nothing: the turn stays where it is                                |
| The guess puts the player out                       | At 0         | The turn change, or the round end's tiles if nobody is left        |
| Undo, a new round, a player joining or leaving      | None         | As today                                                           |
| Reduced motion                                      | At 0         | The pop at 0 too, the rule in `sounds.md`, as after a wrong letter |

## Decision to approve

**The plate doesn't wait** (page A). The slide and the pop keep their times. The third and heaviest hit is at 0.32 s, and the quieter pop lands at 0.55 s, as the sound fades. Nothing on screen changes, so no design is needed. The alternative, page B, holds the plate for 0.6 s and needs the design session first.

## Files owned

`src/sounds/word-wrong.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`, `tools/sound-test/word-wrong.json`, `docs/design/sounds.md`

## Not included

`word-right`, `round-nobody` and any new animation. No engine change.

## Steps

### 1. The cue

In `cues.ts`, add the name and `wrongWordSounds(before, view): Cue[]`: one cue at 0 when both views have the same `roundNumber` and a player in both has more `wrongGuesses` than before. An undo or a new round lowers the count, and the round check keeps the undo of a new round silent, since that brings the old count back. A player that an undo brings back isn't in the view before, so they are silent too. It needs no `reduced`: it is already at once.

### 2. The hook

In `useSounds.ts`, the last layout effect, which already runs on every view and saves it as the last one, first plays these cues, through `useEffectEvent` like the others. It has no cleanup: the sound starts at once, so there is nothing still to come to stop. It doesn't touch the other two effects.

### 3. Docs

`sounds.md`: the row is `Done`, with its real length (0.85), when it plays, and a prompt that describes it. "The game plays only…" gains the wrong word. A short "The wrong word" section says how it was made and that the plate doesn't wait. The total seconds change. The numbered versions, never committed, are deleted once the owner agrees.

### 4. Check

Every check in `AGENTS.md`, with the `useSounds` stories. Then the owner tries it with `pnpm dev`: a typed wrong guess, a judged one, a Cut In miss, a guess that puts a player out, one that ends the round, and an undo of one.

## Secrets

It says only that the guess was wrong, which the counter shows at the same moment. It is the same for every wrong guess, however close. Only the host's window plays it.

## Tests

`cues.test.ts`, with real engine states. One `word-wrong` at 0:

- A typed wrong guess, and a judged one.
- A Cut In miss, with no turn change.
- A miss that puts the player out, one that ends the round, and one that Extra Life survives.
- A missed All or Nothing.
- A miss that opens the Second Chance pause, with no turn change; then declining it plays the turn change and no second `word-wrong`.

None:

- A right guess, a wrong letter, a pass.
- An undo of a wrong guess, of a new round, and of a player with wrong guesses leaving.
- A new round after a round with wrong guesses.

## Stories

`Hooks/useSounds`, **WrongWord:** a new "Wrong word" button logs `turn-slide 0 x1, turn-change 0.55 x1` and `word-wrong 0 x1`; Again and Menu add no `word-wrong`; Undo logs one stop, for the turn, and no sound. **ReducedMotion** gains the same button: `turn-change 0 x1` and `word-wrong 0 x1`.

## Risks

When the last player goes out, the first tile turns at 0.3 s, just before the heaviest hit at 0.32 s. `card-turn` is quiet, so this is accepted; the owner can hear it in the check above.

`sound-timer` and `sound-round-start` also change `cues.ts`, `useSounds.ts` and `sounds.md`. Merge `main` before asking for the merge.
