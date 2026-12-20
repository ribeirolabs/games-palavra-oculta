# Plan: single-guess-line

## Goal

Nothing changes for the players or the host. The turn's word guess and the Cut In guess share one hook for their control line, keys and word, and the Desfazer icon lives in one file.

## Scope

- [screens.md](../scope/screens.md): Single-screen word guess, Key hints, Pause from the menu, Undo. No scope edit.
- [single-typing-paused](single-typing-paused.md): the paused behavior to keep, with its assumptions.

## Files owned

`S` is `src/screens`, `C` is `src/components`.

- `S/single/guessLine.tsx` (new), `S/single/undoAction.tsx`, `S/single/TurnControls.tsx`
- `S/single/moments/turn.tsx` (the guess branch), `S/single/moments/cutIn.tsx` (the `Guess` line)
- `C/HostControls/UndoIcon.tsx` (new), `C/HostControls/HostControls.stories.tsx` (using it)
- `S/admin/moments/undo.tsx` (the icon only)

## Not included

- Any change to what shows, to the keys or to the texts, and any new story or engine test.
- Merging the admin's Desfazer button with `undoAction`: only the icon is shared.
- One alphabet constant: `turn.tsx` still needs its own to call letters, and the copy in `cutIn.tsx` moves to the hook.

## Steps

### 1. One icon, one Desfazer action

- `UndoIcon.tsx` draws the svg, 20 by 20 and `aria-hidden`, and spreads the svg props it gets over those defaults.
- It replaces the five copies, in `undoAction.tsx`, `TurnControls.tsx`, `cutIn.tsx`, the admin's `undo.tsx` and `HostControls.stories.tsx`. The admin passes width and height 16 and `flex-none`.
- `TurnControls` drops its own Desfazer and calls `undoAction(view, dispatch)`. Its comment becomes "The turn's control line."
- **Check:** `Components/HostControls`, `Screens/Admin/Undo`, and `Turn` and `TimerAtZero` in `Screens/Single`.

### 2. The hook, used by the turn

`guessLine.tsx` exports only `useGuessLine`. It must not import `SingleScreen.tsx`, which would add to the import cycle the moments already have.

**It takes** `view`, `dispatch`, and:

- `guess`: `string | null`, where null means no guess is open.
- `setGuess`: `(guess: string) => void`. It takes plain values, not updater functions, so both the turn's `string | null` state and the Cut In's `string` state fit.
- `text`: the line's status, already translated.
- `onCheck(filledGuess)`: called only when every hidden tile has a letter.
- `onCancel`: optional.

**It returns** `word`, `controls` and `addLetter`. All three are undefined while `guess` is null. `addLetter` is also undefined while paused, meaning `pauseReasons` includes `manual`.

**It owns:**

- **The line:** today's gold `HostControls`, with the letters left, Conferir, Apagar and a last action. That action is Cancelar with `onCancel`, and `undoAction(view, dispatch)` without it. While paused it is `PausedLine`.
- **The word:** one `div` holding the ref, with `WordGuessInput` inside, or `WordBoard look="stage"` while paused. They stay two components, so the input mounts again on resume and its `autoFocus` takes the focus. Without `onCancel`, the input's Esc does nothing.
- **The letters:** adding one up to the hidden count and erasing the last, each followed by focus back to the input.
- **The keys,** through its own `useShortcuts`:
  - Covered, or no guess open: none.
  - Paused: only Space, for `togglePause`.
  - Typing: A to Z, Backspace, Enter, and Escape only with `onCancel`. Enter stays bound while letters are missing and does nothing, as today.

**`turn.tsx`:**

- It calls the hook with `guessing` as the text. `onCheck` dispatches `guessWord` and closes the guess, and `onCancel` closes it.
- The slots become `word={line.word}`, `controls={line.controls ?? <TurnControls … />}`, and for `onLetter` the hook's `addLetter`, else `callLetter` when `canCall`.
- Its own shortcuts apply only when not covered and with no guess open.
- These stay as they are: the keyed `TurnMoment`, the reset when the hidden count changes (before the hook call), `setPanel("guess")` while typing and not paused, the closed Cut In offer and `dimFooter`.
- **Check:** `Screens/Single`, mainly `Guessing`, `GuessReady`, `EraseThenCheck`, `GuessByClick`, `GuessPaused` and `GuessPausedUndo`, and `TurnPlayerTyping` in `Screens/Single/CutIn`.

### 3. The Cut In uses it

- `Guess` keeps its state, which starts at `""`. It calls the hook with `isGuessing` as the text and no `onCancel`. `onCheck` dispatches `guessWord` with `by: player` and leaves the letters, so the word doesn't flash blank while Dexie answers.
- `undoInInput` stays in `cutIn.tsx`, as `onKeyDownCapture` on a plain `div` around `line.word`. `CutInTabs`, `inert` and `dimFooter` stay too.
- Remove the `ponytail:` note and the imports left unused. The comment on `keys` becomes "Q10: 4 to 9 in turn order. A seventh holder is click-only."
- **Check:** `Screens/Single/CutIn`, mainly `Guess`, `GuessByClick`, `GuessUndo`, `GuessPaused` and `GuessPausedKeys`.

Finish with:

- The four checks in AGENTS.md.
- A search for `M9 3L3 9l6 6` in `src`, which finds only `UndoIcon.tsx`.
- No story edited, except for the icon in `HostControls.stories.tsx`.

## Risks

- **Two key listeners in the turn.** React may render between them, so the second can already see the new state: the Enter that opens the guess could check it, and the Enter that checks it could open a new one. `useShortcuts` calls `preventDefault` before the handler and skips events already prevented, so one key press runs one handler in either order. Don't bind the same key outside `useShortcuts`.
- **The extra `div` in the Cut In.** The word slot is a centered flex column, so the outer `div` shrinks to the word and the inner one fills it: the layout is the same. No animation counts the levels above this board: `anim-round-end` does, but inside its own copy of the round end. Compare `Guess` before and after, with a long phrase too.
- **The guess closing under a pause.** The line goes from the hook's `PausedLine` to the one inside `TurnControls`, so React mounts it again. It looks the same. The only difference is that a button focused with Tab loses the focus on that Ctrl Z, and Space still resumes through the shortcut.
- **Focus after Continuar.** The stories resume at once, but the real game waits for Dexie. Try Continuar and Space in `pnpm dev`, in the turn and in a Cut In.
