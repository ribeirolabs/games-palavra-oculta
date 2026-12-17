# Plan: engine-start-round

## Goal

Each round opens with a word not yet used in this game, with its category, a star on one consonant, and the turn going to the player after the one who started the last round. A player who carried a streak from a correct guess keeps it, frozen until their first turn.

## Scope

- [rules.md, Streaks](../scope/rules.md#streaks): "The starting player rotates: each round starts with the player after the one who started the previous round, whoever won it. A carried streak stays frozen until its owner's first turn."
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards): prize position, "One position per word is marked with a visible star … It is never a vowel."
- [rules.md, Words and hints](../scope/rules.md#words-and-hints): every word has a category; spaces and hyphens are shown from the start and aren't letters.
- [rules.md, Turns](../scope/rules.md#turns): the round-scoped counters (wrong guesses, the wrong-letter limit "in each round", out "for that round").
- [cards.md, Card list](../scope/cards.md#card-list): Curse lasts "even into the next round"; Banned Letter "until the round ends".

## Files owned

From the roadmap: `src/engine/actions/startRound.ts`. Under the "Tests and stories" rule, also `src/engine/actions/startRound.test.ts`.

Merge note: step 3 imports `startTurnFrom` from `src/engine/turn.ts`, so `engine-turn-order` merges first. Step 1 reads `GameState.usedWords`, added by `engine-card-play-meta`, which also merges first. Rebase on both before step 1 is merged; step 3 waits for `engine-turn-order`.

## Not included

- No word list. It is `src/words/index.ts` (`words: WordEntry[]`), a sample until `words-pt-br`.
- No last-place card, shop or rare-card countdown before the round: `engine-next-round` runs those, then calls `startRound` from here.
- No starting hands: `engine-create-game`.
- No events: `GameEvent` has no round-start kind.
- No `usedWords` field: `engine-card-play-meta` adds it, and `engine-create-game` resets it for a new game.
- No moving the starting seat when a player leaves: `engine-player-leaves` (see Decisions).

## Steps

One commit per step.

### 1. The word and the star

In `src/engine/actions/startRound.ts`:

- `pickWord(rng: Rng, used: string[]): WordEntry`: a random entry of `words` whose `word` isn't in `used`. When every entry is used (only with a short sample list), a random entry of the whole list. `pick` from `rng.ts`.
- `pickPrizePosition(word: string, rng: Rng): number | null`: a random position whose `letterAt` (from `word.ts`) isn't `null` and isn't `A`, `E`, `I`, `O` or `U`. `letterAt` folds accents, so `Ã` and `É` count as vowels and `Ç` as C. `null` when the word has no consonant.
- Both draw from one `createRng(seed, 'startRound')`, word first, so a replay with the same seed picks the same word and star.

Tests for both. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. The new round

- `export function newRound(state: GameState, meta: ActionMeta): GameState`, without the first turn yet. Exported so step 2's tests can call it and `noUnusedLocals` passes before step 3 uses it:
  - `roundNumber + 1` (`createGame`'s 0 becomes 1). `roundNumber` is the round being played, so before this the getting rules read the upcoming round as `roundNumber + 1`.
  - `usedWords` gains the picked word.
  - Starting player: `players[0]` when `state.round` is `null` (the first round of a game); otherwise the player after `state.round.startingPlayer` in `players`, wrapping round. When a starter leaves, `engine-player-leaves` moves `round.startingPlayer` back one seat, so this gives the player who sat after the leaver. If `startingPlayer` still isn't in the list, `players[0]` as a safe fallback.
  - `round = { word, category, prizePosition, prizeLost: false, revealed: [], called: [], removed: [], banned: [], startingPlayer }`. Removed and banned letters end with the round this way.
  - Every player: `roundPoints`, `wrongGuesses`, `wrongLetters` 0 and `out: false`. `score`, `hand` and `streak` are kept. A non-zero `streak` gets `streakFrozen: true`: after `closeRound` (`engine-round-state`) only the guesser's streak is left, so this freezes exactly the carried one.
  - `effects`, `pendingCards` and `pauseReasons` are kept (Curse carries; a waiting card still waits; a host pause stays on).

Tests for the round. Check: the four commands.

### 3. The first turn and the action

After rebasing on `engine-turn-order`:

- `export function startRound(state: GameState, meta: ActionMeta): GameState`: `newRound`, then `startTurnFrom(next, startingPlayer, meta.now)`. That gives the turn (or the next player, if a card skips the starter), sets the phase to `turn`, unfreezes the starter's own streak and starts the turn timer. `round.startingPlayer` stays the rotation's player even if they lose the turn, so the rotation stays regular. `engine-next-round` and `engine-play-again` import this.
- Default export `{ startRound } satisfies ActionHandlers`. The `startRound` action is accepted:
  - In the `lobby` phase when `canStartGame(state)` (from `actions/lobby.ts`) is true. This is how `createGame` hands over: it builds the game, still in the lobby, and reduces `startRound` in the same action (`engine-create-game`).
  - In the `shop` phase: the shopping round is over and the word appears. `shop-round` can hand over with `reduce(state, { type: 'startRound', now, seed })`, as `timerExpired` does.
  - Refused everywhere else, including `roundEnd`, so the host can't skip `nextRound`'s last-place card and shop.

Tests for the first turn and the action. Check: the four commands.

## State

No type changes here. Uses `GameState.usedWords` from `engine-card-play-meta`, and as they are: `RoundState`, `Player` (`roundPoints`, `wrongGuesses`, `wrongLetters`, `out`, `streak`, `streakFrozen`), `ActionMeta`, the `startRound` member of `ActionInput`, `createRng` and `pick` from `rng.ts`, `letterAt` from `word.ts`, `canStartGame` from `actions/lobby.ts`, `startTurnFrom` from `turn.ts`, `words` and `WordEntry` from `src/words/index.ts`.

New exports from `src/engine/actions/startRound.ts`: `startRound`, `newRound`, `pickWord`, `pickPrizePosition`, and the default handler map.

## Tests

In `src/engine/actions/startRound.test.ts`, built on `makeState` and `makeRound` from `src/fixtures`. `../../words` is mocked with a small fixed list, and `../cards` with a `vi.hoisted` list of fake cards for the hook cases. Actions carry `now: 1000` and a `seed`.

Word and star:

- The word comes from the list with its category: any seed → `round.word` and `round.category` are one entry of the mocked list.
- The same seed picks the same word and star: two calls with seed 7 → equal `round`.
- A word never repeats within a game: list of three, `usedWords` holds the first two → the third, for seeds 0 to 49.
- The picked word is remembered: `usedWords: ['a']` → after the round, `['a', <picked word>]`.
- A list with every word used still starts a round: list of one, `usedWords` holds it → it is picked again.
- The star is never on a vowel, space or hyphen: "pão de queijo" for seeds 0 to 99 → `letterAt(word, p)` is a letter and not A, E, I, O or U (so never 1, 2, 3, 5, 6, 8, 9, 10, 12).
- The star never lands on an accented vowel: "açaí" → only position 1 (Ç) for every seed.
- A hyphenated word's star skips the hyphen: "beija-flor" → never position 5.
- A word with no consonant has no star: `pickPrizePosition('aí', rng)` → `null`.

Rotation:

- The first round starts with the first player: `round: null`, `roundNumber: 0` → `startingPlayer` ana, ana's turn, `roundNumber` 1.
- The starting player rotates: last round started by ana → bruno.
- The rotation wraps: last round started by carla → ana.
- Whoever won doesn't matter: last round started by ana, ended `guessed` by carla → bruno.
- A starter who left is followed by the player after them: ana, zé, bruno, carla, zé started the last round and left, `engine-player-leaves` moved `startingPlayer` back to ana → bruno.
- An unknown starter falls back to the first player: last starter `zé`, not in `players` → ana.
- A card that skips the starter passes the first turn on: fake `turnStart` skipping bruno, rotation gives bruno → carla's turn, `startingPlayer` still bruno.

Players and streaks:

- The round starts clean: last round with `revealed`, `called`, `removed`, `banned` and `prizeLost: true` → all empty and `false`.
- Per-round counters reset: bruno `out`, `wrongGuesses` 2, `wrongLetters` 4, `roundPoints` 9 → 0, 0, 0, `false`.
- Scores and hands carry over: scores 10, 4, 0 and a rare card with 2 rounds left → unchanged.
- A carried streak is frozen: bruno streak 2 (guessed the last word), starter ana → bruno streak 2, frozen.
- The starter's own carried streak is live at once: carla streak 2, rotation gives carla → streak 2, not frozen (her first turn has started).
- A zero streak isn't frozen: ana streak 0 → not frozen.
- A Curse carries into the next round: an `effects` entry for `curse` on bruno → still there.
- A waiting card still waits: one `pendingCards` entry → kept.

First turn and action:

- The turn timer starts for the first player: `turnSeconds` 60, `now` 1000 → `turnTimer` owner ana, `endsAt` 61000.
- A host pause carries over: `pauseReasons: ['manual']` → the turn timer starts paused.
- A new game starts from the lobby: phase `lobby`, ana and bruno with valid names → phase `turn`, round 1.
- A lobby that can't start is refused: one player, or two named "Ana" and "ana " → the same object.
- The round starts after the shop: phase `shop` → phase `turn`, `roundNumber` + 1.
- The round can't be started over a round end: phase `roundEnd` → the same object.
- The round can't be restarted mid-turn: phase `turn` → the same object.

## Risks and questions

- **Merge order inside wave 3.** Step 3 needs `startTurnFrom` from `engine-turn-order`, and step 1 needs `usedWords` from `engine-card-play-meta`, the same pattern as `engine-timer` in wave 2. Both edges are in the roadmap.
- **The word list's shape.** This imports `words` from `src/words/index.ts`. `words-pt-br` replaces the folder in this wave and must keep `export const words: WordEntry[]` with the same `WordEntry`.
- **The previous round must still be in the state.** The rotation reads `state.round`. `engine-next-round` and `shop-round` must not clear `round` before calling `startRound`; `engine-play-again` clears it (and `usedWords`, through `buildGame`) to start a new game from the first player.
- **The starting seat after a leave.** `engine-player-leaves` must move `round.startingPlayer` to the player before the leaver (wrapping round) when the leaver holds it. Recorded on its roadmap row.
- **The lobby hand-over.** The action is accepted in a valid lobby so `createGame` can start round 1 in one action. Dispatched alone from the lobby it would start a game with no starting hands; only `createGame` dispatches it there.
- **Streak freeze relies on `closeRound`.** Freezing every non-zero streak is right only because `engine-round-state` resets the others at round end. If the owner says letter streaks carry too, both stay correct: those streaks would then be frozen here as carried ones.

## Decisions for the owner

- Changed by product-manager: a word never repeats within a game. `GameState.usedWords` (added by `engine-card-play-meta`) remembers them; a new game starts with none. If every word in the list has been used, any word can come again.
- Changed by product-manager: if the player who started the last round has left, the next round starts with the player who sat after them. `engine-player-leaves` moves `round.startingPlayer` back one seat so the normal rotation gives that player.
- Vowels are A, E, I, O and U after folding accents, so Y, W and K can hold the star, and a word with no other letter has no star. Why: Portuguese treats those three as consonants, and the list (rules.md) never has a word that is all vowels in practice. (confirmed by product-manager)
