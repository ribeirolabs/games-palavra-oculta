# Plan: ui-pedestal

## Goal

One player's pedestal, as tall as their score, with their name above it: plain grey at the end of a round, gold for the player who guessed the word (with the points they just won on a gold band), and gold, silver and bronze with the place number on the podium. `ui-round-end` and `ui-podium` line them up; nobody sees it before those tasks merge.

## Scope

- [rules.md](../scope/rules.md) (Game end): "The end of each round shows the revealed word and one pedestal per player, as tall as their score. The podium uses the same pedestals with each player's place and score, in gold, silver and bronze for the top three. Names sit above the pedestals." Players who tie for first share the win.
- Design `tv-round-end`: the round end (top), the podium (middle), and the small "Palavra completa", "Ninguém acertou" and "Pódio com empate no 1º lugar" boards.
- [design/README](../design/README.md): "The numbers that matter, such as the score, are the biggest thing on screen."

## Files owned

From the roadmap: `src/components/Pedestal/`. The task creates:

- `src/components/Pedestal/Pedestal.tsx`
- `src/components/Pedestal/variants.ts`
- `src/components/Pedestal/Pedestal.stories.tsx`

It also needs `src/i18n/pt-BR/ui-pedestal.ts` for the place label. The roadmap's translations rule gives every task that shows text its own `src/i18n/pt-BR/<task-id>.ts`, so this file is the task's.

## Not included

- **No row and no ordering.** Placing pedestals side by side, the 2-1-3 podium order, the rays, the falling diamonds, the title ("Nina venceu!") and the "Rodada 4 já vem" bar belong to `ui-round-end` and `ui-podium`.
- **No badge art.** The "Carta grátis" mark and the "Subiu 1" / "Desceu 1" arrows next to a name come in through the `badge` slot, drawn by `ui-round-end`.
- **No winner rule.** Who is gold, silver or bronze, and the place number, come from the caller (`engine-end-game`'s `winners`), so ties are the caller's choice: two pedestals with `medal="gold"` and `place={1}`.
- **No animation.** Rising pedestals are `anim-round-end` and `anim-podium`.

## Steps

Each step is one commit.

### 1. Variants and translation

`src/components/Pedestal/variants.ts` exports one `tv()` with slots `root`, `name`, `cap`, `body`, `gain`, `score` and `place`, and two variants:

- `size`: `round` (round end) or `podium`.
- `medal`: `gold`, `silver`, `bronze` or `none`.

Values from `tv-round-end.html`, all through theme tokens:

- **`none`:** cap `iron-550` → `iron-750`, body `iron-720` → `iron-885`. Name `cream-130` at round end, `cream-100` on the podium. Score `cream-130` with `text-shadow-engraved` at round end, `cream-100` with `text-shadow-drop-3` on the podium. Podium score 96 px, name 56 px.
- **`gold`:** cap `gold-260` → `rare-frame-to`, body `brass-645` → `price-text`. Name `gold-260`. Score as `none` at round end; on the podium `gold-260` with `text-shadow-drop-5-soft`, 190 px, name 100 px.
- **`silver`:** cap `iron-315` → `iron-595`, body `iron-595` → `iron-845`. Name and score `cream-100`, score shadow `text-shadow-drop-4`, 150 px, name 78 px.
- **`bronze`:** cap `rust-330` → `rust-605`, body `rust-535` → `rust-795`. As silver, with a 134 px score.

Shapes and sizes:

- Cap: 26 px tall at `round`, 34 px at `podium`, `rounded-[6px_6px_3px_3px]`, `shadow-podium-cap`, full width of the root. The body is 12 px narrower on each side (`mx-3`), `shadow-podium`.
- `round` size: name 54 px `font-title` weight 500, score 66 px `font-ui` bold.
- Gain band (round only, when `gain` is given): 76 px tall at the top of the body, `bg-linear-to-b from-gold-145 via-gold-375 via-55% to-gold-510`, `shadow-gold-bar`, text 64 px bold `wood-870` with `text-shadow-embossed`.
- Place number: `font-title` bold 60 px, at the bottom of the body (26 px up), in the medal's color at 60 % (`gold-260/60` for gold; the design's own value for the others).

`src/i18n/pt-BR/ui-pedestal.ts`: `{ place: "{place}º lugar" }`, with the `declare module` block as in `scaffold-app.ts`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. The component

```ts
export interface PedestalProps {
  name: string;
  score: number;
  /** The highest score on screen; sets the height. */
  topScore: number;
  size: "round" | "podium";
  medal?: "gold" | "silver" | "bronze"; // none when absent
  /** Podium only: the number at the bottom, with "1º lugar" as its label. */
  place?: number;
  /** Round only: points just won, on the gold band. */
  gain?: number;
  /** Shown right of the name, such as the free-card mark. */
  badge?: ReactNode;
}
```

- The root is `flex flex-col items-center justify-end w-full`: the caller sets the width (one column per player), so eight players fit.
- Name: one line, `truncate`, with `badge` beside it (`gap-3.5`).
- Body height in px: `min + (max - min) * score / topScore`, with `round` = 74 to 284 and `podium` = 0 to 606, and never shorter than its contents (`min-h-fit` on the body: band, score, place). `topScore` 0 gives every pedestal the minimum. This matches the design's heights within a few pixels at round end (25 → 284, 14 → 192, 6 → 124) and within about 15 % on the podium, where the design's heights are hand-placed.
- Score and gain are plain numbers (`+{gain}` is a number, not text to translate).

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`src/components/Pedestal/Pedestal.stories.tsx`, title `Components/Pedestal`. Rows render pedestals in fixed-width columns inside a box of the design's width, so heights compare with the design. Sample names are story data.

Check: `pnpm storybook`, side by side with `docs/design/screens/tv-round-end.html` in a browser. All four commands pass.

## Stories

- `Plain`: one `round` pedestal, no medal.
- `RoundGuesser`: `round`, `medal="gold"`, `gain={8}`, score 25.
- `RoundEnd`: the design's row: Nina 25 gold +8, Bia 14, Rui 12, Leo 9, Davi 6 (with a sample badge), in 252 px columns.
- `Podium`: Leo 27 (4), Bia 41 silver (2), Nina 52 gold (1), Rui 33 bronze (3), Davi 19 (5), in the design's order.
- `PodiumTie`: Nina and Bia both 52, both gold, both place 1.
- `Places`: gold, silver, bronze and plain side by side at `podium` size.
- `ZeroScores`: every score 0, every pedestal at the minimum height.
- `EightPlayers`: eight `round` pedestals in a 1720 px row (215 px columns), with one long name.
- `LongName`: "Maria Eduarda Albuquerque" at both sizes, cut with an ellipsis.

The AGENTS hard states that apply are eight players and long names. Full hand, cursed, blocked, out of the round and long phrases don't reach a pedestal.

## Visual checks

- `RoundEnd` and `Podium` next to the design: cap and body colors, name and score sizes, the gold band.
- The gold band's "+8" reads dark on gold, and the score reads under it.
- In `EightPlayers` no name overflows its column.

## Risks and questions

- **Heights are a formula, not the design's numbers.** The podium's design heights don't follow one line (27 points is 264 px, 19 is 214 px). The plan keeps one proportional rule so a tall score is always a tall pedestal. If the owner wants the design's exact look, the podium task can pass its own heights later.
- **Column width is the caller's.** With eight players at 1920 px, a round-end column is about 215 px, narrower than the design's 252 px. The 54 px names cut long names short.

## Decisions for the owner

- Assumed: at round end, only the player who guessed the word gets the gold cap and the "+N" band; everyone else is plain, and a round won by completing letters or by nobody has no gold pedestal. Why: the design's main round end has exactly that, and its "Palavra completa" and "Ninguém acertou" boards are all plain. (confirmed by product-manager)
- Assumed: height grows linearly with the score, from a minimum (74 px at round end, the contents' height on the podium) up to the tallest at the highest score. Why: rules.md says "as tall as their score", and the design's round-end heights fit this line; its podium heights are approximate. (confirmed by product-manager)
- Assumed: long names are cut with an ellipsis instead of shrinking. Why: the lobby has no name length limit, and a smaller name would make one player look less important. (confirmed by product-manager)
