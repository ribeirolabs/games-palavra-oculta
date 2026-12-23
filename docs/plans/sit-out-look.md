# Plan: sit-out-look

## Goal

A player marked away ("Ausente") looks away wherever their seat is drawn: their panel on the TV and the single screen, their row in the admin's list, and their row or tile when a card asks for a target. It can't be mistaken for out of the round or for blocked.

## Scope

- [screens.md, Player away](../scope/screens.md#corrections-during-a-game), owner decision 229: they keep their score, hand and hidden defenses, and marks on them wait.
- [screens.md, "Disabled, not hidden"](../scope/screens.md): in the pickers they are greyed, never left out.
- Design: [`player-away.html`](../design/screens/player-away.html), approved by the owner on 2026-12-23. "Ausente no palco" and "Nos outros lugares" are this task's; the menu is sit-out-menu's.

## Not included

- The `away` flag itself (sit-out-types), who can be picked (sit-out-targets) and the menu's control (sit-out-menu).
- `StealPicker`: it only shows the hand of a target already picked, who can't be away. The player to steal from is picked in `TargetPicker`.
- Motion when a player goes away or comes back: the look switches at once.
- The out rows in the stage target list. The design draws them without the hand and today the TV shows it dimmed; only away rows change here.

## Steps

1. **`src/i18n/pt-BR/sit-out-look.ts`**: `away: "Ausente"`.
2. **`src/components/PlayerPanel`**
   - `icons.tsx`: `AwayIcon`, the empty chair, colored by `currentColor` like the two others. sit-out-menu imports it from here.
   - An away player takes the `out` look as it is: grey, cards disabled and at rest, marks grey by the name. Nothing new shows a face-down card: `PublicPlayer` already masks it.
   - Stage: the two counters give way to the chair (54 px) over "Ausente" (30/34 px bold), both `iron-320`, centered.
   - Admin, normal and dense: "Ausente" in the label slot, ahead of "Próximo" and "Fora da rodada", and the chair (22 px, `iron-320`) at the right in the counters' place. `note` still wins over the label. Hand and streak stay.
   - `current` ignores `away`. A player who goes away on their own turn keeps the wood until the plate slides off, and the fading copy of the old panel (`useSwap`) keeps it too, over a panel that is already away.
3. **`src/components/TargetPicker`**
   - Stage row: the dim look, no hand, and the chair (36 px) before "Ausente" as the label. It comes ahead of "Não pode ser alvo" and "Fora da rodada". On the TV, which gets no `pickable`, the flag alone does it. On the single screen the chip shows "–". With a long name, the name is cut and "Ausente" stays (`givesWay` is off), as "Não pode ser alvo" does today.
   - Admin tile: the dim look, with the chair (16 px) before "Ausente".
   - An away player never draws a button, even if listed in `pickable`, so this doesn't wait for sit-out-targets.
4. **Stories**
   - `PlayerPanel`: `Away` (stage: present, out, blocked, away, away with Block waiting, away and out, away with three face-down cards), `EightPlayersAway` (two away), `AwayLongNameMarks`, `AdminAway` (normal and dense, beside out, blocked and current) and `AwayMidSlide`. Checks: "Ausente" shows, the counters are gone, and no face-down card is named.
   - `TargetPicker`: `Away` on the TV, `SingleAway` and `AdminAway`: listed, "Ausente", no button. The TV one has a long name and checks that "Ausente" can be seen, not only that it is in the page.

## Files

`src/components/PlayerPanel/` (component, `variants.ts`, `icons.tsx`, stories), `src/components/TargetPicker/` (component, `variants.ts`, stories), `src/i18n/pt-BR/sit-out-look.ts`.

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`, side by side.
- `pnpm test:stories src/components/PlayerPanel src/components/TargetPicker`
- `code-reviewer`, `product-manager` and `design-reviewer`, in parallel.
