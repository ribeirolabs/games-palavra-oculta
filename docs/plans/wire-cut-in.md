# Plan: wire-cut-in

## Open questions for the owner

1. **Add `src/components/CutInTab/` to this row's Files owned?** Recommended: yes. The single screen and the TV draw the same tab row. Without the folder, the TV moment would import a named export from `S/single/moments/cutIn.tsx`, which pulls the single screen's moment into the TV bundle through an import cycle, and the shared row would have no stories of its own.
2. **Approve the looks the design doesn't draw:**
   - the TV tab under the guesser during the Cut In guess;
   - the admin judging panel (Acertou and Errou, with Shift+Enter and Shift+⌫);
   - the admin banner when several players can cut in;
   - keys 4, 5, … on the single-screen tabs when several players can cut in.
3. **Single screen, Cancelar (Esc) during the Cut In guess.** The plan's default dispatches `undo` to take the Cut In back. Is that OK, and is "Cancelar" the right label? The other option is to extend wire-undo so its Desfazer also shows in this line.
4. **Cut In while the turn player types her own word guess.** The scope allows it, because a word guess isn't a letter. On the single screen, though, Davi could steal Nina's spoken answer. The options:
   - (a) allow it, as planned;
   - (b) close the window once she starts a word guess. This needs a cards.md change and an edit to `turn.tsx`, outside this task's files;
   - (c) keep the tab visible but disabled.

   product-manager recommends (b).

5. **Under the host's pause, hide the single-screen tab or grey it?** The plan hides it. product-manager recommends grey, which matches the admin's button.
6. **The TV during the offer window.** (a) It shows nothing, as planned and recommended for now. (b) A later task gives it a non-interactive tab. That needs `PublicView.cutIn`, which is an engine change and its own follow-up.

## Goal

From the start of a turn until its first letter, the host sees who can play Cut In. On the single screen that is a blue "Fura-fila" tab with key 4 under the player's panel. In the admin it is "Davi pode usar Fura-fila" with a "Davi chutou" button. Pressing it plays the card. On the single screen the player then types the guess on the board, or Cancelar takes the Cut In back. In split mode the host marks the guess Acertou or Errou, and the TV shows who cut in.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Cut In: "Guess the word during another player's turn, before they call their first letter. A miss counts as your own wrong guess, and their turn continues."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Cut In has its own timing", and Cut In alone is labeled "Reação".
- [rules.md, Turns](../scope/rules.md#turns): "Guessing outside the turn requires the Cut In card". While the host's pause, the menu or the peek is on, guesses and cards are refused.
- [screens.md](../scope/screens.md):
  - the single-screen control line and the admin center show only the actions that are valid now;
  - Undo takes the game back to just before the last action.
- Design `single-screen`, "Começo da vez, com Fura-fila": the tab under Davi's panel, with key 4 (x 1180, y 192, 320×64, `aria-label` "Davi fura a fila").
- Design `host-panel`, "Começo da vez, com Fura-fila e o menu Partida aberto": the banner under the alphabet (center x 0, y 546, 578×72), with "Davi pode usar Fura-fila", "Só até a primeira letra de Nina" and "Davi chutou".
- Owner decisions, all already applied by the engine:
  - 36: no after-miss pause after a missed Cut In;
  - 44: the turn timer stops during the Cut In guess;
  - 64: Cut In is still open after a wrong guess saved by Second Chance;
  - 70: the turn player leaves during a Cut In guess;
  - 71: Cut In can still be played after the turn timer reaches zero.

## Files owned

From the roadmap, `{3}/cutIn.tsx`:

- `src/screens/single/moments/cutIn.tsx` (new)
- `src/screens/admin/moments/cutIn.tsx` (new)
- `src/screens/tv/moments/cutIn.tsx` (new)

The roadmap's conventions also give this task:

- `cutIn.stories.tsx` next to each of the three files ("Tests and stories").
- `src/i18n/pt-BR/wire-cut-in.ts` ("Translations").

**Needs a folder it doesn't own:** `src/components/CutInTab/` (`CutInTab.tsx`, `variants.ts`, `CutInTab.stories.tsx`). No other task touches it. Step 1 assumes the roadmap adds it to this row (question 1).

## Not included

- **No engine change.** `HostView.cutIn` (card-cut-in) already lists who can play Cut In now. `playCard`, `guessWord` and `judgeGuess` already handle the `cutInGuess` phase.
- **No offer on the TV.** `PublicView` has no `cutIn` list, and the TV can't work it out without running rules (question 6). Players see their own face-up Fura-fila on their panels.
- **No row note in the admin** ("Chuta agora" on the guesser's row): `S/admin/rowNote.ts` belongs to screen-admin.
- **No key for the admin's "X chutou"**, as in the design. The admin's Desfazer is wire-undo's.
- **Card details from the banner or the tab.** The cards in the panels already open details (wire-card-details).

## Steps

### 1. The tab row: `CutInTab`

`src/components/CutInTab/CutInTab.tsx` exports `CutInTabs`:

```ts
interface CutInTabsProps {
  /** `view.players`, in turn order: one slot per panel. */
  players: PublicPlayer[];
  /** `view.turn?.player`: its slot is the wide current panel. */
  current: PlayerId | null;
  /** Who gets a tab, each with its key label or none. */
  tabs: { player: PlayerId; key?: string }[];
  /** Buttons when given (single screen); plain labels otherwise (TV). */
  onCutIn?: (player: PlayerId) => void;
}
```

- **The row.** It draws the stage's players row again, with no panels: `absolute top-1 left-1/2 -translate-x-1/2` (under the players slot's 4 px border). Inside is a `PlayerRow` (`C/PlayerPanel/PlayerPanel.tsx`, so the zoom for six to eight players matches) with one empty slot per player: `w-110` for `current`, `w-80` for the others, as in `C/PlayerPanel/variants.ts`. A comment points there.
- **The tab.** A slot in `tabs` gets the tab at `mt-47` (the 188 px panel height):
  - 320×64, `rounded-b-[14px]`, a gradient from `steel-690` to `steel-850` and a 3 px inset ring in `steel-375`;
  - `CardArt card="cut-in"` at 42 px in `text-reaction-icon`, the label `t("i18n-cards.cut-in.name")` at 32 px bold, and the keycap when `key` is set, as in the design;
  - with `onCutIn`, a `<button>` (`pointer-events-auto`, `aria-keyshortcuts={key}`) named `t("wire-cut-in.cutsIn", { name })` = "{name} fura a fila". Without it, a `<div>` with the same label and no keycap.
- `variants.ts` holds the tab's slots. Every color comes from the theme's `steel-*` and `reaction-*` tokens.
- `src/i18n/pt-BR/wire-cut-in.ts`: `cutsIn: "{name} fura a fila"`. Steps 2 and 3 add more keys.
- Stories: see Stories.
- Check: `pnpm typecheck && pnpm lint`. The `Components/CutInTab` stories pass, and `OneTab`'s tab sits at x 1180, y 192 on a 1920×1080 canvas, as `single-screen` draws it.

### 2. Single screen: the tab, then the typed guess

`src/screens/single/moments/cutIn.tsx` default-exports a `Moment`. A small local `TabLayer` component draws the tabs for both branches. It is laid out like the Animations layer in `SingleScreen`: `pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-10 flex items-center justify-center overflow-hidden`. Inside it is a 1920×1080 canvas fitted with `useFit(box, canvas, 1920, 1080, "both")`, as `Stage` does, so a tab sits exactly under its panel. Only the tab buttons take clicks.

**Offer** (`phase.kind === "turn"`, `view.cutIn.length > 0`, not `isCovered(view)` (`S/single/covered.ts`), and no `heldByHost` reason (`E/reduce.ts`)):

- `TabLayer` with `CutInTabs`, where `tabs` is `view.cutIn` in turn order starting after the turn player. Keys are `"4"`, `"5"`, … up to `"9"`, one per holder in that order. The design draws only key 4; the rest are proposed (question 2).
- `onCutIn(player)` and the matching key send `playCard { player, card: "cut-in" }`. Keys: `useShortcuts({ "4": …, "5": … })`. The turn moment binds letters, Space, Enter and Shift+→, and wire-card-play binds 1 to 3, so 4 to 9 are free.
- When the turn player calls a letter, `view.cutIn` empties and the tabs go away. Under a host pause they are hidden, because the engine would refuse the card (question 5).

**Guess** (`phase.kind === "cutInGuess"`), keyed by `phase.player` so typed letters never carry over:

- **The stage.** `SingleStage` (`S/single/SingleScreen.tsx`) with `view`, `onCardClick`, `inert={isCovered(view)}` and `dimFooter`. There is no `onLetter` and no `overlay`, so card clicks and the input's refocus still reach the stage. `word` is `WordGuessInput` with `tiles`, `prizePosition`, the local `guess`, `onSubmit` and `onCancel` = cancel below.
- **The guesser's tab.** `TabLayer` with `tabs={[{ player: phase.player }]}` and no `onCutIn`, so the guesser keeps the blue tab while they type.
- **The control line.** `HostControls tone="gold"` with the status `t("ui-host-controls.guessing", { name })` and the letters-left detail, worded as in `turn.tsx`. The actions are:
  - Conferir (Enter), disabled until the guess is full;
  - Apagar (⌫);
  - Cancelar (Esc), only while `view.lastActionType === "playCard"`;
  - plus `onMenu`.
- **Cancelar.** It dispatches `{ type: "undo" }`, which takes the game back to just before the Cut In: the card is back in the hand and the turn timer has its time. In `cutInGuess` the last history entry is always that `playCard`. Pauses and card details are in `noHistory` (`src/storage/history.ts`), and `useGame` keeps `lastAction` through them. Label: `t("ui-host-controls.cancel")`. See question 3.
- **Submit.** It sends `guessWord { guess: fillGuess(view.tiles, guess), by: phase.player }`. After a miss the game goes back to `turn`, and the turn moment draws it again.
- **Keys.** The same as `turn.tsx`'s guess branch (A to Z, Backspace, Enter), plus Escape → Cancelar when it shows. None while covered.
- A `// ponytail:` comment above the guess branch: it repeats `turn.tsx`'s guess code (about 40 lines) because `turn.tsx` isn't owned here. Extract a shared guess-line helper once one task owns both files.
- Check: `pnpm typecheck && pnpm lint`, and these `Screens/Single/CutIn` stories pass: `Offer`, `Paused`, `Guess` and `GuessCancel`. No dev control deals Cut In, so the play functions are the behavior check. In `pnpm dev`, a fresh single-screen game still shows no tab, since nobody holds Cut In.

### 3. Admin: the banner, then Acertou or Errou

`src/screens/admin/moments/cutIn.tsx`, a `Moment`. It renders nothing while `view.cardDetails !== null` or `view.pendingCards.length > 0`, as `admin/moments/turn.tsx` does.

**Offer** (`phase.kind === "turn"`, `view.cutIn.length > 0`):

- **Place.** A banner in the 1440×900 canvas, where `host-panel` draws it: `absolute left-[408px] bottom-[18px] z-10 min-h-18 w-[578px]`, so its bottom edge is at y 882 as in the design. If its buttons wrap, the extra row grows it upward. It is drawn above the turn center's `AdminCenter`, which would otherwise take the clicks.
- **Look.** A 2 px `steel-555` border, a gradient from `steel-765` to `steel-850`, and `rounded-[10px]`.
- **Text.** On the left, `CardArt card="cut-in"` in `text-reaction-icon`, then the title and the subtitle `t("wire-cut-in.untilFirstLetter", { name: turnPlayer })` = "Só até a primeira letra de {name}". Holders are listed in turn order starting after the turn player:
  - one holder: `t("wire-cut-in.canCutIn", { name })` = "{name} pode usar Fura-fila";
  - several: `t("wire-cut-in.severalCanCutIn", { names })` = "{names} podem usar Fura-fila", with `names` from `new Intl.ListFormat("pt-BR")`.
- **Buttons.** On the right, a `flex flex-wrap justify-end gap-2` group with one button per holder in the same order: `t("wire-cut-in.guessed", { name })` = "{name} chutou". They use the `adminTurn().button()` slot (`C/AdminTurn/variants.ts`), are `disabled` under a `heldByHost` reason, have no key, and send `playCard { player, card: "cut-in" }`.

**Guess** (`phase.kind === "cutInGuess"`; the turn moment draws nothing then):

- **The panel.** `<AdminCenter>` holds a panel built from existing slots:
  - the head uses `choice()` (`C/AdminChoice/variants.ts`): title `t("wire-cut-in.cutsIn", { name })`, subtitle `t("wire-cut-in.missHint", { name: turnPlayer })` = "Se errar, a vez de {name} continua", and `TurnPaused` (`C/AdminChoice/AdminChoice.tsx`) as the aside when `view.turnTimer` is set;
  - under the head, "Vale {n}" (`ui-admin-turn-controls.worth`);
  - then Acertou and Errou drawn like `AdminTurn`'s (`adminTurn().guessButton({ tone })`, with the `Shift + Enter` and `Shift + ⌫` hints), disabled under a `heldByHost` reason.
- **Actions.** They send `judgeGuess { correct, by: phase.player }`. Keys: `useShortcuts({ "Shift+Enter", "Shift+Backspace" }, { capture: true })`, none while locked. `useAdminShortcuts` (wire-admin-shortcuts) binds keys only in phase `turn`, so they don't clash.
- Check: `pnpm typecheck && pnpm lint`, and these `Screens/Admin/CutIn` stories pass: `Offer`, `AtLetterLimit`, `Locked` and `Guess`.

### 4. TV: who cut in

`src/screens/tv/moments/cutIn.tsx`, a `Moment<PublicView>`. With `phase.kind === "cutInGuess"` it returns `<CutInTabs players={view.players} current={view.turn?.player ?? null} tabs={[{ player: phase.player }]} />` inside the stage overlay, with no `onCutIn`. In every other phase it renders nothing.

- The turn player's timer already shows paused.
- Nothing leaks: Cut In is never face down, and the TV never sees the typed guess.
- Check: all four commands (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`) pass, and the `Screens/TV/CutIn` `Guess` story's play function passes.

## State

None. The moments read `HostView.cutIn`, the `cutInGuess { player }` phase, `turnTimer`, `pauseReasons` and `lastActionType`. They dispatch:

- `playCard`;
- `guessWord` and `judgeGuess`, both with `by`;
- `undo`.

## Tests

No new engine tests. What this wires is already covered:

- `src/engine/cards/cut-in.test.ts` and `cut-in.edge.test.ts`:
  - the card opens `cutInGuess` and stops the timer;
  - it is refused after a letter, on your own turn, while out and outside `turn`;
  - two players can't cut in at once;
  - `hostView(state).cutIn` lists the right players and never the turn player.
- `src/engine/actions/guessWord.edge.test.ts`:
  - a right Cut In guess wins the round for the guesser;
  - a miss counts for them and resumes the turn;
  - only the Cut In player can guess (`by`);
  - guesses are refused under the host's reasons.
- `src/engine/actions/playerLeaves.test.ts`: the turn player leaving during the guess (decision 70).
- storage-undo's tests: undo restores the state before the last history action, and noHistory actions keep `lastAction`.

## Stories

Each screen story renders the whole screen (`SingleScreen`, `AdminScreen`, `TvScreen`) with `dispatch: fn()`. States come from `src/fixtures`: Nina's turn with `lettersCalled: 0`, Davi next, holding a face-up `cut-in`. The guess states come from `reduce(state, { type: "playCard", player: "davi", card: "cut-in", now, seed })`, so they are the engine's own and carry `lastAction` = that `playCard`.

**`Components/CutInTab`:**

- `OneTab`: five players, a tab with key 4 under Davi, as in the design. Its play function clicks "Davi fura a fila" and checks `onCutIn("davi")`.
- `TwoTabs`: keys 4 and 5.
- `EightPlayers`: the zoomed row.
- `Label`: no `onCutIn` and no keycap, as on the TV.

**`Screens/Single/CutIn`:**

- `Offer`: the tab under Davi. Its play function clicks it, then presses 4, and checks `playCard { player: "davi", card: "cut-in" }` each time.
- `AfterFirstLetter`: `lettersCalled: 1`, and there is no tab.
- `Paused`: the manual reason is on, there is no tab, and key 4 sends nothing.
- `Guess`: "Davi chuta", the guess input and the tab under Davi. Its play function:
  - clicks a hand card in a panel and checks `openCardDetails`, which proves no layer blocks it;
  - types the missing letters, presses Enter, and checks `guessWord` with `by: "davi"` and the filled word.
- `GuessCancel`: Esc and a click on Cancelar each send `{ type: "undo" }`.
- `GuessNoCancel`: `lastAction` is something other than `playCard`, and Cancelar is absent.

**`Screens/Admin/CutIn`:**

- `Offer`: the banner under the alphabet. Its play function clicks "Davi chutou" and checks `playCard`.
- `TwoHolders`: "Davi e Bia podem usar Fura-fila", two buttons in turn order.
- `AtLetterLimit`: Nina is at the wrong-letter limit from an earlier turn with `lettersCalled: 0`, so `AdminTurn` shows its "não pode mais chamar letras" line. Check that it isn't covered by the banner. If it is, the banner moves up, and the plan is updated.
- `Locked`: the menu reason is on, and the buttons are disabled.
- `Guess`: the panel with "45 vez em pausa". Its play function presses Shift+Enter, then clicks Errou, and checks `judgeGuess` `{ correct: true, by: "davi" }` and `{ correct: false, by: "davi" }`.
- `UnderDetails`: details are open, and nothing renders.

**`Screens/TV/CutIn`:**

- `Guess`: the tab under Davi's panel and the grey timer on Nina's. Its play function checks that the DOM has no "Escudo" from Davi's face-down Shield.
- `Offer`: nothing extra on the TV.

## Risks

- **The tab row copies the panel sizes** (`w-110`, `w-80`, `h-47`) from `C/PlayerPanel/variants.ts`. If the panels change size, the tab drifts. `Components/CutInTab/EightPlayers` and the single `Offer` story catch it.
- **The typed-guess code repeats `turn.tsx`'s guess branch.** Accepted, with a `ponytail:` note (step 2). Sharing it means editing `turn.tsx`, which screen-single owns and wire-undo touches in this wave.
- **No manual route in `pnpm dev`.** No dev control deals Cut In, so the stories' play functions are the behavior check. Each step names them.
- **Parallel tasks.** Nothing here touches `App.tsx`, `SingleScreen.tsx`, `AdminScreen.tsx`, `covered.ts`, `history.ts` or another task's moment. wire-card-target asks for a line in `S/admin/moments/turn.tsx`, and wire-card-position for one in `AdminScreen.tsx`. This plan needs neither. The admin banner sits in the turn center's bottom-left, clear of Desfazer's slot in the players column (wire-undo). Cancelar dispatches `undo` through `useGame`, which storage-undo already handles, so it doesn't wait for wire-undo.

## Review notes

- **design-reviewer:** check the single-screen tab (with key 4) and the admin offer banner against `single-screen` and `host-panel`. Skip these, which have no design, unless the owner approves a look (question 2):
  - the TV guess tab;
  - the admin judging panel;
  - the several-holders banner;
  - keys 5 and up.
