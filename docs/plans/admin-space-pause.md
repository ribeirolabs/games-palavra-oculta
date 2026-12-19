# Plan: admin-space-pause

## Goal

In split mode the host presses Space on the notebook to pause and resume the turn. Every other admin action is clicked, apart from the keys already shipped. Across the app, a key chip and `aria-keyshortcuts` appear only where that key does something, so the admin turn center shows only `Espaço` and the single screen's Cartas loses its digit chips.

## Scope

- [screens.md](../scope/screens.md), Admin keyboard (line 25). This task rewrites it to what v1 does (step 4).
- [screens.md](../scope/screens.md), Card details: the admin closes them with "Fechar na TV" or Esc (line 38). Its timers pause while the details are open (line 39), and pausing is not an action (line 47).
- [cards.md](../scope/cards.md), line 13: while a card waits for a discard choice, "every countdown pauses until it is made".
- [rules.md](../scope/rules.md), Turns: the game refuses player moves while the host's pause, the menu or the word peek is on.
- Design `host-panel`: the turn center's chips. This task only hides chips; it draws none.
- Parked plan `wire-admin-shortcuts` (branch `wire-admin-shortcuts`, 3e38e5a): its "When" reasoning and its blur fix are reused here.

## Owner decisions (2026-12-19)

1. **v1 admin keys are the shipped ones only:** Space (new), Esc in card details, Ctrl/Cmd Z for Desfazer, and Shift + Enter / Shift + ⌫ while judging a Cut In. The wave 6 `wire-*` admin moments bind no new keys and show no chips. Typed letters, Acertou, Errou, pass, Jogar and the choice moments' keys go to `later.md`.
2. **Space works only in the turn** (`phase.kind === "turn"`).
3. **The single-screen Cartas digit chips go now.** `wire-card-play` adds them back with its keys.
4. **The scope is updated in this task:** `screens.md` line 25 and a new `later.md` entry.

Space while card details are open needs no decision. The details already pause every timer (screens.md, line 39), and so does a waiting card (cards.md, line 13). So Space does nothing until they close.

## Files owned

- `docs/scope/screens.md` (the Admin keyboard line only)
- `docs/scope/later.md` (the new "Admin shortcuts" entry only)
- `src/screens/admin/shortcuts.ts`
- `src/screens/admin/AdminScreen.stories.tsx` (the new Space stories only)
- `src/screens/admin/moments/turn.tsx` (the `shortcuts` prop only)
- `src/components/AdminTurn/AdminTurn.tsx`, `src/components/AdminTurn/AdminTurn.stories.tsx`
- `src/components/AdminChoice/AdminChoice.tsx`, `src/components/AdminChoice/ChoiceOption.tsx`, `src/components/AdminChoice/variants.ts`, `src/components/AdminChoice/AdminChoice.stories.tsx`
- `src/components/AfterMissPrompt/AfterMissPrompt.tsx`, `src/components/AfterMissPrompt/AfterMissPrompt.stories.tsx`
- `src/components/TargetPicker/TargetPicker.tsx`, `src/components/TargetPicker/variants.ts`, `src/components/TargetPicker/TargetPicker.stories.tsx`
- `src/components/StealPicker/StealPicker.tsx`, `src/components/StealPicker/variants.ts`, `src/components/StealPicker/StealPicker.stories.tsx`
- `src/i18n/pt-BR/ui-admin-turn-controls.ts` (deleting the unused `keyPass` only)
- `src/i18n/pt-BR/ui-after-miss-prompt.ts` (deleting the unused `keyEsc` only)
- `src/screens/single/moments/turn.tsx` (the Cartas action's `keys` only)

`C/HostControls/` needs no change (see Not included), so the task doesn't touch it, although the roadmap row names it. `C/TargetPicker/` is also owned by `wire-card-target`. See "Clashes with wave 6".

## Approach

- **Only `AdminTurn` gets a prop:** `shortcuts?: readonly string[]`. It takes the list `adminKeys(view)` that `S/admin/shortcuts.ts` exports, so the chip and the binding come from one place. It is the only admin layout that gets a key in v1.
- **The admin-only layouts drop their chips outright** (`AdminCountdown`, `AdminShop`, `AdminDiscard`, `AfterMissPrompt`'s `admin` layout, and the `admin` layouts of `TargetPicker` and `StealPicker`). No caller will ever pass them a key in v1, so not drawing the chip is the smallest diff.
- **The stage layouts of `TargetPicker` and `StealPicker` stay as they are.** Their chips show only when the single moment passes `onPick` or `onCancel`, and that moment binds those keys. The TV passes neither.

## Not included

- **The other admin keys** (letters, Acertou, Errou, pass, Jogar, and keys in choice moments). They move to `later.md` (step 4).
- **Space outside the turn**, such as the shop, the pause after a miss, target picks or Cut In judging.
- **Shipped admin keys and their chips stay:** Esc in `S/admin/moments/cardDetails.tsx`, Ctrl/Cmd Z in `S/admin/moments/undo.tsx`, and Shift + Enter / Shift + ⌫ in `S/admin/moments/cutIn.tsx`.
- **Components that already show a chip only where its key is bound:**
  - `HostControls` and `CutInTabs`: the caller sets each chip. Every caller binds its chips, except the single-screen Cartas chips (step 4).
  - `CardDetailsClose`: it exists only where the caller passes `onClose`, and both callers bind Esc.
  - `GameMenu` (Esc): its only caller, `S/single/moments/menu.tsx`, binds Esc. `PeekWord` handles its own Enter and Esc.
- **The single-screen pause after a miss and the shop** need no change. `AfterMissPrompt`'s `stage` layout draws no chips, and both moments show only an Esc chip they bind.
- **`TargetPicker`'s stage "–" placeholder chip** stays: it lines the rows up and isn't a key hint.
- **No engine change.**

## Steps

### 1. Space pauses the admin, and a mouse click doesn't keep the focus

`src/screens/admin/shortcuts.ts`:

- `export function adminKeys(view: HostView): readonly string[]` returns `["Space"]` while `view.phase.kind === "turn"`, `view.turn` is set and `!isCovered(view)` (`src/screens/single/covered.ts`), and `[]` otherwise. `isCovered` covers open card details, a card waiting for a discard choice (`pendingCards`, so Space never turns the pause on then), the menu and the word peek. The engine doesn't refuse `setPause` during the menu or a peek, so this check is the guard. A comment says so.
- `useAdminShortcuts(view, dispatch)` replaces the no-op. It binds `Space` → `setPause { reason: "manual", paused: !view.pauseReasons.includes("manual") }` only when `adminKeys(view)` includes it, through `useShortcuts`, without `capture`, so a moment's own keys win.
- **Blur:** one `useEffect` adds a `click` listener on `window` and removes it on unmount. It blurs only the clicked button, and only after a mouse click:

  ```ts
  const b =
    event.target instanceof Element ? event.target.closest("button") : null;
  if (event.detail > 0 && b === document.activeElement) b.blur();
  ```

  Why: `useShortcuts` lets a focused button take Space (`pressesControl`). In Chrome a mouse click leaves the button focused, so clicking Errou and then pressing Space would judge another wrong guess. Keyboard presses have `detail === 0`, so a host who tabs to a button keeps the native Space and Enter. A comment says the listener covers every admin moment.

- `src/screens/admin/AdminScreen.stories.tsx`: the Space stories (see Stories).
- Check: `pnpm typecheck && pnpm lint`. Then `pnpm dev` in split mode with the TV tab open:
  1. Press Space. The ring greys and the button reads "Continuar" in both tabs. Press Space again to resume.
  2. Click Errou, then press Space. The game pauses, and no second guess is judged.
  3. Tab to Pausar and press Space. It still toggles once.
  4. Open a card's details and press Space. Nothing pauses.

### 2. The admin turn shows only the Space chip

- `src/components/AdminTurn/AdminTurn.tsx`:
  - Add `shortcuts?: readonly string[]` ("combos the caller binds; in v1 only `Space` has a chip"). Pausar/Continuar shows its `Espaço` chip and sets `aria-keyshortcuts="Space"` only when `"Space"` is listed.
  - Delete the other chips and their `aria-keyshortcuts`: Passar a vez's `Shift →`, the hint line under Acertou and Errou, and Jogar's digit.
- `src/screens/admin/moments/turn.tsx`: pass `shortcuts={adminKeys(view)}`, imported from `../shortcuts`. Under the menu or the peek, the list is empty, so no `Espaço` chip shows while Space does nothing.
- Stories: see Stories.
- Check: `pnpm storybook`. `Components/AdminTurn` `Turn` shows only `Espaço`, and `NoShortcuts` shows no chip.

### 3. The admin-only layouts drop their chips

None of these is used by a screen yet, so no caller changes.

- `src/components/AdminChoice/ChoiceOption.tsx`: delete `keyLabel`, `shortcut` and the chip `<span>`.
- `src/components/AdminChoice/AdminChoice.tsx`:
  - `AdminCountdown`, `AdminShop` and `AdminDiscard` stop passing `keyLabel` and `shortcut`.
  - `AdminShop`'s Pular loses `aria-keyshortcuts` and its Esc chip.
- `src/components/AfterMissPrompt/AfterMissPrompt.tsx`: the `admin` layout's options stop passing them.
- `src/components/TargetPicker/TargetPicker.tsx`:
  - `AdminTile` loses its `aria-keyshortcuts` and draws its existing spacer where the chip was.
  - The admin Cancelar loses its Esc chip and `aria-keyshortcuts`.
  - `PlayerRow` and the stage Cancelar are unchanged.
- `src/components/StealPicker/StealPicker.tsx`: in the `admin` layout, the slots get no chip and no `aria-keyshortcuts`, and Cancelar gets no Esc chip or `aria-keyshortcuts`. The stage layout is unchanged.
- Delete what this leaves unused: `choice`'s `key` slot (`AdminChoice/variants.ts`), the admin-only `key` and `chip` slots in `TargetPicker/variants.ts` and `StealPicker/variants.ts`, `ui-after-miss-prompt.keyEsc` and `ui-admin-turn-controls.keyPass`. Grep for each before deleting it. `ui-admin-turn-controls.keyCorrect` and `keyWrong` stay, because the Cut In judging screen uses them.
- Stories: see Stories. The stage assertions (`TargetPicker.stories.tsx` "3", `StealPicker.stories.tsx` "2") stay as they are.
- Check: `pnpm storybook`. The admin stories of these components show no chips, and the stage stories look as before.

### 4. The single screen's Cartas chips, and the scope

- `src/screens/single/moments/turn.tsx`: remove `keys: playableSlots.map(String)` from the Cartas action. Replace the comment "Chips only: wire-card-play binds the digit keys" with "wire-card-play adds the digit chips with their keys."
- `docs/scope/screens.md`: replace line 25 with:

  > - **Admin keyboard:** during a turn, Space pauses and resumes. Esc closes card details, Ctrl Z or Cmd Z undoes, and while a Cut In guess is judged, Shift + Enter marks it right and Shift + ⌫ wrong. Everything else in the admin is clicked. Undo names the action it would undo.
  > - **Key hints:** a control shows a key hint only where that key works, in every view.

- `docs/scope/later.md`: add:

  > ## Admin shortcuts
  >
  > More keys for the admin, delayed by the owner (2026-12-19): typing a letter to call it, Shift + Enter for Acertou, Shift + ⌫ for Errou, Shift → to pass, digits for Jogar, and keys for the admin's choice moments (targets, positions, banned letters, steals, defenses, the shop, the discard and the pause after a miss). The parked plan is on branch `wire-admin-shortcuts`.

- Check: `pnpm storybook`. `Screens/Single` `Turn` shows "Cartas" with no digit chips.

Then run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No engine change.

## Tests

No new engine test: the engine doesn't change. The hook relies on `src/engine/actions/setPause.test.ts`, `setPause.edge.test.ts` and `src/engine/pauseGate.edge.test.ts`. Its behavior is checked by the stories below.

## Stories

- `Screens/Admin` (`AdminScreen.stories.tsx`; `dispatch` is already `fn()`):
  - `Turn`: its play collects every `[aria-keyshortcuts]` value and expects exactly `"Space"` and `undoAria` (`src/screens/undo.ts`).
  - `SpacePauses`: from `Turn`, pressing Space sends `setPause { reason: "manual", paused: true }`.
  - `SpaceResumes`: from `Paused`, pressing Space sends `paused: false`.
  - `SpaceUnderCardDetails`: from `CardOnTv`, pressing Space sends nothing.
  - `SpaceWithWaitingCard`: a state with `pendingCards` set. Pressing Space sends nothing.
  - `SpaceUnderMenu`: `pauseReasons` holds `"menu"`. There is no `Espaço` chip and no `aria-keyshortcuts="Space"`, and Space sends nothing.
  - `ClickThenSpace`: click Errou, then press Space. `judgeGuess` is sent once, and the last action is `setPause`.
- `Components/AdminTurn`: the meta args get `shortcuts: ["Space"]`, as the admin passes it. `Turn`'s play checks that only the pause button has `aria-keyshortcuts`. New: `NoShortcuts`, with no chip and no `aria-keyshortcuts` anywhere.
- `Components/AdminChoice` and `Components/AfterMissPrompt`: each `Clicks` play also checks that `canvasElement.querySelector("[aria-keyshortcuts]")` is null. No new story: there is only one state.
- `Components/TargetPicker` and `Components/StealPicker`: each `Admin` story gets a play with the same null check. The stage stories keep their chip and aria assertions, so both states show.

## Clashes with wave 6

The rule for every task: **draw a chip only for a key you bind.** Under decision 1, admin moments bind no new keys, so they pass nothing and draw no chips. None of these tasks has changed the components on its branch yet.

| Task                   | Admin moment                                                                                                                                                                                                         | Single moment                                                                                                                                        | Files owned overlap                                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `wire-card-target`     | Binds no digits or Esc. `TargetPicker layout="admin"` draws no chips.                                                                                                                                                | Binds digits and Esc as planned. The stage chips show with `onPick` and `onCancel`.                                                                  | **Yes:** `C/TargetPicker/`. It runs after this task. Its branch plan says it doesn't own `TargetPicker` and must be updated. |
| `wire-card-steal`      | Binds no digits. `StealPicker layout="admin"` draws no chips.                                                                                                                                                        | Binds the digits unless `locked`. While locked it passes `pickable` without `onPick`, so the chips stay (as the design draws them) and no key works. | No.                                                                                                                          |
| `wire-after-miss`      | Binds no 1, 2 or Esc. `AfterMissPrompt layout="admin"` draws no chips. Its plan's "matching the chips the prompt already draws" goes.                                                                                | Unchanged: it binds the keys its control line shows.                                                                                                 | No.                                                                                                                          |
| `wire-incoming-card`   | Binds no 1–3, Esc or Space. `AdminDiscard` draws no chips. Its Continuar under a carried pause is click-only, with no Space chip.                                                                                    | Unchanged.                                                                                                                                           | No.                                                                                                                          |
| `wire-shop`            | Binds no 1–4 or Esc. `AdminShop` draws no chips. Space doesn't work in the shop (decision 2), so a pause carried in from the round end needs a visible Continuar, as `wire-incoming-card` has. This replaces its Q2. | Unchanged: 1–4 and Esc, bound.                                                                                                                       | No.                                                                                                                          |
| `wire-card-letter`     | Binds no typed letters and no Esc. Its Cancelar has no Esc chip.                                                                                                                                                     | Unchanged.                                                                                                                                           | No.                                                                                                                          |
| `wire-card-position`   | Binds no Esc. Its Cancelar has no Esc chip.                                                                                                                                                                          | Unchanged.                                                                                                                                           | No.                                                                                                                          |
| `wire-round-end-split` | Binds no Enter. The next-round button has no chip.                                                                                                                                                                   | (The single round end is already wired: Enter, bound.)                                                                                               | No.                                                                                                                          |
| `wire-podium`          | Binds no keys. No chips.                                                                                                                                                                                             | Enter, bound, as today.                                                                                                                              | No.                                                                                                                          |
| `wire-admin-shortcuts` | Moves to `later.md`.                                                                                                                                                                                                 | —                                                                                                                                                    | `S/admin/shortcuts.ts`, but it already depends on this task.                                                                 |
| `wire-admin-card-play` | Jogar stays click-only.                                                                                                                                                                                              | —                                                                                                                                                    | `S/admin/moments/turn.tsx` (another line). It runs after this task.                                                          |

In wave 7:

- `wire-reaction`: its admin moment binds no keys, and `AdminCountdown` draws no chips.
- `wire-card-play`: puts the Cartas digit chips back with its keys.
- `wire-game-menu`: `GameMenu` always draws an Esc chip. The admin menu binds no Esc under decision 1, so that task needs a way to hide the chip in the admin.

### Roadmap changes needed (for `main/`)

- This row: Files owned as listed above, and Covers adds `later.md`.
- `wire-card-play`: Files owned adds "`S/single/moments/turn.tsx` (the Cartas action's digit chips)", and Done when adds "the Cartas action shows the digit chips again, each one bound".
- `wire-admin-shortcuts`: now in `later.md`. Park the row or drop it.
- Add `admin-space-pause` to Depends on for `wire-card-target` (same files), and point the other `wire-*` rows in the table at the rule "draw a chip only for a key you bind; admin binds no new keys".
- "Files shared inside a wave":
  - `C/TargetPicker/`: admin-space-pause, then wire-card-target.
  - `S/admin/moments/turn.tsx`: wire-card-details, then admin-space-pause, then wire-admin-card-play.
  - `S/single/moments/turn.tsx`: admin-space-pause after wire-cut-in, before the wave-7 tasks.
  - `C/AdminTurn/AdminTurn.tsx`: admin-space-pause after wire-cut-in.

## Risks and questions

- **Design changes for `design-reviewer`:**
  - The admin turn differs from `host-panel`: the hint line under Acertou and Errou is gone, Passar a vez has no `Shift →` and Jogar has no digit.
  - The admin choice layouts and the admin pickers lose their chips.
  - The single screen's Cartas loses its digit chips (`single-screen`, `single-screen-control-line`).
  - The owner decided the design files stay as they are: the chips are hints, not crucial, so `design-reviewer` treats their absence as intended.
- **`event.detail` in stories.** `ClickThenSpace` relies on user-event giving a click `detail > 0`. If it gives 0, that story can't prove the blur, and manual check 2 covers it.
- **`isCovered` lives in the single screen's folder.** The admin reuses it because its four conditions are the ones needed. If that layer table gains a reason that doesn't apply to the admin, `adminKeys` needs its own check.

### For the owner

1. **Coordination with wave 6.** Recommended: land this task first. The `wire-*` tasks then follow the rule in the table, and `wire-card-target` takes `C/TargetPicker/` after this task. The other choice is to let them land first and have this task strip their admin chips after a rebase, but then it would edit files they own.
