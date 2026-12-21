# play-click-sound

**Goal:** Every control that works makes a soft wooden click the moment the host uses it, by mouse, touch or keyboard. A greyed-out control stays silent.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md): the `click` row, "Keeping secrets" and "Left out on purpose". The file, `src/sounds/click.mp3`, is ready.

## Decisions to approve

1. **The click plays when the mouse button goes down,** not when it is released. So a press released outside the button still clicks, and so does each press of a double-click.
2. **On a touch screen it plays when the tap ends,** so scrolling never clicks. Holding "Ver a palavra" may click late or not at all there.
3. **A key that does what a button does clicks too:** a letter, Space, Enter, Esc, undo, the admin's judging keys, the arrows that reorder players, and the key that leaves the title screen. Holding a key down clicks once.
4. **In a word guess, each letter that goes in clicks, right or wrong.** The delete key, a digit and a letter too many are silent. The "Apagar" button clicks, as every button does.
5. **Typing a player's name or a word on the words page is silent.** So is the key that skips the title's animation.

## Files owned

- New: `src/sounds/click.ts`, `src/sounds/click.stories.tsx`
- Changed: `src/sounds/cues.ts`, `src/sounds/player.ts`, `src/hooks/useShortcuts.ts`, `src/App.tsx`, `src/screens/startup/StartupScreen.tsx`, `src/screens/lobby/LobbyScreen.tsx`, `src/screens/single/guessLine.tsx`, `src/screens/single/moments/peek.tsx`, `src/screens/single/moments/cutIn.tsx`, `docs/design/sounds.md` (two or three sentences)

`play-streak-sounds` also edits `cues.ts` and `sounds.md`, so changes there stay tiny.

## Not included

- `game-open` and the other sounds without a finished file.
- A click for each category passed with the arrow keys in the words page's list. Opening the list clicks.

## Steps

### 1. The click

Add `"click"` to `names` in `cues.ts`. In `player.ts`, add `pointerdown` to `gestures`. For a mouse the browser counts it as a gesture, so the very first press can click, unless its file is over 0.2 s late (the existing `startIn` rule). For a touch it doesn't, and the `pointerup` that follows resumes the player, as `prepare` already does.

`click.ts` has two functions:

- `listenForPresses(play = playSounds)` adds capture listeners on `window`, remembers `play`, and returns the cleanup, which forgets it.
- `playClick()` plays `click` at 0 and speed 1, at most once per press. It does nothing while no one listens, so the TV and other stories stay silent. It ignores what `play` returns, so nothing cancels a click and a click never touches the event sounds.

A working control is `closest("button, summary, select")` of the target, when it isn't `:disabled`. A target that isn't an `Element` has none.

- **`pointerdown`** starts a new press. The mouse's main button on a working control clicks.
- **`keydown`** starts a new press, except a repeat, which is ignored. Enter or Space on a working control clicks.
- **`click`** on a working control clicks if this press hasn't yet. This covers touch and pen, and Enter in a form's text field, where the browser presses the submit button.

`App` calls `prepareOnGesture`, then `listenForPresses`, once, in a layout effect placed before its early returns, and never when `isTv`. The effect must run before the screens add their own key listeners, so that a new press starts before they call `playClick`. `useSounds` keeps its own `prepareOnGesture`, for the stories.

Check: the mouse, touch, key and form stories pass.

### 2. The keys

- **`useShortcuts`** calls `playClick()` when it runs a handler, unless the handler returns `false`: the key was ignored or must be silent.
- **`guessLine.tsx`, keys off the input:** Backspace returns `false`, and so do Enter with letters missing and a letter when the word is full.
- **`guessLine.tsx`, keys in the input:** the input's `onChange` clicks when the guess gets longer. `onSubmit` clicks, and so does `onCancel` when there is one: in a Cut In, Esc does nothing.
- **The other key handlers** call `playClick()` themselves: `onKey` in `StartupScreen`, `onMove` in `LobbyScreen`, Esc in `SplitWarning` (which the single screen's menu also uses), `onClose` in `peek.tsx`, and `undoInInput` in `cutIn.tsx` when it undoes. Where a mouse press already clicked, the once-per-press rule keeps it single.

Check: the shortcut and guess stories pass.

### 3. The docs and the ear

In `sounds.md`, add the click to what the game plays so far, and the rules of decisions 1, 2 and 4 to its row.

Check by ear with `pnpm dev`:

1. In a split game with the TV window open, only the admin's tab shows the speaker icon.
2. Reload, and make a button the first press: it usually clicks (see Risks).
3. Call a letter: the click, then the letter's sounds at their usual times.
4. The keys the stories don't cover: leaving the title screen, reordering players, Esc in "Ver a palavra" and in both split warnings, Ctrl Z while typing a Cut In.
5. Enter in the menu's new player field: a click with a free name, silence with a taken one.

Run only the touched stories while working. At the end, run every check in `AGENTS.md`, with the whole story set once.

## Secrets

The click is the same for every letter and plays before the result, so it says nothing about the word. Nothing checks a guess to decide whether to click. The TV window has no listener.

## Tests

`cues.test.ts` already checks that every name has its file. The rest needs a browser, so it is in the stories.

## Stories

`Sounds/click`, with a recorder as `play`, so it needs no audio:

- **Mouse:** a press clicks once, on the way down, and not again on release. A disabled button is silent, also when its inner icon is pressed.
- **Touch:** a tap clicks once. A touch that ends in `pointercancel` is silent.
- **Keys:** Enter and Space on a button click once each, and repeats add none.
- **Form:** Enter in the text field clicks once, and not at all when the submit button is disabled.
- **Shortcut:** a parent listens in a layout effect, as `App` does, and a child uses `useShortcuts`, plain and with `capture`. A handler clicks once, and one that returns `false` is silent. A mouse press then a key, and a key then a key, click once each: this fails if the listeners are in the wrong order.
- **Guess,** with `useGuessLine` on a real engine state: a typed letter and an on-screen letter click once each. A digit, a letter too many, Backspace and Enter with letters missing are silent. Enter on a full word and Esc click once. The same keys behave the same with the focus off the input.
- **Unmounted:** once the listeners are gone, a press and a shortcut are silent.

The listeners are removed by the story component's own effect, so a story that fails doesn't affect the next one.

## Risks

- The first press after opening the game can be silent if the file takes over 0.2 s to load.
- If the title screen's first key is Esc, it is silent, because browsers don't count Esc as a gesture.
- `App.tsx` says no later task edits it. This one must, since only `App` is there on every screen. The screens' props don't change.
