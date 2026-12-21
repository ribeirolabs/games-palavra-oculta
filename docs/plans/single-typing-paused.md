# Plan: single-typing-paused

## Goal

When the host pauses from the Partida menu with a word guess open, in the turn or in a Cut In, the control line reads "Jogo pausado" with Continuar. The typed letters stay on the word, and after continuing the host goes on typing.

## Scope

- [screens.md](../scope/screens.md): Single-screen word guess (with the sentence this task adds), Key hints, the exception in Disabled not hidden, Pause from the menu, Undo.
- [rules.md](../scope/rules.md), Turns: the engine refuses word guesses while the host's pause is on.
- [Owner decisions](owner-decisions.md) 148 and 149.

## Files owned

`src/screens/single/moments/turn.tsx` (the guess branch), `src/screens/single/moments/cutIn.tsx` (the `Guess` line), and their stories, `src/screens/single/SingleScreen.stories.tsx` and `moments/cutIn.stories.tsx`. Also one sentence in `docs/scope/screens.md`, and no other file.

## Not included

- A shared guess line. `single-guess-line` comes next and removes the copy.
- A new way to pause: Space still doesn't pause while a guess is open.
- Focus after the menu closes without a pause, or after Continuar inside the menu. The input stays unfocused, as today, and the shortcuts still take the letters.
- Engine, text or dependency changes.

## Steps

"Paused" below means `pauseReasons` includes `manual`. The menu alone changes nothing under it.

### 1. The turn (`turn.tsx`)

- **One flag:** `typing` is true while a guess is open and the game isn't paused. `turnState` already returns `paused`.
- **What follows `typing` instead of the open guess:**
  - **Control line:** when not typing, the turn draws `TurnControls`, which already returns `PausedLine` under a pause.
  - **Shortcuts:** the existing second branch binds only Space under a pause. So letters, Backspace, Enter and Esc do nothing.
  - **`onLetter`:** undefined under a pause, because `canCall` is false.
  - **`setPanel("guess")`:** off under a pause, so the undo moment takes Ctrl Z and Cmd Z, as the Desfazer hint says.
- **What still follows the open guess:** the dimmed footer and the closed Cut In offer.
- **The word:** while paused with a guess open, the slot draws `WordBoard look="stage"` with the same tiles, prize position and `guess`, inside the same wrapper. `WordGuessInput` can't stay, because its focused input would swallow Space and Ctrl Z. On resume it mounts again and its `autoFocus` takes the focus.
- **Undo under the letters:** undoing this turn's right letter hides tiles again, and the typed letters would land on the wrong ones. So the guess closes when the number of hidden tiles changes, by resetting state during render, as `useBeforeLetter` does. Compare the number, not `view.tiles`: that array is new after every action, so pausing itself would drop the guess. An undo that returns to another turn or phase already unmounts the guess.
- **Check:** the new turn stories, and `Screens/Single` and `Screens/Single/Undo` as before.

### 2. The Cut In (`cutIn.tsx`)

- While paused, `Guess` draws `PausedLine`, the same plain `WordBoard`, and passes no `onLetter`.
- Its shortcuts become only Space, which calls `togglePause`. Space stays unbound while not paused.
- Ctrl Z needs no change: this moment never sets the panel, so the undo moment takes it once the input is gone.
- The "Está chutando" tab and the dimmed footer stay.
- Undoing the Cut In leaves the phase, and the letters go with it. Undoing something else, such as a player leaving through the menu, keeps the phase and the letters. The tiles don't change there, so no reset is needed.
- **Check:** the new Cut In stories, and `Guess`, `GuessByClick` and `GuessUndo` as before.

- Read the pause as `view.pauseReasons.includes("manual")`: `turnState` needs a `now` that `Guess` doesn't have.

### 3. The scope (`screens.md`)

Add to the end of "Single-screen word guess": "If the host pauses from the menu while a guess is open, in the turn or in a Cut In, the control line shows only "Jogo pausado", Continuar, Desfazer and the menu. The letters already typed stay on the word, and Continuar goes back to typing (owner decision 149)."

Finish with the four checks in AGENTS.md.

## Stories

There are no new engine cases. Both files run the real engine through `reduce`. Each pause goes through the line's menu button, "Pausar" and Esc.

**`Screens/Single`**, with the existing `Playing` wrapper:

- **`GuessPaused`:**
  - Davi holds a face-up Cut In, so the offer would show if the guess stopped counting as open. Check both its names, "Davi fura a fila" and "Davi: Fura-fila indisponível na pausa", and again after resuming.
  1. Type "QU" and pause. `expectPausedLine` passes, both letters are drawn, there is no input, no letter button and no Cut In offer.
  2. Press I, Backspace, Enter and Esc. Nothing changes.
  3. Press Space. The input has the focus and still holds "QU".
  4. Complete "QUIJ" and click Conferir. The round ends.
- **`GuessPausedUndo`:**
  1. Call Q, wait for `held-controls` to go, type "UI" and pause.
  2. Press Ctrl Z. Q is hidden again, no typed letter is drawn, and the line is still the paused one.
  3. Press Space. The normal turn line shows, with no guess open.
  - `reduce` ignores `undo`, so `Playing` handles it with `restore` from `storage/history.ts`, as `reaction.stories.tsx` does. Going back to the story's first state is enough, since only one action is undone.

**`Screens/Single/CutIn`**, with a small wrapper that runs `reduce` and also calls the `dispatch` spy, like `OpensPeek` in `menu.stories.tsx`:

- **`GuessPaused`:**
  1. Davi types "ERO" and the host pauses. The same checks as the turn's steps 1 and 2 pass, and Davi's tab still shows.
  2. Click Continuar. The input has the focus and still holds "ERO".
  3. Complete "EROPORO" and click Conferir. `guessWord` is sent once, by Davi, and the phase leaves `cutInGuess`.
- **`GuessPausedKeys`:** starts paused with nothing typed, as when an undo carries the pause into a Cut In. `expectPausedLine` passes, Ctrl Z sends one `undo`, and Space sends one resume.

## Risks

- **Focus on resume.** `togglePause` blurs the clicked button, and the input mounts after that. In the real game the state arrives later, through Dexie, so try both Continuar and Space in `pnpm dev`.
- **Outdated comment.** `TurnControls.tsx` says it draws the line "while no word guess is open". This task doesn't own that file, but `single-guess-line` does and can fix it.

## Assumptions

Neither the scope nor a decision settles these. The product-manager found them safe to assume, and the owner can overrule them.

1. An undo during the pause that hides tiles again closes the guess, because its letters no longer match the hidden tiles.
2. The word looks the same while a typed guess is paused: the gold letters and the still caret stay.
3. Space doesn't start a pause while a guess is open, as today. The menu does.
