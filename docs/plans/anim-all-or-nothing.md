# Plan: anim-all-or-nothing

## Goal

A played Tudo ou nada flies to "Palavra vale", which counts up to the triple, and comes back lifted. It flies to the score when it pays, knocks the round's points off when it misses, and drops when it is closed or unused. The TV and the single screen play it.

## Scope

- [cards.md](../scope/cards.md): All or Nothing, Double, Second Chance. [screens.md](../scope/screens.md): Word value.
- Design: `inbox/dev/anim-all-or-nothing.md` (its 23:21 entry replaces point 1 of 22:57) and the `ap_*` scenes in `docs/design/animations/index.html`. Times not given here are there.

## Files owned

Stories beside a file are included.

- `AN/anim-all-or-nothing.tsx`, its `.timing.ts` and `.timing.test.ts` (new)
- `AN/anim-double.tsx`, `AN/anim-letter.tsx`, `AN/Before.tsx`, `AN/motion.ts`
- `src/hooks/useRevealing.ts`, `src/hooks/useBeforeLetter.ts`
- `C/Stage/Stage.tsx` (a `data-part` on the canvas, for the shake)
- `vite.config.ts` (`test:run` also takes `src/animations/**/*.test.ts`)
- `src/fixtures/anim-double.ts`

**Depends on:** [engine-bet-events](engine-bet-events.md), for the events, `WIPED_SCENE_MS` and `DOUBLE_DROP_MS`.

## Not included

- Sound: this branch has no sound code.
- Animations on the host panel.
- A drop when a letter, X-Ray or Cut In ends the round. The hand empties as it does today.
- A glide when Segunda chance is offered: the held cards snap to their new places, as in today's letter scenes.

## Steps

One task, three commits in this order. The implementer runs one commit at a time and stops after it, so the owner can judge "Joga" live before the next. Run the four checks in AGENTS.md after each.

### 1. Joga

- The scene draws copies of the bet and the info line over the hidden real ones, so an interrupted scene leaves no wrong number.
- The path is a pure function in the timing file: a thin loop with a 30 px arc, from the card's place to the number and back to the lift. The scene plays it as one set of sampled keyframes. Its test runs in node, so the timing file doesn't import `motion.ts`, which loads components. No other card moves.
- The card never grows on the way there: in five places it is already smaller than 0.62.
- `count` runs from the old view's `wordValue` to the new one. Both already count every Double's `times`, so two go from ×4 to ×12.
- The count starts at 0.9 s, not 0.75, when the card would still cover the number (an estimate, from the first place). The number shrinks from 1.4 s, for 0.3 s.
- The copy's number becomes `inline-block`, or it can't scale, and takes the real line's final width when the count starts.
- **Check:** the path's test and the `Played*` stories. Then the owner judges "Joga" and "Joga com Dobro ao lado" at normal speed.

### 2. Paid and lost

- `flyDouble` and `dropDouble` become `flyCard` and `dropCard`, and the drop takes its distance: 68 px open, 48 px closed. The bet's swell runs on the card inside, so it runs into the flight.
- `Before` draws the old word only when asked. `anim-double` and this scene ask; `anim-letter` keeps its own board.
- Old panels, line, hand and word stay until the scene ends. In an open unused end the new line shows at once, because design lets "Palavra vale" fall as the card drops.
- **Beside a Double:** the bet's scene plays both cards, reading `doubleEnded` from the same action, and `anim-double` skips that event. Paid: the Double flies 0.3 s later, with its own bump. Closed and right: the bet drops while the Double flies. Both unused: they drop together.
- **Two Doubles** are one pile: both cards and the "×4" badge fly or drop as one, as today.
- **A wrong letter that ends the turn** stays in `anim-letter`. On `letterMissed` only, a bet that waited before and not after is lost, and drops at `WRONG_SHOWS_AT` with any Double. The new line, panels and hand show when the drop ends, as `gone` does today for a Double. `useBeforeLetter` adds `DROP` for a lost bet, with or without a Double.
- `betEndedSeconds(events)` in the timing file gives the length, Double included, to the scene, `sceneSeconds` and `showsAt`. `doubleEnded` counts 0 beside it.
- **Check:** the paid and lost stories, `Animations/Double` and `Animations/Letter`.

### 3. Wiped

- Design's beats, on the copies. At 0.35 s the copy takes the new guesses left. At 0.9 s "Palavra vale" becomes a third of the old value, so every Double still counts (×12 goes back to ×4).
- The points knocked off are the old view's `roundPoints`, doubled letters included. `count` takes the old score to the new one.
- The word's "no" moves from `anim-letter` to `motion.ts`. The shake moves the stage's canvas and the copies together.
- Everything old stays until `WIPED_SCENE_MS`, whether the player stays in, goes out or gets the Segunda chance offer. If the round ends, the old word stays covered too.
- With a `doubleEnded`, the Double drops then, and everything old stays `DOUBLE_DROP_MS` longer. Without one, it stays lifted.
- **Check:** the wiped stories, then the whole `pnpm test:stories`.

**In every scene:** reduced motion ends it at once with length 0. Undo and reload play nothing, as the queue already does.

**Looking at the motion:** a throwaway Playwright script outside the repo saves frames in headless Chrome, for looking only.

## Tests

On the path, from the first and last of three places and from five:

- **It never stops:** between its first and last 0.1 s, every 1/60 s step moves the card.
- **It goes where it should:** from the card's place to the number, ending at the lift.
- **It is a thin loop:** there and back on opposite sides of the straight line, at most 30 px away.

## Stories

**`Animations/AllOrNothing`**, with a single screen version of each scene:

- `Played`, `PlayedBesideDouble`, `PlayedBesideTwoDoubles` (56 to 168), `PlayedGainsDigit` (8 to 24), `PlayedFivePlaces`, `PlayedCrowd` (eight players), `PlayedInterrupted` (a letter called mid-scene).
- `Paid`, `PaidBesideDouble`, `RightClosed`, `RightClosedBesideDouble`. The round end counts the score once.
- `Wiped`, `WipedDoubledLetters`, `WipedOut`, `WipedWithOffer`, `WipedBesideDouble`, `WipedBesideTwoDoubles`, `WipedBesideDoubleWithOffer` (the Double stays lifted), `WipedEndsRound` (the word never shows early), `WipedCrowd`.
- `MissClosed`, `UnusedOpen`, `UnusedClosed`, `UnusedBesideDouble`.
- `Undo`, `ReducedMotion` (played and wiped).

**`Animations/Letter`:** `BetMiss` open, closed and beside a Double (they drop together), and `BetMissWithOffer`, where it stays.

## Risks and questions

- **After-miss keys** already work under the old controls (roadmap follow-up). That window grows to 1.8 s.
- No open questions here.
