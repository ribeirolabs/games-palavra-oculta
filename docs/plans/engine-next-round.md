# Plan: engine-next-round

## Goal

At the end of a round, the host presses next. If the game's end mode is reached (the set number of rounds, or a player at the target score), the podium shows. Otherwise rare cards count down, the last-place player gets their card, and then the shop opens (with the shop on) or the next word appears. If the last-place card arrives to a full hand, the game stops there until the player chooses what to keep.

## Scope

- [rules.md, Game end](../scope/rules.md#game-end): "Rounds: the game ends after a set number of words." "Points: the game ends once a player reaches a target score. The current round is finished first." "Endless: the game continues until the host ends it." "Players who tie for first share the win."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): rare cards, "The count goes down at the end of each round", "a card given between rounds counts the next round as its first". The full-hand choice: "The game waits for this choice … This holds back the shop and the start of the next round too."
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards): last place, "at the start of each round, from the second round on".
- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): "a shopping round runs before each round, from the second one on, before the word appears … The last-place card is given out first."

## Files owned

From the roadmap: `src/engine/actions/nextRound.ts`, `src/engine/view.ts` (the `afterRound` field only), `src/engine/getting/last-place.ts` (pulling out `lastPlaceRecipients`). Under the "Tests and stories" rule, also `src/engine/actions/nextRound.test.ts`, `src/engine/view.test.ts` and `src/engine/getting/last-place.test.ts`.

Merge note: merges after `engine-choice-types`, which adds the held-back marker (`GameState.heldBack?: HeldBack[]`, with `{ kind: "shopOrRoundStart" }` for the rest of the next-round sequence) and the `PublicView.afterRound` type. It owns `view.ts` before this task, so the two never run together.

## Not included

- No resuming after the choice: `engine-resume-after-choice` (wave 5) calls `continueNextRound` from here once the last choice is made. Until it merges, pressing next again carries on (step 3).
- No card rules: `countDownRareCards` (`src/engine/expiry.ts`), `lastPlaceCard` (`src/engine/getting/last-place.ts`), `openShop` (`src/engine/getting/shop.ts`), `startRound` (`src/engine/actions/startRound.ts`) and `toPodium` (`src/engine/winners.ts`) are merged.
- No early end: `endGame` (merged).
- No pause for a waiting card: `engine-resume-after-choice` adds the `incomingCard` entry in `timer.ts`.
- No screen: `screen-single` and `wire-round-end-split`.

## Steps

### 1. Ending the game by its mode

In `src/engine/actions/nextRound.ts`, default export `{ nextRound } satisfies ActionHandlers`. The handler takes `{ now, seed }`, `meta = { now, seed }`:

- Refused (return the state given) when `phase.kind !== "roundEnd"`, or card details are open (`cardDetails !== null`).
- An exported `gameIsOver(state)` (step 4's view reads it), reading `settings.gameEnd`:
  - `rounds`: `roundNumber >= gameEnd.rounds` (`roundNumber` is the round just played).
  - `points`: some player's `score >= gameEnd.target`. Checked only here, at a round end, so the current round is always finished first.
  - `endless`: never.
- When it is over: `toPodium(state)`, which also drops any card still waiting, as an early end does.
- Otherwise refused in this step.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: end the game by its mode after a round`.

### 2. Between rounds

- Refused when a card already waits for a full-hand choice (`pendingCards.length > 0`): it came during the round, and the player chooses before anything else happens. The game-end check runs first.
- Otherwise, in this order:
  1. `countDownRareCards(state)`, once, before any card is given, so a card given now keeps all 3 rounds.
  2. `lastPlaceCard(state, meta)` (imported from `getting/last-place.ts` directly, not through `beforeRound`; see Risks).
  3. `export function continueNextRound(state, meta)`: with `settings.shop`, `openShop(state, meta)`, and if that opened the shop (`phase.kind === "shop"`) return it. Otherwise `startRound(state, meta)`.
- If `startRound` refuses (nobody can play), return the state given, so nothing is counted down twice on the next press.
- The last-place `cardEarned` events stay in the result.

Check: the four commands.

Commit: `feat: run the steps between rounds`.

### 3. Holding back for a full-hand choice

- After step 2.2, when `pendingCards` is not empty (the last-place card went to a full hand), stop: return the state with `{ kind: "shopOrRoundStart" }` appended to `heldBack` (`state.heldBack ?? []`). The phase stays `roundEnd`, and neither the shop nor the round starts.
- `continueNextRound` first removes only the `shopOrRoundStart` entry from `heldBack`, keeping any other entry (a `prizeDraw` belongs to `engine-resume-after-choice`), so `engine-resume-after-choice` can call it as it is.
- `nextRound` checks for that entry only (`heldBack.some((h) => h.kind === "shopOrRoundStart")`): with it, refused while a card waits, and once nothing waits it calls `continueNextRound` only, so the count-down and the last-place card never run twice. Any other entry doesn't count as held back.

Check: the four commands.

Commit: `feat: hold the next round back for a full-hand choice`.

### 4. The round-end info for the TV

- `src/engine/getting/last-place.ts`: pull the choice of who gets the card out of `lastPlaceCard` into `export function lastPlaceRecipients(state: GameState): PlayerId[]` (the round check, the eligible players, the lowest score, nobody when every score is equal). `lastPlaceCard` calls it; its behavior doesn't change.
- `src/engine/view.ts`, the `afterRound` field only: in phase `roundEnd`, `{ podium: gameIsOver(state), lastPlace: gameIsOver(state) ? [] : lastPlaceRecipients(state) }`; `null` in any other phase. The round-end screen can then say who gets the last-place card and whether the podium comes next without running rules.

Check: the four commands.

Commit: `feat: show who gets the last-place card at round end`.

## State

No type changes here. Reads and writes the `shopOrRoundStart` entry of `heldBack`, and fills `PublicView.afterRound`, both typed by `engine-choice-types`. Used as they are: the `nextRound` member of `ActionInput`, `Settings.gameEnd` (`GameEndMode`), `roundNumber`, `pendingCards`, `cardDetails`, the `roundEnd`, `shop` and `podium` phases.

New exports from `src/engine/actions/nextRound.ts`: `continueNextRound(state: GameState, meta: ActionMeta): GameState` (for `engine-resume-after-choice`), `gameIsOver(state: GameState): boolean` (for the view) and the default handler map. From `src/engine/getting/last-place.ts`: `lastPlaceRecipients(state: GameState): PlayerId[]`.

## Tests

In `src/engine/actions/nextRound.test.ts`, through the real `reduce`. States from `makeState` with phase `roundEnd { end: { kind: "completed" } }`, the round still in the state, `roundNumber: 1`, meta `{ now: 1000, seed: 1 }`. `../getting/last-place` and `../getting/shop` are mocked with `vi.fn` wrappers around the real functions (`importOriginal`), so a test can replace one call or read the call order and arguments.

Step 1:

- The game ends after the set number of rounds: `rounds: 5`, `roundNumber: 5` → phase `podium`, one `podium` event.
- Before the last round the game goes on: `roundNumber: 4` → not the podium.
- The game ends once a player reaches the target: `points: 30`, bruno 31 → podium with bruno.
- Reaching the target exactly is enough: bruno 30 → podium.
- The current round is finished first: bruno 31 in phase `turn` → `nextRound` is refused; the round goes on.
- An endless game never ends by itself: `endless`, `roundNumber: 99` → not the podium.
- Players who tie for first share the win: `points: 30`, ana and carla 32 → `winners: ["ana", "carla"]`.
- The game end drops a waiting card: last round, one `pendingCards` entry → podium, `pendingCards` empty.
- No next round outside a round end: phase `turn`, `shop` → same object.
- No next round while card details are open → same object.

Step 2:

- The next round starts with the shop off: `roundNumber: 1` → phase `turn`, `roundNumber` 2, a new word.
- Rare cards count down once at the round end: ana holds a rare card with 2 rounds left → 1 in the new round; one with 1 left → gone.
- The rare cards count down before last place gets a card: the state passed to `lastPlaceCard` already shows the lower count.
- A rare card from last place keeps all 3 rounds: `lastPlaceCard` replaced once by one that gives ana `toll` through `giveCard` → `roundsLeft` 3 in the new round.
- The last-place card shows: its `cardEarned` event is in the result next to the round start.
- With the shop on, the shop comes after the last-place card: shop on → `lastPlaceCard` called before `openShop`, `openShop` receives `lastPlaceCard`'s result, phase `shop`, `roundNumber` still 1.
- A card bought in the shop keeps all 3 rounds: from that shop phase, `giveCard` ana `toll`, then three `shopSkip` → phase `turn`, `toll` has `roundsLeft` 3.
- A card already waiting holds the next round: one `pendingCards` entry, game not over → same object, `lastPlaceCard` not called.

Step 3:

- A last-place card to a full hand stops before the shop: ana with 3 cards is last, shop on → phase still `roundEnd`, ana's card in `pendingCards`, the held-back marker set, `openShop` not called.
- The same holds back the round start with the shop off → phase `roundEnd`, `roundNumber` 1.
- Pressing next while the card waits is refused → same object.
- After the choice, next carries on without counting down again: marker set, `pendingCards` empty, ana's rare card at 2 → round starts, still 2, `lastPlaceCard` not called, marker cleared.
- `continueNextRound` carries on the same way: called directly on that state → phase `turn` (shop off) or `shop` (shop on), marker cleared.
- A stray prize entry is not a held-back round: `heldBack: [{ kind: "prizeDraw", player: "ana" }]`, no pending card → `nextRound` runs the whole sequence (rare cards counted down, `lastPlaceCard` called), and the `prizeDraw` entry is still there.
- Carrying on removes only its own entry: `heldBack: [{ kind: "prizeDraw", player: "ana" }, { kind: "shopOrRoundStart" }]`, `continueNextRound` → `heldBack` is `[{ kind: "prizeDraw", player: "ana" }]`.

Step 4:

- Picking the last-place players is unchanged: the existing `last-place.test.ts` cases pass, and `lastPlaceRecipients` gives the tied players, `[]` before round 2, `[]` when every score is equal and leaves out a player who just joined.
- The round end names who gets the last-place card: phase `roundEnd`, `roundNumber: 1`, bruno lowest → `publicView(state).afterRound` is `{ podium: false, lastPlace: ["bruno"] }`.
- The round end says the podium comes next: `rounds: 5`, `roundNumber: 5` → `{ podium: true, lastPlace: [] }`.
- No round-end info outside a round end: phase `turn` → `afterRound: null`.

## Risks and questions

- **`beforeRound` is now unused.** `getting/index.ts` runs the last-place card and the shop in one call, so it can't stop between them. This task imports `lastPlaceCard` and `openShop` directly, and `beforeRound` stays exported but unused. A later clean-up that owns `getting/index.ts` removes it.
- **Plan size.** Four steps, at the roadmap's limit. Step 4 is independent of steps 1 to 3 apart from `gameIsOver`.
- **Pressing next twice.** Without step 3's own check, a host pressing next after the choice (before `engine-resume-after-choice` merges) would count rare cards down twice. Step 3 covers it, and the roadmap's held-back risk lists the same case.
- **Real draws in tests.** The step-2 and step-3 tests that need a fixed card replace `lastPlaceCard` once; the others use the real draw with a fixed seed and only check where the card went.

## Decisions for the owner

- A card already waiting at the round end (from the last letter or guess) must be chosen before the next round goes on; pressing next is refused until then. If the game ends by its mode at that round end, the podium shows and the waiting card is dropped, as when the host ends the game early. Why: cards.md says nothing else happens while the choice waits, and a card for a finished game has no use.
- Next round is refused while card details are open. Why: counting rare cards down could remove the card being shown; the host closes the details first, as for playing a card.
- Pressing next again after a held-back choice carries on with only the remaining steps (shop or round start). Why: the game never stalls before `engine-resume-after-choice` merges, and nothing is counted twice.
