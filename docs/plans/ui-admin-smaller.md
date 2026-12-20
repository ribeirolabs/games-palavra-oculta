# Plan: ui-admin-smaller

## Goal

The host's panel becomes a normal page with smaller pieces. Browser zoom works, small windows scroll, and the word is never cut.

## Scope

- [technical.md](../scope/technical.md) (Screen sizes) and [screens.md](../scope/screens.md) (admin panel).
- Sizes: `inbox/dev/ui-admin-smaller.md` and the CSS of [host-panel-responsive-full](../design/screens/host-panel-responsive-full.html). This plan gives a size only where it differs or is easy to miss.

## Files owned

From [the roadmap](roadmap/wave-6.md), with stories: `AdminScreen.tsx`, `AdminHeader`, `AdminTurn`, `PlayerPanel`, `StreakTray`, `Alphabet`, `WordBoard/variants.ts`. In `moments/`: `turn.tsx`, `undo.tsx`, the banner in `cutIn.tsx`, and the `position` and `cutIn` stories.

**Add to the block:** `C/AdminMoment/` and `S/admin/pageCheck.ts` (new), `C/Card/` (new sizes `row` and `panel`), `C/WordBoard/WordBoard.tsx` (host branch).

Shared components change only their admin look, and `PlayerPanel`'s new wrapper is drawn only there. Leave `useFit.ts`, `fitCheck.ts`, `index.css`, `.storybook/preview.ts` and the lobby alone.

**Merge first:** wire-admin-card-play (`turn.tsx`).

## Not included

The other moments keep their old layout, and may scroll sideways, until the second task.

## Design

**Page.** `<main>` is as tall as the window: the header, then the two columns, centered up to 1440 px. The player list scrolls, with Desfazer under it. `AdminScreen` imports `undo.tsx` by name and leaves it out of the glob.

**Center.** The word block, then a grid. Two moments can show together, so every `AdminCenter` and `AdminMoment` takes the same cell in row 1, stacked as today. The Cut In banner takes row 2, in flow.

**`AdminMoment`**, used here by the turn, takes the ring, title, subtitle, actions and body. The head stays and the body scrolls, with 6 px of top padding because picked keys lift 6 px. Its root is the container for the 680 and 480 px queries. Its folder also holds the new button, the 14 px key chip, the title that cuts only the name, and a plain width class (860 px plus 20 px sides) shared with the word block and the banner. It zooms today's 92 px `xs` ring by 0.72 (66 px, number 29), or 0.565 (52 px) at 700 px high or less, so the other moments' rings don't change yet. The old `AdminTurn` head and button slots stay, because other moments use them.

**Short windows.** The whole center scrolls, with `overflow-y: scroll`, up to 480 px high, and also up to 700 px high when at most 860 px wide. Only windows that narrow break a 14-letter word into enough rows to squeeze out the body.

**Word.** Use design's script as written. It runs on a new word, when fonts are ready, and from a `ResizeObserver` on `<main>`, whose size never depends on the tiles.

- Nothing clips the word block. At every size it keeps at least 8 px free above and to the right of the word, because the star hangs 8 px outside small tiles. Design has 4 px above in short windows.
- The prize tile is drawn above its neighbours, or the next tile covers its star. Pickable tiles lift 6 px, also above their neighbours.
- The star moves to the corner under 48 px, by a container query on the tile.
- A hidden prize gets its own dark fill, dashed edge and star color. Today `hidden` and `prize` both set the fill.
- The pickable number tab is 22×22 px.

**`Card` `panel`.** A rare one keeps the border, rays, ringed oval and gold name, without the inner frame. Expiry pips stay 16×7 px, and Jogar sits 11 px under every card.

## Steps

Each ends with the four checks from AGENTS.md and no failing admin story.

### 1. Header and players

`AdminHeader`, `PlayerPanel`, `StreakTray` and `Card` `row`, still inside the old board.

- The header's content wraps when it doesn't fit.
- `PlayerPanel` gets `dense` for seven or more players, up to 860 px high. The note gives way before the name.
- **Stories added:** `PlayerPanel` at 264 and 300 px and `dense`, in stories that set their own window height; `Card` `row` in every look.

Commit: `feat: shrink the admin header and players`

### 2. Page and word

`AdminScreen`, `WordBoard`, `undo.tsx`, the banner and `pageCheck.ts`.

- Remove `useFit`, the board and fixed positions. `AdminCenter` becomes a box that scrolls both ways.
- The current player scrolls into view on load and on each turn change.
- **Added:** `TurnChange960x600` with eight players; hidden and open prize tiles at 75, 48, 47 and 34 px, also pickable, numbered 13.
- **Changed:** `TenLetterWord`, `LongestWord` and `LongestPhrase` run at 1024×768, 1440×900, 2560×1080 and 960×600, with the star on a row's last tile and on a second row. Every tile and star shows, in at most two rows, with no word broken. They use their own tile checks: the turn isn't converted yet, so `expectPage` starts in step 3. A star on the second row may overlap the row above by 2 px, as in design. `Position`'s `LiftNotClipped` and `LongPhrase` stop reading the clip box and zoom. `CutIn`'s `fitsBanner` and `ManyHolders` stop reading `.absolute`, 18 px and 130 px.
- **Removed:** the seven `Fit…` stories.

Commit: `feat: make the admin panel a responsive page`

### 3. Turn

`AdminMoment`, `AdminTurn`, `Alphabet`, `Card` `panel` and `turn.tsx`.

- **Added:** `AdminTurn` in 640 and 460 px boxes; `Card` `panel` in every look, rare with pips, and face down.
- **Added, with `expectPage`:** 1024×768, 1440×900, 2560×1080, 960×600 and 2880×1800, with eight long names, full hands, a curse, a block and the longest phrase; `BrokenWord480x600`; `VeryShort960x450`; seven Cut In holders at 960×600.

Commit: `feat: shrink the admin turn`

## `pageCheck.ts`

The lobby now has a page check of its own in `S/lobby/LobbyScreen.stories.tsx`. Start from it: copy what fits, and leave the lobby's file alone.

It exports one viewport helper for all admin stories, with missing sizes in story parameters, and `expectPage`, which waits for fonts and checks:

- Nothing scrolls sideways. No text is clipped, except elements marked `data-cut` (names and notes cut on purpose).
- Every button, tile and star, once scrolled to, is inside the window and its scroll box, and is what's found at its center.
- No two buttons in one scroll box overlap.

## By hand

- In Chrome and Safari at 1440×900, zoom from 50 to 150%. Everything resizes and can be reached.
- With scrollbars always on, drag the window across 700 px high and 860 px wide. Tiles don't flicker.
- Compare the TV and single screen with main.

## Risk

Design's script ignores hyphens, so one can wrap onto an extra line. Nothing is cut.

## Second task: `ui-admin-moments-smaller`

- **Goal:** Give the other admin moments the new sizes and layout. While the game is paused, the options after a miss are real disabled buttons with design's locked look, instead of `inert`.
- **Files owned:** the admin layouts of `C/XRayPick/`, `C/TargetPicker/`, `C/StealPicker/`, `C/AfterMissPrompt/` and `C/CardDetails/`; `C/AdminChoice/`; `C/AdminMoment/`; `C/CountdownRing/` (`xs` becomes 66 px, and the zoom goes); `C/AdminTurn/variants.ts`; `AdminScreen.tsx`; the moments `position`, `bannedLetter`, `target`, `steal`, `afterMiss`, `incomingCard`, `cardDetails` and `cutIn` (judging); with stories.
- **Depends on:** ui-admin-smaller, banned-letter-cleanup, fix-long-owner-name.
- **Done when:** Each moment matches design and passes `expectPage` at 1024×768, 1440×900 and 960×600 with eight players and long names. Target and steal rings turn red at 15 seconds. Cancelar shows exactly when it does today. `AdminCenter` and the old head slots are gone. The TV and single screen look as before.

**Later tasks:**

- ui-double-waiting and single-guess-line (`undo.tsx`) depend on ui-admin-smaller.
- wire-shop and wire-reaction depend on ui-admin-moments-smaller.
- ui-cut-in-judging and wire-game-menu depend on both.
- wire-round-end-split and wire-podium share no file. The second task converts them if they merged first. If they merge after it, they must use `AdminMoment`, since `AdminCenter` is gone: the coordinator adds that to their blocks.

## Owner's answers (2026-12-19)

- The plan and design are approved. The panel stops at 1440 px, centered; the coordinator updates `technical.md` to say so.
- The task is split in two.
- The second task adds design's [locked look after a miss](../design/screens/host-panel-after-miss-locked.html).
