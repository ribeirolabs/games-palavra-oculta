# Plan: anim-podium

## Goal

When the game ends, the pedestals rise from last place up, each counting its score as it climbs. The winner, or every winner of a tie, rises last and lands with a shake before "Nina venceu!" appears.

## Scope

- Design `animations`, group Rodada: "Pódio" (`rd_podio`) and "Pódio com empate" (`rd_empate`), both played by `podium(…)` in `addStage('st-rodada', …)` of `docs/design/animations/index.html`.
- [rules.md](../scope/rules.md), Game end: the podium, ties share a place.
- [design/README](../design/README.md), Look: things move like objects.
- [ui-podium](ui-podium.md): `Podium` is the last frame.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.

## Files owned

From the roadmap: `src/animations/anim-podium.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-podium.stories.tsx`. No translation file: the text is `Podium`'s.

## Not included

- **No buttons.** Play again and back to the lobby are the moment's (`wire-podium`), outside the canvas on the single screen. The host can press them mid-scene, which cuts it.
- **No round end before it:** that is `anim-round-end`.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function PodiumAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws a copy of the end frame and moves its parts in. The screen under it (the podium moment) already shows the same frame, so when the layer goes nothing jumps. What it draws is frozen at mount (`useState(() => …)`).
- Parts of the copy are found by text and by the `t()` calls the component uses. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` calls `onDone`.
  - `shake(t, a)` below is `play(root.current, shake(a), t, SHAKE)`.
  - Scores count up in one `requestAnimationFrame` loop, which the cleanup cancels along with `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. The order and the rise

`src/animations/anim-podium.tsx`, for `podium`:

- **The copy:** `Podium` with `view.players` (`id`, `name`, `score`), as the moment draws it.
- **Parts of the copy:**
  - **Pedestals:** for each player, the column holding the `span` whose text is their name (names are unique). The Pedestal root is the span's grandparent, and the column its parent.
  - **Inside a pedestal:** the body is the root's third child. In the body, the score is the element whose text is the score, and the place is the element holding `t("ui-pedestal.place", { place })`.
  - **Header:** the kicker (text `t("ui-podium.gameOver")`) and the title (the header's other child).
- **The schedule:**
  - Places are computed as `Podium` does: 1 + the number of players with more points.
  - Non-winners are grouped by place, worst first. Group `k` (from 0) takes the reference's `(start, duration)` pair `[(0.9, 0.8), (2, 0.85), (3.15, 0.9), (4.5, 1.05)][k]`.
  - With more than four groups, the worst ones share the first pair, 0.1 s apart, so that the best three keep the last three pairs.
  - Winners start 0.7 s after the last group lands, for 1.7 s with `io`. With no other group (everyone tied), they start at 0.9.
  - This gives the reference's times: 0.9, 2, 3.15, 4.5 and then 6.25 for five players with one winner, and 0.9, 2, 3.15 and then 4.75 for a tie for first.
- **First frame:** the stone, the light and the diamonds are shown. The header is hidden. Every pedestal column is pushed below the frame, at translateY = 1080 − its top, divided by the row's zoom (`rect.height / offsetHeight`). Every place number is hidden, and every score reads 0.
- **"Fim de jogo" (0.25):** the kicker drops 14 px into place and fades in, in 0.4 s with `out`.
- **Each rise** (start `t`, duration `d`):
  - The column slides up to 0, with `out` for non-winners and `io` for winners.
  - Its score counts from 0 to the player's score over `d`.
  - At `t + d − 0.05` the place number fades in (0.25 s, linear).
  - At `t + d` the score bumps to 1.1 (0.1 s with `out`), then back (0.18 s with `io`).
- **Reduced motion:** `onDone` at once. The moment shows the same frame.
- **Story:** `anim-podium.stories.tsx`, title `Animations/Podium`, `layout: "fullscreen"`. Inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with `Podium` as the moment in `overlay`. After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it. Players are story data. The view is `publicView(makeState(…))` in the `podium` phase, with the event by hand.
- **Check:** all four commands. "Pódio" and "Pódio com empate" side by side: same order, same times.

### 2. The winners land

At `w + D`, where `w` and `D` are the winners' start and duration:

- `shake(w + D − 0.06, 5)`.
- Each winner's name bumps to 1.12 (0.12 s with `out`), then back (0.22 s with `io`).
- The title pops from scale 1.16 and fades in at `h = w + D + 0.3`, in 0.32 s with `out`.
- **End:** `h + 3.1`, the reference's hold.
- The remaining stories. **Check:** all four commands, and the endings side by side with the reference from "1º lugar".

## Stories

`Animations/Podium`, each one replayable:

- **One winner:** the reference's five players (Nina 52, Bia 41, Rui 33, Leo 27, Davi 19).
- **Tie for first:** Nina and Bia at 52, then 33, 27, 19.
- **Two players.**
- **Tie for third:** two pedestals rise together.
- **Eight players:** seven places below first, so the worst four share the first slot.
- **Everyone tied:** no rise before the winners.
- **Four winners:** the smaller title (`many`).

## Risks and questions

- **Found by text.** The pedestals are found by their name `span` and `Pedestal`'s nesting. A change in `Pedestal` stops that part from moving, and the stories show it.
- **Length.** With one winner and four or more places below, the scene lasts about 11 s (the reference's own length), whatever the player count. The host's buttons can cut it.

## Decisions for the owner

- Assumed: with more than four places below first, the lowest ones rise together, 0.1 s apart, in the first slot. Why: the reference has four slots. A slot per place would stretch an eight-player podium to about 14 s. (default)
- Assumed: parts are found by text, as in `anim-letter`. (default)
