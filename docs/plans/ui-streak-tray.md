# Plan: ui-streak-tray

## Goal

Players see how close the current player is to a free card: one diamond per step of the streak, gold for each correct letter in a row, and a small card waiting at the end. The admin sees a compact row of diamonds on every player. It shows up once `ui-player-panel` and the screens place it.

## Scope

- [getting-cards.md](../scope/getting-cards.md) (Earning cards, Streak): "The TV shows a tray with one diamond for each step and the card waiting at the end." The length is 3 by default, 3 to 5 in More options. With the shop on, streaks are off and "the streak counter is hidden on the TV".
- [rules.md](../scope/rules.md) (Streaks).
- Design `tv-round` and `single-screen` (the tray in the current player's panel, `aria-label="Sequência: 1 de 3 para ganhar uma carta"`), `host-panel` (the compact row, `aria-label="Sequência: 0 de 3"`).

## Files owned

From the roadmap: `src/components/StreakTray/`. The task creates:

- `src/components/StreakTray/StreakTray.tsx`
- `src/components/StreakTray/variants.ts`
- `src/components/StreakTray/StreakTray.stories.tsx`

It also needs `src/i18n/pt-BR/ui-streak-tray.ts` (its own translation file, per the roadmap's translations rule).

## Not included

- **No hiding rule.** With the shop on, `engine-public-view` sets `PublicPlayer.streak` to `null`, and the caller doesn't render the tray. The component always draws what it's given.
- **No earning animation.** The card leaving the tray is `anim-earn-card`.
- **No placement.** Which panel shows which size is `ui-player-panel` and the screens.

## Steps

Each step is one commit.

### 1. The component

```ts
export interface StreakTrayProps {
  /** Correct letters in a row: `PublicPlayer.streak`. */
  streak: number;
  /** `Settings.streakLength`, 3 to 5. */
  length: number;
  /** `tv` (default): the current player's tray. `compact`: the admin's row. */
  size?: "tv" | "compact";
}
```

- `filled = Math.min(streak, length)`, so a bad value never draws more diamonds than steps.
- One inline SVG diamond (`viewBox="0 0 40 40"`) in two looks, paths copied from `tv-round.html`:
  - **Filled:** five facets, `fill-gold-525`, `-gold-145`, `-gold-260`, `-gold-375`, `-gold-510`, and the center `fill-gold-215`.
  - **Empty:** `fill-brass-540` outline, `fill-ink` inside, `fill-wood-880` lower part.
- **`tv`:** `role="img"` with the long label. A well: `h-[66px] pl-[11px] pr-2 rounded-xl border border-ink bg-iron-910 shadow-well-brass flex items-center gap-[9px]`. Diamonds 34 px, `gap-[5px]`. Then the waiting card: `w-9 h-[50px] rounded-lg border-3 border-brass-540 bg-back-medallion-to ring-1 ring-ink`, with the design's 18×23 diamond (`viewBox="0 0 20 26"`, `fill-brass-540`).
- **`compact`:** `role="img"` with the short label, diamonds 16 px, `gap-[3px]`, no well and no card, as in `host-panel`.

`variants.ts` holds the `tv()` with slots `root`, `diamonds`, `diamond`, `card` and the `size` variant.

`src/i18n/pt-BR/ui-streak-tray.ts`: `{ label: "Sequência: {count} de {length} para ganhar uma carta", short: "Sequência: {count} de {length}" }`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stories

`src/components/StreakTray/StreakTray.stories.tsx`, title `Components/StreakTray`, on a panel-colored background (`texture-wood`, as the current player's panel in `tv-round`, and `texture-panel` for compact).

Check: `pnpm storybook`, compared with the tray in `tv-round.html` and the rows in `host-panel.html`. All four commands pass.

## Stories

- `ZeroOfThree`, `TwoOfThree`, `FourOfFive` (the roadmap's three), at `tv` size.
- `OneOfThree`: matches the design exactly.
- `Lengths`: empty trays of 3, 4 and 5 side by side, to show the well grows.
- `Compact`: 0 of 3, 1 of 3 and 4 of 5 at `compact` size.

AGENTS hard states: none apply to the tray itself. A long tray (length 5) is the widest case and is covered; how it fits beside the counters in the current player's panel is `ui-player-panel`'s check.

## Visual checks

- `OneOfThree` next to the design's tray: diamond facets, the well's brass bottom edge, the waiting card.
- `Compact` next to the `host-panel` rows.
- A screen reader (or the accessibility panel) reads "Sequência: 2 de 3 para ganhar uma carta".

## Risks and questions

- **Width at length 5.** The `tv` tray is about 270 px with five steps, against the design's 196 px at three. `ui-player-panel` lays the counters around it and checks the fit.

## Decisions for the owner

- Assumed: the waiting card at the end looks the same whatever the length and however close the streak is. Why: the design shows one dim card with a diamond and no other state, and the card's rarity is drawn only when earned (getting-cards.md: uncommon with a chance of rare). (confirmed by product-manager)
- Assumed: the admin's compact row has no waiting card and no well, on every player. Why: that is how `host-panel` draws it, where the row has to fit beside the counters. (confirmed by product-manager)
