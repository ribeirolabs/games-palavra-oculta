# Plan: ui-lobby-more-options

## Goal

At the bottom of the lobby's "Partida" panel, the host finds "Mais opções", closed by default. Opened, it shows the four shop prices when the shop is on, or the streak length (3 to 5) when it is off. Nobody sees it until `screen-lobby` puts it inside `LobbySettings`.

## Scope

- [screens.md](../scope/screens.md) (Lobby layout, More options): "More options opens in place, and shows the shop prices or the streak length depending on whether the shop is on." "closed by default … It holds the streak length and the shop prices."
- [getting-cards.md](../scope/getting-cards.md): a streak is 3 to 5 correct letters; the shop prices (defaults in `config.shopPrices`: defense 2, common 2, uncommon 4, rare 7).
- Owner's answer: there is no hidden-word row. All or Nothing always uses half (cards.md), so the design's "Tudo ou nada e Eliminar: escondido mais que Metade" row is dropped.
- Design `lobby`: "Mais opções, com a loja ligada" and "Mais opções, sem a loja".

## Files owned

From the roadmap: `src/components/LobbyMoreOptions/`. The task creates:

- `src/components/LobbyMoreOptions/LobbyMoreOptions.tsx`
- `src/components/LobbyMoreOptions/variants.ts`
- `src/components/LobbyMoreOptions/LobbyMoreOptions.stories.tsx`
- `src/i18n/pt-BR/ui-lobby-more-options.ts`

## Not included

- **No hidden-word row** (see Scope).
- **No panel.** The component is a section that `screen-lobby` passes to `LobbySettings` as `children`; the panel and its rule above are `ui-lobby-settings`'.
- **No dispatch.** `onChange` gets a `Partial<Settings>`; `screen-lobby` dispatches `updateSettings`.
- **No rule that rare costs more than uncommon.** Prices move freely within their bounds (see Decisions).

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-lobby-more-options.ts`:
  - `title: "Mais opções"`
  - `prices: "Preços da loja"`, `defense: "Defesa"`, `common: "Comum"`, `uncommon: "Incomum"`, `rare: "Rara"`, `priceLabel: "Preço: {option}"`
  - `streak: "Cartas por sequência: acertos seguidos"`
  - `decrease: "Diminuir"`, `increase: "Aumentar"`
- `src/components/LobbyMoreOptions/variants.ts`, theme tokens only: the summary line (gold `font-ui` bold title and the chevron), the row, and a compact `stepButton` with `disabled`, matching the smaller steppers of these two boards.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`src/components/LobbyMoreOptions/LobbyMoreOptions.tsx`:

```ts
export interface LobbyMoreOptionsProps {
  settings: Settings;
  onChange: (settings: Partial<Settings>) => void;
  /** Stories only; the lobby starts closed. */
  defaultOpen?: boolean;
}
```

- A native `<details>` with a `<summary>` ("Mais opções" and the chevron, turned with `group-open:rotate-180`). Native, so it is keyboard and screen-reader ready and needs no open state in the game record.
- **Shop on:** one row, "Preços da loja", with four small steppers labelled above (Defesa, Comum, Incomum, Rara), each 1 to 20. A change sends the whole `shopPrices` object with one value changed.
- **Shop off:** one row, the streak label and a stepper from 3 to 5. Bounds: 3 is written in the file with a comment pointing to getting-cards.md (`lobby.ts` keeps its 3 private, and `config.streakLength.default` is 3 only by coincidence); the top is `config.streakLength.max`.
- A small `Stepper` helper in the file: value, label, and a disabled "−" or "+" at the bounds.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/LobbyMoreOptions/LobbyMoreOptions.stories.tsx`, title `Components/LobbyMoreOptions`, `onChange` from `fn()`. A decorator draws a strip of the settings panel (width from `lobby.html`, `texture-panel`) with a brass rule on top, so the section looks as it will inside `LobbySettings`. A `Playground` story keeps `settings` in `useState` and has a plain shop checkbox outside the component, to show the content switching.

Check: all four commands; `pnpm storybook` beside `docs/design/screens/lobby.html`.

## Stories

- **Closed:** the default, only the summary.
- **Open, shop on:** the four prices at 2, 2, 4, 7.
- **Open, shop off:** streak length 3, "−" disabled.
- **Streak at 5:** "+" disabled.
- **Prices at the bounds:** defense at 1 ("−" disabled) and rare at 20 ("+" disabled).
- **Playground:** stateful. Its `play` opens the summary, clicks "+" on the streak twice and expects 5 with "+" disabled, then turns the shop on and expects the prices row.

## Visual checks

- Against the two "Mais opções" boards in `lobby.html`: summary colour and chevron, row text size, the small labels above the price steppers and their spacing.
- Closed, it is exactly the summary line, as in the top board.
- The four price steppers fit on one line in the settings column.

## Risks and questions

- **Stepper twice.** `ui-lobby-settings` has its own stepper; the two run in parallel and can't share a file. A later cleanup can merge them.
- **`<details>` and React.** `open` is passed only once, as `defaultOpen`. After that the browser owns it, so React never fights the user's click.
- **Fonts** merge in the same wave; widths are rechecked after `fonts`.

## Decisions for the owner

- Assumed: each shop price can be set from 1 to 20 points, in steps of 1. Why: the scope gives only the defaults (2, 2, 4, 7); 0 would make cards free, and 20 is well above the rare price. (confirmed by product-manager)
- Assumed: prices don't have to keep their order (rare can be set below uncommon). Why: the scope sets no such rule, and Q6 (are the prices right?) is for playtesting. (confirmed by product-manager)
- Assumed: the section is closed every time the lobby opens; its open state isn't saved. Why: the scope says "closed by default", and these values rarely change. (confirmed by product-manager)
