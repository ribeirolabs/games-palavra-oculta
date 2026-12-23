# Plan: sound-defenses

**Goal:** the room hears each defense as it is used: an iron clang when a Shield stops an attack, a sucked-in whoosh and thump when a Capture keeps it, and a reversed swing when a Reverse or a Deflect sends it elsewhere. The owner picked the three files on the real scenes, and they are saved in `src/sounds/`.

**Scope:** [`docs/design/sounds.md`](../design/sounds.md), "Attacks and defenses" (rows `defense-block`, `defense-capture`, `defense-return`), "Keeping secrets" and "Notes for wiring".

**Files owned:** `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `docs/design/sounds.md`, `src/sounds/defense-block.mp3`, `src/sounds/defense-capture.mp3`, `src/sounds/defense-return.mp3`, `tools/sound-test/defense-block.json`, `tools/sound-test/defense-capture.json`, `tools/sound-test/defense-return.json`.

## Not included

- No new sound before the defense is used: `attack-warning` and `attack-open` stay the same for every defense, so nothing tells a face-down card early.
- No change to scene lengths (`sceneSeconds` in `useRevealing`) or to the animations.
- The numbered versions (`defense-*-N.mp3`) stay in `src/sounds/` until the owner says to delete them. They are not committed with this task unless they already are.
- `cut-in` and the other "To do" rows.
- The roadmap: the follow-up about `card-turn` against the Reverse sound is settled here (both play), but only the `main` session edits the roadmap.

## Steps

1. **Cues.** In `src/sounds/cues.ts`, add `"defense-block"`, `"defense-capture"` and `"defense-return"` to `names`. Add a `case "attackDefended"` that returns `defense-block` for `shield` and `defense-capture` for `capture`, at `DEFENDED_CLASH` (imported from `anim-attack-defend.timing.ts`). Change `case "attackRedirected"` to return `defense-return` at `CLASH` (imported from `anim-attack-redirect.timing.ts`) for both defenses, plus the existing `card-turn` at `REVERSE_TURN_AT` for a Reverse when not reduced. Reduced motion needs no code: `soundsFor` already keeps each sound's first cue at 0, and the Reverse's `card-turn` is already left out. The `attackHit` case's wait after a redirect stays as it is. Check: `pnpm typecheck`, since `files` must find each new name's mp3.
2. **Tests.** In `src/sounds/cues.test.ts`, update the test "a Reverse turns just after the clash, and a Deflect doesn't" for the new sound, and add a `describe("a defense is used")` with the cases below. Build the states with the real actions, as "an attack that lands" does with `aimed`, `after` and `playDefense`, and import the timing constants instead of repeating numbers. Check: `pnpm test:run`.
3. **Docs and test pages.** In `docs/design/sounds.md`: set the three rows to `Done`, with their measured lengths (`ffprobe`) and the prompts below; in `defense-return`'s "When it plays", say that a Reverse also keeps its `card-turn` at 0.86 s, and that a Deflect with nobody to pick plays it too. Add "a defense used" to the intro's list of what the game plays. In "Keeping secrets", add that each defense's sound comes only from its own event, after the countdown has already shown the card. Commit `tools/sound-test/defense-block.json`, `defense-capture.json` and `defense-return.json`. Check: `pnpm format:check`.

Prompts, each under 450 characters, the last sentence saying what was edited where it applies:

- `defense-block`: "1.0-second one-shot of a sword blow stopped dead by a thick iron shield, one solid, deep metal clang, quickly damped, strong and reassuring. Dark stone card room, close-miked, warm, dry, no voices, no music. Low to medium pitch, never shrill."
- `defense-capture`: "1.0-second one-shot: a quick reverse whoosh of air being sucked in, a low airy inhale that swells and is cut off with a tight wooden thump and one warm, glowing low marimba note, like something swallowed and kept. Sly, juicy, satisfying. Close-miked, warm, dry, no voices. Low to medium pitch, never shrill." Then a sentence saying the owner asked for the sound of "sucking air".
- `defense-return`: "Not generated: an ffmpeg edit of `attack-hit`: its impact (from 0.30 s) cut to 0.4 s with a fade, with its swing (first 0.27 s) played backwards over it from 0.12 s."

## Tests

Each is named after its rule, in `cues.test.ts`, with `hear` or `allOf` on the host view:

- Bruno holds a Shield and Ana's Block waits for his answer; he plays it: one `defense-block` at `DEFENDED_CLASH`, and no `attack-hit`.
- The same with a Capture: one `defense-capture` at `DEFENDED_CLASH`, and no `attack-hit`.
- Bruno plays a Reverse and Ana holds a Shield: `defense-return` at `CLASH` and `card-turn` at `REVERSE_TURN_AT`, and nothing else from that event.
- Bruno plays a Deflect and Carla is there to pick: `defense-return` at `CLASH` in the Deflect's action, no `card-turn`; the pick's action has `attack-hit` and no defense sound.
- Bruno plays a Deflect with nobody to pick (`two`): `defense-return` at `CLASH`, then `attack-hit` after `FALLBACK_LENGTH`, as now.
- Bruno reverses onto Ana, who has no defense, in the same action: `defense-return` at `CLASH`, `card-turn` at `REVERSE_TURN_AT`, then `attack-hit` at `REVERSE_LENGTH + DIRECT_HIT - 0.3`, as now.
- A chain: Bruno reverses onto Ana, who holds a Shield; the Reverse's action gives `defense-return` and `card-turn` as above and no `attack-hit`; Ana then plays her Shield, and that later action gives `defense-block` at `DEFENDED_CLASH` with no `defense-return`.
- The countdown before any defense is the same for a Shield, a Capture, a Reverse and a Deflect: no defense sound until one is played (the existing loop over the four defenses gets this check).
- Undo after each of the Shield, Capture, Reverse and Deflect actions is silent, with the `undone` helper.
- Reduced motion: Shield gives `defense-block` at 0, Capture `defense-capture` at 0, Reverse and Deflect `defense-return` at 0 with no `card-turn`, and a Reverse onto a player with no defense also gives `attack-hit` at 0.

## Risks and questions

- The intro's list of sounds and the `defense-return` row may also change on `main` from other sound sessions; merge `main` right before asking for the merge and keep both.
- No engine or visual change, so the reviewers are `code-reviewer` and `product-manager`. No stories change, so `pnpm test:stories` has nothing to run.
