# Plan: ui-round-info

## Goal

Under the word, one line tells the room what matters this round: the hint (the category), the round number, the target or the number of rounds, and what the word is worth right now. The values are big and the labels small, separated by small brass diamonds, as in `tv-round`. With hints off, the hint simply isn't there.

## Scope

- Design `tv-round` and `single-screen`: "Dica: Lugar ◆ Rodada 3 ◆ Meta: 50 pontos ◆ Palavra vale 8".
- [design/README](../design/README.md) (Look): "The numbers that matter, such as the score, are the biggest thing on screen. Positions and labels stay small."
- [rules.md](../scope/rules.md) (Words and hints: the category shows from the start, unless hints are off; Scoring: a word is worth double the hidden letters; Game end: rounds, points and endless).

## Files owned

From the roadmap: `src/components/RoundInfo/`. The task creates:

- `src/components/RoundInfo/RoundInfo.tsx`
- `src/components/RoundInfo/RoundInfo.stories.tsx`
- `src/i18n/pt-BR/ui-round-info.ts`

There is no `variants.ts`: the line has no variants, only its items.

## Not included

- **No scoring.** The component shows the `worth` prop. The screen passes `PublicView.wordValue` (added by `engine-card-play-meta`, filled by `engine-public-view`); nothing here counts letters.
- **No translating the category.** The caller passes the hint text.
- **No admin header.** The host's "Rodada 3 · Meta: 50 pontos" is `ui-admin-header`.

## Props

```ts
interface RoundInfoProps {
  /** Category text, or null when hints are off. */
  hint: string | null;
  round: number;
  gameEnd: GameEndMode;
  /** Points for guessing the word now: `PublicView.wordValue`. */
  worth: number;
}
```

## Steps

### 1. Component and text

`RoundInfo.tsx` builds a list of items, each a small label, a big value and an optional small suffix, and renders them in a centered flex row (`gap-7.5`), with a diamond between items (18 px `<svg>` path `M9 0l9 9-9 9-9-9z`, `fill-brass-470`, `aria-hidden`):

- Hint, only when `hint !== null`: "Dica:" + the hint, in `text-cream-300`.
- Round: "Rodada" + `round`, plus "de {rounds}" when `gameEnd.kind === "rounds"`, in `text-brass-305`.
- Target, only when `gameEnd.kind === "points"`: "Meta:" + `target` + "pontos", in `text-brass-305`.
- Worth: "Palavra vale" + `worth`, in `text-gold-260`.

All text is `font-ui font-bold`. Labels and suffixes are 28 px, values 44 px, on one baseline (`items-baseline`). The line is a `<p>` so a screen reader reads it as one sentence; the diamonds are hidden from it.

`src/i18n/pt-BR/ui-round-info.ts`: `hint: "Dica:"`, `round: "Rodada"`, `roundOf: "de {rounds}"`, `target: "Meta:"`, `points: "pontos"`, `worth: "Palavra vale"`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stories

`RoundInfo.stories.tsx`, title `Components/RoundInfo`, each in a 1720 px wide box like the `tv-round` info line.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `Points`: hint "Lugar", round 3, target 50, worth 8 (the `tv-round` line).
- `Rounds`: hint "Comida", round 3 of 10, worth 12.
- `Endless`: hint "Animal", round 14, worth 6.
- `HintOff`: points mode with `hint: null`; the line starts at "Rodada".
- `LongHint`: hint "Expressão brasileira", rounds mode, round 10 of 10, worth 22.
- `BigNumbers`: points mode, target 200, round 27, worth 40, to check the line still fits.

## Visual checks

- `Points` next to the info line of `docs/design/screens/tv-round.html`: colors, diamonds, spacing. Sizes differ on purpose (Decisions).
- `LongHint` and `BigNumbers` stay on one line in 1720 px.

## Risks and questions

- **Where `worth` comes from.** `PublicView.wordValue`, added by `engine-card-play-meta` and filled by `engine-public-view`. The stories pass plain numbers, so this task doesn't wait for either.
- **Category text.** `PublicView.category` is a category id; the screen turns it into text with `t("categories.<id>")`, which needs a cast because the id is a plain `string`.

## Decisions for the owner

- Assumed: labels 28 px and values 44 px, instead of the design's 36 px for everything. Why: the roadmap row and design/README ask for "the numbers largest and the labels small", and the HTML draws them all the same size. (confirmed by product-manager)
- Assumed: rounds mode shows "Rodada 3 de 10" and no target; endless shows only "Rodada 14". Why: `tv-round` only draws points mode, and the number of rounds is the target of rounds mode. (confirmed by product-manager)
- Assumed: the hint's value (the category) is big like the numbers. Why: it is the round's information, while "Dica:" is the label. (confirmed by product-manager)
