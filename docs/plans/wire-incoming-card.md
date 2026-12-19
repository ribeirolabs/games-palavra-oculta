# Plan: wire-incoming-card

## Goal

When a player with three cards earns a fourth, the game stops on "Qual carta sai?" in every view. On the single screen, the earned card and the player's hand sit over the dimmed stage, and the host clicks a red mark (or presses Esc to refuse). In split mode, the host clicks the choice in the admin panel ("Sai Bloqueio" or "Recusar a carta nova", with no keys) while the TV shows the same choice, read-only. The waiting card opens its details from both. If the host's pause is on, the choice is locked and a Continuar button lifts it (Space too on the single screen, click only in the admin).

## Scope

- [cards.md](../scope/cards.md), Hand rules: the full-hand choice, refusing the new card, and "The game waits for this choice: nothing else happens and every countdown pauses until it is made."
- [screens.md](../scope/screens.md): Single-screen layout, Admin layout, Admin keyboard ("Everything else in the admin panel is clicked"), Key hints, Card details ("Clicking any card opens a modal").
- AGENTS.md: the TV never shows which defense a face-down card is.
- Owner decisions 15 (players' moves are refused under the host's pause, the menu and the peek), 33 (the admin's discard is built from the after-miss buttons), 53 (no animations in the admin), 116 (who adds Desfazer here) and 119 (repeated defenses).
- Plans this one wires: [ui-incoming-card](ui-incoming-card.md) ("the caller decides" the step), [anim-earn-card](anim-earn-card.md) (it plays the reveal and ends on the choose frame), [ui-admin-choice](ui-admin-choice.md) (`AdminDiscard`), [admin-space-pause](admin-space-pause.md) (it took the key chips out of `AdminDiscard`; admin moments bind no new keys), [wire-card-details](wire-card-details.md) (this task passes the admin's `onOpenCard`), [single-fallbacks](single-fallbacks.md) (the layer table: the full-hand choice is `z-10`).

## Files owned

From the roadmap: `{3}/incomingCard.tsx`, which means:

- `src/screens/single/moments/incomingCard.tsx` (replaces the fallback)
- `src/screens/admin/moments/incomingCard.tsx` (new)
- `src/screens/tv/moments/incomingCard.tsx` (new)

Under the tests-and-stories rule, also `incomingCard.stories.tsx` next to each of the three. No translation file: every string already exists (`ui-incoming-card`, `ui-admin-choice`, `ui-host-controls`, `ui-admin-turn-controls.resume`, `single-fallbacks.keepNew`).

Not edited, though related: `src/screens/single/moments/fallbacks.stories.tsx` (single-fallbacks), `src/screens/single/covered.ts`, `src/screens/single/moments/turn.tsx`, `src/screens/admin/shortcuts.ts`, `src/components/IncomingCard/` and `src/components/AdminChoice/`.

## Not included

- **No engine change.** `giveCard`, `resolveIncomingCard`, `settleIncoming` (the `incomingCard` pause and the held-back shop, round start and prize) and the `openCardDetails { kind: "pending" }` details are merged, with tests.
- **No reveal step in the moments.** On the single screen and the TV, `anim-earn-card` plays the reveal and ends on the choose frame; the moment shows `step="choose"` at once, as that plan's contract asks. The admin has no animations (decision 53) and goes straight to the choice.
- **No keys in the admin choice.** No 1 to 3, Esc or Space, no chips and no `aria-keyshortcuts` (screens.md, Admin keyboard). Digits for the discard are in [later.md](../scope/later.md), "Admin shortcuts".
- **No details for the hand cards in the admin choice.** `AdminDiscard` opens only the new card, because each hand card sits inside its "Sai ..." button. `wire-card-position` makes the cards in the admin's player rows open details. The single screen opens all four.
- **No Desfazer button on the single screen's choice.** `single-undo-everywhere` adds it (decision 116). Ctrl Z and Cmd Z already work there, from `single/moments/undo.tsx`, and the admin has its own Desfazer. This task changes neither.
- **No "keep it" in the admin.** "Guardar a carta nova" stays on the single screen only; `AdminDiscard` doesn't get it (see Risks).
- **No discard animation.** `resolveIncomingCard` fires no event (anim-earn-card).
- **No change to `fallbacks.stories.tsx`.** Its stories don't load today (roadmap, Follow-ups), so they can't check this task. The new stories cover what its `IncomingFullHand` and `IncomingFaceDown` checked.

## Steps

### 1. Single screen: the choice over the real stage

`src/screens/single/moments/incomingCard.tsx`, keeping its `Moment` (first waiting card, `view.pendingCards[0]`, or `null`) and the inner `Incoming` component that holds the hooks:

- Draw `SingleStage` (from `../SingleScreen`) instead of the empty `Stage`, inside the fallback's `fixed inset-0 z-10` wrapper, so the stage shows faintly under `IncomingCard`'s 0.93 veil and the layer sits above the turn and round-end moments (layer table unchanged). Pass `view`, `inert={covered}`, `overlay` = the `IncomingCard step="choose"` it already draws, and `controls`. No `onCardClick` and no `onLetter`: the stage under the veil isn't usable.
- `covered` = `view.cardDetails !== null`, or `pauseReasons` includes `"menu"` or `"peek"`: only the layers above this one. **Not `isCovered(view)`**, although the roadmap row names it: it is also true while any card waits, which is this moment itself, so the choice would always be inert. The merged `single/moments/cardDetails.tsx` has the same problem and solves it the same way, with a local check and the comment "Only the layers above this one: `isCovered` also counts this one." There is no shared helper to reuse (`target.tsx` and `cutIn.tsx` use `isCovered` because they aren't in its list). Copy the comment. The row's goal still holds: a menu or a peek on top stops the keys and the clicks.
- `paused` = `pauseReasons.includes("manual")`. The engine refuses `resolveIncomingCard` under it (`heldByHost`), so while paused: `IncomingCard` gets no `onDiscard` (the marks become decoration), Recusar and Guardar are `disabled`, and the control line leads with "Continuar" (`ui-host-controls.resume`, Space chip `ui-host-controls.keySpace`, `shortcut: "Space"`) → `setPause { reason: "manual", paused: false }`. Recusar keeps its Esc chip while disabled (screens.md, Key hints). The status reads "O tempo está parado" (`ui-host-controls.paused`), as the paused turn does today, instead of "Qual carta sai?" (see Risks for `ui-single-paused`).
- Controls when not paused stay as in the fallback: status "Qual carta sai?", "Recusar a carta nova" (now with the Esc chip, `ui-host-controls.keyEsc`, `shortcut: "Escape"`), and "Guardar a carta nova" only while the hand has room.
- Keys: `useShortcuts(covered ? {} : paused ? { Space: resume } : { Escape: refuse }, { capture: true })`, as `afterMiss.tsx` does, so Esc in card details closes them instead. There is no Space to pause here, and `turn.tsx` can't pause either: its shortcuts are off while `isCovered(view)`, which is true whenever a card waits. A pause can still be on from before the card came (a last-place card given at the round end), which is what Continuar is for.
- `onOpenCard` stays: `"new"` → `openCardDetails { kind: "pending", id }`, a hand index → `{ kind: "hand", owner, index }`.
- Remove the "Plain fallback" comment.
- Stories, `src/screens/single/moments/incomingCard.stories.tsx` (title `Screens/Single/IncomingCard`), render `SingleScreen` with a state, as `SingleScreen.stories.tsx` does.
- Check: `pnpm typecheck && pnpm lint`; the new stories and the existing `Screens/Single/CardDetails` `WaitingCard` pass.

### 2. Admin: AdminDiscard in the center

`src/screens/admin/moments/incomingCard.tsx`, one default-exported `Moment` with no hooks. It returns `null` unless `view.pendingCards[0]` exists and `view.cardDetails === null` (as `turn.tsx` and `target.tsx` hide, so the details take the center). Otherwise:

- `<AdminCenter>` holding `<div className="relative z-10 min-h-full bg-stone">`, as the admin `cardDetails.tsx` does, so a center moment that fails to hide can't show through.
- Inside it, `AdminDiscard` with `playerName`, `card={pending.card}`, `source`, `hand` (the owner's `hand` from `view.players`), `locked` = `pauseReasons.some((r) => heldByHost.includes(r))`, `onDiscard(d)` → `resolveIncomingCard { pending: pending.id, discard: d }`, and `onOpenCard` → `openCardDetails { kind: "pending", id: pending.id }`.
- While `pauseReasons.includes("manual")`, a Continuar button sits above `AdminDiscard`: `adminTurn().button()` with the play triangle (decision 35) and `ui-admin-turn-controls.resume`, with no chip and no `aria-keyshortcuts`, → `setPause { reason: "manual", paused: false }`. It is the only way to lift the pause here. The admin's menu and peek aren't wired yet (`onOpenMenu` is a no-op); when they are, their own layers close them.
- No `useShortcuts`. Space already does nothing while a card waits: `adminKeys` in `admin/shortcuts.ts` returns `[]` when `isCovered(view)`, which counts `pendingCards`. Esc closes card details only while they are open, and Ctrl Z and Cmd Z stay with the admin's Desfazer.
- Stories, `src/screens/admin/moments/incomingCard.stories.tsx` (title `Screens/Admin/IncomingCard`), render `AdminScreen` with a state.
- Check: `pnpm typecheck && pnpm lint`; the stories.

### 3. TV: the read-only choice

`src/screens/tv/moments/incomingCard.tsx`, a `Moment<PublicView>`: with `view.pendingCards[0]`, `<div className="absolute inset-0 z-10">` (the z the `TvScreen` comment gives the full-hand choice) holding `IncomingCard step="choose"` with the name, card, source and hand, and no `onDiscard` or `onOpenCard`, so the marks are decoration and nothing is clickable.

- Stories, `src/screens/tv/moments/incomingCard.stories.tsx` (title `Screens/TV/IncomingCard`), render `TvScreen` with a state.
- Check: all four commands. In `pnpm dev`, split mode with the TV tab open: from a state with a full hand and a streak one short (the Live stories, or by playing), a correct letter shows the reveal on the TV and the choice in both tabs; choosing in the admin clears both and the timer resumes. On the single screen and the TV, also watch that the choose screen under the reveal doesn't spoil it (the hand and "Qual carta sai?" showing through before the animation turns the card). If it does, report it as a follow-up for `anim-earn-card.tsx`; don't change it here.

## Tests

No engine change, so no new engine tests. The rules this task relies on are covered already: `callLetter.test.ts` "the game waits for a full-hand choice", `callLetter.edge.test.ts` "a streak card waiting on a full hand holds the next letter", `nextRound.test.ts` "a last-place card to a full hand holds back the round start", `cardDetails.test.ts` "details open while a full-hand card waits", and `resolveIncomingCard`'s tests.

## Stories

States built with `makeState`, `makePlayer` and `makeRound` (`src/fixtures`). Nina's hand is Block, X-Ray and Double unless said otherwise. `makeRound` already has `prizePosition: null` (a word with no star, as engine-star-word now allows), so only the streak gives a card; the stories start from these states, not from `startRound`, so the star roll never runs.

The live stories run every action through `reduce` with `now: Date.now()` and a fixed `seed: 1` (not `Math.random()` as `SingleScreen.stories.tsx`'s `Live` does), so the draw is the same on every run. The word leaves at least two different letters hidden (for example QUEIJO with Q, U and E shown: I, J and O hidden), and the story calls I, which completes the streak without finishing the word. After a swap the new card takes the discarded card's slot. The streak card can't be another Block, X-Ray or Double: a streak never gives a defense, and only defenses can repeat in a hand (decision 119). So the checks name the cards that stay and the one that left, and they hold before and after `engine-duplicate-defenses`.

**Single** (`SingleScreen`):

- `LiveStreakFullHand`: Nina's turn, streak 2 of 3. A `play` clicks I on the alphabet, waits for "Tirar Bloqueio da mão" with `findByRole` (`SingleScreen` mounts the animations, so the reveal plays first), clicks it, and checks that the "Carta nova" region is gone and Nina's footer has three cards: not Block, with X-Ray and Double in slots 2 and 3. This is the Done when, single mode.
- `Refuse`: a waiting Remove 1 Letter; the big mark, "Recusar a carta nova" in the control line and Esc each send `resolveIncomingCard { discard: "new" }`, and there is no "Guardar a carta nova".
- `OpenDetails`: clicking the new card sends `openCardDetails { kind: "pending", id }`, and clicking Block sends `{ kind: "hand", owner: "nina", index: 0 }`.
- `UnderPeek`: `pauseReasons: ["incomingCard", "peek"]`, the word peek open over the choice, with its hold button focused (as `peek.stories.tsx` does): one Esc closes the peek only and sends no `resolveIncomingCard` (the roadmap row: an open peek covers the moment, so one Esc doesn't close both).
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: the marks aren't buttons, Recusar is disabled, and Esc sends nothing. Space sends `setPause { reason: "manual", paused: false }`, and so does a click on Continuar.
- `AtRoundEnd`: phase `roundEnd`, a last-place card waiting for Davi (not the turn player): the choice sits over the round-end stage.
- `FaceDownIncoming`: a waiting Shield: no `shield` or "Escudo" in the DOM.

Esc under the open details of a waiting card needs no new story: the existing `Screens/Single/CardDetails` `WaitingCard` renders this moment and checks that Esc sends only `closeCardDetails`.

**Admin** (`AdminScreen`):

- `LiveStreakFullHand`: as the single story, clicking I in `AdminTurn`; then "Qual carta sai?" shows, a click on "Sai Raio-X" discards X-Ray, the turn controls come back, and Nina's row has three cards: not X-Ray, with Block first and Double last. This is the Done when, split mode.
- `Refuse`: pressing `1`, Esc and Space sends nothing, and nothing inside the "Carta nova" region has `aria-keyshortcuts`. Then a click on "Recusar a carta nova" sends `resolveIncomingCard { discard: "new" }`.
- `OpenDetails`: clicking the waiting card sends `openCardDetails { kind: "pending", id }`.
- `UnderCardDetails`: the waiting card's details open: "{card} na TV" shows in the center, not "Qual carta sai?", and Esc sends `closeCardDetails` only.
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: every option is disabled, `1`, Esc and Space send nothing, and Continuar has no chip and no `aria-keyshortcuts`. A click on it sends `setPause { reason: "manual", paused: false }`.
- `AtRoundEnd`: phase `roundEnd` with a waiting last-place card: the choice shows in the center.
- `FaceDownIncoming`: "Fica com Defesa", no defense id in the DOM.
- `EightPlayers`: the choice with the full player column.

**TV** (`TvScreen`):

- `FullHand`: the choice over the stage; no buttons inside the "Carta nova" region.
- `UnderCardDetails`: the waiting card's details open over the choice: "Carta de Nina" shows, and there is no button.
- `FaceDownIncoming`: no `shield` or "Escudo" anywhere in the page.

## Risks and questions

- **What already merged.** `wire-card-details`: all three `cardDetails.tsx` draw `view.cardDetails`, which the engine resolves and masks whatever its kind, so a `pending` card works in each with no change there. The details layer (`z-20`) sits above this one (`z-10`) on the single screen and the TV. `wire-peek-word`: the peek is `z-50` and has no Esc conflict once `covered` counts it. `admin-space-pause`: `AdminDiscard` has no chips left, and Space is off while a card waits. `anim-cleanup`: `IncomingCard` has its `data-part` names.
- **Overlaps with open tasks.** None shares a file with this one in this wave:
  - `wire-round-end-split` (`S/admin/moments/roundEnd.tsx`, `S/tv/moments/roundEnd.tsx`): a prize at the last letter or a last-place card leaves a card waiting at the round end. Its row says the admin round end hides while a card waits, and on the TV this moment's `z-10` is above the round end. Whichever merges second checks both in `pnpm dev`.
  - `engine-duplicate-defenses` owns `resolveIncomingCard.ts` and lets a swap keep a second copy of a defense. The screens need no change: they send positions, never card ids.
  - `wire-admin-shortcuts` is delayed. If it comes back, its turn keys must stay off while a card waits.
  - `single-undo-everywhere` (wave 7) edits the single `incomingCard.tsx` after this task, for Desfazer only.
  - `ui-single-paused` (wave 7) brings "Jogo pausado" to every manual pause (decision 97) but owns only `turn.tsx`, so this moment would keep "O tempo está parado". Its row should also name `S/single/moments/incomingCard.tsx`.
  - `wire-after-miss`, `wire-shop` and `wire-podium` also replace fallbacks whose stories live in `fallbacks.stories.tsx`. This task leaves that file alone; deleting its two `Incoming*` stories goes with the follow-up that fixes the file.
- **Hand with room.** `resolveIncomingCard` accepts `discard: hand.length` when the hand has room. The engine blocks every action that could shrink a hand while a card waits, so this is close to unreachable. The single screen keeps "Guardar a carta nova" from the fallback. The admin can only swap or refuse; product-manager agrees not to add a keep option to `AdminDiscard`. Refusing is always possible, so the game never gets stuck.
- **Two cards waiting.** With a last-place tie, two `cardEarned` events play one after the other, and the second animation ends on its own choose frame while the moment shows the first card (anim-earn-card's risk). After the first choice, the second card shows with no new reveal; it was already revealed by its animation.
- **Accepted for now (table risk, the owner may decide):** in split mode the admin has no animation, so the host can choose while the TV is still playing the reveal. The TV then jumps from the reveal to the next state, and the room may not see the choice. Recommended: accept it for now. Making the admin wait for the TV would need the TV to report the animation's end, which nothing does today.

## Decisions for the owner

- Settled by the owner (2026-12-19): the admin choice has no keys, and its Continuar is click-only (screens.md, Admin keyboard).
- Assumed: Esc refuses the new card on the single screen. Why: the other single-screen choices use Esc for their "no" (the pause after a miss, Cancelar on the target picker), and the chip shows it.
- Assumed: the admin goes straight to "Qual carta sai?" with no reveal. Why: owner decision 53 (confirmed 2026-12-17) keeps animations off the admin; the TV plays the reveal for the room.
- Assumed: while the host's pause is on, the choice is locked and shows Continuar (with Space on the single screen only). Why: owner decision 15 refuses players' moves under the pause, and without a visible way out the host would be stuck.
