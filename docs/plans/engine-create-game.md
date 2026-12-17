# Plan: engine-create-game

## Goal

When the host presses start in the lobby, the game begins: everyone at 0 points, in the lobby's order, with their starting cards dealt, and the first word on screen, all in one step the host can undo back to the lobby.

## Scope

- [screens.md, Screens](../scope/screens.md#screens): Lobby, "add 2 to 8 players", names not blank and not shared; Lobby layout, players "in turn order".
- [getting-cards.md, Starting hand](../scope/getting-cards.md#starting-hand): "Every player draws two random cards at the start of the game … With the card shop on, they draw one card instead of two." Dealt by `getting-starting-hand` through `dealStartingHands`.
- [rules.md](../scope/rules.md): scores start at 0; [Streaks](../scope/rules.md#streaks): the first round's starting player.
- [Roadmap, File structure](roadmap.md#file-structure-that-keeps-tasks-apart): getting is called through `src/engine/getting/index.ts`.

## Files owned

From the roadmap: `src/engine/actions/createGame.ts`. Under the "Tests and stories" rule, also `src/engine/actions/createGame.test.ts`.

Merge note: `usedWords` comes from `engine-card-play-meta`; rebase on it before merging.

## Not included

- No card drawing. `dealStartingHands` is a placeholder that gives nothing until `getting-starting-hand` merges; this task only calls it.
- No word, star or first turn. The round starts through the `startRound` action (`engine-start-round`).
- No shuffling. The turn order is the order the host set in the lobby.
- No play again or back to lobby: `engine-play-again` reuses `buildGame` from here.
- No screen: `screen-lobby` dispatches `createGame`.

## Steps

One commit per step.

### 1. Building the game

In `src/engine/actions/createGame.ts`:

- `export function buildGame(state: GameState, meta: ActionMeta): GameState`. It doesn't check the phase, so `engine-play-again` can call it from the podium. It returns:
  - `players`: the same players in the same order, each with `name` trimmed and `score: 0`, `hand: []`, `status: 'playing'`, `joinedRound: 0`, `streak: 0`, `streakFrozen: false`, `roundPoints: 0`, `wrongGuesses: 0`, `wrongLetters: 0`, `out: false`. Ids are kept.
  - `settings` unchanged. `phase: { kind: 'lobby' }`: the game is ready but no round has started, which is the one phase the `startRound` action accepts for a new game.
  - `round: null` (so the first round starts with the first player), `roundNumber: 0`, `usedWords: []` (a new game may use any word again), `turn: null`, `effects: []`, `pendingCards: []`, `cardDetails: null`, `turnTimer: null`, `countdown: null`, `pauseReasons: []`. `nextId` is kept, so ids keep increasing.
  - Then `dealStartingHands(game, meta)` from `../getting`.

Tests for `buildGame`. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. The action

- Default export `{ createGame } satisfies ActionHandlers`. The handler:
  - Returns the state unchanged unless `canStartGame(state)` (from `./lobby`): the lobby phase, 2 to 8 players, no blank or shared names.
  - Otherwise `reduce(buildGame(state, action), { type: 'startRound', now, seed })`, importing `reduce` from `../reduce` as `timerExpired` does. One action builds the game and starts round 1, so there is no in-between state on the TV and one undo goes back to the lobby.
- The seed is shared with the deal and the round start. Each draws from its own `createRng(seed, stream)`, so they don't repeat each other.
- Events: `reduce` clears `events` before `startRound` runs, so the starting-hand `cardEarned` events are dropped and only the round start's events remain (see Decisions). If `startRound` isn't merged yet, `reduce` returns the built game, still in the lobby with its cards dealt.

Tests for the action. Check: the four commands.

## State

No type changes here. Uses `GameState.usedWords` from `engine-card-play-meta`, and as they are: `GameState`, `Player`, `ActionMeta`, the `createGame` and `startRound` members of `ActionInput`, `canStartGame` from `actions/lobby.ts`, `dealStartingHands` from `getting/index.ts`, `reduce` from `reduce.ts`.

New exports from `src/engine/actions/createGame.ts`: `buildGame` and the default handler map.

## Tests

In `src/engine/actions/createGame.test.ts`. The lobby comes from `newLobby()` with players from `makePlayer`. `../reduce` is mocked with `vi.fn` returning its input, and `../getting` with a `dealStartingHands` `vi.fn` that marks the state (for example adds one card to each hand), so the tests don't change when the real deal or round start merges. Actions carry `now: 1000, seed: 3`.

`buildGame`:

- The game keeps the lobby settings: shop on, 5 rounds, 30 s → the same `settings` object.
- The turn order is the lobby order: carla, ana, bruno → the same order.
- Everyone starts at 0 with no cards: players carrying score 7, a hand, streak 2 and frozen, `roundPoints` 3, `wrongGuesses` 1, `out: true` → all reset, before the deal.
- Names lose surrounding spaces: "Ana " → "Ana".
- A player who joined mid-game starts a new game as an original: `joinedRound` 3 → 0.
- No round yet: `round`, `turn`, both timers and `cardDetails` are `null`, `roundNumber` 0, no effects, waiting cards or pause reasons.
- A new game has used no word: `usedWords: ['pão de queijo']` (as after a finished game) → `[]`.
- Ids keep increasing: `nextId` 9 → the deal receives a state with `nextId` 9.
- Starting hands come through getting: `dealStartingHands` called once with the reset game and `{ now: 1000, seed: 3 }`, and its result is what `buildGame` returns.
- Starting hands work with the shop on: shop on → `dealStartingHands` still called once (it deals one card; `getting-starting-hand` tests that).

`createGame`:

- The round starts in the same action: `reduce` called once with the dealt game and `{ type: 'startRound', now: 1000, seed: 3 }`, and its result is returned.
- A lobby with fewer than 2 players is refused: 0 and 1 players → the same object, neither mock called.
- A lobby with a blank or shared name is refused: "Ana" and "ana " → the same object.
- A game can't be created twice: phase `turn` → the same object.
- A game can be created with 8 players: 8 → accepted.

## Risks and questions

- **Import cycle.** `reduce.ts` loads `actions/*.ts`, and this file imports `reduce`. It works the same way as `timerExpired`: `reduce` builds its map lazily and is only called inside the handler. The test mocks `../reduce`.
- **The lobby phase as "ready".** Between the deal and the round start the game is in the `lobby` phase. Inside one action nobody sees it, but if `startRound` refuses (it isn't merged, or its guard changes) the host stays in the lobby with cards dealt. Pressing start again builds a fresh game, so nothing breaks.
- **`buildGame` for play again.** `engine-play-again` calls it from the podium. It resets `round` to `null`, so the new game's first round starts with the first player again.

## Decisions for the owner

- Creating the game also starts round 1 in the same action, so one undo returns to the lobby. Why: screens.md has no screen between the lobby and the first word, and two actions would show an in-between state on the TV and need two undos. (confirmed by product-manager)
- The starting hands don't animate when the game starts. Why: up to 16 "card earned" animations in a row before the first word would hold up the game; the hands simply show as dealt. (confirmed by product-manager)
