# Plan: engine-call-letter

## Goal

On their turn, a player calls a letter. A correct letter shows on the board everywhere it appears (accents included), scores 1 point per position, adds 1 to the streak, can earn a streak or prize card, and keeps the turn. A wrong letter scores nothing and passes the turn, after the pause for an after-miss card when the player holds one. The letter that completes the word ends the round with its points kept.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): "A correct letter keeps the turn, with no limit on letters in a row." "A wrong letter … passes it to the next player." "Calling A also reveals Á, Â and Ã, and calling C also reveals Ç." The optional wrong-letter limit: "A player who reaches it can't call letters for the rest of the round, but stays in".
- [rules.md, Scoring](../scope/rules.md#scoring): "Letter: 1 point for each position it reveals."
- [rules.md, Round end](../scope/rules.md#round-end): word completed by letters.
- [rules.md, Streaks](../scope/rules.md#streaks): "Each correct letter adds 1 to the player's streak. Passing the turn resets it to 0."
- [technical.md](../scope/technical.md), Footer on the TV: a removed letter "can't be called or banned".
- [cards.md, Card list](../scope/cards.md#card-list): Banned Letter, "No other player can call it"; Curse and Double change a letter's points through the `scoreLetter` hook.
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards): streak and prize position, both reached through `afterReveal`.

## Files owned

From the roadmap: `src/engine/actions/callLetter.ts`. Under the "Tests and stories" rule, also `src/engine/actions/callLetter.test.ts`.

Merge note: merges after `engine-player-status` (no `status` in `Player` literals), `engine-choice-types` (`by` on a completed round end) and `engine-pause-gate` (roadmap order). No code here depends on the gate.

## Not included

- No pause gate. `reduce` refuses `callLetter` under the `manual`, `menu` and `peek` reasons (`engine-pause-gate`).
- No after-miss rule. This action calls `offerAfterMiss` (`src/engine/afterMiss.ts`); `engine-after-miss-window` decides what it offers.
- No card rules. Curse and Double answer through `scoreLetter`; the streak and prize cards through `afterReveal` (`src/engine/getting/index.ts`).
- No word guess (`engine-guess-word`) and no pass (`engine-pass-turn`).
- No time check: the turn timer at zero changes nothing by itself (see Decisions).

## Steps

### 1. A correct letter

In `src/engine/actions/callLetter.ts`, default export `{ callLetter } satisfies ActionHandlers`. The handler takes `{ letter, now, seed }`, with `meta = { now, seed }`.

Refused (return the state given) when any of these holds:

- `phase.kind !== "turn"`, or `turn` or `round` is `null`.
- A card waits for a full-hand choice (`pendingCards.length > 0`): "nothing else happens" (cards.md).
- Card details are open (`cardDetails !== null`), as `playCard`, `playDefense` and `letAttackThrough` do.
- The letter is in `round.called` (this includes letters X-Ray revealed) or `round.removed`.
- The letter is in `round.banned` with `by` other than the turn player.
- The turn player is at the wrong-letter limit: `settings.maxWrongLetters !== null && player.wrongLetters >= settings.maxWrongLetters`.

For a correct letter (`positionsOf(round.word, letter)` from `src/engine/word.ts` is not empty):

- `points` starts at `positions.length`, then runs through every card's `scoreLetter(state, player, points)` from `allCards()`, threading state and points.
- The player's `score` and `roundPoints` go up by `points`; `streak` goes up by 1.
- `round.revealed` gains the positions, `round.called` gains the letter, `turn.lettersCalled` goes up by 1.
- One `letterRevealed` event: `{ player, letter, positions, prize }`, where `prize` is true when `round.prizePosition` is in `positions` and `round.prizeLost` is false. `nextId` + 1.
- Then `afterReveal(state, { player, positions, source: "letter" }, meta)` from `src/engine/getting/index.ts`, after the streak is counted (getting-streak reads it).
- Then `roundOver` from `src/engine/round.ts`: when it says `completed`, `closeRound(state, { kind: "completed", by: player })`, so the round end names who revealed the last letter. The points and any card earned are already in, so the completing letter keeps both.
- Otherwise the turn goes on: same player, same turn timer (not restarted).

A wrong letter is refused in this step (the handler returns the state) so the step stands alone.

Tests for step 1. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: call a correct letter`.

### 2. A wrong letter

For a wrong letter (no positions):

- `round.called` gains the letter, the player's `wrongLetters` and `turn.lettersCalled` go up by 1.
- `scoreLetter` hooks run with `points = 0`, so a card can tell a wrong letter (Double is used up, Curse stays). The returned points are ignored.
- One `letterMissed` event: `{ player, letter }`.
- Then `offerAfterMiss(next, player, meta) ?? passTheTurn(next, now)` (`src/engine/afterMiss.ts`, `src/engine/turn.ts`). `passTheTurn` resets the streak.
- A wrong letter never puts a player out and never ends the round, so no `roundOver` check here.

Tests for step 2. Check: the four commands.

Commit: `feat: call a wrong letter`.

## State

No type changes. Sets the optional `by` on `RoundEnd` `completed`, which `engine-choice-types` (a dependency) adds. Used as they are: the `callLetter` member of `ActionInput`, `cardDetails`, `Letter`, `RoundState` (`revealed`, `called`, `removed`, `banned`, `prizePosition`, `prizeLost`), `TurnState.lettersCalled`, `Player` (`score`, `roundPoints`, `streak`, `wrongLetters`), `Settings.maxWrongLetters`, the `letterRevealed` and `letterMissed` events, `CardDefinition.scoreLetter`, `Reveal`.

Contract for the card tasks (card-curse, card-double): `scoreLetter` runs on every called letter, in `allCards()` order. A correct letter comes in with its position count (at least 1), a wrong one with 0, and the points returned for a wrong letter are ignored.

## Tests

In `src/engine/actions/callLetter.test.ts`, through the real `reduce`. States from `makeState` and `makeRound` (`src/fixtures`): ana, bruno and carla, ana to play, word "pão de queijo" (P0 Ã1 O2, D4 E5, Q7 U8 E9 I10 J11 O12). Actions carry `now: 1000, seed: 1`. Mocks: `../cards` with a `vi.hoisted` list of fake cards (empty by default), `../getting` with an `afterReveal` `vi.fn` returning its state, `../afterMiss` with an `offerAfterMiss` `vi.fn` returning `null`.

Step 1:

- A correct letter scores 1 point per position: E → revealed 5 and 9, ana `score` and `roundPoints` +2, `called` has E.
- Accents don't matter: A → position 1 (Ã) revealed, 1 point.
- C also reveals Ç: word "maçã", C → position 2.
- A correct letter keeps the turn: still ana, phase `turn`, `lettersCalled` 1, `turnTimer` the same object.
- Each correct letter adds 1 to the streak: ana streak 1 → 2.
- Getting gets the reveal after the streak is counted: `afterReveal` called once with a state where ana's streak is 2, `{ player: "ana", positions: [5, 9], source: "letter" }` and `{ now: 1000, seed: 1 }`; its result is what the action returns.
- A correct letter shows on the board: one `letterRevealed` event with ana, E, `[5, 9]`, `prize: false`.
- The prize star is flagged: `prizePosition: 4`, D → `prize: true`; the same with `prizeLost: true` → `prize: false`.
- Card hooks change a letter's points: fake `scoreLetter` returning 0 for ana (a curse) → score unchanged, letter still revealed, streak still +1. A second fake records it was called with `("ana", 2)`.
- A called letter can't be called again: `called: ["E"]` → same object.
- A letter X-Ray revealed can't be called: `called: ["O"]`, `revealed: [2, 12]` → same object.
- A removed letter can't be called: `removed: ["Z"]`, Z → same object.
- A banned letter can't be called by another player: `banned: [{ letter: "Z", by: "bruno" }]`, ana calls Z → same object.
- The completing letter ends the round with its points kept: every letter revealed but J → J gives ana +1, phase `roundEnd` with `{ kind: "completed", by: "ana" }`, a `roundEnded` event with the same end after the `letterRevealed` one.
- The completing letter still reaches getting: same state → `afterReveal` called before the round closes (its marker is in the closed state).
- No letter outside a turn: phase `roundEnd`, `afterMiss`, `choosingTarget` → same object.
- The game waits for a full-hand choice: one `pendingCards` entry → same object.
- No letter while card details are open: `cardDetails: { kind: "hand", owner: "ana", index: 0 }`, E → same object; a wrong letter (step 2) the same.

Step 2:

- A wrong letter passes the turn: Z → bruno's turn, ana's streak 0, `called` has Z, ana `wrongLetters` 1, one `letterMissed` event.
- A wrong letter scores nothing: ana's score unchanged.
- Card hooks hear a wrong letter: fake `scoreLetter` called with `("ana", 0)`; a fake returning 5 for it still leaves the score unchanged.
- The pause after a miss comes before the pass: `offerAfterMiss` returns a marked state → the action returns it, and it was called with ana's `wrongLetters` already 1, `"ana"` and the meta.
- A wrong letter counts as calling a letter (Cut In closes): the state passed to `offerAfterMiss` has `lettersCalled` 1.
- Reaching the wrong-letter limit keeps the player in: `maxWrongLetters: 2`, ana `wrongLetters` 1, wrong letter → 2, `out` false, bruno's turn.
- A player at the limit can't call letters: ana `wrongLetters` 2 of 2 → any letter, right or wrong, returns the same object.
- No limit by default: `maxWrongLetters: null`, ana `wrongLetters` 10 → accepted.

## Risks and questions

- **The `scoreLetter` contract.** A wrong letter reaching the hook with 0 points is new to the card tasks. card-curse must keep the curse on 0 (cards.md: "Wrong letters keep them cursed"), and card-double can use itself up on it (owner decision 22). Both plans should read the State section here.
- **Hook order.** `allCards()` follows file names, so Curse runs before Double. Cursed and doubled gives 0 either way, which matches the card-double row.
- **Getting before the round closes.** `closeRound` resets every non-guesser streak, so `afterReveal` must run first or the completing letter's streak card is lost. Tested.
- **Mocks.** `afterMiss.ts` and `getting/prize.ts` change in this wave (engine-after-miss-window, getting-prize). Mocking `../afterMiss` and `../getting` keeps these tests stable.

## Decisions for the owner

- A correct letter doesn't restart the turn timer: one timer per turn. Why: a turn is "one player's go, until they miss" (README, Terms), and Pressure gives "5 seconds to play on their next turn".
- A letter is still accepted after the turn timer reaches zero, until the host passes. Why: rules.md says nothing happens by itself at zero; the host decides whether the letter came in time.
- Letters are refused while card details are open. Why: the details band covers the screen and every clock is paused under it, as for playing a card or a defense; the host closes it first.
- A completed round end names who revealed the last letter (`by`). Why: the round-end screen can credit them, as a guessed end does.
