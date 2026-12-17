# Plan: ui-game-menu

## Goal

The host opens "Partida", a side panel with the rare actions: see the word (single screen only), the players with Tirar, add a player, switch screen mode and end the game. Removing a player and ending the game ask once more before they happen, and adding a player is off, with the reason, when it isn't allowed. Nobody sees it until `wire-game-menu` (wave 7) and the `single-fallbacks` menu use it.

## Scope

- [screens.md](../scope/screens.md):
  - Admin layout: "Rare actions, such as removing a player or ending the game, are in a separate menu."
  - Seeing the word: "it is in the game menu, behind a warning screen".
  - Corrections: a player who leaves is removed from the game; a player joins "at the end of a round, but not during the shopping round"; names follow the lobby rules (not blank, not repeated).
  - Mode switch: "the host can change between single screen and split during a game."
- [rules.md](../scope/rules.md) (Game end): "The host can end any game early. Ending it always shows the podium."
- Design `single-screen` "Menu Partida aberto" (with "Ver a palavra") and `host-panel` "Começo da vez, com Fura-fila e o menu Partida aberto" (without it).

## Files owned

From the roadmap: `src/components/GameMenu/`. The task creates:

- `src/components/GameMenu/GameMenu.tsx`
- `src/components/GameMenu/variants.ts`
- `src/components/GameMenu/GameMenu.stories.tsx`
- `src/i18n/pt-BR/ui-game-menu.ts`

## Not included

- **No dispatch and no pause.** `wire-game-menu` dispatches `playerLeaves`, `playerJoins`, `setScreenMode`, `endGame` and `setPause { reason: "menu" }`, and opens the peek.
- **No Esc handling.** The "Esc" chip is a label; the moment registers the key with `useShortcuts`.
- **No warning before switching to split** (G33, blocks `wire-game-menu`). The switch is one button here; a warning can be added when G33 is answered.
- **What happens when a targeted or current player leaves** (G13) is `engine-player-leaves`'. The menu only offers Tirar.
- **No placement or backdrop.** The component is the panel; the moment places it on the right and keeps the bottom control line ("O tempo está parado … Fechar") from `ui-host-controls`.

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-game-menu.ts`:
  - `title: "Partida"`, `close: "Fechar"`, `keyEsc: "Esc"`
  - `peek: "Ver a palavra"`
  - `players: "Jogadores"`, `current: "Joga agora"`, `remove: "Tirar"`, `removeAsk: "Tirar {name} do jogo?"`, `back: "Voltar"`
  - `add: "Adicionar jogador"`, `addConfirm: "Adicionar"`, `namePlaceholder: "Nome do jogador"`, `nameTaken: "Já tem alguém com esse nome"`
  - `addNote: "Entra na próxima rodada"`, `addMidRound: "Só no fim da rodada"`, `addShop: "Não durante as compras"`, `addFull: "Já são {max} jogadores"`
  - `toSplit: "Jogar com notebook e TV"`, `toSingle: "Jogar em uma tela só"`
  - `end: "Encerrar jogo e ver o pódio"`, `endAsk: "Encerrar o jogo agora?"`, `endConfirm: "Encerrar"`
- `src/components/GameMenu/variants.ts`, theme tokens only: the panel (dark iron, left edge shadow `shadow-drawer`), the header, the section label, the player row with its small "Tirar" button, the `menuButton` with `tone` `plain` or `danger` (the red "Encerrar") and `disabled`, the small note text.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`src/components/GameMenu/GameMenu.tsx`:

```ts
export interface GameMenuProps {
  players: Pick<Player, "id" | "name">[];
  currentPlayer: PlayerId | null;
  /** False when removing one more would leave fewer than 2 players. */
  canRemove: boolean;
  /** Why adding is off; undefined when it is allowed. */
  addBlocked?: "midRound" | "shop" | "full";
  /** `nameIsFree` from the engine, bound to the current players. */
  isNameFree: (name: string) => boolean;
  screenMode: ScreenMode;
  /** Single screen only. Without it there is no "Ver a palavra". */
  onPeek?: () => void;
  onRemove: (player: PlayerId) => void;
  onAddPlayer: (name: string) => void;
  onSwitchMode: () => void;
  onEndGame: () => void;
  onClose: () => void;
}
```

From top to bottom, as in the design:

1. Header: "Partida" and "Fechar [Esc]" (`onClose`).
2. "Ver a palavra" with the eye icon, only when `onPeek` is given.
3. "Jogadores": one row per player, the current one with "Joga agora", each with "Tirar" (disabled when `canRemove` is false). Clicking Tirar turns that row into "Tirar Nina do jogo?" with "Tirar" (red) and "Voltar"; only the confirm calls `onRemove`.
4. "Adicionar jogador". Allowed: a click opens a name field with "Adicionar" and "Voltar"; Enter or "Adicionar" calls `onAddPlayer(name.trim())` and closes the field. "Adicionar" is disabled while `isNameFree(name)` is false, and a non-blank taken name shows "Já tem alguém com esse nome". The note under the button is "Entra na próxima rodada". Blocked: the button is disabled and the note gives the reason.
5. The mode switch: "Jogar com notebook e TV" in single mode, "Jogar em uma tela só" in split (`onSwitchMode`).
6. At the bottom, "Encerrar jogo e ver o pódio" in red. A click asks "Encerrar o jogo agora?" with "Encerrar" and "Voltar"; only the confirm calls `onEndGame`.

Which confirm or field is open is local state (one at a time); it isn't game state and resets when the menu closes. The panel is `role="dialog"` with `aria-labelledby` on its title; focus moves to the first button when it mounts.

Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/GameMenu/GameMenu.stories.tsx`, title `Components/GameMenu`, callbacks from `fn()`, `isNameFree` built from `nameIsFree` in `src/engine/actions/lobby.ts` over the story's players. A decorator shows the panel at the right edge of a 1440×900 stone frame, at the width in `single-screen.html`.

Check: all four commands; `pnpm storybook` beside `single-screen.html` and `host-panel.html`.

## Stories

- **Single screen, round end:** five players, Nina current, "Ver a palavra", adding allowed with "Entra na próxima rodada", "Jogar com notebook e TV".
- **Admin (no peek):** split mode, no "Ver a palavra", "Jogar em uma tela só" (the `host-panel` board).
- **Adding off mid-round:** disabled with "Só no fim da rodada".
- **Adding off in the shop:** disabled with "Não durante as compras".
- **Eight players:** the list fits, adding off with "Já são 8 jogadores".
- **Two players:** every Tirar disabled.
- **Long names:** three long names, one current: the name truncates and "Joga agora" and "Tirar" stay visible.
- **Removing a player:** `play` clicks Leo's Tirar, expects "Tirar Leo do jogo?", clicks Voltar (no call), then confirms and expects `onRemove("p2")` once.
- **Adding a player:** `play` opens the field, types " bia " and expects "Adicionar" disabled with the taken message, then types "Ana" and presses Enter, expecting `onAddPlayer("Ana")`.
- **Ending the game:** `play` clicks Encerrar, expects the question, confirms and expects `onEndGame` once.

## Visual checks

- Against the menu in `single-screen.html` and `host-panel.html`: width, header, the eye button, section label, row height and the small "Tirar" buttons, the add button and its note, the mode button and the red end button at the bottom.
- The confirm rows keep the row height, so nothing below jumps.
- The 8-player list fits a 900 px tall notebook screen without scrolling.

## Risks and questions

- **G13 and G33** block `wire-game-menu`, not this task. If G33 asks for a warning, the switch gets a confirm like the others: a small change here.
- **`canRemove` and `addBlocked` are worked out by the caller** from the view and `config` (min and max players, phase). Getting them wrong shows a wrong button, so `wire-game-menu` tests each case from sample states.
- **Fonts** merge in the same wave; widths are rechecked after `fonts`.

## Decisions for the owner

- Assumed: Tirar and Encerrar ask once more before acting ("Tirar Nina do jogo?", "Encerrar o jogo agora?"). Why: both throw away game state (cards, scores, the rest of the game), and undo isn't decided yet (Q1). (confirmed by product-manager)
- Assumed: Tirar is off when only 2 players are left; the host ends the game instead. Why: the lobby needs 2 players to start, and a game of one has no turns to pass. (confirmed by product-manager)
- Assumed: mid-round and during the shop, "Adicionar jogador" is shown disabled with the reason, and "Entra na próxima rodada" shows only when adding is allowed (at the end of a round). Why: the scope allows joining only at the end of a round and not in the shop; the design's note, shown mid-turn, would promise something the engine refuses. (confirmed by product-manager)
- Assumed: the current player is marked "Joga agora" instead of the design's "Vez dela". Why: "Vez dela" assumes the player's gender, and "Joga agora" is the design's own label in the admin's player list. (confirmed by product-manager)
