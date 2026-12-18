# Plan: wire-undo

## Goal

The host sees a "Desfazer" button that says what it would undo. In split mode it sits at the bottom of the admin's players column; on the single screen it is last in the turn's control line. Each press, or `Ctrl Z` in any phase of either screen, takes the game back one more step in every open tab. The button is disabled when there is nothing to undo.

Two kinds of step change:

- A card play and the choices that follow it count as one step.
- Switching the screen mode is no longer a step.

## Scope

- [screens.md](../scope/screens.md): Admin keyboard ("Undo names the action it would undo"); Corrections during a game, Undo; Mode switch (the warning before split).
- [technical.md](../scope/technical.md), Game engine: the history starts empty with each new game.
- Owner decision 18 (how undo works), and the owner's answers below (Decided).
- [storage-undo](storage-undo.md): `HistoryEntry`, `noHistory`, `newGame` and `restore` in `src/storage/history.ts`, and the contract that `view.lastActionType` names what undo would undo.
- Design `host-panel`: a 330×56 outline button at the bottom of the players column, with:
  - the back-arrow icon
  - a bold "Desfazer"
  - a lighter " · letra O"
  - a `Ctrl Z` chip
- Design `single-screen`: "Desfazer letra N" with `Ctrl Z`, last in the line before the menu button. It appears in the running, time-up and menu frames, and not while a guess is typed.

## Decided

The owner answered on 2026-12-17.

- **Q1, the label's detail: kind only (owner, 2026-12-18: "simplify for now").**
  - Labels name the kind of action ("Desfazer · letra"). They also name the card wherever the view already holds it, and "Fura-fila" during a Cut In guess.
  - No engine task for the letter or the player is planned. Both screens call only `canUndo` and `undoDetail`, so adding detail later changes `undoDetail` and nothing else.
- **Q2, a visible Desfazer in other single-screen moments: design answered (option a).**
  - Round end and podium get a visible Desfazer. Incoming card, choosing a position / letter / steal, and the reaction stay keyboard only.
  - Look: the turn line's quiet command (undo icon, text, `Ctrl Z` keycap, no frame), in the right-hand group after the main gold button and before ≡. Round end: "Próxima rodada" · Desfazer · ≡. Podium: "Voltar ao lobby" · "Jogar de novo" · Desfazer · ≡. Labels never wrap.
  - Those buttons belong to the rows that own those moments (`ui-round-end-raised`, `wire-podium`), each depending on `wire-undo`. This plan gives `Ctrl Z` everywhere through the single screen's keyboard moment.
- **Decision 93, no undo while card details are open.** While `view.cardDetails !== null`, `canUndo` is false: every Desfazer is disabled and `Ctrl Z` / `Cmd Z` do nothing. The design's host-panel frame "Carta aberta na TV" shows the sidebar "Desfazer · letra O" disabled.
- **Q3, card play and follow-up choice: one step.** Undo after the choice goes back to before the card was played. The single screen's Cancelar during the target choice dispatches undo, which `wire-card-target` owns (`TargetPicker`'s `onCancel`). Step 1 has the storage change.
- **Q4, screen-mode switch: not an undo step.** The switch adds no history entry, and a restore keeps the current `settings.screenMode`. Undo never brings split mode back without its warning. Step 1 has the storage change.
- **Q5, owner decision 42 withdrawn: no undo in the lobby.** Nothing to build: the lobby screen has no undo button or key, and `createGame` clears the history. Main records the withdrawal in `owner-decisions.md`.

## Files owned

From the roadmap: `src/screens/single/moments/turn.tsx` (the Desfazer entry only), `src/screens/admin/moments/undo.tsx` and `src/screens/undo.ts`.

Under the translations and stories rules: `src/i18n/pt-BR/wire-undo.ts`, `src/screens/admin/moments/undo.stories.tsx` and `src/screens/single/moments/undo.stories.tsx`.

**Not owned, needed.** The roadmap must add these to this row. No other wave 6 row owns `src/storage/`.

- `src/storage/history.ts`
- `src/storage/useGame.ts`
- `src/storage/useGame.stories.tsx`
- `src/screens/single/moments/undo.tsx`

## Not included

- **The design's player names in labels** ("de Leo", "compra de Leo") and the card's name after a choice that left the phase. Not planned (Q1).
- **A visible Desfazer in other single-screen moments.** It waits on design and the owning rows (Q2). `Ctrl Z` works there already.
- **Cancelar on the single-screen target picker.** It is `wire-card-target`'s.
- **No redo, no undo in the lobby, and no engine change.**
- **No `Ctrl Z` in `useAdminShortcuts`.** The `wire-admin-shortcuts` row already leaves `Ctrl`/`Cmd Z` to this task.

## Steps

### 1. Storage: one step per card play, and no step for a mode switch

`src/storage/history.ts`:

- Add `"setScreenMode"` to `noHistory`. `useGame` already keeps the previous `lastAction` for those types, so the label doesn't change after a switch.
- Add `followUp: ReadonlySet<ActionInput["type"]>`, holding `chooseTarget`, `choosePosition`, `chooseLetter`, `chooseSteal` and `chooseRedirectTarget`.
  - These are the choices that finish a card play. Each is accepted only in its `choosing*` phase.
    - `playCard` opens the target, position and letter choices.
    - A Deflect (`playDefense`) opens the redirect-target choice.
    - `landAttack` opens the steal choice, once a Card Steal lands: right after `chooseTarget`, or after a host decision in the countdown.
  - They add no history entry. Unlike `noHistory`, their `lastAction` is still written, because `anim-letter` reads `lastActionType === "choosePosition"` for X-Ray.
  - So a follow-up choice merges with the step that opened it, and undo restores that step's entry.
    - Pressing Desfazer during or after the choice that follows a card play goes back to before the card in one press.
    - A host decision in between (`letAttackThrough`, Reverse, Deflect) stays a step of its own.
    - A Card Steal on a defended target takes two presses to go back before the card (owner confirmed, 2026-12-18).
- In `restore`, set `settings: { ...saved.settings, screenMode: current.settings.screenMode }`.

Card flows this covers, from `needs` in `src/engine/cards/*.ts` and `deflect.ts`:

| Card                           | Actions                                                              | Steps |
| ------------------------------ | -------------------------------------------------------------------- | ----- |
| Block, Curse, Toll             | `playCard` → `chooseTarget`                                          | one   |
| Card Steal, no defense         | `playCard` → `chooseTarget` → `chooseSteal`                          | one   |
| Card Steal, defended           | `playCard` → `chooseTarget`, then `letAttackThrough` → `chooseSteal` | two   |
| X-Ray                          | `playCard` → `choosePosition`                                        | one   |
| Banned Letter (after a miss)   | `playCard` → `chooseLetter`                                          | one   |
| Deflect, three or more players | `playDefense` → `chooseRedirectTarget`                               | one   |

Cards with no follow-up are each their own step, as before:

- `playCard` alone: Double, Extra Life, All or Nothing, Pressure, Remove 1 and 3 Letters, Second Chance, Cut In. Cut In's guess is its own later step, like any guess.
- `playDefense` alone: Shield, Capture, Reverse.

`src/storage/useGame.ts`: in `dispatch`, the history `add` also skips `followUp.has(action.type)`. Nothing else changes.

`src/storage/useGame.stories.tsx`, in the `Undo` story:

- **Load card sample:** writes a fixture turn to `db.game` and clears `db.history`. In the fixture:
  - Ana holds Block face up, Double and X-Ray.
  - Bruno holds no defense.
  - Carla holds a face-down Shield.
- **New buttons:**
  - "Play Block" (`playCard`), then "Target Bruno" or "Target Carla" (`chooseTarget`)
  - "Play Double"
  - "Play X-Ray", then "Position 0" (`choosePosition`)
- `lastAction` stays on the page, so the X-Ray check can read it.
- Update the developer notes that used "Switch mode" as an undoable action.

Check by hand, in two tabs:

1. Load card sample, then Play Block. History +1.
2. Target Bruno. History unchanged.
3. Undo. Ana holds Block again, and the phase is `turn`.
4. Play Block, then Undo during the choice. Same result.
5. Play Block, then Target Carla. The countdown opens. Undo during the countdown, and in one press Ana holds Block again and the phase is `turn`.
6. Play Double, then Undo. Double comes back, history −1.
7. Play Double, then Switch mode. History is unchanged and `lastAction` is still `playCard`. Undo: Double comes back and the mode stays switched.
8. Play X-Ray, then Position 0. `lastAction` reads `choosePosition` and history is +1 in total. Undo: X-Ray comes back.
9. Run `pnpm typecheck && pnpm lint`.

### 2. The label helpers

`src/i18n/pt-BR/wire-undo.ts` holds the wording, proposed for the owner to proofread:

- `undo: "Desfazer"` and `undoWhat: "Desfazer {what}"`
- `callLetter` "letra"; `guessWord` and `judgeGuess` "chute"; `passTurn` "passar a vez"
- `playCard` "carta jogada"; `chooseTarget` "ataque"
- `playDefense` "defesa"; `letAttackThrough` "deixar passar"; `declineAfterMiss` "recusa da carta"
- `resolveIncomingCard` "descarte"; `shopChoose` "escolha na loja"; `shopBuy` "compra"; `shopSkip` "pulo na loja"
- `startRound` and `nextRound` "rodada nova"; `endGame` "fim de jogo"
- `playerLeaves` "saída de jogador"; `playerJoins` "entrada de jogador"

`src/screens/undo.ts`:

- **`const what: Record<ActionInput["type"], MessageKey | null>`** covers every action type, like `refusedWhileHeld` in `E/reduce.ts`.
  - Steps only one card makes use that card's `i18n-cards` name:
    - `choosePosition` → `x-ray.name`
    - `chooseLetter` → `banned-letter.name`
    - `chooseSteal` → `card-steal.name`
    - `chooseRedirectTarget` → `deflect.name`
  - These are `null`: the lobby actions, `createGame`, `playAgain`, `backToLobby`, `setPause`, `timerExpired`, `openCardDetails`, `closeCardDetails`, `setScreenMode` and `undo`.
- **`canUndo(view: PublicView): boolean`** is true unless `lastActionType` is `null`, `createGame` or `playAgain`, or card details are open (`view.cardDetails !== null`, decision 93). Every button and both keyboard moments read it, so this one check covers them all.
- **`undoDetail(view: PublicView): string | null`** is the only place that changes if labels later gain detail.
  - When `view.phase.kind === "cutInGuess"`, it returns `t("i18n-cards.cut-in.name")`: "Desfazer Fura-fila" on the single screen and "Desfazer · Fura-fila" in the admin. The owner approved this, at `wire-cut-in`'s request.
  - For `playCard` or `chooseTarget`, it names the card when the view holds it: `phase.play.card` in a `choosing*` phase, or `phase.attack.card` in `reaction`. So "Desfazer Bloqueio" shows while the target is being chosen and during the countdown.
  - Otherwise it uses `t(what[type])`, or `null`.
- **`undoKeys = ["Ctrl+Z", "Meta+Z"] as const`** and **`undoAria = "Control+Z Meta+Z"`**, used by both screens.
  - `Meta+Z` is a Mac's Cmd Z.
  - The chip keeps `t("ui-host-controls.keyUndo")` ("Ctrl Z").
- Check: `pnpm typecheck && pnpm lint`.

### 3. The admin moment

`src/screens/admin/moments/undo.tsx`, default export `Undo: Moment`:

- **Where.** In every admin phase, in the 64 px slot under the players column: `absolute bottom-5 left-5 w-[332px] h-16`, with the 56 px button at the bottom. It stays visible with card details and the menu open, as in the design.
- **Content.** The undo icon (the inline SVG from `HostControls.stories.tsx`), a bold `t("wire-undo.undo")`, then ` · {detail}` in normal weight when `undoDetail` returns text, then the key chip.
- **Looks**, in theme tokens:
  - a 2 px border in `iron-685`, transparent fill, 10 px radius
  - text in `cream-300`, the detail in `brass-305`
  - 18 px text, a 10 px gap
  - the chip reuses `HostControls`' `key()` look
- **Behavior.**
  - `disabled={!canUndo(view)}` and `aria-keyshortcuts={undoAria}`.
  - A click dispatches `{ type: "undo" }`.
  - `useShortcuts(canUndo(view) ? Object.fromEntries(undoKeys.map((k) => [k, undo])) : {}, { capture: true })`. Keys typed in inputs are ignored by the hook.
- **Stories:** see Stories, `Screens/Admin/Undo`.
- **Check:** `pnpm typecheck && pnpm lint`. Then in `pnpm dev`, in split mode with the TV tab open:
  1. A wrong letter reads "Desfazer · letra".
  2. Pressing Desfazer brings back the letter, the turn and the timer in both tabs.
  3. A second press goes one more back.
  4. After a Block on a target, one press brings Block back to the hand.
  5. Back at `createGame`, the button is disabled.

### 4. The single screen: keyboard moment and button

`src/screens/single/moments/undo.tsx` (see Files owned), default export `Undo: Moment`:

- It renders `null`.
- It calls `useShortcuts` with each of `undoKeys` → dispatch `{ type: "undo" }` when `canUndo(view)`, otherwise `{}`, with `{ capture: true }`.
- `Ctrl Z` then works in every phase: after a miss, at the round end, under a covering moment, in Cut In, in every choosing step, during the countdown, in the shop and on the podium.
- While a guess is typed, the input has the focus, and `useShortcuts` ignores keys there.
- In Cut In, the guess input holds the focus. `Ctrl Z` works there through `wire-cut-in`'s `onKeyDownCapture` wrapper, not through this moment.

`src/screens/single/moments/turn.tsx`, the Desfazer entry only:

- **`undoAction: HostAction`:**
  - label: `undoDetail(view) ? t("wire-undo.undoWhat", { what }) : t("wire-undo.undo")`
  - `keys: [t("ui-host-controls.keyUndo")]`
  - `shortcut: undoAria`
  - the same icon
  - `disabled: !canUndo(view)`
  - `onClick` dispatches `{ type: "undo" }`
- **Where it goes:**
  - last in `running`, which covers the plain, paused and letter-limit lines
  - last in the time-up line
  - not in the guess line
- **No shortcut here.** The keyboard moment owns it.
- **Check:** in `pnpm dev`, a wrong letter reads "Desfazer letra". A click, `Ctrl Z` or `Cmd Z` brings it back. At the round end, `Ctrl Z` goes back into the round. While a guess is typed, there is no Desfazer, and `Ctrl Z` doesn't touch the game.

Then run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No engine change.

App side:

- `followUp` and the updated `noHistory` and `restore` in `src/storage/history.ts`.
- `canUndo`, `undoDetail`, `undoKeys` and `undoAria` in `src/screens/undo.ts`.

## Tests

None in Vitest: no engine code changes, and Vitest only runs `src/engine/**`. The storage story and the screens' `play` functions are the checks. Decision 93's check is a `play` function named after the rule, **"undo is refused while card details are open"**, in both the admin and the single-screen stories.

## Stories

**`Storage/Game record` → `Undo`** (step 1):

- a card play and its target undone in one press
- undo during the target choice
- undo during the countdown, back to before Block in one press
- X-Ray's position choice, with `lastAction` reading `choosePosition`
- a card with no follow-up undone on its own
- a mode switch that adds no step, and survives an undo

**`Screens/Admin/Undo`** (`S/admin/moments/undo.stories.tsx`) renders `AdminScreen` with fixtures:

- **After a letter:** "Desfazer · letra".
- **Choosing a target:** "Desfazer · Bloqueio" (`playCard`, `choosingTarget`).
- **After a Deflect target:** "Desfazer · Desvio".
- **Cut In guess:** `cutInGuess` phase, "Desfazer · Fura-fila".
- **After a buy:** "Desfazer · compra".
- **Paused:** the button is still enabled.
- **Podium:** after `endGame`.
- **Nothing to undo:** `createGame`; the button is disabled.
- **Eight players:** the list scrolls above the button.
- **Clicks:** a click, `Ctrl+Z` and `Meta+Z` each dispatch `{ type: "undo" }` once.
- **Disabled clicks:** neither a click nor `Ctrl+Z` dispatches.
- **Undo is refused while card details are open:** a card is open on the TV; "Desfazer · letra" is disabled, and neither a click, `Ctrl+Z` nor `Meta+Z` dispatches.

**`Screens/Single/Undo`** (`S/single/moments/undo.stories.tsx`) renders `SingleScreen`:

- **Turn, Paused, Time up, Letter limit:** "Desfazer letra" is last in the line.
- **Long label:** "Desfazer entrada de jogador" with the letter-limit status, three card chips and "Maria Eduarda Albuquerque". Nothing overflows.
- **Guessing:** no Desfazer.
- **Nothing to undo:** the button is disabled.
- **Undo is refused while card details are open:** the card-open moment; Desfazer is disabled and `Ctrl+Z` doesn't dispatch.
- **Shortcut:** `Ctrl+Z` dispatches in the turn, at the round end and after a miss. It doesn't dispatch while a guess is typed, or with nothing to undo.

## Risks and questions

**Roadmap changes for main:**

- Add `src/storage/history.ts`, `src/storage/useGame.ts`, `src/storage/useGame.stories.tsx` and `src/screens/single/moments/undo.tsx` to this row.
- Main already put `src/screens/undo.ts` on this row, and the `wire-admin-shortcuts` row already leaves `Ctrl`/`Cmd Z` here.
- Design answered Q2: add a Desfazer entry to `ui-round-end-raised` (round end) and `wire-podium` (podium). Each then depends on `wire-undo`.
- Q3, Q4, Q5, the Card Steal presses, Ctrl/Cmd Z and kind-only labels are recorded (decisions 89–92, 42 withdrawn, 93 added).

**Still open:**

- `Ctrl+Z` and `Meta+Z` both undo, and the chip reads "Ctrl Z" (owner confirmed, 2026-12-18). The label nouns in step 2 are proposals for the owner to proofread.

**Risks:**

- **`storage-undo`'s plan** described "Switch mode" as an undoable action. Its story notes change in step 1, and the merged plan file stays as history.
- **The label after the first undo of a defended Card Steal.** The state then sits in the countdown, so the label still names the card ("Desfazer · Roubo de carta"), though the next press undoes the whole play. That is fine under Q1 (a).
- **A new choice action** that finishes a card play must be added to `followUp`, or it becomes a step of its own.
- **Existing stories now show a disabled Desfazer.** `Screens/Admin` and `Screens/Single` have fixtures with `lastAction: null`, so design-reviewer should expect it.
