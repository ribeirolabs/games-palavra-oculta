# Plan: anim-startup

## Goal

When the title screen opens, it builds itself like a table being set: the wooden floor slides up, the gold card rises from behind it and settles with a small bump, the two card backs fan out behind it, the name's letters pop in one by one, and the Jogar button (or "Já vai começar" on the TV) arrives last.

## Scope

- Design `animations`, group Abertura, scene "Tela inicial" (`addStage('st-abertura', …)` in `docs/design/animations/index.html`): the timings below come from its `to(...)` calls.
- [design/README](../design/README.md), Look: things move like objects; they lift, turn, hit and settle.
- [app-animations](app-animations.md): `anim-startup` isn't driven by events and the registry doesn't list it.

## Files owned

From the roadmap: `src/animations/anim-startup.tsx` and `src/components/Startup/Startup.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-startup.stories.tsx` (the registry's glob leaves out `*.stories.tsx`).

`Startup.tsx` is owned because the reference turns the card over from its back, and `Startup` draws no back on the hero card; it also has no handle on the name's letters. Step 3 adds both.

## Not included

- No key-press beat. The reference's last beat (5.4 s: the card squashes, "Aperte qualquer tecla" leaves, "Já vai começar" arrives) isn't played: on the notebook a key opens the lobby at once, and `ui-startup` dropped the "Aperte qualquer tecla" line (owner decision there).
- No wiring into the screens: `screen-startup` renders `StartupIntro` (it depends on this task); `screen-tv` decides for itself.
- No animation library. The Web Animations API (`element.animate`) is native.
- No event in the registry: `src/animations/index.tsx` eagerly imports the default export of every `./anim-*.tsx`, so this file has `export default () => null`, and no event points at it.

## Steps

### 1. `StartupIntro`

`src/animations/anim-startup.tsx`:

```ts
export function StartupIntro(props: StartupProps): JSX.Element;
export default () => null;
```

- The default export is only there for the registry's eager glob import (see Not included); nothing plays it.
- Same props as `Startup` (`StartupProps` from `src/components/Startup/Startup.tsx`), so a screen swaps one for the other.
- Renders `<div ref={root} className="h-full w-full"><Startup {...props} /></div>`.
- One `useLayoutEffect` on mount (before the first paint, so nothing flashes in its final place): finds the parts with `root.querySelector('[data-part="…"]')` and starts the animations below with `element.animate(keyframes, { delay, duration, easing, fill: "backwards" })`. It returns a cleanup that cancels them, so a fast unmount (a key pressed mid-intro) leaves nothing running.
- With `matchMedia("(prefers-reduced-motion: reduce)")` it does nothing, and the screen shows at once.
- Positions are design px of the TV frame. On the notebook frame every distance is multiplied by `k = 0.83` (900 / 1080); `Startup`'s zoom then scales them with the frame.
- Each part animates its own CSS properties (`translate`, `rotate`, `scale`, `opacity`), so overlapping moves on one element don't fight.

Easings, as CSS from the reference's functions: `out` = `cubic-bezier(0.33, 1, 0.68, 1)`, `io` = `cubic-bezier(0.65, 0, 0.35, 1)`, `in` = `cubic-bezier(0.32, 0, 0.67, 0)`, `back` = `cubic-bezier(0.34, 1.56, 0.64, 1)`.

The scene, in seconds:

- **The table (0.1, 0.5, out):** `floor` from `translate: 0 400px` to `0 0`. During 0 to 1.25 the floor also gets `z-index: 2` (a held keyframe), so the card rises from behind its edge.
- **The card rises (0.7, 0.55, out):** `hero` from `translate: 0 960px` to `0 -142px`, `rotate` 0 to −2deg. Then (1.35, 0.4, in) back to `0 0` and 0deg.
- **The bump (1.75):** `hero` `scale` 1 → 0.985 (0.08, out) → 1 (0.2, io). The whole `root` shakes: `translate` x through 6, −4.8, 3, −1.8, 0 px (y −0.4 times each), 0.05 s apart, linear.
- **The fan (1.85, 0.5, back):** `back-left` and `back-right` start under the card (`translate` of half the distance between their `offsetLeft`s toward the middle, 30 px down, `rotate: 0deg`, opacity 0 until 1.8) and end at their own place and tilt (−8deg and 8deg).
- **The name (from 2.35):** the six letters of the second word ("OCULTA"), each 0.09 s after the previous one, 0.28 s, back: from `translate: 0 26px`, `scale: 0.8`, opacity 0, to their place. Found as the last `[...t("ui-startup.bottom")].length` `span`s inside `hero` until step 3 adds a handle.
- **The action (3.1, 0.4, out):** `action` from `translate: 0 30px` and opacity 0. Then one pulse: opacity to 0.55 (3.9, 0.6) and back to 1 (4.5, 0.6).

Check: `pnpm typecheck && pnpm lint`.

### 2. The story

`src/animations/anim-startup.stories.tsx`, title `Animations/Startup`, `layout: "fullscreen"`:

- `Tv`: `StartupIntro` with `mode="tv"` in a 1920×1080 box.
- `Notebook`: `mode="notebook"`, `onPlay: fn()`, in a 1440×900 box.
- Both with a "Replay" button (developer text) that remounts it through a `key`.

Check: in `pnpm storybook`, side by side with the reference's "Tela inicial" (open `docs/design/animations/index.html`, use its slow motion): the same beats at the same times; the card is hidden behind the floor's edge while it rises; at the end the screen matches the `Components/Startup` stories exactly. With reduced motion on in DevTools (Rendering, emulate `prefers-reduced-motion`), the screen shows at once. All four commands pass.

### 3. The card back and the letter handles

- `Startup.tsx`: inside `hero`, a back face `data-part="hero-back"`, the design's `abB` (the 520×740 back, copied from the reference's markup), stacked on the card with `backface-visibility: hidden` and `rotateY(180deg)`; the front gets `backface-visibility: hidden`. With no animation running, only the front shows, so `Startup`'s stories don't change. Each letter of the second word gets `data-part="name-letter"`.
- `anim-startup.tsx`: the card starts face down (`transform: perspective(2200px) rotateY(180deg)`) and turns over (1.15, 0.6, io) to `rotateY(0deg)`. The letters are found by `[data-part="name-letter"]`.
- Check: as step 2, now with the flip; `Components/Startup` stories unchanged. All four commands pass.

## Stories

- `Animations/Startup` → `Tv` and `Notebook`, each replayable.

The AGENTS hard states don't apply: no players, cards in hand or word.

## Risks and questions

- **Reaching into `Startup`.** Step 1 finds the letters as `span`s inside `hero` only until step 3 replaces that with a named handle. If a handle goes missing, that part simply doesn't animate (no error).
- **Gold text and moving letters.** The second word's gradient is on its parent (`bg-clip-text`). Moving the letters inside it may show the gradient sliding under them. Check it in the story; if it looks wrong, step 3 can give each letter its own gradient, as the reference does.
- **`zoom` and transforms.** `Startup` zooms its frame. Translations are in frame px, so they scale with it; check the notebook story at 1280×720 too.

## Decisions for the owner

- Assumed: the Jogar button gets the reference's entrance and single pulse that the "Aperte qualquer tecla" line has. Why: it stands where that line stands in the reference, and `ui-startup` replaced the line with the button.
- Assumed: the intro plays each time the startup screen appears, and not at all with reduced motion. Why: the screen shows once per evening, and the motion is decoration.
