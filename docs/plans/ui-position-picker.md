# Plan: ui-position-picker

## Goal

When a card asks for a position (X-Ray), the host can click any hidden tile of the word, on the single screen's big tiles or the admin's small ones. Hidden tiles light up on hover and focus; revealed letters, spaces and hyphens can't be clicked.

## Scope

- [cards.md](../scope/cards.md), X-Ray: the player picks a hidden position and its letter shows everywhere (the star's tile can be picked; its card is then lost).
- [screens.md](../scope/screens.md): Single-screen layout (the host clicks on the stage), Admin layout.
- Design `single-screen` ("Escolha o número de uma posição escondida") and `host-panel` (the host word).

## Files owned

From the roadmap: `src/components/WordBoard/WordBoard.tsx` and `src/components/WordBoard/variants.ts` (an optional tile click). Under the stories and translations rules, also `src/components/WordBoard/WordBoard.stories.tsx` (new stories only) and `src/i18n/pt-BR/ui-position-picker.ts`.

## Not included

- **No typed numbers.** Picking a position by typing its number is `wire-card-position`'s, with its own shortcuts.
- **No wiring:** `wire-card-position` passes `onPick` and dispatches `choosePosition`.
- **No caption** ("Escolha uma posição"): the moment's control line or center says it.
- **No rules.** Every hidden tile is clickable; the card refuses a pick it doesn't allow and the choice stays open (`A/chooseCard.ts`).

## Props

One optional prop on both looks:

```ts
/** When given, each hidden tile is a button that calls it with its index in `tiles` (the engine's position). */
onPick?: (position: number) => void;
```

On the stage look it is ignored while `guess` is given (typing a guess and picking a position never happen together).

## Steps

### 1. Clickable tiles

- `src/i18n/pt-BR/ui-position-picker.ts` (with the `declare module` block): `pick: "Escolher a posição {n}"`.
- `variants.ts`: a `pickable` boolean on `tile` and `hostTile`: `cursor-pointer`, and on hover and `focus-visible` the gold border (`border-gold-260`) with a gold focus outline, theme tokens only.
- `WordBoard.tsx`:
  - `StageTile` and `HostTile` take `onPick?: () => void`. A hidden tile (`slot.letter === null`) with `onPick` renders its root as `<button type="button">` with the same classes plus `pickable`, `aria-label` = `pick` with the tile's number (letters only, as shown), followed by the prize text when it has the star; no `role="img"` on it. Every other tile is unchanged.
  - `WordBoard` passes `() => onPick(slot.index)` to hidden tiles only. `slot.index` is the index in `tiles`, which is the engine's position (spaces and hyphens count; the shown number doesn't).
- Check: `pnpm typecheck && pnpm lint`; the existing WordBoard and WordGuessInput stories look the same.

### 2. Stories

Added to `WordBoard.stories.tsx`, callbacks from `fn()`.

- Check: all four commands.

## Stories

- `PickStage`: "pão de queijo" with A, O and E called (Ã, both Os and both Es shown): the six hidden tiles are buttons with the gold hover.
- `PickPrize`: the star on a hidden tile: clickable, labelled with the star.
- `PickHost`: the host look, hidden letters dashed and clickable.
- `PickLongPhrase`: "quem não tem cão caça com gato", zoomed to fit, still clickable.
- `PickClicks`: a `play` clicks the hidden Q and checks `onPick(7)` (its index, not its number 6), and checks the number of buttons equals the hidden tiles, so revealed tiles and spaces aren't buttons.

## Risks and questions

- **Zoomed tiles.** The stage word is zoomed to fit; clicks and focus work under CSS `zoom`, but the focus outline scales with it. Check it stays visible on a long phrase.
- **Shared file.** `C/WordBoard/` was last changed by `ui-word-guess-input` (wave 4); no other wave-5 task owns it.
