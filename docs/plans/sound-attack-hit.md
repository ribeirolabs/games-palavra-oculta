# Plan: sound-attack-hit

Play `attack-hit` as an attack lands on its target. The owner picked the sound on 2026-12-22: a sword swing during the card's travel, then a full low chord as it hits. It is saved as `src/sounds/attack-hit.mp3`.

The banned letter (`letterBanned`) is not part of this task: the `Sound: letter goes out` session handles it.

## The sound

- The file starts with the swing, and the chord's impact comes **0.3 s** after the start. So the sound starts 0.3 s before the impact on screen.
- Peak at -3 dB, the `level` 0.7 the owner heard on the test page. 1.5 s long.

## When it plays

Only on `attackHit`, the event of an attack that lands. `attackDefended` (Shield, Capture) is a defense, not a hit, and stays silent.

`anim-attack-defend` draws two hits, chosen as its `sceneOf` does:

| Case                                                                                                                      | Last action        | Impact              | Sound starts |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- | ------------ |
| After a countdown: the host lets it through                                                                               | `letAttackThrough` | `HIT_CLASH`, 0.54 s | 0.24 s       |
| No countdown: the card flies to the target's name (a target with no defense, a Deflect's picked target, a player leaving) | anything else      | `DIRECT_HIT`, 0.6 s | 0.3 s        |

- `DIRECT_HIT = 0.6` is a new constant in `anim-attack-defend.timing.ts`, used by the scene's direct branch in place of its three literal `0.6`s (the flight, the fade start and the pop), so the sound follows the scene if it changes.
- **Reverse, or a Deflect with nobody to pick, onto a player with no defense:** the same action has `attackRedirected`, then `attackHit`. The hit's scene waits for the redirect's, so its sound waits too: `REVERSE_LENGTH` after a Reverse, `FALLBACK_LENGTH` after a Deflect (only a Deflect with nobody to pick has a hit in the same action). It is a direct hit, so 0.3 s after that. The `attackHit` case finds an earlier `attackRedirected` in `view.events` and adds its length, keyed on its `defense`, as `anim-attack-redirect` ends on those lengths whether or not a hit follows. A Deflect with a pick has its hit in a later action, with no redirect event, so it waits for nothing. With reduced motion `soundsFor` already plays everything at 0. `sceneSeconds` in `useRevealing` is left alone: it also sets how long screens wait, which this task must not change.
- **Card Steal:** the hit opens the pick (`choosingSteal`), and the stolen card's `cardEarned` comes in a later action with its own `card-arrive`. A test checks that the hit's action has exactly one `attack-hit` and the pick's action has `card-arrive` and no `attack-hit`.
- **Pressure in the middle of someone else's turn:** the same `attackHit` after a target pick, so the direct hit's timing. No test of its own.
- **Undo:** silent, as for every event: `useSounds` resets the ids it has seen on an empty event list. `useSounds.stories.tsx` already covers it for every event, so no new test.
- **Reduced motion:** `soundsFor` already plays every cue at once. A direct hit's scene is skipped and a hit after a countdown is drawn still, so in both the sound starts at 0 and its chord comes 0.3 s later, with nothing on screen to match the swing. That is in scope (`sounds.md`, Notes for wiring), and simpler than a special case. Both are tested.

## Changes

1. `src/sounds/cues.ts`: add `"attack-hit"` to `names`; a case for `attackHit` with the timings above and the redirect's wait; a constant `SWING = 0.3` with a comment ("attack-hit reaches its impact this long after it starts").
2. `src/animations/anim-attack-defend.timing.ts` and `anim-attack-defend.tsx`: `DIRECT_HIT`.
3. `src/sounds/cues.test.ts`: one test per rule, named after it, with the timing constants imported, not repeated: after a countdown; direct, from a real `chooseTarget` on a player with no defense; after a Reverse; after a Deflect with nobody to pick; after a Deflect's picked target (no wait); after a player leaves; Card Steal's two actions; a Shield or Capture is silent; reduced motion, direct and after a countdown.
4. `docs/design/sounds.md`: the `attack-hit` row set to `Done`, its length 1.5 s, its prompt (the two prompts that made it, at most 450 characters), and its start times (0.24 s after a countdown, 0.3 s with none, the impact 0.3 s later); the intro's list of sounds the game plays gets the attack hit; a short section "The attack hit" on how it was made (11's swing over the travel, 12's chord on the impact). `letterBanned` leaves this row only if the other session hasn't already changed it, seen after merging `main`.
5. `tools/sound-test/attack-hit.json` and `attack-hit-direct.json`: the test pages, kept like the other sounds'.

No engine change, so no `rules-tester`. Nothing visual changes, so no `design-reviewer`.

## Checks

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and `pnpm test:stories src/animations/anim-attack-defend.stories.tsx` for the constant. Then `code-reviewer` and `product-manager`. Merge `main` into the branch right before asking for the merge.
