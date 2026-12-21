# Plan: anim-double

## Goal

A Double lifts when played, flies to the score when its letter or word is right, and drops when it is wrong or unused. Both stage screens play it: the TV and the single screen.

## Scope

- [cards.md](../scope/cards.md): Double. [Owner decisions](owner-decisions.md) 105 to 108.
- Design: the motion notes in `inbox/dev/ui-double-waiting.md`, with `tv-double-waiting` and `tv-double-waiting-two`.

The scenes find the pile and the badge by the `data-part` names `ui-double-waiting` adds. The events and `waitingDouble` come from [engine-double-waiting](engine-double-waiting.md), and the lifted card from [ui-double-waiting](ui-double-waiting.md).

## Files owned

Stories beside a file are included. `AN/` is the roadmap's abbreviation.

- `AN/anim-double.tsx` and `AN/anim-double.timing.ts` (new)
- `AN/Before.tsx` (new: `anim-letter`'s copy of the old panels, line and hand, moved out to share it)
- `AN/anim-letter.tsx`
- `AN/anim-round-end.tsx` (its count-up loop only, moved out)
- `AN/motion.ts` (that loop)
- `src/hooks/useRevealing.ts`

`anim-letter.timing.ts`, `anim-earn-card.timing.ts` and `anim-round-end.timing.ts` don't change, and neither does `AN/index.tsx`: its `fileFor` entries came with the engine task.

**Depends on:** engine-double-waiting, ui-double-waiting. No task in the roadmap owns these files now.

## Not included

- Animations on the host panel.
- A drop when the round ends another way. The results cover the hand.
- The round end's fixed "+2" per tile, which is a follow-up.

## Steps

### 1. Playing it (`doublePlayed`)

- The real card lifts 28 px in 0.25 s, `out`. Design gave no length, so this is a tile's lift.
- Its badge pops from 0.6 to 1, `back`, in 0.24 s, starting 0.1 s after the lift.
- A second Double slides in behind the first in 0.3 s, `out`, and the badge pops again as "×4".
- `anim-double.timing.ts` holds these numbers and those of the two shared moves below.
- **Check:** the `Played` and `SecondPlayed` stories.

### 2. Letters and X-Ray (inside `anim-letter`)

The scene acts when `waitingDouble` was set before and is `null` after. The old hand's copy then stays over the real hand until the Double is gone, so the slots close only after it.

- **Hit** (`points` above 0): the badge goes from 1 to 1.2 and back in 0.2 s. The card then flies to the score with the first points chip, fades on arrival, and the score counts up from the old number. An X-Ray that scores does the same, even for a cursed player.
- **Cursed letter** (`points` is 0): the card drops as the letter shows its result, with no badge pop.
- **Miss:** the card drops once the word has said no.
- **The drop:** 40 px below its slot, fading with its badge, in 0.35 s, `in`.
- **An X-Ray that scores nothing:** nothing happens to the card. If it shows the last hidden letter, the round ends and `waitingDouble` is `null` with 0 points, like a cursed letter. Tell them apart by `lastActionType` `choosePosition`: no drop.
- **The letter scene doesn't get longer.** The flight lands at 2.35 s, and a right letter's scene lasts at least 3.6 s. A cursed drop ends at 1.03 s. A miss's drop ends at 1.55 s, and its scene lasts 3 s. So `useRevealing` needs no letter case.
- **The count-up is shorter here** than the round end's 1.1 s, which would end only 0.15 s before the shortest scene does. `anim-double.timing.ts` holds its length.
- **Hold the old view longer when a Double is used.** On a miss, the old hand stays, and the after-miss prompt and Cut In tabs stay hidden, until 1.55 s instead of 1.2 s. On a hit, the old score stays until 2.35 s instead of 0.68 s.
- **Check:** the letter stories, and that a card earned by the same letter still lands after the Double has left.

### 3. Word guesses and turn ends (`doubleEnded`)

- **Right guess:** the state has already ended the round, so the scene draws the old panels, hand and word over the stage. The badge pops, the card flies to the score and fades there, and the score bumps but keeps its old number.
- **The score counts up once.** `anim-round-end` plays next and still counts from `score - roundPoints` to `score`.
- **Wrong guess or unused turn:** the old panels and hand cover the new ones until the drop ends, then the next player's hand shows. The after-miss and Cut In offers stay hidden until then, as in `anim-letter`.
- **A wrong guess that ends the round** also keeps the old word covered, because the state already shows the whole word.
- **`sceneSeconds`** in `useRevealing` gets a `doubleEnded` case, with the length from `anim-double.timing.ts` for `scored` true or false. The next choice and the podium's Enter then wait for it. `doublePlayed` stays 0, because nothing waits for it.
- **Check:** the word and turn-end stories.

### Both letters and guesses

- **Reduced motion:** every scene ends at once, and `sceneSeconds` returns 0.
- **Undo and reload:** nothing plays. The queue skips events seen on mount, and an undo has none.

After each step, run the four checks in AGENTS.md.

## Stories

**`Animations/Double`**

- `Played`, `SecondPlayed` (×4).
- `WordHit` and `WordHitTwo`, then the round end, with the score counted once.
- `WordMiss`, and one that ends the round without showing the word early.
- `WordMissWithOffer`: the after-miss offer appears only after the drop.
- `UnusedTurnEnd`: the next hand appears only after the drop. Also with two waiting.
- `Undo`: the lifted card comes back with no movement.
- `ReducedMotion`.

**`Animations/Letter`**

- A hit, a ×4 hit, and a hit on the star that also earns a card.
- A hit that completes the word, then the round end.
- A miss, and a cursed letter.
- An X-Ray that scores, one that scores for a cursed player, one that scores nothing, and one that scores nothing and ends the round.

**`Animations/RoundEnd`** plays as before, with its loop now in `motion.ts`.

Stories that check an order wait for the part to appear, not for a fixed time.

## Risks and questions

- **The score on a letter hit.** The real score already shows the new number once the letter lands, so the scene must cover it with the old one until the card arrives.
- **A completed word.** The round is over in the state, so the footer is empty under the letter scene. The old hand's copy must still find its place.
- No open questions.
