# Plan: engine-guess-word

## Goal

On their turn, a player can guess the whole word. In split mode the host marks it right or wrong; in single-screen mode the host types it and the game checks it, ignoring accents. A correct guess scores double the letters still hidden, adds 1 to the streak, carries the streak into the next round and ends the round. A wrong guess counts toward the limit, puts the player out when they reach it, and passes the turn; when the last player still in goes out, the round ends with no winner. A player holding Cut In can guess during another player's turn through the same actions.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): "a wrong word guess passes it to the next player", the maximum of wrong word guesses ("A player who reaches it is out for that round"), "Typed word guesses ignore accents too", and a letter-limited player "can still guess the word on their turn".
- [rules.md, Scoring](../scope/rules.md#scoring): "Word: double the number of letters still hidden." The 10-letter example.
- [rules.md, Round end](../scope/rules.md#round-end): correct guess, and every player out.
- [rules.md, Streaks](../scope/rules.md#streaks): "A correct word guess also adds 1 and carries the streak into the next round."
- [screens.md, Views and host](../scope/screens.md#views-and-host): "In split mode the host sees the word and marks a guess right or wrong. In single-screen mode the host types the guess and the game checks it." Single-screen word guess: the guess "always has the right length and matches the letters already shown".
- [cards.md, Card list](../scope/cards.md#card-list): Cut In, "A miss counts as your own wrong guess, and their turn continues". Double, All or Nothing, Toll and Extra Life act through the `scoreGuess`, `afterGuessScored`, `guessMissed` and `maxWrongGuesses` hooks.

## Files owned

From the roadmap: `src/engine/actions/guessWord.ts` (handles `guessWord` and `judgeGuess`). Under the "Tests and stories" rule, also `src/engine/actions/guessWord.test.ts`.

Merge note: merges after `engine-player-status` and `engine-pause-gate` (roadmap order).

## Not included

- No pause gate: `engine-pause-gate` refuses both actions under `manual`, `menu` and `peek`.
- No after-miss rule: this action calls `offerAfterMiss` (`engine-after-miss-window`).
- No card rules: each card's hook is its own task. No Cut In card: `card-cut-in` opens the `cutInGuess` phase; this action only resolves the guess made in it.
- No guess input: `ui-word-guess-input` builds the string.
- No event for a wrong guess: `GameEvent` has none, and no animation asks for one. A correct guess shows through `roundEnded`.

## Steps

### 1. A correct guess

In `src/engine/actions/guessWord.ts`, default export `{ guessWord, judgeGuess } satisfies ActionHandlers`. Both call one private `resolveGuess(state, by: PlayerId | undefined, correct: boolean, meta)`:

- `guessWord { guess }`: `correct` is `letters(guess) === letters(round.word)`, where `letters(text)` is `fold(text)` (from `src/engine/word.ts`) with everything but A to Z removed. Refused when `letters(guess)` is empty.
- `judgeGuess { correct }`: the host's mark.

`resolveGuess` refuses (returns the state given) when:

- `phase.kind !== "turn"`, or `turn` or `round` is `null`.
- `by` is given and isn't `turn.player`: guessing outside the turn needs Cut In (step 3).
- A card waits for a full-hand choice (`pendingCards.length > 0`).
- Card details are open (`cardDetails !== null`), for both `guessWord` and `judgeGuess`, as for letters (`engine-call-letter`).

For a correct guess by `guesser`:

- `hidden` = the letter positions not in `round.revealed` (`letterAt` from `word.ts` not `null`). `points = 2 * hidden.length`, then every card's `scoreGuess(state, guesser, points)` from `allCards()`, threading state and points.
- The guesser's `score` and `roundPoints` go up by `points`, `streak` by 1. `round.revealed` gains `hidden`.
- Then every card's `afterGuessScored(state, guesser, points)` (Toll), after the guesser's points are in.
- Then `afterReveal(state, { player: guesser, positions: hidden, source: "guess" }, meta)` (`src/engine/getting/index.ts`): the streak can complete a card, and revealing the star earns the prize card (getting-cards.md excludes only X-Ray).
- Then `closeRound(state, { kind: "guessed", by: guesser })` (`src/engine/round.ts`), which keeps the guesser's streak for the next round. A guess never ends a round as `completed`; if a later change lets it, that end also sets `by: guesser`, as `engine-call-letter` does.

A wrong guess is refused in this step.

Tests for step 1. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: score a correct word guess`.

### 2. A wrong guess

- The guesser's `wrongGuesses` goes up by 1, and `turn.guesses` by 1.
- Every card's `guessMissed(state, guesser)` (Double used up, All or Nothing wiping the round's points).
- `out` becomes true when `wrongGuesses >= maxWrongGuessesOf(state, guesser)` (exported by `src/engine/view.ts`, so the rule and the screens agree on Extra Life).
- Then `roundOver(state)`: when it says `nobody`, `closeRound`. Letter points are kept.
- Otherwise `offerAfterMiss(next, guesser, meta) ?? passTheTurn(next, now)`. `offerAfterMiss` itself offers nothing to a player who just went out.

Tests for step 2. Check: the four commands.

Commit: `feat: count a wrong word guess`.

### 3. The Cut In guess

`resolveGuess` also accepts phase `cutInGuess { player }`, opened by the Cut In card:

- The guesser is `phase.player`. A `by` that isn't them is refused.
- Correct: the same as step 1, so the round ends guessed by them.
- Wrong: `wrongGuesses`, `guessMissed` and `out` as in step 2 for the guesser, then `roundOver` as in step 2. Otherwise the phase goes back to `{ kind: "turn" }` and the turn player's turn goes on: no `offerAfterMiss`, no pass, no streak change, `turn` untouched.

Tests for step 3. Check: the four commands.

Commit: `feat: resolve a Cut In guess`.

## State

No type changes. Used as they are: the `guessWord` and `judgeGuess` members of `ActionInput` (`by?: PlayerId`), the `cutInGuess` phase, `TurnState.guesses`, `Player` (`score`, `roundPoints`, `streak`, `wrongGuesses`, `out`), `CardDefinition` hooks `scoreGuess`, `afterGuessScored`, `guessMissed`, `RoundEnd` `guessed`, `Reveal` with source `guess`. Imports `fold` and `letterAt` (`word.ts`), `maxWrongGuessesOf` (`view.ts`), `roundOver` and `closeRound` (`round.ts`), `passTheTurn` (`turn.ts`), `offerAfterMiss` (`afterMiss.ts`), `afterReveal` (`getting/index.ts`), `allCards` (`cards/index.ts`).

Contract for the card tasks: `scoreGuess` runs before the points are added; `afterGuessScored` runs after, with the final points (Toll takes half of them from the guesser); `guessMissed` runs after the wrong guess is counted and before the out check.

## Tests

In `src/engine/actions/guessWord.test.ts`, through the real `reduce`. States from `makeState` and `makeRound`, actions with `now: 1000, seed: 1`. Mocks as in `engine-call-letter`: `../cards` (fake hooks, none by default), `../getting` (`afterReveal` returns its state), `../afterMiss` (`offerAfterMiss` returns `null`). The 10-letter word is "jabuticaba" (J0 A1 B2 U3 T4 I5 C6 A7 B8 A9).

Step 1:

- A correct guess scores double the hidden letters: "jabuticaba" with J, B and C revealed (4 positions) → ana +12, `roundPoints` +12.
- Guessing later pays less: A also revealed (7 positions) → +6.
- Typed guesses ignore accents and case: "pão de queijo", guess "PAO DE QUEIJO" → correct.
- Spaces and hyphens don't change a typed guess: guess "paodequeijo" → correct.
- A host-marked guess: `judgeGuess { correct: true }` → the same points as the typed one.
- A correct guess ends the round with its guesser: phase `roundEnd` `{ kind: "guessed", by: "ana" }`, one `roundEnded` event, every position revealed.
- A correct guess adds 1 to the streak and carries it: ana streak 2 → 3 at round end, bruno's 1 → 0; then `newRound` (from `startRound.ts`) → ana 3, frozen.
- Getting gets the guess reveal after the streak: `afterReveal` called with ana's streak already +1 and `{ player: "ana", positions: <the hidden positions>, source: "guess" }`, before the round closes.
- Guess hooks change the points: fake `scoreGuess` doubling for ana → +24 on the first example; a fake `afterGuessScored` records `("ana", 24)` and sees ana's score already raised.
- A letter-limited player can still guess: `maxWrongLetters: 1`, ana `wrongLetters` 1 → accepted.
- Guessing outside your turn needs Cut In: `judgeGuess { correct: true, by: "bruno" }` on ana's turn → same object.
- A blank typed guess is refused: `guess: " - "` → same object.
- No guess outside a turn: phase `roundEnd`, `afterMiss`, `choosingTarget` → same object.
- The game waits for a full-hand choice: one `pendingCards` entry → same object.
- No guess while card details are open: `cardDetails: { kind: "hand", owner: "ana", index: 0 }` → `guessWord` and `judgeGuess` both return the same object; the same in phase `cutInGuess` (step 3).

Step 2:

- A wrong guess passes the turn: ana `wrongGuesses` 1, bruno's turn, ana's streak 0, ana's score unchanged.
- A wrong typed guess is a miss: "pão de queijo", guess "pao de queixo" → the same as `judgeGuess { correct: false }`.
- The limit puts a player out: `maxWrongGuesses: 2`, ana at 1 → 2, `out` true, bruno's turn.
- Below the limit the player stays in: ana at 0 → 1, `out` false.
- A card can raise the limit: fake `maxWrongGuesses` hook returning base + 1 for ana, ana at 1 → 2, still in.
- The miss hook runs after the guess is counted: fake `guessMissed` sees ana's `wrongGuesses` already +1; one that sets `roundPoints` to 0 is kept.
- The last player out ends the round with nobody: bruno and carla out, ana at 1 of 2 with 4 letter points → phase `roundEnd` `nobody`, ana keeps the 4 points.
- The pause after a miss comes before the pass: `offerAfterMiss` returns a marked state → returned; called with ana's `wrongGuesses` already +1 and `turn.guesses` 1.
- Everyone out closes the round before any pause: in the last-player case, `offerAfterMiss` isn't called.

Step 3 (phase `cutInGuess { player: "bruno" }`, ana's turn with `lettersCalled: 0`):

- A correct Cut In guess wins the round for the guesser: `judgeGuess { correct: true }` → bruno scores, round ends `guessed` by bruno.
- A Cut In miss counts for the guesser and the turn continues: wrong → bruno `wrongGuesses` 1, phase `turn`, still ana's turn, ana's streak and `turn` unchanged, `turnTimer` the same object, `offerAfterMiss` not called.
- A Cut In miss can put the guesser out: bruno at 1 of 2 → out, ana's turn goes on.
- Only the Cut In player can guess in it: `by: "carla"` → same object.

## Risks and questions

- **Cut In has no other home.** `card-cut-in` owns only `src/engine/cards/cut-in.ts`, so resolving its guess has to live here (step 3). Its plan only opens `cutInGuess` and reads this one.
- **Import from `view.ts`.** `maxWrongGuessesOf` lives in the view module (as `engine-public-view` intended). `view.ts` imports `actions/playCard.ts`, not `reduce`, so there is no cycle.
- **The typed comparison.** Comparing only A to Z means a guess can't be wrong by a space or hyphen; the single-screen input already copies them from the word.
- **Hook contract.** card-double, card-all-or-nothing, card-toll and card-extra-life rely on the order in State. If one of them needs another order, it changes here as a small fix.

## Decisions for the owner

- A typed guess is compared on letters only: accents, case, spaces and hyphens are ignored. Why: rules.md ignores accents, and spaces and hyphens are always shown, so the guess input copies them.
- A correct guess passes the letters it reveals to getting, so revealing the star by guessing earns the prize card, and the guess's streak step can earn a streak card. Why: getting-cards.md excludes only X-Ray from the prize, and rules.md counts a correct guess in the streak.
- A Cut In miss gets no pause for Second Chance or Banned Letter. Why: both act on your own turn (keep it, or end it), and the Cut In guess happens in someone else's.
- Guesses are refused while card details are open. Why: as for letters, the details band covers the screen and every clock is paused; the host closes it first.
- Both actions work in either screen mode. Why: the mode can change mid-game, and each screen only offers its own way of guessing.
