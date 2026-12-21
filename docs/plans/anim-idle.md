# Plan: anim-idle

## Goal

The stage is alive while nothing happens: the current player's panel shines and shakes as time runs out, the hand floats, and closed tiles and cards turn slowly in 3D. The TV and the single screen's stage get it.

## Scope

- Owner decision 206 and `anim-idle` in [later.md](roadmap/later.md).
- Design: `inbox/dev/anim-idle.md` and "Em repouso" in `docs/design/animations/index.html` (`IDLE`, `SHAKE`). Values not repeated here are there.

## Files owned

`C/`, `S/` and `AN/` are `src/components/`, `src/screens/` and `src/animations/`. With their stories and `variants.ts`:

- New: `src/theme/idle.css`, `C/idle.ts`, `C/idle.stories.tsx`, `src/fixtures/idle.ts`
- `src/index.css` (one import)
- `C/Card`, `C/WordBoard`, `C/StageFooter`, `C/PlayerPanel`, `C/StageView`
- `C/CardDetails`, `C/AttackCountdown`, `C/IncomingCard`, `C/LastPlaceCards`, `C/TargetPicker`, `C/StealPicker`, `C/AfterMissPrompt`, `C/XRayPick`
- `S/tv/TvScreen.tsx`, `S/single/SingleScreen.tsx` (one attribute and one hook call each)
- `AN/index.tsx` (one attribute), `AN/anim-earn-card.tsx`, `AN/anim-shop.tsx`, `AN/anim-cancel-play.tsx`
- Story filters: `AN/anim-attack-open`, `AN/anim-attack-redirect` and `AN/anim-cancel-play` stories, `src/fixtures/anim-double.ts`

**Merges after** engine-bet-events (`AN/index.tsx`) and anim-all-or-nothing (`src/fixtures/anim-double.ts`). It leaves that task's `motion.ts`, `anim-letter`, `anim-double`, `Before` and `Stage` alone.

## Not included

- A flight for card details, which open at once today.
- Motion in the shop's options, the pickers' lists, or the full-hand choice's three held cards.

## What moves

The panel, hand, tiles and small cards settle during a pause (any `view.pauseReasons`, 0.3 s), a scene, while a card is shown on its own (0.4 s), and when no turn is on (round end, shop, podium). All grow back in 0.8 s. Besides that:

- **Current panel, light:** also settles in the warning (0.6 s).
- **Current panel, shake:** each second from `config.timerWarningSeconds` to 1, doubled from `LAST_SECONDS` (3, beside the shake in `PlayerPanel`). A 5 s Pressure turn shakes from its start. Still at 0, in a pause and in a scene.
- **Stage hand:** only face-up rare cards glow. A waiting Double or bet never moves.
- **Closed tiles:** also settle during a word guess and a position pick. Open ones never move.
- **Other players' small cards:** also settle in the warning (0.6 s). An out player's never move.
- **Card shown on its own:** keeps turning while paused and with no turn on, and settles only for a scene (0.55 s). Covers one to three last-place cards, one to three defenses, Card Steal's own card, and the X-Ray and Banned Letter picks.
- **Never:** four or more last-place cards, the host panel, anything under reduced motion.

**No leak:** a face-down card's motion depends only on its place. The glow needs a face-up card, never a rare back.

## How it works

- **Only inner faces move.** `Card` and the stage tile get a `face` element inside their root, holding all they draw. Scenes move and measure the roots, so nothing they read shifts. The exceptions are the ringed wrappers in `XRayPick` and `AfterMissPrompt`, which turn whole: a cancelled pick and a banned letter's pick are measured mid-turn, up to 2 px off.
- **Amounts live on `:root`.** `--idle-row`, `--idle-hand`, `--idle-word` and `--idle-card` are registered numbers with initial value 0 and a CSS transition. Keyframes multiply by them. The first three are 1 only while the current panel's light exists, which needs a turn; `data-playing`, `data-paused`, `data-hurry`, `data-still` and `.idle-shown` settle them through `:root:has(…)`. `--idle-card` is 1 while `.idle-shown` exists with no scene. Add `@starting-style` only if a reload doesn't grow from rest without it.
- **Entering and leaving.** A scene's layer is on the same page, so its copies inherit the originals' amounts at every frame. Its start flattens both, and its end grows whatever landed from rest.
- **A turn that passes without a scene** (Passar a vez, a wrong guess) swaps the hand and panel at once. When the current player changes and no `[data-playing]` exists, `useGrowOnTurn` animates a fifth number, `--idle-turn`, on `:root` from 0 to 1 in 0.8 s. It multiplies the hand and row, and is 1 otherwise. Both screens call it, since each single-screen moment remounts the stage. It checks in a microtask, so scenes that end at once are gone, still before paint. Reduced motion skips it.
- **One clock.** `inStep`, a ref callback in `C/idle.ts`, sets `startTime = 0` on an element's idle loops as it mounts, before paint, so copies match their originals. The face is keyed by its loop, so it remounts when the loop changes.
- **Cost.** Loops animate only `transform` and `opacity`. One `@keyframes` has 20 linear steps with CSS `sin()` and `cos()`, at most 0.25° off design's circle. The coordinator's spike (headless Chrome, 40 cards) had 0 style updates and 0 paints in 2 s at rest, against 120 style updates with design's registered angles. On the real stage the loops add no layout and no paint, but some style work, accepted since rest holds 60 fps at 6× CPU slowdown: while a turn runs, the timer bar's width transition, already on `main`, draws every frame, and the 17 or so loops are restyled in each; and as each loop starts over, about 5 frames restyle them, because something on the page (React, it seems) listens for `animationiteration`. While the amounts change, for under a second, the whole page is restyled in each frame and the frame rate dips, which is accepted too: see Slow notebook.

## Steps

One commit each. Run AGENTS.md's checks after each one. "Stories" means those of every component the step changed, plus `src/screens/tv` and `src/screens/single`.

### 1. Faces, with nothing moving

- Add `face` to `Card` and to every state of the stage tile. The rare gradient moves into it; the card's root keeps its radius, disabled opacity and focus ring.
- **Check:** the whole `pnpm test:stories` passes as on `main`, and cards and tiles look the same.

### 2. The stage at rest

- `Card` takes `idle` (`float`, `mini` or `shown`) and `idleAt`, its delay in seconds. `HandSlots` and `PlayerPanel` (with the player's place from `StagePlayers`) pass them. `WordBoard` takes each tile's delay from `slot.index`, so opening a letter shifts no other tile.
- The 10 px are stage px: divide by the card's zoom for each number of places.
- The glow keeps the page's phase, without the card's delay.
- The light is a clipped element that moves by `translateX`. It is the panel's last child, after the timer, since `panelScore` finds the score by position. It stays under the disc.
- `data-playing` goes on `AnimationQueue`'s marker and the cancel scene, `data-paused` on both `main`s, and `data-still` on a stage board with a guess or a pick. Both screens call `useGrowOnTurn`: a `useLayoutEffect` that keeps the previous player in a ref and skips the first mount. `--idle-turn` is registered with initial value 1, and its animation has no fill.
- `anim-cancel-play` rewinds every animation on its board: skip `CSSAnimation`. The listed story helpers need the same filter, since `finish()` throws on an endless loop.
- **Check:** stories, then `Animations/*`. Record the real stage at rest: the loops add no layout and no paint, and it holds 60 fps at 6× CPU slowdown. The style work that the timer bar and `animationiteration` cause is accepted (see Cost).

### 3. The timer's shake

- `PlayerPanel` sets `data-hurry` to `odd`, `even` or, at 0, `over`, from the seconds the disc shows. Two identical keyframes alternate, so each new number restarts the shake.
- The panel gets `z-index: 1` while `data-hurry` is set. `over` keeps the row settled.
- While `[data-playing]` exists the shake is `animation: none`, so a scene measures the panel unshifted.
- **Check:** stories, then `Animations/*`.

### 4. Cards shown on their own

- Pass `idle="shown"` to the cards listed above. The perspective is the page's: 4.3 times the card's width.
- Scenes hold `--idle-card` at 0, so two of them drive it with `track` on their flying card:
  - `anim-earn-card`: up when a face-up card would face us, at the same time for a face-down one, and down from 3.15 s. With a full hand it waits for the choice.
  - `anim-shop`: up when it reaches the middle, down as it leaves for the hand.
- `anim-cancel-play`'s flying card turns too, with its ring, and flattens on the way.
- **Check:** the whole `pnpm test:stories`, then the two checks below.

**Slow notebook:** build, open eight players with a long phrase, and record 10 s at 6× CPU slowdown. It holds 60 fps at rest. It dips while the amounts change, for under a second each time, which is accepted. Measured on the production build in headless Chrome, 6 runs, medians: growing at 38 to 55 fps at 4× and 25 to 29 at 6×, settling at 40 to 60 and 29 to 34, and a wrong letter's scene, which has both, at 54 to 57 and 52 to 53.

**Full game:** play split mode with eight players to the podium, with every card kind, a pause, an undo and a turn run to 0. Note every hop. If it feels busy, design's answer is to calm the small cards first.

## Tests

No engine change. Motion is always on in Storybook. Compare `pnpm test:stories`' time and flaky list with `main`. A story that measures inside a face uses `still()` from `src/fixtures/idle.ts`: it holds the amounts at 0 with no transition, and is undone after each story, since a file's stories share a document. Stories that check amounts finish `:root`'s transitions first.

## Stories

`Idle`, each with a play function that seeks the loops instead of waiting. Stories of the stage at rest need a current panel, or nothing moves:

- `AtRest` (three and eight players): every loop's `startTime` is 0; Double, open tiles and an out player's cards have none; only the rare card glows.
- `FullHand`: with five places, cards still rise 10 stage px.
- `FaceDown`: a face-down defense, held or earned, has the same delay, loop and timing as any other card there, and no glow.
- `Circle`: 24 points of each turn are within 0.3° of design's formula.
- `Warning`, `LastThree`, `PressureTurn`, `TimeUp`: one shake per number, doubled at the end, and the row settled.
- `Paused`, `PausedInWarning`, `Resumed`, `ResumedMidScene` (stays at 0).
- `Guessing`, `PickingPosition`, `LetterOpens` (other tiles keep their delay).
- `TurnPasses`: with no scene, hand and light grow from 0, on the TV and the single screen. A new moment in the same turn doesn't restart them.
- `RoundEnds` (also during the warning): all settle. `RoundStarts`: all grow from 0.
- `SceneStarts`: on a letter's first frame, copied tiles, cards and light have the originals' pose. `SceneEnds`: all grow from 0.
- `SceneStartsMidShake`: the score and name are measured unshifted.
- `CardLands` (earned, bought, cancelled): flat at landing. The bought one turns before that, with no turn on.
- `ShownWhilePaused` (card details), `LastPlace` (one, three, four; the first two turn with no turn on), `Defenses` (one, three), `AfterMiss`, `Picks` (X-Ray, Banned Letter).
- `HostPanel`: no idle loop.
- `ReducedMotion`: every idle animation rule sits inside `prefers-reduced-motion: no-preference`. Also check by hand with DevTools' emulation.

## Risks and questions

- **Everything settles during every scene** (approved by the owner, 2026-12-21). Design approved settling for a pause, the warning and a card shown on its own. Doing it in scenes too lets flights land on still targets and keeps attention on the scene.
- **Cards beside a played one** take their new place's delay at once: a hop of up to 7 px as they start to slide.
- **A scene that starts mid-shake** cuts it: up to 10 px, once.
