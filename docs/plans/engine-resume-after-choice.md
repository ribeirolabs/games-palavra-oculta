# Plan: engine-resume-after-choice

## Goal

While a full-hand choice waits, the game stands still: the turn timer and every countdown pause and resume with the time they had left once the last choice is made. Then the game carries on by itself with what the choice held back, in order: a held-back prize draw, then the shop or the next round's start. If the player whose card waits leaves, the game carries on the same way.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "The game waits for this choice: nothing else happens and every countdown pauses until it is made. This holds back the shop and the start of the next round too."
- [getting-cards.md](../scope/getting-cards.md), both cards on one letter: "The prize card is drawn after any full-hand choice for it, so it leaves out the hand as it is then."
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game), Player leaves: their waiting card goes with their hand.
- Owner decisions 17, 26, 27 and 40 in [owner-decisions.md](owner-decisions.md). [Roadmap, Risks](roadmap.md#risks), Held-back steps.

## Files owned

From the roadmap (as updated after review): `src/engine/resume.ts` (new), `src/engine/actions/resolveIncomingCard.ts`, `src/engine/timer.ts` (the `incomingCard` entry), `src/engine/reduce.ts` (one call in `reduceWith`), the `it.todo` in `src/engine/choiceTypes.edge.test.ts`, and the `callLetter*`, `guessWord*` and `nextRound*` tests whose expectations change. Under the "Tests and stories" rule, also `src/engine/resume.test.ts` (new), `src/engine/actions/resolveIncomingCard.test.ts` and `src/engine/timer.test.ts`.

`src/engine/hand.ts` is not touched. The new code lives in `resume.ts`, so `hand.ts` doesn't have to import `getting/prize.ts` or `actions/nextRound.ts`, which import it back. The call goes in `reduceWith` because turning the pause on and off needs the action's `now`, and `giveCard` has none. Every way a card starts or stops waiting (streak, prize, last place, a choice, a leave, an early end) goes through it.

## Not included

- No screen: `wire-incoming-card` shows the choice and `ui-admin-choice` the admin's discard.
- No change to `nextRound`: its own held-back path (`continueNextRound` when the marker is still there) stays for the case where the round couldn't start.
- No change to how cards are given: `giveCard` still makes a card wait when the hand is full.
- No undo handling: `storage-undo` restores whole states.

## Steps

### 1. The full-hand pause stops every timer

`src/engine/timer.ts`: `incomingCard` joins the reasons that stop every timer kind. Add it next to `hostReasons` in `pausedBy` (turn, reaction, afterMiss, shop). It never joins the pause gate in `reduce.ts`, because `resolveIncomingCard` is how it ends.

`timer.test.ts`: the pause tests below. `choiceTypes.edge.test.ts`: replace the `it.todo` with the same check on a turn timer and a defense countdown.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: pause every timer while a full-hand choice waits`.

### 2. No choice while card details are open

`src/engine/actions/resolveIncomingCard.ts`: refused when `cardDetails !== null`, as `chooseTarget` and `declineAfterMiss` already are. The details may be open on the waiting card itself.

`resolveIncomingCard.test.ts`: the refusal test below.

Check: the four commands.

Commit: `fix: refuse the full-hand choice while card details are open`.

### 3. The pause turns on and off with the waiting cards

New file `src/engine/resume.ts` exports `settleIncoming(before: GameState, after: GameState, meta: ActionMeta): GameState`:

- `had` = `before.pendingCards.length > 0`, `has` = the same on `after`.
- When they differ, `setPauseReason(after, "incomingCard", has, meta.now)`; otherwise `after` as it is. Only a change turns it on or off, so states that already hold a waiting card behave as before.
- Drops `heldBack` `prizeDraw` entries whose player is no longer in `players` (a player who left).

`src/engine/reduce.ts`, in `reduceWith`, after an accepted handler: `return { ...settleIncoming(state, next, action), lastAction: action }`. A refused action is untouched.

This covers every way a card starts or stops waiting: a streak or prize card mid-turn, a last-place card at round end, a choice, a leave, an early end (`toPodium` drops waiting cards and clears the reasons).

Update the `callLetter*` and `guessWord*` tests that earn a card for a full hand and then read the turn timer or `pauseReasons`: the timer is now paused and `incomingCard` is on.

Check: the four commands.

Commit: `feat: turn the full-hand pause on and off with the waiting cards`.

### 4. Carry on with what was held back

`src/engine/resume.ts` exports `resumeHeldBack(state, meta)`, and `settleIncoming` calls it when `had` and not `has`, before turning the reason off:

- Does nothing on the `podium` or in the `lobby`.
- Walks a copy of `heldBack` in order and stops as soon as a card waits again:
  - `prizeDraw { player }`: remove that entry, then `drawPrize(state, player, meta)` (`src/engine/getting/prize.ts`). It leaves out the hand as it is now. The hand is full again after the choice, so the prize card usually waits too, and the reason stays on.
  - `shopOrRoundStart`: `continueNextRound(state, meta)` (`src/engine/actions/nextRound.ts`). It removes its own entry when the shop opens or the round starts, and keeps it when nobody can play (owner decision 38), so the walk ends without a loop.
- The reason is then set from the result: a timer started by the resumed step starts paused and resumes at the same `now`.

`src/engine/actions/nextRound.edge.test.ts`: the round or the shop now comes right after `resolveIncomingCard`, so a second `nextRound` press isn't needed:

- Lines 262-272 ("two tied players with full hands both choose before the round starts"): after the first choice, still `roundEnd` and `next(one)` still returns `one`; after the second, `both.phase.kind` is `turn`, `roundNumber` 2, `heldBack` empty, with no `next` call.
- Lines 308-341 (the three "last place with a full hand" tests): read the shop or the round from `chosen` itself (phase `shop` or `turn`, the hand as chosen, the toll counted down once, the captured `cut-in` at 3 rounds), drop the `next(chosen)` calls, and rename "then next" to "then the shop opens" or "then the round starts".

Check: the four commands.

Commit: `feat: carry on with the held-back steps after the full-hand choice`.

## State

No type changes. Uses `PauseReason` `incomingCard`, `GameState.heldBack` (`HeldBack` `prizeDraw` and `shopOrRoundStart`), `pendingCards` and `cardDetails`. New file `src/engine/resume.ts` exporting `settleIncoming` and `resumeHeldBack`.

## Tests

`timer.test.ts` (step 1), a turn timer and one countdown of each kind started at 0, `setPauseReason(…, "incomingCard", true, 4000)` then off at 9000:

- A full-hand choice pauses the turn timer: `endsAt` `null`, `remainingMs` kept; off → `endsAt` moved by 5000.
- It pauses the defense countdown, the pause after a miss and the shop timer: same for `reaction`, `afterMiss` and `shop` countdowns.
- It is not a host reason: `heldByHost` doesn't include it.

`resolveIncomingCard.test.ts` (step 2):

- The full-hand choice is refused while card details are open: a waiting card id 1, `cardDetails: { kind: "pending", id: 1 }` → same state; after `closeCardDetails` the same choice is accepted.

`resume.test.ts` (steps 3 and 4), through the real `reduce`. `./cards` is mocked with no cards, except one test that adds a fake whose `turnStart` skips everyone. States from `makeState`: ana to play, turn timer from 0 for 60 s, `streakLength` 3, ana `streak: 2` holding `double`, `x-ray` and `curse`, `prizePosition` `null` unless set. Actions use `seed: 1`.

- A waiting card pauses the turn: ana calls a correct letter at 10000 → one waiting streak card, `incomingCard` on, `turnTimer.endsAt` `null`, `remainingMs` 50000.
- The turn resumes with its time left once the choice is made: `resolveIncomingCard "new"` at 20000 → reason gone, `turnTimer.endsAt` 70000, still ana's turn.
- A card that fits pauses nothing: ana holds two cards → the card goes in her hand, no reason.
- A last-place card to a full hand holds back the round start until the choice: phase `roundEnd`, `roundNumber: 1`, ana last with a full hand; `nextRound` → still `roundEnd`, a waiting `lastPlace` card, `heldBack: [{ kind: "shopOrRoundStart" }]`, reason on; `resolveIncomingCard` → phase `turn`, `roundNumber: 2`, `heldBack: []`, reason gone, a turn timer running from `now`.
- With the shop on it holds back the shop: the same with `settings.shop: true` → after the choice, phase `shop`, the shop timer running for 15 s from `now`.
- Two waiting cards resume only after both: ana and bruno both last (tie) with full hands → after the first choice still `roundEnd` with the reason on; after the second the round starts.
- A prize earned with a waiting streak card is drawn after the choice, leaving out the hand as it is then: ana's letter completes the streak and hits the star → one `cardEarned` (streak) event, `heldBack: [{ kind: "prizeDraw", player: "ana" }]`; `resolveIncomingCard` swapping index 0 → a `cardEarned` prize event in that action, `heldBack: []`, the prize card waiting (the hand is full again), not one of the cards in ana's hand, reason still on.
- The held-back prize comes before the held-back round start: `heldBack: [prizeDraw ana, shopOrRoundStart]` at `roundEnd`, one waiting card → after the choice the prize card waits and the round hasn't started; after the next choice it starts.
- The game carries on when the player whose card waits leaves, mid-turn: ana's streak card waiting, `heldBack: [prizeDraw ana]`, reason on, her timer paused; ana leaves at 20000 → bruno's turn with `turnTimer.endsAt` 80000, reason gone, `heldBack: []`, no `cardEarned` event.
- The game carries on when the player whose card waits leaves, at round end: bruno's `lastPlace` card waiting with `shopOrRoundStart` held → bruno leaves → the next round starts.
- A leaver's held-back prize draw is cleared even while another card still waits: waiting cards for ana and carla, `heldBack: [prizeDraw ana]`; ana leaves → `heldBack: []`, reason still on.
- A held-back round start nobody can play stays held: the fake skips every turn → after the choice, still `roundEnd`, `heldBack: [{ kind: "shopOrRoundStart" }]`, reason gone.
- A game that ends with a card waiting goes to the podium, not to a new round: `gameEnd` 1 round, `roundEnd` with a waiting card and `shopOrRoundStart` held → `nextRound` → phase `podium`, no round started.
- Nothing else happens while the card waits: `callLetter`, `guessWord` and `playCard` → same state (already true; one check keeps it so after step 3).
- The same actions at the same times give the same game: the prize-after-choice sequence twice → equal states.

## Risks and questions

- **Existing tests.** The pause changes timers only when an action makes the first card wait or the last one go. Besides the `nextRound.edge.test.ts` lines named in step 4, other `callLetter*`, `guessWord*` or `nextRound*` tests that read the turn timer or `pauseReasons` after a card waits may need new expectations (now owned here). List each change in the report.
- **Import order.** `resume.ts` imports `getting/prize.ts` and `actions/nextRound.ts`, and `reduce.ts` imports `resume.ts`. `reduce` already loads every action eagerly and all uses are inside functions, so no new module loads at startup. Tests that mock `../getting` (index) don't touch `getting/prize.ts`.
- **Pause gate.** `resolveIncomingCard` is refused under `manual`, `menu` and `peek` (engine-pause-gate), so a choice made with the menu open waits for the host to resume.

## Decisions for the owner

- Chosen: after the last choice at a round end, the shop or the next round starts by itself, without pressing Próxima rodada again. Why: the host already pressed it, and the roadmap says the game carries on.
- Chosen: the full-hand choice is refused while card details are open, even on the waiting card. Why: the details band covers the screen, as for moving on after a miss; the host closes it first.
- A held-back prize after a full-hand choice nearly always opens a second choice, because the hand is full again. Why: getting-cards.md draws it after the choice, leaving out the hand as it is then. (follows scope; flagged because it asks for two choices in a row)
- When the player whose card waits leaves, the game carries on at once: the turn timer resumes, or the held-back shop or round start runs. Why: owner decision 27 discards the card with their hand, and nothing else waits. (default)
