# sound-card-play

**Goal:** The room hears a crisp card flick each time a card is played from a hand.

**Scope:** [technical.md](../scope/technical.md) (Sound), [cards.md](../scope/cards.md) and [sounds.md](../design/sounds.md) (the "A card is played" row, Notes for wiring). It extends [play-sounds](play-sounds.md). On 2026-12-21 the owner picked version 4, on a card that flies up and on Double.

## When it plays

`card-play` plays once, at 0 s, as the card leaves the hand. The press has already made its `click`.

| Played                                                                      | What tells the sounds                 | `card-play` |
| --------------------------------------------------------------------------- | ------------------------------------- | ----------- |
| X-Ray, Banned Letter, Block, Curse, Toll, Card Steal, and Pressure any time | `cardPlayed`                          | Yes         |
| Double, a second one too                                                    | `doublePlayed`                        | Yes         |
| All or Nothing                                                              | `allOrNothingPlayed`                  | Yes         |
| Remove 1 Letter, Remove 3 Letters                                           | `lettersRemoved`                      | Yes         |
| Second Chance, Extra Life                                                   | No event: `selfPlay` of the two views | Yes         |
| The choice after a card: a target, a position, a letter, a card to steal    | Its own events, or none               | No          |
| Cut In                                                                      | No event                              | No          |
| Shield, Capture, Reverse, Deflect                                           | Their own events                      | No          |
| A cancelled card, or any undo                                               | An empty event list                   | No          |

A cancelled card has already sounded when it was played. Cancelling adds nothing.

With reduced motion it also plays at once, since the card still leaves the hand.

## Steps

### 1. The sound

- `src/sounds/card-play.mp3` is version 4 at the volume the owner heard. The numbered files, `card-play-1.mp3` to `card-play-7.mp3`, were never committed and are all deleted once the owner approves this plan, since `cues.ts` bundles every file in the folder. The originals of 1 to 4 stay in the ElevenLabs flow.
- `cues.ts`: the name `card-play`. `sceneSounds` returns one cue at 0 for the four events above.
- `cues.ts`: `selfPlaySounds(before, view): Cue[]`, one cue at 0 when `selfPlay` isn't null. `selfPlay`, in `animations/self-play.ts`, already finds a Second Chance or an Extra Life for their scenes, and already refuses an undo.
- `useSounds.ts`: the last layout effect, which plays `wrongWordSounds`, plays these too. No cleanup: nothing is still to come.

No engine change.

### 2. Docs

`sounds.md`: the row is `Done`, with its events, real length and prompt. "The game plays only…" gains the played cards, and "Notes for wiring" says Second Chance and Extra Life have no event.

### 3. Check

Every check in `AGENTS.md`, with the story below. Then the owner tries it with `pnpm dev`: a card with a choice, a cancelled one, Double, a Remove card, Second Chance and Extra Life.

## Secrets

Every card sounds the same, and only face-up cards are played this way. Only the host's window plays it.

## Tests

`cues.test.ts`, with real engine states:

- Every card that isn't a defense or Cut In makes exactly one `card-play` at 0 when played. The test goes over all the cards, so a new one can't be forgotten.
- With reduced motion, one at 0 too.
- None: making the choice, Cut In, a defense, and an undo of each played card or of a later action.

## Stories

`Hooks/useSounds`, **PlayedCard:** Double and Extra Life each log `card-play 0 x1`. Again and Undo add none, and playing it again after an undo logs it again.

## Files owned

`src/sounds/card-play.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`, `tools/sound-test/card-play.json`, `tools/sound-test/card-play-double.json`, `docs/design/sounds.md`

## Not included

`cut-in`, the defenses' sounds, `attack-hit` and `card-arrive`.

## Risks

- `sound-card-arrive` also changes `sounds.md`, `cues.ts` and `cues.test.ts`. Merge `main` before asking for the merge.
- `attack-hit` will follow `card-play` in an attack. They don't overlap: a target is picked in between, and this one lasts 0.3 s.
