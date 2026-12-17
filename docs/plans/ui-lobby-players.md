# Plan: ui-lobby-players

## Goal

The host sees the lobby's "Jogadores" column: the players in turn order, each with a drag handle, a number, an editable name and a remove button, a "5 de 8" count and an "Adicionar jogador" button that disappears at 8. A name that is blank or repeated is marked, so the host sees why the game can't start. Nobody sees it until `screen-lobby` wires it.

## Scope

- [screens.md](../scope/screens.md) (Screens: Lobby, Lobby layout): 2 to 8 players, "the players in turn order on the left"; "A name can't be blank, and no two players can share one (spaces and upper or lower case don't count)."
- Owner's answer, already in `src/engine/actions/lobby.ts`: `addPlayer` refuses a blank or repeated name, `renamePlayer` keeps the name as typed (the input dispatches on every key), and `canStartGame` checks every name with `nameIsFree`.
- Design `lobby`: the "Jogadores" panel in the top board, "Primeira vez, sem jogadores" (0 de 8) and "Com 8 jogadores" (8 de 8, no add button).
- Roadmap: no avatars. The design's "Trocar avatar" button is dropped (scope wins).

## Files owned

From the roadmap: `src/components/LobbyPlayers/`. The task creates:

- `src/components/LobbyPlayers/LobbyPlayers.tsx`
- `src/components/LobbyPlayers/variants.ts`
- `src/components/LobbyPlayers/LobbyPlayers.stories.tsx`
- `src/i18n/pt-BR/ui-lobby-players.ts`

## Not included

- **No default names and no validation logic.** `screen-lobby` picks the new player's name ("Jogador 3", engine-lobby plan) and works out which names are invalid with `nameIsFree`. The component only draws what it is given.
- **No avatars** (see Scope).
- **No "Bia começa", Começar or "Adicione pelo menos 2 jogadores".** They sit in the start bar, which is `screen-lobby`'s.
- **No draft row for the first name.** The design's empty state shows an empty input with the placeholder "Nome do jogador". Since the engine refuses a blank name, adding always creates a named player instead (see Decisions).

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-lobby-players.ts`:
  - `title: "Jogadores"`, `count: "{n} de {max}"`
  - `add: "Adicionar jogador"`
  - `drag: "Arrastar {name}"`, `name: "Nome do jogador {n}"`, `remove: "Remover {name}"`
  - `blank: "Nome vazio"`, `taken: "Nome repetido"` (for the field's `title` and its screen-reader description)
- `src/components/LobbyPlayers/variants.ts`, theme tokens only:
  - `panel`: the same iron panel as the settings column (title in `font-title`, count in `iron-310`).
  - `row` with `dragging` (dimmed) and `dropTarget` (a brass line above the row).
  - `nameField` with `invalid` (an inset `wrong-375` ring instead of the brass one), in `font-title` as drawn.
  - `addButton`: the full-width iron button with the "+".
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`src/components/LobbyPlayers/LobbyPlayers.tsx`:

```ts
export interface LobbyPlayersProps {
  players: Pick<Player, "id" | "name">[];
  /** Ids whose name is blank or taken, from `nameIsFree`. */
  invalid: { player: PlayerId; reason: "blank" | "taken" }[];
  onAdd: () => void;
  onRemove: (player: PlayerId) => void;
  onMove: (player: PlayerId, toIndex: number) => void;
  onRename: (player: PlayerId, name: string) => void;
}
```

- Header: "Jogadores" and "{n} de 8", with 8 from `config.maxPlayers`.
- One row per player in the given order: the grip handle, the number (index + 1), the name input and the "×" button.
- **Name input:** uncontrolled, `defaultValue={name}` and `key={id}`, calling `onRename` on every change. Uncontrolled so a slow round trip through storage can't move the caret or drop a key while the host types. It gets `aria-invalid` and the reason as `title` and description when the id is in `invalid`.
- **Reorder by drag:** the row is `draggable` only while the pointer is down on its handle (native HTML drag and drop, no new dependency). Dragging over another row marks it as the drop target; dropping calls `onMove(id, thatIndex)`.
- **Reorder by keyboard:** the handle is a `<button>`. ArrowUp and ArrowDown on it call `onMove` with the index − 1 or + 1 (ignored at the ends), and the handle keeps focus at its new place.
- **Add:** the button calls `onAdd()` and is not rendered at `config.maxPlayers`. When the list grows, the new last input gets focus with its text selected, so the host types over the default name.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/LobbyPlayers/LobbyPlayers.stories.tsx`, title `Components/LobbyPlayers`, callbacks from `fn()`. A decorator gives the column width from `lobby.html` and a fixed height, so the empty and full lists show how they sit in the panel. A `Playground` story keeps the list in `useState`: `onAdd` appends "Jogador {n}", and the other callbacks update it.

Check: all four commands; `pnpm storybook` beside `docs/design/screens/lobby.html`.

## Stories

- **Empty:** 0 de 8, only the add button.
- **Two players:** the minimum to start.
- **Five players:** Bia, Leo, Nina, Davi, Rui (the design's top board).
- **Eight players:** 8 de 8, no add button, the list fits the panel's height.
- **Long names:** "Maria Eduarda Albuquerque", "João Pedro de Oliveira Santos" and a 40-character name, in a full list. The input scrolls its text and the row keeps its height.
- **Invalid names:** one blank name and "Bia" next to " bia ", both marked.
- **Playground:** stateful. Its `play` clicks Adicionar and expects focus in the new input with "Jogador 3" selected, types a name, focuses the first handle and presses ArrowDown, expecting the first player at number 2.

## Visual checks

- Against `lobby.html`: row height and gaps, the grip dots, the number, the dark name well with its brass edge, the "×", the add button and the count.
- The 8-player list fits the column as in the "Com 8 jogadores" board.
- The red ring is clearly different from the normal edge, with no layout shift.
- Dragging shows which row is moving and where it lands; keyboard focus is visible on the handle.

## Risks and questions

- **Native drag and drop** has a browser-drawn ghost image and doesn't work with touch. The host uses a notebook, so that is acceptable; the keyboard path is the fallback.
- **Uncontrolled inputs** don't follow a rename from elsewhere. Only this input renames players, and `key={id}` resets the field when a player is removed and another takes the row.
- **Panel style twice** with `ui-lobby-settings` (parallel tasks). A later cleanup can share it.
- **Fonts** merge in the same wave; widths are rechecked after `fonts`.

## Decisions for the owner

- Assumed: Adicionar jogador adds a player with a default name ("Jogador 3", picked by `screen-lobby`) and selects it so the host types over it; there is no empty draft row. Why: the engine refuses blank names on add (owner's answer), and the design's empty "Nome do jogador" row would need one. (confirmed by product-manager)
- Assumed: a blank or repeated name is shown only by a red ring on the field (with the reason in its tooltip); the start bar says why Começar is off. Why: the design has no error text in the list, and a message under each row would break the 8-player layout. (confirmed by product-manager)
- Assumed: no maximum name length. Why: the scope sets none; long names scroll inside the field here, and every component that shows names has a long-name story of its own. A cap (for example 16 characters) is one `maxLength` if the TV panels need it. (confirmed by product-manager)
- Assumed: players are reordered by dragging the handle or with the arrow keys on it. Why: the design shows a drag handle; arrows keep it usable without a mouse, with no new dependency. (confirmed by product-manager)
