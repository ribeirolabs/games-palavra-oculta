# Plan: ui-word

## Goal

The word shows as a fan of big tiles, as in `tv-round`. A hidden tile is a dark card back with a position tab and the question mark. A revealed tile is white, with its number and its accented letter. The prize position has a star, before and after it is revealed. Spaces and hyphens split a phrase into groups, and a long phrase shrinks to fit. The host panel gets a flat version that shows the hidden letters too, dashed, as in `host-panel`.

## Scope

- Design `tv-round`, `single-screen` (fanned tiles), `host-panel` (flat host tiles) and `animations/index.html` (the hidden prize tile, in the data block's `sb` entry and line 98).
- [rules.md](../scope/rules.md) (Words and hints): "Spaces and hyphens are shown from the start and don't count as letters". Turns: "The board shows the letter with its accent."
- [getting-cards.md](../scope/getting-cards.md) (Prize position): "One position per word is marked with a visible star."
- AGENTS.md: the TV never shows the hidden word.

## Files owned

From the roadmap: `src/components/WordBoard/`. The task creates:

- `src/components/WordBoard/WordBoard.tsx`
- `src/components/WordBoard/variants.ts`
- `src/components/WordBoard/WordBoard.stories.tsx`
- `src/i18n/pt-BR/ui-word.ts` (the roadmap's translation rule: a task that shows text adds its own file).

## Not included

- **No clicking a tile.** Choosing a position for X-Ray is `wire-card-position`, which can wrap the tiles or ask for an `onTile` prop in a small follow-up.
- **No guess input.** Typing the missing letters on the word is `ui-word-guess-input`.
- **No animation.** Tiles flipping and the star coming loose are `anim-letter`.
- **No computing the tiles.** The board gets `tiles` from `PublicView` (`mask()` in `engine-public-view`). It never sees the word on the TV.

## Props

```ts
type WordBoardProps = {
  /** From PublicView: a hidden letter is null; spaces and hyphens show. */
  tiles: (string | null)[];
  /** Index into tiles, or null. */
  prizePosition: number | null;
} & (
  | {
      look: "stage";
      /** Width the fan may take, in design px. Default 1720. */
      maxWidth?: number;
    }
  | {
      look: "host";
      /** HostView.word, to show hidden letters dashed. */
      word: string;
    }
);
```

The `look: "host"` branch is the only one that takes `word`, so a TV caller can't pass it by mistake.

## Steps

### 1. Stage tiles

`variants.ts` exports `tile = tv({ slots, variants: { state: { revealed, hidden, prize, hiddenPrize } } })` with the `tv-round` values, all from theme tokens:

- Frame: 278×336, `border-9 border-brass-420`, `outline-3 outline-ink`, `rounded-[30px]`, `shadow-tile`. Tiles overlap with `-ml-[136px]` after the first in a group, later tiles on top.
- Revealed: `bg-linear-to-b from-tile-50 from-60% to-tile-200`. Number `font-position` 46/52 `text-brass-550` at 20,12. Letter `font-letter font-extrabold` 132 px `text-iron-750` in a 126×132 box at 2,94. The side strip: right/top/bottom 12, width 108, `rounded-[14px]`, `from-tile-60 via-tile-180 via-45% to-tile-455`, holding the same letter in `font-title` 128/124 `text-tile-55` at bottom 6. Only the last tile of a group shows its strip, because the next tile covers it, so no logic is needed.
- Hidden: `from-iron-595 to-iron-845`, `overflow-hidden`. A 150×232 `rounded-full bg-iron-845` oval at 55,43 holding `QuestionMark` (from `C/CardArt`) in `text-iron-740`. The number sits in a tab at -2,-2, 76×74, `rounded-br-[30px] bg-brass-420`, `font-position` 46/70 `text-advantage-to` (the design's `#4a412d`).
- Prize, revealed: `from-prize-55 from-55% to-prize-235`, number `text-prize-515`, letter `text-prize-700`, strip `from-prize-85 via-prize-225 to-prize-480`, strip letter `text-prize-50`, and the star (the design's 10-point `<polygon>`, 46 px, `fill`/`stroke` `prize-480`, stroke 5, round joins) at left 18, bottom 16.
- Hidden prize: `from-prize-480 to-prize-775`, the oval in `#33263f` holding the star in `#a88bc4` instead of the question mark. Those two colors exist only in the animations reference, not in `colors.css`, so they are written once as arbitrary values in `variants.ts` with a comment (see Decisions).

`WordBoard.tsx` with `look: "stage"`:

- Splits `tiles` into groups at each `" "` or `"-"`. A group is a flex row of tiles. Groups sit in one row with a 70 px gap. A hyphen shows in its gap as a `font-letter` 96 px `text-brass-305` dash, a space shows nothing.
- Numbers count letter tiles only, 1 to N across the phrase, so "pão de queijo" is numbered 1 to 11. `prizePosition` stays an index into `tiles`.
- Letters display with `toLocaleUpperCase("pt-BR")`, so "ã" shows "Ã".
- Fits the width: the natural width is the sum over groups of 278 + 142 × (tiles in the group − 1), plus 70 per gap. `zoom = Math.min(1, maxWidth / natural)` goes on the row as an inline style (a computed value, so not a class).
- Each tile has an `aria-label` from `ui-word.ts`: "Posição 2, escondida", "Posição 1: A", "Posição premiada", "Era a posição premiada". The row is `role="group"` with the label "Palavra". No label ever holds a hidden letter.

Check: `pnpm typecheck && pnpm lint` pass, and a quick story shows the `tv-round` word.

### 2. Host tiles

`variants.ts` adds `hostTile = tv(...)` with the `host-panel` values: 104×112, `border-3 rounded-[11px]`, letter `font-letter font-extrabold` 56 px with `pt-4`, number `font-position` 18/22 `text-brass-610` at 7,3.

- On the table: `border-brass-420`, `from-tile-50 from-60% to-tile-200`, letter `text-iron-750`.
- Hidden (known to the host): `border-dashed border-brass-535`, `from-iron-685 to-iron-845`, letter `text-iron-200`. The letter comes from `word` at the same index.
- Prize: `from-prize-55 from-55% to-prize-235` and a 20 px star in `prize-480` at the top right. Hidden and prize: dashed border on the prize gradient.

`look: "host"` renders the same groups with `flex-wrap gap-3`, each group `whitespace-nowrap` so a word never breaks, and the hyphen as a small dash. Labels: "A, na mesa", "E, escondida" (the host may hear the word; this view is never on the TV).

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`WordBoard.stories.tsx`, title `Components/WordBoard`, with the stories below and the translations in `src/i18n/pt-BR/ui-word.ts`.

Check: `pnpm storybook`, compared with the design (Visual checks). All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

Sample words: "aeroporto" (9 tiles, star on 8), "pão de queijo" (12 positions, 11 letters), "guarda-chuva", "cada macaco no seu galho" (24 positions).

- `TvRound`: "aeroporto" with A, O, O, T, O shown and the star revealed on T, as in `tv-round`.
- `ShortWord`: "gato", nothing revealed, star hidden on position 3.
- `HiddenStar`: "aeroporto" with the star on a hidden tile.
- `FullyRevealed`: "aeroporto" all revealed, star on T.
- `Phrase`: "pão de queijo" with Ã and Q revealed, numbers 1 to 11.
- `Hyphen`: "guarda-chuva".
- `LongPhrase`: "cada macaco no seu galho" at the default width, shrunk to fit.
- `SmallStrip`: "aeroporto" with `maxWidth={730}`, as in the `tv-attack` strip.
- `Host`: `look="host"` for "aeroporto" with the hidden letters dashed, as in `host-panel`.
- `HostLongPhrase`: `look="host"` for "cada macaco no seu galho" in a 870 px box, wrapping between words.

## Visual checks

- `TvRound` next to `docs/design/screens/tv-round.html` at 1920 wide: tile sizes, overlap, tab, strip on the last tile, star.
- `Host` next to `host-panel.html`.
- `HiddenStar` next to the "Letra com estrela" scene in `animations/index.html`.
- `LongPhrase` fits 1720 px with no tile cut off.

## Risks and questions

- **The design has no phrase.** Spaces, hyphens and the shrinking are assumptions (Decisions). If the owner wants two lines for long phrases, only step 1's layout changes.
- **Fonts.** Until `fonts` merges, the fallbacks change letter widths; compare shapes, not text widths.
- **CSS `zoom`.** Supported by every current browser. Tiles scale with their shadows, as in the design.

## Decisions for the owner

- Assumed: a space is a 70 px gap with no tile, and a hyphen is a dash drawn in the gap. Why: no design shows a phrase, and rules.md only says both show from the start. (confirmed by product-manager)
- Assumed: position numbers count letters only (1 to 11 in "pão de queijo"). Why: rules.md says spaces and hyphens don't count as letters, and X-Ray asks for "the number of a hidden position". (confirmed by product-manager)
- Assumed: a long phrase stays on one line and shrinks to fit (CSS `zoom`). Why: the design scales tiles with `zoom` and the word area holds one row of tiles. (confirmed by product-manager)
- Assumed: the hidden prize tile uses `#33263f` and `#a88bc4` as one-off arbitrary values. Why: they come only from the animations reference, which the token coverage didn't scan; adding them to `colors.css` is a theme-tokens change this task doesn't own. (confirmed by product-manager)
- Assumed: the host look is part of this task. Why: `screen-admin` shows the word through `ui-word` and no other task draws the `host-panel` tiles. (confirmed by product-manager)
