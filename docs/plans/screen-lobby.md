# Plan: screen-lobby

## Goal

After Jogar, the host sees the real lobby: the players on the left and the settings on the right, with More options at the bottom of the settings. Adding a player gives them a free default name ("Jogador 3") to type over, the bar at the bottom says who starts, and Começar starts the game once 2 to 8 players have valid names.

## Scope

- [screens.md](../scope/screens.md), Screens: Lobby, Lobby layout, More options.
- Design `lobby`: the main board, "Primeira vez, sem jogadores", "Com 8 jogadores, em uma tela", and the two More options boards.
- [AGENTS.md](../../AGENTS.md): the screen gets `state` and `dispatch` from `App.tsx`; components get everything through props.
- Owner decisions 10 (no name length limit) and 14 (accents clash).

## Files owned

From the roadmap: `src/screens/lobby/LobbyScreen.tsx`. Under the tests-and-stories and translations rules, also `src/screens/lobby/LobbyScreen.stories.tsx` and `src/i18n/pt-BR/screen-lobby.ts`.

## Not included

- **No component changes.** `LobbyPlayers`, `LobbySettings` and `LobbyMoreOptions` are used as they are.
- **No name rules.** Blank and taken names come from `nameIsFree` and `nameKey` (`src/engine/names.ts`); the engine refuses a bad add and `canStartGame` refuses a bad start.
- **No keyboard shortcut for Começar.** The name inputs take Enter; the design shows no chip.
- **No back-to-startup button.** The design has none.
- **No block on the TV.** In split mode with the TV off, Começar warns first, then starts anyway if the host confirms (see Decisions).

## Steps

### 1. Translations and the two columns

- `src/i18n/pt-BR/screen-lobby.ts` (with the `declare module` block): `defaultName: "Jogador {n}"`, `starts: "{name} começa"`, `needPlayers: "Adicione pelo menos {n} jogadores"`, `start: "Começar"`.
- `LobbyScreen.tsx`, keeping `LobbyScreenProps`:
  - A 1440×900 frame (the design board) zoomed to fit the window, with the stone texture. The fit is the same `ResizeObserver` + CSS `zoom` as `Stage` (`ponytail:` third copy after `Stage` and `Startup`; a shared hook is a later cleanup).
  - `LobbyPlayers` at `left 60, top 40, 500×700` (lobby.html), with `players={state.players}`, `invalid` (below), `onRemove → removePlayer`, `onMove → movePlayer`, `onRename → renamePlayer`. `onAdd` is step 2.
  - `invalid`: every player for whom `nameIsFree(state.players, p.name, p.id)` is false, with `reason: nameKey(p.name) === "" ? "blank" : "taken"`.
  - `LobbySettings` at `left 584, right 60, top 40, height 700`, with `settings`, `tvConnected={useTvConnected()}`, `onChange → updateSettings`, `onOpenTv={openTvWindow}` (`src/tv/presence.ts`), and `<LobbyMoreOptions settings onChange />` as its `children`.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, after Jogar, both columns show; renaming, removing, dragging, every setting and More options change the record (a second tab follows).

### 2. Default names and the start bar

- `onAdd`: dispatch `addPlayer` with `t("screen-lobby.defaultName", { n })`, where `n` starts at `players.length + 1` and goes up until `nameIsFree(players, name)`, so removing "Jogador 2" and adding again never clashes.
- The bar under the panels (`left 60, right 60`, bottom of the frame, values from lobby.html):
  - Left: `starts` with the first player's trimmed name when there are at least 2 players and that name isn't blank; otherwise empty. `createGame` starts round 1 with the first player (`nextStarter` in `startRound.ts`).
  - Right: with fewer than `config.minPlayers`, `needPlayers` in gold, as "Primeira vez, sem jogadores".
  - Começar, the gold button, `disabled={!canStartGame(state)}`, dispatches `createGame`. Invalid names leave it disabled; the red marks in the column already say why.
  - In split mode with `tvConnected` false, Começar opens the split warning instead (local `useState`). This is the same warning as a switch to split mid-game (screens.md, Mode switch; owner decision 28). It is a dialog drawn with `PeekWord`'s warning look (`peekWord` from `C/PeekWord/variants.ts`, used as it is) and has three buttons. "Abrir TV" calls `openTvWindow`, "Começar assim mesmo" (Enter) dispatches `createGame`, and "Voltar" (Esc) closes it. Its text goes in `screen-lobby.ts` as `splitTitle: "Só o host olha o notebook"`, `splitBody: "Aqui aparece a palavra. A TV ainda não está aberta"`, `openTv: "Abrir TV"`, `startAnyway: "Começar assim mesmo"` and `back: "Voltar"`. `wire-game-menu` reuses these keys and this look for its mid-game warning.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`: an empty lobby shows "Adicione pelo menos 2 jogadores" and a disabled Começar; two adds give "Jogador 1" and "Jogador 2", focused and selected; "Jogador 1 começa"; a repeated name disables Começar; Começar with "Uma tela" opens the single screen. With "Notebook e TV" and no TV tab, the warning shows first, and "Começar assim mesmo" opens the admin panel. With the TV tab open, Começar goes straight to the admin panel.

### 3. Stories

`LobbyScreen.stories.tsx`, title `Screens/Lobby`, `layout: "fullscreen"`, `dispatch: fn()`. States from `makeState({ phase: { kind: "lobby" }, round: null, turn: null, roundNumber: 0, settings: defaultSettings, players })` (`src/fixtures/index.ts`, `defaultSettings` from `A/lobby.ts`).

A `Live` story keeps the state in `useState` and reduces each action with `reduce(state, { ...action, now: Date.now(), seed: Math.random() })`; once the phase leaves the lobby it shows the phase kind and the players' hands as text, so the start can be checked.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/lobby.html`.

## Stories

- `Empty`: no players: "0 de 8", "Adicione pelo menos 2 jogadores", Começar disabled ("Primeira vez, sem jogadores").
- `FivePlayers`: Bia, Leo, Nina, Davi, Rui; "Bia começa" (the main board).
- `OnePlayer`: still "Adicione pelo menos 2 jogadores".
- `InvalidNames`: one blank name and "Ana Lu" next to "aná lu": both marked, Começar disabled.
- `EightPlayers`: eight players with "Maria Eduarda Albuquerque", single screen: no add button, no TV row.
- `ShopOn`: the shop on, More options opened by a `play` (prices).
- `SplitTvOff`: in split mode, a `play` presses Começar and the warning shows. Voltar closes it, and "Começar assim mesmo" dispatches `createGame`.
- `Live`: start empty, pick "Uma tela", add three players, rename one, press Começar: the phase is `turn` and each hand has 2 cards.

## Risks and questions

- **Default names typed over.** `LobbyPlayers` selects the new input, so typing replaces "Jogador 3". If the host leaves it, the game uses "Jogador 3".
- **Renames dispatch on every key.** `renamePlayer` keeps one trailing space while typing and `buildGame` trims it (engine-lobby-names). The inputs are uncontrolled (`defaultValue`), so the cleaned record doesn't fight the caret.
- **Zoomed inputs.** The frame is zoomed like the stage; text inputs and the drag handle work under CSS `zoom` in current browsers. Check drag-and-drop in Chrome and Safari.

## Decisions for the owner

- Assumed: a new player is named "Jogador {n}", the first free number. Why: the engine refuses blank names (owner's answer in ui-lobby-players). "Jogador" is the masculine generic; "Pessoa {n}" is the neutral option.
- Chosen (review): in split mode with the TV off, Começar shows the split warning, the same one as a switch to split mid-game. The host can open the TV, start anyway or go back. Why: the notebook will show the word, and the TV window still has to be opened (screens.md, Mode switch).
- Assumed: with invalid names Começar is just disabled, with no extra line in the bar. Why: the design has no text for it, and the column already marks the names.
