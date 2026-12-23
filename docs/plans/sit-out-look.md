# Plan: sit-out-look

## Goal

A player marked away ("Ausente") looks away wherever their seat is drawn: their panel on the TV and the single screen, their row in the admin's list, and their row or tile when a card asks for a target. It can't be mistaken for out of the round or for blocked.

## Scope

- [screens.md, Player away](../scope/screens.md#corrections-during-a-game), owner decision 229: they keep their score, hand and hidden defenses, and marks on them wait.
- [screens.md, "Disabled, not hidden"](../scope/screens.md): in the pickers they are greyed, never left out.
- Design: waiting for `inbox/dev/sit-out-look.md`. The steps marked "design" follow its answer.

## Not included

- The `away` flag itself (sit-out-types), who can be picked (sit-out-targets) and the menu's control (sit-out-menu).
- `StealPicker`: it only shows the hand of a target already picked, who can't be away. The player to steal from is picked in `TargetPicker`.
- Motion when a player goes away or comes back: the look switches at once.

## Steps

1. **`src/i18n/pt-BR/sit-out-look.ts`**: "Ausente".
2. **`src/components/PlayerPanel`**
   - Away wins over out, as the look and as the label, because it is what stops them now. The panel is grey, the cards are disabled and at rest, and face-down cards stay masked by `PublicPlayer`, as today.
   - Design: what tells it from out on the stage, which has no label today, and the icon in `icons.tsx` if there is one.
   - Going away on their own turn slides the plate to the next player. The fading copy of the old panel (`useSwap`, `was: "current"`) keeps the current look, and the panel under it is already away: `away` changes nothing while `current`.
   - The admin's `note` still wins over the label, as it does for out.
3. **`src/components/TargetPicker`**: the stage row and the admin tile are dim with "Ausente" as the reason, ahead of "Não pode ser alvo" and "Fora da rodada". On the TV, which gets no `pickable`, the row is dim from the flag alone.
4. **Stories**
   - `PlayerPanel`: away beside out, blocked and current, on the stage and the admin; eight players with two away; away with three face-down cards, checking that no card name is in the page; away and out; away with every mark; a long name; dense admin; the plate sliding off a player who just went away.
   - `TargetPicker`: away on the TV, the single screen and the admin, not a button and still listed.

## Files

`src/components/PlayerPanel/` (component, `variants.ts`, `icons.tsx`, stories), `src/components/TargetPicker/` (component, stories, `variants.ts` if the design needs it), `src/i18n/pt-BR/sit-out-look.ts`.

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side.
- `pnpm test:stories src/components/PlayerPanel src/components/TargetPicker`
- `code-reviewer`, `product-manager` and `design-reviewer`, in parallel.
