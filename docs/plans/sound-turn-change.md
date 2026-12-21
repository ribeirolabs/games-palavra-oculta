# sound-turn-change

**Goal:** The room hears a very quiet slide as the turn's wooden plate sets off, and a short, soft pop as it lands on the next player.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md) (the "Turn changes" row, [The turn change](../design/sounds.md#the-turn-change), Notes for wiring). It extends [play-sounds](play-sounds.md) and follows [anim-turn-change](anim-turn-change.md)'s times. The owner picked the sound on 2026-12-21.

## When it plays

| Moment                                                    | Plate sets off                                             | Sound           |
| --------------------------------------------------------- | ---------------------------------------------------------- | --------------- |
| Wrong letter                                              | 1.2 s, later if a waiting card drops                       | 0.55 s after it |
| Wrong word, or a turn passed                              | At once, or after a Double or bet's end                    | 0.55 s after it |
| The host skips the pause after a miss, or it runs out     | At once                                                    | 0.55 s after it |
| The current player leaves                                 | At once, falling from above                                | 0.4 s after it  |
| The next player is blocked                                | One slide, past them                                       | Once            |
| Same player again, new round, round end, undo, first load | No slide, a fall for a new round, a slide back for an undo | None            |

The times are the pop's, `turn-change`. The slide, `turn-slide`, plays as the plate sets off.

## Decisions to approve

1. **Two files, not one mix.** Together they are mix 8, which the owner picked. A plate that falls lands sooner, so the pop needs its own time, and a fall has no slide to hear: it plays the pop alone.
2. **With reduced motion** nothing slides, so only the pop plays, at once. After a wrong letter it starts together with `letter-wrong`, as the rule in `sounds.md` says.
3. **The shop's buyers wait.** Their screen isn't in the game yet (`wire-shop`), and the shop has its own scenes. "The turn change" in `sounds.md` says they get the pop later, and the merge request asks for it to be added to `wire-shop`.

## Files owned

`src/sounds/turn-change.mp3`, `src/sounds/turn-slide.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`, `tools/sound-test/turn-change.json`, `docs/design/sounds.md`

## Not included

`round-start`, `word-wrong` and the shop. No change to the animation or the engine.

## Steps

### 1. The cue

In `cues.ts`, add both names and `turnSounds(before, view, reduced): Cue[]`:

- Nothing unless both views have a turn timer and its id rose. A new turn always makes a higher id, an undo restores a lower one, and a round end has no timer. So this alone keeps undo and new rounds silent.
- Otherwise ask the animation: `nextSlide(null, before, view, 0, 0, false)`. Nothing when it is null or doesn't `moves`. The slide's time is its `start` ÷ 1000 (it is in ms), or 0 while held, and the pop's is that plus `travelOf`. A fall (`from` is null) has only the pop. With `reduced`, only the pop, at 0.

A held slide waits for scenes, but a turn change whose events have a scene always has a start of its own, so 0 is right. The admin has no scenes to ask, which is why the time is worked out from the views.

### 2. The hook

In `useSounds.ts`, a second layout effect that depends on `view.turn?.player`, through `useEffectEvent` as `playNew`. It compares the view with the last one, kept in a ref that starts as the first view and that a later effect updates on every view, and plays the cues. Its cleanup stops a sound still to come, so an undo, another turn change or a round end cancels it. Opening the menu doesn't, because the plate goes on too.

### 3. Docs

`sounds.md`: "The game plays only…" gains the turn change. Once the owner agrees, delete the numbered versions, which were never committed.

### 4. Check

Every check in `AGENTS.md`, with the `useSounds` stories. Then the owner tries it with `pnpm dev`: a wrong letter, a pass, a pass over a blocked player, an undo of each, and a wrong letter undone before the plate lands.

## Secrets

It says only what the TV shows: whose turn it is. Only the host's window plays it.

## Tests

`cues.test.ts`, with real engine states. The times are the pop's; each slide starts 0.55 s before it:

- Wrong letter: 1.75.
- The same with a waiting Double: later by `DROP`.
- Wrong word: 0.55. With an active Double: later by `endedSeconds`.
- Pass, and a pause after a miss that is skipped: 0.55.
- Next player blocked: one, at 0.55.
- The current player leaves, with a waiting Double too: 0.4, once and with no slide, also when the next player is blocked. Another player leaves: none.
- Right letter, Second Chance after a miss, the only player left playing again, Pressure cutting the timer: none.
- Undo of a pass, a wrong letter and a player leaving: none.
- Round end, and a new round: none.
- Reduced motion: the pop at 0, no slide.

## Stories

`Hooks/useSounds`:

Each sound group is its own line, and so is each stop.

- **Rules:** Z logs `letter-wrong 0.75 x1`, then `turn-slide 1.2 x1, turn-change 1.75 x1`. Unmounting then logs two stops.
- **TurnChange:** Z, then Undo: two stops and no sound. Z, Menu, Menu, Undo: one stop at the menu, for `letter-wrong`, and one at the undo. Z, then X, another wrong letter: it stops both and plays both again.
- **ReducedMotion:** Z logs `letter-wrong 0 x1`, then `turn-change 0 x1`.

## Risks

A wrong word has no scene today, so its slide sets off at once. If `word-wrong` brings one, that task must check this sound's time. The same goes for any new scene on an action that passes the turn.

`play-flip-sounds` and `sound-timer` also change `cues.ts` and `sounds.md`. Merge `main` before asking for the merge.
