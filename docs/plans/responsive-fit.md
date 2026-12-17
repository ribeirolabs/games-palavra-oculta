# responsive-fit

## Proposed roadmap row (wave 5)

| Id             | Goal                                                                                                                                                                                                | Covers                                                                                            | Files owned                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Depends on                                                                                                                                                     | Done when                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| responsive-fit | Fit every board to the window's shape with one shared fit hook. The stage, the admin panel and the lobby grow wider or taller, so their edges reach the window instead of leaving bands. No mobile. | technical.md (Screen sizes, new), design README (Screens), owner request and answer of 2026-12-17 | `src/hooks/useFit.ts` (new), `src/hooks/fitCheck.ts` (new, story helper), `C/Stage/`, `C/StageFooter/variants.ts`, `C/CardDetails/variants.ts`, `C/IncomingCard/variants.ts`, `C/Shop/variants.ts`, `C/Podium/` (variants and the rays' `left`), `C/RoundEnd/variants.ts`, `C/Startup/Startup.tsx` (the fit only), `AN/index.tsx` (the fit only), `AN/index.stories.tsx`, `AN/motion.ts` (one helper), `AN/anim-{podium,round-end,shop,earn-card,attack-redirect}.tsx` (copy wrappers and the fixed-y lines listed below) and their `.stories.tsx`, `S/admin/AdminScreen.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/lobby/LobbyScreen.tsx`, `S/lobby/LobbyScreen.stories.tsx`, `.storybook/preview.ts`, `docs/scope/technical.md`, `docs/design/README.md` | anim-kit, anim-podium, anim-round-end, anim-shop, anim-earn-card, anim-attack-redirect, screen-single, screen-tv, screen-admin, screen-lobby, single-fallbacks | No file copies the fit any more. Viewport stories for the stage, admin and lobby at 1024×768, 1280×800, 1366×768, 1440×900, 1440×1080, 1920×1200 and 2560×1080 pass a play that finds no bands inside the range and nothing outside the board. The five animation scenes listed below play at 2560×1080 and 1440×1080 with no seam and land on the real parts. At 1920×1080 (stage) and 1440×900 (admin, lobby) every existing story looks the same as before. |

All eight `anim-*` tasks have merged. This task edits five of their files and their stories, so it must not run alongside a later task that owns any of them.

## Goal

On a notebook or TV whose window isn't exactly the design's shape, the game fills the window. The footer, the admin header and column, and the lobby's bottom bar reach the edges instead of stopping before stone bands. Everything keeps its design size; only the free room changes.

## Scope

- Owner request (2026-12-17): "close to the design, but adjust a little depending on the screen size … not mobile".
- Owner answer (2026-12-17): on windows taller than 16:9, the stage grows taller too, down to 4:3. Outside that range it letterboxes.
- [technical.md](../scope/technical.md) has no rule on screen size today; step 1 adds one.
- [design README](../design/README.md), Screens: "The TV screens are drawn at 1920x1080."

### Doc wording for the owner to approve (step 1)

`docs/scope/technical.md`, new bullet after **Rendering**:

> - **Screen sizes:** each screen is drawn on its design board (1920×1080 for the stage, 1440×900 for the admin panel and the lobby) and zoomed to fit the window, never past it. Between 4:3 and 2.4:1 (21:9 ultrawides), the stage, the admin panel and the lobby grow wider or taller instead of leaving bands. Content keeps its design size and place; the extra room goes to the edges, the space above the stage's footer and the lobby settings. Outside that range the rest shows as stone bands. Phones are not supported in version 1.

`docs/design/README.md`: in the paragraph under the Screens table, the first sentence becomes:

> The TV screens are drawn at 1920x1080; in the game the boards stretch to the window's shape, as [technical.md](../scope/technical.md) (Screen sizes) says, so match the design at its own size.

## Not included

- Phones, portrait windows, scrolling, a minimum zoom. Below 1280×720 the board still shrinks as it does today.
- Bigger content on big screens. The zoom is the same as today, so the scale never drops below today's.
- `AttackCountdown`, `TargetPicker` and `StealPicker` keep their fixed 1920×1080 box, because their diagonals are drawn in px. On a larger stage they sit centred at the top, with stone around them. No screen shows them yet.
- The startup screen keeps its letterbox; it only switches to the shared hook.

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
  grow: "none" | "width" | "height" | "both" = "none",
): void;
```

On mount and on every `ResizeObserver` call on `area`; the effect depends on `width`, `height` and `grow` (Startup refits on a mode change).

- **Zoom:** `zoom = min(cw / width, ch / height)`, as today; nothing happens when it is 0.
- **Width:** `reachX = min(cw / zoom, height × MAX_ASPECT)`. The board takes it when `grow` is `"width"` or `"both"`; otherwise it stays `width`.
- **Height:** `reachY = min(ch / zoom, width / MIN_ASPECT)`. The board takes it when `grow` is `"height"` or `"both"`.
- **Bleed:** it always writes `--bleed: (reachX − width) / 2 px` on the board, even with `"none"` or `"height"`. The 1920-wide animation layer uses it to reach the stage's sides.
- **Output:** it sets `style.zoom`, `style.width` and `style.height`. The area still centres the board, so whatever the range leaves over stays as bands.

| Caller           | Board     | grow       |
| ---------------- | --------- | ---------- |
| `Stage`          | 1920×1080 | `"both"`   |
| `AnimationLayer` | 1920×1080 | `"height"` |
| `Startup`        | per mode  | `"none"`   |
| `AdminScreen`    | 1440×900  | `"both"`   |
| `LobbyScreen`    | 1440×900  | `"both"`   |

**Horizontally, the stage widens around its centre line.** Everything drawn on the stage keeps the design's x relative to the canvas centre (`calc(50% ± n px)`), and backgrounds span the full width.

**Vertically, the stage grows between the info line and the footer.**

- **Pinned to the top:** the players stay at `top-0`.
- **Half the extra height above the word (design review):** the word and info move down by half the extra height, `top-[calc(304px+(100%-1080px)/2)]` and `top-[calc(702px+(100%-1080px)/2)]`, so at 4:3 the 360 px split evenly above the word and above the footer. At 1080 they don't move.
- **Pinned to the bottom:** the footer stays at `bottom-0`.
- **Overlays:** each part keeps whichever edge it belongs to. Parts standing on a floor or footer pin to the bottom with `top-[calc(100% − n px)]`. Everything else keeps its `top`.
- **At 1080:** `calc(100% − n)` is exactly the design's px, so nothing moves.

**The animation layer grows in height with the stage and keeps its 1920 width.** It has the same height as the stage canvas, centred in the same area, so its top is the stage's top.

- **`AN/motion.ts`:** `toLayer` (`base.width / 1920`), `home` and `place` keep working unchanged, and design y holds for everything pinned to the top.
- **Parts pinned to the bottom:** they are lower by the layer's extra height. One helper is added to `AN/motion.ts`, `extraHeight(layer) = layer.offsetHeight − 1080`.
- **Why no `--bleed-y`:** with the top shared, no scene needs a vertical bleed.
- **Full-stage copies in scenes:** they already fill the layer's height with `inset-0`, and reach the sides with `-inset-x-(--bleed)`.

### What each layout does

| Where                                                           | Today                                                                                                                                       | After                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage `players`, `word`, `info`                                 | top-pinned; word/info `left/right-[100px]`                                                                                                  | Unchanged. The word/info slots widen, but `WordBoard` caps at 1720 and stays centred.                                                                                                                                                                       |
| Stage `footer`                                                  | `inset-x-0 bottom-0`                                                                                                                        | Unchanged. The extra height opens above it.                                                                                                                                                                                                                 |
| Stage `overlay`                                                 | `absolute inset-0`                                                                                                                          | Adds `flex justify-center has-[>.texture-stone]:texture-stone`, so a fixed 1920×1080 board sits top-centre on stone.                                                                                                                                        |
| `StageFooter` wedges (`edge`, `gold`, `inner`, `wood`, `scrim`) | clip-path at `1188px`…`1920px`                                                                                                              | The left points become `calc(50%+228px)` etc. (design x − 960) and the right points become `100%`. Their y stays inside the footer, so it doesn't change.                                                                                                   |
| `StageFooter` `alphabet`, `slots`                               | `left-[100px]`, `left-[1229px]`                                                                                                             | `left-[calc(50%-860px)]`, `left-[calc(50%+269px)]`.                                                                                                                                                                                                         |
| `CardDetails` stage                                             | `cardSlot` `top-[296px] left-[100px]`; `text` `left-[684px] right-[100px]`                                                                  | `cardSlot` becomes `top-[calc(100%-784px)] left-[calc(50%-860px)]`, so it stays on the bottom band. `text` becomes `left-[calc(50%-276px)] right-[calc(50%-860px)]`.                                                                                        |
| `IncomingCard`                                                  | `newCard` `top-[240px] left-[746px]`; `caption` `left-[1190px]`/`[1129px]`; `handCard` `top-[804px]`; `handSlots` `left-[1235/1436/1637px]` | `newCard` and `caption` keep their tops; their lefts become `calc(50% − 214 / + 230 / + 169 px)`. `handCard` becomes `top-[calc(100%-276px)]` and `handSlots` become `calc(50% + 275 / 476 / 677 px)`, so the hand stays on the footer's slots.             |
| `Shop` root                                                     | `h-270 w-480`                                                                                                                               | `size-full`. `header` and `ring` keep their tops; `ring` `left-398` becomes `calc(50%+632px)`. `options` `top-41`, `divider` `top-187` and `hand` `top-197` become `top-[calc(100%-916px / -332px / -292px)]`, with `left-51.5` becoming `calc(50%-754px)`. |
| `bought` (Shop) root                                            | `h-270 w-480`                                                                                                                               | `size-full`. `card` `top-74 left-25` becomes `top-[calc(100%-784px)] left-[calc(50%-860px)]`. `info` becomes `left-[calc(50%-276px)] right-[calc(50%-860px)]`, still `inset-y-0`.                                                                           |
| `Podium`                                                        | root `h-[1080px] w-[1920px]`; `light` `top-[-720px]`; rays `style={{ left: raysLeft }}` (`Podium.tsx:91/107`)                               | Root becomes `size-full`. `light` becomes `top-[calc(100%-1800px)]`, still behind the bottom-pinned winners. Rays become `` left: `calc(50% + ${raysLeft - 960}px)` ``. The header stays at the top and the row at the bottom.                              |
| `RoundEnd` root                                                 | `h-[1080px] w-[1920px]`                                                                                                                     | Becomes `size-full`. Header, `light` and `word` are already top-pinned, `row` and `bar` bottom-pinned, and x is already centred.                                                                                                                            |
| `AttackCountdown`, `TargetPicker`                               | `h-[1080px] w-[1920px] texture-stone`                                                                                                       | Unchanged. The overlay slot's stone fills the space around them.                                                                                                                                                                                            |
| `AfterMissPrompt` stage                                         | `absolute inset-0`, row `top-100 inset-x-0`                                                                                                 | Unchanged.                                                                                                                                                                                                                                                  |
| Admin header                                                    | `inset-x-0`                                                                                                                                 | Unchanged.                                                                                                                                                                                                                                                  |
| Admin left column                                               | `top-14 h-[844px]`                                                                                                                          | `top-14 bottom-0`.                                                                                                                                                                                                                                          |
| Admin word block, divider, `AdminCenter`                        | `left-[408px] w-[1000px]`                                                                                                                   | `left-[calc(50%-312px)]`; `AdminCenter` `h-[636px]` becomes `bottom-0`.                                                                                                                                                                                     |
| Lobby players                                                   | `top-10 h-[700px]`                                                                                                                          | `top-10 bottom-[160px]`.                                                                                                                                                                                                                                    |
| Lobby settings                                                  | `left-[562px] right-9 h-[736px]`                                                                                                            | `bottom-[124px]`. It already stretches in width.                                                                                                                                                                                                            |
| Lobby bar, `SplitWarning`                                       | `inset-x-0 bottom-0`; `absolute inset-0`                                                                                                    | Unchanged.                                                                                                                                                                                                                                                  |

### Animation spots

Full-stage copies (x only; their height already follows the layer): `anim-podium.tsx:179-181`, `anim-round-end.tsx:478-479`, `anim-shop.tsx:145/498/507`, `anim-earn-card.tsx:398/402`, `anim-attack-redirect.tsx:270`. Each `absolute inset-0` wrapper becomes `absolute inset-y-0 -inset-x-(--bleed)`.

Never bleed an element passed to `toLayer`: it divides by `base.width / 1920`, so a measured root must stay 1920 wide. Every `ref={root}` (`anim-podium.tsx:179-180`, `anim-round-end.tsx:478`) stays `absolute inset-0` directly in the layer; only a non-measured wrapper around the copy bleeds. In `anim-podium.tsx` the bled stone is a sibling of the root, not its parent, so it stays still under the shake.

Fixed y for a part that moves on a taller stage:

| Spot                         | Fixed y              | What it is                                          | Fix                                                                                        |
| ---------------------------- | -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `anim-earn-card.tsx:331-333` | `P(x, 816 / 812, …)` | The footer's hand slot (bottom-pinned)              | Offset by `extraHeight(el)`.                                                               |
| `anim-podium.tsx:91`         | `1080 - box.y`       | Pedestals rise from below the frame                 | Use `1080 + extraHeight(el) - box.y`.                                                      |
| `anim-round-end.tsx:284`     | `1080 - box.y`       | Same, for the round-end pedestals                   | Use `1080 + extraHeight(el) - box.y`.                                                      |
| `anim-shop.tsx:306`          | `-784px`             | Options fly off the top; they are now bottom-pinned | Use `-784 - extraHeight(layer)`.                                                           |
| `anim-shop.tsx:431`          | `914`                | The shop hand's table row (bottom-pinned)           | Measure it: the centre of `toLayer(handRow, layer)`. `handRow` is already found at `:183`. |

Checked and unchanged:

- `anim-attack-defend.tsx`: `499` at :340 is the stage word's centre; it adds `extraHeight(layer) / 2`. `at(...)` places things on the fixed `AttackCountdown` copy, which is top-aligned like the real one. The target name is measured.
- `anim-round-end.tsx:225/237`: `499` and `738` are the stage word and info; both add `extraHeight(el) / 2`.
- `anim-shop.tsx`: the options' fly-off is measured from the real row (`-(row.y + 620)`), not `-784 - extraHeight`.
- `anim-earn-card.tsx:141/183/192/223`: these are `IncomingCard`'s top-pinned `newCard`.
- `anim-attack-redirect.tsx:133/275`: these are on the fixed board.
- `anim-letter.tsx`: it measures everything it uses.

Eight anim files exist; five are touched, four of them for y.

## Steps

1. **Docs.** Add the wording above to `docs/scope/technical.md` and `docs/design/README.md`. Check: `pnpm format:check`.
2. **One hook, no visual change.** Add `src/hooks/useFit.ts`. `Stage.tsx`, `AN/index.tsx`, `C/Startup/Startup.tsx`, `AdminScreen.tsx` and `LobbyScreen.tsx` call it with `grow: "none"`, and drop their copies and `ponytail:` comments. Check: the Layer stories' plays pass, and the Stage, Startup, Admin and Lobby stories look the same.
3. **Anchor the stage's parts, no visual change.**
   - **Components:** apply the table's x and y anchors in `C/Stage/variants.ts` (overlay slot), `C/StageFooter/variants.ts`, `C/CardDetails/variants.ts`, `C/IncomingCard/variants.ts`, `C/Shop/variants.ts`, `C/Podium/` and `C/RoundEnd/variants.ts`.
   - **Animations:** add `extraHeight` to `AN/motion.ts`, and apply the copy wrappers and the five fixed-y fixes.
   - **Check:** all stories and anim scenes at 1920×1080 look the same, because the canvas is still 1920×1080, `--bleed` is 0 and `extraHeight` is 0. The built CSS must have `calc(50% + 228px)` with spaces in the clip-paths, `calc(100% - 784px)`, and a negative `--bleed` inset.
4. **The stage grows.**
   - **Code:** `Stage.tsx` passes `grow: "both"` and `AN/index.tsx` passes `grow: "height"`.
   - **Stories:** add `src/hooks/fitCheck.ts`, the Stage viewport stories, `Layer2560` and `Layer4x3` in `AN/index.stories.tsx`, and a 2560×1080 and a 1440×1080 story in each of the five anim stories files.
   - **Check:**
     - The plays pass.
     - Each wide or 4:3 scene lands on the real parts with no seam.
     - In `pnpm dev`, a single-screen window wider or taller than 16:9 shows the footer touching the window's sides and bottom, with IncomingCard's hand on the footer slots.
5. **Admin and lobby grow.** `AdminScreen.tsx` and `LobbyScreen.tsx` pass `grow: "both"` with the table's anchors. Add the viewports to `.storybook/preview.ts` (`parameters.viewport.options`) and viewport stories to both screens. Check: the plays pass, and the admin list and lobby settings scroll only when their content is longer than the window.

## Stories

`fitCheck.ts` exports `expectFit(board: Element, bands: "none" | "x" | "y")`. The board is the first `[style*="zoom"]` element, and its area is `board.parentElement`. The checks allow 1 px:

- The board is inside the area.
- `"none"`: the board and the area are the same box.
- `"x"`: they have the same height, with bands left and right.
- `"y"`: they have the same width, with bands above and below.
- Every direct child of the board is inside the board.

| Story file                                                              | Size                                                             | Expected                                                                                                                                                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Stage.stories.tsx` (in `Box`)                                          | 1024×768, 1280×800, 1366×768, 1440×1080 (4:3), 1920×1200 (16:10) | none                                                                                                                                                                           |
|                                                                         | 1440×900, full mode (control line)                               | none                                                                                                                                                                           |
|                                                                         | 2560×1080, also with eight players, a long phrase and an overlay | none                                                                                                                                                                           |
|                                                                         | 1920×600 (past 2.4:1)                                            | x                                                                                                                                                                              |
|                                                                         | 1280×1024 (5:4, past 4:3)                                        | y                                                                                                                                                                              |
| `AN/index.stories.tsx`                                                  | `Layer2560` 2560×1080                                            | The word slot is at x −220, w 2360, and the outline is on it.                                                                                                                  |
|                                                                         | `Layer4x3` 1440×1080                                             | The word slot is at y 304, the footer's bottom is at the layer's bottom (y 1440), and the outline is on the word slot. `Layer1440`'s comment no longer says it is letterboxed. |
| `AN/anim-{podium,round-end,shop,earn-card,attack-redirect}.stories.tsx` | One 2560×1080 and one 1440×1080 story each                       | The scene plays, the copies cover the canvas, and cards land on the real slots and pedestals.                                                                                  |
| `AdminScreen.stories.tsx` (viewport)                                    | 1024×768, 1280×800, 1366×768, 2560×1080                          | none                                                                                                                                                                           |
|                                                                         | 1280×1024 (5:4)                                                  | y                                                                                                                                                                              |
| `LobbyScreen.stories.tsx` (viewport)                                    | the same five as admin                                           | the same                                                                                                                                                                       |

Each anim stories file's fixed `h-[1080px] w-[1920px]` box becomes `width` and `height` args, defaulting to 1920 and 1080.

## Risks and questions

- **Owner's answer (2026-12-17):** the stage also grows taller, from 16:9 down to 4:3, and letterboxes outside that range. This plan follows it; nothing is left open.
- **Space above the footer.** At 4:3 the gap between the info line and the footer is 360 px larger. If `design-reviewer` finds it empty, give half to the gap above the word: `word` and `info` become `top-[calc(50%-236px)]` and `top-[calc(50%+162px)]`. Then the scenes' `499` and `738` need `extraHeight / 2`, so decide before step 3.
- **Lobby settings at 2.4:1** are about 1500 px wide. If that looks sparse, cap them with `max-w` and centre them.
- **Stone seams.** A fixed `texture-stone` board on the overlay slot's stone may show a tile seam. If it does, add `bg-center` to the slot.
- **Review size.** There are five commits over about 35 files, mostly one class each. If that is too big, steps 1–3 (no visual change) can ship first.
