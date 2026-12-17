# Plan: anim-letter

## Goal

A right letter drops onto its key, which turns green, and each matching tile lifts, turns over and sends the points it scored ("+1", "+2" under Double, "+0" when cursed) into the player's score. A star tile leaves its star floating for the prize card. A wrong letter turns its key red while the word shakes "no" and the wrong-letter counter flashes.

## Scope

- Design `animations`, group Na vez, scenes "Letra certa" (`certa`), "Letra errada" (`errada`) and "Letra com estrela" (`estrela`) in `addStage('st-ataque', …)` of `docs/design/animations/index.html`. The timings below come from their `to(...)` calls.
- [design/README](../design/README.md), Look: things move like objects, and the same object travels instead of fading out and in.
- [app-animations](app-animations.md): the registry plays `letterRevealed` and `letterMissed` with this file's default export.
- [rules.md](../scope/rules.md), Scoring: "1 point for each position it reveals". [cards.md](../scope/cards.md):
  - **X-Ray:** a letter that appears once scores nothing, and revealing the prize position loses its card.
  - **Curse:** the next correct letter earns no points.
  - **Double:** the next letter scores double.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- [engine-event-details](engine-event-details.md): `letterRevealed.points`.

## Files owned

From the roadmap: `src/animations/anim-letter.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-letter.stories.tsx`. No translation file: the only text is the points number.

The plan reads `WordBoard`, `Alphabet`, `PlayerPanel`, `StreakTray` and `RoundInfo` without changing them. See Decisions for the handles it would rather have.

## Not included

- **No prize card.** The star stops floating above its tile. The card that grows out of it is `anim-earn-card` (source `"prize"`), which starts from that spot.
- **No streak card.** A streak that completes plays its card in `anim-earn-card`.
- **No streak on a miss.** The reference empties one diamond, but the view after a miss doesn't say how many were full (see Decisions).
- **No admin animation.** The admin has no stage.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function LetterAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws copies with the existing components, in the state before the event, and moves their parts. The screen under it already shows the state after, so when the layer goes nothing jumps. What it draws is frozen at mount (`useState(() => …)`).
- Real screen parts are looked up from `partsRoot(root.current)`, by the accessible names the components already render, built with the same `t()` calls. A part that isn't found doesn't move, and nothing throws. Boxes are measured with `toLayer(el, root.current)`.
- One `useLayoutEffect` (the first paint is already the "before" frame) runs one `timeline()`:
  - `play` makes the moves, each animating its own property (`translate`, `rotate`, `scale`, `opacity`).
  - `after` handles the mid-turn swaps and `onDone` at the scene's end.
  - The cleanup calls `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. Right letter

`src/animations/anim-letter.tsx`, for `letterRevealed`. Reference times with n positions in event order, `j` from 0, and `t_j = 1 + 0.3·j`:

- **Copies, on mount:**
  - **Board copy:** a `WordBoard look="stage"` over the real board, which is `[role="group"][aria-label=t("ui-word.board")]`. It uses the board's measured box and `maxWidth` set to its measured width, so the zoom matches. Its tiles are a state array that starts as `view.tiles` with every event position set to `null`. Tile `k` of the board is the k-th `[role="img"]` inside it (spaces and hyphens have none).
  - **Key cover:** an unused key, `<div className={key({ size: "stage", state: "unused", clickable })}>` from `Alphabet/variants`, over the real key `[aria-label=t("ui-alphabet.correct", { letter })]`. `clickable` is set when the alphabet has buttons (the single screen).
- **The letter drops (0.4):** the token is a `key({ state: "correct" })` copy on the key. It goes from scale 1.9 and opacity 0 to 1, in 0.28 s with `inn`. At 0.68 the cover hides, and a gold ring (`border-8 border-gold-260 rounded-[44px]`, 372×504 at scale 0.24, centered on the key) grows ×1.35 and fades out in 0.45 s with `out`. The token stays until the end, since it matches the real key.
- **The tiles turn (each `t_j`):**
  - The tile's wrapper (the `[role="img"]`'s parent, keyed by index) lifts 34 px in 0.25 s with `out`.
  - It turns with `transform: perspective(1400px) rotateY(…)` keyframes 0 → 90deg, then −90deg → 0, over 0.5 s with `io`. A state update at `t_j + 0.25` puts the letter in the copy, edge-on, so the new face never shows mirrored.
  - It drops back at `t_j + 0.3`, in 0.3 s with `io`.
- **Points (each `t_j`):** each tile's share is `p = event.points / n`. That is 1 normally, 2 under Double and 0 when cursed. If it isn't a whole number (no card does that today), only the last tile gets a chip, with `event.points`.
  - The chip is a gold "+{p}" (`font-ui`, 84 px, `text-gold-260`, the theme's text shadow). At `t_j + 0.45` it appears centered over the tile's visible strip, 71 px right of its left edge and 53 px above its top, from scale 0.6 to 1 in 0.2 s with `back`.
  - At `t_j + 0.85` it flies to the score in 0.5 s with `io`, ending at scale 0.55. It is gone at `t_j + 1.3`.
  - At `t_j + 1.34` the real score bumps from 1.35 to 1 in 0.25 s with `out`, and the real gain bumps from 1.25 to 1. The gain is `[role="img"][aria-label=t("ui-player-panel.roundPoints", { n })]` with the player's `roundPoints`, and the score is its `previousElementSibling` (TV layout).
  - **With `p = 0`** (Curse, or an X-Ray letter found once): the chips show "+0" and don't fly. At `t_j + 0.85` they fade where they are (0.3 s), and nothing bumps.
- **The word's value (each `t_j + 0.25`):** the real "Palavra vale" span bumps from 1.18 to 1 in 0.25 s with `out`. It is the span whose text starts with `t("ui-round-info.worth")`.
- **Streak (`g = t_{n−1} + 1.6`, 2.9 with two tiles):** the real tray is `[role="img"][aria-label=t("ui-streak-tray.label", { count, length })]`. Its diamond `count − 1` pops from 2 to 1 in 0.3 s with `out`. There is no diamond when `streak` is `null` (shop on) or 0 (a streak card follows, played by `anim-earn-card`).
- **End:** `g + 1.1`, which is 4.0 s with two tiles, as the reference's last hold.
- **X-Ray** (`view.lastActionType === "choosePosition"`): the same, with the event's points (so "+0" for a letter found once) and no streak diamond (cards.md). An X-Ray never floats the star: its event always has `prize: false`. If it reveals the prize position, that tile's star turns away with the tile, as the prize is lost.
- **Reduced motion:** `onDone` at once. The screen already shows the letter.

`anim-letter.stories.tsx`, title `Animations/Letter`, `layout: "fullscreen"`, in a 1920×1080 box:

- A story-only `TvStage` draws, inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with the after view: `PlayerRow` of `PlayerPanel layout="tv"` (the current one with `StreakTray`), `WordBoard`, `RoundInfo` and `StageFooter`. After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. A "Replay" button (developer text) remounts it through a `key`.
- Each after view is `publicView(reduce(makeState(…), { type: "callLetter", letter, now: 0, seed: 1 }))`, so the event is the engine's own (`src/engine/reduce.ts`, `src/engine/view.ts`, `src/fixtures`). The X-Ray, Curse and Double stories build their event by hand, with its `points`.
- This step adds the right-letter stories.

**Check:** all four commands. In `pnpm storybook`, check side by side with "Letra certa" at ½× and ¼× speed: same beats, same times. When the layer goes, nothing on the stage moves.

### 2. Wrong letter

`anim-letter.tsx`, for `letterMissed`:

- **The letter drops (0.4):** as in step 1, with `key({ state: "wrong" })` over the real key `[aria-label=t("ui-alphabet.wrong", { letter })]`. There is no ring.
- **The word says no (0.75):** the real board's `translate` x goes through 16, −13, 9, −5 and 0 px, 0.07 s each with `io`.
- **One chance less (1.3):** only when `settings.maxWrongLetters` isn't null. It acts on the count `span` of the real counter `[role="img"][aria-label=t("ui-player-panel.wrongLetters", { left, max })]`. The span goes from scale 1.7 to 1 in 0.35 s with `out`, and it holds `color: var(--color-wrong-245)` until 2.2. That is the theme red nearest the reference's `#f08a76`.
- **End:** 3.0 s.
- **Reduced motion:** `onDone` at once.
- The wrong-letter stories.
- **Check:** all four commands, and the stories side by side with "Letra errada".

### 3. The star

`anim-letter.tsx`, when `event.prize`:

- The board copy's prize tile is the hidden prize tile (purple, star in the oval).
- **The star comes loose (prize position's `t_j`):**
  - The tile's own star hides.
  - A star copy takes its place. It is a 150×150 `svg` with `viewBox="0 26.5 100 100"` and the polygon of `WordBoard.tsx`'s `starPoints` (copied there, since it isn't exported), filled as `tile({ state: "hiddenPrize" }).oval()`. It starts centered on the tile's oval.
  - It rises to center (tile left + 84, tile top − 43) at scale 1.12 and 72deg, in 0.5 s with `out`. Then it sinks 10 px in 0.5 s with `io`, and stays there to the end. Offsets scale with the board's zoom (measured tile width ÷ 278).
- That position's chip sits one tile to the left (−142 px), as in the reference, because the star is above its own tile.
- **End:** as step 1. It ends within 0.1 s of the reference's 2.5 s diamond, and the reference's "Vira uma carta" is `anim-earn-card`.

The remaining stories below. Check: all four commands, and the star stories side by side with "Letra com estrela". The star must end where `anim-earn-card` starts it: centered at (tile left + 84, tile top − 33), scale 1.12, 72deg.

## Stories

`Animations/Letter`, each one replayable:

- **Right:** "R" at two positions of a nine-letter word (the reference).
- **Right, one tile** and **Right, four tiles.**
- **Wrong:** with a letter limit (counter flashes).
- **Wrong, no limit:** no counter.
- **Star:** the prize letter at one position.
- **Star, twice:** the prize letter at two positions.
- **Cursed:** two tiles, two "+0" chips that fade, no score bump, a diamond.
- **Double:** two tiles, two "+2" chips.
- **X-Ray, two tiles:** two "+1" chips, no diamond.
- **X-Ray, one tile:** one "+0" chip.
- **X-Ray on the prize position:** the star turns away with its tile and doesn't float.
- **Shop on:** no streak tray, no diamond.
- **Long phrase:** "pão de queijo com café", where the board is zoomed and the copy must line up.
- **Eight players:** small panels, so the chips find the right score.
- **Single screen:** clickable alphabet, so the cover is a clickable key.

## Risks and questions

- **Found by name.** If a component changes its label or nesting (the gain's sibling is the score), that part stops moving. Nothing breaks, but the scene loses a beat. Each story shows it.
- **Board copy alignment.** The copy relies on `WordBoard` laying out the same tiles the same way at the same `maxWidth`. The long-phrase story checks it.

## Decisions for the owner

- Assumed: a letter that scores nothing (Curse, an X-Ray letter found once) shows "+0" chips that fade in place. Why: showing the real 0 tells the room the curse bit. No chip at all would look like a missed beat. (default)
- Assumed: the score shows its new value from the first frame, and the chips land on it and bump it, with no counting. Why: the real score is already the new one, and covering it would need the old value, which the view doesn't have. (default)
- Assumed: a wrong letter doesn't empty a streak diamond. Why: the view after a miss doesn't say how many were full. (default)
- Assumed: the new streak diamond is already full before it pops. Why: it is the real tray. A covering copy would hide the pop's small early flash at the cost of another lookup. (default)
- Assumed: parts are found by their accessible names, with no `data-part` handles. Why: this task owns only its own file. A small task adding `data-part` to `WordBoard`, `Alphabet`, `PlayerPanel` and `StreakTray` (as `ui-startup` did for `Startup`) would make every `anim-*` sturdier. (default)
