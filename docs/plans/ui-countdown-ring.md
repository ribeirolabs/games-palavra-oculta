# Plan: ui-countdown-ring

## Goal

A round countdown with the seconds in the middle and a ring that empties as time runs out. Players see it big and center on the TV during the defense countdown, mid-size in the pause after a miss, small in the corner of the shop, and the host sees it as the 92 px timer in the admin panel. It is gold while there is time, red in the last seconds, and grey while paused.

## Scope

- Design `tv-attack` (416 px ring, red at 3 of 5, gold at 5 of 5), `single-screen` (250 px ring in the pause after a miss, 120 px in the shop), `tv-shop` (120 px, gold at 12 and 9 of 15, red at 4), `host-panel` (92 px rings, grey while paused).
- [cards.md](../scope/cards.md) (hidden defenses: the countdown screen; Second Chance), [getting-cards.md](../scope/getting-cards.md) (shop timer), [rules.md](../scope/rules.md) (Turns: every countdown pauses).
- `config.defenseCountdownSeconds`, `afterMissSeconds`, `shopSeconds` and `timerWarningSeconds` in `src/engine/config.ts` (callers' values; the component takes the timer's own duration).

## Files owned

From the roadmap: `src/components/CountdownRing/`. The task creates:

- `src/components/CountdownRing/CountdownRing.tsx`
- `src/components/CountdownRing/variants.ts`
- `src/components/CountdownRing/CountdownRing.stories.tsx`
- `src/i18n/pt-BR/ui-countdown-ring.ts`

## Not included

- **No clock.** `now` comes from the caller, as in `ui-turn-timer`.
- **No surrounding screen.** The attack's two sides, the after-miss card and the shop are `ui-attack-countdown`, `ui-after-miss-prompt` and `ui-shop`.
- **No "45 vez em pausa" line.** That paused-turn note under the attack screen belongs to `ui-attack-countdown`.

## Props

```ts
interface CountdownRingProps {
  timer: PublicTimer;
  now: number;
  /** lg 416 (defense), md 250 (after a miss), sm 120 (shop), xs 92 (admin). */
  size: "lg" | "md" | "sm" | "xs";
  /** Red at this many seconds or fewer. Default 4. */
  warnSeconds?: number;
  className?: string;
}
```

Time left is `timeLeft(timer, now)` from `src/engine/timer.ts`, the number is `Math.ceil(ms / 1000)`, the ring is `ms / timer.durationMs`, and paused is `timer.endsAt === null`. The admin's turn timer passes `warnSeconds={config.timerWarningSeconds}` so it turns red with the TV bar.

## Steps

### 1. Geometry and tones

`variants.ts`:

- A plain `geometry` object per size, from the design (svg units = px):
  - `lg`: viewBox ±208, outer disc r 208, ring r 182 width 28, face r 160, number `font-letter font-extrabold` 255 px `text-shadow-drop-5`.
  - `md`: ±125, outer 125, ring 99 width 28, face 77, number `font-letter font-extrabold` 147 px `text-shadow-drop-5`.
  - `sm`: ±60, outer 60, ring 50.5 width 11, face 42, number `font-ui font-bold` 56 px.
  - `xs`: ±49, outer 49 (the design's 3 px `ink` ring around 92 px), ring 42 width 8, face 38, number `font-ui font-bold` 40 px.
- `ring = tv({ slots: { outer, track, arc, face, number }, variants: { tone: { gold, red, grey }, size: { lg, md, sm, xs } } })`:
  - Outer `fill-ink`. Track `stroke-wood-810` (`xs`: `stroke-back-medallion-from`, the design's `#35332b`).
  - `gold`: arc `stroke-gold-260`, face `fill-wood-855`, number `text-cream-80`.
  - `red`: arc `stroke-wrong-375`, face `fill-rust-870`, number `text-white`.
  - `grey`: arc `stroke-iron-480`, face `fill-wood-855`, number `text-cream-300`.
  - `xs` face is `fill-iron-895` in every tone, and its number is `text-white`, as in `host-panel`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Component

`CountdownRing.tsx` renders one `<svg>` sized to the geometry, with `role="timer"` and `aria-label` "{n} segundos" (or "{n} segundos, em pausa") from `ui-countdown-ring.ts`:

- Outer circle, track circle, then the arc: `fill="none"`, a dash array of `fraction × C` then `C`, where `C = 2πr`, `transform="rotate(-90)"`, so it starts at the top and empties clockwise as in the design.
- Face circle, then the number in a centered `<div>` over the svg (`absolute inset-0 grid place-items-center`), so it uses the font tokens.
- Tone: grey when paused, red when seconds ≤ `warnSeconds`, gold otherwise. At 0 the arc has length 0 and only the track shows.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`CountdownRing.stories.tsx`, title `Components/CountdownRing`, with fixed `now = 0`.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `Five`: `lg`, 5 of 5 seconds, gold and full (Reverse just played, `tv-attack`).
- `Three`: `lg`, 3 of 5, red, ring at 60 % (`tv-attack`).
- `Zero`: `lg`, 0 of 5, red "0", empty ring.
- `Paused`: `lg`, 3 of 5 with `endsAt: null`, grey.
- `AfterMiss`: `md`, 4 of 5.
- `Shop`: `sm`, 12 of 15 gold and 4 of 15 red, side by side (`tv-shop`).
- `Admin`: `xs`, a 60-second turn timer at 45 (gold), at 12 with `warnSeconds={15}` (red) and at 45 paused (grey), as in `host-panel`.
- `Sizes`: all four sizes at 3 of 5 next to each other.
- `Live`: a story-only wrapper that runs a 5-second countdown with `requestAnimationFrame`.

## Visual checks

- `Three` and `Five` next to `docs/design/screens/tv-attack.html` (ring width, face color, number size and shadow).
- `Shop` next to `tv-shop.html`, `AfterMiss` next to the after-miss board of `single-screen.html`, `Admin` next to `host-panel.html`.

## Risks and questions

- **One design ring is gold at 4 seconds.** The TV's after-miss board in `single-screen` draws 4 of 5 in gold, while `host-panel` draws the same moment red and `tv-shop` draws 4 red. The rule here makes it red. See Decisions.
- **Who ticks.** Same as `ui-turn-timer`: the screens pass `now` from `useNow()` in `src/hooks/useTicker.ts` (`app-ticker`).

## Decisions for the owner

- Assumed: the ring turns red at 4 seconds or fewer (a `warnSeconds` prop, default 4), and the admin's turn timer passes 15. Why: every design ring fits that rule (5, 9 and 12 gold; 4 and 3 red) except one after-miss ring on the TV, and the turn timer turns red at 15 per technical.md. (confirmed by product-manager)
- Assumed: a paused ring is grey (`#7f8988`) and keeps its number, with no pause sign. Why: `host-panel` draws the paused turn timer that way; the pause sign in technical.md is for the TV turn timer. (confirmed by product-manager)
- Assumed: the admin's 92 px timer is this component at `size="xs"`, drawn with SVG instead of the design's `conic-gradient`. Why: it looks the same, and one drawing keeps every ring consistent. (confirmed by product-manager)
