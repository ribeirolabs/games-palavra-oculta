# Plan: ui-word-wrap

## Goal

On the stage, a phrase too long for one row goes onto two rows, split between words, whenever two rows give bigger tiles than one shrunken row. 13 phrases in the list wrap. The two longest go from 158 to 184 px tall tiles on the 1920×1080 stage. Every other word and phrase stays on one row, exactly as today.

## Scope

- [screens.md](../scope/screens.md) (Stage): "A phrase too long for one row wraps between words onto a second row instead of shrinking, so it stays readable across the room."
- [owner-decisions.md](owner-decisions.md) 74: the owner chose wrapping over shrinking on 2026-12-17. 81: the round end has "no jump" from the animation.
- Design `tv-round` for the word slot (top 304, height 390, 1720 wide). The design has no phrase, so it doesn't show two rows.

## Files owned

From the roadmap: `src/components/WordBoard/` (`WordBoard.tsx` and `WordBoard.stories.tsx`; `variants.ts` doesn't change) and `src/components/Stage/variants.ts` (the word slot's height only, if two rows need it). **This plan doesn't change `Stage/variants.ts`.** The slot can't grow (see "The numbers"), so two rows fit inside the existing 390 px.

No new text, so no translation file. The tile labels are already numbered, and the rows add no label.

## The numbers

These come from `WordBoard.tsx`, `Stage/variants.ts`, `TurnTimer.tsx`, `anim-letter.tsx`, `anim-round-end.tsx` and `src/words/pt-BR.json`.

- **Tile:** 336 tall and 278 wide, with a 3 px outline. Inside a word, each tile after the first adds 142 (`STEP`). A space or hyphen is a 70 px gap (`GAP`). A phrase with L letters in g words is 206g + 142L − 70 wide.
- **Word slot:** 1720 × 390, from y 304 to 694. The info line starts at 702. The current player's countdown disc hangs down to about y 306. So the slot can grow neither up nor down without moving the info line or the panels.
- **Row gap 40:** `anim-letter` lifts a tile 34 px, and the two 3 px outlines add 6. With a 40 px gap, a lifted second-row tile doesn't reach the outline of the row above.
- **Two rows in 390 px:** 2 × 336 + 40 = 712, so the most they can zoom is 390 / 712 = 0.548, and tiles are 184 px tall. Height is always the limit for a wrapped phrase in this list.
- **Cut-off:** one row zooms below 0.548 when it is wider than 1720 / 0.548 ≈ 3140.
- **The 13 phrases that wrap:**

  | Width | Phrases                                                                                        | One row | Two rows   |
  | ----- | ---------------------------------------------------------------------------------------------- | ------- | ---------- |
  | 3658  | "custar os olhos da cara", "água mole em pedra dura"                                           | 158 px  | 184 (+16%) |
  | 3374  | "ficar em cima do muro"                                                                        | 171     | 184 (+7%)  |
  | 3310  | "pulga atrás da orelha", "bicho de sete cabeças"                                               | 175     | 184 (+5%)  |
  | 3246  | "caixa de supermercado", "falar pelos cotovelos"                                               | 178     | 184 (+3%)  |
  | 3232  | "a dama e o vagabundo", "nem que a vaca tussa", "dar o braço a torcer", "a vaca foi pro brejo" | 179     | 184 (+3%)  |
  | 3168  | "procurar pelo em ovo", "tirar leite de pedra"                                                 | 182     | 184 (+1%)  |

  Only the two longest gain much. The other 11 gain 1–7%.

- **Stay on one row:** "meu malvado favorito" (3104, just under the cut-off), "pão de queijo" (2110), "mico-leão-dourado" (2678) and every single word.
- **Round end:** `RoundEnd` draws the word at 0.74. For a wrapped phrase it uses the same two rows, so the longest phrase's tiles there go from about 158 px (one row, 0.635 × 0.74) to about 136 px (0.548 × 0.74). The two rows are 289 px tall:
  - **"Acertou":** from y 218 to 507, with the "+2" chips down to about 535.
  - **"Ninguém acertou" and "Palavra completa":** from y 286 to 575.

  In `tv-round-end`, the tallest pedestal's name starts at about y 615.

- **The "+2" chip:** `anim-round-end` puts it at `top-[374px]`, 62 tall, in a wrapper lifted 28 px. So it sits 346–408 board px below the top of its row.
  - The second row starts at 336 + gap, or 308 + gap when that tile is raised too, with its 3 px outline above that.
  - To clear an unraised tile, the gap must be at least 75, which gives 175 px tiles. To clear a raised one, the gap must be at least 104, which gives 169 px tiles.
  - With the 40 px gap, the chip covers the top 32 px of the tile below (60 px when that tile is raised too).

## Decisions

Settled by product-manager from the scope:

- **Wrap only when two rows give bigger tiles.** screens.md gives the reason for wrapping: "instead of shrinking, so it stays readable". Two rows that make the tiles smaller ("pão de queijo": 0.548 against 0.815) work against that reason.
- **Same shape on the stage, the attack band and the round end.** Decision 81 asks for "no jump" between the animation and the screen. If the band or the round end had their own shape, `anim-attack-defend` (the band word rising to the stage) and `anim-round-end` (the stage word travelling to the round end) would jump between two rows and one.

## The rule

1. **Where a phrase can break:** only at a space. A hyphen never starts or ends a row, so "mico-leão-dourado" and "castelo rá-tim-bum" keep each hyphenated word whole. The space at the break isn't drawn.
2. **Where it breaks:** at the space that makes the wider of the two rows as narrow as possible, which gives balanced rows. If two spaces tie, the earlier one wins. At most two rows.
3. **One row or two:** two rows only when `min(1, 1720 / widerRow, 390 / 712) > min(1, 1720 / oneRow)`. Otherwise one row, shrunk as today.
4. **Same shape everywhere:** the shape depends only on the word. It is worked out against the stage slot (1720 × 390), whatever `maxWidth` the caller gives. `maxWidth` then only sets the zoom:
   - one row: `min(1, maxWidth / oneRow)`, the same as today
   - two rows: `min(1, maxWidth / widerRow, 390 / 712)`
5. **Single long word:** nothing to wrap, so it stays on one row, shrunk as today.
6. **Three rows:** never. Two rows beat three in 390 px for any phrase under about 7000 px, about twice the longest in the list. A phrase so long that even its wider row passes 3140 shrinks its two rows to the width.

## Not included

- **No taller slot.** `Stage/variants.ts` doesn't change (question 1).
- **No break at a hyphen**, and never more than two rows.
- **Host look unchanged.** It already wraps with `flex-wrap`.
- **No animation changes.** `anim-letter`, `anim-round-end`, `anim-earn-card` and `anim-attack-defend` aren't touched. Tiles keep their DOM order, and only an extra row `div` is added between the board group and the word groups. Where the round-end "+2" goes on a wrapped word is question 2.
- **No raised round-end tiles.** Those come in `ui-round-end-raised`, the next task in `C/WordBoard/`.
- **No change for the prize star.** Since `engine-star-word`, `prizePosition` can be `null`, and WordBoard already handles that. The star can now end up on the second row, and the stories show it there.

## Steps

### 1. Two rows

`src/components/WordBoard/WordBoard.tsx`, stage look only:

- Add the constants `TILE_HEIGHT = 336`, `ROW_GAP = 40`, `SLOT_WIDTH = 1720` and `SLOT_HEIGHT = 390`. `SLOT_HEIGHT` gets the comment "Stage's word slot (`C/Stage/variants.ts`)". `maxWidth`'s default becomes `SLOT_WIDTH`.
- Add `width(parts: Part[])`, the sum the component computes today as `natural`.
- Add `rows(parts: Part[]): Part[][]`, which follows "The rule" 1 to 3:
  - It tries every gap part with `!hyphen`, drops that gap, and keeps the split with the smallest `max(width(a), width(b))`, using strict `<` so the earlier space wins a tie.
  - It returns `[a, b]` when the two-row zoom against the slot beats the one-row zoom, and `[parts]` otherwise.
- Zoom: `rows.length === 1 ? min(1, maxWidth / width(parts)) : min(1, maxWidth / widerRow, SLOT_HEIGHT / (2 * TILE_HEIGHT + ROW_GAP))`.
- Render: the `role="group"` root (still the element with `style={{ zoom }}`) becomes `flex flex-col items-center gap-y-10`. Each row is a `div` with `flex items-center justify-center` holding the parts as today.
  - `hiddenCount` keeps counting across rows in render order, so the guess letters and the caret follow the tiles onto the second row.
  - `onPick` is unchanged.
  - A one-row word renders the same tiles inside a single row `div`.

Check: `pnpm typecheck && pnpm lint`. In Storybook, every existing story with a word under 3140 px looks as before. These existing stories now wrap, and each should look right with any animation copy still on top of its board:

- `WordBoard`: `LongPhrase` and `PickLongPhrase`, plus `HostLongPhrase`, which stays the same because the host look doesn't change.
- `WordGuessInput`: the "cada macaco no seu galho" story (`WordGuessInput.stories.tsx:76`).
- `AttackBand`: `LongPhrase` ("cada macaco no seu galho").
- `AttackCountdown`: the "pão de queijo com café" story (3516).
- `TargetPicker`: the "cada macaco no seu galho" story.
- `RoundEnd`: the "quem não tem cão caça com gato" story.
- `TvScreen`, `SingleScreen` and `AdminScreen`: the "quem não tem cão caça com gato" stories. For `AdminScreen`, only its stage-look boards change.
- `anim-letter`: the "pão de queijo com café" story. `anim-round-end`: the "quem não tem cão caça com gato" story.

### 2. Stories

`src/components/WordBoard/WordBoard.stories.tsx`: the new stories below, each with a `play` where the check can be measured. Add a decorator that puts the board in a 1720 × 390 flex box centred like the stage slot, and use it on the wrap stories.

Plays don't run under `pnpm test:run`, because Vite includes only `src/engine`. Check them in Storybook's Interactions panel.

Check: all four commands (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`), every new play passing in the Interactions panel, and Storybook by eye against `tv-round.jpg` for tile look and spacing.

## Stories

The plays compare boxes from `getBoundingClientRect()`. The story canvas isn't zoomed, so design px are page px. Every measured check allows ±1 px, because zoomed boxes come out fractional. "Same row" means tops within 1 px.

- `WrapLongest`: "custar os olhos da cara" (3658, tied for the widest in `src/words/`), split "custar os" / "olhos da cara". Some letters revealed, with the star on a hidden tile of "cara" (second row). In the slot decorator.
  - Play: every tile of "custar os" shares tile 1's top, and the first tile of "olhos" is at least 336 × 0.548 lower.
  - Play: tile height is 184 ± 1, more than the one-row 158.
  - Play: the board is at most 390 + 1 tall and 1720 + 1 wide.
- `WrapNoStar`: "água mole em pedra dura" with `prizePosition: null`. Two rows, "água mole em" / "pedra dura", and no star anywhere.
- `LongPhrase` (existing, "cada macaco no seu galho", 3800): now two rows, "cada macaco" / "no seu galho". Comment updated.
- `PickLongPhrase` (existing, "quem não tem cão caça com gato", 4780): now two rows, "quem não tem cão" / "caça com gato".
- `PickSecondRow`: the same phrase with `onPick`.
  - Play: clicks a hidden tile on the second row and checks that `onPick` gets its index in `tiles` (spaces counted).
  - Play: the number of buttons equals the number of hidden tiles.
- `GuessAcrossRows`: "custar os olhos da cara" with A and O called, and `guess` filling every hidden tile of the first row. Play: the tile labelled with the caret (`ui-word-guess-input.caret`) is on the second row, and typed tiles show on both rows.
- `NearlyWraps`: "meu malvado favorito" (3104, just under the 3140 cut-off). Play: every tile shares one top, and the tile height is 336 × 1720 / 3104 ± 1 (186).
- `HyphenNoBreak`: "mico-leão-dourado". Play: one row.
- `SingleLongWord`: "otorrinolaringologista" (3260, over the cut-off but with no space). Play: one row, shrunk.
- `Phrase` (existing, "pão de queijo"): unchanged. It is the "stays on one row" case.

AGENTS hard states: long phrases are covered above. Full hand, cursed, blocked, out of the round and eight players aren't drawn by this component.

## Risks and questions

### Open questions for the owner

1. **How big the wrapped tiles get.** In the 390 px slot, the two longest phrases gain 16% (158 to 184 px), and the other 11 gain 1–7%. The scope says "instead of shrinking", but here two rows still shrink. Options:
   - (A) Accept 184 px. This is what the plan builds.
   - (B) Ship this, then add a design task that grows the word slot when a phrase wraps. About 480 px gives about 226 px tiles (+43%) for the longest phrases. That task would move the info line or slim the footer, touching `C/Stage/variants.ts`, the design and the animations that use 499 as the word's centre.
   - (C) Reverse decision 74 and keep one shrunken row.

   **Recommended: (B).** This plan is (A) and is the first half of (B). Only (B) gets close to "readable across the room".

2. **Blocker: the round-end "+2" on a wrapped word.** Under a raised top-row tile, the chip sits 346–408 board px below its row's top. `ui-round-end-raised` can't move it, because its roadmap row says `anim-round-end` doesn't change. Options:
   - (A) Keep the 40 px gap and accept that a top-row chip covers the top 32 px of the tile below it (60 px when that tile is raised too, which hides its number).
   - (B) Use a 104 px gap, so nothing overlaps.
     - Tiles drop to 169 px and the cut-off rises to 3422, so only the two longest phrases wrap (158 to 169, +7%). The other 11 stay on one row.
     - A 75 px gap (175 px tiles) only clears tiles that aren't raised.
   - (C) Keep the 40 px gap, and main changes the roadmap: `ui-round-end-raised` or a new task gets `AN/anim-round-end.tsx` to move the chip on a wrapped word, for example under its tile only on the second row and above its tile on the first row.

   **Recommended: (C).** (A) leaves chips over the numbers on the round-end screen, which decision 81 keeps on screen. (B) throws away most of the wrap.

### Risks (for design-reviewer)

- **Lifted top row.** A wrapped board fills the slot from y 304. A top-row tile lifted by `anim-letter` (34 board px, about 19 px on the stage) or by `anim-round-end` (28) rises to about y 285. That is into the bottom of the player panels, and into the countdown disc (down to about y 306) when the current player's panel is above it in the last 15 s. The floating star and "+N" chips of `anim-letter` go higher still, but they are drawn in the layer on top.
- **Animations over the second row.** In `anim-letter`, the star and chips of a second-row tile pass over the first row. They are short-lived and drawn above, so this is expected.
- **Attack band.** Two rows are 234 px tall (0.548 × 0.6) in the 202 px word box, centred from y 810 to 1044. That is still inside the dark band (784 to 1080). Check that they don't hit the turn time on the left or the buttons that each screen places in the band.
- **Round end.** Wrapped tiles there are smaller than the one row they replace (136 against 158 px for the longest phrase), because they keep the stage's shape. The rows end at about y 535 ("Acertou", with chips) or 575 ("Ninguém acertou", "Palavra completa"). Check that they clear the tallest pedestal's name (about y 615).
- **Matching animation copies.** `anim-letter` draws its copy with `maxWidth = boardBox.w`. Under rule 4, the copy has the same shape and works out the same zoom (`R × 0.548 / R`), so it lines up. `anim-round-end` scales the round-end word by `min(1720 / boardBox.w, 1 / 0.74)`. For a wrapped word, that gives `1 / 0.74`, which matches the stage's 0.548, and its centre (499) is the slot's centre. The long-phrase stories of the animations are the check.
- **Shared folder.** `C/WordBoard/` is next changed by `ui-round-end-raised` (chained through Depends on), which adds a `raised` option to this two-row layout.

### Note for main

The reason column of owner decision 74 in `owner-decisions.md` still says "wrapping is a later choice". It should say what the owner chose on 2026-12-17.
