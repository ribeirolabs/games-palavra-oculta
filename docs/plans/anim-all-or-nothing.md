# Plan: anim-all-or-nothing

## Goal

A played Tudo ou nada or Dobro ends with its icon: tossed to the score when it pays, knocking the round's points off when a miss wipes them, or dropping with the card when it goes unused. The TV and the single screen play it.

This replaces the plan of 2026-12-20. Playing the card, undoing it and the count are in [anim-word-value](anim-word-value.md).

## Scope

- [cards.md](../scope/cards.md): All or Nothing, Double, Second Chance. [screens.md](../scope/screens.md): Word value.
- Design: "Acerta", "Erra", "Unused end", "Guess after closing" and Double's ends in `inbox/dev/anim-all-or-nothing.md`, 2026-12-21 00:13 and 00:33, and points 1 and 2 of 00:46. Exact values are in `docs/design/animations/index.html` (`ap_*`, `db_*`).

## Files owned

Stories beside a file are included.

- `AN/anim-played-card.tsx`, its `.timing.ts` and test (new), `AN/FlyingIcon.tsx`
- `AN/anim-double.tsx` (deleted; `anim-double.stories.tsx` stays) and `AN/anim-double.timing.ts` (merged into the one above)
- Files that import from those two: `AN/anim-letter.tsx`, `AN/motion.ts`, `AN/index.tsx` (`fileFor`), `src/hooks/useRevealing.ts`, `src/hooks/useBeforeLetter.ts`, `src/fixtures/anim-double.ts`. Anything else from anim-word-value that does too.
- `K/double.ts` (the comment that names `anim-double`, only)
- `AN/anim-all-or-nothing.stories.tsx`, `AN/Before.tsx`
- `C/Stage/Stage.tsx` (a `data-part` on the canvas, for the shake)

**Depends on:** engine-bet-events (built), ui-value-icons, anim-word-value.

## Not included

- The number: `WordValue` already counts it in every case here.
- Sound, and motion on the host panel.
- A glide when Segunda chance is offered: the held cards snap to their new places, as today.

## Steps

One commit each, with the checks in AGENTS.md.

### 1. Paid and unused

- `anim-played-card` also takes `allOrNothingEnded` and `doubleEnded`, so `anim-double.tsx` goes. When both end in one action, the bet's event plays both cards and `doubleEnded` ends at once.
- As in `anim-double` today, the old panels, line, hand and word cover the real ones until the scene ends. An icon that leaves is a copy, so it doesn't follow the number.
- **Paid:** the icon is tossed to the score, which bumps without counting, because the round end counts it. The card drops from 0.2 s. `flyDouble` stays for letters until step 3, then goes. `popBadge` stays.
- **Paid with a Double:** the bet first, then the Double's icon and card 0.35 s later.
- **Closed, right guess:** the grey icon and the card drop. A Double beside them is still tossed, at once.
- **Unused, or a miss with a closed bet:** icon and card drop together, with any Double that ends too.
- **The gap:** an icon that stays after the other leaves closes it in 0.25 s, `io`, as the other leaves. One that is tossed or dropped later in the same scene doesn't slide, except after a wipe (step 2).
- **Every card** drops to 40 px under its place: 68 px from the lift, 48 px for a closed bet.
- **Two Doubles** are one pile and one icon.

### 2. Wiped

- Design's beats. The hit keeps its hard stop, the only one. The chip pulls back down and to the right first, so it never crosses the number.
- The points knocked off are the old view's `roundPoints`, doubled letters included. The score counts from the old view's to the new one's.
- The word's "no" moves from `anim-letter` to `motion.ts`. The shake moves the stage's canvas and the copies together.
- Everything old stays until `WIPED_SCENE_MS`, whether the player stays in, goes out or gets the Segunda chance offer. If the round ends, the old word stays covered too.
- **With a Double:** its icon closes the gap at 0.35 s, as the chip leaves. If the Double ends too, its card and icon drop at `WIPED_SCENE_MS`, for `DOUBLE_DROP_MS`. With the offer it stays lifted.

### 3. Letters that end the turn or the round

- **A wrong letter:** a bet that waited before and not after drops with its icon at 1.2 s, beside any Double. The new line, panels and hand show when the drop ends.
- **A letter that completes the word:** the Double's icon is tossed so that it lands with the first tile's points, at 2.35 s, as the card does today. Its card drops 0.2 s after the toss starts.
- **An X-Ray that completes it without scoring:** what waited stays until the round end covers it, as today.
- **A bet still waiting when a letter completes the word** drops with its icon 0.35 s after the last tile starts to turn. An open one drops in gold, with no turn to grey. The number doesn't count, and a Double beside it is still tossed. The old hand and line stay until both are gone.
- **Check:** the whole `pnpm test:stories`.

**In every scene:** reduced motion ends it at once, with length 0. An undo or a reload plays nothing.

## The clocks and the waits

No engine constant changes.

- **`WIPED_SCENE_MS` (1.8 s)** still fits: the points are gone at 1.45 s, the chip at 1.52 s and the score settles at 1.63 s.
- **`DOUBLE_DROP_MS` (0.35 s)** still fits: icon and card drop together in exactly that. The count takes 0.8 s, and `WordValue` finishes it on the real line, over the next turn.
- **Right guess:** one function in the timing file gives the length: 0.79 s for one icon (0.95 s today), 1.14 s for two. The scene, `useRevealing` and `useBeforeLetter` all use it, so the full-hand choice and the host's line wait for the second icon. `doubleEnded` counts 0 beside a bet.
- **`useBeforeLetter`** also adds the drop for a bet lost with a wrong letter, and waits for `allOrNothingEnded`.

## Tests

On the length function, in node:

- **Paid bet:** 0.79 s, and 1.14 s with a Double, however many Doubles.
- **Double alone:** 0.79 s paid, 0.35 s unused.
- **Closed bet and right:** 0.35 s, and 0.79 s with a Double.
- **Unused bet, or a closed miss:** 0.35 s, alone or with a Double.
- **Wiped:** `WIPED_SCENE_MS`, plus `DOUBLE_DROP_MS` only when the Double ends too.
- **`doubleEnded`:** 0 beside a bet's end in the same action, never without one.

On the scenes' beats, which the timing file exports: the wipe's last one is no later than `WIPED_SCENE_MS`, and the drop's no later than `DOUBLE_DROP_MS`.

## Stories

**`Animations/AllOrNothing`**, with a single screen version of each scene:

- `Paid`, `PaidBesideDouble`, `PaidBesideTwoDoubles`, `PaidFullHandChoice` (the choice waits for both icons), `RightClosed`, `RightClosedBesideDouble`. The round end counts the score once.
- `Wiped`, `WipedDoubledLetters`, `WipedOut`, `WipedWithOffer`, `WipedBesideDouble`, `WipedBesideTwoDoubles`, `WipedBesideDoubleWithOffer`, `WipedEndsRound` (the word never shows early, and the number doesn't count), `WipedCrowd`.
- `MissClosed`, `MissClosedWithOffer` (a Double stays), `UnusedOpen`, `UnusedClosed`, `UnusedBesideDouble`.
- `ReducedMotion` (paid and wiped).

**`Animations/Letter`:** `BetMiss` open, closed and beside a Double, `BetMissWithOffer`, where it stays, `BetCompletes` (gold, no count) and `BetCompletesBesideDouble`.

**Must change:** `Double/WordHit*` and `Letter/DoubleHitCompletes*` wait for the card to reach the score. Now the icon does, while the card drops.

## Risks and questions

- **After-miss keys** already work under the old controls (roadmap follow-up). That window grows to 1.8 s.
- **ui-tile-points** changes the same Double moments and `anim-letter`, so it should start after this merges.
- No open questions.
