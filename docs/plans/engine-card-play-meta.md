# Plan: engine-card-play-meta

## Goal

Nothing changes on screen. Cards get the action's time and seed when they act, so a card that draws at random (Remove 1 and 3 Letters) replays the same from the action alone. The game also remembers every word it has used, so a word never comes back within a game, and the views carry what the word is worth.

## Scope

- [AGENTS.md, Rules](../../AGENTS.md#rules): "time and randomness come in as arguments, so any game can be replayed in a test."
- [technical.md](../scope/technical.md): engine, cards.
- [rules.md, Words and hints](../scope/rules.md#words-and-hints) and the product-manager's decision on `engine-start-round`: a word never repeats within a game.
- [rules.md, Scoring](../scope/rules.md#scoring): a correct guess scores double the hidden letters, the value the info line shows.
- [Roadmap, Types](roadmap.md#file-structure-that-keeps-tasks-apart): "A type change later is its own small task."

## Files owned

From the roadmap: `src/engine/types.ts`, `src/engine/types.test.ts`, `src/engine/cards/index.test.ts` (its fake cards), and the places that build a whole `GameState` and stop compiling when it gains a field: `newLobby` in `src/engine/actions/lobby.ts`, `makeState` in `src/fixtures/index.ts`, and the `GameState` literals in existing tests (today `A/{endGame,lobby,playerJoins,resolveIncomingCard}.test.ts` and `E/{expiry,hand,timer,winners}.test.ts`; `pnpm typecheck` lists them). No wave-3 task owns any of these.

Merge note: merges first in wave 3, next to `engine-turn-order`. `engine-play-card`, `engine-reaction-window`, `card-remove-letters`, `card-x-ray`, `engine-start-round`, `engine-create-game` and `engine-public-view` rebase on it.

## Not included

- No caller. `engine-play-card`, `engine-reaction-window` and `engine-card-choice` pass the meta to `play`.
- No `meta` on the other hooks (`turnStart`, `turnSeconds`, `scoreLetter`, …). None of them needs time or randomness today.
- No filling of the new fields: `engine-start-round` appends to `usedWords`, `engine-create-game` resets it, `engine-public-view` computes `wordValue`.
- No type for the full-hand pause or for details on a non-hand card (`wire-incoming-card`).

## Steps

### 1. The card hook gets the meta, the state gets the used words, the view gets the word value

In `src/engine/types.ts`:

- `CardDefinition.play(state: GameState, play: CardPlay, meta: ActionMeta, choice?: CardChoice): GameState`. Doc comment: "`meta` is the action's `now` and `seed`; a card draws with `createRng(meta.seed, <card id>)`."
- `GameState.usedWords: string[]`, doc comment: "Words already used in this game, so none repeats. Reset by a new game."
- `PublicView.wordValue: number`, doc comment: "What a correct guess scores now: double the hidden letters. Computed by engine-public-view."

Fill `usedWords: []` in `newLobby`, `makeState` and every `GameState` literal `pnpm typecheck` points at. `src/engine/cards/index.test.ts`'s fake `play: (state) => state` still type-checks (fewer parameters are allowed), so it likely needs no edit; it is owned here in case it does.

In `src/engine/types.test.ts`, the tests below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `refactor: pass the action meta to card play, track used words and the word value`.

## State

- `CardDefinition.play` gains `meta: ActionMeta` as its third parameter; `choice` moves to fourth.
- `GameState.usedWords: string[]` (new, required).
- `PublicView.wordValue: number` (new, so `HostView` has it too).

## Tests

In `src/engine/types.test.ts`:

- A card's play gets the action's time and seed: `Parameters<CardDefinition["play"]>[2]` equals `ActionMeta`, and `[3]` equals `CardChoice | undefined`.
- The game remembers its used words: `GameState["usedWords"]` equals `string[]`.
- The views carry the word value: `PublicView["wordValue"]` and `HostView["wordValue"]` equal `number`.
- A new lobby has used no word: `newLobby().usedWords` is `[]` (a runtime check in `lobby.test.ts`, next to the other `newLobby` checks).

## Risks and questions

- **Merge order.** Seven wave-3 tasks rebase on this. It is a short diff, so it should merge on day one with `engine-turn-order`.
- **A stored game without `usedWords`.** `storage-game-record` (same wave) has no saved games yet, so no migration is needed.

## Decisions for the owner

None. The used-words list carries out the product-manager's decision for `engine-start-round`.
