# Plan: scaffold-app

## Goal

The host opening the app sees a placeholder startup screen, and a tab opened with `?view=tv` sees a placeholder TV screen. Behind that, every later UI task gets the contracts it builds on: the router, the screen and moment props, `t()`, the sample word list and the `useGame` shape.

## Scope

- [technical.md](../scope/technical.md): languages ("all interface text and card names live in translation files", "word lists are kept per language"), storage and sync (one record, `useLiveQuery`), automated tests ("only the game engine has them")
- [screens.md](../scope/screens.md): the setups table (single screen or split, TV read-only), startup screen, mode switch
- [Roadmap](roadmap.md), "File structure that keeps tasks apart": the rows Translations, Words, Screens and router, Moments, Admin shortcuts, Storage hook
- [AGENTS.md](../../AGENTS.md): "Components get everything through props. Only `App.tsx` reads the game, through `useGame()`, and passes the state and `dispatch` to the screen it shows."

## Files owned

From the roadmap:

- `src/App.tsx`, `src/main.tsx`
- `src/screens/startup/StartupScreen.tsx`, `src/screens/lobby/LobbyScreen.tsx`, `src/screens/single/SingleScreen.tsx`, `src/screens/admin/AdminScreen.tsx`, `src/screens/tv/TvScreen.tsx`
- `src/screens/moment.ts`, `src/screens/admin/shortcuts.ts`
- `src/i18n/index.ts`, `src/i18n/pt-BR/scaffold-app.ts`, `src/i18n/pt-BR/categories.ts`
- `src/words/index.ts`
- `src/storage/useGame.ts`

`src/main.tsx` needs no change: it already renders `App` and imports `index.css`.

## Not included

- No Dexie code. `useGame` returns no game until `storage-game-record` replaces it.
- No real screen: each of the five is a labelled placeholder. No moment loading inside the screens: each `screen-*` task adds `import.meta.glob(['./moments/*.tsx', '!./moments/*.stories.tsx'])` when it replaces its placeholder.
- No public or host view. Screens get the raw `GameState` and build their view with `engine-public-view` (wave 3) themselves.
- No real word list or category list (Q2, Q5): a sample of two categories, replaced by `words-pt-br`.
- No animations registry: that is `app-animations` (wave 3).
- No shortcut handling: `useAdminShortcuts` is a no-op until `wire-admin-shortcuts`.
- No language switcher: only `pt-BR` is loaded.
- No tests: only the engine has them.

## Steps

### 1. Storage placeholder and the screen contracts

- `src/storage/useGame.ts`:
  - `export type Dispatch = (action: ActionInput) => void`. The Dexie version returns a promise, which still fits.
  - `export function useGame(): { state: GameState | null | undefined; dispatch: Dispatch }`. `undefined` means still loading, `null` means no game record. The placeholder returns `{ state: null, dispatch: () => {} }`.
- `src/screens/moment.ts` (types only, see State): `Panel`, `MomentProps`, `Moment`.
- `src/screens/admin/shortcuts.ts`: `export const useAdminShortcuts: (view: HostView, dispatch: Dispatch) => void = () => {}`. Typing the const instead of the function keeps unused parameters out of the lint.
- Check: `pnpm typecheck && pnpm lint`.

### 2. Translations and the sample word list

- `src/i18n/index.ts`:
  - Loads `import.meta.glob(['./pt-BR/*.ts', '!./pt-BR/*.test.ts'], { eager: true, import: 'default' })` into one object keyed by file name (`'./pt-BR/i18n-cards.ts'` becomes `i18n-cards`).
  - `export function t(key: MessageKey, vars?: Record<string, string | number>): string`. It splits the key at the first `.` into file and key, returns the key itself when the text is missing, and replaces each `{name}` with `vars.name`.
- The format every translation file follows (the contract for `i18n-cards`, running in parallel, and every later file):

  ```ts
  const messages = { startup: "Palavra Oculta" };

  declare module "../../engine/types" {
    interface Messages {
      "scaffold-app": typeof messages;
    }
  }

  export default messages;
  ```

  The `Messages` property name equals the file name. A key may itself contain dots (`block.name`), since `t()` splits at the first one.

- `src/i18n/pt-BR/scaffold-app.ts`: the placeholder labels `startup` ("Palavra Oculta"), `lobby` ("Lobby"), `single` ("Tela única"), `admin` ("Painel do host"), `tv` ("TV"), and `play` ("Jogar").
- `src/i18n/pt-BR/categories.ts`: two sample categories, `animals` ("Animais") and `food` ("Comidas"). They are samples, not an answer to Q2.
- `src/words/index.ts`:
  - `export interface WordEntry { word: string; category: keyof Messages['categories'] }` and `export const words: WordEntry[]`.
  - About ten entries written as in Portuguese, lowercase with accents: at least one with ç, one with ã, one phrase with a space ("pão de queijo") and one with a hyphen ("beija-flor").
  - It imports only types, so the engine (`engine-start-round`) can import it without pulling in i18n code.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check`. The labels are seen in step 3.

### 3. Router and the five placeholders

- `src/App.tsx`:
  - Reads `isTv = new URLSearchParams(location.search).get('view') === 'tv'` once and calls `useGame()`.
  - Picks the screen in this order:
    1. `isTv`: `<TvScreen state={state ?? null} />`. The TV gets no `dispatch`, so it can't write the record.
    2. `state === undefined`: renders nothing while the record loads.
    3. `state === null`: `<StartupScreen dispatch={dispatch} />`.
    4. `state.phase.kind === 'lobby'`: `<LobbyScreen state={state} dispatch={dispatch} />`.
    5. `state.settings.screenMode === 'single'`: `<SingleScreen state={state} dispatch={dispatch} />`.
    6. Otherwise: `<AdminScreen state={state} dispatch={dispatch} />`.
  - No later task edits this file, so these props are the contract. A `screen-*` task that replaces a placeholder keeps its props, and `pnpm typecheck` catches a mismatch.
- The five placeholders. Each declares its props type in its own file, shows its `t('scaffold-app.<name>')` label in a `<main>`, and destructures only the props it uses (so the lint has no unused variable):
  - `StartupScreen({ dispatch })`: the label and a `t('scaffold-app.play')` button that dispatches `{ type: 'openLobby' }`. That does nothing until `storage-game-record`.
  - `LobbyScreen({ state })`, `SingleScreen({ state })`, `AdminScreen({ state })`: the label, with `data-phase={state.phase.kind}` on `<main>`.
  - `TvScreen({ state })`: the label, with `data-phase={state?.phase.kind ?? 'none'}`.
- Check: `pnpm dev` shows "Palavra Oculta" and Jogar, both through `t()`. `?view=tv` shows "TV". All four commands pass.

## State

No engine change, and no edit to `src/engine/types.ts`. The new app-side types:

- `Dispatch = (action: ActionInput) => void` (`src/storage/useGame.ts`).
- `useGame(): { state: GameState | null | undefined; dispatch: Dispatch }` (`src/storage/useGame.ts`). `storage-game-record` and `storage-undo` replace the file and must keep both exports.
- `src/screens/moment.ts`:
  - `Panel = 'cardPlay' | null`. Cartas sets `cardPlay` (screen-single), and `wire-card-play` reads it. Every other overlay in the roadmap is driven by the state (`cardDetails`, the `menu` and `peek` pause reasons), so it needs no panel.
  - `MomentProps<V extends PublicView = HostView>`:
    - `view: V`
    - `dispatch: Dispatch`. TvScreen passes a no-op.
    - `panel: Panel`, `setPanel: (panel: Panel) => void`
    - `onCardClick?: (owner: PlayerId, index: number) => void`. Single and admin pass one that dispatches `openCardDetails`. The TV passes none, so its cards aren't clickable.
  - `Moment<V extends PublicView = HostView> = (props: MomentProps<V>) => ReactNode`. Each `moments/*.tsx` default-exports one, which renders `null` when it shouldn't show. TV moments use `MomentProps<PublicView>`.
- `WordEntry` and `words` (`src/words/index.ts`).
- `t(key: MessageKey, vars?)` (`src/i18n/index.ts`).

## Stories

None. The five screens are placeholders that their `screen-*` tasks replace with stories.

## Risks and questions

1. **The translation file format is a contract with `i18n-cards`,** planned in parallel. Its file must default-export its object and augment `Messages` with the property `i18n-cards`, as in step 2.
2. **`Panel` has one value.** A later moment that needs another local panel needs a one-line type change in `moment.ts`, which is its own small task. `string | null` would avoid that but loses typo checks.
3. **Screens get `GameState`, not a view.** This keeps `App.tsx` free of `engine-public-view`, which doesn't exist yet. Each screen must build its view with `engine-public-view` and never pass raw state to a component. That matters most for TvScreen, since the raw state holds the word.
4. **`scaffold-app.ts` labels go stale.** Once all five screens are replaced, nothing uses them. It is harmless dead text, and a small cleanup task can remove it.
5. **Sample categories and words** use two of the categories proposed in `open-questions.md`. They are placeholders, not an answer to Q2 or Q5. `words-pt-br` replaces both files.
