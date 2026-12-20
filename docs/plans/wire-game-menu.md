# Plan: wire-game-menu

## Goal

In both setups the host opens "Partida" mid-game and can remove or add a player, pause, switch between one screen and notebook plus TV, and end the game. On the single screen they can also see the word. The clock stays stopped while the menu is open.

## Scope

- [screens.md](../scope/screens.md): Seeing the word, Mode switch, Key hints, Disabled not hidden, Admin keyboard, Corrections.
- [rules.md](../scope/rules.md), Turns.
- Owner decisions 7, 15, 27, 28, 52, 90, 97, 127, 132 and 133. Decision 97 replaces "O tempo está parado" only for a manual pause, so the menu keeps the text its frame draws.
- Design: `single-screen` ("Menu Partida aberto"), `host-panel` (menu open), `lobby-split-warning`.

## Files owned

From the roadmap: `S/single/moments/menu.tsx`, `S/admin/moments/menu.tsx` (new), `S/admin/AdminScreen.tsx` (`onOpenMenu`), `C/GameMenu/`, `S/admin/moments/cardDetails.tsx`. With them come both `menu.stories.tsx` and `src/i18n/pt-BR/wire-game-menu.ts`.

**The roadmap must also grant:**

- `src/screens/gameMenu.ts` (new): the props both menus share.
- `S/admin/AdminScreen.tsx` beyond `onOpenMenu`: `relative` on the `columns` slot, and `noop` goes.
- `C/GameMenu/` beyond the chip: steps 1, 3 and 4.
- `C/CardDetails/CardDetails.tsx`: one prop on `CardDetailsClose`, which draws the chip.
- `S/lobby/LobbyScreen.tsx`: export `SplitWarning`, with two optional props.
- `S/single/moments/fallbacks.stories.tsx` (its four `Menu*` stories move out) and `src/i18n/pt-BR/single-fallbacks.ts` (`switchLater` goes). `wire-podium` and `wire-shop` edit both files too, in separate hunks.

## Not included

- Engine changes: every action exists and is tested.
- New keys.
- Closing the TV window after a switch to one screen.

## Steps

Each step is a commit that builds and leaves every pause with a way out.

### 1. `GameMenu`

Only additions, so the single screen's fallback still compiles.

- `showEsc` (default true) draws the chip on Fechar.
- `canPeek` (default true) greys out "Ver a palavra".
- `onEndGame` becomes optional: without it, Encerrar is disabled.
- `addBlocked` gains `"podium"`, with the note "O jogo acabou".
- **Focus:** the dialog root gets `tabIndex={-1}` and takes the focus on mount, instead of `autoFocus` on Fechar. Space and Enter then press nothing, and Tab reaches Fechar first. This is the same on the single screen, where Esc still closes, because it is bound on the window.
- The panel scrolls when its box is shorter than its content, and is never wider than it.

Check: the `Components/GameMenu` stories. `SpaceUnderMenu` (admin) and the single screen's `MenuOpen` stories need no change; the latter blur the focus first, which still works.

### 2. Admin

- `gameMenu.ts` exports `gameMenuProps(view, dispatch)`: the players, `addBlocked` (moved from `menu.tsx`), `canRemove`, the name check and the dispatches. At the podium the engine refuses `playerLeaves` and `endGame`, so `canRemove` is false and `onEndGame` is missing.
- `AdminScreen`: `onOpenMenu` sends `setPause { reason: "menu", paused: true }`.
- `menu.tsx`: the drawer is `absolute inset-y-0 right-0 z-30`, with no scrim. Its container is `columns`, so it starts under the header however many rows that wraps to, and ends at the page's right edge. `showEsc` is false and there is no `onPeek`. Switching to one screen has no warning, because that screen hides the word.
- `CardDetailsClose` gains `showEsc` (default true) for the chip and `aria-keyshortcuts`. The moment passes `!covered`.

Check: play the stories below, and the admin's `MenuHeld`, `LockedByMenu`, `UnderMenu` and `SpaceUnderMenu`.

### 3. Single screen

- `menu.tsx` follows its frame: a `bg-iron-975/55` scrim over the stage, the drawer, and `HostControls` with "O tempo está parado" (only when a timer exists) and Fechar with Esc.
- `HostControls` always draws ≡, and so does the frame. Neither shows it closing the menu, and today it is inert there. It sends the same "open" as everywhere else, which changes nothing.
- "Ver a palavra" sends `setPause { reason: "peek", paused: true }` and leaves `menu` set.
- **Covered means `pauseReasons.includes("peek")`, not the roadmap's `isCovered(view)`**, which also counts `menu`: the menu would always be inert. `cardDetails.tsx` makes the same exception.
- The switch opens `SplitWarning`, a sibling of the menu's layer. While it or the peek is open, the menu is `inert` and binds no Esc.
- `SplitWarning` gains `startLabel` and `tvOpen` (from `useTvConnected`). The lobby passes neither and doesn't change.
- Confirming sends only `setScreenMode { mode: "split" }`.
- `switchBlocked`, its story and `switchLater` are deleted here, with their last use, and `onSwitchMode` becomes required.

Check: in `pnpm dev`, every item works mid-turn and at a round end.

### 4. Pausar/Continuar, once design answers

`GameMenu` gains `paused` and `onTogglePause`, with the `ui-host-controls` texts. `gameMenuProps` passes `togglePause` from `S/single/turnState.ts`. The button is disabled at the podium, where nothing is left to pause.

Check: all four commands.

## Tests

No engine change, so no new engine tests.

## Stories

- `Components/GameMenu`:
  - `AdminNoPeek`, without the chip.
  - `PeekOff`.
  - `AtPodium`: Tirar, Adicionar and Encerrar are off, with "O jogo acabou".
  - `Paused` (step 4).
  - `OpensOnDialog`: Space and Enter call nothing, and Tab reaches Fechar.
- `Screens/Single/Menu` (the four moved, plus):
  - `Menu`: both Fechar buttons and Esc close it.
  - `RemovesCurrentPlayer`: mid-turn, Tirar on the "Joga agora" row and its confirm send `playerLeaves` with that player's id, once.
  - `OpensPeek`.
  - `UnderPeek`: one Esc clears `peek` only.
  - `PeekOff`: round end, shop and podium.
  - `SwitchWarning`: Esc and Voltar send nothing, and confirming sends `setScreenMode` once.
  - `SwitchWarningTvOpen`.
- `Screens/Admin/Menu`:
  - `MidTurn`: no chip, Esc and Space send nothing, and the switch sends `single`.
  - `TwoPlayers`: Tirar is off.
  - `RoundEnd`: adding works, and the next-round button is off (decision 132).
  - `OverCardDetails`: no chip on "Fechar na TV".
  - `PausedAfterMiss` (step 4): Continuar clears `manual`.
  - `EightPlayers480x600`: the header wraps, the drawer starts below it, and every menu button can be scrolled to. `expectPage` doesn't fit here, since the drawer covers the page on purpose.

## Risks

- Tirar's and Encerrar's confirm buttons still take the focus, so Space presses them once the host has opened the question. Undo takes both back.
- Removing a player can end the round while the menu is open. The animation plays above the single screen's drawer, as today.
- A half-typed guess is lost on a mode switch.

## Decisions

From the owner (2026-12-20):

- Closing the peek goes back to the menu, with the clock stopped.
- "Ver a palavra" is enabled only while a word is in play, and greyed out at the round end, in the shop and at the podium.
- One Pausar/Continuar button in the menu, on both screens. It is the only way to resume a manual pause that an undo carried into the choice after a miss or a Cut In judgement.

Settled by scope:

- The split warning always shows (screens.md, decision 28). With the TV open it drops "Abrir TV" and the closed-TV sentence.
- The menu stays open after a switch, with the clock stopped.

## Waiting for design

- The Pausar/Continuar button: its place and look. Blocks step 4.
- The wording: "Trocar assim mesmo" to confirm the switch, "Aqui aparece a palavra" with the TV open, and "O jogo acabou" at the podium.
- The split warning with the TV open.
- The admin drawer in short and narrow windows. Assumed: it scrolls.
- What ≡ does while the menu is open. Assumed: nothing.
