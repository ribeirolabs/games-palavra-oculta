# Plan: anim-turn-change

This task builds on `anim-mark-exit`'s code and starts once that task has merged.

## Goal

When the turn passes, the wooden plate with the gold bar slides from the old player's panel to the new one, under every name and card. Meanwhile the panels resize, their looks cross-fade and the footer's hand changes. At a new round, or when the current player leaves, the plate falls from above. The admin's list slides its wood the same way, faster.

## Scope

- The design answer `inbox/dev/anim-turn-change.md`. It is the spec: read all of it.
- `docs/design/animations/index.html`, groups "Troca de vez" (`VZ`, `vira`, `vz_*`) and "Marcas" (`mk_vez`).
- `docs/plans/anim-mark-exit.md`, for the marks and the pattern of decorating the view. `anim-idle`'s values are in `src/theme/idle.css`.
- [Roadmap `anim-turn-change`](roadmap/later.md). Timings are exported constants (owner decision 101).

**Settled by the smallest choice** (coordinator and reviewers, 2026-12-21), where the spec is silent:

- When nobody had the turn, the admin's wood appears in place.
- `CutInTabs` follow the panels' widths.
- The countdown appears on landing as it appears today.
- The bar's change to gold is a colour transition over the slide.
- Block and Pressure leave as the plate lands, counted from the slide's real start: 0.55 s after a slide starts, and 0.4 s after a fall starts. That way a held fall still shows them.
- When the same player gets a new timer, the bar refills once the scene shows its result, not under the scene's copy.
- An undo out of a round end that comes back into the same round moves the plate from the player who held it. If nobody held it, the plate appears in place.

## Files owned

New: `src/animations/turn-slide.timing.ts`, `turn-slide.timing.test.ts` and `turn-slide.stories.tsx`.

Changed:

- `src/animations/{index.tsx,mark-exit.timing.ts,mark-exit.timing.test.ts,anim-played-card.tsx}`
- `src/components/{idle.ts,idle.stories.tsx,marks.ts}`, `src/fixtures/idle.ts` and `src/theme/idle.css`
- `src/components/PlayerPanel/{PlayerPanel.tsx,variants.ts,PlayerPanel.stories.tsx}`
- `src/components/StageView/StageView.tsx`
- `src/components/TurnTimer/{TurnTimer.tsx,variants.ts,TurnTimer.stories.tsx}`
- `src/components/StageFooter/{StageFooter.tsx,StageFooter.stories.tsx}`
- `src/components/CutInTab/{CutInTab.tsx,CutInTab.stories.tsx}`
- `src/screens/tv/{TvScreen.tsx,moments/cutIn.tsx}`
- `src/screens/single/{SingleScreen.tsx,moments/cutIn.tsx}`
- `src/screens/admin/{AdminScreen.tsx,AdminScreen.stories.tsx}`

## Not included

- The `turn-change` sound. `src/sounds/` has no file for it yet. Whoever wires it starts it at `slide.start`.
- The shop's buyers, which have their own scenes.

## Steps

### 1. When the plate moves, the marks and idle

`turn-slide.timing.ts` exports:

- `SLIDE`, with all of `VZ` plus 0.3 s for the admin and 0.3 s for the refill;
- the `TurnSlide` type (see State);
- `landsAt(slide)`;
- `nextSlide(slide, before, view, now, reduced)`;
- `release(slide, view, idle, now)`.

`nextSlide` follows these rules, in order:

1. It returns null under reduced motion, when `view.turn` is null (a round ending mid-slide included), or when `before.phase` is the podium (Play again).
2. When `view.roundNumber` is greater than `before.roundNumber`, it returns a fall onto the starter, held.
3. Otherwise the old player is `activePlayer(before)`. When there is none, it returns null, so the plate appears in place.
4. When the old player has left `view.players`, it returns a fall onto the next player, held.
5. When the old player is the new one, it returns `slide` unchanged, unless the turn timer's id rose. In that case it is a refill, with `from` equal to `to`.
6. Otherwise it is a slide.

For a slide or a refill, `start` is `now` plus the result's show time: `showsAt`, with the card-lost rule of `delayOf`. With no show time it is null (held). `bar` and `seconds` come from `before.turnTimer` at `now`. `chained` is set when `slide` hadn't landed.

`release` starts a held slide at `now` once `idle` is the view's own `events` list and `view.lastPlaceCards` is null. Otherwise it returns the slide unchanged.

In `mark-exit.timing.ts`, `nextLeaving` takes `view.slide`:

- When the slide moves the plate, a mark lost at its turn change gets `start = landsAt(slide)`.
- While the slide is held, the entry is held too, with `withSlide: true`. It gets its start once the slide gets one, and it isn't dropped when `view.turn` is set.
- A refill keeps today's rule, with `wait = SLIDE.go`. The admin's delay is still 0.

`marks.ts` passes the slide along.

In `idle.ts`, `useTurnSlide(view, idle)` replaces `useGrowOnTurn` and works the way `useMarkExits` does:

- It calls `nextSlide` while rendering, and calls `release` on each render and each `idle` change.
- It returns the view with `slide` on it until the dip ends.
- It returns `sliding` from the slide's creation until `landsAt`, never for a refill.

`Animations` and `AnimationQueue` take an optional `onIdle(events)`. A layout effect calls it whenever nothing is left to play.

`TvStage` and `SingleScreen` use `useMarkExits(useTurnSlide(useHeldRoundEnd(...), idle), true)`. That way every moment gets the slide through `MomentProps`, and `<main>` gets `data-sliding`.

In `idle.css`, `--idle-row` and `--idle-hand` settle under `[data-sliding]` and grow back in 0.8 s; `--idle-word` doesn't. `.idle-shake` stops under it. `--idle-turn` goes.

**Check:** the unit tests, the `Components/Idle` stories and `src/animations/mark-exit.stories.tsx`.

### 2. The bar and the countdown

`TurnTimer` takes an optional `slide`:

- On a slide, the fill goes from `slide.bar` to its own width over `go`, with the slide's ease.
- On a slide, a red fill fades into the gold one over that time.
- On a slide, the old countdown, drawn from `slide.seconds`, shrinks away in 0.12 s from `start`.
- On a slide, a new turn in the warning shows its countdown as today, at landing.
- On a refill, the fill glides to its width in 0.3 s from `start`.

`StagePlayers` passes the slide.

**Check:** the `TurnTimer` stories.

### 3. The plate

At rest, nothing changes. Each panel keeps its wood, light, timer and shake, and a row with no plate (`CutInTabs`, the scenes' copies) looks as today.

`PlayerRow` takes the ids, the current one, the slide and an optional plate. While a slide that moves the plate is on, the following happens:

- `StagePlayers` passes the plate: the wood, the shadow, the light and the `TurnTimer`.
- The plate is drawn after the panels.
- Each panel draws its stone in a 188 px layer, last in its root, under the plate, with its content raised above.
- The current panel drops its own wood, light, timer and shake.
- The header stays the root's first child, for `panelScore`.

The motion:

- The plate, 440 × 214, moves to its new place in `go` and dips on landing with the new player's content.
- Each child's width goes from its old one to its new one in `go`.
- A fall starts from all small panels with the plate 250 px up. It comes straight down while the row recentres.
- The look swaps at `start`.

The animations work like this:

- They use `startTime = start` and `fill: "backwards"`, so a remounted row picks up mid-slide and nothing is left behind for the `settled` checks.
- While held, they are created paused at time 0.
- On a chained slide, the effect's cleanup reads the widths and the plate's position before it cancels, and the new slide starts from those.

`CutInTabs` (both `cutIn.tsx` moments) pass `view.slide` to their `PlayerRow`, so the slots follow.

`anim-played-card`'s wipe raises the struck panel above the plate.

**Check:** the stories below, and the `src/animations` stories that read panels: letter, played card and mark exit.

### 4. The looks cross-fade

During a slide, the old and new panels each append a copy of their previous look after their real content. The copy is `aria-hidden` and `inert`. The real look and the copy fade with the spec's times, on the same timeline, and paused while held. The copy goes at landing.

**Check:** `Passa` at 10% speed against `vz_passa`.

### 5. The footer's hands

`StageFooter` takes the slide and the old hand. The screens get the old hand from `slide.from`.

- The old cards drop 290 px and the new ones rise into the same wells, with the spec's times and staggers, paused while held.
- The empty places stay.
- A fall raises only the new hand, from 0.2 s.
- A chained slide swaps the hand at once.

### 6. The admin's wood

The list draws one wood with a gold left edge under the rows' content, and the current row drops its own. The wood takes the current row's box and moves to the new one in 0.3 s, `io`. It appears in place when nobody had the turn, and under reduced motion. The rows and the controls change at once.

**Check:** all four checks, then `pnpm test:stories` with every story file listed below.

## State

There is no engine change. The type is in `turn-slide.timing.ts`:

`TurnSlide = { from: PlayerId | null; to: PlayerId; start: number | null; bar: number | null; seconds: number | null; chained: boolean }`

- `from`: null for a fall, and `to` for a refill.
- `start`: document-timeline ms, or null while held.

`LeavingMark` gets an optional `withSlide`. The screens draw `PublicView & { slide?: TurnSlide }`.

## Tests

In `turn-slide.timing.test.ts` (starting state, then result):

- Ana misses a letter and the turn goes to Bia: a slide from Ana to Bia in 1.2 s.
- The same miss loses her waiting Double: it starts in 1.2 s + `DROP`.
- A wrong guess ends a Double: it starts in `endedSeconds`.
- A pass, or a timeout then a pass: Ana to Bia, held.
- A pass while Bia is blocked: one slide from Ana to Cris.
- An undo back to Ana: Bia to Ana, held, and `bar` is Bia's fill.
- An undo out of the round end, same round, back to the player who held the plate: unchanged.
- The same, back to another player: a slide from the player who held it.
- The same, out of the shop with nobody holding it: null.
- An undo into the round end: null.
- The round ends mid-slide: null.
- The turn comes back to Ana with a higher timer id, after a miss: a refill in 1.2 s. With the same id: unchanged.
- A new round after the round end or the shop (a higher `roundNumber`): a held fall onto the starter.
- The current player leaves: a fall onto the next player. Another player leaves: unchanged.
- Play again from the podium, or reduced motion: null.
- Bia to Cris before the first slide lands: `chained` is true. After it lands, `chained` is false.
- The old timer at 40%: `bar` is 0.4. With 3 s left in the warning: `seconds` is 3. Above the warning: `seconds` is null.
- `release` with the view's own idle events: it starts at `now`.
- `release` with another view's idle events: still held.
- `release` while `lastPlaceCards` is set: still held.

In `mark-exit.timing.test.ts`:

- A pass with a skipped Block: it leaves at `landsAt`, 0.55 s after the slide's start.
- A new round held by the last-place cards: the Block is held with the slide. Once the slide starts at t, the Block starts at t + 0.4 s, and it isn't dropped meanwhile.
- The turn comes back to the same player: Pressure at the show time + 0.55 s.
- Every other value that held `wait` moves from 0.25 to 0.55.

## Stories

- `Animations/TurnSlide`, on the real screens:
  - `Passa`, `Longe` and `Desfaz` (the bar goes back, and the marks are there from the start).
  - `Rodada` and `AfterLastPlaceCards` (the fall waits until Continuar closes them and the scene ends).
  - `UndoOutOfRoundEnd`.
  - `WrongLetter` (from 1.2 s) and `WrongLetterWithDouble`.
  - `BlockSkip`, `Chained` and `SameAgain` (the bar refills at 1.2 s, nothing moves).
  - `PlayerLeaves`, `PlayAgain`, `Paused`, `PressureWarning` and `EightPlayers`.
  - `MarksLand` (`mk_vez`), `RoundEndsMidSlide` and `ReducedMotion`.
  - `PassaSingle`, which changes moment mid-slide.
- `Components/TurnTimer`: `Glide`, `Refill`, `WarningOut`, `WarningIn` and `PausedGlide`.
- `Components/PlayerPanel`: the existing stories are unchanged. Add `PlateMidSlide`, `HeldSlide` and `Fall`.
- `Components/StageFooter`: `HandSwap`, `HandHeld`, `HandFall` and `HandChained`.
- `Components/CutInTab`: `FollowsSlide`.
- `Components/Idle`: `TurnPasses`, `TurnPassesSingle`, `WarningTurnPasses`, `RoundEndsAndStarts` (it grows 0.4 s after the fall starts) and `ReducedMotion`.
- `Screens/Admin`: `WoodSlides`, `WoodAppears`, `WoodChained` and `WoodReducedMotion`.

## Risks and questions

- Moments get a new `drawn` object when a slide comes or goes, as with the marks. None compares views by identity.
- Pressure's time cap also raises the timer's id, so the current player's bar glides to the shorter time in 0.3 s. That is harmless, and it is the same refill.
- Open questions: none.
