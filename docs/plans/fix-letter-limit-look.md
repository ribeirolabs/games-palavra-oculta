# Plan: fix-letter-limit-look

## Goal

When the turn player can't call letters, the letters nobody called are greyed out instead of looking clickable. This happens at the wrong-letter limit, and under the host's pause, the game menu or the word peek. The letters stay in place, on the admin panel and on the single screen. Letters called right, called wrong, removed or banned keep their looks.

## Scope

- [rules.md, Turns](../scope/rules.md): the wrong-letter limit, and what a pause refuses.
- [screens.md, "Disabled, not hidden"](../scope/screens.md): [owner decision 133](owner-decisions.md).
- Design: [handoff.md, "An alphabet that can't be called"](../design/handoff.md). One look for both states and both screens: flat `#151817` face, `#343a39` border at the key's usual width, `#8a9390` letter, no drop shadow, 60% opacity, default cursor. On the single screen the keys don't sit in the TV's wells.

## Not included

- The engine and what can be called: both screens already refuse the calls.
- The TV, whose letters are never buttons.
- Moments where no letter is called (after a miss, reaction, shop, card pickers), and an open word guess, being typed or paused from the menu (owner decision 149): its letters are already faded. They all look as today.
- The Cut In paused frames and the paused letter pick, which keep their own fades.
- Motion. Design ties the switch to the rest of the screen's pause, and today that switches at once, so the letters do too.
- One moment stays as quick as today: when a wrong letter passes the turn to a player who is already at the limit, the letters switch as soon as the turn passes, while that wrong letter is still landing. Design asks for it after the landing. Today's switch to the wells happens at that same instant, and holding it needs new timing code above the turn, so it is left out unless the owner wants it.

## Steps

1. **`src/components/Alphabet`**
   - Add the prop `off?: boolean`: "No letter can be called now: the uncalled ones are greyed."
   - When `off`, unused keys render as the read-only tile (no button, even with `onLetter`) with a new `off` value of the `state` variant in `variants.ts`. It uses theme colors only, plus the size's normal border width (3 px on the stage).
   - When `off`, no key sits in a well. Called keys then look the same as when letters can be called.
   - The group gets `aria-disabled` when `off`. It goes on the group because `role="img"` doesn't take it.
   - Stories `OffStage` and `OffAdmin`, with right, wrong, banned and removed letters: no buttons, and only the uncalled letters are grey.
2. **`src/components/AdminTurn/AdminTurn.tsx`**: pass `off={!canCallLetters || locked}` and `onLetter={onLetter}`. The stories `Paused` and `LetterLimited` check that the group is disabled and has no buttons.
3. **Single screen**: `src/screens/single/moments/turn.tsx` passes `lettersOff={guess === null && !canCall}` to `SingleStage`, which passes it to `StageFooter`, then to `Alphabet` as `off`. `canCall` already covers the limit, the pause, the menu and the peek. The stories `TurnPaused` and `LetterLimited` in `SingleScreen.stories.tsx` check the same as in step 2.
4. **`src/animations/anim-remove-letters.tsx`**: Remove 1 and Remove 3 Letters can be played at the limit. Until each card lands, the scene covers the removed key with a normal uncalled one, which would flash bright among grey keys. When the alphabet is off, the cover takes the `off` look over an opaque backing in the footer's color, so the red key under it doesn't show through. One story, `OneAtLimitSingle`, checks it. `src/animations/anim-letter.tsx` covers a landing letter the same way, and X-Ray can open one at the limit, so it gets the same fix and the story `XRayAtLimitSingle` (found in code review).
5. **Admin cut-in story `AtLetterLimit`**: also check that the group is disabled.

## Files

The roadmap's list, plus `src/screens/single/SingleScreen.tsx` and its stories: `SingleStage` sits between `turn.tsx` and `StageFooter`. Also `src/animations/anim-remove-letters.tsx`, `src/animations/anim-letter.tsx` and their stories (step 4). No open task owns them; the coordinator widens the roadmap row.

## Checks

- `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`
- `pnpm test:stories src/components/Alphabet src/components/AdminTurn src/screens/admin/moments/cutIn.stories.tsx src/screens/single/SingleScreen.stories.tsx`, and the one new remove-letters story
- `code-reviewer`, `product-manager` and `design-reviewer`, in parallel.
