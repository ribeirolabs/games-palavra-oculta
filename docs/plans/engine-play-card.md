# Plan: engine-play-card

## Goal

On their turn, a player can play any number of cards, one at a time, each before a letter or word guess, so also between correct letters. A played card leaves the hand at once: a card with nothing to choose acts right away, and an attack, X-Ray or Banned Letter waits for its target, position or letter. Second Chance and Banned Letter are played in the pause after a miss, and Cut In by another player before the turn's first letter. A card is refused when its own rules say no.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "On their turn, a player can play as many cards as they want, one at a time, before any letter or word guess. … There are two exceptions: Second Chance is played right after a miss, and Banned Letter at the end of the turn." Also "Reaction cards are played outside the player's turn", and "The game waits for this choice: nothing else happens" (full hand).
- [cards.md, Card list](../scope/cards.md#card-list): Cut In "before they call their first letter", Second Chance "At zero it waits for the host, who plays the card or moves on".
- [technical.md](../scope/technical.md): "Cards: each card is a definition with its type, timing, expiry, conditions and effect, so cards can be added or rebalanced without changing the turn logic."
- [Roadmap, Card list](roadmap.md#file-structure-that-keeps-tasks-apart): "A card with no file can't be played."

## Files owned

From the roadmap: `src/engine/actions/playCard.ts`. Under the "Tests and stories" rule, also `src/engine/actions/playCard.test.ts`.

Merge note: calls `play(state, play, meta)` with the shape `engine-card-play-meta` sets, so it rebases on that task before step 1 is merged. `engine-public-view` imports `canPlayCard` from here, so this task merges before it.

## Not included

- No card effects. Each `src/engine/cards/<card-id>.ts` has its own `canPlay` and `play`.
- No choosing step. `chooseTarget` (`engine-choose-target`), and `choosePosition`, `chooseLetter` and `chooseSteal` (`engine-card-choice`, wave 4) resolve the phases this action opens.
- No defenses. A defense answers an attack through `playDefense` (`engine-reaction-window`), never through `playCard`.
- No way to take a card back once played (no cancel action exists). Undo (`storage-undo`) covers a misclick.
- No `cardPlayed` event: `GameEvent` has none, and no animation asks for one.
- No pause while a waiting full-hand card is shown: that needs a new `PauseReason` (`wire-incoming-card`). This action only refuses to run while a card waits.
- No `playable` list for the screens. `engine-public-view` builds it from `canPlayCard`.

## Steps

### 1. Playing a card on your own turn

In `src/engine/actions/playCard.ts`:

- `export function canPlayCard(state: GameState, player: PlayerId, card: CardId): boolean`. True only when all of these hold:
  - No card waits for a full-hand choice (`state.pendingCards` is empty).
  - Card details are closed (`state.cardDetails === null`).
  - The player exists and holds `card` in their hand.
  - `getCard(card)` (from `src/engine/cards/index.ts`) returns a definition, and its `timing` is not `defense`.
  - The timing gate passes. In this step only `turn`: phase `turn` and `state.turn.player === player`. No check on `lettersCalled` or `guesses`: each card is played before a letter or guess, and the turn may already have had correct letters. Other timings return false until step 2.
  - The definition's `canPlay(state, player)` returns true, called on the state before the card leaves the hand.
- The default export `{ playCard } satisfies ActionHandlers`. The handler takes `{ player, card, now, seed }`, with `meta = { now, seed }`:
  - `canPlayCard` is false: return the state unchanged.
  - Remove the card from the player's hand (`hand.filter((h) => h.card !== card)`: a player never holds two copies). Add 1 to `turn.cardsPlayed`.
  - Then by the definition's `needs`, with `play = { player, card }`:
    - `nothing`: return `definition.play(removed, play, meta)`.
    - `target`: phase `{ kind: 'choosingTarget', play }`.
    - `position`: phase `{ kind: 'choosingPosition', play }`.
    - `letter`: phase `{ kind: 'choosingLetter', play }`.
    - `steal`: phase `{ kind: 'choosingSteal', play }`.
  - The choosing phases are not `turn`, so a second `playCard` is refused until the choice is made: one card at a time.

Tests mock `../cards` with `vi.mock` and `vi.hoisted`, so `getCard` returns fake definitions built in the test file (see Tests). No real card file is needed, and the cards written in parallel (`card-remove-letters`, `card-x-ray`) can't break these tests.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: play a card from the hand on your turn`.

### 2. After-miss cards and Cut In

Extend the timing gate in `canPlayCard`:

- `afterMiss`: phase `afterMiss`, `phase.player === player` and `phase.cards` includes `card`. No time check: at zero the pause waits for the host, who can still play the card.
- `outOfTurn`: phase `turn`, `player !== state.turn.player`, and `state.turn.lettersCalled === 0` ("before they call their first letter"). This is Cut In's own rule. Cards the turn player already played, or a wrong guess they kept with Second Chance, don't close it.

In the handler, an `afterMiss` card first closes the pause after the miss, so the timer work stays in one place:

- `phase` back to `{ kind: 'turn' }`, `countdown: null`, then `setPauseReason(state, 'afterMiss', false, now)` (from `src/engine/timer.ts`), which resumes the turn timer when no other reason holds it.
- Then the same `needs` branch as step 1: Second Chance (`nothing`) plays at once with `meta` and keeps the turn; Banned Letter (`letter`) opens `choosingLetter`.

`cardsPlayed` goes up only for `turn` cards: it counts the turn player's own cards.

Check: the four commands pass.

Commit: `feat: play after-miss cards and Cut In`.

## State

No type changes. Used as merged in `src/engine/types.ts`, after `engine-card-play-meta`: `ActionInput` `{ type: 'playCard'; player; card }`, `ActionMeta`, `CardDefinition` (`timing`, `needs`, `canPlay`, `play(state, play, meta, choice?)`), `CardPlay`, the `choosingTarget`, `choosingPosition`, `choosingLetter`, `choosingSteal`, `afterMiss` and `turn` phases, `TurnState.lettersCalled`, `cardsPlayed`, `GameState.pendingCards`, `cardDetails`.

New exports from `src/engine/actions/playCard.ts`: `canPlayCard` and the default `ActionHandlers` map with `playCard`.

What `engine-after-miss-window` must match: it opens the pause with phase `afterMiss { player, cards }`, the `afterMiss` reason and an `afterMiss` timer in `countdown`. This action closes exactly those three.

## Tests

In `src/engine/actions/playCard.test.ts`, each named after its rule. States come from `makeState` (`src/fixtures/index.ts`): ana, bruno and carla, ana to play. Actions carry `now`, `seed: 0`. Fake definitions (via `vi.mock('../cards')`):

- `double`, `remove-1-letter`: `turn`, `needs: 'nothing'`, `canPlay` true, `play` a `vi.fn` that adds a marker effect.
- `block`: `turn`, `target`. `x-ray`: `turn`, `position`. `card-steal`: `turn`, `steal` (only to check the phase map).
- `extra-life`: `turn`, `nothing`, `canPlay` false.
- `second-chance`: `afterMiss`, `nothing`. `banned-letter`: `afterMiss`, `letter`.
- `cut-in`: `outOfTurn`, `nothing`, `play` sets phase `cutInGuess`.
- `shield`: `defense`. `toll`: no definition (`getCard` returns `undefined`).

Step 1:

- A played card leaves the hand: ana holds `[double, block]`, plays `double` → hand `[block]`, `play` called once with `{ player: 'ana', card: 'double' }` and `{ now, seed: 0 }`, `cardsPlayed` 1.
- A card gets the action's time and seed: `playCard` at `now: 4000, seed: 9` → `play`'s third argument is `{ now: 4000, seed: 9 }`.
- A card is refused when its rules say no: ana plays `extra-life` → same state, card still in hand.
- A card with no rules file can't be played: ana plays `toll` → same state.
- A card not in the hand can't be played: ana plays `double` without holding it → same state.
- Any number of cards per turn, one at a time: ana plays `double`, then `remove-1-letter` → both accepted, `cardsPlayed` 2.
- A card can be played between correct letters: `lettersCalled: 2`, ana plays `double` → accepted.
- Only the player whose turn it is plays turn cards: bruno plays `double` on ana's turn → refused.
- An attack waits for its target: ana plays `block` → phase `choosingTarget { play: { player: 'ana', card: 'block' } }`, `block` gone, its `play` not called.
- X-Ray waits for its position: `x-ray` → phase `choosingPosition`, card gone.
- A steal choice opens its own step: `card-steal` → phase `choosingSteal`.
- One card at a time: phase `choosingTarget`, ana plays `double` → refused.
- A defense is never played as a card: ana holds a face-up `shield` → refused.
- No card outside a turn: phase `roundEnd` → refused.
- The game waits for the full-hand choice: a pending card for carla → ana's `double` refused.
- No card while card details are open: `cardDetails: { owner: 'bruno', index: 0 }` → refused.
- `canPlayCard` agrees with the action: true for ana's `double` at the start of her turn and after two letters, false for each refusal above.

Step 2:

- An after-miss card plays in the pause after a miss: phase `afterMiss { player: 'ana', cards: ['second-chance'] }`, reason `afterMiss`, an `afterMiss` countdown running, turn timer paused with 30000 left; ana plays `second-chance` at `now: 2000` → card gone, `play` called, phase `turn`, `countdown: null`, `afterMiss` reason gone, turn timer `endsAt: 32000`.
- Cards can be played again after Second Chance keeps the turn: from that result (`guesses: 1` or `lettersCalled: 1` from the miss), ana plays `double` → accepted.
- The pause after a miss waits for the host at zero: the same, with `now` past the countdown's `endsAt` → accepted.
- The pause keeps other reasons: `manual` also set → after playing, the turn timer stays paused.
- Banned Letter waits for its letter: phase `afterMiss` offering `banned-letter` → phase `choosingLetter`, window closed.
- Only the offered card: `afterMiss` offers `second-chance`, ana plays a held `banned-letter` → refused.
- Only the player who missed: bruno plays `second-chance` during ana's pause → refused.
- A turn card can't be played in the pause after a miss: ana plays `double` → refused.
- An after-miss card can't be played during the turn: phase `turn`, ana plays `second-chance` → refused.
- Cut In before the first letter: bruno plays `cut-in` on ana's turn with `lettersCalled: 0` → accepted, phase `cutInGuess`, bruno's card gone, ana's `cardsPlayed` unchanged.
- Cut In still works after the turn player played a card: `cardsPlayed: 2`, `lettersCalled: 0` → accepted.
- No Cut In after the first letter: `lettersCalled: 1` → refused.
- Cut In is played outside your own turn: ana plays `cut-in` on her turn → refused.

## Stories

None. This task has no component.

## Risks and questions

- **Timers stay out of cards.** `play` now gets `meta`, but this action still closes the after-miss pause itself, so no card has to know about pause reasons. `engine-reaction-window` keeps its timer work in its handlers the same way.
- **No cancel.** A host who picks Block by mistake must choose a target or use Undo. Adding a cancel needs a new action: a type task.
- **A waiting full-hand card and card details.** Both refusals keep the hand from changing under a modal. `resolveIncomingCard` (merged) doesn't refuse while card details are open; that's for `engine-card-details` and `wire-incoming-card` to keep in mind.

## Decisions for the owner

- A card leaves the hand as soon as it is played, even when a target, position or letter is still to be chosen, and there is no cancel. Why: the roadmap row says "then remove it from the hand", `ActionInput` has no cancel action, and Undo covers a misclick. (confirmed by product-manager)
- Playing Second Chance or Banned Letter closes the pause after the miss (phase back to `turn`, countdown cleared, turn timer resumed) before the card acts. Why: one place owns the window's timer and reason, and no later task owns the play path. (confirmed by product-manager)
- Cut In stays open until the turn player calls a letter, even after they played cards or kept a wrong guess. Why: the card says "before they call their first letter", and `TurnState.lettersCalled` is exactly that. (confirmed by product-manager)
- No card can be played while card details are open. Why: the modal's backdrop covers everything, and removing a card would make the open `index` point at a different card. (confirmed by product-manager)
