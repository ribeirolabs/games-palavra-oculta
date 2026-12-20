# ui-cut-in-judging

- **Goal:** While the host judges a Cut In guess, the guesser's row stands out in blue, and the stopped turn clock looks stopped: a grey arc and a brass number.
- **Scope:** [cards.md](../scope/cards.md) (Cut In). The look comes from [`host-panel-cut-in-judging`](../design/screens/host-panel-cut-in-judging.html). Sizes stay as ui-admin-moments-smaller left them.

## Files owned

- `src/components/PlayerPanel/` (a guessing look for the admin row)
- `src/screens/admin/AdminScreen.tsx` (the rows' look during `cutInGuess` only)
- `src/components/CountdownRing/` (the grey and brass look)
- `src/screens/admin/moments/cutIn.tsx` (the ring only) and `cutIn.stories.tsx` (added on purpose, for the `Guess` check)
- `src/theme/colors.css` (the `#a9c8dd` token only)

No other file is needed.

## Already done

- `rowNote.ts` already returns "Chuta agora" and "Em pausa".
- The turn player's row already has the gold edge and gold note.
- The ring is already 37 px with a 16 px number. Its arc is already `iron-480`, because the engine stops the turn timer during the guess. Only the number's color is wrong (white).

## Not included

- No change to the engine, texts, sizes, TV or single screen.
- Other paused `xs` rings keep their white number.

## Steps

1. **Guessing row.** Commit: `feat: mark the guesser's row in the admin`.
   - `colors.css`: add `--color-steel-235: #a9c8dd` between `steel-200` and `steel-375`.
   - `PlayerPanel.tsx`: add an optional, admin-only `guessing` boolean prop, passed to the variants as `answering` is. The text still comes from `note`.
   - `PlayerPanel/variants.ts`: add a `guessing` variant, false by default. For an admin row that isn't current, it sets a `steel-375` edge and a `steel-235` label. The existing plain look (`iron-750` edge, `iron-320` label) must also require `guessing: false`, because tailwind-merge isn't installed and two variants can't set the same property. The background doesn't change.
   - `AdminScreen.tsx`: pass `guessing` for the player in `phase.player` when the phase is `cutInGuess`.
   - Check: the `Guess` story shows Davi's row in blue and Nina's in gold.
2. **Stopped ring.** Commit: `feat: give the stopped Cut In clock a brass number`.
   - `CountdownRing.tsx`: add an optional `quiet` boolean prop, for `xs` only, which makes the number brass.
   - `CountdownRing/variants.ts`: add a `quiet` variant (empty `true` and `false`, false by default) and move `text-white` out of the `xs` size into a compound variant for `xs` without `quiet`, and add one for `xs` with `quiet` that uses `text-brass-305`. Update the comment that says the number is white in every tone. The arc still follows the timer.
   - `cutIn.tsx`: pass `quiet` to the ring in `Judge`.
   - Check: the `Guess` story's ring matches the design, and the `Admin` ring story hasn't changed.

Each step ends with `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Edge cases

- **The guesser is also next in turn:** the blue look and "Chuta agora" replace the "next" label.
- **The guesser's card is open on the TV:** the note reads "Carta na TV", as `rowNote` already decides. The edge and the note stay blue. Answering rows behave the same way.
- **The host pauses during the guess:** the row and the ring keep this look.
- **After the judgment or an undo:** the phase changes, so the row goes back to normal.
- **Out or current players** can never be the guesser, so those looks need no guessing version.

## Tests

The engine doesn't change, so there are no engine tests.

## Stories

- `PlayerPanel`:
  - New `AdminGuessing`: Nina current with "Em pausa", Davi guessing with "Chuta agora", and a plain row.
  - In `AdminWidths`, the "Chuta agora" row gets `guessing`, so the existing fit checks cover it.
- `CountdownRing`:
  - New `AdminQuiet`: the stopped ring at 37 px with `quiet`, beside the same ring without it.
  - In `AdminSizes`, the 37 px ring gets `quiet`. Its size checks stay.
- `Screens/Admin/CutIn`: `Guess` also checks that the "Chuta agora" note is `rgb(169, 200, 221)` and the ring's number is `rgb(196, 185, 161)`. The other stories pass unchanged.

## Risks and questions

There are no open questions. The one risk is a missed `guessing: false` on the plain look, which would leave two edge colors competing. The `Guess` color check catches it for the label, and `AdminGuessing` shows the edge.
