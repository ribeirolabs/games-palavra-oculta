# Plan: anim-cleanup

## Goal

Nobody sees a change: every earn-card and shop animation plays exactly as before. In code, one `track` helper lives in `motion.ts`, and `anim-earn-card` finds the parts of `IncomingCard` and `StreakTray` by `data-part` name, so a markup change in those components no longer silently breaks the animation.

## Scope

- Roadmap row `anim-cleanup` (wave 6). Its Done when ends: "Any timing it adds or changes is an exported constant (owner decision 101); timings it leaves alone may stay inline."
- [Owner decision 101](owner-decisions.md): timings are exported constants in a `.ts` file, never exported from a `.tsx`.
- [anim-kit](anim-kit.md): the shared helpers in `AN/motion.ts`.
- Design `animations`: the timings, which don't change.
- Existing `data-part` convention: kebab-case names on the component (`C/Startup/Startup.tsx`), looked up with `querySelector('[data-part="…"]')` (`AN/anim-startup.tsx`, `AN/anim-letter.tsx`).

## Files owned

`src/animations/motion.ts`, `src/animations/anim-earn-card.tsx`, `src/animations/anim-shop.tsx`, `src/components/IncomingCard/IncomingCard.tsx`, `src/components/StreakTray/StreakTray.tsx`.

`anim-shop-skip` edits `anim-shop.tsx` next, so that file's diff is only the deleted helper and one import line.

## The two `track` copies differ

They are not the same function:

|              | `anim-earn-card`                                                                          | `anim-shop`                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Signature    | `track(tl, el, steps)`                                                                    | `track(play, el, from, steps)`                                                              |
| Step         | `[at, frame, easing?]`: a keyframe at an absolute time; its easing runs to the next frame | `[at, duration, to, easing]`: a move from the current value to `to`; it holds between moves |
| Starts       | at 0, holding the first frame                                                             | at the first step's `at`, `from` held before by `fill: "both"`                              |
| Instant jump | two frames at the same time                                                               | `duration: 0`, played over 1 ms so two keyframes never share offset 0 or 1                  |

**Keep `anim-shop`'s.** Its form handles jumps at the ends, and keeping it means `anim-shop.tsx` changes by only an import. `anim-earn-card` keeps its frame lists and converts them by one exact rule. A frame list `[t0, f0, e0], [t1, f1, e1], …, [tn, fn]` becomes `from = f0` with steps `[t0, t1 − t0, f1, e0], [t1, t2 − t1, f2, e1], …`. Each frame's easing moves to the step that leaves it, and a missing easing is `"linear"`. Before `t0` both forms show `f0`, so every frame lands at the same time with the same value. The only difference is a 1 ms ramp where a jump used to be instant.

## Not included

- **The other positional lookups in `anim-earn-card`.** These stay as they are: the prize tile (`WordBoard`), the hand slot (`StageFooter`), the player's name in the header, the tray found by `aria-label`, and the root of the tray copy. That root, `tray.current.firstElementChild`, gets the `zoom`, and it stays positional on purpose: it is the only child of `anim-earn-card`'s own wrapper, not a part inside the component. `WordBoard`, `StageFooter` and the header aren't owned here.
- **`anim-shop`'s positional lookups in `Shop` / `ShopBought`.** `Shop` isn't owned, and the file must stay minimal.
- **A shared `part(name)` helper.** `anim-letter` and `anim-startup` each keep their local one, because they aren't owned. `anim-earn-card` writes its selectors inline.
- **No change to the stories.** Every existing story is the check.
- **No scene-length constants.** This task changes no scene's length or keyframe times, so the timings in `anim-earn-card` and `anim-shop` stay inline (decision 101). The task that next changes `anim-shop`'s length writes its length function.

## Steps

### 1. One `track` in `motion.ts`, used by `anim-shop`

- `motion.ts`: add `export type Step = [at: number, duration: number, value: Keyframe, easing?: string]` and `export function track(play: ReturnType<typeof timeline>["play"], el, from, steps)`. The body is copied verbatim from `anim-shop.tsx`, with two changes: the easing defaults to `"linear"`, and the 1 ms jump becomes `export const JUMP = 0.001` (in seconds, next to `SHAKE`), used as `Math.max(d, JUMP)`. `JUMP` is the one timing this task adds for `anim-earn-card`, so decision 101 makes it an exported constant. The doc comment joins both originals: it holds between steps, and you use one per element and property, since with `fill: "both"` a later track covers an earlier one.
- `anim-shop.tsx`: delete the local `type Step` and `function track`, and add `track` to the existing `./motion` import. Nothing else changes. Prettier will wrap that import onto several lines. It is still an import-only change.

**Check:** all four commands. Every `Animations/Shop` story plays as on `main`.

### 2. `anim-earn-card` uses it

- `anim-earn-card.tsx`: delete the local `Timeline` and `track`, rename the local `Step` to `Frame` (`[at, frame, easing?]`), and import `track` and `Step` from `./motion`. Add one local converter that applies the rule above mechanically:

  ```ts
  /** A frame list as `track`'s `from` and steps: each frame's easing leaves it. */
  const steps = (frames: Frame[]): [Keyframe, Step[]] => [
    frames[0]![1],
    frames
      .slice(1)
      .map(([at, frame], i) => [
        frames[i]![0],
        at - frames[i]![0],
        frame,
        frames[i]![2] ?? "linear",
      ]),
  ];
  ```

  Each call becomes `track(tl.play, el, ...steps(frames))`, with its frame list unchanged. There is still exactly one `track`.

- **Joined lists.** Calls that join lists stay joined and are converted whole, for example `[[0, big], ...start, [T, big]]`, `[...shown, [T, { opacity: 1 }], [T, { opacity: 0 }]]`, `path` built from `start`, and `[...shown, ...fade]`. That way the step out of a list's last frame starts at that frame's time, with that frame's easing, and leads into the next list's first frame. No end time is copied by hand: `start` ends at 1.4 for a streak and 0.77 otherwise, and `shown` at 0.8 or 0.55, and all of these come from the lists.

**Check:** all four commands, then:

- **Keyframe diff.** In this worktree and on `main`, temporarily log every animation each `track` call creates: for each keyframe, its absolute time (`delay + offset × duration`), its value and its easing. Diff the logs for `Streak`, `Prize` and `LastPlace`. They may differ only by the 1 ms jumps listed under Risks. Remove the logging before committing.
- **Side by side with `main`:** `Streak`, `Prize`, `LastPlace`, `Steal`, `FullHandStreak`, `FullHandPrize`, `FaceDownDefense`, `Wide2560` and `Tall1440x1080`.

### 3. `data-part` names, found by name

- `StreakTray.tsx`: add `data-part="diamond"` on each `Diamond`'s `svg` and `data-part="card-slot"` on the `slots.card()` div.
- `IncomingCard.tsx`: add `data-part="veil"`, `"new-card"` (the `s.newCard()` div), `"hand-card"` (each `s.handCard()` div), `"caption"` (both caption divs) and `"mark"` (the `Mark`'s button or div).
- `anim-earn-card.tsx`: replace the positional lookups with those names:
  - `reveal` becomes `frame.current`, and the `section` becomes `choose.current`, with no `firstElementChild` step.
  - Veil: `children[0]` and `firstElementChild` become `[data-part="veil"]`.
  - The reveal's own card: `children[1]` becomes `[data-part="new-card"]`.
  - Caption: `lastElementChild` and `at(-1)` become `[data-part="caption"]`.
  - Held cards: `kids.slice(2, -1)` becomes `querySelectorAll('[data-part="hand-card"]')`.
  - Marks: each `.lastElementChild` becomes `[data-part="mark"]` inside the held card or the new card.
  - Diamonds: `copy.firstElementChild.children` becomes `copy.querySelectorAll('[data-part="diamond"]')`.
  - Slot: `copy.lastElementChild` becomes `[data-part="card-slot"]`.

**Check:** all four commands. `IncomingCard` and `StreakTray` stories look the same, and the earn-card stories play as on `main`. Grep shows no `children[`, `slice(2` or `lastElementChild` left on `IncomingCard` or `StreakTray` parts in `anim-earn-card.tsx`.

## State

None. No engine change.

## Stories

None new. The existing `Animations/Earn card` (13) and `Animations/Shop` (11) stories, plus the `IncomingCard` and `StreakTray` stories, must look and time as they do on `main`.

## Risks and questions

- **1 ms ramps.** Every instant jump in `anim-earn-card` now takes `JUMP` (1 ms), which nobody can see. These are all of them:
  - the tray copy's opacity at 1.55 s;
  - the tray's card slot at 0.8 s;
  - the star's opacity at 0.77 s;
  - the flying card's opacity at 0.8 s (streak) and at `T` (full hand);
  - the reveal and choose frames swapping at `T`;
  - the well at 3.7 s.
- **`tl.play` passed unbound.** `timeline()`'s methods close over their arrays and don't use `this`, so passing `tl.play` is safe. `anim-shop` already destructures it.
- **`data-part` on real screens.** `StreakTray` also renders in `PlayerPanel`, and `IncomingCard` in the screens. Attributes add no markup and reveal nothing, so the TV leaks nothing.
- **Open questions for the owner:** none.
