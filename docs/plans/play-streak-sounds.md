# play-streak-sounds

**Goal:** The room hears each new streak diamond land, one note higher than the last, and a small fanfare when a full streak gives its card.

**Scope:** [technical.md](../scope/technical.md) (Sound), [rules.md](../scope/rules.md#streaks) (Streaks) and [sounds.md](../design/sounds.md) (the streak rows and [Streak steps](../design/sounds.md#streak-steps)). It extends [play-sounds](play-sounds.md) and has no roadmap entry.

## Decisions to approve

1. **No diamond on the TV, no `streak-step`.** This covers X-Ray, the shop, a letter that ends the round (the tray is gone) and a streak filled when no card is left.
2. **`streak-full` plays for every streak card,** as its row says. After the round's last letter or a right word guess there is no tray, so it sounds as the card pops in.
3. **With reduced motion, `streak-step` keeps its diamond's speed,** since that says which diamond it is.

4. **The streak card plays `card-turn` as it turns over.** The owner added this after hearing the first three. With reduced motion the card doesn't turn, so it adds no sound.
5. **A new diamond stays empty until it lands,** as the design's animation does. The owner saw it full from the start of the letter.

## Files owned

`src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useRevealing.ts`, `src/hooks/useSounds.stories.tsx`, `src/animations/anim-earn-card.timing.ts`, `src/animations/anim-earn-card.tsx`, `src/animations/anim-letter.tsx`, `src/animations/anim-letter.stories.tsx`, `docs/design/sounds.md`

## Not included

`click` and the round end's sounds. Until those exist, a guess that fills the streak is silent until its card.

## Steps

### 1. Share the time

Move the first diamond's 0.4 from `anim-earn-card.tsx` to `anim-earn-card.timing.ts` as `DIAMONDS_LIGHT_AT`. The diamond's other two frames count from it.

Check: the earn-card stories pass, with no time changed.

### 2. The sounds

In `cues.ts`, add both names. `soundsFor` keeps its shape but takes the whole `PublicView`; `useSounds.ts` already passes it.

- **`letterRevealed`** adds `streak-step` at `letterSteps(...).diamondAt`, with the diamond's speed from `steps`. The diamond is `settings.streakLength` if `view.events` has a `cardEarned` from `streak`, because the engine has already reset the streak. Otherwise it is the `streak` of `event.player`, who is always the turn's player: a Cut In only guesses the word. There is none when that is 0 or `null`, when `turn` is `null`, or when `lastActionType` is `choosePosition`.
- **`cardEarned` from `streak`** gives `streak-full` at the length of the scenes before it, plus `DIAMONDS_LIGHT_AT`. A letter comes before it, or a right guess's `roundEnded`, sometimes after `doubleEnded`. `sceneSeconds` in `useRevealing.ts` already has all three, so export it and add up the events with a lower id. Other sources stay silent.
- **Reduced motion** keeps the first cue of each name, with its own speed, at 0. The other sounds' first cue already has speed 1.

Update the stories' expected lines. In `sounds.md`, update "The game plays only the right and the wrong letter so far" and add the three decisions.

### 3. Check by ear

With `pnpm dev`, a split game and the TV open, on a streak of 3:

1. Call three right letters: each diamond is higher, and the fanfare starts as the diamonds light up.
2. Fill a streak and undo before the card's scene: no fanfare. Repeat with the menu.
3. Fill a streak with a right word guess: the fanfare comes with the card, after the results.
4. End a round with a letter: no diamond lands on the TV and no step sounds.
5. Turn on reduced motion and fill a streak: the sounds together aren't harsh.

Then run every check in `AGENTS.md`.

## Secrets

`streak-full` is the same whatever the card is, and both sounds only repeat what the TV shows.

## Tests

`cues.test.ts`. Streak cases use real engine states through `hostView`; "no card left" and the shop can be hand-made views. The `hear` helper passes only a `prizePosition` today, so it starts from a real view too.

- Streak 0 to 1, one copy: `streak-step` at 2.6, speed 1. Two copies: 2.9.
- Lengths 3, 4 and 5: each diamond has its speed, and the last is 1.26, 1.5 and 1.68.
- Star letter, one copy: 2.5.
- Filled streak, two copies: `streak-step` at 2.9 and `streak-full` at 4.4.
- The same with a full hand: the same times. With a prize card too: 2.8 and 4.3, since a star letter's diamond comes sooner, and nothing for the prize.
- Cursed letter: `streak-step`, no `points-up`.
- Streak of 1 carried by a guess, then a letter: speed 1.12.
- X-Ray with a streak of 2: no `streak-step`.
- Shop on: neither.
- Filled with no card left: neither.
- Letter that ends the round: no `streak-step`. If it also fills the streak, only `streak-full`, at the letter's length plus 0.4.
- Right guess that fills the streak: `streak-full` at `roundEndSteps(...).length` plus 0.4. With an active Double, `doubleEndedSeconds(true)` later still.
- Wrong letter, and cards from other sources: neither.
- Reduced motion, filled streak: each sound once at 0, `streak-step` at 1.26. A right guess: `streak-full` at 0.

## Stories

`Hooks/useSounds`:

- **Rules:** R fills the streak, so its line gains `streak-step 2.9 x1.26, streak-full 4.4 x1`. The menu, undo, a new letter and unmounting already stop that line, `streak-full` included. P is the next streak's first diamond (`2.6 x1`). E ends the round and gains nothing.
- **ReducedMotion:** the line gains `streak-step 0 x1.26, streak-full 0 x1`.

## Risks

With reduced motion, five sounds start together when a streak fills, which may be too loud. If the check by ear shows that, ask the owner.
