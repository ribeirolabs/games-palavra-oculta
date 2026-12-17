# Plan: anim-kit

## Goal

Every event animation draws on one click-through layer that lines up with the stage on any screen size. All of them, and the title screen's intro, share one set of timing and placement helpers. Nobody sees a change yet: no event animation exists until wave 5's `anim-*` tasks land on this layer.

## Scope

- Roadmap row `anim-kit`: "Animations line up with the stage on every screen".
- [app-animations](app-animations.md): the registry and `AnimationQueue`, unchanged.
- [anim-startup](anim-startup.md): its easings and its shake move here.
- Design `animations` (`docs/design/animations/index.html`): the four easings, the `shake` piece, and card positions given as the top-left (x, y) of a 186·s × 252·s card.
- `src/components/Stage/Stage.tsx`: the fit the layer copies, `min(area.clientWidth / 1920, area.clientHeight / 1080)` on the canvas's `zoom`.

## Files owned

From the roadmap: `src/animations/index.tsx`, `src/animations/motion.ts` (new) and `src/animations/anim-startup.tsx`. Under the "Tests and stories" rule, also `src/animations/index.stories.tsx` and `src/animations/anim-startup.stories.tsx`.

## Not included

- **No change to the queue.** `AnimationQueue`, `fileFor` and the glob stay as they are.
- **No screen wiring.** `screen-single`, `screen-tv` and `screen-admin` render `<Animations view={view} />` themselves, in their own box (see the contract below).
- **No `data-part` handles on components.** Animations still find parts by accessible names and text, from the parts root.
- **No change to `Stage`.** The layer copies its fit (five lines) instead of sharing it, because `Stage` isn't owned here.

## Contract for every `anim-*` file

- An animation's root is `<div ref={root} className="absolute inset-0">` inside the layer's 1920×1080 canvas. Reference px are canvas px, with no zoom to undo. The layer box carries `aria-hidden` and `pointer-events-none`, so a file doesn't add them.
- Real screen parts are looked up from `partsRoot(root.current)`, which is the closest `main`. A part not found doesn't move, and nothing throws.
- Moves go through one `timeline()` per effect. The cleanup calls `stop()`, which cancels every move and timer, so a new action (which cuts the queue) leaves nothing running.
- `reducedMotion()` is checked first.
- Story harnesses draw the after stage and then `<AnimationLayer>` holding the animation, both inside a `<main className="relative …">` as the screens do. Then parts are found exactly as in the game.

**Contract with the screens.** Each screen renders `<Animations view={view} />` once, inside a positioned box with the same size as `Stage`'s area. That way the layer's canvas lands exactly on the stage's canvas. `screen-single` uses `absolute inset-x-0 top-0 bottom-22.5 z-40`, above the control line. `screen-tv` uses the whole `main`.

## Steps

### 1. `motion.ts`, used by `anim-startup`

`src/animations/motion.ts`:

- `ease`: `{ out, io, inn, back }`, the four cubic-béziers now at the top of `anim-startup.tsx`.
- `timeline(fill: FillMode = "both")` returns:
  - `play(target, keyframes, at, duration, easing = "linear")`, in seconds. It does nothing for a `null` or `undefined` target.
  - `after(at, fn)`, a tracked `setTimeout` in seconds. It is used for `onDone` and for mid-move state swaps.
  - `stop()`, which cancels every animation and clears every timer.
- `reducedMotion()`: `matchMedia("(prefers-reduced-motion: reduce)").matches`.
- `partsRoot(el: Element | null): HTMLElement | null`, which is `el?.closest("main") ?? null`.
- `interface Box { x: number; y: number; w: number; h: number }`, in canvas px.
- `toLayer(el, layer): Box` measures `el` in `layer`'s px: `(rect − layerRect) / (layerRect.width / 1920)`. With the zoom divided out, a part under the stage's canvas and a copy in the layer measure alike.
- `home(el, layer): Box` is the box a card would have untransformed. The center comes from `toLayer` (a rotation about the center doesn't move it). `w` and `h` come from `offsetWidth` and `offsetHeight` × `el.currentCSSZoom / layer.currentCSSZoom`, which a tilt doesn't inflate. Call it before the first `play()` on that element, since `fill: "both"` applies first frames at once.
- `place(from: Box, x, y, s, r = 0): Keyframe`: the `translate`, `scale` and `rotate` that put a card measured at `from` on the reference's (x, y, s, r). The target's center is (x + 93·s, y + 126·s), and the scale is 186·s / `from.w`, with the `transform-origin` at the center.
- `shake(a): Keyframe[]`: `translate` x through a·(1, −0.8, 0.5, −0.3, 0), y −0.4 times each, from `0 0`. It is played over `SHAKE = 0.25` s, linear, so the frames fall 0.05 s apart.

`src/animations/anim-startup.tsx`:

- It imports `ease`, `timeline("backwards")`, `reducedMotion` and `shake`.
- `"backwards"` keeps today's fill. The floor's `zIndex` hold must not stick after 1.25 s.
- The frame's move is `play(frame, shake(6 * k), 1.75, SHAKE)`: `shake` works in px, and `6 * k` is today's `px(6)`. Its local `play`, its `running` array and its easings go. The action's `inert` timer becomes `after(3.1, …)`, and the cleanup calls `stop()` and clears `inert`.

**Check:** all four commands. The three `Animations/Startup` stories look and time exactly as before, side by side with the old build.

### 2. The layer

`src/animations/index.tsx`, `Animations({ view })`:

- **`AnimationLayer({ children })`**, exported:
  - **Box:** `<div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">`. It is always drawn, even with nothing playing. Being click-through, it never blocks the screen.
  - **Canvas:** `<div ref={canvas} className="relative h-[1080px] w-[1920px] shrink-0">{children}</div>`.
  - **Fit:** one `useLayoutEffect` sets `canvas.style.zoom` to `min(box.clientWidth / 1920, box.clientHeight / 1080)`, through a `ResizeObserver` on the box, as `Stage` does. It carries a `ponytail:` comment saying it copies `Stage`'s fit and that a shared hook can come once a task owns both.
- **`Animations({ view })`** keeps its signature and returns `<AnimationLayer><AnimationQueue view={view} files={files} /></AnimationLayer>`.

`src/animations/index.stories.tsx`:

- **Queue:** unchanged.
- **Layer**, new:
  - A `<main className="relative">` with the size from the args holds a `Stage` with plain boxes in its slots. The word slot's box has `aria-label="word"` (developer text). After the stage, `<AnimationLayer>` holds `<AnimationQueue>` with a story-only file map and one hand-built event.
  - The story-only animation measures the word box with `partsRoot` and `toLayer` and outlines it. It moves a 186×252 outline card with `place(home(…), 100, 100, 1)`, then `place(…, 1000, 400, 2, 10)`. It never calls `onDone`, so it stays.
  - A button in the stage's footer slot counts clicks, to show the layer lets them through.
  - Args set the `main` to 1920×1080, 1280×720 and 1440×900 (letterboxed).

**Check:** all four commands. In the Layer story, the outlines sit on the stage's word slot at all three sizes, and the stage under the layer stays clickable.

## State

None. No engine change.

## Stories

- `App/Animations`:
  - **Queue** (unchanged).
  - **Layer 1920×1080**, **Layer 1280×720** and **Layer 1440×900**: the outlines land on the stage, and a button under the layer still clicks.
- `Animations/Startup`: the three existing stories, unchanged.

## Risks and questions

- **`currentCSSZoom`** is recent in Chromium and Firefox. Where it is missing, `home` falls back to a factor of 1. Inside the layer's own copies that is exact. Only zoomed parts of real screen components would measure wrong. The TV runs Chromium.
- **`engine-event-details` changes `letterRevealed`.** `index.stories.tsx` builds a `letterRevealed` by hand. Once `points` is required it stops compiling. Whichever of the two tasks merges second adds `points: 1` there, and this plan owns the file. The roadmap could instead make `anim-kit` depend on `engine-event-details`.
- **A box the size of the area.** If a screen gives `<Animations>` a box that also covers its control line, the canvas centers on the wrong rectangle and every animation is offset by half that line. The Layer stories don't catch that, so each screen's plan names its box.

## Decisions for the owner

- Assumed: the layer copies `Stage`'s five-line fit instead of sharing a hook. Why: `Stage` isn't owned here, and a shared hook would touch a merged component for five lines. (default)
- Assumed: `index.tsx` also exports `AnimationLayer({ children })`, the box and canvas alone, and every `anim-*` story harness uses it. Why: then each story plays on the real layer instead of a copy that could drift. (default)
