# Plan: wire-undo

## Goal

The host sees a "Desfazer" button that says what it would undo: at the bottom of the admin's players column in split mode, and last in the turn's control line on the single screen. Each press of the button, or of `Ctrl Z`, takes the game back one more action in every open tab. `Ctrl Z` works in every phase on both screens. The button is disabled when there is nothing to undo.

## Scope

- [screens.md](../scope/screens.md): Admin keyboard ("Undo names the action it would undo"), and Corrections during a game, Undo.
- [technical.md](../scope/technical.md), Game engine: the history starts empty with each new game.
- Owner decision 18: how undo works, confirmed.
- [storage-undo](storage-undo.md), State:
  - `view.lastActionType` names what undo would undo, and there is nothing to undo when it is `null`, `createGame` or `playAgain`.
  - Pause, menu, peek, card details and timeouts already leave `lastAction` alone and add no history entry, so this task doesn't need to skip them.
- Design `host-panel`: a 330×56 outline button at the bottom of the players column, with the back-arrow icon, a bold "Desfazer", a lighter " · letra O" and a `Ctrl Z` chip.
- Design `single-screen`: "Desfazer letra N" with `Ctrl Z`, last in the line before the menu button. It shows in the running, time-up and menu frames, and not while a guess is typed.

## Files owned

From the roadmap:

- `src/screens/undo.ts`
- `src/screens/single/moments/turn.tsx` (the Desfazer entry only)
- `src/screens/admin/moments/undo.tsx`

`src/screens/undo.ts` is already on the row: it holds the label lookup, `canUndo`, `undoKeys` and `undoAria`, shared by both screens. These helpers can't live in a `.tsx` moment, because `react-refresh/only-export-components` refuses a function export next to a component.

Under the translations and stories rules:

- `src/i18n/pt-BR/wire-undo.ts`
- `src/screens/admin/moments/undo.stories.tsx`
- `src/screens/single/moments/undo.stories.tsx`

**Not owned, needed:** `src/screens/single/moments/undo.tsx`, the single screen's keyboard undo. It is a new file, and no other task touches it. The roadmap needs to add it to this row.

## Not included

- **The design's names and letters.** The design names the letter ("letra O"), the card ("Bloqueio") and the player ("letra N de Leo", "compra de Leo"). The view only has `lastActionType`. Until Q1 is answered, the label names the kind of action, and the card's name where only one card can make that step.
- **A visible Desfazer in other single-screen moments.** Those lines belong to other tasks (Q2). `Ctrl Z` still works there through the keyboard moment.
- **No redo, no undo in the lobby, no engine or storage change.** `useGame` already handles `{ type: "undo" }`.
- **No `Ctrl Z` in `useAdminShortcuts`.** The `wire-admin-shortcuts` row already leaves `Ctrl`/`Cmd Z` to this task.

## Steps

### 1. The label and the shared helpers

`src/i18n/pt-BR/wire-undo.ts` holds the wording, proposed here for the owner to proofread:

- `undo: "Desfazer"`
- `undoWhat: "Desfazer {what}"`
- One noun for each in-game action that has no single card name:

  | Action                    | Noun                 |
  | ------------------------- | -------------------- |
  | `callLetter`              | "letra"              |
  | `guessWord`, `judgeGuess` | "chute"              |
  | `passTurn`                | "passar a vez"       |
  | `playCard`                | "carta jogada"       |
  | `chooseTarget`            | "alvo do ataque"     |
  | `playDefense`             | "defesa"             |
  | `letAttackThrough`        | "deixar passar"      |
  | `declineAfterMiss`        | "recusa da carta"    |
  | `resolveIncomingCard`     | "descarte"           |
  | `shopChoose`              | "escolha na loja"    |
  | `shopBuy`                 | "compra"             |
  | `shopSkip`                | "pulo na loja"       |
  | `startRound`, `nextRound` | "rodada nova"        |
  | `endGame`                 | "fim de jogo"        |
  | `playerLeaves`            | "saída de jogador"   |
  | `playerJoins`             | "entrada de jogador" |
  | `setScreenMode`           | "troca de tela"      |

`src/screens/undo.ts`:

- **`const what: Record<ActionInput["type"], MessageKey | null>`** covers every action type, like `refusedWhileHeld` in `E/reduce.ts`, so a new action has to pick a label.
  - Steps that only one card makes use that card's name from `i18n-cards`:

    | Action                 | Key                  | Shows            |
    | ---------------------- | -------------------- | ---------------- |
    | `choosePosition`       | `x-ray.name`         | "Raio-X"         |
    | `chooseLetter`         | `banned-letter.name` | "Letra proibida" |
    | `chooseSteal`          | `card-steal.name`    | "Roubo de carta" |
    | `chooseRedirectTarget` | `deflect.name`       | "Desvio"         |

  - These map to `null`: the lobby actions, `createGame`, `playAgain`, `backToLobby`, `setPause`, `timerExpired`, `openCardDetails`, `closeCardDetails` and `undo`.
- **`canUndo(view: PublicView): boolean`** is true unless `lastActionType` is `null`, `createGame` or `playAgain`.
- **`undoDetail(view: PublicView): string | null`** returns `t(what[type])`, or `null`.
  - Exception, asked by wire-cut-in and approved by the owner: when `view.phase.kind === "cutInGuess"` it returns `t("i18n-cards.cut-in.name")` ("Fura-fila"), matching the Cut In designs ("Desfazer Fura-fila", "Desfazer · Fura-fila"). During that phase the last step is always the Cut In `playCard`. A story shows the label in `cutInGuess`.
- **`undoKeys = ["Ctrl+Z", "Meta+Z"] as const`** and **`undoAria = "Control+Z Meta+Z"`**, used by both screens.
  - `Meta+Z` is a Mac's Cmd Z, needed because `useShortcuts` matches combos exactly.
  - The chip keeps `t("ui-host-controls.keyUndo")` ("Ctrl Z"), as in the design.

Check: `pnpm typecheck && pnpm lint`.

### 2. The admin moment

`src/screens/admin/moments/undo.tsx`, default export `Undo: Moment`:

- **Where:** in every admin phase, in the 64 px slot `AdminScreen` leaves under the players column: `absolute bottom-5 left-5 w-[332px] h-16`, with the 56 px button at the bottom. The design keeps it visible with card details and the menu open.
- **What:** a `<button>` with the undo icon (the inline SVG from `HostControls.stories.tsx`) and a bold `t("wire-undo.undo")`. When `undoDetail` returns text, ` · {detail}` follows in normal weight. Then the key chip.
- **Looks**, from `host-panel.html`, in existing theme tokens:
  - 2 px border `iron-685`, transparent fill, 10 px radius
  - text `cream-300`, detail `brass-305`
  - 18 px, 10 px gap
  - the chip reuses `HostControls`' `key()` look
- **Behavior:**
  - `disabled={!canUndo(view)}` and `aria-keyshortcuts={undoAria}`.
  - A click dispatches `{ type: "undo" }`.
  - `useShortcuts(canUndo(view) ? Object.fromEntries(undoKeys.map((k) => [k, undo])) : {}, { capture: true })`.
  - The hook ignores keys typed in inputs, so `Ctrl Z` in the menu's name field undoes the text, not the game.

Check: `pnpm typecheck && pnpm lint`. Then in `pnpm dev`, with a split game and the TV tab open:

1. Call a wrong letter. The admin reads "Desfazer · letra".
2. Press it. The letter, the turn and the timer come back in both tabs.
3. Press again. The game goes one more action back.
4. Keep pressing back to `createGame`. The button is now disabled.

### 3. The single screen: keyboard moment and button

`src/screens/single/moments/undo.tsx` (see Files owned), default export `Undo: Moment`:

- Renders `null` in every phase.
- Calls `useShortcuts` with each of `undoKeys` dispatching `{ type: "undo" }` when `canUndo(view)`, `{}` otherwise, and `{ capture: true }` like the admin moment.
- So `Ctrl Z` works in the after-miss pause, at round end, with a waiting card or another covering moment, in Cut In, in every choosing step, in the countdown, in the shop and on the podium.
- While a guess is typed, the guess input has the focus and `useShortcuts` ignores keys there.

`src/screens/single/moments/turn.tsx`, the Desfazer entry only:

- `undoAction: HostAction`:
  - label `undoDetail(view) ? t("wire-undo.undoWhat", { what }) : t("wire-undo.undo")`
  - `keys: [t("ui-host-controls.keyUndo")]`
  - `shortcut: undoAria`, so `aria-keyshortcuts` matches the admin
  - the same icon
  - `disabled: !canUndo(view)`
  - `onClick` dispatches `{ type: "undo" }`
- Placement:
  - last in `running` (the plain, paused and letter-limit lines)
  - last in the time-up line, after `passAction("danger")`
  - not in the guess line
- No shortcut in `turn.tsx`: the undo moment owns it.
- Undo isn't refused while paused (`refusedWhileHeld.undo` is `false`), so the button stays enabled under the host's pause.

Check: `pnpm typecheck && pnpm lint`. Then in `pnpm dev`, in a single-screen game:

1. Call a wrong letter. The line reads "Desfazer letra".
2. A click, `Ctrl Z` or `Cmd Z` brings it back. A second press goes one more back.
3. At round end, `Ctrl Z` goes back into the round.
4. While a guess is typed, there is no Desfazer, and `Ctrl Z` does nothing to the game.

### 4. Stories, then the four commands

Write the stories below, then run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No engine change. App side: `canUndo`, `undoDetail`, `undoKeys` and `undoAria` in `src/screens/undo.ts`.

## Tests

None in Vitest: no engine code changes, and Vitest only runs `src/engine/**`. Undo's rules are covered by storage-undo's story. The stories' `play` functions are the check here.

## Stories

`Screens/Admin/Undo` (`S/admin/moments/undo.stories.tsx`) renders `AdminScreen` with fixtures from `src/fixtures` and a `fn()` dispatch:

- **After a letter:** `callLetter` reads "Desfazer · letra".
- **After a Deflect target:** `chooseRedirectTarget` reads "Desfazer · Desvio".
- **After a buy:** the shop phase with `shopBuy` reads "Desfazer · compra".
- **Paused:** `pauseReasons: ["manual"]`; the button is still enabled.
- **Podium:** `endGame` in the podium phase.
- **Nothing to undo:** `createGame`; the button is disabled.
- **Eight players:** the list scrolls above the button, which stays put.
- **Clicks:** a click dispatches `{ type: "undo" }` once, and so do `Ctrl+Z` and `Meta+Z`, once each.
- **Disabled clicks:** with nothing to undo, neither a click nor `Ctrl+Z` dispatches anything.

`Screens/Single/Undo` (`S/single/moments/undo.stories.tsx`) renders `SingleScreen`:

- **Turn**, **Paused**, **Time up** and **Letter limit:** "Desfazer letra" last in the line.
- **Long label:** "Desfazer entrada de jogador", with the letter-limit status, three card chips and the name "Maria Eduarda Albuquerque". The line doesn't overflow.
- **Guessing:** a `play` presses Enter; no Desfazer shows.
- **Nothing to undo:** the button is disabled.
- **Shortcut in the turn:** `Ctrl+Z` dispatches `{ type: "undo" }`, but not while a guess is typed.
- **Shortcut elsewhere:** at round end and in the after-miss pause, `Ctrl+Z` dispatches `{ type: "undo" }`. With nothing to undo, it doesn't.

## Risks and questions

### Roadmap

Only `main/` edits the roadmap.

- Done in `main/`: `src/screens/undo.ts` is on this row, and `wire-admin-shortcuts` leaves `Ctrl`/`Cmd Z` to this task.
- Still needed: add `src/screens/single/moments/undo.tsx` to this row.
- After Q2: a Desfazer entry in each row the owner picks, each depending on `wire-undo` because it imports `S/undo.ts`.

### Owner questions

**Q1. The label's detail (changes the plan).** The design names the letter, the card and the player: "letra O", "Bloqueio", "letra N de Leo", "compra de Leo". product-manager recommends the design's detail. The options:

- **(a) Kind only:** this plan.
- **(b) The whole `lastAction` in the view:** `HostView` carries it, with one line in `E/view.ts` plus the type. This gives the letter and the card. The label still never shows a typed guess.
- **(c) (b) plus the player:** this adds "de Leo" and "compra de Leo". `reduce` would have to record the actor, because `callLetter` and `shopBuy` don't carry the player.

(b) and (c) need a small engine task before this one. It would run after `engine-display-details` and `shop-skip-broke`, which own `E/types.ts`.

**Q2. Which single-screen moments get a visible Desfazer button?** `Ctrl Z` already works in all of them through the keyboard moment.

- The design draws one in:
  - target (`wire-card-target`)
  - card open (`wire-card-details`)
  - Cut In (`wire-cut-in`)
  - menu (`wire-game-menu`)
  - shop (`wire-shop`)
- The design doesn't draw one in:
  - after-miss (`wire-after-miss`)
  - incoming card (`wire-incoming-card`)
  - choosing a position, letter or steal (`wire-card-position`, `wire-card-letter`, `wire-card-steal`)
  - the countdown and reaction (`wire-reaction`, wave 7)
  - round end (owned by `ui-round-end-raised`)
  - podium (`wire-podium`)

**Q3. Card play and target choice: one step or two?** In the design, while a target is chosen the label still names the previous letter, and Cancelar backs out of the card. product-manager recommends that, one step. This plan makes it two: `playCard` is its own step, and the label reads "carta jogada". One step needs a storage change: `playCard` adds no history entry until its target is chosen, and Cancelar dispatches undo.

**Q4. Undoing a mode switch.** `setScreenMode` is an undo step. Undoing a switch to single mode brings split mode back with no warning, and the notebook shows the word. That skips the warning [screens.md](../scope/screens.md) (Mode switch) requires. The options:

- **(a, recommended)** A mode switch isn't an undo step, and restore keeps the current `screenMode`. This is a storage change in `history.ts`, not in this plan.
- **(b)** Warn before an undo lands in split mode.
- **(c)** Accept it as it is.

**Q5. Decision 42.** It says undo in the lobby goes back to the podium. Recommend withdrawing it: the lobby has no undo button or key, and the next `createGame` clears the leftover history.

**Assumption to confirm:** both `Ctrl+Z` and `Meta+Z` are bound, with the design's "Ctrl Z" chip.

### Other risks

- **Wording:** the label nouns in step 1 are proposed. Please proofread them.
- **Existing stories change:** `Screens/Admin` and `Screens/Single` now show a disabled Desfazer, because the fixtures have `lastAction: null`. design-reviewer should expect it.
