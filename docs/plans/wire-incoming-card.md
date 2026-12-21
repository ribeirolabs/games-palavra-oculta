# Plan: wire-incoming-card

## Goal

When a player with three cards earns a fourth, the game stops on "Qual carta sai?" in every view. On the single screen, the earned card and the player's hand sit over the dimmed stage, and the host clicks a red mark (or presses Esc to refuse). In split mode, the host clicks the choice in the admin panel ("Sai Bloqueio" or "Recusar a carta nova", with no keys) while the TV shows the same choice, read-only. Nothing gives the card away early: on the single screen and the TV, the normal stage stays up while the letter and the card's reveal play, and the choice appears only as the reveal ends. If the letter or guess also ended the round, the round-end scene plays first too. The admin shows the choice at once, but disabled until then. The waiting card opens its details from both. If the host's pause is on, the choice is locked and a Continuar button lifts it (Space too on the single screen, click only in the admin).

## Scope

- [cards.md](../scope/cards.md), Hand rules: the full-hand choice, refusing the new card, and "The game waits for this choice: nothing else happens and every countdown pauses until it is made."
- [screens.md](../scope/screens.md): Single-screen layout, Admin layout, Admin keyboard ("Everything else in the admin panel is clicked"), Key hints, Card details ("Clicking any card opens a modal").
- AGENTS.md: the TV never shows which defense a face-down card is.
- Owner decisions 15 (players' moves are refused under the host's pause, the menu and the peek), 33 (the admin's discard is built from the after-miss buttons), 53 (no animations in the admin), 101 (screens wait on exported timing constants, with no "animation finished" message), 116 (who adds Desfazer here) and 119 (repeated defenses).
- Plans this one wires: [ui-incoming-card](ui-incoming-card.md) ("the caller decides" the step), [anim-earn-card](anim-earn-card.md) (it plays the reveal and ends on the choose frame), [ui-admin-choice](ui-admin-choice.md) (`AdminDiscard`), [admin-space-pause](admin-space-pause.md) (it took the key chips out of `AdminDiscard`; admin moments bind no new keys), [wire-card-details](wire-card-details.md) (this task passes the admin's `onOpenCard`), [single-fallbacks](single-fallbacks.md) (the layer table: the full-hand choice is `z-10`).

## Files owned

From the roadmap: `{3}/incomingCard.tsx`, which means:

- `src/screens/single/moments/incomingCard.tsx` (replaces the fallback)
- `src/screens/admin/moments/incomingCard.tsx` (new)
- `src/screens/tv/moments/incomingCard.tsx` (new)

For the wait (step 1), also in the roadmap row:

- `src/animations/anim-letter.timing.ts` and `src/animations/anim-earn-card.timing.ts` (new)
- `src/animations/anim-letter.tsx` and `src/animations/anim-earn-card.tsx` (only the numbers that set their length)
- `src/hooks/useRevealing.ts` (new)

**Not in the roadmap row yet; the row needs them:** `src/animations/anim-round-end.timing.ts` and `src/animations/anim-round-end.tsx` (only the numbers that set its length).

Under the tests-and-stories rule, also `incomingCard.stories.tsx` next to each of the three. No translation file: every string already exists (`ui-incoming-card`, `ui-admin-choice`, `ui-host-controls`, `ui-admin-turn-controls.resume`, `single-fallbacks.keepNew`).

Not edited, though related: `src/screens/single/moments/fallbacks.stories.tsx` (single-fallbacks), `src/screens/single/covered.ts`, `src/screens/single/moments/turn.tsx`, `src/screens/admin/shortcuts.ts`, `src/components/IncomingCard/` and `src/components/AdminChoice/`.

## Not included

- **No engine change.** `giveCard`, `resolveIncomingCard`, `settleIncoming` (the `incomingCard` pause and the held-back shop, round start and prize) and the `openCardDetails { kind: "pending" }` details are merged, with tests.
- **No reveal step in the moments.** On the single screen and the TV, `anim-earn-card` plays the reveal and ends on the choose frame; the moment draws nothing until then, and goes straight to `step="choose"`. The admin has no animations (decision 53).
- **No fix for a card that goes into a hand with room.** `fix-early-card` (merged) already hides it until its reveal, in `src/animations/index.tsx`.
- **No shortcut when the TV is closed.** The admin waits the same time with or without a TV.
- **No keys in the admin choice.** No 1 to 3, Esc or Space, no chips and no `aria-keyshortcuts` (screens.md, Admin keyboard). Digits for the discard are in [later.md](../scope/later.md), "Admin shortcuts".
- **No details for the hand cards in the admin choice.** `AdminDiscard` opens only the new card, because each hand card sits inside its "Sai ..." button. `wire-card-position` makes the cards in the admin's player rows open details. The single screen opens all four.
- **No Desfazer button on the single screen's choice.** `single-undo-everywhere` adds it (decision 116). Ctrl Z and Cmd Z already work there, from `single/moments/undo.tsx`, and the admin has its own Desfazer. This task changes neither.
- **No "keep it" in the admin.** "Guardar a carta nova" stays on the single screen only; `AdminDiscard` doesn't get it (see Risks).
- **No discard animation.** `resolveIncomingCard` fires no event (anim-earn-card).
- **No change to `fallbacks.stories.tsx`.** Its stories don't load today (roadmap, Follow-ups), so they can't check this task. The new stories cover what its `IncomingFullHand` and `IncomingFaceDown` checked.

## Steps

### 1. The length of the reveal, and a hook that waits for it

- **What to wait for.** Only `letterRevealed`, `cardEarned` and `roundEnded` can play around a full-hand card in the same action: a letter (none for a correct guess), its cards, then the round end if the letter or guess ended it; or one last-place card per tied player. The wait is the sum of all of these events, so the choice never shows between two scenes. A `roundEnded` always counts, also when a player's leave ends the round while someone else's card waits: the choice goes away, the scene plays and the choice comes back.
- **A streak card and a prize card from one letter.** If the streak card fills the third slot, the prize card is the full-hand one, and both reveals are in the same sum. If the streak card itself waits, the prize is held back (`prizeDraw`) and drawn in the `resolveIncomingCard` action. The hand still has three cards whether the host swapped or refused, so the prize card then waits with a fresh `cardEarned`: the first choice goes away, the stage comes back, and a second reveal, wait and choice follow.
- `anim-letter.timing.ts`: the constants and step function behind a right letter's length, `1 + 0.3 × (n - 1) + (1.5 with the star, else 1.6) + 1.1`, with `n` the number of tiles. `anim-letter.tsx` uses them for `g` and `end`.
- `anim-earn-card.timing.ts`: constants for the choose step's start (2.65, or 2.85 from the tray), its hold (1.2), the end in the hand (4.55, or 4.45 from the tray) and the reduced-motion hold (1.5). `anim-earn-card.tsx` uses them for `T` and its three `tl.after` calls. No scene changes its timing.
- `anim-round-end.timing.ts` (exists, with the "+2" pop's constants): add the constants and one pure function that returns the scene's step times, from `L`, `b`, `rise`, `c` and `e` to `barAt` and the end (`barAt + 0.35 + 2.2`). `anim-round-end.tsx` takes all of these from it and passes the end to `after(…, onDone)`, so nothing changes in how it plays. Keep the guard that makes `L` 0 when no tile turns over. The length depends on only four things:
  - the kind of end: guessed, completed or nobody;
  - how many tiles it turns over (`event.revealed.length`; none when completed);
  - the number of players, because the pedestals rise one after another. The scene counts the columns it finds on screen, one per player; it passes `players.length` instead, which is the same number;
  - whether anyone gets a last-place card, which moves `barAt` 1.5 s later. The scene counts the "free card" marks it drew; `lastPlace.length > 0` is the same test.

  The rank arrows and the podium don't change it: before a podium, `lastPlace` is empty. The scene's early `onDone` covers no scene (another event kind, never sent here), no drawn copy (never happens, as the component draws it itself) and reduced motion, which counts 0.

- `revealSeconds(view, reduced)`, pure, in `src/hooks/useRevealing.ts` beside the hook, because it now needs all three timing files. It adds the scenes up, then takes off `HANDOVER` (below). It takes the view, not only the events: the round end also needs `view.players.length` and `view.afterRound.lastPlace`, the values the scene itself uses. Both are in `PublicView`, which the single screen's and the admin's `HostView` include unchanged, so all three screens get the same length. Sources `shop` and `start` count 0, as they draw nothing. Only the animation knows whether the tray is on screen, so a streak card counts the longer of its two lengths, at most 0.2 s too long. With reduced motion, letters, full-hand cards and the round end count 0, other cards 1.5, and `HANDOVER` isn't taken off.
- **`HANDOVER = 0.28`**, in the same file: the choice appears this long before the last scene ends. The hook and the animation run on separate timers, so without it the bare stage would flash between them. A full-hand scene's last movement ends at `T + 0.86` and the scene at `T + 1.2`, so its final 0.34 s is still and looks the same as the choice. The value must stay between 0.2 (the streak's possible extra) and 0.34. From the tray, the choice appears 0.28 s before the end; for a streak counted too long, 0.08 s before; every other source, 0.28 s. Put both limits in the constant's comment. When the round end plays last, the same value falls in its 2.2 s final hold, after the bar and the last-place card have settled, and its opaque copy hides the choice until the scene ends.
- `useRevealing(view)` in `src/hooks/useRevealing.ts` returns whether the reveal is still playing, with `AnimationQueue`'s rule: ids seen on mount are done, and an empty list resets `seen` to 0. During render it computes `highest` (the highest event id, or 0) and `seconds = revealSeconds(view, reducedMotion())`, and returns `seconds > 0 && highest > seen`. One `useLayoutEffect` (as the animations use, so both timers start together; the hand-over margin can be as thin as 0.08 s) with deps `[highest, seconds]` sets `seen` to `highest` after `seconds`, and does nothing when `seconds <= 0`. So it is already true in the first render with new events, a new array with the same events doesn't restart it, and reduced motion with nothing to wait for never hides the choice, even for one render. The engine doesn't change and no timestamp is needed.
- **When it doesn't wait:** after a reload, the events are seen on mount and no screen replays them, so the choice shows at once. Undo, opening details and a new pause or resume (in the admin) empty `events`, which already ends the scene on the TV, so the wait ends with it and doesn't come back. A host pause that was already on doesn't stop animations: the wait runs under it, and the pause keeps its own lock.
- Check: `pnpm typecheck && pnpm lint`; the `Animations/Letter`, `Animations/EarnCard` and round-end animation stories play as before.

### 2. Single screen: the choice over the real stage

`src/screens/single/moments/incomingCard.tsx`, keeping its `Moment` (first waiting card, `view.pendingCards[0]`, or `null`) and the inner `Incoming` component that holds the other hooks. `useRevealing(view)` goes in the outer `Moment`, above its `null` return, because it must be mounted before the card arrives. The `Moment` also returns `null` while it is true, so `Incoming` has no waiting state of its own.

- **What shows meanwhile.** The turn moment, as it was: its stage, word, alphabet and control line. `isCovered(view)` counts `pendingCards`, so it is inert with no keys, and the Cut In tabs hide. Nothing else on this screen draws a waiting card: it isn't in the player's `hand`, and only this moment reads it. At a round end, the results stay up, inert, under the last-place card's reveal; they name who gets a card, never which. With this moment out of the page, `anim-letter` and `anim-earn-card` also find only one board, alphabet, score and tray to measure.
- **When the round also ended.** The order is: the letter, the card's reveal, its choose frame, the round-end scene, the choice. Each scene mounts in the same render that ends the one before, and the round-end scene draws an opaque copy from its first frame, so no bare stage shows between them. Under them is the round-end moment, as at any round end today. `isCovered(view)` keeps it inert and unbinds its Enter, so "Próxima rodada" shows in the control line but does nothing (with a waiting card, the engine refuses `nextRound` too, unless the game is over). The control line changes to "Qual carta sai?" with the choice, 0.28 s before the scene ends. After the choice, the results are back and "Próxima rodada" works.

- Draw `SingleStage` (from `../SingleScreen`) instead of the empty `Stage`, inside the fallback's `fixed inset-0 z-10` wrapper, so the stage shows faintly under `IncomingCard`'s 0.93 veil and the layer sits above the turn and round-end moments (layer table unchanged). Pass `view`, `inert={covered}`, `overlay` = the `IncomingCard step="choose"` it already draws, and `controls`. No `onCardClick` and no `onLetter`: the stage under the veil isn't usable.
- `covered` = `view.cardDetails !== null`, or `pauseReasons` includes `"menu"` or `"peek"`: only the layers above this one. **Not `isCovered(view)`**, as the roadmap row says: it is also true while any card waits, which is this moment itself, so the choice would always be inert. The merged `single/moments/cardDetails.tsx` has the same problem and solves it the same way, with a local check and the comment "Only the layers above this one: `isCovered` also counts this one." There is no shared helper to reuse (`target.tsx` and `cutIn.tsx` use `isCovered` because they aren't in its list). Copy the comment. The row's goal still holds: a menu or a peek on top stops the keys and the clicks.
- `paused` = `pauseReasons.includes("manual")`. The engine refuses `resolveIncomingCard` under it (`heldByHost`), so while paused: `IncomingCard` gets no `onDiscard` (the marks become decoration), Recusar and Guardar are `disabled`, and the control line leads with "Continuar" (`ui-host-controls.resume`, Space chip `ui-host-controls.keySpace`, `shortcut: "Space"`) → `setPause { reason: "manual", paused: false }`. Recusar keeps its Esc chip while disabled (screens.md, Key hints). The status reads "O tempo está parado" (`ui-host-controls.paused`), as the paused turn does today, instead of "Qual carta sai?" (see Risks for `ui-single-paused`).
- Controls when not paused stay as in the fallback: status "Qual carta sai?", "Recusar a carta nova" (now with the Esc chip, `ui-host-controls.keyEsc`, `shortcut: "Escape"`), and "Guardar a carta nova" only while the hand has room.
- Keys: `useShortcuts(covered ? {} : paused ? { Space: resume } : { Escape: refuse }, { capture: true })`, as `afterMiss.tsx` does, so Esc in card details closes them instead. There is no Space to pause here, and `turn.tsx` can't pause either: its shortcuts are off while `isCovered(view)`, which is true whenever a card waits. A pause can still be on from before the card came (a last-place card given at the round end), which is what Continuar is for.
- `onOpenCard` stays: `"new"` → `openCardDetails { kind: "pending", id }`, a hand index → `{ kind: "hand", owner, index }`.
- Remove the "Plain fallback" comment.
- Stories, `src/screens/single/moments/incomingCard.stories.tsx` (title `Screens/Single/IncomingCard`), render `SingleScreen` with a state, as `SingleScreen.stories.tsx` does.
- Check: `pnpm typecheck && pnpm lint`; the new stories and the existing `Screens/Single/CardDetails` `WaitingCard` pass.

### 3. Admin: AdminDiscard in the center

`src/screens/admin/moments/incomingCard.tsx`, one default-exported `Moment` whose only hook is `useRevealing(view)`, above the `null` return. It returns `null` unless `view.pendingCards[0]` exists and `view.cardDetails === null` (as `turn.tsx` and `target.tsx` hide, so the details take the center). Otherwise:

- `<AdminCenter>` holding `<div className="relative z-10 min-h-full bg-stone">`, as the admin `cardDetails.tsx` does, so a center moment that fails to hide can't show through.
- Inside it, `AdminDiscard` with `playerName`, `card={pending.card}`, `source`, `hand` (the owner's `hand` from `view.players`), `locked` = `revealing || pauseReasons.some((r) => heldByHost.includes(r))`, `onDiscard(d)` → `resolveIncomingCard { pending: pending.id, discard: d }`, and `onOpenCard` → `openCardDetails { kind: "pending", id: pending.id }`.
- While `pauseReasons.includes("manual")`, a Continuar button sits above `AdminDiscard`: `adminTurn().button()` with the play triangle (decision 35) and `ui-admin-turn-controls.resume`, with no chip and no `aria-keyshortcuts`, → `setPause { reason: "manual", paused: false }`. It is the only way to lift the pause here. The admin's menu and peek aren't wired yet (`onOpenMenu` is a no-op); when they are, their own layers close them.
- No `useShortcuts`. Space already does nothing while a card waits: `adminKeys` in `admin/shortcuts.ts` returns `[]` when `isCovered(view)`, which counts `pendingCards`. Esc closes card details only while they are open, and Ctrl Z and Cmd Z stay with the admin's Desfazer.
- Stories, `src/screens/admin/moments/incomingCard.stories.tsx` (title `Screens/Admin/IncomingCard`), render `AdminScreen` with a state.
- Check: `pnpm typecheck && pnpm lint`; the stories.

### 4. TV: the read-only choice

`src/screens/tv/moments/incomingCard.tsx`, a `Moment<PublicView>` with `useRevealing(view)` above its `null` return. It returns `null` with no `view.pendingCards[0]` or while revealing: the TV keeps its normal stage, and no other TV part reads `pendingCards`. At a round end, the round-end scene covers that stage; the TV has no round-end moment and no keys until `wire-round-end-split`, whose results will then sit under the scene as on the single screen. Otherwise, `<div className="absolute inset-0 z-10">` (the z the `TvScreen` comment gives the full-hand choice) holding `IncomingCard step="choose"` with the name, card, source and hand, and no `onDiscard` or `onOpenCard`, so the marks are decoration and nothing is clickable.

- Stories, `src/screens/tv/moments/incomingCard.stories.tsx` (title `Screens/TV/IncomingCard`), render `TvScreen` with a state.
- Check: all four commands. In `pnpm dev`, split mode with the TV tab open: from a state with a full hand and a streak one short (the Live stories, or by playing), a correct letter shows the reveal on the TV and the disabled choice in the admin, which enables as the TV's reveal ends; choosing in the admin clears both and the timer resumes. On the single screen and the TV, watch two things. During the letter scene, the stage has its normal brightness and nothing hints at a card. At the hand-over, there is no flash of bare stage and no visible blink (see Risks).

## Tests

No engine change, so no new engine tests. The rules this task relies on are covered already: `callLetter.test.ts` "the game waits for a full-hand choice", `callLetter.edge.test.ts` "a streak card waiting on a full hand holds the next letter", `nextRound.test.ts` "a last-place card to a full hand holds back the round start", `cardDetails.test.ts` "details open while a full-hand card waits", and `resolveIncomingCard`'s tests. The wait is checked in the stories below, because Vitest runs only `src/engine` (`vite.config.ts`).

## Stories

States built with `makeState`, `makePlayer` and `makeRound` (`src/fixtures`). Nina's hand is Block, X-Ray and Double unless said otherwise. `makeRound` already has `prizePosition: null` (a word with no star, as engine-star-word now allows), so only the streak gives a card; the stories start from these states, not from `startRound`, so the star roll never runs.

The live stories run every action through `reduce` with `now: Date.now()` and a fixed `seed: 1` (not `Math.random()` as `SingleScreen.stories.tsx`'s `Live` does), so the draw is the same on every run. The word leaves at least two different letters hidden (for example QUEIJO with Q, U and E shown: I, J and O hidden), and the story calls I, which completes the streak without finishing the word. After a swap the new card takes the discarded card's slot. The streak card can't be another Block, X-Ray or Double: a streak never gives a defense, and only defenses can repeat in a hand (decision 119). So the checks name the cards that stay and the one that left.

**Single** (`SingleScreen`):

- `LiveStreakFullHand`: Nina's turn, streak 2 of 3. A `play` clicks I on the alphabet and checks, right away and again 2 s later (still the letter scene), that there is no "Carta nova" region, no "Qual carta sai?" and no Recusar, and that Esc does nothing. Query by role: the animation's own copy is `aria-hidden`, so it doesn't count. It then waits for "Tirar Bloqueio da mão" with `findByRole` and a 10 s timeout (the wait is 7.47 s; the default timeout is 1 s), clicks it, and checks that the "Carta nova" region is gone and Nina's footer has three cards: not Block, with X-Ray and Double in slots 2 and 3. This is the Done when, single mode.
- `LiveTie`: three players at the round end, two tied for last, both with full hands. After "Próxima rodada", the choice is still absent at 5 s (one reveal is 3.85 s) and there by 10 s (the wait is 7.42 s). After the first choice, the second shows at once.
- `LiveStreakPrize`: as `LiveStreakFullHand`, with the star on the I (`prizePosition: 3`). Once the streak card's choice appears, refusing it makes the choice go away at once, and it comes back within 10 s for the prize card ("Carta nova" region, Nina's hand unchanged).
- `LiveRoundEnd`: as `LiveStreakFullHand`, with three players, one of them with a strictly lower score than the others so a last-place card is given (`bar` comes 1.5 s later), and only the I hidden, so it completes the streak and the word. The choice is absent right away and at 12 s, during the round-end scene (it plays from about 7.6 s to 16.6 s). Enter at 12 s changes nothing, and the control line doesn't read "Qual carta sai?". The choice is there by 20 s. Refusing it brings back the results with a working "Próxima rodada".
- `Refuse`: a waiting Remove 1 Letter, mounted with its `cardEarned` still in `events`, as after a reload, so the choice shows at once; the big mark, "Recusar a carta nova" in the control line and Esc each send `resolveIncomingCard { discard: "new" }`, and there is no "Guardar a carta nova".
- `OpenDetails`: clicking the new card sends `openCardDetails { kind: "pending", id }`, and clicking Block sends `{ kind: "hand", owner: "nina", index: 0 }`.
- `UnderPeek`: `pauseReasons: ["incomingCard", "peek"]`, the word peek open over the choice, with its hold button focused (as `peek.stories.tsx` does): one Esc closes the peek only and sends no `resolveIncomingCard` (the roadmap row: an open peek covers the moment, so one Esc doesn't close both).
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: the marks aren't buttons, Recusar is disabled, and Esc sends nothing. Space sends `setPause { reason: "manual", paused: false }`, and so does a click on Continuar.
- `AtRoundEnd`: phase `roundEnd`, a last-place card waiting for Davi (not the turn player): the choice sits over the round-end stage.
- `FaceDownIncoming`: a waiting Shield: no `shield` or "Escudo" in the DOM.

Esc under the open details of a waiting card needs no new story: the existing `Screens/Single/CardDetails` `WaitingCard` renders this moment and checks that Esc sends only `closeCardDetails`.

**Admin** (`AdminScreen`):

- `LiveStreakFullHand`: as the single story, clicking I in `AdminTurn`; then "Qual carta sai?" shows with every option disabled, the options enable within 10 s, a click on "Sai Raio-X" discards X-Ray, the turn controls come back, and Nina's row has three cards: not X-Ray, with Block first and Double last. This is the Done when, split mode.
- `Refuse`: pressing `1`, Esc and Space sends nothing, and nothing inside the "Carta nova" region has `aria-keyshortcuts`. Then a click on "Recusar a carta nova" sends `resolveIncomingCard { discard: "new" }`.
- `OpenDetails`: clicking the waiting card sends `openCardDetails { kind: "pending", id }`.
- `UnderCardDetails`: the waiting card's details open: "{card} na TV" shows in the center, not "Qual carta sai?", and Esc sends `closeCardDetails` only.
- `PausedByHost`: `pauseReasons: ["incomingCard", "manual"]`: every option is disabled, `1`, Esc and Space send nothing, and Continuar has no chip and no `aria-keyshortcuts`. A click on it sends `setPause { reason: "manual", paused: false }`.
- `AtRoundEnd`: phase `roundEnd` with a waiting last-place card: the choice shows in the center.
- `FaceDownIncoming`: "Fica com Defesa", no defense id in the DOM.
- `EightPlayers`: the choice with the full player column.

**TV** (`TvScreen`):

- `LiveStreakFullHand`: the same state, with a story-only button outside `TvScreen` that calls I. There is no "Carta nova" region right away nor 2 s later, and it is there within 10 s.
- `FullHand`: the choice over the stage; no buttons inside the "Carta nova" region.
- `UnderCardDetails`: the waiting card's details open over the choice: "Carta de Nina" shows, and there is no button.
- `FaceDownIncoming`: no `shield` or "Escudo" anywhere in the page.

## Risks and questions

- **What already merged.** `wire-card-details`: all three `cardDetails.tsx` draw `view.cardDetails`, which the engine resolves and masks whatever its kind, so a `pending` card works in each with no change there. The details layer (`z-20`) sits above this one (`z-10`) on the single screen and the TV. `wire-peek-word`: the peek is `z-50` and has no Esc conflict once `covered` counts it. `admin-space-pause`: `AdminDiscard` has no chips left, and Space is off while a card waits. `anim-cleanup`: `IncomingCard` has its `data-part` names.
- **Overlaps with open tasks.** None shares a file with this one in this wave:
  - `wire-round-end-split` (`S/admin/moments/roundEnd.tsx`, `S/tv/moments/roundEnd.tsx`): a prize at the last letter or a last-place card leaves a card waiting at the round end. Its row says the admin round end hides while a card waits, and on the TV this moment's `z-10` is above the round end. Whichever merges second checks both in `pnpm dev`.
  - `wire-admin-shortcuts` is delayed. If it comes back, its turn keys must stay off while a card waits.
  - `single-undo-everywhere` (wave 7) edits the single `incomingCard.tsx` after this task, for Desfazer only.
  - `ui-single-paused` (wave 7) brings "Jogo pausado" to every manual pause (decision 97), this moment's control line included, after this task.
  - `fix-early-card` has merged. It kept the queue rules this plan relies on: events play back to back, those seen on mount are skipped, and an empty list resets. Rebase on it before building.
  - No open task's row names `anim-letter.tsx`, `anim-earn-card.tsx` or the two `anim-round-end` files (`ui-round-end-raised`, the last to own those, is done). `wire-round-end-split` owns only the round-end moments. `ui-double-waiting` (wave 7), `anim-ban-letter` and `anim-cancel-play` (later) set their files in their own plans. If one changes the length of one of these scenes, it changes the timing file, and the wait follows.
  - `wire-after-miss`, `wire-shop` and `wire-podium` also replace fallbacks whose stories live in `fallbacks.stories.tsx`. This task leaves that file alone; deleting its two `Incoming*` stories goes with the follow-up that fixes the file.
- **Hand with room.** `resolveIncomingCard` accepts `discard: hand.length` when the hand has room. The engine blocks every action that could shrink a hand while a card waits, so this is close to unreachable. The single screen keeps "Guardar a carta nova" from the fallback. The admin can only swap or refuse; product-manager agrees not to add a keep option to `AdminDiscard`. Refusing is always possible, so the game never gets stuck.
- **Two cards waiting.** With a last-place tie, two `cardEarned` events play one after the other, and the second animation ends on its own choose frame while the moment shows the first card (anim-earn-card's risk), so the hand-over is a cut from the second card to the first. After the first choice, the second card shows with no new reveal; it was already revealed by its animation. A held-back prize card is different: it gets its own reveal after the first choice (step 1).
- **Two veils during the hand-over.** For up to 0.28 s the animation's 0.93 veil lies over the moment's own. Calculated, not seen: the stone behind goes from about 10 to 9 of 255, and the brightest text from about 25 to 10, while the cards, marks and caption, which are opaque and in the same place, don't change. That shouldn't be noticeable. If the check shows a blink, fade the animation's choose veil out over that last stretch, in `anim-earn-card.tsx`, so the stage comes back softly; don't remove the overlap.
- **A card that arrives as the round ends.** The card's reveal ends on "Qual carta sai?" for about a second, then the round-end scene plays, and only then can the host choose. That is the order of the events; changing it would be an engine or queue task.
- **How long the host waits.** About 7.5 s after a one-tile letter that completes a streak (3.7 s letter, 4.05 s card, less the hand-over), 3.6 s for one last-place card. When the round ends too, the scene adds about 7.5 s with three players after a completed word, or 9 s when someone gets a last-place card (more with more tiles turned over), so about 15 to 16.5 s in all for that letter. The single screen can't cut it short meanwhile, except with undo; the admin can, by opening the card's details. No game clock runs.
- **Each screen waits on its own clock.** It starts when that tab gets the events, and the TV gets them a moment after the admin. So the admin can enable a fraction of a second before the TV's choice appears, when the reveal's movement is over. A TV opened or reloaded mid-reveal shows the choice at once, and the admin still waits its few seconds.

## Decisions for the owner

- Settled by the owner (2026-12-19): the admin choice has no keys, and its Continuar is click-only (screens.md, Admin keyboard).
- Assumed: Esc refuses the new card on the single screen. Why: the other single-screen choices use Esc for their "no" (the pause after a miss, Cancelar on the target picker), and the chip shows it.
- From the owner's review (2026-12-19): the choice waits for the reveal, using exported timing constants (decision 101).
- From the owner's playtest (2026-12-19, a streak card that showed in the hand before its animation): the single screen and the TV show nothing of the choice until the reveal ends.
- **Default for the owner:** the admin shows the choice during the reveal, disabled, so the host knows the card before the room does. Why: only the host sees the admin, and hiding it would leave the center empty for several seconds.
- Settled by the owner (2026-12-19, "change to use constants now"): when the letter or guess also ends the round, the choice waits for the round-end scene too, from exported constants.
- **Default for the owner:** that wait, about 15 to 16.5 s, has no skip on the single screen. Why: the game has no skip for a scene today, and adding one is a new control.
- Assumed: opening the card's details or lifting the pause in the admin during the reveal ends the wait. Why: each already cuts the reveal on the TV, so there is nothing left to wait for.
- Assumed: while the host's pause is on, the choice is locked and shows Continuar (with Space on the single screen only). Why: owner decision 15 refuses players' moves under the pause, and without a visible way out the host would be stuck.
