# Plan: ui-round-end-raised

## Goal

When the round-end animation finishes, nothing moves: the letters the round's end turned over stay raised on the round-end screen. After a guess they glow with "+2"; on "Ninguém acertou" they are raised with no "+2"; a completed word stays flat. A phrase on two rows is drawn at the stage's size, with the "+2" as a badge inside each raised tile.

## Scope

- [owner-decisions.md](owner-decisions.md) 81 (guessed letters stay raised with their +2, "so the handover has no jump") and 85 ("Ninguém acertou": raised, no "+2").
- Design `screens/tv-round-end.html` (one row: lift 28 board px, `0 0 24px 3px` gold glow and "+2" chip after a guess; lift only on "nobody") and `screens/tv-round-end-two-rows.html` (two rows at zoom 0.548 from top 200, "+2" badge inside the tile).
- Design `animations`, Rodada: `rd_acerto` and `rd_ninguem` end with the turned tiles lifted (`turn(…, -28, …)`); `rd_completa` lifts its tiles and puts them back.
- [ui-word-wrap](ui-word-wrap.md): the two-row shape, its 40 px row gap and its "Risks".
- [engine-display-details](engine-display-details.md): `phase.revealed` on `roundEnd`.

## Files owned

From the roadmap: `src/components/RoundEnd/`, `src/components/WordBoard/` (a `raised` option on the stage look), `src/screens/single/moments/roundEnd.tsx` and `src/animations/anim-round-end.tsx`. As in [anim-round-end](anim-round-end.md), the "Tests and stories" rule also gives it `src/animations/anim-round-end.stories.tsx`.

**Needed but not owned:** `src/theme/colors.css`, for one line. The badge fill `#2a2010` has no general token, only `--color-rare-ring-edge` (a card part). See question 1.

## What `revealed` holds

`phase.revealed?: number[]` (`src/engine/types.ts:323`) lists the positions in `tiles` that the round's end turned over, the same list as the `roundEnded` event. Spaces and hyphens are never in it. `publicView` passes the phase through unchanged.

- **Guessed:** the positions still hidden at the guess.
- **Nobody:** the positions still hidden when the last player went out.
- **Completed word:** left out.
- **Missing for other reasons:** a game saved before engine-display-details, resumed at its round end. It then draws flat, as today. No guard is needed: `revealed ?? []`.

## Not included

- **No engine change**, so no engine tests.
- **TV:** `src/screens/tv/moments/` has no round-end moment yet, so the TV is unchanged.
- **The `SingleScreen` and `TvScreen` round-end stories** (not owned) don't set `revealed`, so they keep showing a flat word. That is the "revealed missing" case.
- **No change to `anim-letter` or the stage.** The lifted top row on the stage is a follow-up for main (end of this plan).
- **Real per-letter points.** Each raised tile shows a fixed "+2", even when a card changed the guess's points (question 2).
- **No change for the prize star.** A raised star tile gets the same lift and "+2" as the others, as `anim-round-end` already draws it.

## Steps

### 1. Ask design

Done. Both questions were sent to `/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/design/ui-round-end-raised.md` and answered in `inbox/dev/ui-round-end-raised.md` (2026-12-18). The implementer reads the answers and builds steps 2 to 4 with them.

- **(A) Two rows on "Ninguém acertou" and "Palavra completa".** The design only draws "Acertou" on two rows. These two kinds have a detail line under the title, which ends at about y 221 (30 + 40 + 109 + 2 + 40). At 0.548, two rows are 390 px tall, and a raised top row rises 17 px more (28 × 0.548 plus the outline). From top 200 the word covers the detail line. From below it (about 246), the second row ends at about 636, over the tallest pedestal's name (from about y 578 in `tv-round-end-two-rows`). There are 342 px between them.
  - Options: (a) for these two kinds only, shrink the word to fit between the detail line and the names: about 0.466 total, 157 px tiles, from about top 246. (b) Keep 0.548 and let the second row sit over the names. (c) Something else, such as moving the detail line. I'd pick (a).
  - (A) also changes the roadmap row's "Done when", so it goes to the owner and main too (question 3).
  - **Answer (A): option (a).** For a wrapped word on "nobody" and "completed" only: total zoom 0.466 (157 px tiles), rows still 40 board px apart, word block from top 246, centered. "Acertou" keeps 0.548 from top 200. On "nobody" the raised lift may use the same 12 px overlap allowance as "Acertou", never more. Don't move or drop the detail line, and no row may sit over the pedestal names.
- **(B) How the badge arrives in the animation.** On one row, `anim-round-end` pops the "+2" chip in from 26 px above (scale 0.6, `back`, 0.24 s, 0.38 s after the tile starts turning). Should the badge inside the tile use the same pop, or another entrance?
  - **Answer (B): option (a).** The same pop in place inside the tile: scale 0.6 → 1, `back` ease, 0.24 s, starting 0.38 s after the tile starts turning, no vertical travel. It rides along with the tile's lift, so it lands with the tile. No fade of its own.

### 2. `WordBoard`: a raised option

Files: `src/components/WordBoard/rows.ts` (new), `WordBoard.tsx`, `variants.ts` and `WordBoard.stories.tsx`.

- **Move the two-row rule into `rows.ts`.** Move `split`, `width`, `rows` and their constants out of `WordBoard.tsx` unchanged. Also move the stage zoom (`WordBoard.tsx:289-296`) there as a function. Export:
  - `wraps(tiles): boolean`, `rows(split(tiles)).length > 1`
  - `stageZoom(tiles, maxWidth = 1720): number`, the zoom `WordBoard` gives the stage look today. `WordBoard` calls it with `props.maxWidth`.
  - `TILE_HEIGHT`
  - `LETTER_POINTS = 2`, commented as "what each hidden letter earns on a guess (rules.md, Scoring), shown as '+2'". `RoundEnd` and `anim-round-end` read it, so a later change to per-letter points is one line (question 2).

  It has to be a separate file because react-refresh's lint warns about a component file that also exports functions.

- **Two new optional props on the stage look:**
  - `raised?: number[]`: positions in `tiles` drawn lifted.
  - `points?: number`: the raised tiles also glow and show `+{points}`. Used after a guess. Missing means no glow and no chip.
- **New `raised` tv in `variants.ts`**, values from the two design files:
  - `lift`: `relative -translate-y-7` (28 px).
  - `glow`: `rounded-[30px] shadow-glow-gold`.
  - `chip`: the class `anim-round-end` builds today: `absolute top-[374px] left-1.5 h-[62px] w-[130px] … font-ui text-[52px] font-bold text-gold-260 text-shadow-gold`.
  - `badge`: `absolute top-[244px] left-4 flex h-[66px] w-[110px] items-center justify-center rounded-2xl bg-<#2a2010 token> inset-ring-3 inset-ring-brass-470 font-ui text-[52px] font-bold text-gold-260`, with no text shadow.
- **Render.** The per-tile wrapper `div` (the one with `-ml-[136px]`, the element `anim-round-end` lifts) gets `lift`, plus `glow` when `points`. With `points`, it also holds a chip, or a badge when the board has two rows.
  - Chip and badge are `aria-hidden` (the pedestal already says the points) and never `role="img"`, because `anim-round-end` counts tiles by `role="img"`.
  - Without `raised`, the output is exactly as today.

Check: `pnpm typecheck && pnpm lint`. Every existing `WordBoard` story looks as before. The new stories (below) match the tiles in `tv-round-end.html` and `tv-round-end-two-rows.html` by eye.

### 3. `RoundEnd` and the round-end moment

Files: `src/components/RoundEnd/RoundEnd.tsx`, `variants.ts`, `RoundEnd.stories.tsx` and `src/screens/single/moments/roundEnd.tsx`.

- **New prop** `revealed?: number[]` ("`phase.revealed`: turned over by the round's end, drawn raised; missing draws the word flat"). It is passed to `WordBoard` as `raised={revealed}`, with `points={LETTER_POINTS}` when `end.kind === "guessed"` and no `points` otherwise.
- **Wrapped words:**
  - When `wraps(tiles) && end.kind === "guessed"`, the wrapper's zoom is 1 instead of `WORD_ZOOM`, and `maxWidth` stays `MAX_WIDTH / zoom`. The board then zooms itself to 0.548: 184 px tiles. Otherwise the wrapper keeps `WORD_ZOOM`.
  - The wrapper `div` stays in the DOM even at zoom 1. `anim-round-end` finds the word's box as `board.parentElement.parentElement` (`anim-round-end.tsx:93`).
  - The word slot gets a `wrapped` variant, `top-[200px]`, under the same condition.
  - "nobody" and "completed", when `wraps(tiles)`: total zoom 0.466, from top 246, centered (answer A). Not wrapped: they keep today's 0.74 wrapper and top 286.
- **The moment:** `roundEnd.tsx` passes `revealed={view.phase.revealed}`.

Check: `pnpm typecheck && pnpm lint`. In Storybook, `Guessed` matches `tv-round-end.html` and `WrappedGuessed` matches `tv-round-end-two-rows.html`. In `WrappedGuessed`, the raised top row stays below the title and the second row stays clear of the pedestal names, as in the design.

In `pnpm dev`, play a round to a guess: the single screen's round end shows the turned letters raised with "+2". Then play to "nobody": raised with no "+2".

### 4. `anim-round-end`: badge, scale and handover

Files: `src/animations/anim-round-end.tsx` and `anim-round-end.stories.tsx`.

- **The chip comes from the shared variant.** The chip appended to `part` takes its class from `raised()` in `C/WordBoard/variants.ts`: `badge()` when `wraps(scene.tiles)`, otherwise `chip()`. Its text is `+${LETTER_POINTS}`. On one row the chip keeps today's pop. The badge pops in place (answer B): scale 0.6 → 1, `back`, 0.24 s, 0.38 s after the tile starts turning, no vertical travel.
- **Timings are exported constants (owner decision 101, amendment).** The badge pop and every timing this task adds or changes in `anim-round-end.tsx` are exported constants; a part that grows with the word (one step per turned letter) exports its step constants and a function of them that gives the length, if this task adds or changes them. The turn steps stay inline, as the roadmap row allows.
- **Fix the travel scale for two rows.** `s = Math.min(1720 / boardBox.w, 1 / 0.74)` assumes the round end draws at 0.74. A wrapped guessed word now draws there at 0.548, the stage's own size. The formula would give 1.2 for "quem não tem cão caça com gato" and 1.35 for "custar os olhos da cara", instead of 1.
  - Replace it with `s = (TILE_HEIGHT * stageZoom(scene.tiles)) / toLayer(tileImgs[0], el).h`: the stage tile height over the copy's tile height.
  - For one row this gives the same value as today. It also keeps working whatever zoom (A) gives "nobody" and "completed".
- **The copy stays flat.** It still doesn't pass `revealed` to its `RoundEnd`: the animation lifts the tiles itself.
- **Stories:** the `RoundEnd` under the layer gets `revealed={args.hidden}`, so every story shows the real handover.

Check: all four commands (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`). In Storybook, play each story below and watch the moment the copy leaves. No tile, glow, chip or badge moves. Use the Animations panel at 10 % to be sure.

## Stories

`Components/RoundEnd` (`RoundEnd.stories.tsx`). `BeforePodium` and `GuesserLeft` spread `Guessed.args`, so they pick up `revealed` from it. `TiedLast` doesn't, so it gets `revealed: [1, 2, 4, 6]` too.

| Story                    | Args                                                                                                                       | Shows                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `Guessed` (changed)      | `revealed: [1, 2, 4, 6]`                                                                                                   | E, R, P, R raised with glow and "+2" under each                            |
| `GuessedPrizeRaised`     | `revealed: [1, 4, 7]`                                                                                                      | the star tile raised with "+2" too                                         |
| `Nobody` (changed)       | `revealed: [1, 2, 4, 6]`                                                                                                   | raised, no glow, no "+2"                                                   |
| `Completed`              | unchanged, no `revealed`                                                                                                   | flat                                                                       |
| `RevealedMissing`        | `Guessed` without `revealed`                                                                                               | flat (a save from before engine-display-details)                           |
| `WrappedGuessed`         | "custar os olhos da cara", `revealed: [1, 3, 8, 10, 14, 17, 20, 22]`, `prizePosition: null`, Nina +16                      | the design frame: 184 px tiles from top 200, badge inside each raised tile |
| `WrappedNobody`          | same word, `end: nobody`                                                                                                   | raised, no badge; 0.466 from top 246                                       |
| `WrappedCompleted`       | same word, `end: completed`, no `revealed`                                                                                 | flat; 0.466 from top 246                                                   |
| `LongPhrase` (changed)   | "quem não tem cão caça com gato", with the 12 hidden positions and Nina 41 / +24 of `anim-round-end`'s `GuessedLongPhrase` | badges on both rows                                                        |
| `LongOneRow`             | "meu malvado favorito" (the widest one-row phrase), guessed, a few positions raised                                        | chips under a shrunk row                                                   |
| `EightPlayers` (changed) | `revealed: [1, 2, 3, 4, 6, 8]`                                                                                             | raised on one row with a zoomed pedestal row                               |
| `EightPlayersWrapped`    | `EightPlayers` players with the `WrappedGuessed` word                                                                      | the two rows over a zoomed pedestal row                                    |

`Components/WordBoard` (`WordBoard.stories.tsx`, in the slot decorator):

- `Raised`: AEROPORTO, `raised: [1, 2, 4, 6]`, `points: 2`. Chips under the tiles.
- `RaisedNoPoints`: the same without `points`.
- `RaisedWrapped`: the `WrappedGuessed` word with `points: 2`. Badges on both rows.

`Animations/RoundEnd` (`anim-round-end.stories.tsx`):

- Existing `Guessed`, `GuessedPrizeHidden`, `Nobody`, `Completed`, `EightPlayers`, and `GuessedLongPhrase` (which wraps: badges). These are the handover checks.
- New `NobodyLongPhrase` and `CompletedLongPhrase`, the same phrase with "nobody" and "completed". Both use 0.466 from top 246 (answer A).

For design-reviewer: `WrappedGuessed` shows Nina at +16 (8 letters × 2) on purpose. The design frame's +8 is a sample that doesn't add up for that word.

AGENTS hard states: long phrases and eight players are covered above. Full hand, cursed, blocked and out of the round aren't drawn by `RoundEnd`.

## Risks and questions

### Questions

Owner answers (2026-12-18): 1 → (a), add `--color-gold-890: #2a2010`. 2 → (b), real points through a follow-up engine task (sent to main); this task ships `LETTER_POINTS = 2`. 3 → ask design, and wait for its answer before building. 4 → design.

1. **For main or the owner: the `#2a2010` token.** The badge fill needs a color token, and `src/theme/colors.css` isn't owned.
   - (a) Let this task add one line, `--color-gold-890: #2a2010`. I'd pick this.
   - (b) Reuse `bg-rare-ring-edge`: same hex, but a card part's name.
2. **For the owner: "+2" when a card changes the points.** Each raised tile says "+2", but Double, All or Nothing (×6 with both, decision 59) and Toll change what the guess earns. Today the "+2" only flashes during the animation; this plan keeps it on the static screen.
   - (a) Keep the fixed "+2" and leave a follow-up open.
   - (b) Show the real per-letter points, through a follow-up engine task that puts the multiplier on the `roundEnd` phase.
   - (c) Hide the "+2" when the points were changed.

   Whatever the answer, the text comes from one constant, `LETTER_POINTS`, so a later fix is one line.

3. **For the owner and main, and design (A): two-row "Ninguém acertou" and "Palavra completa".** At 0.548 they don't fit between the detail line and the pedestal names (step 1). So the roadmap row's "Done when" can't hold as written: "total zoom 0.548 … top 200" and "clear of the pedestal names" contradict each other for these two kinds.
   - Answered: design picked option (a); see step 1.
   - Everything else can be built and reviewed before then.
4. **Design (B): the badge's entrance** in `anim-round-end`. Answered; see step 1.

### For the owner

A `roundEnd` phase without `revealed` draws the word flat. That covers a completed word, and also a game saved before engine-display-details and resumed at its round end.

### Follow-ups for main

- **The lifted top row on the stage** (from ui-word-wrap, not this task's files). When `anim-letter` lifts a top-row tile of a wrapped board by 34 board px (about 19 px on screen), it rises to about y 284. That is into the player panels, and into the countdown disc (down to about y 306) in the last 15 s.
  - Check: in `Animations/Letter` › `LongPhrase`, at 10 % speed in the DevTools Animations panel, compare the tiles' and panels' `getBoundingClientRect()`.
  - If they overlap, it is a design-inbox question for an `anim-letter` or `Stage` task.

### Risks

- **Title clearance (guessed, two rows).** At top 200, the raised top row's outline reaches about y 183, 4 px under the title's line box (179). The title's drop shadow may touch it. The design draws it this way: design-reviewer compares the two.
- **Second-row raised tile.** The 40 px gap less the 28 px lift leaves 12 board px, minus 6 of outlines, so it clears the top row. `RaisedWrapped` shows it.
- **`anim-round-end` finds tiles by `role="img"`.** Chips and badges must stay without a role, or `tileAt` turns the wrong tile. The handover stories catch it.
- **Shared folder.** `C/WordBoard/` changes again here after ui-word-wrap. The `rows.ts` move must keep `rows()` byte for byte, and every ui-word-wrap story must look the same.
