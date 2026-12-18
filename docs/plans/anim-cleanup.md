# Plan: anim-cleanup

## Goal

Nobody sees a change: every earn-card and shop animation plays exactly as before. In code, one `track` helper lives in `motion.ts`, and `anim-earn-card` finds the parts of `IncomingCard` and `StreakTray` by `data-part` name, so a markup change in those components no longer silently breaks the animation. The earn-card scene's lengths become exported constants that other code can wait on.

## Scope

- Roadmap row `anim-cleanup` (wave 6). Its Done when ends: "Its scene lengths come from exported constants (owner decision 101)."
- [Owner decision 101](owner-decisions.md): a fixed-length animation exports its timings as constants. A scene that grows with the event exports its step constants and a function of them.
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
- **Only scene lengths become constants.** The row asks for scene lengths, so the keyframe times inside a scene and `track`'s 1 ms jump stay as they are. A jump never sets a scene's length: the `onDone` times are separate and later.
- **`anim-shop`'s length.** It stays as it is until the open question below is answered.

## Steps

### 1. One `track` in `motion.ts`, used by `anim-shop`

- `motion.ts`: add `export type Step = [at: number, duration: number, value: Keyframe, easing?: string]` and `export function track(play: ReturnType<typeof timeline>["play"], el, from, steps)`. The body is copied verbatim from `anim-shop.tsx`, with the easing defaulting to `"linear"`. The doc comment joins both originals: it holds between steps, and you use one per element and property, since with `fill: "both"` a later track covers an earlier one.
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

### 4. The earn-card scene's lengths as exported constants

`anim-earn-card.tsx` exports these, in seconds, with the same values as today. Each is a number or a sum of numbers, which the lint rule `react-refresh/only-export-components` (set to error, with `allowConstantExport`) allows next to the component.

| Constant                     | Value                                                 | Replaces                                                                             |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `EARN_CARD_STREAK`           | `4.45`                                                | `onDone` of a streak card that goes to the hand                                      |
| `EARN_CARD`                  | `4.55`                                                | `onDone` of any other card that goes to the hand (prize, last place, steal, capture) |
| `EARN_CARD_CHOOSE_AT_STREAK` | `2.85`                                                | `T` with a streak: the choose step takes over                                        |
| `EARN_CARD_CHOOSE_AT`        | `2.65`                                                | `T` otherwise                                                                        |
| `EARN_CARD_CHOOSE_ENTER`     | `1.2`                                                 | the choose step's entrance after `T`                                                 |
| `EARN_CARD_FULL_HAND_STREAK` | `EARN_CARD_CHOOSE_AT_STREAK + EARN_CARD_CHOOSE_ENTER` | `T + 1.2` with a streak (4.05)                                                       |
| `EARN_CARD_FULL_HAND`        | `EARN_CARD_CHOOSE_AT + EARN_CARD_CHOOSE_ENTER`        | `T + 1.2` otherwise (3.85)                                                           |
| `EARN_CARD_STILL`            | `1.5`                                                 | the reduced-motion hold, when the hand isn't full                                    |

A doc comment above them states the lengths that need no constant. With reduced motion and a full hand the scene ends at once, because the choose step is already on the screen. The `start` and `shop` sources play nothing.

**Check:** all four commands, with no lint error. A grep finds no bare `4.45`, `4.55`, `2.85`, `2.65`, `1.2` or `1.5` left in an `onDone` time or in `T`. The earn-card stories end when they do on `main`.

## State

None. No engine change.

## Stories

None new. The existing `Animations/Earn card` (13) and `Animations/Shop` (11) stories, plus the `IncomingCard` and `StreakTray` stories, must look and time as they do on `main`.

## Risks and questions

- **1 ms ramps.** Every instant jump in `anim-earn-card` now takes 1 ms, which nobody can see. These are all of them:
  - the tray copy's opacity at 1.55 s;
  - the tray's card slot at 0.8 s;
  - the star's opacity at 0.77 s;
  - the flying card's opacity at 0.8 s (streak) and at `T` (full hand);
  - the reveal and choose frames swapping at `T`;
  - the well at 3.7 s.
- **`tl.play` passed unbound.** `timeline()`'s methods close over their arrays and don't use `this`, so passing `tl.play` is safe. `anim-shop` already destructures it.
- **`data-part` on real screens.** `StreakTray` also renders in `PlayerPanel`, and `IncomingCard` in the screens. Attributes add no markup and reveal nothing, so the TV leaks nothing.
- **The streak timings depend on the DOM.** `anim-earn-card` uses the streak timings only when it finds the real tray. A streak card with no tray on the screen plays the other timings, so code that picks a constant by `source` alone would be off by 0.1 to 0.2 s there.
- **Importing a constant pulls in the animation file.** `AN/index.tsx` loads `anim-*.tsx` through `import.meta.glob`. A later screen or timer that imports `EARN_CARD` loads `anim-earn-card.tsx` eagerly, and Vite may warn about it. Nothing imports these constants yet.

## Open question for the owner

**Does decision 101 cover `anim-shop`'s length in this task, and where does its function go?** "Its scene lengths" could include `anim-shop`, the other animation this task touches. Its length grows with the event: it ends at `q + 1.1`, built from the full hand, the price × 0.13 s count, whether a next buyer follows, and a defense. Under decision 101 that needs step constants plus a function of them. Two things make this unclear:

- **Lint.** The function can't be exported from `anim-shop.tsx`: `only-export-components` is an error for a function exported next to the component.
- **`anim-shop-skip`.** It edits `anim-shop.tsx` next, owns the hand-over "at the end of its scene", and carries the same Done-when sentence.

The options are:

- **(a)** Leave `anim-shop`'s length to `anim-shop-skip`. This keeps the `anim-shop.tsx` diff import-only. This plan assumes (a) until you answer.
- **(b)** Do it here, with the step constants exported from `anim-shop.tsx` and `shopLength({ full, price, next, defense })` in a new non-component file such as `AN/anim-shop.timing.ts`. The roadmap would need to add that file to this row, and `anim-shop.tsx` gets about 10 changed lines (the `a`…`q` chain and the `after`).
- **(c)** Like (b), but with the function in `motion.ts`, which this task owns. That mixes one scene's timings into the shared helpers.

The same lint limit will reach every other wave-6 animation whose scene grows with the event, so the answer could set the rule for all of them.
