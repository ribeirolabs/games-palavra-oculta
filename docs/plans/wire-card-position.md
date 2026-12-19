# Plan: wire-card-position

## Goal

After X-Ray is played, the host clicks a hidden tile of the word, and that letter shows everywhere it appears. In single-screen mode the click is on the stage; in split mode it is on the admin's word, while the TV tells the room that a position is being chosen. Cancelar (Esc) gives up the pick: the card is lost and the time already spent is not given back (owner decision 110). No card details open during the pick (owner, 2026-12-19).

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), X-Ray: "Choose a hidden position by its number." The rules after the pick (points, Double, Curse, the star) are `card-x-ray`'s and are already built. `choosePosition` is `engine-card-choice`'s.
- [screens.md, Screens](../scope/screens.md#screens): "Admin layout" (the center "shows only the actions that are valid then"), "Single-screen layout" (one line of controls that changes with each moment) and "Admin panel" (the word shows only in the admin).
- **Owner (2026-12-19): card details must not open during the X-Ray pick.** This applies to every card: the X-Ray card in the admin center and the hand cards in the player list, on the single screen too. It narrows screens.md's "Clicking any card opens a modal" for this one step. Not yet in `docs/scope` or `owner-decisions.md` (see Roadmap changes).
- **Owner decision 110** (`owner-decisions.md`, 2026-12-19): "Cancelar is not undo. The player loses the card and the time: the card is discarded and the turn timer keeps the time already spent." The action is `cancelCardChoice`, planned in `wire-card-target`. Decision 110 left the X-Ray picker "not decided yet"; per the coordinator, it applies here the same way (see Roadmap changes).
- Owner decision 41 (the turn timer runs during a target pick). The engine does the same for a position: `playCard` doesn't pause it. The owner should know that decision 41 now also covers this pick (Open question 6).
- [technical.md](../scope/technical.md), Visual design: "When a task needs one that isn't there, ask for it instead of inventing a look." A design request was sent to `main/inbox/design/wire-card-position.md` (Open question 4).
- AGENTS.md, "The TV never leaks": the TV moment reads only `PublicView`, which has no `word`.
- Decisions 84 to 88 don't touch this task. Because of decision 84, most words have no star (`prizePosition: null`), so the stories include both kinds of word.

## Files owned

From the roadmap: `{3}/position.tsx`, which is `src/screens/single/moments/position.tsx`, `src/screens/admin/moments/position.tsx` and `src/screens/tv/moments/position.tsx`. The rules for tests, stories and translations also give this task a `position.stories.tsx` beside each one, and `src/i18n/pt-BR/wire-card-position.ts`.

Not in the roadmap row yet (see Roadmap changes): `src/engine/actions/cardDetails.ts` and its test, `src/engine/actions/cancelCardChoice.ts` and its test (the phase check only), and `src/screens/admin/AdminScreen.tsx` (the `onPick` prop only).

## Roadmap changes needed

Only the session in `main/` edits the roadmap and `owner-decisions.md`. This plan asks for:

1. **Files owned.** Add:
   - `A/cardDetails.ts` and `A/cardDetails.test.ts`, for the "no details during the pick" guard. No other wave-6 row owns them; `wire-card-details` owns only `{3}/cardDetails.tsx` and `C/CardDetails/`.
   - `A/cancelCardChoice.ts` and `A/cancelCardChoice.test.ts`, to widen the phase check to `choosingPosition`. `wire-card-target` creates the file.
   - `S/admin/AdminScreen.tsx` (the host `WordBoard`'s `onPick` only), for option A (Open question 1).
2. **Depends on.** Add `wire-card-target`, because this task builds on its new `cancelCardChoice`. `wire-card-letter` may widen the same check for `choosingLetter`. If it does, chain the two on `A/cancelCardChoice.ts`.
3. **Done when.** Today the row allows a sample state only in single mode. This task checks both halves from a sample state at `choosingPosition`, because admin Jogar for X-Ray comes from `wire-admin-card-play`, which depends on this task, not the other way round. Proposed wording: "From a sample state at the X-Ray pick, clicking a hidden position reveals its letter in the admin in split mode and on the single screen. Cancelar discards X-Ray and keeps the time spent. No card details open during the pick."
4. **Reviewers.** The engine changes, so `rules-tester` joins the review.
5. **Owner decisions to record.** First, "Card details don't open during the X-Ray pick" (2026-12-19). Second, decision 110 also covers the X-Ray picker. The row says "not decided yet", and this plan builds on "yes". Proposed `cards.md` wording, next to X-Ray: "While the position is being chosen, no card details open. Cancelling the choice discards the card, and the time spent is not given back."

## Not included

- **No Jogar for X-Ray on the admin turn screen.** It comes from `wire-admin-card-play`. The admin hand card opens its details on click, and the Jogar button below it plays it (`C/AdminTurn/AdminTurn.tsx`). This task starts once the phase is `choosingPosition`.
- **No way to play X-Ray from the single screen.** Cartas stays inert until `wire-card-play` (wave 7).
- **No typed numbers.** Picking is by click only (Open question 2).
- **No new animation and no cancel event.** The reveal plays through `anim-letter` on `letterRevealed`. A cancel fires no event, as in `wire-card-target`, and the TV just goes back to the stage.
- **No pause or pass in this moment.** The target picker's design offers neither while picking, and `passTurn` is refused outside `turn`. `wire-admin-shortcuts` binds Space only while `phase.kind === "turn"`, so Space does nothing during the pick in the admin either. That is consistent, and that task doesn't need a change.

## How the moments are built

- **Hooks before the guard.** Each moment with hooks is a wrapper that returns `null` unless `view.phase.kind === "choosingPosition"`, and then renders an inner component that holds `useShortcuts` and `useNow`. This is the `Turn` / `TurnMoment` pattern in `S/single/moments/turn.tsx`.
- **No card-details guard.** `playCard` is refused while details are open, and `openCardDetails` is refused during the pick (step 1), so details are never open during the pick.
- **No full-hand guard.** `playCard` is refused while a card waits, and nothing during the pick can earn one: X-Ray never earns a card, and players join only between rounds.
- **Cancelar.** `cancel = () => dispatch({ type: "cancelCardChoice" })`. It is always shown, as in `wire-card-target`. It is a normal action, so it doesn't depend on `lastActionType`, and Desfazer after it brings the pick back. The engine refuses it under the host's pause, the menu and the peek.
- **Esc.** `useShortcuts(covered ? {} : { Escape: cancel }, { capture: true })`. On the single screen `covered = isCovered(view)` (menu, peek). In the admin `covered` is `false`.
- `pick = (position) => dispatch({ type: "choosePosition", position })`.
- **Card clicks unwired.** No `onCardClick` is passed during the pick (the player panels and the footer hand on the single screen), and the X-Ray card in the admin center has no `onClick`, so no card looks clickable. The engine guard backs this up.

## Steps

### 1. Engine: no card details during the pick; Cancelar for the pick

- `src/engine/actions/cardDetails.ts`: the first line of `openCardDetails` returns `state` when `state.phase.kind === "choosingPosition"`, with a comment that quotes the owner's 2026-12-19 rule. `closeCardDetails` is unchanged.
- `src/engine/actions/cardDetails.test.ts`: the tests below.
- `src/engine/actions/cancelCardChoice.ts` (after `wire-card-target` merges): the phase check also accepts `"choosingPosition"`. Nothing else changes: the card is already out of the hand, and the timer is not touched.
- `src/engine/actions/cancelCardChoice.test.ts`: the X-Ray tests below, and `choosingPosition` comes out of the "refused outside the pick" list.
- Check: `pnpm test:run`, then all four commands.

### 2. The single-screen moment

- `src/i18n/pt-BR/wire-card-position.ts` (with the `declare module` block), proposed wording:
  - `uses: "{name} usa {card}"`, with `card` = `t("i18n-cards.x-ray.name")`. Used for the single status, the admin title and the TV caption.
  - `hint: "Clique numa posição escondida"`. Used for the single detail and the admin subtitle.
  - `which: "Qual posição?"`. The TV's second line.
  - Cancelar, Esc and "Carta de {name}" reuse `ui-target-picker.cancel`, `ui-target-picker.keyEsc` and `ui-target-picker.cardOf`.
- `src/screens/single/moments/position.tsx`: the `Position` wrapper and the `PositionMoment` inner component. The player is `phase.play.player`; the name comes from `view.players`.
  - Renders `SingleStage` with `inert={covered}`, no `onCardClick`, `dimFooter`, no `onLetter`, and `word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} onPick={pick} />}`.
  - Controls: `HostControls` with `status={{ text: uses, detail: hint }}` and the action Cancelar (`keys: [Esc]`, `shortcut: "Escape"`, `onClick: cancel`). `onMenu` dispatches `setPause { reason: "menu", paused: true }`, as `turn.tsx` does.
- `src/screens/single/moments/position.stories.tsx`: the single stories below.
- Check: all four commands, and the stories in `pnpm storybook`.

### 3. The admin moment

- The word (Open question 1):
  - **A (default):** `src/screens/admin/AdminScreen.tsx` passes `onPick` to the host `WordBoard` only when `phase.kind === "choosingPosition"`; otherwise `undefined`. The host clicks the word already at the top, as `ui-position-picker` built it, and the existing zoom-to-fit keeps working on long phrases.
  - **B (owned files only):** the moment draws a second, clickable `WordBoard look="host"` in the center.
- `src/screens/admin/moments/position.tsx`: the wrapper returns `null` unless `phase.kind === "choosingPosition"`. The inner component draws, inside `AdminCenter`, a `section` styled with `choice()` from `C/AdminChoice/variants.ts`:
  - The head: `CountdownRing` on `view.turnTimer` (`size="xs"`, `now` from `useNow()`), the title `uses` and the subtitle `hint`.
  - Cancelar on the right, styled like `AdminShop`'s Pular (`adminTurn().button()` and its `Esc` chip), calling `cancel`.
  - Under the head, the X-Ray `Card` with "Carta de {name}" (`choice().lead()` / `leadCaption()`), with no `onClick`. With B, the clickable word sits beside it.
- `src/screens/admin/moments/position.stories.tsx`: the admin stories below.
- Check: all four commands, and the admin stories, which start at `choosingPosition`.

### 4. The TV moment

- `src/screens/tv/moments/position.tsx`: a `Moment<PublicView>` with no hooks, so it returns `null` early unless `phase.kind === "choosingPosition"`. Default (option C, Open question 3): the X-Ray `Card` face up beside a two-line caption ("Nina usa Raio-X" / "Qual posição?"), centred between the player row and the word. The caption is larger than `RoundInfo`'s 28 px, at about 40 px, using theme tokens only. Fallback: the caption alone. It has no buttons. The TV's `WordBoard` comes from `TvScreen`, which this task doesn't touch, so it never gets `onPick`.
- `src/screens/tv/moments/position.stories.tsx`: the TV stories below.
- Check: all four commands. In `pnpm dev`, from a saved game at the pick, the caption shows on the TV and goes away after the pick or a Cancelar.

## State

- No new type. Step 1 changes two rules: `openCardDetails` is refused in `choosingPosition`, and `cancelCardChoice` (from `wire-card-target`) is accepted in `choosingPosition`.
- The moments use `Phase` `choosingPosition { play: CardPlay }`, `choosePosition { position }`, `cancelCardChoice`, `setPause`, `HostView.tiles`, `prizePosition` and `turnTimer`, and `WordBoard`'s `onPick` (`ui-position-picker`).

## Tests

`src/engine/actions/cardDetails.test.ts`. The `game()` fixture is in `choosingPosition` with `play: { player: "carla", card: "x-ray" }` (X-Ray already out of carla's hand):

- **Card details don't open during the X-Ray pick:** `openCardDetails` for ana's hand card 0 → the same object; `cardDetails` stays `null` and no `cardDetails` pause reason is added.
- **Not the player's own hand either:** carla's remaining Curse (index 0) → the same object.
- **Not the card being played:** `{ kind: "attack" }` → the same object.
- **Details still open in the turn:** the same state with phase `turn`, ana's card 0 → opens (a guard against the check catching every phase).
- **A target pick still opens the attack card:** phase `choosingTarget`, `{ kind: "attack" }` → opens. The rule is X-Ray's only.

`src/engine/actions/cancelCardChoice.test.ts`. X-Ray reached through `playCard`, so the hand and `cardsPlayed` are real:

- **Cancelar during the X-Ray pick discards X-Ray:** Nina plays X-Ray, then cancels → phase `turn`, X-Ray in no hand and in no pending card, `revealed` and scores unchanged.
- **Cancelar during the X-Ray pick keeps the time spent:** a running turn timer; cancel at a later `now` → the same `turnTimer` (same `endsAt`).
- **The turn goes on after a cancelled X-Ray:** after the cancel, `callLetter` is accepted and Nina is still the turn player.
- **The host's pause refuses the cancel:** `manual` in `pauseReasons` during `choosingPosition` → `reduce` returns the same object.

Already covered, and relied on: `A/chooseCard.x-ray.test.ts` (reveal and score, the last letters end the round, a space is refused and the pick stays open) and `K/x-ray.test.ts` (a single letter scores 0, Double, Curse, the star, a banned letter's tile).

## Stories

States come from `makeState` / `makeRound` / `makePlayer` (`src/fixtures`). Live stories keep the state in `useState` and reduce with `now: Date.now()` and `seed: Math.random()`, as `wire-card-target` does. Each dispatch also goes to a `fn()` spy.

Single (`Screens/Single/Position`, rendering `SingleScreen`):

- `Choosing`: "pão de queijo" with A and E called (Ã and both E's shown), Nina picking, no star. The eight hidden tiles (P, O, D, Q, U, I, J, O) are buttons with the gold hover. The line reads "Nina usa Raio-X · Clique numa posição escondida · Cancelar Esc". The hand cards in the panels and the footer aren't buttons.
- `RevealsChosen` (Done when, live): a `play` clicks the hidden O (position 2). Positions 2 and 12 show O, Nina has +2, and the turn's line ("Chutar a palavra") is back.
- `SingleLetterScoresNothing` (live): clicking Q reveals it and Nina's score doesn't change. `anim-letter` shows "+0" (accepted, see Risks).
- `StarTile` (live): the star is on a hidden tile. Clicking it reveals the tile and earns no card.
- `FinishesWord` (live): only the two O's are hidden. The pick reveals them and the round-end screen shows.
- `Cancel` (live): Esc, and in a second play the Cancelar button, return to the turn. Nina's hand has no X-Ray, and the ring keeps counting from where it was.
- `MenuOpen`: the menu is over the pick. The stage is inert and Esc doesn't cancel.
- `LongPhrase`: "quem não tem cão caça com gato" at the pick, still clickable.

Admin (`Screens/Admin/Position`, rendering `AdminScreen`):

- `Choosing`: the center with the ring (45 s), "Nina usa Raio-X", "Clique numa posição escondida", Cancelar, and the X-Ray card (not a button). The hidden tiles are clickable: on the top word with A, in the center with B.
- `RevealsChosen` (Done when, live, from the sample state at the pick): a `play` clicks a hidden repeated letter. Its letters show, the score rises and the turn's center is back.
- `Cancel` (live): Cancelar and Esc return to the turn center without X-Ray.
- `LongPhrase`: a two-row word, still clickable.

TV (`Screens/TV/Position`, rendering `TvScreen`):

- `Choosing`: the X-Ray card and "Nina usa Raio-X / Qual posição?" over the stage. A `play` checks the stage has no buttons.
- `CaptionOnly`: the fallback look, for the owner to compare.
- `NotChoosing`: the same state in the `turn` phase, with no caption.

## Risks and questions

- **"+0" on a single-letter X-Ray.** `anim-letter` skips only the diamond when `points` is 0, and still shows the "+0" chip. This is accepted (a cursed letter shows the same), and `anim-letter` doesn't change.
- **`cancelCardChoice` is `wire-card-target`'s new file.** Step 1's second half waits for it to merge, and the roadmap must chain the two tasks. Steps 2 to 4 can be built first: until then, Cancelar dispatches an action the engine refuses.
- **`wire-card-details` (wave 6, parallel).** When it wires the admin player panels' `onCardClick`, those cards will still look clickable during the pick, but the engine refuses the click. It can pass no `onCardClick` while `phase.kind === "choosingPosition"`. That is a note for that task, not a change here.
- **Option A touches a shared file.** `AdminScreen.tsx` has no other wave-6 owner. `wire-game-menu` (wave 7) needs it for `onOpenMenu`.
- **`ui-word-wrap`** must keep `onPick` working on two rows. That is in its Done when.

## Open questions

Each has a recommended default, and the plan is built on it.

1. **Where the host clicks in the admin.** Default: **A**, the word at the top, as `ui-position-picker` built it. Needs `S/admin/AdminScreen.tsx` (Roadmap changes). B keeps to the owned files, but the word shows twice and only one copy reacts.
2. **Typed position numbers.** Default: **out**, click only. Positions reach two digits, so typing needs a buffer. If wanted, it can be its own task.
3. **The TV during the pick.** Default: **C**, the X-Ray card plus a large caption ("Nina usa Raio-X / Qual posição?"). Fallback: the caption alone. The third option is nothing.
4. **The pick's look: waiting on design.** The request is in `main/inbox/design/wire-card-position.md`. Until it comes back, the single line, the admin center and the TV caption are built from the target picker's frames (`single-screen` "Escolhendo o alvo de um ataque", `host-panel` "Escolhendo o alvo") and marked "assumed".
5. **The timer reaches 0 during the pick.** Default (a): nothing happens at zero; the host picks, or presses Cancelar (losing X-Ray) and then Passar a vez. (b) would be a new rule: pause during the pick, or end the pick at zero.
6. **Decision 41 extended (to inform the owner).** The turn timer keeps running during the position pick, as it does during a target pick. The engine already works this way.

Resolved since the last version:

- **Cancelar (was question 6):** follows decision 110. `cancelCardChoice` discards X-Ray and keeps the time spent. Cancelar is always shown, and Desfazer can bring the pick back. The `lastActionType === "playCard"` check and the `NoCancelAfterOtherAction` stories are gone: they only guarded the old undo-based Cancelar. Main should record that decision 110 covers X-Ray (Roadmap changes, item 5).
- **Card details for the X-Ray card (was question 7):** the owner ruled that no card opens details during the pick. This plan adds the engine guard (step 1) and leaves the clicks unwired.
