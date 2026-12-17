# Plan: card-cut-in

## Goal

During another player's turn, before they call their first letter, a player plays Cut In and guesses the word. The turn player's timer stops while the Cut In guess is made. A right guess wins the round for the guesser. A wrong one counts as their own wrong guess, and the turn they cut into goes on with the time it had left. The admin and single screen know who can Cut In at any moment.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Cut In: "Guess the word during another player's turn, before they call their first letter. A miss counts as your own wrong guess, and their turn continues."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Cut In has its own timing"; an out player "plays no other card until the next round".
- [rules.md, Turns](../scope/rules.md#turns): "Guessing outside the turn requires the Cut In card."
- [technical.md](../scope/technical.md): "Reaction window: a turn step that pauses the turn timer".
- Owner decision 36 in [owner-decisions.md](owner-decisions.md): no after-miss pause after a Cut In miss.

## Files owned

From the roadmap: `src/engine/cards/cut-in.ts`, `src/engine/types.ts` (`HostView.cutIn`), `src/engine/view.ts` (one line in `hostView`). Under the "Tests and stories" rule, also `src/engine/cards/cut-in.test.ts` and the `cutIn` type test in `src/engine/types.test.ts`.

**Needs a file it doesn't own:** one line in `src/engine/actions/guessWord.ts` (the Cut In miss branch) to resume the turn timer. `guessMissed` gets no `now`, so no card hook can resume it. Add `A/guessWord.ts` (the Cut In miss line) to this row's Files owned.

## Not included

- No timing check of its own: `playCard`'s `outOfTurn` timing already requires phase `turn`, another player's turn and `turn.lettersCalled === 0`, and refuses out players.
- No guess scoring: `guessWord` and `judgeGuess` resolve the `cutInGuess` phase. A hit closes the round for the guesser (and `closeRound` drops the `reaction` reason); a miss counts for the guesser with no after-miss pause.
- No screen: `wire-cut-in` reads `HostView.cutIn`.

## Steps

### 1. The Cut In card, with the timer stopped

`src/engine/cards/cut-in.ts` default-exports a `CardDefinition`: `id: "cut-in"`, `type: "reaction"`, `timing: "outOfTurn"`, `needs: "nothing"`.

- `canPlay(state)`: `state.round !== null`.
- `play(state, { player }, { now })`: `setPauseReason({ ...state, phase: { kind: "cutInGuess", player } }, "reaction", true, now)`. The `reaction` reason already stops the turn timer and is cleared by `closeRound` and by `playerLeaves`' `endStep`. It isn't a host reason, so the pause gate still lets the guess through. `turn` is untouched.

In `src/engine/actions/guessWord.ts`, the Cut In miss line becomes `if (cutIn) return setPauseReason({ ...missed, phase: { kind: "turn" } }, "reaction", false, meta.now);`, so the timer resumes with the time it had.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Cut In card`.

### 2. Who can Cut In now

- `src/engine/types.ts`: `HostView` gets `cutIn: PlayerId[]`, with a doc comment ("players who can play Cut In now, computed by engine-public-view").
- `src/engine/view.ts`, in `hostView`: `cutIn: state.players.filter((p) => canPlayCard(state, p.id, "cut-in")).map((p) => p.id)`. `canPlayCard` already checks the hand, out players, the timing, waiting cards and open details. `singleView` inherits it.
- `src/engine/types.test.ts`: a type test that `HostView["cutIn"]` is `PlayerId[]`.

Rebase on `card-deflect` and `engine-event-details` first: both change `view.ts` or `types.ts`.

Check as above. Commit: `feat: tell the host who can Cut In`.

## State

`HostView.cutIn: PlayerId[]` (new). Uses phase `cutInGuess { player }` and the `reaction` pause reason.

## Tests

`cut-in.test.ts`. `makeState()` with ana, bruno and carla, ana to play, a running turn timer started at 0 (60 s), `settings.maxWrongGuesses: 2`. Bruno holds `cut-in`. Actions run through `reduce`. `cutIn()` = bruno `playCard cut-in` at `now: 10000`; guesses are judged at `now: 30000`. The test mocks `./index` so `getCard("second-chance")` is a fake after-miss card whose `canPlay` is `true`; every other id is its real file.

- Cut In is registered: `getCard("cut-in")` has `type: "reaction"`, `timing: "outOfTurn"`, `needs: "nothing"`.
- Cut In opens the guess for its player: `cutIn()` → phase `cutInGuess { player: "bruno" }`, cut-in gone from bruno's hand, `turn` unchanged, ana's `cardsPlayed` unchanged.
- Cut In stops the turn timer: → `reaction` in `pauseReasons`, `turnTimer.endsAt` `null`, `remainingMs` 50000.
- A right Cut In guess wins the round for the guesser: then `judgeGuess { correct: true }` → phase `roundEnd` with `{ kind: "guessed", by: "bruno" }`, bruno scores the word points, no `reaction` reason.
- A miss counts for the guesser and the turn continues: then `judgeGuess { correct: false }` → bruno `wrongGuesses` 1, phase `turn`, `turn.player` ana, `turn` unchanged.
- After a miss the turn timer resumes with the time it had: → no `reaction` reason, `turnTimer.endsAt` 80000 (30000 + 50000).
- No after-miss pause after a Cut In miss: bruno also holds the fake `second-chance` → after the miss the phase is `turn`, not `afterMiss`.
- A Cut In miss can put the guesser out: bruno at `wrongGuesses: 1` → `out: true`, ana's turn goes on with its timer running.
- A typed Cut In guess works: `guessWord { guess: "pao de queijo" }` → round won by bruno.
- The host can pause during a Cut In guess but must resume to judge it: `setPause manual` on → `judgeGuess` returns the same object; `setPause manual` off → the guess is judged and the timer resumes.
- Cut In is refused after a letter: ana `callLetter E` first → `cutIn()` returns the same object.
- Cut In is refused after a wrong letter kept by Second Chance: `turn.lettersCalled: 1` → refused.
- Cut In is refused on your own turn: ana holds `cut-in` → `playCard { player: "ana" }` returns the same object.
- Cut In is refused while out: bruno `out: true` → the same object.
- Cut In is refused outside the turn phase: phase `choosingTarget` → the same object.
- Two players can't cut in at once: after `cutIn()`, carla holding `cut-in` is refused until bruno's guess is judged; after a miss she can cut in.
- The host view lists who can Cut In: bruno and carla hold `cut-in`, carla `out: true` → `hostView(state).cutIn` is `["bruno"]`; after ana's first letter it is `[]`; during bruno's `cutInGuess` it is `[]`.
- The turn player is never listed: ana holds `cut-in` → not in `cutIn`.

## Risks and questions

- **The `guessWord.ts` line.** Without it a Cut In miss leaves the turn timer stopped for the rest of the turn. The roadmap row must give this task that line (see Files owned).
- **The host's pause during a Cut In guess.** The host can pause, but the pause gate refuses the guess until they resume, so the judging happens with the host's pause off.
- **Merge order.** Rebase on `card-deflect` (`view.ts`) and `engine-event-details` (`types.ts`) before step 2. Uses the real `guessWord`, `callLetter`, `playCard` and `setPause`, all merged.

## Decisions for the owner

- The turn player's timer stops from the Cut In until the guess is judged, then resumes with the time it had. Why: technical.md says a reaction step pauses the turn timer, and the cut-in player shouldn't use up the turn player's time. (chosen default, settled in review)
