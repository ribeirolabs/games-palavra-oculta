# Plan: wire-card-position

## Goal

After X-Ray is played, the host clicks a hidden tile of the word and its letter shows everywhere: on the stage in single-screen mode, or on the admin's word in split mode, while the TV shows the room that a position is being chosen. Right after the play, Cancelar (Esc) takes the card back through undo.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), X-Ray: "Choose a hidden position by its number." The rules after the pick (points, Double, Curse, the star) belong to `card-x-ray` and are built. `choosePosition` belongs to `engine-card-choice`.
- [screens.md, Screens](../scope/screens.md#screens): "Admin layout" (the center "shows only the actions that are valid then"), "Single-screen layout" (one line of controls that changes with each moment) and "Admin panel" (the word shows only in the admin).
- [screens.md, Card details](../scope/screens.md#card-details): "Clicking any card opens a modal". This is at stake for the X-Ray card in the admin center (Open question 7).
- [technical.md](../scope/technical.md), Visual design: "When a task needs one that isn't there, ask for it instead of inventing a look." No design shows the pick (Open question 5).
- AGENTS.md, "The TV never leaks": the TV moment reads `PublicView` only, which has no `word`.
- Owner decision 41 (the turn timer runs while a target is picked). The engine does the same for a position, because `playCard` doesn't pause the timer. The owner is told that decision 41 now also covers this pick (Open question 8).
- Decisions 84 to 88 don't touch this task. Because of decision 84, most words have no star (`prizePosition: null`), so the stories include both kinds of word.

## Files owned

From the roadmap: `{3}/position.tsx`, which is `src/screens/single/moments/position.tsx`, `src/screens/admin/moments/position.tsx` and `src/screens/tv/moments/position.tsx`. The rules for tests, stories and translations add a `position.stories.tsx` next to each one, plus `src/i18n/pt-BR/wire-card-position.ts`.

With option A (Open question 2), the task also needs `src/screens/admin/AdminScreen.tsx` (the `onPick` prop only). That file isn't in the roadmap row yet; see "Roadmap changes needed".

## Roadmap changes needed

Only the session in `main/` edits the roadmap. These are the changes this plan asks for:

1. **Files owned:** add `S/admin/AdminScreen.tsx` (the host `WordBoard`'s `onPick` only), if the owner picks option A.
2. **Done when:** today the row allows a sample state only for single mode ("from the admin in split mode and from a sample state in single mode"). This task checks both halves from a sample state at `choosingPosition`, because the admin's Jogar for choice cards is a separate row that depends on this one, not the other way round. Proposed wording: "From a sample state at the X-Ray pick, clicking a hidden position reveals its letter, both in the admin in split mode and on the single screen."
3. **The Jogar row** (being added on `main`) should list `wire-card-position` in Depends on. Its own Done when then covers the live path: Jogar on Raio-X, then a pick.

## Not included

- **No Jogar for X-Ray on the admin turn screen.** That is the separate Jogar row (`S/admin/moments/turn.tsx`). This task starts once the phase is `choosingPosition`.
- **No way to play X-Ray from the single screen.** Cartas stays inert until `wire-card-play` (wave 7), which dispatches `playCard` and then hands over to this moment.
- **No typed numbers.** Picks are clicks only (Open question 3).
- **No engine change.** `choosePosition`, X-Ray's rules, the refusals (a space, a revealed tile) and the round end after the last letters are built and tested (`A/chooseCard.ts`, `K/x-ray.ts`, `A/chooseCard.x-ray.test.ts`).
- **No new animation.** The reveal plays through `anim-letter` on the `letterRevealed` event, on the single screen and the TV.
- **No pause or pass in this moment.** The target picker's design offers neither while picking, and `passTurn` is refused outside `turn`. `wire-admin-shortcuts` binds Space (pause) only while `phase.kind === "turn"` (its plan, "When"), so Space does nothing during the pick in the admin either. This is consistent and needs no change there.
- **No Undo button.** Cancelar dispatches `undo`; the labelled Desfazer button belongs to `wire-undo`.

## How the moments are built

- **Hooks before the guard.** Each moment is a small wrapper that returns `null` unless `view.phase.kind === "choosingPosition"`, and then renders an inner component that holds every hook (`useShortcuts`, `useNow`). This is the `Turn` / `TurnMoment` pattern in `S/single/moments/turn.tsx`, so no hook sits after an early `return null`.
- **Cancelar only right after the play.** `canCancel = view.lastActionType === "playCard"`, as `wire-card-target` does. When it is false, the moment shows no Cancelar and leaves Esc unbound.
  - Why: `playerLeaves` and `setScreenMode` from the menu are undo steps. After either one, `undo` would revert that action instead of the play.
  - `useGame` keeps the earlier `lastAction` across `noHistory` actions (`setPause`, card details), so opening the menu doesn't hide Cancelar. Plain `reduce` doesn't keep it, which only matters in stories (see Stories).
- **Esc.** `useShortcuts(covered || !canCancel ? {} : { Escape: cancel }, { capture: true })`. On the single screen, `covered` is `isCovered(view)`. In the admin, the wrapper already returns `null` while card details are open or cards are waiting.
- `cancel = () => dispatch({ type: "undo" })`. `pick = (position) => dispatch({ type: "choosePosition", position })`.

## Steps

### 1. The single-screen moment

- `src/i18n/pt-BR/wire-card-position.ts` (with the `declare module` block), proposed wording:
  - `uses: "{name} usa {card}"`, with `card` = `t("i18n-cards.x-ray.name")`. Used for the single status, the admin title and the TV caption.
  - `hint: "Clique numa posição escondida"`, used for the single detail and the admin subtitle.
  - `which: "Qual posição?"`, the TV's second line.
  - Cancelar, Esc and "Carta de {name}" reuse `ui-target-picker.cancel`, `ui-target-picker.keyEsc` and `ui-target-picker.cardOf`.
- `src/screens/single/moments/position.tsx`: a `Position` wrapper and a `PositionMoment` inner component. The player is `phase.play.player`, and the name comes from `view.players`.
  - It renders `SingleStage` (`S/single/SingleScreen.tsx`) with `inert={covered}`, `onCardClick`, `dimFooter`, no `onLetter`, and `word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} onPick={pick} />}`.
  - The controls are `HostControls` with `status={{ text: uses, detail: hint }}` and `actions` set to `[Cancelar]` when `canCancel`, else `[]`. Cancelar is `keys: [Esc]`, `shortcut: "Escape"`, `onClick: cancel`. `onMenu` dispatches `setPause { reason: "menu", paused: true }`, as `turn.tsx` does.
- `src/screens/single/moments/position.stories.tsx`: the single stories below.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and the stories in `pnpm storybook`.

### 2. The admin moment

- The word (Open question 2):
  - **A (default):** `src/screens/admin/AdminScreen.tsx` passes `onPick` to the host `WordBoard` only when `phase.kind === "choosingPosition"`, `view.cardDetails === null` and `view.pendingCards.length === 0`. Otherwise it passes `undefined`. `onPick` dispatches `choosePosition`. The host clicks the word already at the top, as `ui-position-picker` built it, and the existing zoom-to-fit keeps working on long phrases.
  - **B (only owned files):** the moment draws a second, clickable `WordBoard look="host"` in the center. The top word doesn't react.
- `src/screens/admin/moments/position.tsx`: the wrapper returns `null` unless `phase.kind === "choosingPosition"`, `view.cardDetails === null` and there are no `pendingCards` (the same guard as the turn). The inner component draws, inside `AdminCenter`, a `section` styled with `choice()` from `C/AdminChoice/variants.ts`:
  - The head: `CountdownRing` on `view.turnTimer` (`size="xs"`, `now` from `useNow()`), the title `uses` and the subtitle `hint`.
  - Cancelar on the right when `canCancel`, styled like `AdminShop`'s Pular (`adminTurn().button()` and its `Esc` chip), calling `cancel`.
  - Under the head, the X-Ray `Card` with "Carta de {name}" (`choice().lead()` / `leadCaption()`). It has no `onClick` (Open question 7). With option B, the clickable word sits beside it.
- `src/screens/admin/moments/position.stories.tsx`: the admin stories below.
- Check: all four commands, and the admin stories, which start at `choosingPosition`.

### 3. The TV moment

- `src/screens/tv/moments/position.tsx`: a `Moment<PublicView>` with no hooks, so it can return `null` early unless `phase.kind === "choosingPosition"`. Default (option C, Open question 4): the X-Ray `Card`, face up, beside a two-line caption ("Nina usa Raio-X" / "Qual posição?"), centred in the gap between the player row and the word. The caption is larger than `RoundInfo`'s 28 px, at about 40 px, using theme tokens only. Fallback if the owner prefers: the caption alone. It has no buttons. The TV's `WordBoard` comes from `TvScreen`, which this task doesn't touch, so it never gets `onPick`.
- `src/screens/tv/moments/position.stories.tsx`: the TV stories below.
- Check: all four commands. In `pnpm dev`, from a saved game at the pick, the caption shows on the TV and goes away after the pick.

## State

No type or action changes. Uses `Phase` `choosingPosition { play: CardPlay }`, `ActionInput` `choosePosition { position }` and `undo` (handled by `useGame`, `storage-undo`), `setPause`, `HostView.tiles`, `prizePosition`, `turnTimer`, `lastActionType`, and `WordBoard`'s `onPick` (`ui-position-picker`).

## Tests

No engine tests, because nothing in `src/engine` changes. These existing tests already cover the engine cases the wiring relies on:

- `A/chooseCard.x-ray.test.ts`: the chosen position is revealed and scored, a pick of the last letters ends the round, and a space is refused while the pick stays open.
- `K/x-ray.test.ts`: a single letter scores 0, a repeated letter scores per position, Double doubles and is used up, a curse stays, the star tile loses its prize, and a banned letter's tile can be picked.
- `A/chooseCard.test.ts`: `choosePosition` is refused outside `choosingPosition` and while card details are open.

The wiring is checked by the stories' `play` functions, which run the real `reduce`.

## Stories

The states come from `makeState` / `makeRound` / `makePlayer` (`src/fixtures`), with `lastAction: { type: "playCard", player: "nina", card: "x-ray" }` unless a story says otherwise. Live stories keep the state in `useState` and reduce with `now: Date.now()` and `seed: Math.random()`, as `wire-card-target` does. Each dispatch also goes to a `fn()` spy, so `undo` (which `reduce` ignores) can be checked as a call. Plain `reduce` overwrites `lastAction` on `setPause`, unlike `useGame`, so no live story pauses before checking Cancelar.

Single (`Screens/Single/Position`, rendering `SingleScreen`):

- `Choosing`: "pão de queijo" with A and E called (Ã and both Es shown), Nina picking, no star. The eight hidden tiles (P, O, D, Q, U, I, J, O) are buttons with the gold hover. The line reads "Nina usa Raio-X · Clique numa posição escondida · Cancelar Esc".
- `RevealsChosen` (Done when, live): a `play` clicks the hidden O (position 2). Positions 2 and 12 show O, Nina has +2, and the turn's line ("Chutar a palavra") is back.
- `SingleLetterScoresNothing` (live): clicking Q reveals it, Nina's score doesn't change, and `anim-letter` shows "+0" (accepted; see Risks).
- `StarTile` (live): the star is on a hidden tile. Clicking it reveals the tile and no card is earned (`pendingCards` stays empty, no incoming-card fallback).
- `FinishesWord` (live): only the two Os are hidden. The pick reveals them and the round-end screen shows.
- `Cancel`: clicking Cancelar, then pressing Esc, each calls `dispatch` with `{ type: "undo" }`.
- `NoCancelAfterOtherAction`: the same pick with `lastAction: { type: "setScreenMode", mode: "single" }`. There is no Cancelar, and Esc calls nothing.
- `Covered`: card details are open over the pick. The stage is inert and Esc doesn't call `undo`.
- `LongPhrase`: "quem não tem cão caça com gato" at the pick, still clickable.

Admin (`Screens/Admin/Position`, rendering `AdminScreen`):

- `Choosing`: the center with the ring (45 s), "Nina usa Raio-X", "Clique numa posição escondida", Cancelar and the X-Ray card. The hidden tiles are clickable: on the top word with A, in the center with B.
- `RevealsChosen` (Done when, live, from the sample state at the pick): a `play` clicks a hidden repeated letter. Its letters show, the score rises and the turn's center is back.
- `Cancel`: Cancelar and Esc call `dispatch` with `undo`.
- `NoCancelAfterOtherAction`: `lastAction` is `playerLeaves`. There is no Cancelar, and Esc calls nothing.
- `LongPhrase`: a two-row word, still clickable.

TV (`Screens/TV/Position`, rendering `TvScreen`):

- `Choosing`: the X-Ray card and "Nina usa Raio-X / Qual posição?" over the stage. A `play` checks that the stage has no buttons.
- `CaptionOnly`: the fallback look, for the owner to compare.
- `NotChoosing`: the same state in the `turn` phase, with no caption.

## Risks and questions

- **"+0" on a single-letter X-Ray.** `anim-letter` skips only the diamond when `points` is 0 and still shows the "+0" chip. This is accepted: a cursed letter shows the same thing, and nothing changes in `anim-letter`.
- **Other wave-6 tasks touch this flow.** `ui-word-wrap` (`C/WordBoard/`, two rows) must keep `onPick` working on two rows, which is in its Done when. `wire-admin-shortcuts` binds only during `turn`, so it doesn't interfere with the pick.
- **Option A touches a shared file.** `AdminScreen.tsx` has no other wave-6 owner. `wire-game-menu` (wave 7) will need it for `onOpenMenu`, so merge order matters only then.

## Open questions

Each one has a recommended default, and the plan is built on that default.

1. **Where the host clicks in the admin.** Default: **A**, on the word at the top, as `ui-position-picker` built it. It needs `S/admin/AdminScreen.tsx` (see Roadmap changes). The alternative, B, stays inside the owned files but shows the word twice, and only one copy reacts.
2. **Dependency on the admin Jogar row.** Default: **no**. This task checks the admin from a sample state, and the Jogar row depends on this task. `main` rewords this row's Done when (see Roadmap changes).
3. **Typed position numbers.** Default: **out**, picks are clicks only. Positions reach two digits, so typing needs a buffer (for example, digits then Enter). If wanted, typing can be its own task.
4. **The TV during the pick.** Default: **C**, the X-Ray card plus a large caption ("Nina usa Raio-X / Qual posição?"), so the room knows to name a number. Fallback: the caption alone. Showing nothing is the third option.
5. **No design for the pick (design request, technical.md).** This is a request for a design, not approval of an invented look: the single-screen line, the admin center and the TV caption have no frames. Default until a design arrives: build them from the target picker's frames (`single-screen` "Escolhendo o alvo de um ataque", `host-panel` "Escolhendo o alvo") and mark them "assumed" in `owner-decisions.md`.
6. **Cancelar.** Default: Cancelar sends `undo`, and shows only right after the play (`lastActionType === "playCard"`). X-Ray goes back to the hand, and the turn timer comes back with the time it had, as with any undo. The alternative is no way back once X-Ray is played.
7. **Card details for the X-Ray card in the admin center.** Default: the card doesn't react to clicks, because `detailsCard()` (`A/cardDetails.ts`) returns `null` for `{ kind: "attack" }` outside `choosingTarget` / `reaction` / `choosingRedirectTarget`. The alternative is a small engine change, so `detailsCard` also resolves the card being played in `choosingPosition` (and its siblings). The scope rule at stake is screens.md, "Clicking any card opens a modal".
8. **Decision 41 extended.** The turn timer keeps running during the position pick, as it does during a target pick. The engine already works this way; the owner should know decision 41 now covers this pick too.
9. **The timer reaches 0 during the pick.** Default (a): nothing happens at zero; the host picks, or cancels and then presses Passar a vez. (b) would be a new rule, such as pausing the timer during the pick or ending the pick at zero.
