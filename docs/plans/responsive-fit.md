# responsive-fit

## Proposed roadmap row (wave 5)

| Id             | Goal                                                                                                                                                                                                                     | Covers                                                                                 | Files owned                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Depends on                                                                                                                                                     | Done when                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| responsive-fit | Fit every board to the window's shape: one shared fit hook; the stage widens on screens wider than 16:9, and the admin panel and lobby grow on both axes, so edges reach the window instead of leaving bands. No mobile. | technical.md (Screen sizes, new), design README (Screens), owner request of 2026-12-17 | `src/hooks/useFit.ts` (new), `src/hooks/fitCheck.ts` (new, story helper), `C/Stage/`, `C/StageFooter/variants.ts`, `C/CardDetails/variants.ts`, `C/IncomingCard/variants.ts`, `C/Shop/variants.ts`, `C/Podium/variants.ts`, `C/Podium/Podium.tsx` (the rays' `left`), `C/RoundEnd/variants.ts`, `C/Startup/Startup.tsx` (the fit only), `AN/index.tsx` (the fit only), `AN/index.stories.tsx`, `AN/anim-{podium,round-end,shop,earn-card,attack-redirect}.tsx` (the full-stage copies' wrapper only) and their `.stories.tsx`, `S/admin/AdminScreen.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/lobby/LobbyScreen.tsx`, `S/lobby/LobbyScreen.stories.tsx`, `.storybook/preview.ts`, `docs/scope/technical.md`, `docs/design/README.md` | anim-kit, anim-podium, anim-round-end, anim-shop, anim-earn-card, anim-attack-redirect, screen-single, screen-tv, screen-admin, screen-lobby, single-fallbacks | No file copies the fit any more. Viewport stories for the stage, admin and lobby at 1024×768, 1280×800, 1366×768, 1440×900 and 2560×1080 pass a play that finds no bands inside the range and nothing outside the board. The five animation scenes with full-stage copies play at 2560×1080 with no seam. At 1920×1080 (stage) and 1440×900 (admin, lobby) every existing story looks the same as before. |

All eight `anim-*` tasks have merged. This task edits five of their files (only the wrapper around each full-stage copy) and their stories, so it must not run alongside a later task that owns any of them.

## Goal

On a notebook or TV whose window isn't exactly the design's shape, the game fills the window. The footer, the admin header and column, and the lobby's bottom bar reach the edges instead of stopping before stone bands. Everything keeps its design size; only the free room changes.

## Scope

- Owner request (2026-12-17): "close to the design, but adjust a little depending on the screen size … not mobile".
- [technical.md](../scope/technical.md) has no rule on screen size today. Step 1 adds one.
- [design README](../design/README.md), Screens: "The TV screens are drawn at 1920x1080."

### Doc wording for the owner to approve (step 1)

`docs/scope/technical.md`, a new bullet after **Rendering**. The sentence in brackets stays pending until the owner answers the question in Risks; keeping the bands is the recommendation.

> - **Screen sizes:** each screen is drawn on its design board (1920×1080 for the stage, 1440×900 for the admin panel and the lobby) and zoomed to fit the window, never past it. Between 4:3 and 2.4:1 (21:9 ultrawides) the board grows along the free side instead of leaving bands: the admin panel and the lobby grow wider or taller, and the stage grows wider. Content keeps its design size and place; the extra room goes to the edges and the lobby settings. Outside that range the rest shows as stone bands. [Pending the owner: on windows taller than 16:9 the stage also keeps stone bands above and below.] Phones are not supported in version 1.

`docs/design/README.md`: in the paragraph under the Screens table, the first sentence becomes:

> The TV screens are drawn at 1920x1080; in the game the boards stretch to the window's shape, as [technical.md](../scope/technical.md) (Screen sizes) says, so match the design at its own size.

## Not included

- Phones, portrait windows, scrolling, a minimum zoom. Below 1280×720 the board still shrinks as it does today.
- The stage growing taller (pending the owner). Players hang from the top, the footer sits on the bottom, and animations place things by design coordinates. So on a window taller than 16:9 the stage keeps today's bands above and below. With the single screen's control line or the browser bars, notebooks are 16:9 or wider anyway.
- Bigger content on big screens. The zoom is the same as today, so nothing gets smaller than it is now.
- `AttackCountdown`, `TargetPicker` and `StealPicker` keep their fixed 1920 width, because their diagonals are drawn in px. On a wide stage they centre, with stone on both sides. No screen shows them yet.
- The startup screen keeps its letterbox; it only switches to the shared hook. On a wide window its wood floor stops at the frame's edges.

## Design

**One hook**, `src/hooks/useFit.ts`:

```ts
export const MIN_ASPECT = 4 / 3;
export const MAX_ASPECT = 2.4;
export function useFit(
  area: RefObject<HTMLElement | null>,
  board: RefObject<HTMLElement | null>,
  width: number,
  height: number,
  grow: "none" | "width" | "both" = "none",
): void;
```

The fit runs on mount and on every `ResizeObserver` call on `area`. The effect depends on `width`, `height` and `grow`, so `Startup` fits again when its mode changes.

- **Zoom:** `zoom = min(cw / width, ch / height)`, as today. Skip the fit when the zoom is 0.
- **Width:** `reach = min(cw / zoom, height × MAX_ASPECT)`. The board is `reach` wide unless `grow` is `"none"`, when it stays `width`.
- **Height:** `min(ch / zoom, width / MIN_ASPECT)` when `grow` is `"both"`, else `height`.
- **Bleed:** it always writes `--bleed: (reach − width) / 2 px` on the board, even with `"none"`. So the 1920 animation layer knows how far the stage reaches on each side.
- **Bands:** it sets `style.zoom`, `style.width` and `style.height`. The area still centres the board, so any leftover past the range stays as bands.

| Caller           | Board     | grow      |
| ---------------- | --------- | --------- |
| `Stage`          | 1920×1080 | `"width"` |
| `AnimationLayer` | 1920×1080 | `"none"`  |
| `Startup`        | per mode  | `"none"`  |
| `AdminScreen`    | 1440×900  | `"both"`  |
| `LobbyScreen`    | 1440×900  | `"both"`  |

**The stage widens around its centre line.** Everything drawn on the stage keeps the design's x measured from the canvas centre (`calc(50% ± n px)`), and backgrounds span the full width. At 1920 wide, `calc(50% + n)` is exactly the design's px, so today nothing moves.

**The animation layer and motion helpers stay as they are.** `AnimationLayer` stays a centred 1920×1080 box at the stage's zoom, which covers exactly the stage's centre 1920 px. So `toLayer`'s `base.width / 1920`, `home` and `place` in `AN/motion.ts` still map design coordinates to the same pixels. Things measured from the DOM still land, because `toLayer` measures them.

**Full-stage copies in animations bleed.** Five scenes draw a copy of a full-stage part inside the 1920 layer:

- `anim-podium.tsx:179-181`
- `anim-round-end.tsx:478-479`
- `anim-shop.tsx:145/498/507`
- `anim-earn-card.tsx:398/402`
- `anim-attack-redirect.tsx:270`

Each copy's `absolute inset-0` wrapper becomes `absolute inset-y-0 -inset-x-(--bleed)`, so the copy spans the stage's full width and leaves no seam. At 1920, `--bleed` is 0 and nothing changes.

### What each layout does

| Where                                                           | Today                                                                      | After                                                                                                                                                                                                                     |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage `players`                                                 | `left-1/2 -translate-x-1/2`                                                | Unchanged, centred.                                                                                                                                                                                                       |
| Stage `word`, `info`                                            | `left-[100px] right-[100px]`                                               | Unchanged. The slots grow, but `WordBoard` caps at 1720 px and stays centred.                                                                                                                                             |
| Stage `footer`                                                  | `inset-x-0`                                                                | Unchanged, full width.                                                                                                                                                                                                    |
| Stage `overlay`                                                 | `absolute inset-0`                                                         | Adds `flex justify-center has-[>.texture-stone]:texture-stone`, so a fixed-width board centres on stone.                                                                                                                  |
| `StageFooter` wedges (`edge`, `gold`, `inner`, `wood`, `scrim`) | clip-path at `1188px`…`1920px`                                             | Left points become `calc(50%+228px)` and so on (each design x − 960); right points become `100%`.                                                                                                                         |
| `StageFooter` `alphabet`, `slots`                               | `left-[100px]`, `left-[1229px]`                                            | `left-[calc(50%-860px)]`, `left-[calc(50%+269px)]`.                                                                                                                                                                       |
| `CardDetails` stage `cardSlot`, `text`                          | `left-[100px]`; `left-[684px] right-[100px]`                               | `left-[calc(50%-860px)]`; `left-[calc(50%-276px)] right-[calc(50%-860px)]`. The backdrop and band are already `inset`.                                                                                                    |
| `IncomingCard` `newCard`, `caption`, `handSlots`                | `left-[746px]`, `left-[1190px]`/`left-[1129px]`, `left-[1235/1436/1637px]` | `calc(50% − 214 / + 230 / + 169 / + 275 / + 476 / + 677 px)`, so the cards still sit on the footer's slots.                                                                                                               |
| `Shop` and `bought` roots                                       | `h-270 w-480`                                                              | Root `h-270 w-full`. `ring` `left-398` → `calc(50%+632px)`. `options`, `divider`, `hand` `left-51.5` → `calc(50%-754px)`. `bought` `info` → `left-[calc(50%-276px)] right-[calc(50%-860px)]`, `card` → `calc(50%-860px)`. |
| `Podium` root, rays                                             | `w-[1920px]`; `style={{ left: raysLeft }}` (`Podium.tsx:91/107`)           | Root `w-full`; rays at `` left: `calc(50% + ${raysLeft - 960}px)` ``. Everything else is already `inset-x-0` or flex-centred.                                                                                             |
| `RoundEnd` root                                                 | `w-[1920px]`                                                               | `w-full`. Its content is already centred (`inset-x-0`, `left-1/2`, flex), so the stone, rays and bottom bar span the width.                                                                                               |
| `AttackCountdown`, `TargetPicker`                               | `w-[1920px] texture-stone`                                                 | Unchanged; the overlay slot's stone fills the sides.                                                                                                                                                                      |
| `AfterMissPrompt` stage                                         | `absolute inset-0`, row `inset-x-0 justify-center`                         | Unchanged, already fills.                                                                                                                                                                                                 |
| Admin header                                                    | `inset-x-0`                                                                | Unchanged, full width.                                                                                                                                                                                                    |
| Admin left column                                               | `top-14 h-[844px]`                                                         | `top-14 bottom-0`, so it grows taller.                                                                                                                                                                                    |
| Admin word block, divider, `AdminCenter`                        | `left-[408px] w-[1000px]`                                                  | `left-[calc(50%-312px)]`: the 1000 px block stays centred right of the column. `AdminCenter` `h-[636px]` → `bottom-0`, so it grows taller.                                                                                |
| Lobby players                                                   | `top-10 h-[700px]`                                                         | `top-10 bottom-[160px]`.                                                                                                                                                                                                  |
| Lobby settings                                                  | `left-[562px] right-9 h-[736px]`                                           | `bottom-[124px]`. It already stretches in width, so it takes the extra room.                                                                                                                                              |
| Lobby bar, `SplitWarning`                                       | `inset-x-0 bottom-0`; `absolute inset-0`                                   | Unchanged, full width.                                                                                                                                                                                                    |

## Steps

1. **Docs.** Add the wording above to `docs/scope/technical.md` and `docs/design/README.md`. Check: `pnpm format:check`.
2. **One hook, no visual change.** Add `src/hooks/useFit.ts`. `Stage.tsx`, `AN/index.tsx`, `C/Startup/Startup.tsx`, `AdminScreen.tsx` and `LobbyScreen.tsx` call it with `grow: "none"` and drop their copies and `ponytail:` comments. Check: the existing Layer stories' plays pass, and the Stage, Startup, Admin and Lobby stories look the same.
3. **Centre-anchor the stage's parts, no visual change.** Change the anchors from the table in `C/Stage/variants.ts` (overlay slot), `C/StageFooter/variants.ts`, `C/CardDetails/variants.ts`, `C/IncomingCard/variants.ts`, `C/Shop/variants.ts`, `C/Podium/variants.ts`, `C/Podium/Podium.tsx` and `C/RoundEnd/variants.ts`. Change the five animation wrappers to `-inset-x-(--bleed)`. Check:
   - Their stories and the anim scenes at 1920×1080 look the same, because the canvas is still 1920 wide and `--bleed` is 0.
   - The built CSS has `calc(50% + 228px)` with spaces inside the clip-paths, and a negative `--bleed` inset.
4. **The stage widens.** `Stage.tsx` passes `grow: "width"`. Add these stories:
   - `src/hooks/fitCheck.ts` and the Stage viewport stories.
   - `Layer2560` in `AN/index.stories.tsx`, where `layer()` takes the expected word x and width.
   - A 2560×1080 story in each of the five anim stories files (below).

   Check: the plays pass, and the five wide scenes play with no seam at the copy's edges. In `pnpm dev`, the single screen with a short browser window shows the footer touching both sides, with IncomingCard's hand cards on the footer slots.

5. **Admin and lobby grow.** `AdminScreen.tsx` and `LobbyScreen.tsx` pass `grow: "both"` and change the anchors as in the table. Add the five viewports to `.storybook/preview.ts` (`parameters.viewport.options`), and viewport stories to both screens' stories. Check: the plays pass, and the admin list and lobby settings scroll only when their content is longer than the window.

## Stories

`fitCheck.ts` exports `expectFit(board: Element, bands: "none" | "x" | "y")`. The board is the first `[style*="zoom"]` element, and its area is `board.parentElement`. The checks allow 1 px of tolerance:

- The board is inside the area.
- `"none"`: the board and the area are the same box.
- `"x"`: same height, with bands left and right.
- `"y"`: same width, with bands above and below.
- Every direct child of the board is inside the board.

| Story file                                                              | Size                                           | Expected                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------- |
| `Stage.stories.tsx` (in `Box`)                                          | 1024×768                                       | y (taller than 16:9)                                     |
|                                                                         | 1280×800                                       | y                                                        |
|                                                                         | 1366×768                                       | none                                                     |
|                                                                         | 1440×900, full mode (control line)             | none (the 810 px left is 16:9)                           |
|                                                                         | 2560×1080                                      | none, canvas 2560 wide                                   |
|                                                                         | 1920×600                                       | x (past 2.4:1)                                           |
|                                                                         | 2560×1080, eight players, long phrase, overlay | none                                                     |
| `AN/index.stories.tsx`                                                  | `Layer2560` 2560×1080                          | word slot at x −220, w 2360; the outline lands on it     |
| `AN/anim-{podium,round-end,shop,earn-card,attack-redirect}.stories.tsx` | One 2560×1080 story each                       | The scene plays; the copy covers the full width, no seam |
| `AdminScreen.stories.tsx` (viewport)                                    | 1024×768, 1280×800, 1366×768, 2560×1080        | none                                                     |
|                                                                         | 1280×1024 (5:4)                                | y                                                        |
| `LobbyScreen.stories.tsx` (viewport)                                    | Same five as admin                             | Same                                                     |

In each anim stories file, the demo's fixed `w-[1920px]` box becomes a `width` arg (default 1920), and the new story sets it to 2560.

## Risks and questions

- **Lobby settings at 2.4:1** get about 1500 px wide. If `design-reviewer` finds that sparse, cap it with `max-w` and centre it; that is one class.
- **Stone seams.** A centred `texture-stone` board on the overlay slot's `texture-stone` may show a tile seam at its edges. If it is visible, add `bg-center` to the slot.
- **Review size.** Five small commits over about 30 files, mostly one class each. If that is too big, steps 1–3 (no visual change) can ship first on their own.
- **Owner:** is it fine that the stage keeps stone bands above and below on windows taller than 16:9 (a fullscreen 4:3 or 16:10 TV tab), instead of growing taller? Recommended: yes, because growing taller would move the players and the footer away from where the animations expect them. The technical.md sentence stays marked pending until the owner answers.
