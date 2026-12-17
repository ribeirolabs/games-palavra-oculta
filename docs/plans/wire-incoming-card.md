# Plan: wire-incoming-card

## Goal

When a player with three cards earns a fourth, the game stops on "Qual carta sai?" in every view. On the single screen, the earned card and the player's hand sit over the dimmed stage, and the host clicks a red mark (or presses Esc to refuse). In split mode, the host chooses in the admin panel ("Sai Bloqueio", keys 1 to 3, or "Recusar a carta nova", Esc) while the TV shows the same choice, read-only. On the single screen the waiting card opens its details; in the admin it will once `wire-card-details` draws them there. If the host's pause is on, the choice is locked and a Continuar button (Space) lifts it.

## Scope

- [cards.md](../scope/cards.md), Hand rules: the full-hand choice, refusing the new card, and "The game waits for this choice: nothing else happens and every countdown pauses until it is made."
- [screens.md](../scope/screens.md): Single-screen layout, Admin layout, Card details ("Clicking any card opens a modal").
- AGENTS.md: the TV never shows which defense a face-down card is.
- Owner decisions 15 (players' moves are refused under the host's pause, the menu and the peek), 33 (the admin's discard is built from the after-miss buttons) and 53 (no animations in the admin).
- Plans this one wires: [ui-incoming-card](ui-incoming-card.md) ("the caller decides" the step), [anim-earn-card](anim-earn-card.md) (it plays the reveal and ends on the choose frame), [ui-admin-choice](ui-admin-choice.md) (`AdminDiscard`; "the moments bind" the keys), [single-fallbacks](single-fallbacks.md) (the layer table: the full-hand choice is `z-10`).

## Files owned

From the roadmap: `{3}/incomingCard.tsx`, which means:

- `src/screens/single/moments/incomingCard.tsx` (replaces the fallback)
- `src/screens/admin/moments/incomingCard.tsx` (new)
- `src/screens/tv/moments/incomingCard.tsx` (new)

Under the tests-and-stories rule, also `incomingCard.stories.tsx` next to each of the three. No translation file: every string already exists (`ui-incoming-card`, `ui-admin-choice`, `ui-host-controls`, `single-fallbacks.keepNew`).

Not edited, though related: `src/screens/single/moments/fallbacks.stories.tsx` (single-fallbacks), `src/screens/single/covered.ts`, `src/screens/single/moments/turn.tsx`, `src/components/IncomingCard/` (anim-cleanup owns it in this wave) and `src/components/AdminChoice/`.

## Not included

- **No engine change.** `giveCard`, `resolveIncomingCard`, `settleIncoming` (the `incomingCard` pause and the held-back shop, round start and prize) and the `openCardDetails { kind: "pending" }` details are merged, with tests.
- **No reveal step in the moments.** On the single screen and the TV, `anim-earn-card` plays the reveal and ends on the choose frame; the moment shows `step="choose"` at once, as that plan's contract asks. The admin has no animations (decision 53) and goes straight to the choice.
- **No card details in the admin.** Nothing draws details in the admin yet, so opening them there would leave the host with no way to close them. As in `admin/moments/turn.tsx`, the admin moment passes no `onOpenCard` until `wire-card-details`. The single screen keeps opening them: its fallback `cardDetails.tsx` draws and closes them.
- **No "keep it" in the admin.** "Guardar a carta nova" stays on the single screen only; `AdminDiscard` doesn't get it (see Risks).
- **No discard animation.** `resolveIncomingCard` fires no event (anim-earn-card).
- **No change to `fallbacks.stories.tsx`.** Its `IncomingFullHand` and `IncomingFaceDown` stories keep passing against the new moment; moving them out is a cleanup after wave 6 (see Risks).

## Steps

### 1. Single screen: the choice over the real stage

`src/screens/single/moments/incomingCard.tsx`, keeping its `Moment` (first waiting card, `view.pendingCards[0]`, or `null`) and the inner `Incoming` component that holds the hooks:

- Draw `SingleStage` (from `../SingleScreen`) instead of the empty `Stage`, inside `<div className="absolute inset-0 z-10">`, so the stage shows faintly under `IncomingCard`'s 0.93 veil and the layer sits above the turn and round-end moments (layer table unchanged). Pass `view`, `inert={covered}`, `overlay` = the `IncomingCard step="choose"` it already draws, and `controls`. No `onCardClick` and no `onLetter`: the stage under the veil isn't usable.
- `covered` = `view.cardDetails !== null || pauseReasons` includes `"menu"` or `"peek"` (the layers above it). `covered.ts` stays as it is: it lists `pendingCards`, which is this layer.
- `paused` = `pauseReasons.includes("manual")`. The engine refuses `resolveIncomingCard` under it (`heldByHost`), so while paused: `IncomingCard` gets no `onDiscard` (the marks become decoration), Recusar and Guardar are `disabled`, and the control line leads with "Continuar" (`ui-host-controls.resume`, Space chip `ui-host-controls.keySpace`, `shortcut: "Space"`) → `setPause { reason: "manual", paused: false }`. The status reads "O tempo está parado" (`ui-host-controls.paused`) instead of "Qual carta sai?".
- Controls when not paused stay as in the fallback: status "Qual carta sai?", "Recusar a carta nova" (now with the Esc chip, `ui-host-controls.keyEsc`, `shortcut: "Escape"`), and "Guardar a carta nova" only while the hand has room.
- Keys: `useShortcuts(covered ? {} : paused ? { Space: resume } : { Escape: refuse }, { capture: true })`, as `afterMiss.tsx` does, so Esc in card details closes them instead. There is no Space to pause here, and `turn.tsx` can't pause either: its shortcuts are off while `isCovered(view)`, which is true whenever a card waits. A pause can still be on from before the card came (a last-place card given at the round end), which is what Continuar is for.
- `onOpenCard` stays: `"new"` → `openCardDetails { kind: "pending", id }`, a hand index → `{ kind: "hand", owner, index }`.
- Remove the "Plain fallback" comment.
- Stories, `src/screens/single/moments/incomingCard.stories.tsx` (title `Screens/Single/IncomingCard`), render `SingleScreen` with a state, as `SingleScreen.stories.tsx` does.
- Check: `pnpm typecheck && pnpm lint`; the new stories and the `Screens/Single/Fallbacks` `Incoming*` stories pass.

### 2. Admin: AdminDiscard in the center

`src/screens/admin/moments/incomingCard.tsx`. The default-exported `Moment` only checks and returns `null` unless `view.pendingCards[0]` exists and `view.cardDetails === null` (as `turn.tsx` hides, so the details take the center). Otherwise it renders an inner `Discard` component that holds the hooks, so `useShortcuts` never runs after an early return:

- `<AdminCenter>` holding `<div className="relative z-10 min-h-full bg-stone">`. The opaque, raised box covers any other center that shows at a round end with a waiting card (`wire-round-end-split`), whatever the glob order.
- Inside it, `AdminDiscard` with `playerName`, `card={pending.card}`, `source`, `hand` (the owner's `hand` from `view.players`), `locked` = `pauseReasons.some((r) => heldByHost.includes(r))`, and `onDiscard(d)` → `resolveIncomingCard { pending: pending.id, discard: d }`. No `onOpenCard` until `wire-card-details` (comment "Until wire-card-details", as in `turn.tsx`).
- While `pauseReasons.includes("manual")`, a Continuar button sits above `AdminDiscard`: `adminTurn().button()` with the play triangle (decision 35), `ui-host-controls.resume`, the Space chip, `aria-keyshortcuts="Space"`, → `setPause { reason: "manual", paused: false }`. The admin's menu and peek aren't wired yet (`onOpenMenu` is a no-op); when they are, their own layers close them.
- Keys: `useShortcuts(` while paused `{ Space: resume }`, while `locked` otherwise `{}`, else `{ "1"…"3" for each hand index, Escape: refuse }`, `{ capture: true })`. Capture means these keys never reach `useAdminShortcuts`: the handler calls `preventDefault`, and `useShortcuts` skips prevented events.
- Stories, `src/screens/admin/moments/incomingCard.stories.tsx` (title `Screens/Admin/IncomingCard`), render `AdminScreen` with a state.
- Check: `pnpm typecheck && pnpm lint`; the stories.

### 3. TV: the read-only choice

`src/screens/tv/moments/incomingCard.tsx`, a `Moment<PublicView>`: with `view.pendingCards[0]`, `<div className="absolute inset-0 z-10">` (the z the `TvScreen` comment gives the full-hand choice) holding `IncomingCard step="choose"` with the name, card, source and hand, and no `onDiscard` or `onOpenCard`, so the marks are decoration and nothing is clickable.

- Stories, `src/screens/tv/moments/incomingCard.stories.tsx` (title `Screens/TV/IncomingCard`), render `TvScreen` with a state.
- Check: all four commands. In `pnpm dev`, split mode with the TV tab open: from a state with a full hand and a streak one short (the Live stories, or by playing), a correct letter shows the reveal on the TV and the choice in both tabs; choosing in the admin clears both and the timer resumes. On the single screen and the TV, also watch that the choose screen under the reveal doesn't spoil it (the hand and "Qual carta sai?" showing through before the animation turns the card). If it does, report it to the owner and `anim-cleanup` (who owns `IncomingCard` and the animation side); don't change it here.

## Tests

No engine change, so no new engine tests. The rules this task relies on are covered already: `callLetter.test.ts` "the game waits for a full-hand choice", `callLetter.edge.test.ts` "a streak card waiting on a full hand holds the next letter", `nextRound.test.ts` "a last-place card to a full hand holds back the round start", `cardDetails.test.ts` "details open while a full-hand card waits", and `resolveIncomingCard`'s tests.

## Stories

States built with `makeState`, `makePlayer` and `makeRound` (`src/fixtures`). Nina's hand is Block, X-Ray and Double unless said otherwise. `makeRound` already has `prizePosition: null` (a word with no star, as engine-star-word now allows), so only the streak gives a card; the stories start from these states, not from `startRound`, so the star roll never runs.

The live stories run every action through `reduce` with `now: Date.now()` and a fixed `seed: 1` (not `Math.random()` as `SingleScreen.stories.tsx`'s `Live` does), so the draw is the same on every run. The word leaves at least two different letters hidden (for example QUEIJO with Q, U and E shown: I, J and O hidden), and the story calls I, which completes the streak without finishing the word. After a swap the new card takes the discarded card's slot, and a draw never gives a card the player holds, so the checks name the cards that stay and the one that left.

**Single** (`SingleScreen`):

- `LiveStreakFullHand`: Nina's turn, streak 2 of 3. A `play` clicks I on the alphabet, then clicks "Tirar Bloqueio da mão", and checks that the "Carta nova" region is gone and Nina's footer has three cards: not Block, with X-Ray and Double in slots 2 and 3. This is the Done when, single mode.
- `RefuseWithEsc`: a waiting Remove 1 Letter; Esc sends `resolveIncomingCard { discard: "new" }`.
- `UnderCardDetails`: the waiting card's details open (`cardDetails: { kind: "pending", id }`); Esc sends `closeCardDetails` only, never `resolveIncomingCard`.
- `UnderPeek`: `pauseReasons: ["incomingCard", "peek"]`, the word peek open over the choice: one Esc closes the peek only and sends no `resolveIncomingCard` (the roadmap row: an open peek covers the moment, so one Esc doesn't close both).
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: the marks aren't buttons, Recusar is disabled, and Esc sends nothing. Space sends `setPause { reason: "manual", paused: false }`, and so does a click on Continuar.
- `AtRoundEnd`: phase `roundEnd`, a last-place card waiting for Davi (not the turn player): the choice sits over the round-end stage.
- `FaceDownIncoming`: a waiting Shield: no `shield` or "Escudo" in the DOM.

**Admin** (`AdminScreen`):

- `LiveStreakFullHand`: as the single story, clicking I in `AdminTurn`; then "Qual carta sai?" shows, key `2` discards X-Ray, the turn controls come back, and Nina's row has three cards: not X-Ray, with Block first and Double last. This is the Done when, split mode.
- `Refuse`: Esc sends `resolveIncomingCard { discard: "new" }`.
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: every option disabled, `1` and Esc send nothing, and Space and Continuar send `setPause { reason: "manual", paused: false }`.
- `AtRoundEnd`: phase `roundEnd` with a waiting last-place card: the choice shows in the center. Until `wire-round-end-split` merges there is no round-end center under it, so this story can't show the cover. Check the cover in `pnpm dev` after both merge.
- `FaceDownIncoming`: "Fica com Defesa", no defense id in the DOM.
- `EightPlayers`: the choice with the full player column.

**TV** (`TvScreen`):

- `FullHand`: the choice over the stage; no buttons inside the "Carta nova" region.
- `FaceDownIncoming`: no `shield` or "Escudo" anywhere in the page.

## Risks and questions

- **Overlaps with parallel wave-6 tasks.** No file is shared, but these touch the same moment:
  - `wire-round-end-split` (`S/admin/moments/roundEnd.tsx`, `S/tv/moments/roundEnd.tsx`): a prize at the last letter or a last-place card leaves a card waiting at the round end. On the TV, this moment's `z-10` is above the round end. In the admin, this moment's opaque `z-10` box covers the round-end center; it would be cleaner if the round-end moment also returned `null` while `view.pendingCards.length > 0`, as `turn.tsx` does. The engine refuses `nextRound` meanwhile, so an Enter that reaches it does nothing.
  - `wire-admin-shortcuts` (`S/admin/shortcuts.ts`): digits, Esc and, while paused, Space are taken here first. Its other turn keys should do nothing while `pendingCards.length > 0`. In particular, Space must not turn the host's pause on under the choice. If it can, this moment's Continuar and Space still lift it, so the host is never stuck.
  - `wire-card-details` (`{3}/cardDetails.tsx`): it must draw `{ kind: "pending" }` details in the admin and on the TV (`view.cardDetails` already resolves and masks them), and then pass `onOpenCard` to this admin moment. The admin choice hides while details are open, as the turn does; on the single screen and the TV the details layer (`z-20`) sits above this one (`z-10`).
  - `anim-cleanup` edits `IncomingCard.tsx` (only `data-part` names); this task only uses it.
  - `wire-after-miss`, `wire-shop`, `wire-podium` and `wire-card-details` also replace single-screen fallbacks whose stories live in `fallbacks.stories.tsx`. This task leaves that file alone to avoid five tasks editing it; its two `Incoming*` stories keep testing this moment under the old title. Moving or deleting them is a cleanup for after wave 6.
- **Hand with room.** `resolveIncomingCard` accepts `discard: hand.length` when the hand has room. The engine blocks every action that could shrink a hand while a card waits, so this is close to unreachable. The single screen keeps "Guardar a carta nova" from the fallback. The admin can only swap or refuse; product-manager agrees not to add a keep option to `AdminDiscard`. Refusing is always possible, so the game never gets stuck.
- **Two cards waiting.** With a last-place tie, two `cardEarned` events play one after the other, and the second animation ends on its own choose frame while the moment shows the first card (anim-earn-card's risk). After the first choice, the second card shows with no new reveal; it was already revealed by its animation.
- **Accepted for now (table risk, the owner may decide):** in split mode the admin has no animation, so the host can choose while the TV is still playing the reveal. The TV then jumps from the reveal to the next state, and the room may not see the choice. Recommended: accept it for now. Making the admin wait for the TV would need the TV to report the animation's end, which nothing does today.

## Decisions for the owner

- Assumed: Esc refuses the new card on the single screen, as it already does in the admin (`AdminDiscard`'s chip). Why: every other single-screen choice uses Esc for its "no" (the pause after a miss), and the chip shows it.
- Assumed: the admin goes straight to "Qual carta sai?" with no reveal. Why: owner decision 53 (confirmed 2026-12-17) keeps animations off the admin; the TV plays the reveal for the room.
- Assumed: while the host's pause is on, the choice is locked and shows Continuar (Space). Why: owner decision 15 refuses players' moves under the pause, and without a visible way out the host would be stuck.
