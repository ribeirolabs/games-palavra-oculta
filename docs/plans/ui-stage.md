# Plan: ui-stage

## Goal

The frame every game screen sits in: the players across the top, the word in the middle, the info line under it and the footer at the bottom, drawn at the design's 1920×1080 and scaled to fit the window. The TV shows only that. The single screen adds the host's line of controls under it. Nobody sees it until `screen-single` and `screen-tv` fill the slots.

## Scope

- [screens.md](../scope/screens.md) (Stage): "one component with a read-only TV mode and a full mode with controls. It shows the word, the alphabet, the card hands and the prize star." (Single-screen layout): "the TV view with one line of controls below it, which changes with each moment."
- Design `tv-round` (1920×1080) for the slot positions, and `single-screen` (1440×900: the same 1920×1080 stage at `zoom: .75`, with a 90 px control line under it).

## Files owned

From the roadmap: `src/components/Stage/`. The task creates:

- `src/components/Stage/Stage.tsx`
- `src/components/Stage/variants.ts`
- `src/components/Stage/Stage.stories.tsx`

No text, so no translation file.

## Not included

- **No content.** Player panels (`ui-player-panel`), the word (`ui-word`), the info line (`ui-round-info`), the footer with the alphabet, the diagonal and the card slots (`ui-stage-footer`) and the controls (`ui-host-controls`) come in through the slots. The footer's background, top border and diagonal are `ui-stage-footer`'s.
- **No clickability switch.** TV vs full only decides whether the controls line exists. Whether letters and cards are clickable is decided by what the screen passes into the slots.
- **No moments.** The card details band, the attack countdown or the peek are rendered by moments, through the `overlay` slot or on their own.

## Steps

Each step is one commit.

### 1. The layout

```ts
export interface StageProps {
  players: ReactNode;
  word: ReactNode;
  info: ReactNode;
  footer: ReactNode;
  /** Full mode: the host's line under the stage. Absent on the TV. */
  controls?: ReactNode;
  /** Covers the whole 1920×1080 stage, above every slot: card details, countdowns. */
  overlay?: ReactNode;
}
```

- Root: `flex size-full flex-col`. The screen gives it `h-dvh`.
- Stage area: `relative min-h-0 flex-1 flex items-center justify-center overflow-hidden`. Inside it, the canvas: a `relative w-[1920px] h-[1080px]` box whose CSS `zoom` is `min(areaWidth / 1920, areaHeight / 1080)`, set by a `useLayoutEffect` with a `ResizeObserver` on the stage area. `zoom` scales layout, so the flex centering works and the slots keep the design's pixel values.
- Controls (only when `controls` is given): `shrink-0` under the stage area, at its own size, not zoomed. At 1440×900 with a 90 px line, the stage area is 1440×810 and the zoom is exactly the design's `.75`.
- Slots on the canvas, from `tv-round.html`:
  - `players`: `absolute top-0 left-1/2 -translate-x-1/2 max-w-[1720px] flex items-start border-t-4 border-brass-420`, as wide as the panels, with the brass line on top.
  - `word`: `absolute left-[100px] right-[100px] top-[304px] h-[390px] flex flex-col justify-center items-center`.
  - `info`: `absolute left-[100px] right-[100px] top-[702px] h-[72px] flex items-center justify-center`.
  - `footer`: `absolute inset-x-0 bottom-0 h-[296px]`.
  - `overlay`: `absolute inset-0`, last in the DOM.

`variants.ts` holds one `tv()` with these slots and a `full: boolean` variant (true when `controls` is given).

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stories

`src/components/Stage/Stage.stories.tsx`, title `Components/Stage`, `layout: "fullscreen"`. Each slot gets a labeled placeholder block (a dashed outline and its name, in theme colors) the size the design gives it, inside a fixed-size story box.

Check: `pnpm storybook`, compared with `docs/design/screens/tv-round.jpg` and `single-screen.jpg`. All four commands pass.

## Stories

- `Tv`: 1920×1080 box, five player blocks (320, 320, 440, 320, 320 px wide, the current player taller), word, info and footer blocks.
- `Full`: 1440×900 box with a 90 px controls block: the stage area zooms to `.75`.
- `FullAt1080`: `Full` in a 1920×1080 box: the stage is letterboxed to fit above the controls.
- `EightPlayers`: eight player blocks of 215 px fill the 1720 px slot.
- `TwoPlayers`: two blocks, centered, with the brass line only as wide as they are.
- `LongPhrase`: the word block holding one row of shrunken placeholder tiles, as `ui-word` draws a long phrase, to show the slot's width is the limit it works within.
- `Overlay`: a dark block in `overlay` covering everything, including the footer.

AGENTS hard states: eight players and long phrases are covered with placeholders. Full hand, cursed, blocked and out of the round are inside the panels, not the frame.

## Visual checks

- `Tv` against `tv-round.jpg`: the word block starts at 304 px and the info line at 702 px, and the footer is 296 px tall.
- `Full` against the top of `single-screen.jpg`: same proportions, controls under the stage.
- Resize the Storybook canvas: the stage stays whole and centered, never cropped.

## Risks and questions

- **Fixed 1920×1080 canvas.** Every component inside a slot uses the design's pixel sizes, as the design does. A component that also appears outside the Stage (the admin panel) is sized by its own task.
- **Same fit code as `ui-startup`.** Both tasks run in wave 3 in parallel, so each has its own few lines. A later cleanup can share them.
- **The players' brass line.** The design draws it on the row of panels, so the Stage draws it and `ui-player-panel` must not.

## Decisions for the owner

- Assumed: in full mode the control line keeps its real size and the stage scales to fit the space above it, letterboxed with the stone at the sides when the window is wider than 16:9 above the line. Why: at the design's 1440×900 this gives exactly the design (stage at `.75`, line at 90 px), and on other notebooks the controls stay readable. (confirmed by product-manager)
- Assumed: full mode is "the screen passes `controls`", with no separate `mode` prop. Why: the only difference the scope names between the two modes is the line of controls; what is clickable comes from the slot contents. (confirmed by product-manager)
- Assumed: the Stage has an `overlay` slot above every other slot. Why: the design draws the card details band and the attack screens inside the same 1920×1080 frame, so moments need a place at the stage's scale. (confirmed by product-manager)
