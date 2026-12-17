# Plan: engine-round-state

## Goal

A round ends the moment it should: when the last hidden letter is revealed, when every player is out, or when someone guesses the word. The turn timer stops, the round-end screen gets what it needs to show, and every point earned in the round is kept.

## Scope

- [rules.md, Round end](../scope/rules.md#round-end): the three endings. "Correct guess: the player earns the word points and the round ends." "Word completed by letters: players keep their letter points and nobody earns a bonus." "Every player out: the word is revealed, the round has no winner … Letter points already earned are kept."
- [rules.md, Words and hints](../scope/rules.md#words-and-hints): spaces and hyphens "don't count as letters".
- [rules.md, Streaks](../scope/rules.md#streaks): "A correct word guess also adds 1 and carries the streak into the next round."
- [cards.md, Card list](../scope/cards.md#card-list): Curse "Lasts until a correct letter, even into the next round"; Banned Letter lasts "until the round ends". Each card's `roundEnd` hook decides for itself.

## Files owned

From the roadmap: `src/engine/round.ts`. Under the "Tests and stories" rule, also `src/engine/round.test.ts`.

## Not included

- No action and no scoring. `engine-call-letter` and `engine-guess-word` (wave 4) score first, then call `roundOver` and `closeRound`. A correct guess passes `{ kind: 'guessed', by }` itself.
- No revealing of the word in the state. `revealed` stays what the players revealed; `engine-public-view` shows the whole word during the `roundEnd` phase.
- No next round, game end or rare-card countdown: `engine-next-round`.
- No card rule. Whether Block, Pressure or Double survive the round end is G15, decided in each card's `roundEnd` hook.

## Steps

One commit per step.

### 1. Detecting the end

In `src/engine/round.ts`:

- `roundOver(state: GameState): RoundEnd | null`:
  - `null` when `state.round` is `null`.
  - `{ kind: 'completed' }` when `hiddenCount(round.word, round.revealed) === 0` (from `word.ts`, which already ignores spaces and hyphens).
  - `{ kind: 'nobody' }` when every player is `out`.
  - Otherwise `null`. Completed is checked first: a word with nothing hidden is finished whoever is still in.
- A correct guess is not detected here: after it the word has nothing hidden too, and it would read as "completed". The guess action names the guesser.

Tests for detection. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. Closing the round

- `closeRound(state: GameState, end: RoundEnd): GameState`:
  - Returns `state` unchanged when there is no round or the phase is already `roundEnd`, so a round can't close twice.
  - Calls `roundEnd(state)` on every card in `allCards()` that has it, threading the state.
  - Streaks: every player's `streak` goes to 0, except the guesser's when `end.kind === 'guessed'` (see Decisions). `engine-start-round` freezes the one that is left.
  - `phase = { kind: 'roundEnd', end }`, `turn = null`, `turnTimer = null`, `countdown = null`.
  - Removes the `reaction` and `afterMiss` pause reasons: their windows close with the round, and left set they would start the next round's turn timer paused. Both timer slots are `null`, so filtering `pauseReasons` is enough.
  - Appends `{ id: nextId, kind: 'roundEnded', end }` to `events` and increments `nextId`.
  - Leaves `score`, `roundPoints` (the round-end screen's "points this time"), hands, `pendingCards`, `effects` (after the hooks), the host's pause reasons (`manual`, `menu`, `peek`) and `cardDetails` with its reason, and `round` as they are. `engine-start-round` resets the per-round fields.

Tests for closing. Check: the four commands.

## State

No type changes. Used as they are: `RoundEnd`, `RoundState`, `Phase` `roundEnd`, the `roundEnded` `GameEvent`, `Player.out`, `streak`, `CardDefinition.roundEnd`, `hiddenCount` from `src/engine/word.ts`, `allCards` from `src/engine/cards/index.ts`.

New exports from `src/engine/round.ts`: `roundOver`, `closeRound`.

## Tests

In `src/engine/round.test.ts`, built on `makeState` and `makeRound` from `src/fixtures` (word "pão de queijo", 11 letters at positions 0–2, 4–5 and 7–12). `./cards` is mocked with `vi.mock` so a fake `roundEnd` hook can be added.

`roundOver`:

- A word completed by letters ends the round: all 11 letter positions revealed → `completed`.
- Spaces never need revealing: the same, with positions 3 and 6 left out of `revealed` → still `completed`.
- One hidden letter keeps the round going: 10 of 11 revealed → `null`.
- Every player out ends the round with nobody: ana, bruno and carla out → `nobody`.
- One player still in keeps it going: two out → `null`.
- A finished word wins over everyone out: all revealed and all out → `completed`.
- No round, no end: `round: null` → `null`.

`closeRound`:

- A correct guess ends the round with its guesser: `closeRound(s, { kind: 'guessed', by: 'bruno' })` → phase `roundEnd` with that end, one `roundEnded` event with the same end, `nextId` + 1.
- A word completed by letters ends the round with no winner: end `completed` → phase and event say `completed`.
- Every player out ends the round with no winner: end `nobody` → phase and event say `nobody`.
- Points are kept in every ending: scores 10, 4, 0 and `roundPoints` 6, 4, 0 → the same after each of the three ends.
- The round stops its clocks: a running turn timer and a countdown → both `null`, and `turn` is `null`.
- The round closes its windows' pauses: `pauseReasons: ['manual', 'reaction', 'afterMiss']` → `['manual']`.
- A correct guess carries the guesser's streak: bruno guessed with streak 2, ana streak 1 → bruno 2, ana 0.
- Completing the word by letters carries no streak: ana completes with streak 3 → 0.
- Nobody's streak carries when everyone is out: streaks 1, 0, 2 → all 0.
- Card round-end hooks run once: a fake card whose `roundEnd` records a call → recorded once, and its state change is kept.
- An active Curse stays across the round end when its card keeps it: an `effects` entry for `curse` and no hook for it → the effect is still there.
- A waiting card still waits: one `pendingCards` entry → kept.
- Hands are kept: a rare card with 2 rounds left → still 2 (`engine-expiry` counts down in `engine-next-round`).
- A round closes once: a state already in `roundEnd`, close again → the same object, no second event.
- The word stays in the state: `round.word` and `round.revealed` unchanged.

## Risks and questions

- **The completing letter's points.** `closeRound` keeps whatever is in `score` and `roundPoints`, so callers must add the letter's points before closing. `engine-call-letter` and `engine-guess-word` test that.
- **The host's pause reasons stay.** A host pause that is on when the round closes stays on; the next round's turn timer then starts paused. That matches "the timer pauses while the host … presses pause". Only the window reasons (`reaction`, `afterMiss`) are cleared.
- **Cut In** ends the round from the `cutInGuess` phase through the same `closeRound`; nothing here depends on the phase being `turn`.

## Decisions for the owner

- Only a correct word guess carries a streak into the next round; closing a round resets every other player's streak to 0, including the player who completed the word with a letter. Why: rules.md says a correct guess "carries the streak into the next round" and says nothing like it for letters, and a round end isn't a pass, so without this the completing player's streak would carry by accident. (confirmed by product-manager)
