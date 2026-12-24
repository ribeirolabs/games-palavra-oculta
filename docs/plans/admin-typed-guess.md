# Plan: admin-typed-guess

## Goal

In split mode the host can choose to type a player's word guess instead of clicking Acertou or Errou. The game checks it, and the TV shows the letters as they are typed. It works for the turn's guess and for a Cut In guess. Acertou and Errou work as today.

## Scope

- [screens.md](../scope/screens.md): Admin keyboard, Points on closed tiles, Single-screen word guess (the same rules apply here), Undo.
- [rules.md](../scope/rules.md), Turns: accents, and guesses refused under the host's pause.
- [Owner decisions](owner-decisions.md) 124, 149, 151 to 153, 168.
- **Owner (2026-12-23):** Acertou and Errou stay, and typing is an extra. The TV shows the letters live.
- **Owner (2026-12-24):** no design step. The look is the single screen's typed guess: tiles, caret, "Faltam N letras", Conferir, Apagar and Cancelar.
- **Assumed:** the way in is named "Digitar a palavra".

## Files owned

`S` is `src/screens`, `C` is `src/components`.

- `src/tv/typedGuess.ts` (new) and its story
- `S/guessTyping.ts` (new, out of `S/single/guessLine.tsx`), `S/moment.ts`
- `S/admin/AdminScreen.tsx`, `S/admin/shortcuts.ts`, `S/admin/moments/{turn,cutIn,undo}.tsx`
- `C/AdminTurn/`, `C/WordBoard/`, `C/WordGuessInput/`
- `S/tv/TvScreen.tsx`
- The stories of the above, and the texts in `src/i18n/pt-BR/ui-admin-turn-controls.ts`

## Not included

- **Engine changes.** `guessWord` never looks at the screen mode, so it already works in split mode. No engine file changes, so `rules-tester` doesn't run.
- New keys in the rest of the panel. Enter, ⌫ and Esc work only while a guess is typed.
- Edits to `docs/scope` and the roadmap: the wording goes to the coordinator with the merge request.

## How it behaves

- **Way in:** a third control beside Acertou and Errou, in the turn and in the Cut In judging. Greyed under a pause, like them.
- **While typing:** the host fills only the missing letters, by keyboard or by clicking the alphabet. Conferir works once every tile is filled. Apagar removes the last letter. Cancelar goes back to Acertou and Errou, in a Cut In too, since those buttons are still there to judge it.
- **Closed while typing,** as on the single screen: calling a letter, playing a card, passing, the Cut In and Pressure offers. They are greyed.
- **Clock:** the turn's keeps running while the host types, as on the single screen. At zero the guess stays open and can still be checked. In a Cut In it is already stopped.
- **Pause or menu:** the letters stay, Conferir, Apagar and Cancelar grey out, and no key types, checks, erases or cancels until the host resumes (149). Space doesn't start a pause while typing (153), but it resumes one.
- **Undo:** as on the single screen, Ctrl Z and Cmd Z do nothing while the turn's guess is typed, unless the host paused it, and take the card back while a Cut In's is. The Desfazer button always works. The guess closes if the undo changes who is guessing or the hidden tiles (151).
- **Shift + Enter and Shift + ⌫** judge a Cut In only while no guess is typed. While typing neither judges, and Shift + Enter does nothing, so a host used to it can't check by accident.
- **Word shown or hidden:** typing works in both, and changes neither.
- **Points on closed tiles** hide while typing, on the panel and the TV, as the scope says for a typed guess.

## Steps

### 1. The channel to the TV (`src/tv/typedGuess.ts`)

- **`guessKey(view: PublicView): string | null`** names the guess that can be typed now: round, phase, guesser, hidden tiles and the guesser's wrong guesses. Null outside `turn` and `cutInGuess`. The wrong guesses make a miss change the key even when the same player keeps the turn.
- **`usePublishGuess(key, guess)`**, for the panel, writes `{ key, guess }` to `localStorage`, and removes it when there is no guess, on unmount and on `pagehide`. This is the pattern of `presence.ts`.
- **`useTypedGuess(view)`**, for the TV, returns the letters only when the stored key is the view's own. So a leftover from another turn never shows, and a TV reloaded mid-guess shows the letters again. A value that doesn't parse, or has anything but A to Z, counts as none.
- It holds only what the host typed, never `view.word`. The game record, undo and the history never see it.

### 2. The typing, shared (`S/guessTyping.ts`)

- Move out of `useGuessLine` what isn't the single screen's look: letters left, submit, add, erase, refocusing the input, and the shortcuts. `useGuessLine` calls it and keeps its behavior.
- `WordGuessInput` takes `look="host"` with `word`, and passes it to `WordBoard`. Its Enter ignores Shift.
- `WordBoard look="host"` takes `guess`: typed letters and the caret on the hidden tiles, in the stage look's colors.

### 3. The panel

- `AdminScreen` owns the open guess, because the word row and the moments both need it. It holds `{ key, guess }`, and the guess is open only while its key is still `guessKey(view)`. So a checked guess closes by itself when the new state arrives, with no flash of empty tiles before the result. When the key changes the guess is dropped, not only hidden: undoing a miss brings the same key back, and must not bring the letters.
- The word row draws the input only while the host can type. Under a pause, the menu, card details or a waiting card (`isCovered`), it draws the plain `WordBoard` with the letters. So Enter and Esc never reach a guess under something else, and the focus returns when it closes.
- `fitWord` finds the board by its `[role="group"]`, because the input adds a wrapper around it.
- The moments get it as an optional `typing` prop in `MomentProps`. The single screen and the TV don't pass it.
- Conferir dispatches `guessWord` with `by`, so a second press can't count for the next player.
- `AdminTurn` and the Cut In's `Judge` draw the way in and the typing state. The Cut In gains the alphabet while typing.
- `adminKeys` drops Space while typing and not paused. The undo moment binds no keys while the turn's guess is typed. In a Cut In the input's own Ctrl Z is caught as the single screen does: that handler moves from its `cutIn.tsx` to `S/guessTyping.ts`.

### 4. The TV

- `TvScreen` passes `useTypedGuess(live)` to its `WordBoard` as `guess`, with no `points` while it is there.
- It passes `typed` to `Animations` as the single screen does, so the scene's copy of the word has no points either.

Steps 1 and 2 don't depend on each other. Step 3 needs both. Step 4 needs step 1.

## Stories

- **WordBoard, WordGuessInput:** the host look with some letters typed, word shown and hidden, and full.
- **Admin turn:** typing by keyboard and by click to a right guess; to a wrong one; Cancelar; paused with letters kept; an undone miss that leaves no letters; card details opened and closed mid-guess, with Esc closing only the details; word shown; a long phrase at 960 wide; Shift + Enter doing nothing; Acertou and Errou unchanged.
- **Admin Cut In:** typing to a right and a wrong guess; Cancelar, then Shift + Enter judging.
- **TV:** letters typed in a turn and in a Cut In; a leftover from another turn not shown.

## Checks

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and `pnpm test:stories` with the stories above plus `Screens/Single` and its Cut In, since `useGuessLine` changes.

## Scope wording to send with the merge request

- **screens.md, split mode:** "In split mode the host sees the word and marks a guess right or wrong, or types it for the game to check."
- **screens.md, Host panel word guess (new):** "Beside Acertou and Errou, Digitar a palavra lets the host type the guess, in the turn and in a Cut In, as on the single screen: only the missing letters, by keyboard or alphabet, with the same look. Conferir works once every letter is filled, and the game checks the guess. The TV shows the letters as they are typed, never the hidden word. Meanwhile calling a letter, playing a card, passing and the Cut In and Pressure offers are greyed. The turn's clock keeps running, and at zero the guess can still be checked. A pause or the menu keeps the letters and stops typing, checking, erasing and cancelling. An undo that changes the guesser or the hidden letters closes the guess. Cancelar goes back to Acertou and Errou."
- **screens.md, Admin keyboard:** add "While a guess is typed, the letter keys fill it, Enter checks, ⌫ erases and Esc cancels. Space doesn't start a pause, but resumes one; Pausar can still be clicked. Shift + Enter and Shift + ⌫ don't judge. Ctrl Z and Cmd Z do nothing in the turn's guess, except under the host's pause, and still undo in a Cut In's." "Everything else in the admin panel is clicked" goes after it.
- **cards.md, Cut In and Pressure rows:** "On the single screen" becomes "While the turn player's word guess is typed, in either setup".
