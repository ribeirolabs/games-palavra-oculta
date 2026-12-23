# sound-attack-warning

**Goal:** An attack sounds like steel as its board opens, and a low hit tells the room a defense countdown has opened.

**Scope:** [technical.md](../scope/technical.md) (Sound), [cards.md](../scope/cards.md) (Hidden defense cards), [sounds.md](../design/sounds.md) ("Attacks and defenses", "Keeping secrets", "Notes for wiring"). It extends [play-sounds](play-sounds.md) and [sound-card-play](sound-card-play.md).

## What the owner picked, 2026-12-22

Heard on `tools/sound-test/attack-warning.json` (the design's "Não se defende" scene):

- **`attack-open`** (new, version 2 of the session): a low sword drawn from its scabbard, ending on a drum. It plays as the attack board closes over the stage, 0.79 s after the card leaves the hand, so its drum lands just after the halves' clash (`SHAKE_AT`, 1.2 s).
- **`attack-warning`** (version 4): one low hit, 0.45 s after the target is picked, as the list closes and the defense comes up, before the countdown.

The owner first heard the sword at the countdown and rejected it there: the attack may still be defended, so nothing that sounds like an attack plays then. By owner decision 220 the defense countdown has no ticks, so `attack-warning` plays alone.

## When they play

| Moment                                                                                   | What tells the sounds                                                         | Sound                                        |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------- |
| The turn player plays Block, Curse, Toll, Card Steal or Pressure (its board opens)       | `cardPlayed`, phase `choosingTarget`, `event.player === view.turn.player`     | `card-play` at 0, `attack-open` at 0.79 s    |
| Another player's Pressure any time (no board), Banned Letter, X-Ray and every other card | `cardPlayed`                                                                  | `card-play` only, as now                     |
| A target with a defense is picked, or a Deflect's new target                             | No event: a new reaction countdown                                            | `attack-warning` at 0.45 s                   |
| Reverse, or a Deflect that falls back on the attacker, opens a countdown                 | `attackRedirected`, and a new reaction countdown                              | `attack-warning` as that scene ends          |
| A Deflect that opens a pick                                                              | `attackRedirected`, no countdown yet                                          | None until the new target is picked          |
| A target with no defense is picked                                                       | `attackHit` at once, no countdown                                             | None of these (`attack-hit` is another task) |
| Pause, menu, card details: the countdown stops and resumes                               | Same countdown id                                                             | None                                         |
| Undo into a countdown, a loaded game, the TV                                             | Restored timer has less than its full time; mount is silent; TV has no sounds | None                                         |

**A new countdown** is `view.countdown` of kind `reaction` whose id differs from the view before and that still has its whole time (`remainingMs === durationMs`). Both are needed: `remainingMs` is rewritten only on a pause, so it alone is true for every running countdown, and the id alone also changes on an undo. `restore` gives a countdown the time it had left when the next action came, so an undo back into one is silent. Accepted edge: a countdown that opened under the host's manual pause keeps its whole time, so an undo back into it plays the warning again.

**When:** with no new events, 0.45 s after the change (the pick). The countdown is already on screen by then: it replaces the list at once, or after `useOpeningFinish`'s 0.25 s when the pick came early. After Reverse or a Deflect that falls back, as the redirect's scene ends: `REVERSE_LENGTH` or `FALLBACK_LENGTH` from `anim-attack-redirect.timing.ts`, told apart as that scene does (`defense === "deflect"` and the new target is the attacker). `sceneSeconds` has no case for `attackRedirected`, so `cues.ts` reads these itself. Reduced motion: at once in every case, since the redirect's scene is skipped too.

**Reduced motion and the board:** no board opens (`anim-card-play` skips `openAttack`), so no `attack-open`; `card-play` still plays. The view can't tell when `openAttack` bails out for a missing part, so the sound follows the condition, not the DOM.

## Steps

### 1. Sounds

- `src/sounds/attack-open.mp3` and `src/sounds/attack-warning.mp3`, at the volumes the owner heard (levels 0.6 and 0.5). Delete the numbered versions (`attack-warning-1` to `-5`, `attack-target-1`) once the owner approves this plan: `cues.ts` bundles every file in the folder. The originals stay in the ElevenLabs flow.
- `tools/sound-test/attack-warning.json` stays, set to the picks.

### 2. Cues

`src/sounds/cues.ts`:

- Names `attack-open` and `attack-warning`.
- `sceneSounds`, `cardPlayed`: adds `attack-open` at a new `SWORD_AT = 0.79` (as heard: its drum lands just after `SHAKE_AT`) when the board opens, by the same test `anim-card-play` uses for it.
- `attackWarningSounds(before, view, reduced): Cue[]`: one `attack-warning` for a new reaction countdown, at the time above.

`src/hooks/useSounds.ts`: `attack-open` is played on its own and only an undo (Cancelar too), which empties the events, stops it. Otherwise a pick before 0.79 s would cut it when the attack lands at once and not when a countdown opens, telling a defense apart by sound. One already playing rings out anyway (`playSounds`).

One more layout effect, keyed on `view.countdown?.id`, plays them and returns the stop, as the turn's effect does. It is declared before the `[view]` effect that sets `last.current`, or it would always compare the view with itself. An undo or a defense during the redirect's scene stops a warning still to come.

No engine change.

### 3. Docs

`sounds.md`: a new `attack-open` row; `attack-warning` `Done` with the new moment; both with their real length and prompt. "Notes for wiring" and "Keeping secrets" updated. `sound-workflow.md`'s "What the owner liked" gains the sword on the board and the rejected sword at the countdown.

### 4. Check

Every check in `AGENTS.md`, and `pnpm test:stories src/hooks/useSounds.stories.tsx`. Then the owner tries it with `pnpm dev`: an attack on a player with a defense, one without, Reverse, Deflect with a pick, pause, undo.

## Secrets

`attack-open` plays for every target card, before the target is known. `attack-warning` is the same for every defense, and plays only when the countdown shows on screen, which already tells the room the target holds a defense. The sword is never cut by what the pick leads to, only by an undo, so it sounds the same whatever the target holds. An off-turn Pressure has no board, so no sword, the same for every target.

## Tests

`cues.test.ts`, with real engine states:

- Block, Curse, Toll, Card Steal and Pressure played by the turn player: `card-play` 0 and `attack-open` 0.79. Pressure played by another player, Banned Letter, X-Ray: `card-play` only. Reduced: `card-play` only.
- A pick on a player with a defense: one `attack-warning` at 0.45. With none: nothing. Reduced: at 0.
- Reverse: one at `REVERSE_LENGTH`. Deflect falling back: one at `FALLBACK_LENGTH`. Deflect with a pick: none, then one at 0.45 after the pick. Reduced: each at 0.
- None: a pause and its resume, an undo back into a countdown, a defense that cancels, letting it through.
- `attack-open` is not stopped by the attack landing at once after an early pick, and is stopped by an undo.

## Stories

`Hooks/useSounds`, **Attack:** play Block on a player with a defense: `card-play 0 x1, attack-open 0.79 x1`, then the pick: `attack-warning 0.45 x1`. Pause and resume add none; Undo adds `stop` and nothing more.

## Files owned

`src/sounds/attack-open.mp3`, `src/sounds/attack-warning.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`, `tools/sound-test/attack-warning.json`, `docs/design/sounds.md`, `docs/design/sound-workflow.md`

## Not included

`attack-hit` and the defenses' sounds.

## Risks

- The other sound sessions also change `sounds.md`, `cues.ts`, `cues.test.ts` and `useSounds.ts`. Merge `main` before asking for the merge.
- `main`, with decision 220 and `fix-countdown-sounds`, is already merged into the branch.
