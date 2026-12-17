# Plan: ui-alphabet

## Goal

All 26 letters show from A to Z. A called letter is green when it is in the word and red when it isn't, and a banned letter is dark with a prohibition sign. On the single screen the unused keys are raised buttons the host clicks to call a letter; on the TV they are read-only. The admin keyboard gets the same keys in its larger, seven-column layout.

## Scope

- [technical.md](../scope/technical.md) (Footer on the TV): "All 26 letters are always visible, from A to Z, and a called letter turns green if it is in the word and red if not. A banned letter is dark with a prohibition sign."
- [screens.md](../scope/screens.md) (Single-screen layout): "The alphabet in the footer is clickable, and the host clicks or types a letter to call it."
- Design `tv-round` (read-only keys), `single-screen` (clickable keys, the banned U), `host-panel` (admin keys, the banned G).

## Files owned

From the roadmap: `src/components/Alphabet/`. The task creates:

- `src/components/Alphabet/Alphabet.tsx`
- `src/components/Alphabet/variants.ts`
- `src/components/Alphabet/Alphabet.stories.tsx`
- `src/i18n/pt-BR/ui-alphabet.ts`

## Not included

- **No removed look.** `ui-alphabet-removed` (⛔ D1) owns it. Until then a `removed` key looks like a wrong one and is never clickable (see Decisions).
- **No typing.** Typed letters are `app-shortcuts` and the screens.
- **No rules.** The keys come as `PublicView.letters` (`Record<Letter, LetterState>`). The component never works out which letter is in the word, banned or callable.
- **No footer.** The diagonal and the card slots are `ui-stage-footer`.

## Props

```ts
interface AlphabetProps {
  letters: Record<Letter, LetterState>;
  /** "stage": 13 per row (TV and single screen). "admin": 7 per row. */
  size?: "stage" | "admin";
  /** When given, unused keys are buttons that call it. */
  onLetter?: (letter: Letter) => void;
}
```

Only a letter-limited player or the TV: the caller leaves `onLetter` out. At zero the keys stay clickable.

## Steps

### 1. Keys

`variants.ts` exports `key = tv({ variants: { size: { stage, admin }, state: { unused, correct, wrong, banned }, clickable: { true, false } } })`:

- Stage: 66×104, `rounded-[13px]`, `font-letter font-extrabold` 44 px. Each key sits in a well of the same size, `bg-iron-910 shadow-slot-iron`, as in `tv-round`. Grid of 13 columns, gap 16 px rows and 11 px columns.
- Admin: 74×78, `rounded-[10px]`, 38 px, borders 2 px. Grid of 7 columns (`host-panel`).
- `unused`: `border-3 border-brass-420`, `bg-linear-to-b from-iron-685 to-iron-820`, `text-white` (admin: `border-2`).
- `correct`: `border-4 border-correct-510 bg-correct-720 text-correct-125` (admin: `border-2`).
- `wrong`: `border-4 border-wrong-630 bg-wrong-790 text-wrong-290` (admin: `border-2`).
- `banned`, stage: `border-4 border-attack-from bg-wood-905 text-rust-500`, with a 30 px `bg-wood-905` disc at right −9, bottom −9 holding the circle-and-slash (`viewBox 0 0 24 24`, `stroke-wrong-260`, width 3). Admin: `border-2 border-dashed border-rust-500 bg-iron-895 text-iron-475`, with the sign at top 3, right 3.
- `clickable: true` adds the raised look and a pointer: `shadow-drop-5` on stage, `shadow-drop-4` on admin, with a 2 px press-down on `active`.

`removed` maps to the `wrong` look in the component (`state === "removed" ? "wrong" : state`) until `ui-alphabet-removed`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Component

`Alphabet.tsx`:

- `const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[]` at module level (the engine has no runtime list).
- Each letter renders a `<button type="button">` when `onLetter` is given and its state is `unused`, otherwise a `<div>`. A button calls `onLetter(letter)`.
- `aria-label` from `ui-alphabet.ts`: "Pedir a letra B" (button), "B", "A: certa", "M: errada", "U: proibida", "X: eliminada". The grid is `role="group"` labeled "Letras".

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`Alphabet.stories.tsx`, title `Components/Alphabet`, on a dark box like the `tv-round` footer (`bg-linear-to-b from-iron-805 to-iron-885`). Clicks go to Storybook's `fn()` action.

Check: `pnpm storybook`, compared with the design. All four commands pass.

## Stories

The sample state is the one in `tv-round`: A, O, T correct, M, N, S wrong.

- `Unused`: all 26 unused, read-only.
- `TvRound`: the `tv-round` state, read-only.
- `Clickable`: the same state with `onLetter`; only unused keys are buttons.
- `Banned`: the `single-screen` state, U banned, clickable.
- `EveryState`: one key per state, including `removed` (shown as wrong for now).
- `AllUsed`: every letter correct or wrong, clickable (no button anywhere).
- `Admin`: `size="admin"`, `host-panel` state with G banned, clickable.

## Visual checks

- `TvRound` next to the footer of `docs/design/screens/tv-round.html`.
- `Banned` next to the U key of `single-screen.html`, and `Admin` next to `host-panel.html`.
- In `Clickable`, Tab reaches only the unused keys and Enter calls them.

## Risks and questions

- **The admin layout here, the admin center elsewhere.** `ui-admin-turn-controls` places the `admin` grid; this task only draws it.
- **Removed letters (D1).** Until answered, a removed letter looks wrong. Screens can play Remove Letter cards only from `wire-card-play` (wave 7), after `ui-alphabet-removed`, so players never see it before then.

## Decisions for the owner

- Assumed: a removed letter looks like a wrong letter, with its own label "eliminada", until D1 is answered. Why: `LetterState` already has `removed`, the component has to draw something, and "not in the word" is what both mean. (confirmed by product-manager)
- Assumed: the admin keyboard (`host-panel`, 7 per row, 74×78) is a size of this component. Why: `ui-admin-turn-controls` depends on `ui-alphabet` for it, and the key states are the same. (confirmed by product-manager)
- Assumed: on the TV, unused keys are flat in their wells and only the clickable ones are raised. Why: that is how `tv-round` and `single-screen` differ. (confirmed by product-manager)
