# Plan: anim-round-end

## Goal

When a round ends, the tiles that were still hidden turn over on the stage, each with a "+2" after a guess. Then the word travels to the top of the round-end screen, the headline lands, and the pedestals rise one after another, lowest first. After a guess, the guesser's pedestal grows by the points just won as the score counts up. Then the rank arrows appear and the free-card mark drops beside last place.

## Scope

- Design `animations`, group Rodada: "Acertou a palavra" (`rd_acerto`), "Palavra completa" (`rd_completa`) and "Ninguém acertou" (`rd_ninguem`), in `addStage('st-rodada', …)` of `docs/design/animations/index.html`. Shared pieces: `turn`, `leave`, `rise`, `last`, `hold`.
- [rules.md](../scope/rules.md):
  - **Scoring:** a word scores "double the number of letters still hidden".
  - **Round end:** the revealed word, one pedestal per player as tall as their score.
- [getting-cards.md](../scope/getting-cards.md): the last-place card.
- [design/README](../design/README.md), Look: the same object travels from one screen to the next.
- [ui-round-end](ui-round-end.md): `RoundEnd` is the last frame.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- [engine-event-details](engine-event-details.md): `roundEnded.revealed`, the positions still hidden when the round ended.

## Files owned

From the roadmap: `src/animations/anim-round-end.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-round-end.stories.tsx`. No translation file: the text is `RoundEnd`'s, and the chips are numbers.

## Not included

- **No "Palavra vale" bump and no info line leaving.** "Nina chuta a palavra" and `tuck` act on the stage's info line, which the round end has cleared. The scene starts with the word turning.
- **No last wrong guess.** "Último chute errado" (the word shaking, the counter at 0, the panel greying out) happens on the stage before the round ends, and no event marks it.
- **No overtaking.** "Bia passa Nina" (two pedestals swapping places) needs the order before the round, and the copy is drawn in the order after. The rank arrows still appear (see Decisions).
- **No players row or footer leaving.** The round end clears the turn, so the stage as it was can't be redrawn: they are simply gone from the first frame.
- **No podium:** that is `anim-podium`.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function RoundEndAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws a copy of the end frame and moves its parts in. The screen under it (the round-end moment) already shows the same frame, so when the layer goes nothing jumps. The props are frozen at mount (`useState(() => …)`). Only the tiles are state, so they can turn.
- Parts of the copy are found by text and accessible names, built with the same `t()` calls the component uses. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` handles the mid-turn tile swaps and `onDone`.
  - Numbers that count up use one `requestAnimationFrame` loop, which the cleanup cancels along with `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. The word turns, the stage clears, the pedestals rise

`src/animations/anim-round-end.tsx`, for `roundEnded`:

- **The copy:** `RoundEnd` with the same props the moment gives it: `view.roundNumber`, `event.end`, `view.prizePosition`, `view.players`, and `view.afterRound` (`lastPlace` and `podium`, with `[]` and `false` when missing). Its root is opaque stone, like the stage's.
  - **Tiles** are a state array that starts as `view.tiles` with every position in `event.revealed` set to `null`, so they show hidden (the prize one with its star).
- **Parts of the copy:**
  - **Word box:** the board `[role="group"][aria-label=t("ui-word.board")]`'s grandparent, which isn't zoomed.
  - **Tile `k`:** the k-th `[role="img"]` inside the board, whose parent is the moving part, as in `anim-letter`.
  - **Round label:** the element whose text is `t("ui-round-end.round", { round })`.
  - **Title and detail:** the `h2`, and the element whose text is the detail line.
  - **Light and diamonds:** the root's first child, and the `svg` after it after a guess.
  - **Each pedestal:** the column holding the `span` whose text is the player's name. A Pedestal's root is the span's grandparent, and the column is its parent.
  - **Bar:** the parent of the element whose text is the next-round or podium line.
- **First frame:** only the stone and the word.
  - The word box sits where the stage drew the word: centered at (960, 499), scaled by `min(1720 / w, 1 / 0.74)`, where `w` is its measured width. That formula undoes `RoundEnd`'s 0.74 zoom and the board's own fit.
  - Everything else is hidden. The pedestals are pushed below the frame: translateY = 1080 − their top, divided by the row's zoom (`rect.height / offsetHeight`).
- **The word turns ("A palavra vira").** It plays for the positions of `event.revealed`, in order, with `j` from 0 and `n` of them. Each turn is `perspective(1400px) rotateY` 0 → 90deg, then −90deg → 0, with `io`. A state update at mid-turn puts the letter in the copy's tile, edge-on.
  - **`guessed`:** tile `j` turns at `t_j = 0.3 + g·j`, where `g = min(0.4, 1.6 / (n − 1))`, in 0.5 s. It lifts 28 px with `out` over the same 0.5 s. In the second half (0.25 s with `out`) it gains the gold glow, `0 0 24px 3px` gold at 25 %, the theme's glow nearest the reference's. At `t_j + 0.38` a "+2" chip pops in just under the tile: from 26 px up and scale 0.6, to its place and scale 1, in 0.24 s with `back`. The chip is `font-ui` 52 px, `text-gold-260`, with the theme's text shadow. `L = t_{n−1} + 0.5 + 0.7`.
  - **`nobody`:** tile `j` turns at `0.3 + 0.14·j`, in 0.65 s, lifting 28 px with `out`. There is no glow and no chip. `L = t_{n−1} + 0.65 + 1.0`.
  - **`completed`, or `revealed` empty:** nothing turns (the last letter turned in `anim-letter`, whose `letterRevealed` comes first). `L = 0`.
  - At `L + 0.2` the tiles drop back and lose the glow, and the chips fade, over the word box's travel below (0.65 s with `io`; 0.3 s for the chips).
- **The stage clears (`L`, the reference's "Fim da rodada"):**
  - At `L + 0.2` the word box goes to its place (translate 0, scale 1) in 0.65 s with `io`.
  - At `L + 0.42` the round label goes from y 738 (the stage's info line) to its place, in 0.5 s with `out`.
  - At `L + 0.45` the light (and the diamonds) fade in, 0.6 s, linear.
  - `b = L + 0.8`.
- **The headline, by `event.end.kind`:**
  - **`guessed`:** the title pops from scale 1.16 and fades in at `b − 0.02` (0.3 s with `out`).
  - **`completed`:** the title rises 24 px at `b` (0.45 s with `out`). The detail rises 12 px at `b + 0.3` (0.4 s).
  - **`nobody`:** the title rises 16 px at `b + 0.05` (0.5 s). The detail rises 10 px at `b + 0.4` (0.4 s).
- **The pedestals rise, last in the row first:**
  - **`guessed`:** from `b + 0.5`, 0.1 s apart, 0.6 s each with `out`.
  - **`completed`:** from `b + 0.8`, 0.08 s apart, 0.7 s each.
  - **`nobody`:** all at once at `b + 0.95`, 0.8 s.
  - `c` = when the last one lands.
- **`e`**, the reference's `last(…)` time:
  - **`guessed`:** `c + 0.45 + 1.1 + 0.8`, which leaves room for step 2's growth.
  - **`completed`:** `c + 2.55`.
  - **`nobody`:** `c + 0.7`.
- **The bar** rises 14 px and fades in at `e`, in 0.35 s with `out`. The end is that plus 2.2 s, the reference's hold.
- **Reduced motion:** `onDone` at once. The moment shows the same frame.
- **Story:** `anim-round-end.stories.tsx`, title `Animations/RoundEnd`, `layout: "fullscreen"`.
  - Inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with `RoundEnd` as the moment in `overlay`. After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it.
  - Views are `publicView(makeState(…))` in the `roundEnd` phase, with `afterRound` filled and the event by hand, `revealed` included.
- **Check:** all four commands. The three stories side by side with the reference from "A palavra vira" (or "Fim da rodada" for a completed word). When the layer goes, nothing moves.

### 2. The gold pedestal, the arrows and the last-place card

- **The guesser grows** (`guessed` only, from `f = c + 0.45`, for `d = 1.1`):
  - Their name's color goes from another pedestal's name color to its own gold in 0.3 s, linear.
  - Their body (the Pedestal root's third child) animates `height` from the height it had before the points to its own, in `d` with `io`. The before height is Pedestal's formula, `74 + 210·min((score − gain) / topScore, 1)`. The cap and name ride on top of it.
  - The "+N" band grows from scale 0 (origin bottom) in the same `d`.
  - The score counts from `score − gain` to `score` over `d`. Then it bumps to 1.16 (0.1 s with `out`) and back (0.22 s with `io`).
- **Rank arrows:** from `e − 0.6`, every `[role="img"]` named `t("ui-round-end.up" | "ui-round-end.down", { n })` comes in from 14 px below, 0.25 s apart, in 0.28 s with `out`.
- **The last-place card** (`last(e)`). Each `[role="img"]` named `t("ui-round-end.freeCard")`:
  - It appears 64 px up and 60 px left at scale 0.7 (0.12 s), and rises to 112 px up at scale 2.4 (0.36 s with `back`).
  - At `e + 1` it drops into place: x through 6 px (0.2 s with `out`) to 0 (0.14 s with `io`), y 0 and scale 1 (0.34 s with `inn`).
  - At `e + 1.34` it bumps to 1.16 (0.09 s with `out`), then back (0.14 s with `io`).
  - The bar comes at `e + 1.5`, instead of step 1's time. With no last-place card the bar keeps step 1's time.
- **End:** the bar's arrival plus 0.35 s plus 2.2 s.
- The remaining stories below. **Check:** all four commands, and "Acertou a palavra" side by side from "O pedestal cresce" to the end.

## Stories

`Animations/RoundEnd`, each one replayable:

- **Guessed:** Nina guesses AEROPORTO with four letters hidden, for +8. Five players, Davi last (the reference).
- **Guessed, prize still hidden:** one of the turning tiles is the star tile.
- **Guessed, long phrase:** twelve hidden letters, so the turns come closer together. Also checks the word box's scale for a zoomed board.
- **Completed:** Bia finds the last letter, so nothing turns, and Bia moves up a place (arrows).
- **Nobody:** everyone out. The hidden tiles turn quickly, with no chips.
- **Tied for last:** two free-card marks drop.
- **No last-place card:** a game where it doesn't apply; the bar comes after the rise.
- **Podium next:** the bar reads "Agora, o pódio".
- **Eight players:** zoomed pedestal row.

## Risks and questions

- **Found by text.** The copy's parts come from `RoundEnd`'s structure (a Pedestal's nesting, the board's grandparent). A change there stops that part from moving, and the stories show it.
- **The guesser's before height** uses the same `topScore` as after. If the guess made them the new leader, the other pedestals were relatively taller before, but only the guesser's body moves in this beat.
- **Turning tiles at the stage's scale.** The tiles turn inside the word box while it is scaled up to the stage's size, so their lift and chip offsets are scaled with it. The long-phrase story checks the chips stay under their tiles.

## Decisions for the owner

- Assumed: after a guess, each turned tile shows "+2", as in the design, even when Double, All or Nothing or Toll change the guess's real points. Why: `roundEnded` carries the hidden positions, not the guess's points. The pedestal's growth and the "+N" band show the real gain. (default)
- Assumed: with many hidden letters, a guess's tiles turn closer together, so all of them start within 1.6 s. Why: at the reference's 0.4 s each, a twelve-letter guess would add 5 s before the round end. (default)
- Assumed: pedestals rise in their final order, and changed places show only as the rank arrows popping in. There is no swap. Why: the swap needs each player's place before the round, and the copy is laid out after. (default)
- Assumed: the players row and the footer don't leave, they are gone from the first frame. Why: the turn is over, so the stage as it was can't be redrawn, and only the word and the round number travel. (default)
- Assumed: parts are found by text and accessible names, as in `anim-letter`. (default)
