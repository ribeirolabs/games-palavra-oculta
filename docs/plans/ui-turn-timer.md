# Plan: ui-turn-timer

## Goal

At the bottom of the current player's panel, a gold bar shrinks as the turn runs out. In the last 15 seconds it turns red and a round red countdown appears below it, down to 0. While the game is paused the bar turns grey, and so does the countdown, with a pause sign.

## Scope

- [technical.md](../scope/technical.md) (Timer on the TV): "a gold bar at the bottom of the current player's panel shrinks as time runs out. For the last 15 seconds it turns red and a round countdown appears below it. While paused, both turn grey with a pause sign."
- [rules.md](../scope/rules.md) (Turns): at zero nothing happens by itself; the host passes the turn.
- Design `tv-round` and `single-screen` (the bar running, grey while paused, and red at zero with the "0" disc under the panel).
- `config.timerWarningSeconds` (15) in `src/engine/config.ts`.

## Files owned

From the roadmap: `src/components/TurnTimer/`. The task creates:

- `src/components/TurnTimer/TurnTimer.tsx`
- `src/components/TurnTimer/variants.ts`
- `src/components/TurnTimer/TurnTimer.stories.tsx`
- `src/i18n/pt-BR/ui-turn-timer.ts`

## Not included

- **No clock.** The component gets `now` from its caller and never reads `Date.now()` itself, so a story shows any moment. Who re-renders the screen every fraction of a second is a screen concern (Risks).
- **No panel.** Placing the bar at the panel's bottom edge is `ui-player-panel`.
- **No admin timer.** The host's 92 px round timer is `ui-countdown-ring` at `size="xs"`.
- **No action at zero.** The bar just shows 0.

## Props

```ts
interface TurnTimerProps {
  timer: PublicTimer;
  now: number;
}
```

- Time left: `timeLeft(timer, now)` from `src/engine/timer.ts` (a display formula over the timer, not a rule). Seconds shown: `Math.ceil(ms / 1000)`.
- Paused: `timer.endsAt === null` (the engine nulls it for every pause reason that stops this timer).
- Warning: seconds shown `<= config.timerWarningSeconds`.

## Steps

### 1. The bar

`variants.ts` exports `bar = tv({ slots: { track, fill }, variants: { tone: { gold, red, grey } } })` with the design values:

- Track: `relative h-4 w-full bg-ink shadow-timer-track`.
- Fill: `h-4 shadow-timer-bar`, width `${fraction * 100}%` as an inline style, `transition-[width] duration-300 ease-linear` so steps between renders look smooth.
- `gold`: `bg-linear-to-b from-gold-260 to-gold-510`. `red`: `from-wrong-375 to-wrong-585`. `grey`: `from-brass-425 to-iron-600`.

`TurnTimer.tsx` renders the track with `role="progressbar"`, `aria-label` "Tempo da vez", `aria-valuemin={0}`, `aria-valuemax` the duration in seconds and `aria-valuenow` the seconds left. Tone: grey when paused, red in the warning, gold otherwise.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. The countdown disc

Shown only in the warning (0 to 15 seconds left), paused or not. It hangs from the bar: `absolute left-1/2 -translate-x-1/2 -top-2.5 size-25 z-10`, as in `single-screen` (the disc's top is 10 px above the bar).

- Red: an `<svg viewBox="0 0 100 100">` with circles r 50 `fill-ink`, r 48.5 `fill-wrong-375`, r 45 `fill-ink`, r 43 `fill-wrong-660`, and `drop-shadow-glow-attack` on the svg. The seconds on top in `font-ui font-bold` 74/100 `text-cream-50`.
- Grey (paused): the same circles with `fill-brass-425` for the ring and `fill-iron-600` for the face, no glow, and a 30 px `bg-ink` disc at right −6, bottom −6 holding a pause sign (two 4×14 `bg-cream-300` bars).
- The disc is `role="timer"` with `aria-label` "{n} segundos restantes", plus "em pausa" when paused.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`TurnTimer.stories.tsx`, title `Components/TurnTimer`. Each story puts the timer at the bottom of a 440×214 box painted like the current panel (`bg-radial from-wood-715 to-wood-875`), with fixed `now = 0` and a 60-second timer, so the disc's overlap shows.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `Full`: 60 of 60 seconds, gold, full width.
- `Running`: 45 left (75 %), as in `tv-round`.
- `Warning`: 12 left, red bar and red disc "12".
- `LastSecond`: 0.4 s left, red disc "1".
- `Zero`: 0 left, empty red bar and disc "0", as in `single-screen`.
- `Paused`: 45 left with `endsAt: null`, grey bar, no disc.
- `PausedInWarning`: 8 left, paused: grey bar, grey disc "8" with the pause sign.
- `PausedAtZero`: 0 left, paused.
- `Pressure`: a 5-second timer with 3 left (red from the start, since 5 ≤ 15).
- `Live`: a story-only wrapper that advances `now` with `requestAnimationFrame` from a 20-second timer, to see the shrink and the switch to red.

## Visual checks

- `Running` and `Paused` next to the current panel in `docs/design/screens/tv-round.html` and the grey bar in `single-screen.html`.
- `Zero` next to the "Tempo no zero" board of `single-screen.html` (disc size, ring, glow, position).

## Risks and questions

- **Who ticks.** The screens (`screen-single`, `screen-tv`, `screen-admin`) pass `now` from `useNow()` in `src/hooks/useTicker.ts` (`app-ticker`), which re-renders four times a second. Without it the bar won't move.
- **Story `Live` uses the real clock.** Only in the story, never in the component (AGENTS.md: the engine is pure; components get everything through props).

## Decisions for the owner

- Assumed: while paused above 15 seconds, only the bar turns grey and there is no pause sign. Why: `single-screen` draws exactly that, and the countdown that technical.md greys "with a pause sign" only exists in the last 15 seconds. (confirmed by product-manager)
- Assumed: the paused countdown keeps its number and shows the pause sign as a small badge at its corner. Why: the number is what players need, and the badge reuses the banned-key sign's placement from `single-screen`. (confirmed by product-manager)
- Assumed: grey uses the paused bar's colors (`#a39a86`, `#6f6858`) for the disc too. Why: the design draws a grey bar but no grey disc. (confirmed by product-manager)
- Assumed: the disc shows whole seconds rounded up (0.4 s left shows 1). Why: a countdown that shows 0 while time is left looks finished. (confirmed by product-manager)
