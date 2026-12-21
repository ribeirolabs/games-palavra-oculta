# sound-round-start

**Goal:** The room hears four quick card flips and two rising pops when a new word appears, the first pop as the turn's plate lands.

**Scope:** [technical.md](../scope/technical.md) (Sound), [rules.md](../scope/rules.md) (Turns: a new game starts paused) and [sounds.md](../design/sounds.md) (the "A round starts" row, Notes for wiring). It extends [play-sounds](play-sounds.md) and [sound-turn-change](sound-turn-change.md). The owner picked version 5 on 2026-12-21, made with `ffmpeg` from `card-turn` and `points-up`.

## When it plays

Once for each new word, as the plate sets off. The plate falls for 0.4 s, and the first pop is 0.4 s into the sound.

| Case                                                                                            | `round-start`                                                       |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| First round of a new game, from the lobby or its words page, and Play Again                     | At 0. The game draws the plate already in place there, with no fall |
| Next round, straight from the results, or as a player leaving closes the last-place cards       | At 0                                                                |
| Next round, after Continuar on the last-place cards                                             | At 0.3 s, once they have faded (`CLOSE`)                            |
| Next round, after the full-hand choice                                                          | Once that scene ends: `discardSteps(…, true).length`                |
| Next round, after the shop's last purchase                                                      | Once that scene ends: `boughtSeconds`                               |
| Next round, after the shop's last skip, or when nobody can pay or the last one who could leaves | At 0. Skips and their notice have no scene yet                      |
| Undo of a new round, before or after it sounds                                                  | None, and one still to come is stopped                              |
| Undo out of a round end or the podium, back into a round                                        | None                                                                |
| Loading a saved game, changing the screen mode, the TV's window                                 | None                                                                |
| Reduced motion                                                                                  | At 0. After a purchase, once its still result goes                  |

`turn-change` already stays silent in all of these.

## Decision to approve

**The first round sounds when the host starts the game, not when they resume.** The new game starts paused, but the word appears at once, and the sound belongs to the word. Resuming only starts the clock and stays silent. The same goes for Play Again.

The scope settles the rest: a sound waits for its own animation (`sounds.md`, Notes for wiring), so it waits for the scenes that cover the new word.

## Files owned

`src/sounds/round-start.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useRoundStart.ts` (new), `src/hooks/useRoundStart.stories.tsx` (new), `src/App.tsx`, `tools/sound-test/round-start.json`, `docs/design/sounds.md`

## Not included

No change to the animation or the engine. The shop's skip scenes (`anim-shop-skip`) don't exist yet: that task must add their length here, the "nobody can buy" notice included.

## Steps

### 1. The cue

In `cues.ts`, add the name and `roundStartSounds(before, state, reduced): Cue[]`, from two `GameState`s:

- Nothing unless `state.turn` is set and `state.usedWords` is longer than `before.usedWords`. Only `newRound` adds a word, Play Again keeps the list, and the lobby empties it. An undo makes the list shorter or leaves it, except from the lobby back to the podium, which has no turn. `roundNumber` doesn't work: Play Again takes it back to 1.
- Otherwise one cue, at the sum of the scenes of `publicView(state).events`. A local `secondsToRound` gives the three lengths above that `sceneSeconds` doesn't, and `sceneSeconds` the rest. With reduced motion only a purchase waits, for its still result: `shopHold(false, faceDown)`, with the bought card's `faceDown`. `sceneSeconds` itself doesn't change: `revealSeconds` uses it too.

### 2. The hook

`useRoundStart(state, play = playSounds)`, called in `App`, which passes `null` for the TV. It can't be in `useSounds`: that one mounts with the game's screen, after the first round has started, and can't tell a new game from a loaded one. `App` is also the only place that sees the lobby, the podium and the next game in a row.

A layout effect that depends on `state?.usedWords.length` compares the state with the last one, kept in a ref that a later effect updates, as in `useSounds`. No last state (`undefined` while loading, `null` with no game) is silent. The effect's cleanup stops a sound still to come, so an undo cancels it. It must depend on the length alone: with the whole state, a pause or a screen mode change would stop the sound.

### 3. Docs

`sounds.md`: the row becomes `Done`, with the final length and a prompt that describes the pick. A short section says when it plays and how it was made, and "The game plays only…" gains the round start. Once the owner agrees, delete the numbered versions, which were never committed.

### 4. Check

Every check in `AGENTS.md`, with the `useRoundStart` stories. Then the owner tries it with `pnpm dev`: a new game, resuming it, a next round, its undo, a reload mid-round and Play Again.

## Secrets

It is the same for every word and says only that a round started, which the TV shows. Only the host's window plays it.

## Tests

`cues.test.ts`, with real engine states:

- A new game from the lobby: at 0. The host resuming it: none.
- Play Again, also after a game that ended in round 1: at 0.
- Next round with no last-place cards: at 0. After Continuar: at 0.3.
- After a full-hand choice that starts the round: at that scene's length, for a kept and a refused card.
- After the last purchase: at `boughtSeconds`. After the last skip: at 0. A purchase with another buyer to come: none.
- Undo of a next round, of a round end and of an early end: none.
- A letter, a pass and a round end: none.
- Reduced motion: at 0, and after the last purchase at `shopHold`.

## Stories

`Hooks/useRoundStart`, a demo like `useSounds`' with Start, Resume, End, Next, Undo, Podium, Play again, Load and TV:

- **Rules:** Start plays once and Resume adds nothing. The next round plays once, and Undo adds only a stop. Play again plays once.
- **SilentLoad:** a game that loads mid-round, from `undefined`, is silent, and the next round then plays. With the state `null`, as on the TV, nothing plays.
- **UndoStopsIt:** Undo during the last purchase's scene stops the sound before it plays.

## Risks

`sound-timer` and `sound-word-wrong` also change `cues.ts` and `sounds.md`. Merge `main` before asking for the merge. `wire-shop` puts the shop on screen, so the purchase case can only be tried in the game after it.
