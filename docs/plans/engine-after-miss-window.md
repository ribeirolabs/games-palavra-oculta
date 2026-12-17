# Plan: engine-after-miss-window

## Goal

After a wrong letter or a wrong word guess, a player holding Second Chance or Banned Letter gets a 5 second pause to choose. The turn timer stops, both cards are offered in the same pause, and playing one closes it. At zero nothing happens by itself: the host plays the card or moves on, and moving on passes the turn. A player with no such card, or whose miss put them out, gets no pause.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Second Chance is played right after a miss, and Banned Letter at the end of the turn."
- [cards.md, Card list](../scope/cards.md#card-list): Second Chance, "after a miss, the game pauses for 5 seconds so the player can choose. At zero it waits for the host, who plays the card or moves on." "It can't be played after a miss that puts the player out of the round." Banned Letter, "offered in the same 5 second pause after a miss as Second Chance. A player holding both chooses one … It can't be played after a miss that puts the player out."
- [rules.md, Turns](../scope/rules.md#turns): the pause after a miss stops for the host's pause, the menu and the peek.

## Files owned

From the roadmap: `src/engine/afterMiss.ts`, `src/engine/actions/declineAfterMiss.ts`. Under the "Tests and stories" rule, also `src/engine/afterMiss.test.ts` (replaces the placeholder test) and `src/engine/actions/declineAfterMiss.test.ts`.

Merges after `engine-pause-gate` (its decline test runs through the gate) and `engine-choice-types` (the `missed` field).

## Not included

- No call site: `engine-call-letter` and `engine-guess-word` call `offerAfterMiss` after counting a miss.
- No card effects: `card-second-chance` and `card-banned-letter` write `canPlay` and `play`.
- No playing the card: `playCard` (merged) already accepts an after-miss card in this phase and closes the pause (phase `turn`, `countdown: null`, `afterMiss` reason off).
- No pause gate: `engine-pause-gate` refuses `declineAfterMiss` under `manual`, `menu` and `peek`.
- No screen: `ui-after-miss-prompt`, `single-fallbacks`, `wire-after-miss`.

## Steps

### 1. Opening the pause

In `src/engine/afterMiss.ts`, replace the placeholder body and keep `OfferAfterMiss`:

- `offerAfterMiss(state, player, meta)` returns `null` when the player isn't found or is `out`.
- `cards` = the player's hand cards whose definition (`getCard` from `src/engine/cards/index.ts`) has `timing: "afterMiss"` and whose `canPlay(state, player)` is true, in hand order. `null` when there are none.
- Otherwise:
  - `phase = { kind: "afterMiss", player, cards, missed }`, where `missed` is the `letter` of the `letterMissed` event for `player` in `state.events` (the caller adds it before calling), or left out after a wrong guess, which has no such event.
  - `setPauseReason(state, "afterMiss", true, meta.now)` (`src/engine/timer.ts`), which stops the turn timer.
  - `startTimer(state, "countdown", { kind: "afterMiss", owner: player, durationMs: config.afterMissSeconds * 1000 }, meta.now)` with no `onExpire`, so at zero it waits for the host.
- Update the doc comment: no longer a placeholder.

`src/engine/afterMiss.test.ts`: the offer tests below, replacing "offers nothing yet".

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: pause after a miss for an after-miss card`.

### 2. Moving on

In `src/engine/actions/declineAfterMiss.ts`, default export `{ declineAfterMiss } satisfies ActionHandlers`. The handler takes `{ now }`:

- Refused when `phase.kind !== "afterMiss"` or card details are open (`cardDetails !== null`), the same as `letAttackThrough`.
- Otherwise close the pause the way `playCard` does: `phase: { kind: "turn" }`, `countdown: null`, then `setPauseReason(…, "afterMiss", false, now)`. Then `passTheTurn(closed, now)` (`src/engine/turn.ts`), which resets the streak and starts the next player's timer.
- The cards stay in the hand.

`src/engine/actions/declineAfterMiss.test.ts`: the decline tests below, plus the two that go through `playCard` and `timerExpired`.

Check: the four commands.

Commit: `feat: decline the after-miss card`.

## State

No type changes here. Fills the `afterMiss` phase's optional `missed` letter, which `engine-choice-types` (a dependency) adds, so the prompt can say which letter missed after later actions clear the events. Used as they are: the `afterMiss` phase (`player`, `cards`), the `letterMissed` event, `PauseReason` `afterMiss`, `TimerKind` `afterMiss`, `config.afterMissSeconds`, `CardTiming` `afterMiss`, the `declineAfterMiss` member of `ActionInput`, `OfferAfterMiss`. This is exactly what `playCard` closes (engine-play-card plan, State).

## Tests

States from `makeState`: ana's turn with a running turn timer (`now: 0`, 60 s). `meta = { now: 10000, seed: 1 }`. `./cards` (or `../cards`) is mocked with fake definitions: `second-chance` and `banned-letter` with `timing: "afterMiss"`, `needs` `nothing` and `letter`, `canPlay` from a per-test flag; `double` with `timing: "turn"`.

`afterMiss.test.ts`:

- No pause without an after-miss card: ana holds `double` → `null`.
- No pause after a miss that puts the player out: ana `out`, holding `second-chance` → `null`.
- The pause opens with the card: ana holds `second-chance` → phase `afterMiss { player: "ana", cards: ["second-chance"] }`, reason `afterMiss` set.
- The pause names the missed letter: `events` holds `letterMissed { player: "ana", letter: "Z" }` → `missed: "Z"`.
- After a wrong guess there is no letter: no `letterMissed` event → no `missed` field.
- Another player's miss isn't taken: `events` holds a `letterMissed` for bruno only → no `missed` field.
- The pause lasts 5 seconds and waits at zero: `countdown` kind `afterMiss`, owner ana, `durationMs: 5000`, `endsAt: 15000`, no `onExpire`.
- The turn timer stops during the pause: turn timer `endsAt: null`, `remainingMs: 50000`.
- Second Chance and Banned Letter are offered in one pause: both held, `banned-letter` first in the hand → `cards: ["banned-letter", "second-chance"]`.
- A card its own rule refuses isn't offered: `banned-letter` `canPlay` false → `cards: ["second-chance"]`; with only `banned-letter` → `null`.
- A host pause holds the countdown too: `pauseReasons: ["manual"]` → `countdown.endsAt` `null`, `remainingMs: 5000`.

`declineAfterMiss.test.ts` (through the real `reduce`, starting from `offerAfterMiss`'s result):

- Declining passes the turn: → bruno's turn, phase `turn`, ana's streak 0.
- Declining closes the pause: `countdown` `null`, `afterMiss` reason gone, bruno's turn timer running from `now`.
- Declining keeps the card: `second-chance` still in ana's hand.
- The host can move on after zero: `now` past the countdown's `endsAt` → accepted.
- Declining waits for the host's pause to end: `manual` set → `declineAfterMiss` returns the same object (the gate in `reduce`, `engine-pause-gate`); after `setPause { reason: "manual", paused: false }`, the same decline is accepted and bruno's turn starts.
- Nothing happens on its own at zero: `timerExpired` with the countdown's id after `endsAt` → same object.
- Playing one card closes the pause for both: `playCard` `second-chance` for ana → phase `turn`, `countdown` `null`, reason gone, `banned-letter` still in her hand, still ana's turn.
- Declining is refused outside the pause: phase `turn` → same object.
- Declining is refused while card details are open: `cardDetails: { owner: "ana", index: 0 }` → same object.

## Risks and questions

- **Two ways to close.** `playCard` and `declineAfterMiss` close the pause with the same three changes. If one changes, the other must too; the tests on both sides check the same fields.
- **Banned Letter's `canPlay`.** It needs a letter nobody has called. The offer asks `canPlay` at the moment of the miss, so card-banned-letter must answer from that state (the missed letter is already in `called`).
- **The out check.** The callers always call `offerAfterMiss`; the out rule lives only here, so a card's `canPlay` doesn't need to repeat it.

## Decisions for the owner

- Moving on is refused while card details are open, as letting an attack through already is. Why: the details band covers the screen, and the host closes it first.
- A card is offered only when its own rule allows it at the moment of the miss (for example, Banned Letter needs a letter nobody has called). Why: offering a card that would then be refused would leave the pause with nothing to do but move on.
