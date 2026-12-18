# Plan: wire-card-details

## Goal

In split mode, the host clicks a card in the admin's turn controls and the TV shows that card's details. The admin center shows the same card under a header naming it. The gold "Fechar na TV" button, now at the top right of the details, or Esc closes it on both screens. On the single screen the details open over the real stage, with an X at the stage's top right and "Fechar Esc" in the control line. The TV never shows a close button.

## Scope

- [screens.md, Card details](../scope/screens.md#card-details): "In split mode, the host clicks the card in the admin panel and the modal also opens on the TV". "The host closes it from the admin panel, with an X at the top right of the screen or the Esc key. The single screen has the same X; the read-only TV doesn't." Every countdown pauses. The band at the bottom, the dark backdrop.
- [screens.md, Corrections](../scope/screens.md#corrections-during-a-game): card details are not an action, so undo skips them. The engine already does this: `useGame` keeps them out of history. The owner added (2026-12-18) that undo is disabled while they are open (Ask 6).
- [cards.md, Hidden defenses](../scope/cards.md): a face-down card only says it is a defense, on the TV and in the admin.
- Design:
  - `tv-card-details`: the band on the TV and the single screen.
  - `host-panel` "Carta aberta na TV": the admin center, its header (ring, "Fura-fila aberta na TV", "Carta de Davi. O tempo da vez está parado"), and the gold "Fechar na TV" button (616×88, X icon, Esc chip). The button is drawn at the bottom of the text column.
  - `single-screen` "Carta aberta, antes de jogar": the band over the stage, and "Fechar Esc" in the control line.
- AGENTS.md: the TV never leaks, and neither does the admin panel for a defense.

## Files owned

From the roadmap:

- `src/screens/single/moments/cardDetails.tsx` (replaces the single-fallbacks version)
- `src/screens/admin/moments/cardDetails.tsx` (new)
- `src/screens/tv/moments/cardDetails.tsx` (new)
- `src/components/CardDetails/` (`CardDetails.tsx`, `variants.ts`, `CardDetails.stories.tsx`): the close button moves to the top right
- `src/screens/admin/moments/turn.tsx`: the `onOpenCard={noop}` line only. wire-admin-card-play changes this file after this task merges (its `playable` filter).

Under the tests-and-stories and translations rules:

- `src/screens/{single,admin,tv}/moments/cardDetails.stories.tsx` (new). The screens' globs leave out `*.stories.tsx`.
- `src/i18n/pt-BR/wire-card-details.ts` (new)

## Who opens which card

This task draws the details for all three kinds of `CardDetails` (hand, pending, attack) in all three views, and closes them. A click that opens a card belongs to the moment or component that draws the card. Each entry below says who wires the click. "Ask" items are in [Roadmap asks](#roadmap-asks-for-main).

| Card                                                               | Single screen                                                        | Admin                                                                                                                         |
| ------------------------------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Hand, turn controls (`AdminTurn`)                                  | (stage footer, already wired by `SingleStage`)                       | **This task**: `turn.tsx`'s `onOpenCard`                                                                                      |
| Hand, player panels and rows                                       | Already wired: `SingleStage` passes `onCardClick`                    | **Ask 1**: the rows in `AdminScreen.tsx`, owned by wire-card-position this wave                                               |
| Waiting card (`IncomingCard`, `AdminDiscard`)                      | Already wired: the fallback and wire-incoming-card keep `onOpenCard` | **Ask 2**: wire-incoming-card passes `AdminDiscard`'s `onOpenCard` (`{ kind: "pending", id }`), and depends on this task      |
| Attack card in the target pick (`C/TargetPicker`)                  | **Ask 3**: `TargetPicker` has no click on its attack card            | **Ask 3**                                                                                                                     |
| Attack card in the countdown (`AdminCountdown`, `AttackCountdown`) | wire-reaction (wave 7)                                               | wire-reaction: `AdminCountdown` already has `onOpenAttack`. **Ask 4**: list this task in its Depends on                       |
| After-miss cards (`AfterMissPrompt`)                               | wire-after-miss: `onOpenCard` → `onCardClick`, as planned            | None. The admin prompt's cards are option buttons (wire-after-miss plan). The same cards open from the turn controls or rows. |
| Shop (`AdminShop`, `Shop`)                                         | wire-shop: `Shop`'s `onOpenCard` → `onCardClick`, as planned         | None. `AdminShop` has no `onOpenCard`. The shopper's hand opens from the rows once Ask 1 lands.                               |

## Not included

- **No engine change.** These already exist, with their tests in `A/cardDetails.test.ts` and `A/cardDetails.edge.test.ts`:
  - `openCardDetails` and `closeCardDetails` (`A/cardDetails.ts`)
  - the `cardDetails` pause reason
  - `PublicCardDetails`, which `view.ts` resolves and masks for hand, waiting and attack cards
- **No admin player rows.** `AdminScreen` gives its `PlayerPanel` rows no `onCardClick`. This task doesn't own `AdminScreen.tsx`, so it leaves the rows alone (Ask 1). The roadmap's Moments row says the admin passes `onCardClick` to the moments, but it doesn't yet. `turn.tsx` therefore dispatches directly.
- **No opening from the target picker, the countdown, the admin's after-miss prompt or `AdminShop`.** See the table above.
- **No Jogar** in the single screen's control line, though "Carta aberta, antes de jogar" draws it. It belongs to wire-card-play (Ask 5).
- **No Desfazer** in the single screen's control line. The owner decided undo is disabled while card details are open (question (c)). Refusing it, Ctrl Z included, is in `useGame`, which wire-undo owns (Ask 6).
- **No animation.** The design has none for opening or closing.
- **The TV has no clicks.** It stays read-only.

## Steps

Each step is one commit and leaves `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run` passing.

### 1. `CardDetails`: the close button moves to the top right

`src/components/CardDetails/CardDetails.tsx` and `variants.ts`:

- Add an exported `CardDetailsClose({ layout, onClose })`, a `<button>` with `aria-keyshortcuts="Escape"`.
  - **Admin look: unchanged.** Keep today's `close` and `closeIcon` classes: gold, 88 px tall, the X icon, "Fechar na TV" (`ui-card-details.close`) and the Esc chip. They are the approved `host-panel` button. Only its place changes. Its width drops from `w-full` (616 px in the design) to its content, so it fits at the end of a header row.
  - **Stage look: new.** The X icon alone, with `aria-label` "Fechar" (`wire-card-details.close`). Add a stage `close` slot: an 88 px square iron button (`border-iron-570 bg-linear-to-b from-iron-740 to-iron-840`, `text-cream-100`, `rounded-[10px]`, `shadow-drop-3`, the gold focus outline) with a 44 px X. The design has no X on the stage, so this look is proposed (see Risks).
- **Stage layout:** when `onClose` is given, the root draws `CardDetailsClose layout="stage"` at `absolute top-10 right-10`, the stage's top-right corner, over the backdrop and clear of the band. The TV passes no `onClose`, so it has no X.
- **Admin layout:** the text column no longer draws the button. The admin moment puts `CardDetailsClose layout="admin"` at the right end of its header (step 3), so the admin layout ignores `onClose`. Update the prop's doc comment.
- `src/i18n/pt-BR/wire-card-details.ts`: `close: "Fechar"`.
- Stories:
  - Drop `onClose` from the `Admin*` stories.
  - Add `StageWithClose`: Cut In with 2 rounds left and `onClose: fn()`. The play clicks "Fechar" and checks that `onClose` ran and that the button's box is within 80 px of the stage's top and right edges.
  - Add `CloseButtons`: the stage and admin looks side by side.
  - The other stage stories keep no `onClose`. They are the TV look.

Check: `pnpm typecheck && pnpm lint`. In `pnpm storybook`, `CloseButtons`' admin button looks like `host-panel.html`'s "Fechar na TV".

### 2. Single screen: the real moment

`src/screens/single/moments/cardDetails.tsx` replaces the fallback.

- The moment shows when `view.cardDetails !== null`. It keeps the `fixed inset-0 z-20` layer from single-fallbacks' layer table: above the incoming card (z-10), under the menu (z-30). The peek is z-50.
- `covered` = `view.pauseReasons` includes `menu` or `peek`. These are the layers above this one.
  - `isCovered(view)` can't be reused here, because it also returns true for this layer (`cardDetails !== null`) and for the incoming card under it.
  - The layer gets `inert={covered}`.
  - Keys: `useShortcuts(covered ? {} : { Escape: close }, { capture: true })`. With the menu or the peek open, one Esc closes only that layer.
- The layer draws `SingleStage` from `../SingleScreen` instead of the empty `Stage`, so the 96 % backdrop covers the real players and word, as on the TV. It passes `view` and no `onCardClick`, since the backdrop covers the stage, and:
  - `overlay={<CardDetails card={details.card} owner={ownerName} onClose={close} />}`. This draws the X at the top right.
  - `controls={<HostControls status={{ text: cardName, detail: t("ui-host-controls.paused"), tone: "quiet" }} actions={[{ label: t("wire-card-details.close"), keys: [t("ui-host-controls.keyEsc")], shortcut: "Escape", onClick: close }]} onMenu={…} />}`. This follows the design: the card name, "O tempo está parado", and "Fechar Esc".
- `cardName` is `t("i18n-cards.<id>.name")`, or `t("i18n-cards.type.defense")` ("Defesa") when the card is face down, as `AdminChoice`'s `cardName` does. `ownerName` is the player's name, or `details.owner`, as today.
- Stories: `cardDetails.stories.tsx`, title `Screens/Single/CardDetails`. They render `SingleScreen` with `dispatch: fn()`, so the turn moment sits underneath as in the game.

The existing `CardDetailsRare` and `CardDetailsFaceDown` stories in `fallbacks.stories.tsx` (single-fallbacks' file) still pass. Esc still sends `closeCardDetails`, and the face-down DOM still has no id. No edit is needed there.

Check: `pnpm typecheck && pnpm lint`. In `pnpm dev` single mode, a card in the footer or a panel opens. The X, "Fechar" or Esc closes it, and the timer stops while it is open.

### 3. TV and admin moments, and the admin turn's cards

**`src/screens/tv/moments/cardDetails.tsx`**, a `Moment<PublicView>`. When `view.cardDetails` is set, it renders `<div className="absolute inset-0 z-20"><CardDetails card owner /></div>` with no `onClose`. The z-20 matches the layer comment in `TvScreen`. It has no keys and no button.

**`src/screens/admin/moments/cardDetails.tsx`**:

- **Structure.** The outer `Moment` returns `null` unless `view.cardDetails` is set. The inner component holds the hooks, so none runs after an early return, as the other moments do.
- **Container.** Inside `AdminCenter` (from `../AdminScreen`), a `relative z-10 min-h-full bg-stone` block. A center moment that fails to hide then can't show through. It is laid out like `adminTurn().root()` from `host-panel`'s "Carta aberta na TV".
- **Header** (`adminTurn().head()`):
  - When `view.turnTimer` isn't `null`, `<CountdownRing timer={view.turnTimer} now={useNow()} size="xs" warnSeconds={config.timerWarningSeconds} />`. It is paused, so it draws grey.
  - Title: `wire-card-details.onTv` ("{card} na TV") with `{card}`, using the `cardName` rule from step 2.
  - Subtitle: `wire-card-details.ownerPaused` = "Carta de {name}. O tempo da vez está parado" when there is a turn timer. Otherwise `ui-card-details.owner` = "Carta de {name}".
  - At the right end (`ml-auto`): `CardDetailsClose layout="admin"`, which sends `closeCardDetails`. Its place and look wait on the design chat (question (a)); this is the default if the answer agrees.
- **Body:** `<CardDetails layout="admin" card owner />`.
- **Esc:** `covered` = `menu` in `view.pauseReasons`, ready for wire-game-menu. `useShortcuts(covered ? {} : { Escape: close }, { capture: true })`.

**`src/screens/admin/moments/turn.tsx`, the `onOpenCard` line only.** Change it to `onOpenCard={(index) => dispatch({ type: "openCardDetails", details: { kind: "hand", owner: player.id, index } })}`, and remove `noop` and its comment. The turn already returns `null` while `view.cardDetails !== null`, so the details take the center.

**Translations** in `wire-card-details.ts`: `onTv` = "{card} na TV" (owner, question (b)) and `ownerPaused`.

**Stories:**

- `S/tv/moments/cardDetails.stories.tsx`, title `Screens/TV/CardDetails`, renders `TvScreen state`.
- `S/admin/moments/cardDetails.stories.tsx`, title `Screens/Admin/CardDetails`, renders `AdminScreen state dispatch: fn()`.

**Check:** all four commands. Then in `pnpm dev`, start a split game where the current player holds a card (a streak card, or a starting hand) and open the TV with Abrir TV. Clicking the card in the admin's turn controls opens it on the TV and in the admin center. The gold button or Esc closes both, and the TV's turn timer stays frozen while it is open.

## State

No change to types or actions. The screens read `HostView.cardDetails` and `PublicView.cardDetails` (`PublicCardDetails { at, owner, card }`). They send `openCardDetails { details }` and `closeCardDetails`.

## Tests

No engine change, so no new engine tests. `A/cardDetails.test.ts` and `.edge.test.ts` already cover:

- the pause and the resume
- a face-down card opening as "a defense"
- waiting and attack cards
- switching cards
- the host's pause outlasting the details

This task is checked by the stories' `play` functions.

## Stories

**Components/CardDetails**

- `Attack`, `RareWithRoundsLeft`, `LastRound`, `LongestText`, `LineBreak`, `FaceDownDefense` and `LongOwnerName` are unchanged. They show no X: this is the TV look.
- `StageWithClose`: the X at the top right. The play clicks it and checks `onClose`.
- `AdminAttack`, `AdminRare`, `AdminLongestText` and `AdminFaceDown` have no button in the block any more.
- `CloseButtons`: both looks of `CardDetailsClose`.

**Screens/Single/CardDetails** (`SingleScreen` mid-turn, five players unless noted)

- `HandCard`: Nina's Toll with 2 rounds left.
  - The control line reads "Pedágio · O tempo está parado · Fechar Esc".
  - The play clicks the top-right X ("Fechar", the button at the top right), then the control line's "Fechar", then presses Esc. Each sends `closeCardDetails`.
- `FaceDown`: Nina's face-down Capture.
  - The status reads "Defesa".
  - The DOM has neither `capture` nor "Captura".
  - Each of the four defenses is named once.
- `WaitingCard`: a full-hand choice waits and `cardDetails: { kind: "pending", id }` is open. The details sit over the incoming card. Esc sends only `closeCardDetails`, never `resolveIncomingCard`.
- `AttackCard`: `phase: reaction`, Leo's Block on Nina, `cardDetails: { kind: "attack" }`. It reads "Carta de Leo". It becomes reachable when wire-reaction lands; the stories open it from a sample state.
- `UnderMenu`: `menu` is in `pauseReasons`. The layer is inert. Esc sends the menu's `setPause { reason: "menu", paused: false }` and no `closeCardDetails`.
- `UnderPeek`: `peek` is in `pauseReasons`, with wire-peek-word's moment if it has merged, or this moment alone. Esc sends no `closeCardDetails`.
- `EightPlayersLongName`: eight players. The card belongs to "Maria Eduarda Albuquerque".

**Screens/TV/CardDetails** (`TvScreen`)

- `HandCard`: Davi's Cut In with 2 rounds left. No button and no `[aria-keyshortcuts="Escape"]` appear on the page.
- `FaceDown`: no defense id in the DOM.
- `AttackCard`: the countdown's attack card, "Carta de Leo".

**Screens/Admin/CardDetails** (`AdminScreen`)

- `HandCard`: Davi's Cut In with 2 rounds left and the turn timer paused at 45 s.
  - The header shows the ring, the title for Fura-fila, and "Carta de Davi. O tempo da vez está parado".
  - The gold "Fechar na TV" button sits at the header's right end, and no turn controls show.
  - The play clicks it, then presses Esc. Each sends `closeCardDetails`.
- `FaceDown`: the title for "Defesa". The DOM has no defense id.
- `AttackCard`: `phase: reaction` (Leo's Block on Nina, the state that `AdminCountdown`'s `onOpenAttack` reaches once wire-reaction lands) with `cardDetails: { kind: "attack" }`. It reads "Carta de Leo". The earlier draft used `choosingTarget`, which no UI can open (Ask 3).
- `AtRoundEnd`: no turn timer, so no ring. The subtitle reads "Carta de Nina".
- `EightPlayers`: the eight-row list next to the details.
- `OpenFromTurn`: nothing is open, mid-turn. The play clicks the current player's second card in the turn controls and expects `openCardDetails { details: { kind: "hand", owner: "nina", index: 1 } }`.

## Risks and questions

- **Esc rule: while card details are open, no moment beneath them binds Escape.** In the admin, the moment returns `null`. On the single screen, it uses `isCovered(view)`. Listeners on `window` run in the order they were added, so a moment already showing would catch Esc before the details. Its Esc might also still do something:
  - **Cancelar (Esc) in target, position and banned letter sends `undo`.** `useGame` handles `undo` before `reduce` (`src/storage/useGame.ts:19`), so no `cardDetails` check stops it. A moment that kept its Esc would take back the played card while the host only meant to close the details.
  - `cardDetails` isn't in `heldByHost` (`E/reduce.ts:49`), so `refusedWhileHeld` doesn't refuse player moves while details are open. Each handler must check it itself. **`shopSkip` doesn't**, so a shop that kept its Esc would skip the shopper.
  - The other Esc actions are refused while details are open: `declineAfterMiss`, `resolveIncomingCard` and `letAttackThrough`. Even so, they would swallow the Esc meant for the details.

  Wave-6 moments that bind Esc, all of which follow the rule in their current plans:
  - after-miss (`declineAfterMiss`)
  - shop (`shopSkip`)
  - incoming card (`resolveIncomingCard "new"`)
  - target, position and banned letter (`undo`)

  In wave 7, reaction ("Deixar passar") must follow it too. wire-admin-shortcuts registers without capture, so the details' Esc, already prevented, passes it by. It binds no Escape.

- **Admin center moments must hide.** `turn.tsx` returns `null` while details are open, and so do the wave-6 plans for after-miss, incoming card, target, position, letter, steal, cut-in and shop. The `z-10 bg-stone` block covers anything that slips.
- **Design differences.** The admin's gold "Fechar na TV" moves from the bottom of the text column to the header's right end and loses its 616 px width. The stage X is new; the design draws none. design-reviewer has no reference for its look or place.
- **Two stages on the single screen.** The turn moment's inert `SingleStage` stays under the details layer, which draws a second one. The cost is small, and the code is simpler than hiding the turn.
- **Admin height.** The header adds 96 px above the admin block. `AdminCenter` scrolls (`overflow-y-auto`) if `LongestText` needs it at 1440×900.

### Owner answers (2026-12-18)

(a) **Where the admin X goes, and the stage X's look:** answered by the design chat (inbox `dev/wire-card-details.md`, design commit 13c09ac, now in this branch). This answer overrides the button sizes in steps 1 and 3.

- **Admin:** the gold "Fechar na TV" (X icon, label, Esc keycap) sits at the right end of the details header, beside the title, fit to its content, **64 px tall with 22 px text**. See `host-panel.html`, "Carta aberta na TV". The sidebar's Desfazer is drawn disabled while details are open.
- **Single screen:** an X button at the stage's top-right corner, above the backdrop. It is 88×88 stage px, 40 px from the top and right edges, with a 14 px radius in the **stone** style (2 px `#68736f` border, `linear-gradient(#3f4947, #272d2c)`, `0 4px 0 #0c0d0d` shadow) and a 44 px X in `#f0eadb`. Map these to theme tokens. "Fechar Esc" stays in the control line. See `single-screen.html`, "Carta aberta, antes de jogar".

(b) **Header title:** "{card} na TV".

(c) **Desfazer while card details are open:** undo is disabled while card details are open. No Desfazer in the details' control line, and Ctrl Z does nothing while they are open (Ask 6).

### Roadmap asks for main

1. **Who wires the admin player rows?** `AdminScreen.tsx` is owned by wire-card-position this wave. Recommended: this task also owns `AdminScreen.tsx` (the rows' `onCardClick` only), chained after wire-card-position. The alternative is a small follow-up task.
2. **wire-incoming-card:** pass `AdminDiscard`'s `onOpenCard` (`{ kind: "pending", id }`) in `S/admin/moments/incomingCard.tsx`, and add wire-card-details to its Depends on, so the click never opens details the admin can't close.
3. **The attack card in the target pick:** `C/TargetPicker/` needs an optional click on its attack card, and `{3}/target.tsx` needs to pass `{ kind: "attack" }`. Recommended: wire-card-target owns it (one prop and one line) and depends on wire-card-details. The alternative is a small wave-7 task.
4. **wire-reaction (wave 7):** add wire-card-details to its Depends on. It passes `AdminCountdown`'s `onOpenAttack` and the TV/single countdown's equivalent.
5. **Jogar on an open card in single mode** belongs to wire-card-play. Recommended: `cardPlay.tsx` draws its own card view with Jogar. The alternative is for wire-card-play to also own a small change to `S/single/moments/cardDetails.tsx`.
6. **wire-undo: undo is refused while `cardDetails !== null`** (owner, 2026-12-18), Ctrl Z and every Desfazer button. The check goes in `useGame` before `undo(Date.now())`, or in `history.undo`, both owned by wire-undo, with a test named after the rule. It also removes the Esc risk's `undo` case, but the Esc rule stays.
