# sound-card-help

**Goal:** The room hears a small "saved!" as Second Chance reaches the player's name and as Extra Life reaches the guesses counter.

**Scope:** [cards.md](../scope/cards.md) (Second Chance, Extra Life), [sounds.md](../design/sounds.md) (the "A card helps its player" row, Notes for wiring). It extends [sound-card-play](sound-card-play.md). On 2026-12-22 the owner picked version 6, the points note played low then at its own pitch, for both cards, after hearing it on `seg_joga` (with the wrong letter and the pause ticks before it) and `vid_joga`.

## When it plays

`card-help` plays once, `SG.fly` (0.5 s) after `card-play` for Second Chance and `VD.fly` (0.5 s) after it for Extra Life: the moment each card lands, in `SelfPlay.tsx` and, for Extra Life from its details, `CardDetailsMotion.tsx`, which fly in the same time.

| Change                                   | `selfPlay` | Sounds                         |
| ---------------------------------------- | ---------- | ------------------------------ |
| Second Chance used after a wrong letter  | Yes        | `card-play` 0, `card-help` 0.5 |
| Second Chance used after a wrong word    | Yes        | The same                       |
| "Não usar", or the pause running out     | No         | None                           |
| Extra Life, from the hand or its details | Yes        | `card-play` 0, `card-help` 0.5 |
| A second Extra Life                      | Yes        | The same                       |
| Undo of either, or of a later action     | No         | None                           |
| Covered (menu or peek)                   | Yes        | Both at 0                      |
| Reduced motion                           | Yes        | Both at 0, as `soundsFor` does |

## Steps

1. **The sound.** `src/sounds/card-help.mp3` is version 6, peak -6 dB (level 0.5), no silence before the hit. The numbered `card-help-1` to `-6` are not committed and are deleted once the owner approves this plan, since `cues.ts` bundles every file in the folder.
2. **`cues.ts`.** Add `card-help` to `names`. `selfPlaySounds(before, view, reduced)` returns `card-play` at 0 and `card-help` at `SG.fly` or `VD.fly` by the card (imported from `animations/self-play.ts`). Both are at 0 when `reduced`, and also when `covered(view)` (from `animations/undone-play.ts`), since `SelfPlay` then skips the fly: the card still took effect, so it sounds at once, as with reduced motion.
3. **`useSounds.ts`.** Passes `reducedMotion()` to `selfPlaySounds` and plays its cues in their own `play` call, so `wrongWordSounds` keeps no stop. That stop is kept in a ref with `ground(view)`, and the eventless effect calls it when a later view's `ground` differs: the sound drops exactly when `useUndone` drops the scene (an undo, the menu, card details, a later action), and not for a new view of the same state, such as a re-read of the saved game. The ref is set only when `selfPlaySounds` returns cues, and cleared once its stop runs, so a stale stop never runs twice.
4. **Docs.** `sounds.md`: the row is `Done`, with its times, real length (0.68 s) and the edit that made it; "The game plays only…" gains the cards that help.

No engine change.

## Tests

`cues.test.ts`, with real engine states, in "a card played from a hand":

- The existing "sounds once, at once" `test.each` leaves out Second Chance and Extra Life, which get their own: `card-play` 0 then `card-help` 0.5, both at 0 with reduced motion, and nothing on their undo or the menu after.
- Second Chance after a wrong letter, after a wrong word, with a Double active, and played by the host after the pause reached zero: the same two cues.
- Extra Life, and a second one (limit 3 to 4): the same. From its details too, built by the real sequence (details open, closed, then played), so `after` isn't covered.
- Played while the screen is covered (a `peek` pause): both at 0. If the engine refuses `playCard` under `peek`, the case is dropped: `reduced` covers the same branch.
- "Não usar": nothing.

## Stories

`Hooks/useSounds`, **PlayedCard:** the Extra Life row logs `card-play 0 x1, card-help 0.5 x1`; `Again` logs nothing; `Undo` logs `stop`. `WrongWord` is unchanged. Second Chance is covered by the cue tests, since `Demo` has no after-miss state.

`tools/sound-test/card-help-second-chance.json` and `card-help-extra-life.json` are committed with the sound, as the other configs are.

## Files owned

`src/sounds/card-help.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`, `tools/sound-test/card-help-second-chance.json`, `tools/sound-test/card-help-extra-life.json`, `docs/design/sounds.md`

## Risks

- `sound-letter-out`, `sound-boost` and `sound-buzzer` also change `sounds.md`, `cues.ts` and `cues.test.ts`. Merge `main` before asking for the merge.
- With reduced motion or a covered screen, `card-help` starts with `card-play`, as every reduced-motion scene does.
