# Plan: wire-cut-in

## Goal

From the start of a turn until its first letter, the host sees who can play Cut In:

- **Single screen:** a blue "Fura-fila" tab with key 4 under the player's panel.
- **Admin:** "Davi pode usar Fura-fila" with a "Davi chutou" button.

Pressing it plays the card and the turn timer stops:

- **Single screen:** the player types the guess on the board, and "Desfazer Fura-fila" takes the card back.
- **Split mode:** the host marks the guess Acertou or Errou, and the TV shows "Está chutando" under the guesser.

While the game is paused, the offer stays on screen, greyed. On the single screen it closes while the turn player types her own word guess.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Cut In row. It covers:
  - the window: from the turn's start until its first letter;
  - no countdown: the host picks the player;
  - the turn timer stops during the guess and resumes after a miss;
  - "Once the card is played there is no cancel step; the host's Undo can still take it back";
  - one guess at a time;
  - "On the single screen, the offer also closes while the turn player types her own word guess."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): Cut In is labeled "Reação".
- [rules.md, Turns](../scope/rules.md#turns): while the host's pause, the menu or the peek is on, guesses and cards are refused.
- Design, every Cut In state:
  - `single-screen`, "Começo da vez, com Fura-fila": one tab, key 4;
  - `single-screen-cut-in-two-holders`: keys 4 and 5, in seat order after the turn player;
  - `single-screen-cut-in-paused`: a grey disabled tab that keeps its keycap;
  - `single-screen-cut-in-typing`: "Está chutando" under the guesser, "Davi está chutando", "Faltam 4 letras", Conferir, Apagar, "Desfazer Fura-fila" (Ctrl Z);
  - `host-panel`, "Começo da vez, com Fura-fila…": one holder;
  - `host-panel-cut-in-two-holders` and `host-panel-cut-in-many-holders`: "Quem chutou com Fura-fila?", with name buttons;
  - `host-panel-cut-in-paused`: grey, "Volta quando o jogo continuar", the button disabled;
  - `host-panel-cut-in-paused-two-holders`: paused with two or more holders. "Quem chutou com Fura-fila?", "Volta quando o jogo continuar", one disabled name button each (the `off` style at 45 % opacity, dashed border); three or more wrap as in `many-holders`, only the colors change;
  - `host-panel-cut-in-judging`: Acertou and Errou, with "Desfazer · Fura-fila" and the row notes;
  - `tv-cut-in-guessing`: the TV during the guess.
- Owner decisions 36, 44, 64, 70 and 71, all already applied by the engine.

## Files owned

From the roadmap:

- `src/screens/single/moments/cutIn.tsx`, `src/screens/admin/moments/cutIn.tsx`, `src/screens/tv/moments/cutIn.tsx` (new), with a `cutIn.stories.tsx` next to each.
- `src/components/CutInTab/` (new): `CutInTab.tsx`, `variants.ts`, `order.ts`, `CutInTab.stories.tsx`.
- `src/screens/single/moments/turn.tsx`, but only the part that hides the Cut In tabs while the turn player types a word guess. **wire-undo merges first**, because it edits the same file (the Desfazer entry). Rebase on it before step 2.
- `src/i18n/pt-BR/wire-cut-in.ts` ("Translations").

**Also owned, per the owner (Q7, Q8), plus one wire-undo line (Q9):**

- `src/theme/colors.css`, for four colors the new designs use;
- `src/screens/admin/rowNote.ts`, for the judging row notes;
- `src/screens/undo.ts` stays wire-undo's: it adds the Cut In name to `undoDetail` (Q9).

## Not included

- **No engine change.** `HostView.cutIn` (card-cut-in) lists who can play Cut In now. `playCard`, `guessWord` and `judgeGuess` already handle `cutInGuess`.
- **No offer on the TV** (owner decision Q6): it draws only the guess.
- **No cancel step and no Esc during the guess.** The card comes back only through Undo.
- **No key for the admin's buttons**, as the designs draw them.
- **The admin's Desfazer button and the single screen's Ctrl Z moment** are wire-undo's (`S/admin/moments/undo.tsx`, `S/single/moments/undo.tsx`).

## Steps

### 1. The tab row: `CutInTab`

**`src/components/CutInTab/order.ts`** exports `afterTurn(players: PublicPlayer[], current: PlayerId | null, ids: PlayerId[]): PlayerId[]`. It returns `ids` in seat order, starting with the seat after `current`. In the designs this gives Davi then Bia, and Davi, Maria Clara, Guilherme. Both screens use it.

**`src/components/CutInTab/CutInTab.tsx`** exports `CutInTabs`:

```ts
interface CutInTabsProps {
  /** `view.players`, in seat order: one slot per panel. */
  players: PublicPlayer[];
  /** `view.turn?.player`: its slot is the wide current panel. */
  current: PlayerId | null;
  /** Who gets a tab, with its key label ("4", "5", …) when it has one. */
  tabs: { player: PlayerId; key?: string }[];
  /** offer: blue buttons; paused: grey disabled buttons; guessing: "Está chutando". */
  look: "offer" | "paused" | "guessing";
  onCutIn?: (player: PlayerId) => void;
}
```

**The row.** It draws the stage's players row again, without panels:

- Placed at `absolute top-1 left-1/2 -translate-x-1/2`, under the players slot's 4 px border.
- Inside is a `PlayerRow` (`C/PlayerPanel/PlayerPanel.tsx`), so the zoom for six to eight players is the same.
- One empty slot per player: `w-110` for `current`, `w-80` for the others, as in `C/PlayerPanel/variants.ts`. A comment points there.

**The tab.** A slot in `tabs` gets a tab at `mt-47`, the 188 px panel height:

- Shape: 320×64, `rounded-b-[14px]`.
- Content: `CardArt card="cut-in"` at 42 px, a bold 32 px label, then the keycap (24 px, 1 px `currentColor` border, 80% opacity) when `key` is set.

The three looks:

| `look`     | Element                                                                                           | Fill                      | Inset ring (3 px) | Text        | Label                                            | Name                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------- | ------------------------- | ----------------- | ----------- | ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `offer`    | `<button>`, `pointer-events-auto`, `aria-keyshortcuts={key}`, `onClick={() => onCutIn?.(player)}` | `steel-690` → `steel-850` | `steel-375`       | `cream-100` | `t("i18n-cards.cut-in.name")`                    | `t("wire-cut-in.cutsIn", { name })` = "{name} fura a fila"                           |
| `paused`   | `<button disabled>`                                                                               | flat `#1a1d1c`            | `iron-750`        | `iron-440`  | the same, with the keycap                        | `t("wire-cut-in.unavailable", { name })` = "{name}: Fura-fila indisponível na pausa" |
| `guessing` | `<div role="status">`, no keycap                                                                  | `#4a7393` → `#25405a`     | `#b9d4e6`         | white       | `t("wire-cut-in.guessingTab")` = "Está chutando" | `t("wire-cut-in.isGuessing", { name })` = "{name} está chutando"                     |

`variants.ts` holds the slots. Every color is a theme token; the four hex values become theme tokens (Q7).

Stories: see Stories.

Check: `pnpm typecheck && pnpm lint`. The `Components/CutInTab` stories pass, and `OneTab` puts Davi's tab at x 1180, y 192 on the 1920×1080 canvas.

### 2. Single screen: the offer, then the typed guess

**`src/screens/single/moments/cutIn.tsx`** has two parts.

**A named export, `CutInOffer({ view, dispatch }: { view: HostView; dispatch: Dispatch })`.** It renders `null` unless the phase is `turn`, `view.cutIn` is not empty and `!isCovered(view)`. Otherwise it draws `TabLayer` with `CutInTabs`:

- `tabs`: `afterTurn(view.players, view.turn.player, view.cutIn)`, keyed `"4"`, `"5"`, … `"9"` in that order. A seventh holder gets no key (Q10).
- `look`: `"paused"` while a `heldByHost` reason is on (`E/reduce.ts`), otherwise `"offer"`.
- `onCutIn(player)` and the matching key send `playCard { player, card: "cut-in" }`.
- Keys: `useShortcuts` binds them only for `"offer"`. 1 to 3 are the hand cards (wire-card-play), and the turn moment doesn't bind digits.

**`TabLayer`, local to the file.** It is a click-through layer laid out like the Animations layer in `SingleScreen`: `pointer-events-none absolute inset-x-0 top-0 bottom-22.5 z-10 flex items-center justify-center overflow-hidden`. Inside it is a 1920×1080 canvas fitted with `useFit(box, canvas, 1920, 1080, "both")`, as `Stage` does. Only the tab buttons take clicks.

**`src/screens/single/moments/turn.tsx`** gets the Cut In part only, after wire-undo's Desfazer entry:

- `TurnMoment` returns `<>{stage}{guess === null && <CutInOffer view={view} dispatch={dispatch} />}</>`, where `stage` is today's `<SingleStage … />`.
- So the offer closes while the turn player types her word guess and comes back if she cancels.
- That is one import and the fragment, nothing else.

**The default `Moment`** draws only `phase.kind === "cutInGuess"`. It is keyed by `phase.player`, so typed letters never carry over:

- **The stage.** `SingleStage` (`S/single/SingleScreen.tsx`) with:
  - `view`, `onCardClick`, `inert={isCovered(view)}` and `dimFooter`;
  - no `onLetter` and no `overlay`, so card clicks and the input's refocus still reach the stage;
  - `word`: `WordGuessInput` inside a wrapper `div`. `onCancel` is a no-op, because there is no cancel step.
- **The guesser's tab.** `TabLayer` with `CutInTabs look="guessing" tabs={[{ player: phase.player }]}`.
- **The control line** follows `single-screen-cut-in-typing`. It is `HostControls tone="gold"` with:
  - status `t("wire-cut-in.isGuessing", { name })` = "Davi está chutando";
  - the letters-left detail, worded as in `turn.tsx`;
  - Conferir (Enter), disabled until the guess is full;
  - Apagar (⌫);
  - Desfazer, then `onMenu`.
- **Desfazer.** It reuses wire-undo's `src/screens/undo.ts`:
  - label `t("wire-undo.undoWhat", { what: undoDetail(view) })`, which must read "Desfazer Fura-fila" (Q9);
  - `keys: [t("ui-host-controls.keyUndo")]` and `shortcut: undoAria`;
  - `disabled: !canUndo(view)`;
  - its `onClick` dispatches `{ type: "undo" }`.
- **Ctrl Z.** The guess input has the focus, and `useShortcuts` ignores keys typed in inputs, so wire-undo's single undo moment can't see Ctrl Z here. The wrapper `div` therefore gets an `onKeyDownCapture` that turns Ctrl+Z and Meta+Z into `{ type: "undo" }` with `preventDefault`, checking `undoKeys`.
- **Submit.** It sends `guessWord { guess: fillGuess(view.tiles, guess), by: phase.player }`. After a miss the game goes back to `turn`.
- **Keys.** A to Z, Backspace and Enter, as in `turn.tsx`'s guess branch. No Escape. None while covered.
- A `// ponytail:` comment above the guess branch: it repeats about 40 lines of `turn.tsx`'s guess code. Extract a shared guess line once one task owns both.

Check: `pnpm typecheck && pnpm lint`. These `Screens/Single/CutIn` play functions pass: `Offer`, `Paused`, `TurnPlayerTyping`, `Guess` and `GuessUndo`. No dev control deals Cut In, so the play functions are the behavior check.

### 3. Admin: the banner, then Acertou or Errou

**`src/screens/admin/moments/cutIn.tsx`**, a `Moment`. It renders nothing while `view.cardDetails !== null` or `view.pendingCards.length > 0`, as `admin/moments/turn.tsx` does.

**Offer** (`phase.kind === "turn"` and `view.cutIn` not empty). `holders = afterTurn(…)`.

**Place.** `absolute left-[408px] bottom-[18px] z-10 min-h-18 w-[578px]`, so the bottom edge is at y 882 in every design:

- 72 px high for one or two holders;
- 130 px for three (`many-holders`), with the buttons wrapping onto a second row (`flex flex-wrap`).

It is drawn above the turn center's `AdminCenter`, which would otherwise take the clicks.

**Look.**

- Running: a 2 px `steel-555` border, `steel-765` → `steel-850`, `rounded-[10px]`.
- Paused (a `heldByHost` reason): a 2 px `iron-750` border, flat `#1a1d1c` as a theme token (Q7), and every button `disabled` (the `off` style at 45 % opacity with a dashed border, as in `host-panel-cut-in-paused` and `-paused-two-holders`).

**Text and buttons**, by design:

| Holders | Title                                                                | Subtitle (running)                                                                              | Buttons                                                                |
| ------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| One     | `t("wire-cut-in.canCutIn", { name })` = "{name} pode usar Fura-fila" | `t("wire-cut-in.untilFirstLetter", { name: turnPlayer })` = "Só até a primeira letra de {name}" | one, `t("wire-cut-in.guessed", { name })` = "{name} chutou"            |
| Several | `t("wire-cut-in.whoCutIn")` = "Quem chutou com Fura-fila?"           | the same                                                                                        | one per holder in `holders` order, each showing the player's name only |

- While paused, the subtitle is `t("wire-cut-in.backWhenResumed")` = "Volta quando o jogo continuar".
- Every button uses the `adminTurn().button()` look (46 px high in the design). None has a key.
- Each sends `playCard { player, card: "cut-in" }`.

**Guess** (`phase.kind === "cutInGuess"`), following `host-panel-cut-in-judging` in `<AdminCenter>`, with the `choice()` slots (`C/AdminChoice/variants.ts`):

- **Head:**
  - `CountdownRing size="xs"` on `view.turnTimer`, which is stopped, so the ring is grey with the time left;
  - title `t("wire-cut-in.cutsIn", { name })` = "Davi fura a fila";
  - subtitle `t("wire-cut-in.missHint", { name: turnPlayer })` = "Se errar, a vez de Nina continua";
  - an aside of two lines: `t("wire-cut-in.turnPaused", { name: turnPlayer })` = "Vez de Nina em pausa" and `t("wire-cut-in.backAfterGuess")` = "Volta depois do chute".
- **Body:**
  - a lead `Card` for `cut-in` with the caption `t("ui-target-picker.cardOf", { name })` = "Carta de Davi". It is drawn with the `choice()` `lead` and `leadCaption` slots and the arrow, because `AdminChoice`'s `Lead` isn't exported;
  - then `t("wire-cut-in.guessedWord", { name })` = "Davi chutou a palavra" and "Vale {n}" (`ui-admin-turn-controls.worth`);
  - then Acertou and Errou with `adminTurn().guessButton({ tone })` and the `Shift + Enter` / `Shift + ⌫` hints, disabled under a `heldByHost` reason.
- **Actions.** `judgeGuess { correct, by: phase.player }`. Keys: `useShortcuts({ "Shift+Enter", "Shift+Backspace" }, { capture: true })`, none while locked. `useAdminShortcuts` binds only in phase `turn`.

Check: `pnpm typecheck && pnpm lint`. These `Screens/Admin/CutIn` play functions pass: `Offer`, `TwoHolders`, `ManyHolders`, `Paused`, `PausedTwoHolders`, `AtLetterLimit` and `Guess`.

### 4. TV: who is guessing

**`src/screens/tv/moments/cutIn.tsx`**, a `Moment<PublicView>`. With `phase.kind === "cutInGuess"` it returns `<CutInTabs look="guessing" players={view.players} current={view.turn?.player ?? null} tabs={[{ player: phase.player }]} />` in the stage overlay, as `tv-cut-in-guessing` draws it. Otherwise it renders nothing.

- Nina's timer already shows paused.
- Nothing leaks: Cut In is never face down, and the TV never sees a typed guess.

Check: all four commands (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`) pass, and the `Screens/TV/CutIn` `Guess` play function passes.

## State

None. The moments read `HostView.cutIn`, the `cutInGuess { player }` phase, `turnTimer` and `pauseReasons`. They dispatch `playCard`, `guessWord` and `judgeGuess` (both with `by`), and `undo`.

## Tests

No new engine tests. Already covered:

- `src/engine/cards/cut-in.test.ts` and `cut-in.edge.test.ts`:
  - the card opens `cutInGuess` and stops the timer;
  - it is refused after a letter, on your own turn, while out and outside `turn`;
  - one guess at a time;
  - `hostView(state).cutIn` is correct and never lists the turn player.
- `src/engine/actions/guessWord.edge.test.ts`:
  - a right guess wins the round for the guesser;
  - a miss counts for the guesser and resumes the turn;
  - only the Cut In player can guess;
  - guesses are refused under the host's reasons.
- `src/engine/actions/playerLeaves.test.ts`: the turn player leaving during the guess (decision 70).
- storage-undo's tests: undo restores the state before `playCard`.

`afterTurn` is two lines of index arithmetic, so its check is the stories' key order (4 = Davi, 5 = Bia).

## Stories

Screen stories render the whole screen (`SingleScreen`, `AdminScreen` or `TvScreen`) with `dispatch: fn()`. The base state comes from `src/fixtures`:

- Bia, Leo, Nina, Davi, Rui;
- Nina's turn with `lettersCalled: 0`;
- Davi holds a face-up `cut-in`.

Guess states come from `reduce(state, { type: "playCard", player: "davi", card: "cut-in", now, seed })`.

**`Components/CutInTab`:**

- `OneTab`: key 4 under Davi. Its play clicks "Davi fura a fila" and checks `onCutIn("davi")`.
- `TwoTabs`: Davi 4, Bia 5, as in `single-screen-cut-in-two-holders`.
- `Paused`: grey and disabled, keycap kept.
- `Guessing`: "Está chutando" under Davi.
- `EightPlayers`: the zoomed row.

**`Screens/Single/CutIn`:**

- `Offer`: its play clicks the tab, then presses 4, and checks `playCard { player: "davi", card: "cut-in" }` each time.
- `AfterFirstLetter`: `lettersCalled: 1`, so no tab.
- `Paused`: the manual reason is on, so the tab is grey and disabled, and 4 sends nothing.
- `TurnPlayerTyping`: its play presses Enter to start Nina's guess and checks that the tab is gone, then presses Esc and checks that it is back.
- `Guess`: "Davi está chutando", "Está chutando" under Davi, and "Desfazer Fura-fila". Its play:
  - clicks a hand card and checks `openCardDetails`, so no layer blocks it;
  - types the missing letters, presses Enter, and checks `guessWord` with `by: "davi"`.
- `GuessUndo`: a click on Desfazer and Ctrl Z typed in the input each send `{ type: "undo" }`, and Esc sends nothing.

**`Screens/Admin/CutIn`:**

- `Offer`: its play clicks "Davi chutou" and checks `playCard`.
- `TwoHolders`: "Quem chutou com Fura-fila?", with buttons Davi and Bia in that order.
- `ManyHolders`: Davi, Maria Clara and Guilherme on two rows, the banner 130 px high with its bottom at y 882.
- `Paused`: grey, "Volta quando o jogo continuar", the button disabled.
- `PausedTwoHolders`: as in `host-panel-cut-in-paused-two-holders`, "Quem chutou com Fura-fila?" with both name buttons disabled.
- `AtLetterLimit`:
  - setup: Nina is at the wrong-letter limit from an earlier turn, with `lettersCalled: 0`;
  - check: the alphabet has no letter buttons and "Davi chutou" is enabled. The admin turn no longer shows a "não pode mais pedir letras" line (owner, 2026-12-18): the disabled alphabet and the HUD already say it, so the banner covers nothing.
- `Guess`: matches `host-panel-cut-in-judging`. Its play presses Shift+Enter, then clicks Errou, and checks `judgeGuess` `{ correct: true, by: "davi" }` and `{ correct: false, by: "davi" }`.
- `UnderDetails`: details are open, so nothing renders.

**`Screens/TV/CutIn`:**

- `Guess`: matches `tv-cut-in-guessing`. Its play checks the DOM has no "Escudo" from Davi's face-down Shield.
- `Offer`: nothing extra.

## Owner decisions

Answered 2026-12-17/18:

- Q1: `src/components/CutInTab/` is on this row.
- Q2: the looks are approved, and the `*cut-in*` design screens cover every state. design-reviewer checks against them.
- Q3: no cancel step and no Esc. "Desfazer Fura-fila" (Ctrl Z) on the single screen and "Desfazer · Fura-fila" in the host panel take the card back (cards.md, Cut In row).
- Q4: on the single screen, the offer closes while the turn player types her word guess. This task owns that part of `turn.tsx`, after wire-undo.
- Q5: while paused, the tab and the "chutou" button are greyed and disabled, not hidden.
- Q6: the TV shows nothing during the offer, and only the guess (`tv-cut-in-guessing`).
- Q7: this row adds the four colors (`#4a7393`, `#25405a`, `#b9d4e6`, `#1a1d1c`) as tokens in `src/theme/colors.css`, for example `steel-485`, `steel-725`, `steel-200` and `iron-890`.
- Q8: this row owns two lines in `src/screens/admin/rowNote.ts` for `phase.kind === "cutInGuess"`: "Em pausa" for the turn player and "Chuta agora" for the guesser.
- Q9: wire-undo's `undoDetail(view)` returns `t("i18n-cards.cut-in.name")` when `view.phase.kind === "cutInGuess"` (one line in `src/screens/undo.ts`, wire-undo's file). The wire-undo session has been told. This plan's guess line calls `undoDetail`.
- Q10: keys go 4 to 9 in turn order after the turn player. A seventh holder (eight players only) gets no key and is click-only.
- Q11 (design, 2026-12-18): the paused banner with several holders is `host-panel-cut-in-paused-two-holders`: the several-holders layout with the paused styling, every name button disabled.
- Q12 (2026-12-18): at the wrong-letter limit, the admin turn drops its "{name} não pode mais pedir letras" line (`src/components/AdminTurn/AdminTurn.tsx` and the `noLetters` key in `ui-admin-turn-controls.ts`, now on this row). The banner keeps its place; its subtitle there reads "Até {name} chutar ou passar" (`wire-cut-in.untilGuessOrPass`) instead of "Só até a primeira letra de {name}". Follow-up outside this row (`src/engine`): an engine test that Cut In stays playable all turn when the turn player is at the wrong-letter limit. The single screen's `ui-host-controls.noLetters` stays.

## Risks

- **The tab row copies the panel sizes** (`w-110`, `w-80`, `h-47`) from `C/PlayerPanel/variants.ts`. `EightPlayers` and the single `Offer` story catch a drift.
- **Repeated guess code.** It repeats `turn.tsx`'s guess branch. Accepted, with a `ponytail:` note (step 2).
- **Merge order.** wire-undo first: `turn.tsx` and `src/screens/undo.ts`. Then rebase and do step 2.
- **Ctrl Z inside the guess input** is handled by this moment's wrapper. `turn.tsx`'s own typed guess still can't undo from the keyboard, as wire-undo's plan says ("While a guess is typed … `Ctrl Z` does nothing").
- **Parallel tasks.** Nothing here touches `App.tsx`, `SingleScreen.tsx`, `AdminScreen.tsx` or `covered.ts`, or another task's moment. wire-card-target wants a line in `S/admin/moments/turn.tsx` and wire-card-position one in `AdminScreen.tsx`; this plan needs neither. The admin banner sits in the turn center's bottom-left, clear of wire-undo's Desfazer under the players column.
