# Plan: ui-startup

## Goal

The title screen: one big gold card with the upside-down question mark and "Palavra Oculta", two tilted card backs behind it and the wooden floor. On the notebook it has the Jogar button; on the TV, while the host sets up the lobby, it says "Já vai começar". `screen-startup` and `screen-tv` show it, and `anim-startup` animates it.

## Scope

- [screens.md](../scope/screens.md) (Startup screen): "one big gold card with the upside-down question mark from the card backs and the game's name, with two card backs behind it. The host starts with any key or the Jogar button. While the host sets up the lobby in split mode, the TV keeps this screen with 'Já vai começar'."
- Design `startup`: the 1920×1080 board, "No notebook, com botão" (1440×900) and "Na TV, com o lobby no notebook" (1920×1080).

## Files owned

From the roadmap: `src/components/Startup/`. The task creates:

- `src/components/Startup/Startup.tsx`
- `src/components/Startup/variants.ts`
- `src/components/Startup/Startup.stories.tsx`

It also needs `src/i18n/pt-BR/ui-startup.ts` (the task's own translation file, per the roadmap's translations rule). It reads `questionMark` from `src/components/CardArt/art.tsx` (ui-card-art) without changing it.

## Not included

- **No key handling.** "Any key opens the lobby" is `screen-startup`, which owns the dispatch. The component only calls `onPlay` from the button.
- **No animation.** `anim-startup` (wave 4) plays the opening. The component marks its parts with `data-part` attributes so that task can find them without editing this folder.
- **No "Aperte qualquer tecla" line.** See Decisions.
- **No heartbeat.** The TV's heartbeat is `screen-tv` with `tv-connection`.

## Steps

Each step is one commit.

### 1. The scene

`src/components/Startup/Startup.tsx`:

```ts
export interface StartupProps {
  mode: "notebook" | "tv";
  /** Notebook only: the Jogar button. */
  onPlay?: () => void;
}
```

The component draws a fixed design frame and scales it to fit its parent (the screen gives it `h-dvh w-full`; stories give it a fixed box):

- `notebook`: a 1440×900 frame. `tv`: a 1920×1080 frame. Values from `startup.html`.
- Fit: a `useLayoutEffect` with a `ResizeObserver` on the root sets the frame's CSS `zoom` to `min(width / frameWidth, height / frameHeight)`, and the root centers it with flex. About 12 lines, local to this file. `zoom` scales layout too, so centering needs no transform math.

Inside the frame, absolutely placed as in the design:

- `data-part="floor"`: at the bottom, 324 px tall on the notebook, 388 px on the TV.
- `data-part="back-left"`: rotated −8°, at left 358, top 153 with `zoom: .83` on the notebook; left 524, top 160 on the TV.
- `data-part="back-right"`: rotated +8°, at left 773, top 153 with `zoom: .83` on the notebook; left 1024, top 160 on the TV.
- `data-part="hero"`: centered, top 66 with `zoom: .83` on the notebook; top 80 on the TV.
- `data-part="action"`: the Jogar button, centered at top 730 on the notebook; "Já vai começar", centered at top 910 on the TV.

Each part:

- **Floor:** `border-t-8 border-brass-420`, `texture-wood [--wood-y:30%]`.
- **Card back** (372×530, one inline SVG, drawn twice): the design's three rects (`ink`, `brass-565`, `iron-780`) and, at `translate(86 110) scale(2)`, an `iron-870` oval with `questionMark` in `<g fill>` `iron-780`.
- **Hero card** (520×740): two nested divs instead of the design's two-layer background: the outer one with `outline-4 outline-ink`, `rounded-[44px]`, `shadow-hero`, the gold border gradient (`bg-linear-[165deg] from-gold-145 via-gold-260 via-35% to-gold-510`) and `p-4`; the inner one with `rounded-[28px]` and `bg-linear-to-b from-iron-730 to-iron-910 to-88%`. Over it, the design's frame SVG (488×708: one rounded line and four corner diamonds, `brass-300`), copied as is. It differs from `RareFrame` in proportions, so it isn't reused.
- **Medallion:** an SVG `viewBox="-4 -4 108 163"`, 246×381, 46 px from the top: the design's rect (`iron-910`, stroke `gold-260` 3) and `questionMark` in `gold-260`.
- **Name:** 30 px below. "PALAVRA" and "OCULTA" each split into letters, spread over 372 px (`flex justify-between`), `font-title` bold: the first 70 px `cream-65`, a 3 px `brass-470` rule, the second 82 px with gold gradient text (`bg-linear-to-b from-gold-145 via-gold-260 via-45% to-gold-510 bg-clip-text text-transparent`). The card has `role="img"` and `aria-label` with the full name, so screen readers don't spell it out.
- **Jogar:** `h-[100px] px-16 gap-5 rounded-[18px] border border-ink`, `bg-linear-to-b from-gold-260 to-gold-510`, `shadow-button-gold`, `font-ui` bold 46 px `wood-900`, with the design's play icon (38 px, `fill-current`).
- **"Já vai começar":** `font-ui` bold 48 px, `leading-[100px]`, `brass-305`.

`variants.ts` holds the `tv()` with a `mode` variant for the frame size and these positions.

`src/i18n/pt-BR/ui-startup.ts`: `{ name: "Palavra Oculta", top: "Palavra", bottom: "Oculta", play: "Jogar", soon: "Já vai começar" }`.

Check: `pnpm typecheck && pnpm lint` pass, and the TV mode shows no button.

### 2. Stories

`src/components/Startup/Startup.stories.tsx`, title `Components/Startup`, with `layout: "fullscreen"`.

Check: `pnpm storybook`, compared with `docs/design/screens/startup.html` in a browser at the same sizes. All four commands pass.

## Stories

- `Notebook`: 1440×900 box, `onPlay` logs through Storybook's `fn()`.
- `Tv`: 1920×1080 box.
- `SmallNotebook`: `notebook` in a 1280×720 box, to show the frame scales down and the button stays on screen.
- `WideWindow`: `tv` in a 2560×1080 box, to show it centers.

None of the AGENTS hard states (full hand, cursed, blocked, out of the round, eight players, long phrases) apply: the screen has no players or word.

## Visual checks

- Notebook and TV stories next to the design: card tilt, the gold border, the corner diamonds, the letter spacing of the name.
- The fonts are fallbacks until `fonts` merges, so letter widths may differ from the HTML opened in a browser.
- The TV story has no button and nothing clickable.

## Risks and questions

- **`questionMark` import.** It comes from `art.tsx`, which exports plain elements. If its export name changes, this breaks at typecheck, which is the point.
- **Scaling.** `ui-stage` fits its own 1920×1080 frame the same way. The two fits are a few lines each and live in their own folders because the tasks run in parallel. A later cleanup can share them.
- **`anim-startup`** will look for `data-part="hero"`, `"back-left"`, `"back-right"`, `"floor"` and `"action"`. If it needs more, that's a small follow-up here.

## Decisions for the owner

- Assumed: the notebook shows the Jogar button only, and the design's main board text "Aperte qualquer tecla" isn't used. Why: the design labels the notebook frame "No notebook, com botão" with only the button, the TV frame has "Já vai começar", and any key still works (screens.md), so the 1920 board looks like an earlier version of the notebook screen. (confirmed by product-manager)
- Assumed: the startup frame scales to fit any window, keeping the design's proportions and centering with the stone around it. Why: notebooks are often smaller than 1440×900, and at 1366×768 the design's button would fall off the screen. (confirmed by product-manager)
