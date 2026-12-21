# play-sounds

**Goal:** The room hears a called letter: the right one lands, its tiles turn and its points arrive; the wrong one thuds as the word shakes. A later sound needs only its file and a list entry.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md). Task: [play-sounds](roadmap/later.md#play-sounds).

## Decisions to approve

1. **`letter-wrong` is included:** its file is ready, and it is one entry.
2. **Reduced motion plays each different sound once, at once.** The letter's scene is skipped, so every time becomes 0, and copies together would only be louder.
3. **`points-up` stops rising at the fifth copy,** the last speed in the table (1.68).
4. **A pause, the menu, card details, seeing the word or undo cancels the sounds still to come,** because each ends the scene on screen. Resuming doesn't bring them back. A sound already playing rings out (0.7 s at most), since cutting it would click.
5. **The player has no volume setting, though the roadmap's goal mentions one.** The approved level is already in each file, and a later sound's level is fixed in its file too. The player sets only the play speed.

## Files owned

- New: `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/sounds/player.ts`, `src/hooks/useSounds.ts`, `src/hooks/useSounds.stories.tsx`
- Changed: `src/animations/anim-letter.timing.ts`, `src/animations/anim-letter.tsx`, `src/screens/admin/AdminScreen.tsx`, `src/screens/single/SingleScreen.tsx`, `vite.config.ts`, `docs/design/sounds.md` (three sentences)

## Not included

- `streak-step` and other sounds without a finished file.
- Waiting for an earlier scene. A letter's event is always its action's first: `reduce` empties `events` before each action, no `scoreLetter` hook adds one, and X-Ray's `cardPlayed` belongs to the action before. Sounds for events that can come second, such as `cardEarned`, will need the length of the scenes before them; `sceneSeconds` in `useRevealing.ts` has only some.

## Steps

### 1. Share the animation's times

Move three times from `anim-letter.tsx` to `anim-letter.timing.ts`: the word's shake (0.75), the star tile's later turn (0.04), and the points reaching the score (1.34, or 1.37 for the star tile). The landing is already there as `RIGHT_SHOWS_AT`; `LETTER_LANDS_AT` is a Double's landing, not this one.

Check: the Letter stories pass, with no time changed.

### 2. The list

`cues.ts` exports the pure `soundsFor(event, view, reduced)`, which returns `{ name, at, speed }` items, with `at` in seconds from the scene's start.

- `letterRevealed` gives `letter-right`, then a `card-turn` and a `points-up` per position. The star tile is at `view.prizePosition`, only when `event.prize` is true.
- `points-up` is left out when `points` is 0. If the points don't divide evenly, it plays once, with the last tile, at speed 1.
- `letterMissed` gives `letter-wrong`. Other events give nothing.
- `reduced` keeps each name once, at 0 and speed 1.

Add `src/sounds/**/*.test.ts` to the `engine` project in `vite.config.ts`, so `pnpm test:run` checks it.

### 3. The player and the hook

`playSounds(cues)` in `player.ts` uses Web Audio and returns a function that stops them.

- An eager `import.meta.glob` in `cues.ts` finds the files, so the test can check them without a browser. Nothing in `player.ts` touches `window` or `AudioContext` when it is imported.
- While the hook is mounted, `pointerup` and `keydown` on `window` (capture) prepare the player: the first one creates the only `AudioContext` and loads and decodes every file, and later ones resume the context if it isn't running. Created inside a gesture, it is allowed to play, and stories without a click load nothing. A touch's `pointerdown` doesn't count as a gesture, and `pointerup` still comes before the click. The listeners are removed on unmount.
- Before any gesture, `playSounds` does nothing.
- Each call notes the time, waits for the context and the file, then starts each sound at its time minus the wait. A sound over 0.2 s late is dropped. The pure `startIn(at, waited)` in `cues.ts` decides this. So a first click after a reload plays in time, and nothing bursts out later.
- The returned function cancels sounds still waiting for their file and those whose start is still ahead. One already playing isn't touched.
- A file that fails is silent and throws nothing.

`useSounds(view, play = playSounds)` follows `AnimationQueue`'s rules, in a layout effect that runs when the highest event id changes. It then passes **every** event with a new id to `soundsFor`, not only the highest: a letter that completes the word or a streak is followed by `roundEnded` or `cardEarned`. Events seen on mount don't play. An empty list resets the id, so a letter called again after an undo plays. A new id, an empty list or unmounting stops the current sounds. Reading the same state again changes nothing. `play` is a parameter only for the stories.

### 4. Turn it on

Call `useSounds(view)` in `AdminScreen`, and in `SingleScreen` with the `view` that `Animations` gets. `TvScreen` never calls it. In `sounds.md`, update "None is wired into the game yet" and add the rules of decisions 2 and 3.

Check by ear with `pnpm dev`, a split game and the TV window open:

1. Click inside the TV window, so the browser isn't what silences it. Call a letter with two copies: each sound is heard once, in time with the TV, and only the admin's tab shows the speaker icon.
2. Reload the admin and make calling a letter the first click: every sound is in time.
3. Undo, then open the menu mid-scene: nothing more plays.
4. Repeat 1 on the single screen.

Then run every check in `AGENTS.md`.

## Secrets

Nothing plays on the host's click. The sounds match the tiles and points the TV shows: a cursed letter or a one-copy X-Ray has no `points-up`, where the TV shows "+0". The Curse mark is already public.

## Tests

`cues.test.ts`, on hand-made events:

- One copy: 0.68, 1 and 2.34, at speed 1.
- Two copies: the times in sounds.md, with `points-up` at 1 and 1.12.
- Six copies: the last two `points-up` at 1.68.
- Star on the second of two: turns at 1.34, points at 2.67.
- X-Ray on the star (`prize` false): normal times.
- Double, two copies worth 4: two `points-up`.
- Two copies worth 3: one `points-up`, at 2.64. The engine can't score this today, but the scene handles it.
- 0 points: no `points-up`.
- Wrong letter: only `letter-wrong`, at 0.75.
- Reduced motion: two copies give three sounds at 0, 0 points give two, a wrong letter one.
- `cardPlayed`: nothing.
- `startIn`: on time, a wait shortens the delay, up to 0.2 s late plays at once, later is dropped.
- Every name has its file.

## Stories

`Hooks/useSounds`, on real engine states:

- **Rules**, with a recorder as `play`, so it needs no audio: events on mount are silent; a letter plays once; a letter that ends the round, or fills the streak, plays too; the same state again neither plays nor stops; the menu stops it and closing it plays nothing; undo is silent; the same letter again plays; a second letter mid-scene replaces the first; unmounting stops.
- **ReducedMotion:** `matchMedia` stubbed, each sound once at 0.

To hear it in Storybook, click "Host" in a single-screen Letter story, such as `DoubleHitSingle`.

## Risks

On a slow connection, the first letter after opening the game can lose a sound whose file hasn't loaded yet. The admin and the TV start separately when they read the saved game, so they can be milliseconds apart. Bluetooth or TV speakers add a delay this task doesn't correct.
