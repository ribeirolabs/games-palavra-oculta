# Plan: ui-lobby-responsive

## Goal

The lobby fills the window like a normal page: text and controls keep their size, browser zoom works, and small windows scroll.

## Scope

- [technical.md](../scope/technical.md) (Screen sizes) and [screens.md](../scope/screens.md) (Lobby layout, More options, Mode switch).
- Design [`lobby-responsive`](../design/screens/lobby-responsive.html), [`lobby-responsive-full`](../design/screens/lobby-responsive-full.html) and [`lobby-split-warning`](../design/screens/lobby-split-warning.html). Their CSS gives the sizes and breakpoints.

## Files owned

From [the roadmap](roadmap/wave-6.md): `src/screens/lobby/LobbyScreen.tsx` and its stories, and `src/components/LobbyPlayers/`, `LobbySettings/` and `LobbyMoreOptions/`. No other code file changes. Stacking also changes `screens.md`, which this task doesn't own.

## Not included

Phones: the smallest size checked is 683×512 (1024×768 at 150% zoom).

## Steps

### 1. Panels and rows

Files: the three component folders.

- **Panels:** each becomes a container, with an inner element for the padding, since a container can't use its own units.
- **Player rows:** tighter below 430px of panel. A long name ends in "…".
- **Setting rows:** label left, controls right. They are always at least 60px, and wrapped text grows the row. `Row` keeps its markup; its controls use `wrap-reverse`. The TV status and "Abrir na TV" get a shared wrapper, so they move together.
- **Order:** the detail comes first in the HTML, so when it wraps, Tab reaches it before the choice above it. Accepted: both stay in one labeled row.
- **Prices:** four in a row, or two by two when the panel is under 780px wide. Measure, with the fonts loaded, that four fit at 780px. If they don't, shrink the gaps, not the text or buttons, and tell design.
- **Opening More options:** when `<details>` toggles open, its new rows call `scrollIntoView({ block: "nearest" })`. The bar is outside the scroll area, so their `scroll-margin-bottom` is only the page padding (design's `--pad`). `defaultOpen` may trigger it too, harmlessly: only stories use it.

Check: the component stories match the new design images, at 796px (now with 60px rows) and narrow.

### 2. The page

Files: `LobbyScreen.tsx` and its stories.

- Remove `useFit`, the frame and everything positioned for it. The split warning drops its `absolute` override, so PeekWord's `fixed` covers the window.
- `<main>` is a column as tall as the window: a scroll area (`flex-1 min-h-0`), then the bar. This looks like design's `sticky` bar, but **can't cover a focused control**.
- The scroll area is a size container without padding, so `100cqh` is its full height. Inside, a `min-h-[100cqh]` wrapper holds the padding and centers the panels; never `h-full` with `justify-center`, which cuts the top. The panels' minimum height is design's formula with `100cqh` in place of `100dvh - var(--bar)`.
- The panels and the bar's content share design's `.measure`. Accepted: with a classic scrollbar, the panels end about 15px before the bar's content.
- **The bar's heights are minimums.** It gets shorter, with a smaller Começar, at 800px high or less.
- **The sentence:** `t("screen-lobby.starts").split("{name}")` gives the text before and after the name, as in `Shop.tsx`. The name goes between them in its own element, with design's `.n` styles. `Live` looks for "Bia começa" as one text, so change that check.
- The page check and the three required sizes replace the seven `Fit…` stories. `ShopOn` loses its stale "taller than its 700px" comment and its own scrolling.

**The page check** is a local function in `LobbyScreen.stories.tsx`. It takes a scrolling and a fixed part (scroll area and bar, or the warning's text and footer), waits for the fonts and any `toggle` scroll, and allows 1px of slack:

1. **Nothing is clipped.** No element has `scrollWidth > clientWidth` or `scrollHeight > clientHeight`. It skips name fields, the bar's name, inline elements and the scrolling part's height. If a heading's tight line height alone trips it, skip headings only.
2. **Nothing overlaps**, neither the two parts nor, inside each, the rects of any `button`, `input`, `summary` or text node (by `Range`). The bar's name uses its element's rect, because its text runs on past the cut. `Range` rects can be taller than the line, so two texts get 3px of slack and rects of the same text node are never compared. It skips pairs where one contains the other and anything in a closed `<details>`. Decoration, such as the toggle's knob, isn't compared.
3. **Everything is reachable.** Each control, once focused (or scrolled to, if disabled), is inside the window, and `control.contains(hit)` is true for the element at its center. "começa" is inside the bar.

It ends by restoring the scroll position and focus.

Check: the three stories and `SplitTvOff` pass, and 1440×900 with five players matches the design image without scrolling, with More options closed or open.

### 3. Split warning

File: `LobbyScreen.tsx`, overriding PeekWord's slots with `class`.

- Follow `lobby-split-warning`: a text area that scrolls, centered with `margin: auto`, then the footer, whose content uses the shared measure.
- Design's button and footer heights are minimums. PeekWord's `h-[78px]` and `h-[90px]` need `h-auto` to be overridden.

Check: `SplitWarning683x512` passes, and Enter and Esc work.

### 4. Remaining stories and browser checks

Open every story, then check `pnpm dev` in Chrome and Safari:

- At 1440×900, from 50% to 150% zoom, everything changes size and stays reachable.
- In a short window, dragging a player to the last place scrolls the list (arrow keys are the fallback).
- Each added player, up to eight, has its name visible and selected.

Finish with the four commands in AGENTS.md.

## Stories

`LobbyScreen`, all with the page check:

- `Page1024x768`, `Page1440x900`, `Page2560x1080`, `Page960x600` (narrowest side by side), `Page683x512` (stacked): eight long names, the first with 80 characters and no spaces, split mode with the TV off, the shop on and More options open.
- `OnePlayer683x512` (longest bar text) and `SplitWarning683x512`.
- `KeyboardMove683x512`: `Live` with eight players. Arrow keys move the last to the top, and its handle stays focused and visible. If not, `LobbyPlayers` scrolls it into view.

Sizes missing from `.storybook/preview.ts` go in this file's viewport parameters.

Components, at their widths in a 960px window:

- `LobbySettings` (531px): `Narrow` (split, TV off), `NarrowPoints`.
- `LobbyMoreOptions` (in a 531px container): `NarrowPrices`, `NarrowStreak`.
- `LobbyPlayers` (332px): `NarrowLongNames`.

## Question

**Owner** (design is asking): is the whole design OK, and can the columns stack below 960px? `screens.md` says "two columns".
</content>
