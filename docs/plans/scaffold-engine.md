# Plan: scaffold-engine

## Goal

Nobody playing will notice anything. Later engine tasks get one `reduce` that finds their action handlers and cards on its own, fixed entry points for getting cards and for the after-miss check, and sample states for tests and stories. Each later task then adds a file or replaces a placeholder, and no two tasks edit the same file.

## Scope

- [technical.md](../scope/technical.md): game engine ("pure functions that take the current state and return the next one") and cards ("each card is a definition ... The rules for getting cards live in one module with two versions, earning and shop, and the lobby option picks which one runs").
- [Roadmap](roadmap.md#file-structure-that-keeps-tasks-apart): rows "Action handlers", "Engine entry point", "Card list", "Getting cards", "After-miss check", "Sample data".
- [getting-cards.md](../scope/getting-cards.md): only for which getting rule runs in which mode (streak cards are off with the shop on; prize and last place run in both).

## Files owned

From the roadmap: `src/engine/reduce.ts`, `src/engine/cards/index.ts`, `src/engine/getting/index.ts`, `src/engine/getting/{starting-hand,streak,prize,last-place,shop}.ts`, `src/engine/afterMiss.ts`, `src/fixtures/index.ts`.

Under the "Tests and stories" rule, also: `src/engine/reduce.test.ts`, `src/engine/cards/index.test.ts`, `src/engine/getting/index.test.ts`, `src/engine/getting/{starting-hand,streak,prize,last-place,shop}.test.ts`, `src/engine/afterMiss.test.ts`. Each placeholder's test goes to the task that replaces the placeholder.

## Not included

- No action handler, card or getting rule. Every placeholder returns the state it gets (or `null` for the after-miss check).
- No shared helper for adding events or ids (`nextId`). Each task writes its own until a type-change or helper task adds one.
- No default lobby settings. The sample settings in `src/fixtures/index.ts` are for tests and stories only; `engine-lobby` owns the defaults.
- No handling of `undo` beyond returning the state: `storage-undo` catches it in `useGame`.

## Steps

### 1. Sample states and `reduce`

**`src/fixtures/index.ts`** (types and `config` only, no React, so engine tests can import it):

- `sampleSettings: Settings`: `config` values where they exist (`streakLength.default`, `shopPrices`, `hiddenLimit`), the scope's stated defaults (`maxWrongLetters: null`, `hints: true`, `shop: false`), and `maxWrongGuesses: 2` (the scope's example). `gameEnd: { kind: 'rounds', rounds: 5 }`, `turnSeconds: 60` and `screenMode: 'single'` are sample values, with a comment saying they are not the lobby defaults.
- `makePlayer(id: PlayerId, overrides?: Partial<Player>): Player`: name = id, everything else 0, empty, `false`, `status: 'playing'`, `joinedRound: 0` (a player added in the lobby, as `engine-lobby` sets it).
- `makeRound(overrides?: Partial<RoundState>): RoundState`: word "pão de queijo", category `'food'` (scaffold-app's sample category key), nothing revealed, called, removed or banned, no prize, `startingPlayer: 'ana'`.
- `makeState(overrides?: Partial<GameState>): GameState`: a game mid-turn: phase `turn`, players `ana`, `bruno`, `carla`, `makeRound()`, `roundNumber: 1`, `turn` for `ana` with zero counts, no effects, pending cards, details, timers, pause reasons or events, `lastAction: null`, `nextId: 1`. A lobby state is `makeState({ phase: { kind: 'lobby' }, round: null, turn: null, roundNumber: 0 })`.

Later tasks add `src/fixtures/<task-id>.ts` built from these. No registry: callers import the file they need.

**`src/engine/reduce.ts`**:

- `export function mergeHandlers(modules: Record<string, { default: ActionHandlers }>): ActionHandlers`: merges the maps and throws when two files handle the same action type, naming both files. Two parallel tasks claiming one action is a bug that would otherwise be silent.
- `export function reduceWith(handlers: ActionHandlers, state: GameState, action: Action): GameState`:
  1. `undo` returns `state`, even if a map has an `undo` handler.
  2. No handler for `action.type` returns `state`.
  3. The handler gets `{ ...state, events: [] }`, so it only adds this action's events (`GameState.events` is "events of the last action").
  4. If the handler returns that same object, the action was refused: return the original `state`, with its `lastAction` and events untouched. This is the roadmap's convention for every action task: **refuse by returning the state you were given**, so only an accepted action sets `lastAction`.
  5. Otherwise return `{ ...next, lastAction: action }`. An `Action` is an `ActionInput`, so `now` and `seed` ride along; nothing reads them, and `engine-public-view` exposes only the type.
  - Looking up a handler by `action.type` needs one cast, since TypeScript can't link the key to the `Extract`. The cast stays inside `reduceWith`.
- `export function reduce(state: GameState, action: Action): GameState`: `reduceWith(handlers(), state, action)`.
  - The map comes from `import.meta.glob(['./actions/*.ts', '!./actions/*.test.ts'], { eager: true })`, kept as module namespaces and merged **lazily on the first call** (cached). `A/timerExpired.ts` will import `reduce` to run a timer's `onExpire`, which is an import cycle. A namespace read later is safe in a cycle; reading `default` while the modules are still loading (what `import: 'default'` does) would throw.
  - `reduce` is a function declaration, so a handler may import and call it.

Check: `pnpm typecheck && pnpm lint && pnpm test:run`.

### 2. Card list and after-miss check

**`src/engine/cards/index.ts`**:

- `export function collectCards(modules: Record<string, { default: CardDefinition }>): Partial<Record<CardId, CardDefinition>>`: keyed by `id`, throws on a duplicate id, naming both files.
- `export function getCard(id: CardId): CardDefinition | undefined` and `export function allCards(): CardDefinition[]`. Both read a map built lazily from `import.meta.glob(['./*.ts', '!./index.ts', '!./*.test.ts'], { eager: true })`, for the same cycle reason as `reduce` (for example a card importing `E/turn.ts`, which reads the card list). A card with no file is `undefined` here, so it can't be played.

**`src/engine/afterMiss.ts`**:

- `export type OfferAfterMiss = (state: GameState, player: PlayerId, meta: ActionMeta) => GameState | null`.
- `export const offerAfterMiss: OfferAfterMiss = () => null`, documented as: called by letters and guesses after a miss has been counted and before the turn passes. It returns the state in the `afterMiss` phase when the player can use an after-miss card, or `null`, and then the caller passes the turn: `offerAfterMiss(next, player, action) ?? passTheTurn(...)`. `engine-after-miss-window` replaces the body and keeps the type.
- Declared as a typed `const` so the placeholder needs no unused parameters (ESLint's `no-unused-vars` flags them even with a `_` prefix here).

Check: `pnpm typecheck && pnpm lint && pnpm test:run`.

### 3. Getting cards

**`src/engine/getting/index.ts`** holds the two signatures and the three entry points other tasks call:

- `export type GiveCards = (state: GameState, meta: ActionMeta) => GameState`
- `export type GiveCardsOnReveal = (state: GameState, reveal: Reveal, meta: ActionMeta) => GameState`
- `dealStartingHands: GiveCards` (re-exports `startingHand`). Called by `engine-create-game` and `engine-play-again`. Runs in both modes; `starting-hand.ts` reads `settings.shop` for 1 or 2 cards.
- `afterReveal: GiveCardsOnReveal`: `streakCard` (only with the shop off), then `prizeCard`. Called by `engine-call-letter`, `engine-guess-word` and `card-x-ray` after they update the player's `streak`; `streak.ts` only reads it. With both, the player gets both cards, as getting-cards.md says. Streak first is a placeholder order, pending G34. Guess reveals go to `prize.ts` too: a correct guess revealing the star earns the prize card (getting-cards.md excludes only X-Ray).
- `beforeRound: GiveCards`: `lastPlaceCard`, then `openShop` only with the shop on. Called by `engine-next-round`, which starts the round unless the result is in the `shop` phase. `last-place.ts` and `shop.ts` check their own "from round 2".

**The five placeholders**, each a typed `const` that returns `state`, importing its type with `import type` from `./index`:

| File               | Export          | Type                | Replaced by           |
| ------------------ | --------------- | ------------------- | --------------------- |
| `starting-hand.ts` | `startingHand`  | `GiveCards`         | getting-starting-hand |
| `streak.ts`        | `streakCard`    | `GiveCardsOnReveal` | getting-streak        |
| `prize.ts`         | `prizeCard`     | `GiveCardsOnReveal` | getting-prize         |
| `last-place.ts`    | `lastPlaceCard` | `GiveCards`         | getting-last-place    |
| `shop.ts`          | `openShop`      | `GiveCards`         | shop-round            |

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No change to `src/engine/types.ts`. New exported signatures, outside `types.ts` because they are module contracts, not state shapes:

- `reduce(state, action)`, `reduceWith(handlers, state, action)`, `mergeHandlers(modules)` in `E/reduce.ts`.
- `getCard(id)`, `allCards()`, `collectCards(modules)` in `K/index.ts`.
- `OfferAfterMiss`, `offerAfterMiss` in `E/afterMiss.ts`.
- `GiveCards`, `GiveCardsOnReveal`, `dealStartingHands`, `afterReveal`, `beforeRound` in `G/index.ts`, and the five placeholder exports above.

## Tests

Fake handlers and modules come from the test itself, so no test depends on which real files exist (other tasks will add them).

**`reduce.test.ts`**

- `undo` returns the state unchanged: `makeState()` with a map that has an `undo` handler → the same object (`toBe`), handler not called.
- An action with no handler returns the state unchanged: `reduceWith({}, makeState(), callLetter A)` → the same object.
- A handled action sets `lastAction`: a `passTurn` handler that sets `roundNumber: 2` → `roundNumber` 2 and `lastAction.type` `'passTurn'`.
- A refused action changes nothing: a handler that returns the state it got → the original object, `lastAction` still `null`.
- Events of the previous action are cleared: a state with one event and a handler that changes `roundNumber` → `events` is `[]`.
- A handler's own events are kept: a handler that adds one event → exactly that event.
- `mergeHandlers` merges two files' maps, and throws naming both files when both handle `passTurn`.
- The real `reduce` returns the state unchanged for `undo` (checks the glob wiring without depending on any action file).

**`cards/index.test.ts`**

- `collectCards` keys two fake cards by id, and throws naming both files when two share an id.

**`afterMiss.test.ts`** (goes to engine-after-miss-window)

- The after-miss check offers nothing yet: `offerAfterMiss(makeState(), 'ana', meta)` is `null`.

**`getting/index.test.ts`** (`vi.mock` replaces the five placeholders with spies that tag the state, so these tests still hold after the real rules merge)

- Starting hands go to `startingHand`, with the shop off and on.
- With the shop off, a reveal runs both `streakCard` and `prizeCard`, with the same reveal. The order is not asserted (pending G34).
- With the shop on, a reveal runs only `prizeCard`.
- Before a round with the shop off, only `lastPlaceCard` runs.
- Before a round with the shop on, `lastPlaceCard` runs, then `openShop` on its result.

**`getting/<placeholder>.test.ts`** (one each, going to the task that replaces the file)

- Getting gives no card yet: from `makeState()` with each player holding one card, the placeholder returns the same object, and `pendingCards` stays empty.

## Risks and questions

- **Two conventions every action task must follow:** refuse an action by returning the state you were given (the roadmap's Engine entry point row), and add events to `state.events` without clearing them (`reduce` already did). Plan reviewers of later action tasks should check both.
- **Signatures outside `types.ts`.** `GiveCards`, `GiveCardsOnReveal` and `OfferAfterMiss` live next to the code that calls them. Replacing tasks keep the type annotation, which makes TypeScript hold them to the contract. If the owner wants them in `types.ts`, that's a small type-change task.
- **Import cycles.** `reduce` and the card list build their maps lazily to survive cycles such as `A/timerExpired.ts → reduce.ts → actions/*`. A card or action file must still not read the card list or call `reduce` at module load time.
- **Order of the two reveal cards (G34).** With a full hand, the order decides which card the player sees first. Streak first is a placeholder until the owner answers, and no test pins it.
