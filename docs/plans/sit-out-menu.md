# Plan: sit-out-menu

## Goal

In the Partida menu, on the admin and the single screen, the host marks a player away ("Ausente") or back with one click in that player's row. When the engine would refuse, the control stays visible, greyed, with its reason.

## Scope

- [screens.md, Corrections during a game, "Player away"](../scope/screens.md#corrections-during-a-game), owner decision 229.
- [screens.md, "Disabled, not hidden"](../scope/screens.md), owner decision 133.
- Design: [`player-away.html`](../design/screens/player-away.html), "No menu Partida" and "Cinza, com o motivo". A "Presente" checkbox before each name, a chair and "Ausente" after an away name, and one reason at a time in a note under the list. The branch merges after sit-out-engine: before that, both actions do nothing.

## Behavior

- A present row can be marked away; an away row reads as away and can be marked back. One click each, with no question: undo and the other button both reverse it. The menu stays open.
- Whether each control works, per player:

| Case                                                              | Mark away      | Mark back | Tirar                            |
| ----------------------------------------------------------------- | -------------- | --------- | -------------------------------- |
| Podium                                                            | greyed         | greyed    | greyed, as today                 |
| Cut In guess open                                                 | greyed         | greyed    | works                            |
| Card shop (until sit-out-getting lifts it)                        | greyed         | greyed    | works                            |
| Two players present                                               | greyed         | works     | greyed if present, works if away |
| Their own full-hand choice, shown card or last-place card waiting | greyed, theirs | works     | works                            |

- When two reasons apply, one shows: the first in the table's order.
- "Tirar" is decided per player, not for the whole list: removing an away player never leaves fewer present. The roadmap says "greyed with two present players left"; the scope says "when it would leave fewer", and it wins. sit-out-engine was told, so its guard matches.
- "Tirar" at two present gets a reason too. It has none today.

## Steps

1. **`src/screens/gameMenu.ts`**: `players` becomes one row per player: `{ id, name, away, canRemove, awayBlocked }`. `awayBlocked` is `"podium" | "cutIn" | "shop" | "twoLeft" | "card"` or undefined. The card case reads `view.pendingCards` and `view.lastPlaceCards`, by player. Every player in `lastPlaceCards` counts until Continuar, also when the card already went into their hand: it is still a shown card ([getting-cards.md](../scope/getting-cards.md), Last place). The top-level `canRemove` goes. New `onAway(player)` and `onBack(player)` dispatch `playerAway` and `playerBack`. The shop reason is one line, so sit-out-getting can delete it.
2. **`src/components/GameMenu/GameMenu.tsx` and `variants.ts`**: the control, the away look and the reasons, as design answers. The remove question reads the row's own `canRemove`. After a mouse click the focus goes back to the panel, as for Pausar, so Space doesn't flip it again.
3. **`src/i18n/pt-BR/sit-out-menu.ts`**: the new words. "O jogo acabou" and "Não durante as compras" reuse their keys.
4. **`GameMenu.stories.tsx`**: a present and an away player (each click sends the right action with the right player), greyed with each of the five reasons, two present among more (present rows can't be removed, the away one can), eight players with some away, and a long name that is on turn.
5. **Same story file, from real game states**: stories that build a state with `src/fixtures/`, pass it through `hostView` and `gameMenuProps`, and check which buttons are enabled. One per row of the table, one for a last-place card shown but already in the hand, and one for the order of the reasons. They are stories because `pnpm test:run` doesn't cover `src/screens`.

## Files

The roadmap's list. Both screens spread `gameMenuProps`, so their moment files don't change.

## Not included

- The engine, the shop rules (sit-out-getting) and how seats and pickers look (sit-out-look).
- The labels on Desfazer (sit-out-types).

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test:run`, side by side, and `pnpm test:stories src/components/GameMenu src/screens/admin/moments/menu.stories.tsx src/screens/single/moments/menu.stories.tsx`: the two screen files draw this menu with eight players and with two.
- `code-reviewer`, `product-manager` and `design-reviewer`, in parallel.
