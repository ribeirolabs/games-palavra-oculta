# sound-word-wrong

**Goal:** The room hears three falling drum hits as soon as a word guess is wrong, a bigger relative of the wrong letter. The turn's plate waits 0.6 s for them.

**Scope:** [technical.md](../scope/technical.md) (Sound), [rules.md](../scope/rules.md) (Turns, Round end), [cards.md](../scope/cards.md) (Cut In, Second Chance, Extra Life, All or Nothing) and [sounds.md](../design/sounds.md) (the "Wrong word guess" row, Notes for wiring). It extends [play-sounds](play-sounds.md), [sound-turn-change](sound-turn-change.md) and [anim-turn-change](anim-turn-change.md). On 2026-12-21 the owner picked version 7 and asked for the plate to wait.

**Design:** "Depois de um chute errado" (`#vz_erra`, `VZ.guess`) in [the animations](../design/animations/index.html), approved in the design inbox on 2026-12-21. The word doesn't shake.

## When it plays

`word-wrong` plays at once, once, whenever a player's count of wrong guesses goes up. Times are seconds from the guess.

| Case                                                | `word-wrong` | The plate leaves                                                  |
| --------------------------------------------------- | ------------ | ----------------------------------------------------------------- |
| Typed guess the game checks, or one the host judges | 0            | 0.6, so `turn-slide` is at 0.6 and `turn-change` at 1.15          |
| A Double or a bet ends too                          | 0            | After the longer of 0.6 and that card's end (`endedSeconds`)      |
| Nobody else is in, so the same player goes again    | 0            | Their bar refills after 0.6 or that end. No turn sounds           |
| Second Chance can be played                         | 0            | Only once the pause ends, as today, with no extra wait            |
| Cut In                                              | 0            | It doesn't: the turn stays                                        |
| The guess puts the player out                       | 0            | 0.6, or no plate if the round ends, which starts at once as today |
| Undo, a new round, a player joining or leaving      | None         | As today. An undo during the wait slides nothing                  |
| Reduced motion                                      | 0            | No wait. `turn-change` is at 0 too, as after a wrong letter       |

During the wait only the guesses left change, at 0. The old player keeps the plate, the panel, the stopped bar, the hand and the controls. The admin's wood waits the same 0.6 s, then slides in its own 0.3 s.

## Files owned

`src/sounds/word-wrong.mp3`, `src/sounds/cues.ts`, `src/hooks/useSounds.ts`, `src/animations/turn-slide.timing.ts`, `src/hooks/useBeforeLetter.ts`, `src/animations/mark-exit.timing.ts`, `src/animations/word-value.timing.ts`, `src/screens/admin/AdminScreen.tsx`, their tests and stories, `tools/sound-test/word-wrong.json`, `docs/design/sounds.md`

## Not included

`word-right`, `round-nobody`, and any engine change: the engine has no event for a wrong guess, so it is read from two views.

## Steps

### 1. Who missed, and the wait

In `turn-slide.timing.ts`:

- `SLIDE.guess: 0.6`.
- `missedGuess(before, view): PlayerId | null`: the player in both views whose `wrongGuesses` went up, when both have the same `roundNumber`. An undo or a new round lowers the count, and the round check keeps the undo of a new round silent, since that brings the old count back.
- Move `showsAt` here from `useBeforeLetter.ts`, so the hook can import from this file without a cycle.
- `guessWait(before, view)`: `SLIDE.guess` when `missedGuess` is `before.turn.player` (not `activePlayer`, which is the Cut In player during a Cut In) and the turn timer's id rose, otherwise 0. So a Cut In miss, a pause after the miss and a round end wait for nothing.
- `showTime(before, view)`, now exported: the longer of today's event time and `guessWait`, or null when there is neither.
- `nextSlide`: when a slide that moves hasn't set off yet (`start` is null or later than `now`) and the turn is back with its `from`, it returns null. The plate never left, so an undo during the wait slides nothing. This holds for an undo in the 1.2 s after a wrong letter too, which today slides the plate back from a player who never had it.

`nextSlide` already uses `showTime`, so the plate, the bar's refill, the hands and the marks that leave with the plate follow it, and so do `turnSounds`' times.

### 2. The others that wait

- `mark-exit.timing.ts`: a mark that leaves with no slide (the same player again) uses `showTime` instead of its own copy of that sum.
- `useBeforeLetter.ts` holds the single screen's controls, for `showTime` of the view before and the new one. Today it holds by event id, and a wrong guess often has no event, so the hold gets a key instead:
  - The event's id when there is one. Otherwise, the new turn timer's id if `guessWait` isn't 0 as the view changes, kept while later views have the same turn timer. Otherwise null.
  - It holds while the key isn't null and isn't the last one done. The timer marks the key done, mounting starts with it done, and a null key forgets it, so the same guess after an undo holds again. This replaces `id > seen` and the reset on an empty event list, which would restart a guess's hold forever.
- `AdminScreen.tsx`, `ListWood`: it also takes the view and keeps the last one in a ref. The glide's `delay` is `guessWait` of the two, with `fill: "backwards"`. The row's text still changes at once, as today.
- `word-value.timing.ts`: "Palavra vale" can change with the player, so after a wrong guess it changes after `guessWait`, not at once, whether it rises or falls. A fall with a Double that ends keeps today's time, since the number drops with its card.

### 3. The sound

- `cues.ts`: the name, and `wrongWordSounds(before, view): Cue[]`: one cue at 0 when `missedGuess` isn't null. It is already at once, so it needs no `reduced`.
- `useSounds.ts`: the last layout effect, which runs on every view and saves it, first plays these cues through `useEffectEvent`. No cleanup: nothing is still to come.

### 4. Docs

`sounds.md`:

- The row is `Done`, with its real length (0.85), its times and a prompt that describes it. "The game plays only…" and the total seconds change.
- `turn-slide` and `turn-change` say 0.6 s after a wrong word guess.
- A short "The wrong word" section: how it was made, and that the plate waits.

`cues.ts` bundles every file in the folder, so the numbered versions, never committed, are deleted before the owner tries the game. The originals of 3 to 6 stay in ElevenLabs.

### 5. Check

Every check in `AGENTS.md`, with the stories below. Then the owner tries it with `pnpm dev`: a typed wrong guess, a judged one, a Cut In miss, a guess that puts a player out, one that ends the round, and an undo during the wait.

## Secrets

It says only that the guess was wrong, which the counter shows at the same moment. It is the same for every wrong guess, however close. Only the host's window plays it.

## Tests

`turn-slide.timing.test.ts`:

- A wrong guess: the slide starts at 0.6. With a Double that drops: 0.6, not 0.95. With a missed bet, and with its Double: `endedSeconds`.
- The same player again: the refill starts at 0.6.
- A Cut In miss, a pause after a miss, and declining that pause: no 0.6.
- Reduced motion: none.
- An undo before the plate sets off, after a wrong guess and after a wrong letter: no slide. An undo once it has set off slides back, as today.

`word-value.timing.test.ts`: the next player's different value shows after 0.6.

`mark-exit.timing.test.ts`: a mark that leaves without a slide after a wrong guess waits 0.6 more.

`cues.test.ts`, with real engine states:

- One `word-wrong` at 0: typed, judged, Cut In (no turn change), out, the round ending, saved by Extra Life, a missed bet, and a miss that opens the pause. Declining that pause plays `turn-slide` at 0, `turn-change` at 0.55 and no second `word-wrong`.
- After a typed one, `turn-slide` at 0.6 and `turn-change` at 1.15.
- None: a right guess, a wrong letter, a pass, a new round, and an undo of a wrong guess, of a new round, or of a player with wrong guesses leaving.

## Stories

- `Animations/TurnSlide`, **WrongGuess:** the plate sets off 0.6 s after the guess, and an undo before that slides nothing. The guesses left change at once.
- `Screens/Single`: the old controls stay on the line until the plate leaves, then the new player's take over for good. An undo and the same guess again hold them again.
- `Screens/Admin`, **WoodWaits:** after a wrong guess the glide has the delay. After a pass it has none.
- `Hooks/useSounds`, **WrongWord:** a new "Wrong word" button logs `turn-slide 0.6 x1, turn-change 1.15 x1`, then `word-wrong 0 x1`. Again and Menu add nothing, and Undo logs one stop. **ReducedMotion:** `turn-change 0 x1`, then `word-wrong 0 x1`.

## Risks

- **`useBeforeLetter` holds the controls for letters and played cards too.** The new key must not change those: their stories run as well.
- When the last player goes out, the first tile turns at 0.3 s, just before the heaviest hit at 0.32 s. `card-turn` is quiet, so this is accepted. The owner can hear it in the check above.
- The new player loses 0.6 s of their time to the wait, as they lose 1.2 s after a wrong letter.
- `sound-timer` and `sound-round-start` also change `cues.ts`, `useSounds.ts` and `sounds.md`, and `anim-second-chance` touches the pause after a miss. Merge `main` before asking for the merge.
