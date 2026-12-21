# sound-timer

**Goal:** The room hears a wooden pop each second while a countdown runs out.

**Scope:** [technical.md](../scope/technical.md) (Sound, Timers), [rules.md](../scope/rules.md#turns) (what gives time back and what pauses) and [sounds.md](../design/sounds.md) (the "Time is ending" row, "To decide"). It extends [play-sounds](play-sounds.md). The owner picked the sound, the same tick every second, on 2026-12-21. The file, `src/sounds/timer-tick.mp3`, is ready.

## Decisions to approve

1. **It ticks for the last 5 seconds,** five ticks: as 5, 4, 3, 2 and 1 appear. Zero is silent.
2. **All four countdowns tick:** the turn, the defense, the pause after a miss and each buyer in the shop. The defense, the pause after a miss and a turn under Pressure are 5 seconds long, so they tick from start to end.
3. **No sound for time running out** (`timer-up`). It stays "To do" in `sounds.md`.

The time left to cancel a played card doesn't tick: it is part of the turn's time, not a countdown of its own.

## Files owned

- New: `src/hooks/useTicks.ts`, `src/hooks/useTicks.stories.tsx`
- Changed: `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/engine/config.ts`, `src/screens/admin/AdminScreen.tsx`, `src/screens/single/SingleScreen.tsx`, `docs/design/sounds.md`, `docs/scope/technical.md`
- Already committed here: the sound file and `tools/sound-test`

## Steps

### 1. When it ticks

Add `timerTickSeconds: 5` to `config.ts`, and `"timer-tick"` to `names` in `cues.ts`. Add the pure `ticksFor(timer: PublicTimer | null, now): Cue[]`:

- Nothing without a timer, or with `endsAt` null (paused).
- For each second `n` from 5 to 1, a cue `at` `(endsAt - n * 1000 - now) / 1000`, speed 1. That is the moment the screens change to `n`.
- Left out when `n` is longer than the countdown, when its time comes before `heldUntil`, or when it has passed. The exception is `n` equal to the countdown's whole length: its first tick is due as it starts, a few milliseconds before the screen hears of it. It keeps its negative `at`, and `startIn` already drops a sound over 0.2 s late.

A wait at the start needs no code: Pressure, and the pause after a miss, put it in `endsAt`.

### 2. The hook

`useTicks(timers, play = playSounds)` takes `turnTimer` and `countdown`, like `useTicker`. For each, an effect that depends on `id`, `endsAt` and `heldUntil` plays `ticksFor(timer, Date.now())`, and its cleanup stops the ticks still to come. So every case below is the timer changing, not a rule of its own:

| Case                                         | What changes                | Result                                     |
| -------------------------------------------- | --------------------------- | ------------------------------------------ |
| Pause, menu, peek, card details, card choice | `endsAt` becomes null       | Silent at once                             |
| Resume with 3.4 s left                       | `endsAt` is new             | Ticks at 3, 2 and 1. No tick on the resume |
| Correct letter gives time back               | `endsAt` moves later        | Stops, and starts again at the new last 5  |
| Streak card's scene                          | `endsAt` and `heldUntil`    | Silent while held                          |
| Undo                                         | `endsAt` is new             | Ticks only what the restored time has left |
| Turn ends, defense played, round ends        | The timer is replaced, gone | Stops                                      |
| The same state read again                    | Nothing                     | Goes on, with no double tick               |

Call it next to `useTicker` in `AdminScreen` and in `SingleScreen`, with the same live view: `view` in `SingleScreen` can lag behind for a scene. `TvScreen` never calls it. The player is already prepared by `App`.

The ticks are planned on the audio clock as soon as a timer starts, so a slow frame or a background tab doesn't delay them.

### 3. Docs

- `sounds.md`:
  - The row says what decisions 1 and 2 say, and that a turn under Pressure ticks from when its 5 seconds start counting, not at once (decision 177).
  - "Left out on purpose": the time left to cancel a card is silent, and an undo replays no old sound, but the countdown it brings back ticks as usual.
  - "The game plays only…" gains the timer, and "To decide" loses its second item.
- `technical.md`, Sound: which countdowns tick, and for how long.

### 4. Check

Every check in `AGENTS.md`, with the `useTicks` stories only. Then the owner tries it with `pnpm dev`, in a split game with the TV open: a turn that runs out, a pause and a resume at about 3 s, a letter at about 3 s, an undo of it, a defense countdown, and the shop once it is on screen. Only the admin's tab shows the speaker icon.

## Secrets

Every countdown is already on the TV, and the tick is the same for all of them.

## Tests

`cues.test.ts`, "timer ticks", with real engine states for the timers:

- A 60 s turn: ticks at 55, 56, 57, 58 and 59 s.
- A defense countdown, a pause after a miss and a shop turn: the first two at 0 to 4 s, the shop at 10 to 14 s.
- The first tick of a 5 s countdown, 30 ms late: kept at -0.03.
- Paused, no timer, and time already out: none.
- Resumed with 3.4 s left: 0.4, 1.4 and 2.4.
- A letter at 3 s left of a 60 s turn: 8 to 12. At 55 s left, capped at the full turn: 55 to 59.
- A letter at 1 s left under Pressure: back to 5 s, so 0 to 4.
- Pressure during a turn, after its wait: 2.9 to 6.9. With 3.4 s left already: 0.4, 1.4 and 2.4.
- A pause after a miss that waits for a wiped All or Nothing's scene: the first tick at the end of the wait.
- A turn held with 4.2 s left: ticks at 4, 3, 2 and 1, all after the hold, and none for 5.
- Undo of a letter called at 3.4 s left: 0.4, 1.4 and 2.4.

## Stories

`Hooks/useTicks`, with a recorder as `play` and a real engine state:

- **Rules:** a turn asks for its ticks once; the same state again asks nothing; the menu stops them; closing it asks for new ones; a letter stops and asks again; a pass stops and asks for the next turn's; an attack sent back stops the old countdown's ticks and asks for the new one's; unmounting stops.

## Risks

- After a page reload, the ticks stay silent until the next change of a timer, because a browser plays nothing before the first click.
- If the notebook sleeps during a countdown, the ticks left over play late when it wakes, until the timer ends or changes.
- The numbers on screen redraw every 0.25 s, so a tick can come up to that much before its number.
- `play-flip-sounds` and `sound-turn-change` also change `cues.ts` and `sounds.md`. Merge `main` before asking for the merge.
