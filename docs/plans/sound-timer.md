# sound-timer

**Goal:** The room hears a wooden pop each second while a countdown runs out, for as many seconds as the host chooses.

**Scope:** [technical.md](../scope/technical.md) (Sound, Timers), [rules.md](../scope/rules.md#turns) (what gives time back and what pauses) and [sounds.md](../design/sounds.md) (the "Time is ending" row, "To decide"). It extends [play-sounds](play-sounds.md). The owner picked the sound, the same tick every second, on 2026-12-21. The file, `src/sounds/timer-tick.mp3`, is ready.

## Decisions to approve

1. **The host chooses how long it ticks:** off, or the last 5, 10 or 15 seconds. The default is 10. It is set in the lobby and can be changed during a game, in the game menu (owner requests, 2026-12-21). It ticks once as each second appears, down to 1.
2. **All four countdowns tick:** the turn, the defense, the pause after a miss and each buyer in the shop. The defense, the pause after a miss and a turn under Pressure are 5 seconds long, so they tick from start to end, unless it is off.
3. **A change in the menu counts from when the menu closes,** since the countdowns are stopped while it is open. It isn't a game step: undo skips it and never brings the old value back, as with the screen mode. It carries over to the next game, like every other setting.
4. **A buzzer when the time runs out** (`timer-up`), once, for all four countdowns (owner request, 2026-12-21, after trying the ticks). It also plays with the ticks off: the setting is only about the ticks. `ticksFor` adds it at zero, so the same effect plans and stops it. The effect's cleanup stops nothing once the countdown is at zero, since the end of the shop's countdown removes it as the buzzer starts.

The time left to cancel a played card doesn't tick: it is part of the turn's time, not a countdown of its own.

## Files owned

- New: `src/hooks/useTicks.ts`, `src/hooks/useTicks.stories.tsx`, `src/engine/actions/setTickSeconds.ts` and its test, `src/components/Segmented/`
- Changed: `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/engine/config.ts`, `src/screens/admin/AdminScreen.tsx`, `src/screens/single/SingleScreen.tsx`, `docs/design/sounds.md`, `docs/scope/technical.md`, `docs/scope/screens.md`
- Changed for the setting: `src/engine/types.ts`, `src/engine/reduce.ts`, `src/engine/reduce.test.ts`, `src/engine/actions/lobby.ts` and its test, `src/storage/history.ts`, `src/screens/undo.ts`, `src/fixtures/index.ts`, `src/components/LobbySettings/`, `src/components/LobbyMoreOptions/`, `src/components/GameMenu/`, `src/screens/gameMenu.ts`, their stories and `src/i18n/pt-BR/`
- Already committed here: the sound file and `tools/sound-test`

## Steps

### 1. The setting

- `config.ts`: `tickSeconds: { default: 10, choices: [0, 5, 10, 15] }`. 0 is off.
- `Settings` gets `tickSeconds?: number`, missing in older saves, which then use the default. One helper, `tickSeconds(settings)`, reads it, and nothing reads the raw field: not the hook, the two controls, `gameMenuProps` nor the actions.
- `defaultSettings` sets it. `updateSettings` refuses a new value that isn't one of the choices. It checks only a value it was given, so an older save without one can still change its other settings.
- A new action, `setTickSeconds`, does the same during a game. It follows `setScreenMode` everywhere: `false` in `reduce.ts`'s `refusedWhileHeld`, since the menu's own pause is on, no undo entry (`noHistory`), no undo name, and `restore` keeps the current value.

### 2. When it ticks

Add `"timer-tick"` to `names` in `cues.ts`, and the pure `ticksFor(timer: PublicTimer | null, seconds: number, now: number): Cue[]`:

- Nothing without a timer, or with `endsAt` null (paused).
- For each second `n` from `seconds` to 1, a cue `at` `(endsAt - n * 1000 - now) / 1000`, speed 1. That is the moment the screens change to `n`.
- Left out when `n` is longer than the countdown's `durationMs`, when its time comes before `heldUntil`, or when it has passed. The exception is `n` equal to the countdown's whole length: its first tick is due as it starts, a few milliseconds before the screen hears of it. It keeps its negative `at`, and `startIn` already drops a sound over 0.2 s late.

A wait at the start needs no code: Pressure, and the pause after a miss, put it in `endsAt`.

### 3. The hook

`useTicks(view, play = playSounds)` reads `turnTimer`, `countdown` and the setting. For each timer, an effect that depends on `id`, `endsAt`, `heldUntil` and the seconds plays `ticksFor(timer, seconds, Date.now())`, and its cleanup stops the ticks still to come. So every case below is the timer changing, not a rule of its own:

| Case                                         | What changes                | Result                                     |
| -------------------------------------------- | --------------------------- | ------------------------------------------ |
| Pause, menu, peek, card details, card choice | `endsAt` becomes null       | Silent at once                             |
| Resume with 3.4 s left                       | `endsAt` is new             | Ticks at 3, 2 and 1. No tick on the resume |
| Correct letter gives time back               | `endsAt` moves later        | Stops, and starts again when time runs low |
| Streak card's scene                          | `endsAt` and `heldUntil`    | Silent while held                          |
| Undo                                         | `endsAt` is new             | Ticks only what the restored time has left |
| Turn ends, defense played, round ends        | The timer is replaced, gone | Stops                                      |
| The same state read again                    | Nothing                     | Goes on, with no double tick               |

Call it next to `useTicker` in `AdminScreen` and in `SingleScreen`, with the same live view: `view` in `SingleScreen` can lag behind for a scene. `TvScreen` never calls it. The player is already prepared by `App`.

The ticks are planned on the audio clock as soon as a timer starts, so a slow frame or a background tab doesn't delay them.

### 4. The lobby and the menu

The design is in `lobby-responsive-full.html` and `host-panel-responsive-menu.html`. In both places the label is "Som nos últimos segundos" and the choices are "Desligado", "5 s", "10 s" and "15 s".

- **Shared control:** `Segmented` moves out of `LobbySettings` to `src/components/Segmented/`, with its variants and its own stories. It gains a size that fills the width, for the menu: "Desligado" takes its own width and the times share the rest.
- **Lobby:** the first row of Mais opções, with the shop on or off. It uses the size of "Fim do jogo", and the label wraps in a narrow panel.
- **Game menu:** under Pausar/Continuar and its note, after "Ver a palavra" on the single screen, and before the line above "Jogadores". Always enabled, also at a round end, in the shop and at the podium. A click changes it at once and the menu stays open. It gets `tickSeconds` and `onTickSeconds` through `gameMenuProps`, so both screens share it.

### 5. Docs

- `sounds.md`:
  - The row says what decisions 1 and 2 say, and that a turn under Pressure ticks from when its 5 seconds start counting, not at once (decision 177).
  - "Left out on purpose": the time left to cancel a card is silent, and an undo replays no old sound, but the countdown it brings back ticks as usual.
  - "The game plays only…" gains the timer, and "To decide" loses its second item.
- `technical.md`, Sound: which countdowns tick, and that the host sets for how long.
- `screens.md`: Lobby (the setting and its default of 10), More options (it holds this one too) and a line for the game menu: changing it during a game, that undo skips it, and that it carries over.

### 6. Check

Every check in `AGENTS.md`, with the stories of `useTicks`, the lobby's options and the game menu. Then the owner tries it with `pnpm dev`, in a split game with the TV open: a turn that runs out, a pause and a resume at about 3 s, a letter at about 3 s, an undo of it, a defense countdown, a new length chosen in the menu mid-turn, off, and the shop once it is on screen. Only the admin's tab shows the speaker icon.

## Secrets

Every countdown is already on the TV, and the tick is the same for all of them.

## Tests

`cues.test.ts`, "timer ticks", with real engine states for the timers:

- A 60 s turn: with 10, ten ticks from 50 to 59 s; with 5, five from 55; with 15, fifteen from 45; off, none.
- With 10: a defense countdown and a pause after a miss tick five times, at 0 to 4 s; a shop turn ten times, at 5 to 14 s.
- The first tick of a 5 s countdown, 30 ms late: kept at -0.03.
- Paused, no timer, and time already out: none.
- Resumed with 3.4 s left: 0.4, 1.4 and 2.4.
- A letter at 3 s left of a 60 s turn: 3 to 12. At 55 s left, capped at the full turn: 50 to 59.
- A letter at 1 s left under Pressure: back to 5 s, so 0 to 4.
- Pressure during a turn, after its wait: 2.9 to 6.9. With 3.4 s left already: 0.4, 1.4 and 2.4.
- A pause after a miss that waits for a wiped All or Nothing's scene: the first tick at the end of the wait.
- A turn held with 4.2 s left: ticks at 4, 3, 2 and 1, all after the hold, and none for 5.
- Undo of a letter called at 3.4 s left: 0.4, 1.4 and 2.4. It keeps a length chosen after the letter.

Engine, with the setting:

- A new lobby has 10. `updateSettings` takes each choice and refuses 7.
- `setTickSeconds` changes only that setting, in a turn, at a round end and at the podium. It refuses 7, and the same value returns the same state.
- Play again and back to the lobby keep the chosen value.
- An older save without the field ticks for 10, shows "10 s" in the lobby, can change its other settings, and still works after an undo.

## Stories

`Hooks/useTicks`, with a recorder as `play` and a real engine state:

- **Rules:** a turn asks for its ticks once; the same state again asks nothing; the menu stops them; closing it asks for new ones; a letter stops and asks again; a pass stops and asks for the next turn's; an attack sent back stops the old countdown's ticks and asks for the new one's; unmounting stops.
- **Setting:** a new length chosen in the menu asks for ticks only once the menu closes. Off asks for none.

`Segmented`: each size. The lobby's Mais opções and the game menu: each choice, a click that changes it, Mais opções with the shop off, and the menu with 8 players in a 1024x640 window.

## Risks

- After a page reload, the ticks stay silent until the next change of a timer, because a browser plays nothing before the first click.
- If the notebook sleeps during a countdown, the ticks left over play late when it wakes, until the timer ends or changes.
- The numbers on screen redraw every 0.25 s, so a tick can come up to that much before its number.
- `play-flip-sounds` and `sound-turn-change` also change `cues.ts` and `sounds.md`. Merge `main` before asking for the merge.
