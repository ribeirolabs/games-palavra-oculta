# Plan: ui-podium

## Goal

The end-of-game screen on the 1920×1080 stage: "Fim de jogo", the winner's name in large gold ("Nina venceu!", or "Nina e Bia venceram!" on a tie), and every player on a pedestal as tall as their score, the winner in the middle in gold, then silver and bronze, each with their place number. The same canvas on every screen, with no buttons. Nobody sees it until `wire-podium` (wave 6) shows it.

## Scope

- [rules.md](../scope/rules.md), Game end: "The podium uses the same pedestals with each player's place and score, in gold, silver and bronze for the top three. Names sit above the pedestals." "Players who tie for first share the win."
- [screens.md](../scope/screens.md), Round end and podium: "the game ends with the podium, which offers play again and back to lobby."
- Design `tv-round-end`: the podium (middle) and "Pódio com empate no 1º lugar".
- [ui-pedestal](ui-pedestal.md): `Pedestal` with `size="podium"`, `medal` and `place`.

## Files owned

From the roadmap: `src/components/Podium/`. The task creates:

- `src/components/Podium/Podium.tsx`
- `src/components/Podium/variants.ts`
- `src/components/Podium/Podium.stories.tsx`

It also adds `src/i18n/pt-BR/ui-podium.ts` (the translations rule). It uses `Pedestal` without changing it.

## Not included

- **No buttons.** [screens.md](../scope/screens.md) gives the single screen one controls line below the view, and the admin puts controls in its center. Jogar de novo and Voltar ao lobby are `HostControls` entries (single screen) or admin controls that `wire-podium` adds and dispatches.
- **No animation:** `anim-podium` (rising pedestals, falling diamonds).
- **No own scaling.** It is a 1920×1080 canvas meant for `Stage`'s `overlay` slot, which zooms it to the screen.
- **No word.** The podium shows only scores (owner decision 3).

## Steps

### 1. Translations and variants

`src/i18n/pt-BR/ui-podium.ts`, with the `declare module` block as in `ui-pedestal.ts`:

- `gameOver`: "Fim de jogo"
- `winner`: "{name} venceu!"
- `winners`: "{names} venceram!"

`src/components/Podium/variants.ts`: one `tv()` with slots `root`, `rays`, `header`, `kicker`, `title`, `row`. Values from `tv-round-end.html`, through theme tokens:

- `root`: `relative h-[1080px] w-[1920px] overflow-hidden texture-stone`, flex column, pedestals at the bottom edge.
- `rays`: the `texture-rays` utility (its comment already names the podium), centered behind the winner.
- `kicker`: `font-ui` bold 38/43 px, in the token for the design's `#d8d1c0`.
- `title`: `font-title` bold 124/141 px, the gold gradient text (`bg-linear-to-b from-gold-145 via-gold-260 to-gold-510 bg-clip-text text-transparent`), at most two lines (`line-clamp-2 text-balance`).

Check: `pnpm typecheck && pnpm lint`.

### 2. The component

```ts
import type { PlayerId } from "../../engine/types";

export interface PodiumPlayer {
  id: PlayerId;
  name: string;
  score: number;
}

export interface PodiumProps {
  /** In turn order (`view.players`). */
  players: PodiumPlayer[];
}
```

- **Places:** each player's place is 1 plus the number of players with more points, so a tie shares the place and skips the next ones (52, 52, 33 → 1, 1, 3). Place 1 is the same list as `phase.winners` (`engine-end-game`: everyone with the top score).
- **Medal:** place 1 gold, 2 silver, 3 bronze, others none. A tie for first has no silver.
- **Title:** one player in place 1 → `winner`; more → `winners` with the names joined by `Intl.ListFormat("pt-BR", { type: "conjunction" })`, in turn order.
- **Order on the row:** the place-1 players in the middle, in turn order; then the others by place (ties in turn order), one to the left, the next to the right, and so on. For the design's sample this gives Leo, Bia, Nina, Rui, Davi.
- **Columns:** gold 380 px, silver and bronze 340 px, others 270 px, 14 px apart, as the design. The row zooms to `min(1, 1840 / natural width)`, so eight players (or an eight-way tie) fit without overflowing (the same approach as `WordBoard`).
- **Pedestals:** `size="podium"`, `topScore` = the highest score, `medal` and `place` as above.
- **Decor:** the design's scattered small diamonds, a fixed list of positions copied from the HTML, `aria-hidden`. `ponytail:` duplicated in `C/RoundEnd/` because the two tasks run in parallel; a later cleanup can share them.

Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/Podium/Podium.stories.tsx`, title `Components/Podium`, `layout: "fullscreen"`, each in a 1920×1080 box. Names and scores are story data.

Check: in `pnpm storybook`, `OneWinner` and `TieForFirst` side by side with `docs/design/screens/tv-round-end.html` in a browser. All four commands pass.

## Stories

- `OneWinner`: the design's sample: Nina 52, Bia 41, Rui 33, Leo 27, Davi 19.
- `TieForFirst`: Nina and Bia 52, Rui 33, Leo 27, Davi 19: two gold place-1 pedestals in the middle, Rui bronze place 3, "Nina e Bia venceram!".
- `TieForSecond`: two silver place-2 pedestals and no bronze.
- `TwoPlayers`: the smallest game.
- `AllZero`: the game ended early with every score 0: everyone gold, place 1, all named in the title.
- `EightPlayers`: eight players with one long name ("Maria Eduarda Albuquerque"), the row zoomed to fit.
- `EightWayTie`: eight players on the same score: the title wraps to two lines and the row still fits.

The AGENTS hard states that apply are eight players and long names. Full hand, cursed, blocked, out of the round and long phrases don't reach the podium.

## Visual checks

- `OneWinner` next to the design: title size, pedestal widths and heights, place numbers.
- In `EightPlayers` and `EightWayTie` nothing overflows the canvas.

## Risks and questions

- **Three-digit scores.** At 190 px a gold "105" is about 330 px wide in a 380 px column; it fits, but with many players the zoom makes it small. Points-mode targets are usually below 100.
- **Same rule in two places.** The places here and `winners` in the engine must agree on "the top score wins". Both are one line; if the engine ever breaks ties differently, this component must take the winners as a prop instead.

## Decisions for the owner

- Assumed: with a tie for first, the winners stand together in the middle and the others alternate left and right by place. Why: it matches the design's main podium exactly; the small tie board puts the lowest scores on the ends in a slightly different order, which looks like a hand-placed sketch.
- Assumed: the places skip after a tie (1, 1, 3), so a tie for first has no silver. Why: the design's tie board shows Rui third in bronze after two winners.
- Assumed: the podium shows the decor as static diamonds and rays, and `anim-podium` moves them. Why: the static design has them.
